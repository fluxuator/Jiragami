import { Request } from 'content/transitions'

/**
 * Which statuses belong to which column of a board. Jira keeps this in the board configuration, and one column can
 * hold several statuses. It is asked only when the user opens the move popover, once per board and page.
 */
const configs = new Map<string, Promise<Map<string, Set<string>> | null>>()

export function boardIdOf(pathname: string): string | null {
  return /\/boards\/(\d+)/.exec(pathname)?.[1] ?? null
}

export function clearBoardConfig(): void {
  configs.clear()
}

interface ApiConfig {
  columnConfig?: { columns?: { name?: string; statuses?: { id?: string }[] }[] }
}

async function load(boardId: string, request: Request): Promise<Map<string, Set<string>> | null> {
  try {
    const response = await request(`/rest/agile/1.0/board/${boardId}/configuration`, {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    })

    if (!response.ok) {
      return null
    }

    const body = (await response.json()) as ApiConfig

    return new Map(
      (body.columnConfig?.columns ?? []).map((column) => [
        (column.name ?? '').toLowerCase(),
        new Set((column.statuses ?? []).map((status) => status.id).filter((id) => id !== undefined)),
      ])
    )
  } catch {
    return null
  }
}

/** The status ids of one column, by its name as the board shows it. Null when Jira does not say it. */
export async function columnStatuses(
  boardId: string,
  columnName: string,
  request: Request = (url, init) => fetch(url, init)
): Promise<Set<string> | null> {
  let config = configs.get(boardId)

  if (!config) {
    config = load(boardId, request)
    configs.set(boardId, config)
  }

  return (await config)?.get(columnName.toLowerCase()) ?? null
}
