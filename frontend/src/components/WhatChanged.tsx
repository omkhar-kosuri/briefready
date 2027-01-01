import type { PastChange } from '../lib/types'

const SHOWN = 5

/** Old value, new value and cause of every change, newest first. */
export function WhatChanged({ history }: { history: PastChange[] }) {
  const newest = [...history].reverse()
  return (
    <section className="panel what-changed" aria-labelledby="changes-title">
      <h2 id="changes-title">What Changed</h2>
      <p className="small">
        {history.length === 0
          ? 'Nothing has changed since this brief was started.'
          : 'The newest change comes first. Undo also takes a change out of this list.'}
      </p>
      <ChangeList changes={newest.slice(0, SHOWN)} />
      {newest.length > SHOWN && (
        <details>
          <summary>Show older changes ({newest.length - SHOWN})</summary>
          <ChangeList changes={newest.slice(SHOWN)} />
        </details>
      )}
    </section>
  )
}

function ChangeList({ changes }: { changes: PastChange[] }) {
  return (
    <ul className="changes">
      {changes.map((change, index) => (
        <li key={index} className="change">
          <h3>{change.title}</h3>
          <dl className="values">
            <dt>Before</dt>
            <dd>{change.before}</dd>
            <dt>After</dt>
            <dd>{change.after}</dd>
            <dt>Cause</dt>
            <dd>{change.cause}</dd>
          </dl>
        </li>
      ))}
    </ul>
  )
}
