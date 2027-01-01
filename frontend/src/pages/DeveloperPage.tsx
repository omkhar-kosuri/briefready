import { useContext, useState, type FormEvent } from 'react'
import { GoTo, Shell, SiteLink } from '../components/Shell'
import { STATUS_WORDS } from '../components/StatusLabel'
import { addClient, deleteDemo, getClients, keepDemo, showCode, type ClientSummary } from '../lib/demo'
import { usePolling } from '../lib/usePolling'

export type Login = { code: string; onSignOut: (reason?: string) => void }

const EMPTY = { name: '', contact: '', project_name: '' }

function nextStep(client: ClientSummary): string {
  if (!client.project_type) return 'No request yet'
  if (client.unanswered) return `${client.unanswered} ${client.unanswered === 1 ? 'question waits' : 'questions wait'} for the client`
  if (client.counts.unclear + client.counts.missing === 0) return 'Ready to quote'
  return 'Ready for your next questions'
}

export function DeveloperPage({ code, onSignOut }: Login) {
  const goTo = useContext(GoTo)
  const { data: clients, problem } = usePolling(() => getClients(code), (error) => onSignOut(error.message))
  const [draft, setDraft] = useState(EMPTY)
  const [failed, setFailed] = useState('')
  const [working, setWorking] = useState(false)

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

  return (
    <Shell
      nav={
        <button type="button" onClick={() => onSignOut()}>
          Sign out
        </button>
      }
    >
      <div className="intro">
        <h1 tabIndex={-1} className="intro-heading">
          Your clients
        </h1>
        <p>Choose a client to open their dashboard. Nothing is shared between clients.</p>
      </div>
      {(failed || problem) && (
        <p role="alert" className="notice notice-problem">
          {failed || problem}
        </p>
      )}
      {!clients && !problem && <p role="status">Loading your clients…</p>}
      {clients && (
        <ul className="plain clients" aria-label="Clients">
          {clients.map((client) => (
            <li key={client.id} className="panel stack">
              <h2>{client.name}</h2>
              <p>
                {client.project_name}
                <br />
                <span className="small">Contact: {client.contact}</span>
              </p>
              {client.project_type && (
                <p className="counts">
                  {(['confirmed', 'unclear', 'missing'] as const).map((status) => (
                    <span key={status} className={`status-label status-${status}`}>
                      {client.counts[status]} {STATUS_WORDS[status]}
                    </span>
                  ))}
                </p>
              )}
              <p>
                <strong>{nextStep(client)}</strong>
              </p>
              {client.waiting > 0 && <p className="small">Extra work waits for a clear yes.</p>}
              <SiteLink to={`/developer/${client.id}`} className="button fit">
                Open {client.name}
              </SiteLink>
            </li>
          ))}
        </ul>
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
