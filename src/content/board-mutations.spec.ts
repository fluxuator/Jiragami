import { changedBoardKeys } from 'content/board-mutations'

it('collects changed Jira cards once and ignores extension changes', () => {
  document.body.innerHTML =
    '<div data-board-column-index="0"><div role="listitem">' +
    '<a data-board-card-link href="/browse/AB-1"></a><span id="native"></span>' +
    '<span data-jiragami-own><a data-board-card-link href="/browse/AB-2"></a><span id="ours"></span></span></div></div>'

  const records = [
    { target: document.querySelector('#native'), addedNodes: [], removedNodes: [] },
    { target: document.querySelector('#native'), addedNodes: [], removedNodes: [] },
    { target: document.querySelector('#ours'), addedNodes: [], removedNodes: [] },
  ] as unknown as MutationRecord[]

  expect(changedBoardKeys(records)).toEqual(['AB-1'])
})
