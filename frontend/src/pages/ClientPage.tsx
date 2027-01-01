import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Consequence } from '../components/Consequence'
import { ConsequenceList } from '../components/ConsequenceList'
import { Shell } from '../components/Shell'
import { Icon } from '../components/Icon'
import { ConflictError } from '../lib/api'
import { getClients, getMyProject, readDemo, sendAnswers, type AskedQuestion, type ClientView } from '../lib/demo'
import { useVagueWords } from '../lib/vague'
import { MarkedText, VagueList } from '../components/Vague'
import { CopyCode } from '../components/CopyCode'
import { RequestForm } from '../components/RequestForm'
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
  const [isEditing, setIsEditing] = useState(false)
  const freelancerPage = useFreelancerPage(code)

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

  const chosen = Object.keys(draft).length
  const isNew = view !== null && !view.request
  const isWriting = view !== null && view.can_write && (isNew || isEditing)
  const unanswered = view?.questions.filter((question) => !question.answer).length ?? 0

  return (
    <Shell
      nav={
        <button type="button" onClick={() => onSignOut()}>
          Sign out
        </button>
      }
    >
      <div className="client-head">
        <div>
          <h1 tabIndex={-1} className="intro-heading page-title">
            {!view ? 'Your project' : isNew ? 'Write your request' : view.project_name}
          </h1>
          {view && <p>{isNew ? `${view.developer} reads it and asks about anything unclear.` : `${view.name}, with ${view.developer}`}</p>}
        </div>
        {view && !isNew && <CopyCode label="Your code, to come back later" code={code} />}
      </div>
      {view && !isNew && <Stages view={view} unanswered={unanswered} />}
      {(failed || problem) && (
        <p role="alert" className="notice notice-problem">
          {failed || problem}
        </p>
      )}
      <div role="status" className="live">
        {note && <p className="notice">{note}</p>}
      </div>
      {!view && !problem && <p role="status">Opening your project…</p>}
      {view && isWriting && (
        <RequestForm
          code={code}
          view={view}
          onCancel={isNew ? undefined : () => setIsEditing(false)}
          onSent={(changed) => {
            show(changed)
            setIsEditing(false)
            setFailed('')
            setNote(`Your request was sent to ${changed.developer}.`)
          }}
        />
      )}
      {view && !isWriting && (
        <div className="split client">
          <section className="stack" aria-labelledby="questions-title">
            <h2 id="questions-title">Questions from {view.developer}</h2>
            {view.questions.length === 0 ? (
              <div className="panel stack">
                <p>
                  {view.can_write ? `${view.developer} has your request and will send questions.` : 'There is nothing to answer now.'} New
                  questions appear here by themselves.
                </p>
                {freelancerPage && (
                  <p>
                    Trying both sides?{' '}
                    <a href={freelancerPage} target="_blank" rel="noopener">
                      Open this project as the freelancer
                    </a>{' '}
                    in a new tab.
                  </p>
                )}
              </div>
            ) : (
              <form className="stack" onSubmit={send}>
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
                <div className="next-bar answer-bar">
                  <span>
                    {chosen} of {unanswered} chosen. You can answer the rest later.
                  </span>
                  <button className="primary" disabled={working}>
                    Send my answers
                    <Icon name="send" />
                  </button>
                </div>
              </form>
            )}
          </section>
          <div className="stack side">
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
              {view.can_write && (
                <div className="actions">
                  <button type="button" onClick={() => setIsEditing(true)}>
                    Change my request
                  </button>
                </div>
              )}
            </section>
            {!view.can_write && (
            <section className="panel stack" aria-labelledby="agreed-title">
              <h2 id="agreed-title">What is agreed</h2>
              {view.agreed.length > 0 ? <List items={view.agreed} /> : <p>Nothing yet.</p>}
              {view.open.length > 0 && (
                <>
                  <h3>Still to be confirmed</h3>
                  <List items={view.open.map((each) => each.replace(/: To be confirmed$/, ''))} />
                </>
              )}
            </section>
            )}
            {view.consequences.length > 0 && <ConsequenceList items={view.consequences} />}
          </div>
        </div>
      )}
    </Shell>
  )
}

/** Where the project stands, in three steps. */
function Stages({ view, unanswered }: { view: ClientView; unanswered: number }) {
  const now = view.can_write ? 1 : unanswered || view.open.length ? 2 : 3
  const stages = ['Request sent', unanswered ? `${unanswered} ${unanswered === 1 ? 'question' : 'questions'} to answer` : 'Questions', 'Everything is clear']
  return (
    <ol className="plain stages" aria-label="Progress">
      {stages.map((text, index) => (
        <li key={index} className={index + 1 < now || now === 3 ? 'done' : undefined} aria-current={index + 1 === now ? 'step' : undefined}>
          {index + 1 < now || now === 3 ? <Icon name="tick" /> : <span>{index + 1}</span>}
          {text}
        </li>
      ))}
    </ol>
  )
}

/** In the demo one person can play both sides. This finds the freelancer's page, if it belongs to this browser. */
function useFreelancerPage(code: string): string {
  const [page, setPage] = useState('')
  useEffect(() => {
    let current = true
    const own = readDemo()
    if (!own) return
    getClients(own)
      .then((clients) => {
        const mine = clients.find((client) => client.code === code)
        if (current && mine) setPage(`/developer/${mine.id}`)
      })
      .catch(() => {}) // only a shortcut
    return () => {
      current = false
    }
  }, [code])
  return page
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
      <div className="tiles">
        {question.options.map((option) => {
          const isChosen = given?.letter === option.letter
          return (
            <div key={option.letter} className={isChosen ? 'tile chosen' : 'tile'}>
              <label>
                <input
                  type="radio"
                  name={name}
                  checked={isChosen}
                  aria-describedby={option.adds_work ? `${name}-${option.letter}` : undefined}
                  onChange={() => onChange({ letter: option.letter, words: given?.words ?? '' })}
                />
                {option.text}
              </label>
              {option.adds_work && (
                <p id={`${name}-${option.letter}`} className="small">
                  <strong>{option.consequence}.</strong>
                  {isChosen && ` Includes: ${option.scope}. You will be asked for a clear yes first.`}
                </p>
              )}
            </div>
          )
        })}
      </div>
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
