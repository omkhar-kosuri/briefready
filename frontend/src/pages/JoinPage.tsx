import { useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { Shell } from '../components/Shell'
import { EXAMPLES, getMe, openExample } from '../lib/demo'

type Props = { message: string; onSignIn: (code: string, role: 'developer' | 'client') => void }

/** Where a client opens their project: with the freelancer's code, or with a short code to try it. */
export function JoinPage({ message, onSignIn }: Props) {
  const [typed, setTyped] = useState('')
  const [problem, setProblem] = useState(message)
  const [working, setWorking] = useState(false)

  async function enter(text: string) {
    const code = text.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (!code) return setProblem('Please type your code.')
    setWorking(true)
    setProblem('')
    try {
      const example = EXAMPLES.find((each) => each.code === code)
      if (example) onSignIn(await openExample(example), 'client')
      else onSignIn(code, (await getMe(code)).role)
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
      setWorking(false)
    }
  }

  function open(event: FormEvent) {
    event.preventDefault()
    void enter(typed)
  }

  return (
    <Shell>
      <div className="join">
        <div className="stack">
          <h1 tabIndex={-1} className="intro-heading">
            Open your project
          </h1>
          <p>Use the code from your freelancer. No code yet? Write a new request.</p>
          {problem && (
            <p role="alert" className="notice notice-problem">
              {problem}
            </p>
          )}
          <form className="stack" onSubmit={open}>
            <label htmlFor="code">Your code</label>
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
              <button type="button" disabled={working} onClick={() => void enter('NEW')}>
                Write a new request
              </button>
            </div>
          </form>
          <p role="status" className="small">
            {working && 'Opening. The free server can need a minute to wake up.'}
          </p>
        </div>
        <section aria-labelledby="examples-title">
          <h2 id="examples-title">Codes to try</h2>
          <ul className="plain examples">
            {EXAMPLES.map((example) => (
              <li key={example.code}>
                <button type="button" disabled={working} onClick={() => void enter(example.code)}>
                  <span className="code">{example.code}</span>
                  <span>
                    <strong>{example.title}</strong>
                    <span className="small">{example.text}</span>
                  </span>
                  <Icon name="arrow" />
                </button>
              </li>
            ))}
          </ul>
        </section>
        <p className="small wide">
          This is a demo without passwords. Anyone with a freelancer’s code can open that project, so use made-up details only.
        </p>
      </div>
    </Shell>
  )
}
