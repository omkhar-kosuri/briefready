import { useState, type FormEvent } from 'react'
import { sendRequest, type ClientView } from '../lib/demo'
import { characterCount } from '../lib/text'
import type { ProjectType } from '../lib/types'
import { useVagueWords } from '../lib/vague'
import { Icon } from './Icon'
import { MarkedText, VagueList, vagueCount } from './Vague'

type Props = { code: string; view: ClientView; onSent: (view: ClientView) => void; onCancel?: () => void }

/** The client writes what they need. Vague words are shown at once, so they can make them clear before sending. */
export function RequestForm({ code, view, onSent, onCancel }: Props) {
  // "New client" is only a place holder for somebody who came without a code.
  const [name, setName] = useState(view.name === 'New client' ? '' : view.name)
  const [project, setProject] = useState(view.project_name === 'New project' ? '' : view.project_name)
  const [type, setType] = useState<ProjectType>(view.project_type ?? 'website')
  const [text, setText] = useState(view.request)
  const [problem, setProblem] = useState('')
  const [working, setWorking] = useState(false)
  const found = useVagueWords(text)

  async function send(event: FormEvent) {
    event.preventDefault()
    if (!name.trim() || !project.trim()) return setProblem('Please fill in your name and the project name.')
    if (characterCount(text.trim()) < 10) return setProblem('Please write at least 10 characters about what you need.')
    if (characterCount(text) > 6000) return setProblem('This is too long. Please shorten it to 6,000 characters.')
    setWorking(true)
    setProblem('')
    try {
      onSent(await sendRequest(code, { name, project_name: project, project_type: type, original_request: text }))
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
      setWorking(false)
    }
  }

  return (
    <div className="split client">
      <form className="panel stack request-form" onSubmit={send}>
        <div className="fields">
          <div className="stack">
            <label htmlFor="client-name">Your name or business</label>
            <input id="client-name" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="stack">
            <label htmlFor="project-name">Project name</label>
            <input id="project-name" value={project} maxLength={80} onChange={(event) => setProject(event.target.value)} />
          </div>
        </div>
        <label htmlFor="project-type">Kind of project</label>
        <select id="project-type" value={type} onChange={(event) => setType(event.target.value as ProjectType)}>
          <option value="website">Website</option>
          <option value="video">Video</option>
          <option value="general">Something else</option>
        </select>
        <label htmlFor="client-request">What do you need?</label>
        <textarea
          id="client-request"
          rows={8}
          value={text}
          placeholder="Write it as you would in a chat message"
          aria-describedby="client-request-help"
          onChange={(event) => setText(event.target.value)}
        />
        <p id="client-request-help" className="small">
          Use made-up details only. Our server keeps this text in its memory for up to a day after the last use. {view.developer} can let AI
          read it.
        </p>
        {problem && (
          <p role="alert" className="notice notice-problem">
            {problem}
          </p>
        )}
        <div className="actions">
          <button className="primary" disabled={working}>
            Send to {view.developer}
            <Icon name="send" />
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
      <section className="panel stack vague-found" aria-labelledby="check-title">
        <h2 id="check-title">{found.words.length > 0 ? `${vagueCount(found.words.length)} found` : 'Is it clear?'}</h2>
        {!found.text && <p>While you write, vague words such as “modern” or “soon” are underlined here in red.</p>}
        {found.text && (
          <p className="marked-text">
            <MarkedText text={found.text} words={found.words} />
          </p>
        )}
        {found.failed && <p>The words could not be checked, because the server did not answer. You can still send it.</p>}
        {found.text && !found.failed && found.words.length === 0 && <p>Our rules found no vague words.</p>}
        {found.words.length > 0 && (
          <>
            <VagueList words={found.words} />
            <p className="small">You can make these clearer now, or answer questions about them later.</p>
          </>
        )}
      </section>
    </div>
  )
}
