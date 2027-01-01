import { useEffect, useRef, useState } from 'react'
import { AskStep } from './components/AskStep'
import { BriefStep } from './components/BriefStep'
import { Counts } from './components/Counts'
import { PasteStep } from './components/PasteStep'
import { ReviewStep } from './components/ReviewStep'
import { Shell, SiteLink } from './components/Shell'
import { Steps, type Step } from './components/Steps'
import {
  analyse,
  askNext,
  checkPoints,
  findMistakes,
  getChecklists,
  getHealth,
  previewReply,
  suggestChecks,
  RefusedError,
  type Health,
} from './lib/api'
import { keepFocus } from './lib/focus'
import { withHistory } from './lib/history'
import { KIND_NAMES } from './lib/text'
import { deleteWork, loadWork, saveWork, STORAGE_KEY } from './lib/storage'
import type { ClientRecord } from './lib/demo'
import type { Analysis, Checklists, Project, ProjectType } from './lib/types'

const DAMAGED =
  'Your saved brief could not be read, so it was not opened. It stays in this browser until you start a new brief or delete your data.'

function noteAbout({ project, suggested_type }: Analysis): string {
  const found = project.points.filter((point) => point.status !== 'missing').length
  const text =
    found === 0
      ? 'AI found no points in this request. You can add them by hand.'
      : 'AI suggested these points, so some labels may be wrong. Check each one against the client’s words, and remove what is not right.'
  return suggested_type === project.project_type
    ? text
    : `${text} AI thinks the kind of project is “${KIND_NAMES[suggested_type]}”. You can change it in 1 Paste.`
}

/** A brief that the developer shares with one client. It is kept on the server, not in this browser. */
export type Shared = {
  record: ClientRecord
  onSave: (project: Project, version: number) => Promise<ClientRecord>
}

