import { useState } from 'react'
import { SAMPLES } from '../lib/samples'
import { aiUsage, type Health } from '../lib/api'
import { characterCount } from '../lib/text'
import type { Project, ProjectType } from '../lib/types'
import { useVagueWords, type Found } from '../lib/vague'
import { Icon } from './Icon'
import { ServerStatus } from './ServerStatus'
import { StatusLabel } from './StatusLabel'
import { StepHeading } from './StepHeading'
import { MarkedText, VagueList, vagueCount } from './Vague'

const MIN = 10
const MAX = 6000

/** With AI, with our rules only, or with an empty list. */
export type StartMode = 'ai' | 'rules' | 'hand'

type Props = {
  project: Project | null
  health: Health | 'checking' | 'offline'
  aiReading: boolean
  /** Saved work that could not be opened. Starting a new brief replaces it. */
  hasUnopenedWork: boolean
  /** Filled in when this brief is shared with a client who has a login of their own. */
  clientName: string
  /** Show an empty form, although there is a brief already. */
  isBlank: boolean
  onStart: (text: string, type: ProjectType, mode: StartMode) => void
}

export function HomeStep({ project, health, aiReading, hasUnopenedWork, clientName, isBlank, onStart }: Props) {
  const [text, setText] = useState((!isBlank && project?.original_request) || '')
  const [type, setType] = useState<ProjectType>(project?.project_type ?? 'website')
  const [problem, setProblem] = useState('')
  const found = useVagueWords(text)
  const aiName = typeof health === 'object' && health.ai_configured ? health.ai_name : ''
  const aiWarning = (aiName && typeof health === 'object' && health.ai_warning) || ''
  const hasWork =
    hasUnopenedWork ||
    (project !== null &&
      (project.points.some((point) => point.status !== 'missing' || point.edited_by_user) ||
        project.question_sets.length + project.brief_edits.length + project.not_needed.length > 0 ||
        project.user_notes !== ''))

  function useSample(sample: (typeof SAMPLES)[number]) {
    const isOwnText = text.trim() && !SAMPLES.some((each) => each.text === text)
    if (isOwnText && !window.confirm('Replace your text with the example?')) return
    setText(sample.text)
    setType(sample.type)
    setProblem('')
  }

  function start(mode: StartMode) {
    if (characterCount(text.trim()) < MIN) return setProblem(`Please paste at least ${MIN} characters.`)
    if (characterCount(text) > MAX) return setProblem('This is too long. Please shorten it to 6,000 characters.')
    if (hasWork && !window.confirm('Start a new brief? Your current brief, with its points, replies and notes, will be replaced.')) return
    onStart(text, type, mode)
  }

  return (
    <>
      {clientName ? (
        <StepHeading>Client’s request</StepHeading>
      ) : (
        <div className="intro home-intro">
          <h1 tabIndex={-1} className="intro-heading">Turn a vague request into a clear brief</h1>
          <p>Paste the client’s message. Vague words are underlined in red, and every point keeps the client’s own words as proof.</p>
        </div>
      )}
      <div className="home">
      <form
        className="stack panel"
        onSubmit={(event) => {
          event.preventDefault()
          start(aiName ? 'ai' : 'rules')
        }}
      >
        <label htmlFor="request">Client’s request</label>
        <textarea
          id="request"
          rows={5}
          placeholder="Paste the message your client sent you"
          value={text}
          readOnly={aiReading}
          aria-describedby="request-help"
          aria-invalid={problem ? true : undefined}
          onChange={(event) => {
            setText(event.target.value)
            setProblem('')
          }}
        />
        <p role="status" className="vague-sign">
          {found.words.length > 0 && (
            <a href="#vague-title">{vagueCount(found.words.length)} found</a>
          )}
        </p>
        <p id="request-help" className="small">
          {characterCount(text).toLocaleString('en')} of 6,000 characters. Please leave out passwords and other secrets.
          {clientName && ` This is a demo, so use made-up details only. ${clientName} sees this text on their login.`}
          {aiName && ` If you use AI, ${aiName} reads your text.`}
        </p>
        <details className="small">
          <summary>How your text is used</summary>
          <p>
            {!clientName &&
              'While you type, our server checks your text for vague words. It does not store it. Your work is saved in this browser. '}
            {aiName
              ? `${aiName} may store the text it reads, for 30 days with some models. We first hide the emails and phone numbers we recognise, but not names or addresses. Our server keeps AI’s answer, which can quote your text, in memory for up to a day, so the same request needs no second AI call.${aiName.includes(' or ') ? ' The second service reads your text only when the first one has reached its limit.' : ''} “Analyse without AI” uses our rules only.`
              : health !== 'checking' && 'No AI reads it.'}
          </p>
        </details>
        {problem && (
          <p role="alert" className="notice notice-problem">
            {problem}
          </p>
        )}
        {/* A client's own request must not be replaced by an example. */}
        {!(clientName && project) && <div className="actions">
          <span>Try an example:</span>
          {SAMPLES.map((sample) => (
            <button key={sample.name} type="button" onClick={() => useSample(sample)}>
              {sample.name}
            </button>
          ))}
        </div>}
        <div className="inline-field">
        <label htmlFor="type">Kind of project</label>
        <select id="type" value={type} onChange={(event) => setType(event.target.value as ProjectType)}>
          <option value="website">Website</option>
          <option value="video">Video</option>
          <option value="general">Something else</option>
        </select>
        </div>
        {aiWarning && (
          <p id="ai-warning" className="notice">
            {aiWarning}
          </p>
        )}
        <div className="actions">
          {aiName && (
            <button
              className="primary"
              disabled={aiReading}
              aria-describedby={aiWarning ? 'ai-warning' : undefined}
            >
              Analyse with BriefGuard
              <Icon name="arrow" />
            </button>
          )}
          <button
            type="button"
            className={aiName ? undefined : 'primary'}
            disabled={aiReading}
            onClick={() => start('rules')}
          >
            Analyse without AI
          </button>
          <button type="button" className="quiet" disabled={aiReading} onClick={() => start('hand')}>
            Start by hand
          </button>
        </div>
        {aiName && <p className="small">{aiUsage(health)}</p>}
        <p role="status">{aiReading && 'AI is reading the request. This can take up to a minute.'}</p>
      </form>
      {found.text && <VagueFound {...found} aiName={aiName} />}
      {!found.text && <section className="example" aria-labelledby="example-title">
        <h2 id="example-title">Example</h2>
        <blockquote>“Must have a menu page. Maybe online orders.”</blockquote>
        <dl>
          <div>
            <dt>
              <StatusLabel status="confirmed" />
            </dt>
            <dd>
              <strong>Menu page</strong>
              The client said it clearly.
            </dd>
          </div>
          <div>
            <dt>
              <StatusLabel status="unclear" />
            </dt>
            <dd>
              <strong>Online orders</strong>
              They wrote “maybe”, so it is a question.
            </dd>
          </div>
          <div>
            <dt>
              <StatusLabel status="missing" />
            </dt>
            <dd>
              <strong>Deadline</strong>
              Nobody has mentioned it yet.
            </dd>
          </div>
        </dl>
      </section>}
      </div>
      <ServerStatus health={health} />
    </>
  )
}

/** The pasted message next to the form, with every vague word underlined. */
function VagueFound({ text, words, failed, aiName }: Found & { aiName: string }) {
  return (
    <section className="panel stack vague-found" aria-labelledby="vague-title">
      <h2 id="vague-title">{words.length > 0 ? `${vagueCount(words.length)} found` : 'Vague words'}</h2>
      <p className="marked-text">
        <MarkedText text={text} words={words} />
      </p>
      {failed && <p>The vague words could not be checked, because the server did not answer. You can go on.</p>}
      {!failed && words.length === 0 && <p>Our rules found none. That does not prove that everything is clear.</p>}
      {words.length > 0 && (
        <>
          <h3>What to ask</h3>
          <VagueList words={words} />
        </>
      )}
      <p className="small">
        Found by our rules, which know common English words only.
        {aiName && ' “Analyse with BriefGuard” lets AI read the whole message.'}
      </p>
    </section>
  )
}
