import { jiraFacts } from 'content/jira-facts'

afterEach(() => {
  document.head.innerHTML = ''
  delete document.documentElement.dataset.jiragamiAdapter
  delete document.documentElement.dataset.jiragamiApi
})

describe('jiraFacts', () => {
  it('names the Jira build and what Jiragami uses, and never the site', () => {
    document.head.innerHTML = '<meta name="ajs-build-number" content="100300">'
    document.documentElement.dataset.jiragamiAdapter = 'board-2026-12'
    document.documentElement.dataset.jiragamiApi = 'search-jql'
    document.documentElement.lang = 'de'

    expect(jiraFacts('secret-team.atlassian.net')).toEqual({
      build: '100300',
      adapter: 'board-2026-12',
      api: 'search-jql',
      hosting: 'atlassian.net',
      language: 'de',
    })
  })

  it('says "own domain" elsewhere, and "unknown" for what the page does not tell', () => {
    document.documentElement.lang = ''

    expect(jiraFacts('jira.secret.example')).toEqual({
      build: 'unknown',
      adapter: 'unknown',
      api: 'unknown',
      hosting: 'own domain',
      language: 'unknown',
    })
  })
})
