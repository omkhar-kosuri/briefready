import { useEffect, useRef, useState } from 'react'
import { AskStep } from './components/AskStep'
import { BriefStep } from './components/BriefStep'
import { Counts } from './components/Counts'
import { PasteStep } from './components/PasteStep'
import { ReviewStep } from './components/ReviewStep'
import { Steps, type Step } from './components/Steps'
import { analyse, askNext, checkPoints, getChecklists, getHealth, previewReply, type Health } from './lib/api'
import type { Analysis, Checklists, Project, ProjectType } from './lib/types'

const TYPE_NAMES: Record<ProjectType, string> = { website: 'Website', video: 'Video', general: 'Something else' }

function noteAbout({ project, suggested_type }: Analysis): string {
  const found = project.points.filter((point) => point.status !== 'missing').length
  const text =
    found === 0
      ? 'AI found no points in this request. You can add them by hand.'
      : 'AI suggested these points, so some labels may be wrong. Check each one against the client’s words, and remove what is not right.'
  return suggested_type === project.project_type
    ? text
    : `${text} AI thinks the kind of project is “${TYPE_NAMES[suggested_type]}”. You can change it in 1 Paste.`
}

export function App() {
  const [project, setProject] = useState<Project | null>(null)
  const [checklists, setChecklists] = useState<Checklists | null>(null)
  const [step, setStep] = useState<Step>('Paste')
  const [problem, setProblem] = useState('')
  const [note, setNote] = useState('')
  const [aiReading, setAiReading] = useState(false)
  const [health, setHealth] = useState<Health | 'checking' | 'offline'>('checking')
  // The project before the last change, for one step of Undo.
  const [previous, setPrevious] = useState<Project | null>(null)
  const busy = useRef(false)
  // While the server works, the controls are locked. Otherwise a quick second click would be lost.
  const [working, setWorking] = useState(false)
  const focusedBefore = useRef<Element | null>(null)

  useEffect(() => {
    getHealth()
      .then(setHealth)
      .catch(() => setHealth('offline'))
  }, [])

  // Locking a button takes the keyboard focus away from it, so give it back.
  useEffect(() => {
    const element = focusedBefore.current
    if (!working && element instanceof HTMLElement && document.activeElement === document.body) element.focus()
  }, [working])

  // Warn before closing the page, because work is not saved until phase 6.
  useEffect(() => {
    if (!project) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [project])

  /** Run one server call at a time and show its error, if any. */
  async function run<T>(work: () => Promise<T>): Promise<T | null> {
    if (busy.current) return null
    busy.current = true
    focusedBefore.current = document.activeElement
    setWorking(true)
    setProblem('')
    setNote('')
    try {
      return await work()
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
      return null
    } finally {
      busy.current = false
      setWorking(false)
    }
  }

  /** Send the project to the server and keep the checked version it returns. */
  const update = (work: () => Promise<Project>, canUndo = false) =>
    run(async () => {
      const changed = await work()
      setPrevious(canUndo ? project : null)
      setProject(changed)
      return true
    })

  // A new question set cannot be undone. Its number would be used again, and a reply to the
  // first set could then change the wrong question.
  function undo() {
    if (busy.current || !previous) return
    setProject(previous)
    setPrevious(null)
    setProblem('')
    setNote('The last change was undone.')
  }

  async function start(original_request: string, project_type: ProjectType, withAI: boolean) {
    const empty: Project = { original_request, project_type, points: [], question_sets: [] }
    let aiProblem = ''
    let aiNote = ''
    if (busy.current) return
    setAiReading(withAI)
    const started = await update(async () => {
      if (!checklists) setChecklists(await getChecklists())
      if (!withAI) return checkPoints(empty)
      try {
        const result = await analyse(empty)
        aiNote = noteAbout(result)
        return result.project
      } catch (error) {
        // AI is a helper, so the user can always go on without it.
        aiProblem = error instanceof Error ? error.message : 'AI did not work.'
        return checkPoints(empty)
      }
    })
    setAiReading(false)
    if (!started) return
    setStep('Review')
    setNote(aiNote)
    if (aiProblem) {
      setProblem(`${aiProblem} You can add the points by hand here, or go back to 1 Paste and try AI again.`)
    }
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="top-bar">
        <div className="width">
          <p>BriefReady</p>
        </div>
      </header>
      <main id="main" className="width" tabIndex={-1}>
        <Steps
          current={step}
          canLeavePaste={project !== null}
          onChoose={(next) => {
            setProblem('')
            setNote('')
            setStep(next)
          }}
        />
        {project && step !== 'Paste' && <Counts project={project} />}
        {problem && (
          <p role="alert" className="notice notice-problem">
            {problem}
          </p>
        )}
        {note && (
          <p role="status" className="notice">
            {note}
          </p>
        )}
        <fieldset className="controls" disabled={working} aria-busy={working}>
          {previous && step !== 'Paste' && (
            <div>
              <button type="button" onClick={undo}>
                Undo the last change
              </button>
            </div>
          )}
          {step === 'Paste' && (
            <PasteStep project={project} health={health} aiReading={aiReading} onStart={start} />
          )}
          {step === 'Review' && project && checklists && (
            <ReviewStep
              project={project}
              checklist={checklists[project.project_type]}
              onChange={(points) => update(() => checkPoints({ ...project, points }), true)}
            />
          )}
          {step === 'Ask' && project && (
            <AskStep
              project={project}
              onAsk={() => update(() => askNext(project))}
              onEditSet={(changed) => {
                const question_sets = project.question_sets.map((set) =>
                  set.number === changed.number ? changed : set,
                )
                update(() => checkPoints({ ...project, question_sets }), true)
              }}
              onPreview={(reply, pointId) => run(() => previewReply(project, reply, pointId))}
              onApply={(changed) => {
                setPrevious(project)
                setProject(changed)
                setNote('The reply was applied.')
              }}
            />
          )}
          {step === 'Brief' && project && <BriefStep project={project} />}
        </fieldset>
      </main>
    </>
  )
}
