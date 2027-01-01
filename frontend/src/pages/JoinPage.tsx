import { useState, type FormEvent } from 'react'
import { Shell } from '../components/Shell'
import { getMe, openDemo } from '../lib/demo'

type Props = { message: string; onSignIn: (code: string, role: 'developer' | 'client') => void }

/** Where a client opens their project with the code from the freelancer. */
export function JoinPage({ message, onSignIn }: Props) {
  const [typed, setTyped] = useState('')
  const [problem, setProblem] = useState(message)
  const [working, setWorking] = useState(false)

  async function run(work: () => Promise<void>) {
    setWorking(true)
    setProblem('')
    try {
      await work()
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
      setWorking(false)
    }
  }

  function open(event: FormEvent) {
    event.preventDefault()
    const code = typed.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (!code) return setProblem('Please type your invitation code.')
    void run(async () => onSignIn(code, (await getMe(code)).role))
  }

  const openSample = () =>
    void run(async () => {
      const [first] = (await openDemo()).clients
      if (!first) throw new Error('There is no sample client any more. Please ask for an invitation code.')
      onSignIn(first.code, 'client')
    })

  return (
    <Shell>
      <div className="join">
        <img src="/client.webp" alt="" width="580" height="344" />
        <div className="stack">
          <h1 tabIndex={-1} className="intro-heading">
            Open your project
          </h1>
          <p>Your freelancer gives you an invitation code. With it you answer their questions and see what is agreed.</p>
          {problem && (
            <p role="alert" className="notice notice-problem">
              {problem}
            </p>
          )}
          <form className="stack" onSubmit={open}>
            <label htmlFor="code">Invitation code</label>
            <input
              id="code"
              value={typed}
              maxLength={40}
              autoComplete="off"
              placeholder="ABCD-EFGH-JKMN"
              onChange={(event) => setTyped(event.target.value)}
            />
            <div className="actions">
              <button className="primary" disabled={working}>
                Open my project
              </button>
              <button type="button" disabled={working} onClick={openSample}>
                Try it as a sample client
              </button>
            </div>
          </form>
          <p role="status" className="small">
            {working && 'Opening. The free server can need a minute to wake up.'}
          </p>
          <p className="small">This is a demo without passwords. Anyone with a code can open the project, so use made-up details only.</p>
        </div>
      </div>
    </Shell>
  )
}
