import type { Consequence as Item } from '../lib/demo'
import { Consequence } from './Consequence'

const STATES: Record<Item['state'], string> = {
  offered: 'Only if the client chooses it and then says yes',
  waiting: 'Waiting for a clear yes from the client',
  discussing: 'The client answered in their own words',
  agreed: 'The client said yes',
  declined: 'The client said no, so it is not in the brief',
}

/** The same list on the developer's and the client's login. */
export function ConsequenceList({ items }: { items: Item[] }) {
  const chosen = items.filter((item) => item.state !== 'offered')
  const offered = items.filter((item) => item.state === 'offered')
  const show = (list: Item[]) => (
    <ul className="plain stack">
      {list.map((item) => (
        <li key={item.code + item.state}>
          <Consequence
            feature={`${item.feature} (${item.code})`}
            consequence={item.consequence}
            scope={item.scope}
            status={STATES[item.state]}
          />
        </li>
      ))}
    </ul>
  )
  return (
    <section className="panel stack" aria-labelledby="consequences-title">
      <h2 id="consequences-title">Consequences</h2>
      <p className="small">What each choice means for the work. Both logins show the same list.</p>
      {chosen.length > 0 ? show(chosen) : <p>No choice has added work so far.</p>}
      {offered.length > 0 && (
        <details>
          <summary>Open choices that would add work ({offered.length})</summary>
          {show(offered)}
        </details>
      )}
    </section>
  )
}
