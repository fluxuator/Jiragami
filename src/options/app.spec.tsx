import { fakeChrome } from '@fluxuator/plugwright/testing'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { App } from 'options/app'
import { titleTagFile } from 'shared/title-prefix-file'
import { DEFAULT_TITLE_TAGS } from 'shared/title-prefixes'

const rule = { id: 'r1', prefix: 'API', label: '', icon: 'none', color: '#cbd5e1' }

const setUp = (
  sync: Record<string, unknown> = {},
  grants: string[] = ['https://a.atlassian.net/*']
): ReturnType<typeof fakeChrome> => {
  const fake = fakeChrome({
    sync: { domains: ['a.atlassian.net'], titleTags: { enabled: true, rules: [rule] }, ...sync },
    grants,
  })

  vi.stubGlobal('chrome', fake.chrome)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement): void {
    this.open = true
  }
  render(<App />)

  return fake
}

const imported = {
  ...DEFAULT_TITLE_TAGS,
  enabled: true,
  rules: [{ id: 'web', prefix: 'WEB', label: '', icon: 'none', color: '#bfdbfe' } as const],
}

const pickFile = async (content: string): Promise<void> => {
  const input = await screen.findByLabelText('Settings file')

  fireEvent.change(input, { target: { files: [new File([content], 'settings.json')] } })
}

const storedRules = (fake: ReturnType<typeof fakeChrome>): unknown[] =>
  (fake.sync.titleTags as { rules: unknown[] }).rules

