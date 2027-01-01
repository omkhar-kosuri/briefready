import { questionMessage } from '../lib/text'
import type { Project, QuestionSet, ReplyPreview } from '../lib/types'
import { CopyBox } from './CopyBox'
import { ExtraWork } from './ExtraWork'
import { ReplyForm } from './ReplyForm'
import { StepHeading } from './StepHeading'

type Props = {
  project: Project
  onAsk: () => void
  onEditSet: (set: QuestionSet) => void
  onPreview: (reply: string, pointId: string) => Promise<ReplyPreview | null>
  onApply: (project: Project) => Promise<boolean>
  /** Filled in when the client has a login of their own and can answer there. */
  clientName: string
}

export function AskStep({ project, onAsk, onEditSet, onPreview, onApply, clientName }: Props) {
  const openSet = project.question_sets.find((set) => set.state === 'open')
  const openCount = project.points.filter((point) => point.status !== 'confirmed').length
  const waiting = project.points.filter((point) => point.awaiting_confirmation)
  const answered = openSet?.questions.filter((question) => question.answer).length ?? 0

  function replaceSet() {
    const question = `Make new questions? Replies to S${openSet?.number} will no longer work.`
    if (window.confirm(question)) onAsk()
  }

  return (
    <>
      <StepHeading>Ask the client</StepHeading>
      {waiting.length > 0 && (
        <p className="notice notice-problem">
          <strong>Awaiting client confirmation:</strong> {waiting.map((point) => point.title).join(', ')}. The next
          question set asks the client to agree to this extra work.
        </p>
      )}
      <div className="split even">
        <section className="panel stack" aria-labelledby="set-title">
          <h2 id="set-title">{openSet ? `Question set S${openSet.number}` : 'Questions'}</h2>
          {openSet && (
            <>
              {answered > 0 && (
                <p>
                  {answered} of {openSet.questions.length} answered. The other answers can still come in.
                </p>
              )}
              {clientName && (
                <p className="notice">
                  {clientName} sees these questions on their login. Answers arrive here by themselves.
                </p>
              )}
              <CopyBox folded={clientName !== ''} label="Message for the client" text={questionMessage(openSet)} button="Copy questions" />
              <ExtraWork set={openSet} onChange={onEditSet} />
              <details>
                <summary>Why we ask</summary>
                <ol>
                  {openSet.questions.map((question) => (
                    <li key={question.number}>{question.why_it_matters}</li>
                  ))}
                </ol>
              </details>
            </>
          )}
          {!openSet && openCount > 0 && (
            <p>BriefReady asks about the most important open points first, up to five at a time.</p>
          )}
          {openCount === 0 ? (
            <p>Every point is settled, so there is nothing to ask.</p>
          ) : (
            <div className="actions">
              <button type="button" className={openSet ? undefined : 'primary'} onClick={openSet ? replaceSet : onAsk}>
                {openSet ? 'Make new questions' : clientName ? `Send the next questions to ${clientName}` : 'Make the next questions'}
              </button>
            </div>
          )}
        </section>
        {openCount > 0 && <ReplyForm project={project} onPreview={onPreview} onApply={onApply} />}
      </div>
    </>
  )
}
