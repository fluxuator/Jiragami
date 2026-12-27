import { syncAvailability } from 'background/availability'
import { DEFAULT_SETTINGS } from 'shared/settings'

const drawing = vi.hoisted(() => ({ works: true }))

vi.mock('background/icons', () => ({
  cueIcon: () => (drawing.works ? Promise.resolve({}) : Promise.reject(new Error('No canvas'))),
}))

interface Rule {
  actions: { kind: string }[]
}

const action = (kind: string) =>
  class {
    kind = kind
  }

function stubChrome(rejects: (rule: Rule) => boolean = () => false): Rule[] {
  const added: Rule[] = []
  const runtime: { lastError?: { message: string } } = {}

  vi.stubGlobal('chrome', {
    runtime,
    declarativeContent: {
      PageStateMatcher: class {},
      ShowAction: action('show'),
      SetIcon: action('icon'),
      onPageChanged: {
        removeRules: (_ids: string[], done: () => void) => done(),
        addRules: ([rule]: Rule[], done: () => void) => {
          runtime.lastError = rejects(rule!) ? { message: 'Bad icon' } : undefined
          if (!runtime.lastError) {
            added.push(rule!)
          }
          done()
        },
      },
    },
  })

  return added
}

const kinds = (rules: Rule[]): string[][] => rules.map((rule) => rule.actions.map(({ kind }) => kind))

describe('the button on Jira pages', () => {
  beforeEach(() => (drawing.works = true))

  it('shows the plus only where the rule turns the button on', async () => {
    const added = stubChrome()

    await syncAvailability(DEFAULT_SETTINGS)
    expect(kinds(added)).toEqual([['show', 'icon']])
  })

  it('still turns the button on when Chrome refuses the icon, or it cannot be drawn', async () => {
    const refused = stubChrome((rule) => rule.actions.length > 1)

    await syncAvailability(DEFAULT_SETTINGS)
    expect(kinds(refused)).toEqual([['show']])

    drawing.works = false

    const undrawn = stubChrome()

    await syncAvailability(DEFAULT_SETTINGS)
    expect(kinds(undrawn)).toEqual([['show']])
  })
})
