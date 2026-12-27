import { JiraFacts } from 'shared/jira-facts'

/** What a bug report needs about this Jira. No address, project or ticket: the site is only "which kind". */
export function jiraFacts(host: string): JiraFacts {
  const page = document.documentElement
  const known = (value: string | null | undefined): string => ((value ?? '') === '' ? 'unknown' : String(value))

  return {
    build: known(document.querySelector('meta[name="ajs-build-number"]')?.getAttribute('content')),
    adapter: known(page.dataset.jiragamiAdapter),
    api: known(page.dataset.jiragamiApi),
    hosting: host.endsWith('.atlassian.net') ? 'atlassian.net' : 'own domain',
    language: known(page.lang),
  }
}
