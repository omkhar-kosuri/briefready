import { useEffect, useState } from 'react'
import type { Project, ReplyPreview } from '../lib/types'
import { Consequence } from './Consequence'
import { Icon } from './Icon'
import { StatusLabel } from './StatusLabel'

type Props = {
  project: Project
  reply: string
  onType: (reply: string) => void
  onPreview: (reply: string, pointId: string) => Promise<ReplyPreview | null>
  onApply: (project: Project) => Promise<boolean>
}

/** What the brief said about a point until now. */
function wordsBefore(project: Project, id: string): string {
  const point = project.points.find((each) => each.id === id)
  if (!point?.evidence) return 'No answer yet'
  return point.evidence.source === 'request' ? `“${point.evidence.quote}”` : point.value
}

export function ReplyForm({ project, reply, onType, onPreview, onApply }: Props) {
  const [pointId, setPointId] = useState('')
  const [preview, setPreview] = useState<ReplyPreview | null>(null)
  // A preview belongs to one version of the project. After Undo or new questions it is out of date.
  // An old preview must not be applied to a new reply either.
  useEffect(() => setPreview(null), [project, reply])
  useEffect(() => setPointId(''), [reply])

  const openSet = project.question_sets.find((set) => set.state === 'open')
  const openPoints = project.points.filter((point) => point.status !== 'confirmed')
  // No codes were found, so the user says which point the sentence is about.
  const isSentence = preview !== null && preview.other_words !== '' && preview.changes.length === 0
  const canApply = preview !== null && preview.changes.length > 0

  return (
    <form
      className="panel stack"
      aria-labelledby="reply-title"
      onSubmit={async (event) => {
        event.preventDefault()
        setPreview(await onPreview(reply, pointId))
      }}
    >
      <h2 id="reply-title">Client’s reply</h2>
      <label htmlFor="reply">Paste the reply</label>
      <textarea
        id="reply"
        rows={3}
        value={reply}
        maxLength={2000}
        placeholder={openSet ? `S${openSet.number}: 1B 2A` : undefined}
        aria-describedby="reply-help"
        onChange={(event) => onType(event.target.value)}
      />
      <p id="reply-help" className="small">
        Reply Codes such as {openSet ? `S${openSet.number}: 1B 2A` : 'S1: 1B 2A'}, or a normal sentence.
      </p>
      {(isSentence || pointId) && (
        <>
          <label htmlFor="about">Which point is this about?</label>
          <select
            id="about"
            value={pointId}
            onChange={(event) => {
              setPointId(event.target.value)
              setPreview(null)
            }}
          >
            <option value="">Choose a point</option>
            {openPoints.map((point) => (
              <option key={point.id} value={point.id}>
                {point.title}
              </option>
            ))}
          </select>
        </>
      )}
      <div className="actions">
        <button className={canApply ? undefined : 'primary'}>Preview the changes</button>
      </div>
      <div role="status" className="stack">
        {isSentence && (
          <p>This is a normal sentence without Reply Codes. Choose the point it is about, then preview again.</p>
        )}
        {canApply && (
          <>
            <ul className="points" aria-label="Changes">
              {preview.changes.map((change, index) => (
                <li key={index} className="change">
                  <h3>{change.title}</h3>
                  {change.point_id && (
                    <dl className="before-after">
                      <div>
                        <dt>Before</dt>
                        <dd>
                          <StatusLabel status={change.before} />
                          <span>{wordsBefore(project, change.point_id)}</span>
                        </dd>
                      </div>
                      <Icon name="arrow" />
                      <div>
                        <dt>After</dt>
                        <dd>
                          <StatusLabel status={change.after} />
                          <span>
                            {change.value || 'Still open'}
                            {change.excluded && ' (not wanted)'}
                          </span>
                        </dd>
                      </div>
                    </dl>
                  )}
                  <p className="small">{change.note}</p>
                  {change.scope && (
                    <Consequence
                      feature={change.value}
                      consequence={change.consequence}
                      scope={change.scope}
                      status="Awaiting client confirmation"
                    />
                  )}
                </li>
              ))}
            </ul>
            {preview.other_words && (
              <p className="notice">
                These words belong to no question and are not used: “{preview.other_words}”. To use them, paste
                them on their own afterwards.
              </p>
            )}
            <p>Nothing has changed yet.</p>
          </>
        )}
      </div>
      {canApply && (
        <div className="actions">
          <button
            type="button"
            className="primary"
            onClick={async () => {
              // When it could not be saved, the reply stays here to try again.
              if (!(await onApply(preview.project))) return
              onType('')
              setPreview(null)
            }}
          >
            Apply
          </button>
        </div>
      )}
    </form>
  )
}
