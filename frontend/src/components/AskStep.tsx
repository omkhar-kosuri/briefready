import { useState } from 'react'
import { questionMessage } from '../lib/text'
import type { Project, ReplyPreview } from '../lib/types'
import { CopyBox } from './CopyBox'
import { StatusLabel } from './StatusLabel'
import { StepHeading } from './StepHeading'

type Props = {
  project: Project
  onAsk: () => void
  onPreview: (reply: string) => Promise<ReplyPreview | null>
  onApply: (project: Project) => void
}

export function AskStep({ project, onAsk, onPreview, onApply }: Props) {
  const [reply, setReply] = useState('')
  const [preview, setPreview] = useState<ReplyPreview | null>(null)
  const openSet = project.question_sets.find((set) => set.state === 'open')
  const question = openSet?.questions[0]
  const waiting = project.points.filter((point) => point.awaiting_confirmation)

  return (
    <>
      <StepHeading>Ask the client</StepHeading>
      {waiting.map((point) => (
        <p key={point.id} className="notice notice-problem">
          <strong>{point.title}:</strong> {point.reasons[0]} It stays open until the client agrees.
        </p>
      ))}
      {!openSet && (
        <div className="stack panel">
          <p>BriefReady picks the most important open point and writes a short question about it.</p>
          <div className="actions">
            <button type="button" className="primary" onClick={onAsk}>
              Make the next question
            </button>
          </div>
        </div>
      )}
      {openSet && question && (
        <div className="split even">
          <section className="panel stack" aria-labelledby="set-title">
            <h2 id="set-title">Question set S{openSet.number}</h2>
            <p className="small">Why we ask: {question.why_it_matters}</p>
            <CopyBox
              label="Message for the client"
              text={questionMessage(openSet)}
              button="Copy questions"
            />
          </section>
          <form
            className="panel stack"
            aria-labelledby="reply-title"
            onSubmit={async (event) => {
              event.preventDefault()
              setPreview(await onPreview(reply))
            }}
          >
            <h2 id="reply-title">Client’s reply</h2>
            <label htmlFor="reply">Paste the reply</label>
            <input
              id="reply"
              value={reply}
              maxLength={1000}
              placeholder={`S${openSet.number}: 1B`}
              autoComplete="off"
              onChange={(event) => {
                setReply(event.target.value)
                // An old preview must not be applied to a new reply.
                setPreview(null)
              }}
            />
            <div className="actions">
              <button className={preview ? undefined : 'primary'}>Preview the change</button>
            </div>
            <div role="status">
              {preview && (
                <div className="stack">
                  <p>
                    <strong>{preview.change.title}</strong>
                    {preview.change.value && `: ${preview.change.value}`}
                  </p>
                  <p>
                    <StatusLabel status={preview.change.before} /> becomes{' '}
                    <StatusLabel status={preview.change.after} />
                    {preview.change.excluded && ' (not wanted)'}
                  </p>
                  <p>{preview.change.note}</p>
                </div>
              )}
            </div>
            {preview && (
              <div className="actions">
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    onApply(preview.project)
                    setReply('')
                    setPreview(null)
                  }}
                >
                  Apply
                </button>
              </div>
            )}
          </form>
        </div>
      )}
    </>
  )
}
