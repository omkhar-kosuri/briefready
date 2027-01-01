import { useEffect, useState } from 'react'
import { getClearMessage } from '../lib/api'
import type { ClearMessage, Project } from '../lib/types'
import { CopyBox } from './CopyBox'

const SHOWN = 4

/** The messy request as a clear message. It follows every change of the points. */
export function ClearText({ project }: { project: Project }) {
  const [message, setMessage] = useState<ClearMessage | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let current = true
    setFailed(false)
    getClearMessage(project)
      .then((found) => current && setMessage(found))
      .catch(() => current && setFailed(true))
    return () => {
      current = false
    }
  }, [project])

  if (!message?.text && !failed) return null
  const left = message?.left_out ?? []
  const line = ({ words, why }: ClearMessage['left_out'][number], index: number) => (
    <li key={index}>
      <q>{words}</q>
      <span className="small">{why}</span>
    </li>
  )
  return (
    <section className="clear-text" aria-labelledby="clear-title">
      <div className="stack">
        <h2 id="clear-title">Clear message</h2>
        {failed ? (
          <p role="alert">The clear message could not be made, because the server did not answer.</p>
        ) : (
          <CopyBox label="Ready to send to your client" text={message?.text ?? ''} button="Copy clear message" rows={9} />
        )}
      </div>
      {left.length > 0 && !failed && (
        <div className="stack">
          <h3>Left out of the message</h3>
          <ul className="plain left-out">{left.slice(0, SHOWN).map(line)}</ul>
          {left.length > SHOWN && (
            <details>
              <summary>{left.length - SHOWN} more</summary>
              <ul className="plain left-out">{left.slice(SHOWN).map(line)}</ul>
            </details>
          )}
        </div>
      )}
    </section>
  )
}
