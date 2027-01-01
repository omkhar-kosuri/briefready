import { useEffect, useRef, useState } from 'react'
import { AskStep } from './components/AskStep'
import { BriefStep } from './components/BriefStep'
import { Counts } from './components/Counts'
import { PasteStep } from './components/PasteStep'
import { ReviewStep } from './components/ReviewStep'
import { Steps, type Step } from './components/Steps'
import { askNext, checkPoints, getChecklists, previewReply } from './lib/api'
import type { Checklists, Project } from './lib/types'

export function App() {
  const [project, setProject] = useState<Project | null>(null)
  const [checklists, setChecklists] = useState<Checklists | null>(null)
  const [step, setStep] = useState<Step>('Paste')
  const [problem, setProblem] = useState('')
  const busy = useRef(false)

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
    setProblem('')
    try {
      return await work()
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
      return null
    } finally {
      busy.current = false
    }
  }

  /** Send the project to the server and keep the checked version it returns. */
  const update = (work: () => Promise<Project>) =>
    run(async () => {
      setProject(await work())
      return true
    })

  async function start(original_request: string, project_type: Project['project_type']) {
    const started = await update(async () => {
      if (!checklists) setChecklists(await getChecklists())
      return checkPoints({ original_request, project_type, points: [], question_sets: [] })
    })
    if (started) setStep('Review')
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
            setStep(next)
          }}
        />
        {project && step !== 'Paste' && <Counts project={project} />}
        {problem && (
          <p role="alert" className="notice notice-problem">
            {problem}
          </p>
        )}
        {step === 'Paste' && <PasteStep project={project} onStart={start} />}
        {step === 'Review' && project && checklists && (
          <ReviewStep
            project={project}
            checklist={checklists[project.project_type]}
            onChange={(points) => update(() => checkPoints({ ...project, points }))}
          />
        )}
        {step === 'Ask' && project && (
          <AskStep
            project={project}
            onAsk={() => update(() => askNext(project))}
            onPreview={(reply) => run(() => previewReply(project, reply))}
            onApply={setProject}
          />
        )}
        {step === 'Brief' && project && <BriefStep project={project} />}
      </main>
    </>
  )
}
