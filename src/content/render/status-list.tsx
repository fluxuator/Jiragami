import { IssueInfo } from 'content/issues'
import { mount } from 'content/render/mount'
import { CompactRow } from 'content/render/rows'
import { JSX } from 'preact'

export interface ListInput {
  title: string
  keys: string[]
  parentKey: string
  info: (key: string) => IssueInfo | undefined
}

/** The read-only popover of a status badge: the compact rows of its subtasks, as native links. */
export function StatusList({ title, keys, parentKey, info }: ListInput): JSX.Element {
  return (
    <div className="jiragami-popover-body" data-jiragami-own="">
      <div className="jiragami-popover-title" data-jiragami-own="">
        {title}
      </div>
      <ul className="jiragami-rows jiragami-popover-list" data-jiragami-own="">
        {keys.map((key) => (
          <CompactRow key={key} issueKey={key} depth={1} input={{ info, parentKey, showStatus: false }} nav />
        ))}
      </ul>
    </div>
  )
}

export function makeStatusList(input: ListInput): HTMLElement {
  return mount(<StatusList {...input} />)
}
