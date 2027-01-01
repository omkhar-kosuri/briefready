import { useState, type FormEvent } from 'react'
import { approvalRequest } from '../lib/text'
import type { Approval, Brief } from '../lib/types'
import { CopyBox } from './CopyBox'

type Props = { brief: Brief; saved: Approval[]; onChange: (approvals: Approval[]) => void }

const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** Both sides approve the same version. The user records it, so it is a note and not a signature. */
export function ApprovalRecord({ brief, saved, onChange }: Props) {
  const [how, setHow] = useState('')
  const [problem, setProblem] = useState('')
  const find = (who: Approval['who']) => brief.approvals.find((each) => each.who === who)
  const mine = find('freelancer')
  const theirs = find('client')

  function record(who: Approval['who'], words: string) {
    onChange([...saved.filter((each) => each.who !== who), { who, version: brief.version, when: today(), how: words }])
  }

  function recordClient(event: FormEvent) {
    event.preventDefault()
    if (!how.trim()) return setProblem('Please write how the client approved it, for example “WhatsApp message”.')
    setProblem('')
    record('client', how.trim())
  }

  const state = (approval: Brief['approvals'][number] | undefined) => {
    if (!approval) return 'Not yet'
    const words = `${approval.when}${approval.how && `, ${approval.how}`}`
    return approval.current ? `Approved on ${words}` : `Approved an earlier version on ${words}. Please approve again.`
  }

  return (
    <section aria-labelledby="approval-title" className={brief.ready_to_quote ? undefined : 'not-printed'}>
      <h2 id="approval-title">Approval</h2>
      {!brief.ready_to_quote ? (
        <p className="small">You and your client can approve the brief when every point is settled.</p>
      ) : (
        <div className="stack">
          <p className="small">
            Version {brief.version}. Changing the brief ends an approval. This is your own record, not a signature.
          </p>
          <dl className="approvals">
            <dt>You</dt>
            <dd>{state(mine)}</dd>
            <dt>Client</dt>
            <dd>{state(theirs)}</dd>
          </dl>
          {!mine?.current && (
            <button type="button" className="fit" onClick={() => record('freelancer', '')}>
              I approve this version
            </button>
          )}
          {!theirs?.current && (
            <div className="stack not-printed">
              <CopyBox folded label="Approval request as plain text" text={approvalRequest(brief)} button="Copy approval request" />
              <form className="stack" onSubmit={recordClient}>
                <label htmlFor="approved-how">How did the client approve this version?</label>
                <input id="approved-how" value={how} maxLength={200} onChange={(event) => setHow(event.target.value)} />
                {problem && <p role="alert">{problem}</p>}
                <button className="fit">Record the client’s approval</button>
              </form>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