describe('settings page', () => {
  beforeEach(() => vi.stubGlobal('JIRAGAMI_DEV_PROFILE', null))

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('opens the privacy statement from the shared footer while no policy page exists', async () => {
    setUp()

    const footer = await screen.findByRole('navigation', { name: 'Project links' })

    expect(within(footer).getByRole('link', { name: 'Website' }).getAttribute('href')).toBe('https://shkodiak.com')
    fireEvent.click(within(footer).getByRole('button', { name: 'Privacy policy' }))
    expect(await screen.findByRole('dialog', { name: 'Privacy' })).toBeDefined()
  })

  it('shows a short empty state, not an empty table, for a group without rules', async () => {
    setUp()

    expect(await screen.findByRole('table', { name: 'Areas' })).toBeDefined()
    expect(screen.queryByRole('table', { name: 'Applications' })).toBeNull()
    expect(screen.getByText('No rules in Applications yet.')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Add rule to Applications' }))
    expect(await screen.findByRole('table', { name: 'Applications' })).toBeDefined()
  })

  it('keeps the size that a layout shows when the layout changes', async () => {
    const fake = setUp({ titleTags: { enabled: true, rules: [rule], display: 'compact' } })
    const radio = (group: string, name: string): HTMLInputElement =>
      within(screen.getByRole('radiogroup', { name: group })).getByRole<HTMLInputElement>('radio', { name })

    await screen.findByRole('radiogroup', { name: 'Badge size' })
    expect(radio('Badge size', 'Small').checked).toBe(true)

    fireEvent.click(radio('Badge appearance', 'Individual'))
    await waitFor(() => expect((fake.sync.titleTags as { size: string }).size).toBe('small'))

    fireEvent.click(radio('Badge size', 'Normal'))
    await waitFor(() => expect((fake.sync.titleTags as { size: string }).size).toBe('normal'))
  })

  it('selects no size while the automatic layout uses both', async () => {
    setUp()

    const sizes = within(await screen.findByRole('radiogroup', { name: 'Badge size' })).getAllByRole<HTMLInputElement>(
      'radio'
    )

    expect(sizes.map((size) => size.checked)).toEqual([false, false])
  })

  it('collapses the prefix settings while off, and keeps every rule', async () => {
    const fake = setUp({ titleTags: { enabled: false, rules: [rule] } })
    const toggle = await screen.findByRole('checkbox', { name: 'Enable title prefixes' })
    const collapsed = (): boolean => screen.getByText('2. Badge rules').matches('[inert] *')

    expect(collapsed()).toBe(true)

    fireEvent.click(toggle)
    await waitFor(() => expect((fake.sync.titleTags as { enabled: boolean }).enabled).toBe(true))
    expect(collapsed()).toBe(false)
    expect(storedRules(fake)).toHaveLength(1)
  })

  it('keeps appearance and the toolbar icon as sections of one card', async () => {
    setUp()

    const sections = await Promise.all(
      ['Appearance', 'Toolbar icon'].map((name) => screen.findByRole('region', { name }))
    )

    expect(within(sections[0]!).getByText('System follows the theme of your operating system.')).toBeDefined()
    expect(within(sections[1]!).getByRole('checkbox', { name: 'Animate toolbar icon' })).toBeDefined()
    expect(screen.queryByText('Subtasks')).toBeNull()
  })

  it('turns a site off and keeps it in the list', async () => {
    const fake = setUp()

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Enable Jiragami on a.atlassian.net' }))

    await waitFor(() => expect(fake.sync.disabledSites).toStrictEqual(['a.atlassian.net']))
    expect(await screen.findByText('Disabled')).toBeDefined()
  })

  it('shows the sites that Chrome allows under a wildcard, not a blocked wildcard', async () => {
    const fake = setUp({ domains: ['*.atlassian.net'] })

    expect(await screen.findByText('a.atlassian.net')).toBeDefined()
    expect(screen.queryByText('*.atlassian.net')).toBeNull()
    expect(screen.queryByText(/No access|Chrome access needed/)).toBeNull()
    expect(screen.getByText('Allowed websites (1)')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Remove a.atlassian.net' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }))
    await waitFor(() =>
      expect(fake.spies.permissions.remove).toHaveBeenCalledWith({ origins: ['https://a.atlassian.net/*'] })
    )
    expect(fake.sync.domains).toStrictEqual(['*.atlassian.net'])
  })

  it('says how to add a site when Chrome allows none yet', async () => {
    setUp({ domains: ['*.atlassian.net'] }, [])

    expect(await screen.findByText(/click the Jiragami button/)).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Allow access' })).toBeNull()
  })

  it('asks for access to a site of the user that Chrome does not allow here', async () => {
    setUp({ domains: ['jira.example.com'] }, [])

    expect(await screen.findByText('Chrome access needed on this computer.')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Allow access' })).toBeDefined()
  })

  it('does not add a site when Chrome refuses access', async () => {
    const fake = setUp()

    fake.spies.permissions.request.mockResolvedValue(false)
    await screen.findByText('a.atlassian.net')
    fireEvent.input(screen.getByRole('textbox', { name: 'Jira site' }), { target: { value: 'b.atlassian.net' } })
    fireEvent.click(screen.getByRole('button', { name: '+ Add site' }))

    expect(await screen.findByText(/Chrome did not allow access/)).toBeDefined()
    expect(fake.sync.domains).toStrictEqual(['a.atlassian.net'])
  })

  it('does not save a duplicate prefix', async () => {
    const fake = setUp({
      titleTags: { enabled: true, rules: [rule, { ...rule, id: 'r2', prefix: 'UI' }] },
    })
    const second = await screen.findByRole('textbox', { name: 'Prefix of rule 2' })

    fireEvent.input(second, { target: { value: 'api' } })

    expect(second.getAttribute('aria-invalid')).toBe('true')
    fireEvent.blur(second)
    expect((second as HTMLInputElement).value).toBe('UI')
    expect((fake.sync.titleTags as { rules: unknown[] }).rules).toHaveLength(2)
  })

  const addRow = async (group: string): Promise<HTMLElement> => {
    fireEvent.click(await screen.findByRole('button', { name: `Add rule to ${group}` }))

    return screen.getByRole('textbox', { name: `New value in ${group}` })
  }

  it('adds a row with the focus in it, saves it with Enter, and warns about a long value', async () => {
    const fake = setUp()
    const field = await addRow('Areas')

    expect(field.matches(':focus')).toBe(true)
    fireEvent.input(field, { target: { value: 'tag improvements' } })
    expect(screen.getByText(/takes much room/)).toBeDefined()
    fireEvent.keyDown(field, { key: 'Enter' })

    await waitFor(() => expect(storedRules(fake)).toMatchObject([{ prefix: 'API' }, { prefix: 'tag improvements' }]))
    expect(screen.queryByRole('textbox', { name: 'New value in Areas' })).toBeNull()
  })

  it('does not add a value that has a rule, and drops an empty row', async () => {
    const fake = setUp()
    const field = await addRow('Areas')

    fireEvent.input(field, { target: { value: 'api' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(field.getAttribute('aria-invalid')).toBe('true')

    fireEvent.input(field, { target: { value: '' } })
    fireEvent.blur(field)
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'New value in Areas' })).toBeNull())
    expect(storedRules(fake)).toStrictEqual([rule])
  })

  it('saves which formats mark a prefix, and keeps at least one', async () => {
    const fake = setUp()
    const brackets = await screen.findByRole<HTMLInputElement>('checkbox', { name: '[BE] Title' })

    expect(brackets.disabled).toBe(true)
    fireEvent.click(screen.getByRole('checkbox', { name: 'BE: Title' }))
    await waitFor(() => expect((fake.sync.titleTags as { format: string[] }).format).toEqual(['[]', ':']))
  })

  it('adds a quiet rule to the first group and a colored one to the second', async () => {
    const fake = setUp()

    for (const [group, value] of [
      ['Applications', 'WEB'],
      ['Areas', 'BE'],
    ] as const) {
      const field = await addRow(group)

      fireEvent.input(field, { target: { value } })
      fireEvent.blur(field)
    }

    await waitFor(() =>
      expect(storedRules(fake)).toMatchObject([
        { prefix: 'API' },
        { prefix: 'WEB', group: 'application', color: '#cbd5e1', icon: 'none' },
        { prefix: 'BE', color: '#bfdbfe', icon: 'tag' },
      ])
    )
  })

  it('shows an example built from the rules, with one badge per value, until the user types', async () => {
    setUp({
      titleTags: {
        enabled: true,
        rules: [
          { ...rule, id: 'w', prefix: 'WEB', group: 'application' },
          { ...rule, id: 'i', prefix: 'IOS', group: 'application' },
          { ...rule, id: 'b', prefix: 'BE' },
        ],
      },
    })

    const sample = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Example summary' })
    const card = screen.getByRole('figure', { name: 'Card preview' })
    const badges = (): (string | undefined)[] =>
      [...card.innerHTML.matchAll(/data-jiragami-text="([^"]*)"/g)].map((match) => match[1])

    expect(sample.value).toBe('[WEB,IOS:BE] Fix validation')
    await waitFor(() => expect(badges()).toEqual(['WEB', 'IOS', 'BE']))

    fireEvent.input(sample, { target: { value: '[BE] Other' } })
    await waitFor(() => expect(badges()).toEqual(['BE']))
  })

  it('shows one table per group, with every field in the row', async () => {
    setUp({ titleTags: { enabled: true, rules: [rule, { ...rule, id: 'r2', prefix: 'WEB', group: 'application' }] } })

    const areas = await screen.findByRole('table', { name: 'Areas' })

    expect(screen.getByRole('table', { name: 'Applications' })).toBeDefined()
    expect(
      within(areas)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent)
    ).toEqual(['Prefix', 'Label', 'Icon', 'Color', 'Preview', 'Delete'])
    expect(within(areas).getByRole('textbox', { name: 'Prefix of rule 1' })).toBeDefined()
    expect(within(areas).getByRole('button', { name: /^Icon: / })).toBeDefined()
    expect(within(areas).getByRole('button', { name: /^Color: / })).toBeDefined()
  })

  it('removes a prefix rule and saves', async () => {
    const fake = setUp()

    fireEvent.click(await screen.findByRole('button', { name: 'Remove rule API' }))

    await waitFor(() => expect((fake.sync.titleTags as { rules: unknown[] }).rules).toStrictEqual([]))
  })

  it('applies the appearance from synced settings', async () => {
    setUp({ appearance: 'dark' })

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'))
  })
})

describe('rule groups', () => {
  it('explains each group in a help popover', async () => {
    setUp()

    for (const name of ['Applications', 'Areas']) {
      expect(await screen.findByRole('button', { name: `About ${name}` })).toBeDefined()
    }
  })
})

describe('support links', () => {
  beforeEach(() => vi.stubGlobal('JIRAGAMI_DEV_PROFILE', null))

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('offers the issue tracker and an email to the author', async () => {
    setUp()

    const issue = await screen.findByRole('link', { name: /Report an issue/ })

    expect(issue.getAttribute('href')).toBe('https://github.com/fluxuator/Jiragami/issues/new')
    expect(screen.getByRole('link', { name: /Contact support/ }).getAttribute('href')).toMatch(/^mailto:/)
  })

  it('replaces the rules from a file after a confirmation, also for the same file again', async () => {
    const fake = setUp()

    await pickFile(titleTagFile(imported))
    fireEvent.click(await screen.findByRole('button', { name: 'Replace' }))
    await waitFor(() =>
      expect(storedRules(fake)).toMatchObject(
        imported.rules.map(({ prefix, color, icon }) => ({ prefix, color, icon }))
      )
    )

    await pickFile(titleTagFile(imported))
    expect(await screen.findByRole('button', { name: 'Replace' })).toBeDefined()
  })

  it('keeps the rules when the file is not JSON', async () => {
    const fake = setUp()

    await pickFile('not json')

    expect((await screen.findByRole('alert')).textContent).toBe('The file is not valid JSON.')
    expect(storedRules(fake)).toStrictEqual([rule])
  })

  it('keeps the rules when Chrome refuses to store them', async () => {
    const fake = setUp()

    await screen.findByLabelText('Settings file')
    vi.spyOn(chrome.storage.sync, 'set').mockRejectedValue(new Error('QUOTA_BYTES_PER_ITEM quota exceeded'))
    await pickFile(titleTagFile(imported))
    fireEvent.click(await screen.findByRole('button', { name: 'Replace' }))

    expect((await screen.findByRole('alert')).textContent).toMatch(/do not fit in Chrome sync storage/)
    expect(storedRules(fake)).toStrictEqual([rule])
    expect(screen.getByRole('textbox', { name: 'Prefix of rule 1' })).toHaveProperty('value', 'API')
  })

  it('does not blame the size when Chrome fails for another reason', async () => {
    setUp()

    await screen.findByLabelText('Settings file')
    vi.spyOn(chrome.storage.sync, 'set').mockRejectedValue(
      new Error('This request exceeds the MAX_WRITE_OPERATIONS_PER_MINUTE quota.')
    )
    await pickFile(titleTagFile(imported))
    expect(await screen.findByText(/^The file has 1 rule\./)).toBeDefined()
    fireEvent.click(await screen.findByRole('button', { name: 'Replace' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Chrome did not save the rules. The current rules stay. Try again in a minute.'
    )
  })

  it('still saves an edit from just before an import that fails', async () => {
    const fake = setUp()

    await pickFile(titleTagFile(imported))

    const replace = await screen.findByRole('button', { name: 'Replace' })

    vi.spyOn(chrome.storage.sync, 'set').mockRejectedValueOnce(new Error('QUOTA_BYTES quota exceeded'))
    fireEvent.input(screen.getByRole('textbox', { name: 'Prefix of rule 1', hidden: true }), {
      target: { value: 'WEBAPP' },
    })
    fireEvent.click(replace)
    await screen.findByRole('alert')

    await waitFor(() => expect(storedRules(fake)).toMatchObject([{ prefix: 'WEBAPP' }]))
  })

  it('exports the rules in the format it imports', async () => {
    const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:rules')

    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = vi.fn()

    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    setUp()

    fireEvent.click(await screen.findByRole('button', { name: 'Export settings' }))

    const text = await createObjectURL.mock.calls[0]![0].text()

    expect((JSON.parse(text) as { prefixes: object }).prefixes).toHaveProperty(rule.prefix)
    expect(click).toHaveBeenCalledOnce()
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('jiragami-settings.json')
  })

  it('shows the rules management buttons and resets the rules only after a confirmation', async () => {
    const fake = setUp()

    expect(await screen.findByRole('button', { name: 'Import settings' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'Export settings' })).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Defaults' }))
    expect(await screen.findByRole('dialog', { name: 'Reset to defaults?' })).toBeDefined()
    expect(storedRules(fake)).toStrictEqual([rule])

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(storedRules(fake)).toStrictEqual([]))
  })

  it('explains the reset buttons in a help popover', async () => {
    setUp()

    fireEvent.click(await screen.findByRole('button', { name: 'About reset rules' }))

    const help = await screen.findByRole('dialog', { name: 'Reset rules' })

    expect(within(help).getByText(/removes all rules/)).toBeDefined()
  })
})
