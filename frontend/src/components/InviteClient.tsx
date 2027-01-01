import { useState, type FormEvent } from 'react'

/** Gives this brief to a client area, where the client can answer with an invitation code. */
export function InviteClient({ onInvite }: { onInvite: (client: string, projectName: string) => void }) {
  const [client, setClient] = useState('')
  const [name, setName] = useState('')
  const [problem, setProblem] = useState('')

  function invite(event: FormEvent) {
    event.preventDefault()
    if (!client.trim() || !name.trim()) return setProblem('Please fill in both fields.')
    setProblem('')
    onInvite(client.trim(), name.trim())
  }

  return (
    <details className="panel">
      <summary>Let your client answer online</summary>
      <form className="stack" onSubmit={invite}>
        <p>
          You get an invitation code for your client. They open this site, choose “I’m a Client” and answer there. The
          answers come back to you by themselves.
        </p>
        <label htmlFor="invite-client">Client’s name</label>
        <input id="invite-client" value={client} maxLength={80} onChange={(event) => setClient(event.target.value)} />
        <label htmlFor="invite-project">Project name</label>
        <input id="invite-project" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
        {problem && <p role="alert" className="notice notice-problem">{problem}</p>}
        <p className="small">
          This is a demo without passwords, so use made-up details only. The brief is then also kept in our server’s
          memory. It ends after a day without use, or when the server restarts. Anyone with the code can open it.
        </p>
        <div className="actions">
          <button className="primary">Create invitation code</button>
        </div>
      </form>
    </details>
  )
}
