import { useEffect, useState } from 'react'
import { questionMessage, replyCodes } from '../lib/text'
import type { Project, QuestionSet, ReplyPreview } from '../lib/types'
import { CopyBox } from './CopyBox'
import { InviteClient } from './InviteClient'
import { ExtraWork } from './ExtraWork'
import { QuestionCard, type Choice } from './QuestionCard'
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
  onInvite?: (client: string, projectName: string) => void
}

export function AskStep({ project, onAsk, onEditSet, onPreview, onApply, clientName, onInvite }: Props) {
  const [reply, setReply] = useState('')
  const [choices, setChoices] = useState<Record<number, Choice>>({})
  const openSet = project.question_sets.find((set) => set.state === 'open')
  const openCount = project.points.filter((point) => point.status !== 'confirmed').length
  const waiting = project.points.filter((point) => point.awaiting_confirmation)
  const answered = openSet?.questions.filter((question) => question.answer).length ?? 0
  const setNumber = openSet?.number ?? 0

  // Choices belong to one question set.
  useEffect(() => setChoices({}), [setNumber])

  function choose(number: number, choice: Choice) {
    const changed = { ...choices, [number]: choice }
    setChoices(changed)
    setReply(replyCodes(setNumber, changed))
  }

  /** Typing replaces the choices, so the cards never show something else than the text. */
  function type(text: string) {
    setChoices({})
    setReply(text)
  }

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
      <div className="split ask">
        <section className="stack" aria-labelledby="set-title">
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
              <CopyBox folded label="Message for the client" text={questionMessage(openSet)} button="Copy questions" />
              {onInvite && <InviteClient onInvite={onInvite} />}
              <p className="small">
                Send the message to your client. If they answered you by phone, choose their answers here. Only choose
                what the client said.
              </p>
              {openSet.questions.map((question) => (
                <QuestionCard
                  key={`${openSet.number}-${question.number}`}
                  question={question}
                  choice={choices[question.number]}
                  onChoose={(choice) => choose(question.number, choice)}
                />
              ))}
              <ExtraWork set={openSet} onChange={onEditSet} />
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
        {openCount > 0 && (
          <ReplyForm project={project} reply={reply} onType={type} onPreview={onPreview} onApply={onApply} />
        )}
      </div>
    </>
  )
}
