import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Consequence } from '../components/Consequence'
import { ConsequenceList } from '../components/ConsequenceList'
import { Shell } from '../components/Shell'
import { ConflictError } from '../lib/api'
import { getMyProject, sendAnswers, type AskedQuestion } from '../lib/demo'
import { useVagueWords } from '../lib/vague'
import { MarkedText, VagueList } from '../components/Vague'
import { usePolling } from '../lib/usePolling'
import type { Login } from './DeveloperPage'

type Draft = Record<number, { letter: string; words: string }>

export function ClientPage({ code, onSignOut }: Login) {
  const { data: view, problem, show, refresh } = usePolling(() => getMyProject(code), (error) => onSignOut(error.message))
  const [draft, setDraft] = useState<Draft>({})
  const [failed, setFailed] = useState('')
  const [note, setNote] = useState('')
  const [working, setWorking] = useState(false)
  const seen = view?.seen
  const request = useVagueWords(view?.request ?? '')
  const before = useRef(seen)

  // Answers belong to the words the client has read. When those change, choose again.
  useEffect(() => {
    if (before.current !== undefined && before.current !== seen && Object.keys(draft).length > 0) {
      setNote('The questions have changed. Please read them and choose again.')
    }
    before.current = seen
    setDraft({})
  }, [seen])

  async function send(event: FormEvent) {
    event.preventDefault()
    if (!view) return
    const answers = Object.entries(draft).map(([number, answer]) => ({
      number: Number(number),
      letter: answer.letter,
      words: answer.letter === 'X' ? answer.words : '',
    }))
    setNote('')
    if (answers.length === 0) return setFailed('Please answer at least one question.')
    const empty = answers.find((answer) => answer.letter === 'X' && !answer.words.trim())
    if (empty) return setFailed(`Please write your own answer to question ${empty.number}.`)
    setWorking(true)
    setFailed('')
    try {
      const changed = await sendAnswers(code, view.seen, answers)
      setDraft({})
      show(changed)
      setNote(`Your ${answers.length === 1 ? 'answer was' : 'answers were'} sent to ${view.developer}.`)
    } catch (error) {
      if (error instanceof ConflictError) await refresh()
      setFailed(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
    }
    setWorking(false)
  }

  const unanswered = view?.questions.filter((question) => !question.answer).length ?? 0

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
          {view ? view.project_name : 'Your project'}
        </h1>
        {view && (
          <p>
            {view.name}, with {view.developer}
          </p>
        )}
      </div>
      {(failed || problem) && (
        <p role="alert" className="notice notice-problem">
          {failed || problem}
        </p>
      )}
      <div role="status" className="live">
        {note && <p className="notice">{note}</p>}
      </div>
      {!view && !problem && <p role="status">Opening your project…</p>}
      {view && (
        <div className="split client">
          <section className="stack" aria-labelledby="questions-title">
            <h2 id="questions-title">Questions from {view.developer}</h2>
            {view.questions.length === 0 ? (
              <p className="notice">There is nothing to answer now. New questions appear here by themselves.</p>
            ) : (
              <form className="stack" onSubmit={send}>
                <p>
                  {unanswered} of {view.questions.length} still to answer. You can send some now and the rest later.
                </p>
                <fieldset className="stack" disabled={working}>
                  {view.questions.map((question) => (
                    <Question
                      key={`${view.seen}-${question.number}`}
                      question={question}
                      given={draft[question.number]}
                      onChange={(answer) => setDraft({ ...draft, [question.number]: answer })}
                    />
                  ))}
                </fieldset>
                <div className="actions">
                  <button className="primary" disabled={working}>
                    Send my answers
                  </button>
                </div>
              </form>
            )}
          </section>
          <div className="stack side">
            <ConsequenceList items={view.consequences} />
            <section className="panel stack" aria-labelledby="agreed-title">
              <h2 id="agreed-title">What is agreed</h2>
              {view.agreed.length > 0 ? <List items={view.agreed} /> : <p>Nothing yet.</p>}
              {view.open.length > 0 && (
                <>
                  <h3>Still open</h3>
                  <List items={view.open} />
                </>
              )}
            </section>
            <section className="panel stack" aria-labelledby="request-title">
              <h2 id="request-title">Your request</h2>
              <p className="request-text">
                {request.text && request.text === view.request ? (
                  <MarkedText text={request.text} words={request.words} />
                ) : (
                  view.request || `${view.developer} has not added it yet.`
                )}
              </p>
              {request.words.length > 0 && <p className="small">Words underlined in red can mean different things.</p>}
            </section>
          </div>
        </div>
      )}
    </Shell>
  )
}

const List = ({ items }: { items: string[] }) => (
  <ul>
    {items.map((item, index) => (
      <li key={index}>{item}</li>
    ))}
  </ul>
)

type QuestionProps = {
  question: AskedQuestion
  given: { letter: string; words: string } | undefined
  onChange: (answer: { letter: string; words: string }) => void
}

function Question({ question, given, onChange }: QuestionProps) {
  const name = `question-${question.number}`
  const vague = useVagueWords(given?.letter === 'X' ? given.words : '').words
  const answered = question.options.find((option) => option.letter === question.answer)
  if (answered) {
    return (
      <div className="panel">
        <p>
          <strong>
            {question.number}. {question.text}
          </strong>
        </p>
        <p>You answered: {answered.letter === 'X' ? 'in your own words' : answered.text}</p>
      </div>
    )
  }
  return (
    <fieldset className="panel question">
      <legend>
        {question.number}. {question.text}
      </legend>
      <p className="small">{question.why_it_matters}</p>
      {question.extra_work && (
        <Consequence
          feature={question.extra_work.feature}
          consequence={question.extra_work.consequence}
          scope={question.extra_work.scope}
          status="Added only if you say yes"
        />
      )}
      {question.options.map((option) => (
        <div key={option.letter}>
          <label>
            <input
              type="radio"
              name={name}
              checked={given?.letter === option.letter}
              aria-describedby={option.adds_work ? `${name}-${option.letter}` : undefined}
              onChange={() => onChange({ letter: option.letter, words: given?.words ?? '' })}
            />
            {option.text}
          </label>
          {option.adds_work && (
            <p id={`${name}-${option.letter}`} className="small adds-work">
              <strong>{option.consequence}.</strong> Includes: {option.scope}. You will be asked for a clear yes first.
            </p>
          )}
        </div>
      ))}
      {given?.letter === 'X' && (
        <>
          <label htmlFor={`${name}-words`}>Your answer to question {question.number}</label>
          <textarea
            id={`${name}-words`}
            rows={2}
            maxLength={500}
            value={given.words}
            onChange={(event) => onChange({ letter: 'X', words: event.target.value })}
          />
          <div role="status">
            {vague.length > 0 && (
              <>
                <p className="small">These words are vague. Can you be more exact?</p>
                <VagueList words={vague} />
              </>
            )}
          </div>
        </>
      )}
    </fieldset>
  )
}