export function App({ shared }: { shared?: Shared }) {
  const [project, setProject] = useState<Project | null>(shared?.record.project ?? null)
  // Which shared version `project` is based on. The server refuses to save over a newer one.
  const [version, setVersion] = useState(shared?.record.version ?? 0)
  const isShared = shared !== undefined
  const clientName = shared?.record.name ?? ''
  const [checklists, setChecklists] = useState<Checklists | null>(null)
  const [step, setStep] = useState<Step>(shared?.record.project ? 'Review' : 'Paste')
  const [problem, setProblem] = useState('')
  const [note, setNote] = useState('')
  const [aiReading, setAiReading] = useState(false)
  const [health, setHealth] = useState<Health | 'checking' | 'offline'>('checking')
  const aiName = typeof health === 'object' && health.ai_configured ? health.ai_name : ''
  // The project before the last change, for one step of Undo.
  const [previous, setPrevious] = useState<Project | null>(null)
  const [isSaved, setIsSaved] = useState(true)
  // Saved work that could not be opened. It is never thrown away without asking.
  const [unopened, setUnopened] = useState<'none' | 'damaged' | 'try again'>('none')
  // A new number gives an empty first step after the user deletes their data.
  const [pasteKey, setPasteKey] = useState(0)
  const busy = useRef(false)
  // While the server works, the controls are locked. Otherwise a quick second click would be lost.
  const [working, setWorking] = useState(false)
  const [isSlow, setIsSlow] = useState(false)
  const focusedBefore = useRef<Element | null>(null)

  useEffect(() => {
    getHealth()
      .then(setHealth)
      .catch(() => setHealth('offline'))
  }, [])

  // Locking a button takes the keyboard focus away from it, so give it back. If the button is
  // gone, for example after Remove, Apply or Undo, go on from the heading.
  useEffect(() => {
    if (working) return
    const element = focusedBefore.current
    focusedBefore.current = null
    if (element instanceof HTMLElement && document.activeElement === document.body) element.focus()
    if (project || pasteKey > 0) keepFocus()
  }, [working, project, pasteKey])

  useEffect(() => {
    document.title = [step, clientName, 'BriefReady'].filter(Boolean).join(' | ')
  }, [step, clientName])

  // Open the work from last time. This runs once, when the page loads.
  useEffect(() => {
    if (isShared) void run(async () => setChecklists(await getChecklists()))
    else void openSaved()
  }, [])

  // The client answered, or another tab saved. Undo would take the client's answer away, so it goes.
  const record = shared?.record
  useEffect(() => {
    if (!record?.project || record.version <= version) return
    setProject(record.project)
    setVersion(record.version)
    setPrevious(null)
    if (record.changed_by === 'client') setNote(`${record.name} answered. The brief is up to date.`)
  }, [record, version])

  useEffect(() => {
    if (project && !isShared) setIsSaved(saveWork(project, step))
  }, [project, step, isShared])

  // Warn before closing the page, but only when the browser did not let us save.
  useEffect(() => {
    if (!project || isSaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [project, isSaved])

  // The browser tells us when another tab changes the saved work.
  useEffect(() => {
    if (!project || isShared) return
    const compare = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY && event.key !== null) return
      const saved = loadWork()
      if (typeof saved === 'object' && JSON.stringify(saved.project) === JSON.stringify(project)) return
      setProblem(
        'Your brief was changed or deleted in another tab. Reload this page to see that version. If you go on here, this version replaces it.',
      )
    }
    window.addEventListener('storage', compare)
    return () => window.removeEventListener('storage', compare)
  }, [project, isShared])

  /** Run one server call at a time and show its error, if any. */
  async function run<T>(work: () => Promise<T>): Promise<T | null> {
    if (busy.current) return null
    busy.current = true
    focusedBefore.current = document.activeElement
    setWorking(true)
    const slowTimer = window.setTimeout(() => setIsSlow(true), 3000)
    setProblem('')
    setNote('')
    try {
      return await work()
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
      return null
    } finally {
      window.clearTimeout(slowTimer)
      busy.current = false
      setWorking(false)
      setIsSlow(false)
    }
  }

  /** Show a changed project. A shared one is saved first, so both logins always see the same. */
  async function keep(changed: Project) {
    if (!shared) return setProject(changed)
    const saved = await shared.onSave(changed, version)
    setProject(saved.project)
    setVersion(saved.version)
  }

  /** Send the project to the server and keep the checked version it returns. */
  const update = (work: () => Promise<Project>, canUndo = false) =>
    run(async () => {
      const changed = await work()
      await keep(changed)
      setPrevious(canUndo ? project : null)
      return true
    })

  /** Change a part of the project. The server checks the result before it is shown. */
  async function change(part: Partial<Project>): Promise<boolean> {
    if (!project) return false
    const work = async () => withHistory(project, await checkPoints({ ...project, ...part }))
    return (await update(work, true)) === true
  }

  /** AI only suggests checks. Each one counts after the user accepts it. */
  async function suggest() {
    if (!project) return
    let found = 0
    const work = async () => {
      const changed = await suggestChecks(project)
      found = changed.done_checks.length - project.done_checks.length
      return changed
    }
    if (await update(work, true)) {
      setNote(
        found > 0
          ? 'AI suggested checks in “Done when”. They do not count until you accept them.'
          : 'AI gave no check we could use. You can write them yourself.',
      )
    }
  }

  /** AI only adds warnings. The points stay as they are. */
  async function checkMistakes() {
    if (!project) return
    // Undo still belongs to the last real change, because warnings change nothing.
    const checked = await run(async () => {
      const found = await findMistakes(project)
      await keep(found)
      return found
    })
    if (checked) {
      setNote(
        checked.mistake_check.warnings.length > 0
          ? 'The Mistake Checker has warnings below the points. They can be wrong, and nothing was changed.'
          : 'The Mistake Checker found nothing to warn about. It can miss mistakes.',
      )
    }
  }

  async function addNote(note: string) {
    const user_notes = project?.user_notes ? `${project.user_notes}\n${note}` : note
    if (await change({ user_notes })) setNote('Saved in your notes. You can find them in 4 Brief.')
  }

  /** Saved work can be old or damaged, so the server checks it like any other project. */
  async function openSaved() {
    const saved = loadWork()
    if (saved === 'empty') return
    if (saved === 'damaged') {
      setUnopened('damaged')
      setProblem(DAMAGED)
      return
    }
    await run(async () => {
      try {
        const lists = await getChecklists()
        const checked = await checkPoints(saved.project)
        setChecklists(lists)
        setProject(checked)
        setStep(saved.step === 'Paste' ? 'Review' : saved.step)
        setUnopened('none')
        setNote('Your saved brief is open again.')
      } catch (error) {
        const refused = error instanceof RefusedError
        setUnopened(refused ? 'damaged' : 'try again')
        throw new Error(refused ? DAMAGED : 'Your saved brief could not be opened yet, because the server did not answer.')
      }
    })
  }

  function deleteData() {
    if (!window.confirm('Delete your brief from this browser? This cannot be undone.')) return
    if (!deleteWork()) return setProblem('Your browser did not allow this. Please clear its data for this site.')
    setProject(null)
    setPrevious(null)
    setUnopened('none')
    setStep('Paste')
    setPasteKey(pasteKey + 1)
    setProblem('')
    setNote('Your data was deleted from this browser.')
  }

  // A new question set cannot be undone. Its number would be used again, and a reply to the
  // first set could then change the wrong question.
  async function undo() {
    if (!previous) return
    if (await update(async () => previous)) setNote('The last change was undone.')
  }

  async function applyReply(changed: Project): Promise<boolean> {
    if (!project) return false
    const applied = await update(async () => withHistory(project, changed, true), true)
    if (applied) setNote('The reply was applied.')
    return applied === true
  }

  async function start(original_request: string, project_type: ProjectType, withAI: boolean) {
    const empty: Project = {
      original_request,
      project_type,
      points: [],
      question_sets: [],
      brief_edits: [],
      user_notes: '',
      not_needed: [],
      done_checks: [],
      mistake_check: { version: '', current: false, warnings: [], ignored: [] },
      history: [],
    }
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
    setUnopened('none')
    setStep('Review')
    setNote(aiNote)
    if (aiProblem) {
      setProblem(`${aiProblem} You can add the points by hand here, or go back to 1 Paste and try AI again.`)
    }
  }

  const page = (
    <>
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
      {/* Always on the page, because screen readers only announce changes inside an existing region. */}
      <div role="status" className="live">
        {note && <p className="notice">{note}</p>}
        {isSlow && !aiReading && (
          <p className="notice">Still working. The free server can need a minute to wake up.</p>
        )}
      </div>
      {project && !isSaved && (
        <p role="alert" className="notice notice-problem">
          This browser did not let us save your work. Copy your brief before you close the page.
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
        {unopened === 'try again' && (
          <div>
            <button type="button" onClick={openSaved}>
              Open my saved brief
            </button>
          </div>
        )}
        {step === 'Paste' && (
          <PasteStep
            key={pasteKey}
            project={project}
            health={health}
            aiReading={aiReading}
            hasUnopenedWork={unopened !== 'none'}
            clientName={clientName}
            onStart={start}
          />
        )}
        {isShared && project && !checklists && !working && (
          <div>
            <button type="button" onClick={() => void run(async () => setChecklists(await getChecklists()))}>
              Load this step again
            </button>
          </div>
        )}
        {step === 'Review' && project && checklists && (
          <ReviewStep
            project={project}
            checklist={checklists[project.project_type]}
            aiName={aiName}
            onChange={change}
            onCheck={checkMistakes}
            onNote={addNote}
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
              void change({ question_sets })
            }}
            onPreview={(reply, pointId) => run(() => previewReply(project, reply, pointId))}
            onApply={applyReply}
            clientName={clientName}
          />
        )}
        {step === 'Brief' && project && (
          <BriefStep
            project={project}
            aiName={aiName}
            onChange={change}
            onSuggest={suggest}
          />
        )}
        {!isShared && (project || unopened !== 'none') && (
          <footer className="actions">
            <p className="small">Your brief is saved in this browser only. On a shared computer, delete it when you finish.</p>
            <button type="button" onClick={deleteData}>
              Delete my data
            </button>
          </footer>
        )}
      </fieldset>
    </>
  )
  if (isShared) return page
  return <Shell nav={<SiteLink to="/login">Demo login</SiteLink>}>{page}</Shell>
}
