import { useContext, useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { Menu } from '../components/Menu'
import { GoTo, Shell, SiteLink } from '../components/Shell'
import { addClient, deleteDemo, getClients, keepDemo, showCode, type ClientSummary } from '../lib/demo'
import { KIND_NAMES } from '../lib/text'
import { usePolling } from '../lib/usePolling'

export type Login = { code: string; onSignOut: (reason?: string) => void }

const EMPTY = { name: '', contact: '', project_name: '' }

export type Turn = 'you' | 'client' | 'done'
type Filter = 'all' | Turn

/** What happens next with this client, and whose turn it is. */
export function nextStep(client: ClientSummary): { turn: Turn; text: string } {
  const { unanswered, counts } = client
  if (!client.project_type) return { turn: 'client', text: 'No request yet' }
  if (!client.started) return { turn: 'you', text: 'New request to read' }
  if (unanswered) return { turn: 'client', text: `${unanswered} ${unanswered === 1 ? 'question' : 'questions'} to answer` }
  if (counts.unclear + counts.missing === 0) return { turn: 'done', text: 'Ready to quote' }
  return { turn: 'you', text: 'Send the next questions' }
}

const TURNS: Record<Turn, string> = { you: 'Your turn', client: 'Waiting for client', done: 'Ready' }
const ORDER: Turn[] = ['you', 'client', 'done']

export const TurnLabel = ({ turn }: { turn: Turn }) => <span className={`turn turn-${turn}`}>{TURNS[turn]}</span>

/** How much of the brief is clear, as a bar and in words. */
function Progress({ client }: { client: ClientSummary }) {
  const { confirmed, unclear, missing } = client.counts
  const all = confirmed + unclear + missing
  if (all === 0) return <span className="small">Not started</span>
  return (
    <div className="progress">
      <span className="small">
        {confirmed} of {all} points clear
      </span>
      <span className="bar" aria-hidden="true">
        <span style={{ width: `${(confirmed / all) * 100}%` }} />
      </span>
    </div>
  )
}

export function DeveloperPage({ code, onSignOut }: Login) {
  const goTo = useContext(GoTo)
  const { data: clients, problem } = usePolling(() => getClients(code), (error) => onSignOut(error.message))
  const [draft, setDraft] = useState(EMPTY)
  const [failed, setFailed] = useState('')
  const [working, setWorking] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')

  async function run(work: () => Promise<void>) {
    setWorking(true)
    setFailed('')
    try {
      await work()
    } catch (error) {
      setFailed(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
    }
    setWorking(false)
  }

  function add(event: FormEvent) {
    event.preventDefault()
    if (Object.values(draft).some((text) => !text.trim())) return setFailed('Please fill in all three fields.')
    void run(async () => goTo(`/developer/${(await addClient(code, draft)).id}`))
  }

  function remove() {
    if (!window.confirm('Delete this demo with all its clients? All logins stop working. This cannot be undone.')) return
    void run(async () => {
      await deleteDemo(code)
      keepDemo('')
      onSignOut('Your demo was deleted. A new one has been started.')
    })
  }

  const field = (id: keyof typeof EMPTY, label: string) => (
    <div className="stack">
      <label htmlFor={id}>{label}</label>
      <input id={id} value={draft[id]} maxLength={80} onChange={(event) => setDraft({ ...draft, [id]: event.target.value })} />
    </div>
  )

  const list = (clients ?? [])
    .map((client) => ({ client, next: nextStep(client) }))
    .sort((a, b) => ORDER.indexOf(a.next.turn) - ORDER.indexOf(b.next.turn))
  const count = (turn: Turn) => list.filter((each) => each.next.turn === turn).length
  const shown = list.filter((each) => filter === 'all' || each.next.turn === filter)
  const filters: [Filter, string, number][] = [
    ['all', 'All', list.length],
    ...ORDER.map((turn): [Filter, string, number] => [turn, TURNS[turn], count(turn)]),
  ]

  return (
    <Shell menuAtSide nav={<Menu onSignOut={() => onSignOut()} />}>
      <div>
        <h1 tabIndex={-1} className="intro-heading page-title">
          Your clients
        </h1>
        {clients && (
          <p>{count('you') ? `${count('you')} of ${list.length} need your next step.` : 'Nothing needs you right now.'}</p>
        )}
      </div>
      {(failed || problem) && (
        <p role="alert" className="notice notice-problem">
          {failed || problem}
        </p>
      )}
      {!clients && !problem && <p role="status">Loading your clients…</p>}
      {clients && (
        <section className="work-list">
          <div className="filters" role="group" aria-label="Show">
            {filters.map(([value, label, number]) => (
              <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
                {label} <span>{number}</span>
              </button>
            ))}
          </div>
          <div className="row row-heads" aria-hidden="true">
            <span>Client</span>
            <span>Project</span>
            <span>Brief</span>
            <span>Next step</span>
          </div>
          <ul className="plain" aria-label="Clients">
            {shown.map(({ client, next }) => (
              <li key={client.id} className="row">
                <div>
                  <h2>{client.name}</h2>
                  {client.contact !== client.name && <span className="small">{client.contact}</span>}
                </div>
                <div>
                  {client.project_name}
                  {client.project_type && <span className="small">{KIND_NAMES[client.project_type]}</span>}
                </div>
                <Progress client={client} />
                <div>
                  <TurnLabel turn={next.turn} />
                  <span className="small">
                    {next.text}
                    {client.waiting > 0 && '. Extra work waits for a clear yes'}
                  </span>
                </div>
                <SiteLink to={`/developer/${client.id}`} className="button">
                  Open<span className="only-read"> {client.name}</span>
                  <Icon name="arrow" />
                </SiteLink>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="row">No clients here.</p>}
        </section>
      )}
      <details className="panel">
        <summary>Add a client</summary>
        <form className="stack" onSubmit={add}>
          {field('name', 'Client or company')}
          {field('contact', 'Contact person')}
          {field('project_name', 'Project name')}
          <p className="small">Use made-up details only. This is a demo.</p>
          <div className="actions">
            <button className="primary" disabled={working}>
              Add client
            </button>
          </div>
        </form>
      </details>
      <footer className="actions">
        <p className="small">
          Your own sign-in code, for another device: <strong>{showCode(code)}</strong>
        </p>
        <button type="button" disabled={working} onClick={remove}>
          Delete this demo
        </button>
      </footer>
    </Shell>
  )
}
