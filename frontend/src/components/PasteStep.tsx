import { useState } from 'react'
import { SAMPLES } from '../lib/samples'
import { characterCount } from '../lib/text'
import type { Project, ProjectType } from '../lib/types'
import { ServerStatus } from './ServerStatus'
import { StatusLabel } from './StatusLabel'

const MIN = 10
const MAX = 6000

type Props = { project: Project | null; onStart: (text: string, type: ProjectType) => void }

export function PasteStep({ project, onStart }: Props) {
  const [text, setText] = useState(project?.original_request ?? '')
  const [type, setType] = useState<ProjectType>(project?.project_type ?? 'website')
  const [problem, setProblem] = useState('')

  function useSample(sample: (typeof SAMPLES)[number]) {
    const isOwnText = text.trim() && !SAMPLES.some((each) => each.text === text)
    if (isOwnText && !window.confirm('Replace your text with the example?')) return
    setText(sample.text)
    setType(sample.type)
    setProblem('')
  }

  function start() {
    if (characterCount(text.trim()) < MIN) return setProblem(`Please paste at least ${MIN} characters.`)
    if (characterCount(text) > MAX) return setProblem('This is too long. Please shorten it to 6,000 characters.')
    if (project && !window.confirm('Start a new brief? The current points and replies will be lost.')) return
    onStart(text, type)
  }

  return (
    <>
      <div className="intro">
        <h1>Clear project briefs, with proof, before work starts</h1>
        <p>
          Paste a client’s request, check each point against their own words, and send short questions
          about the rest.
        </p>
      </div>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault()
          start()
        }}
      >
        <label htmlFor="request">Client’s request</label>
        <textarea
          id="request"
          rows={6}
          value={text}
          aria-describedby="request-help"
          aria-invalid={problem ? true : undefined}
          onChange={(event) => {
            setText(event.target.value)
            setProblem('')
          }}
        />
        <p id="request-help" className="small">
          {characterCount(text).toLocaleString('en')} of 6,000 characters. Please leave out passwords and
          other secrets. Your text is checked on our server but not stored there, and no AI reads it yet.
        </p>
        {problem && (
          <p role="alert" className="notice notice-problem">
            {problem}
          </p>
        )}
        <div className="actions">
          <span>Try an example:</span>
          {SAMPLES.map((sample) => (
            <button key={sample.name} type="button" onClick={() => useSample(sample)}>
              {sample.name}
            </button>
          ))}
        </div>
        <label htmlFor="type">Kind of project</label>
        <select id="type" value={type} onChange={(event) => setType(event.target.value as ProjectType)}>
          <option value="website">Website</option>
          <option value="video">Video</option>
          <option value="general">Something else</option>
        </select>
        <div className="actions">
          <button className="primary">Start by hand</button>
        </div>
      </form>
      <section aria-labelledby="labels-title">
        <h2 id="labels-title">What the labels mean</h2>
        <dl className="labels">
          <div>
            <dt>
              <StatusLabel status="confirmed" />
            </dt>
            <dd>The client said it clearly, and we can show their words.</dd>
          </div>
          <div>
            <dt>
              <StatusLabel status="unclear" />
            </dt>
            <dd>The client mentioned it, but it could mean different things.</dd>
          </div>
          <div>
            <dt>
              <StatusLabel status="missing" />
            </dt>
            <dd>The client did not mention it, and the project needs it.</dd>
          </div>
        </dl>
      </section>
      <ServerStatus />
    </>
  )
}
