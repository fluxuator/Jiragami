import { Request } from 'content/jira-request'

/**
 * Which statuses belong to which column of a board. Jira keeps this in the board configuration, and one column can
 * hold several statuses. It is asked once per board and page, and again after a failure.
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
  return (await boardColumns(boardId, request))?.get(columnName.toLowerCase()) ?? null
}

/** Load the same cached board configuration for the overview's column order. */
export async function boardColumns(
  boardId: string,
  request: Request = (url, init) => fetch(url, init)
): Promise<Map<string, Set<string>> | null> {
  let config = configs.get(boardId)

  if (!config) {
    config = load(boardId, request).then((loaded) => {
      if (!loaded) {
        // Not kept: Jira may answer the next time.
        configs.delete(boardId)
      }

      return loaded
    })
    configs.set(boardId, config)
  }

  return config
}

/** Align Jira's configured columns with the indices of columns drawn on the board. */
export function statusColumnPlaces(
  config: Map<string, Set<string>>,
  visible: Map<string, number>
): Map<string, { index: number; name: string }> {
  const columns = [...config.entries()]
  const match = columns.findIndex(([name]) => visible.has(name))
  const offset = match < 0 ? 0 : (visible.get(columns[match]![0]) ?? 0) - match
  const places = new Map<string, { index: number; name: string }>()

  columns.forEach(([name, statuses], position) => {
    for (const status of statuses) {
      places.set(status, { index: visible.get(name) ?? position + offset, name })
    }
  })

  return places
}
