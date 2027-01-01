import { useEffect, useRef, useState } from 'react'
import { Assistant } from './components/Assistant'
import { AskStep } from './components/AskStep'
import type { AiCheck, Target } from './components/BriefGuard'
import { BriefStep } from './components/BriefStep'
import { Counts } from './components/Counts'
import { HomeStep, type StartMode } from './components/HomeStep'
import { Icon } from './components/Icon'
import { NextBar } from './components/NextBar'
import { ReviewStep } from './components/ReviewStep'
import { Shell, SiteLink } from './components/Shell'
import { Steps, type Step } from './components/Steps'
import {
  aiUsage,
  analyse,
  analyseByRules,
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
import { ASKED_BY_YOU, withHistory } from './lib/history'
import { KIND_NAMES, openPoints } from './lib/text'
import { deleteWork, loadWork, saveWork, STORAGE_KEY } from './lib/storage'
import { addClient, openDemo, readDemo, saveProject, type ClientRecord } from './lib/demo'
import type { Analysis, Checklists, Point, Project, ProjectType } from './lib/types'

const DAMAGED =
  'Your saved brief could not be read, so it was not opened. It stays in this browser until you start a new brief or delete your data.'

function noteAbout({ project, suggested_type }: Analysis, readBy: string): string {
  const found = project.points.filter((point) => point.status !== 'missing').length
  const text =
    found === 0
      ? 'AI found no points in this request. You can add them by hand.'
      : `AI suggested these points${readBy && ` (read by ${readBy})`}, so some labels may be wrong. Check each one against the client’s words, and remove what is not right.`
  return suggested_type === project.project_type
    ? text
    : `${text} AI thinks the kind of project is “${KIND_NAMES[suggested_type]}”. You can change it in 1 Home.`
}

function noteAboutRules({ points }: Project): string {
  const found = points.filter((point) => point.status !== 'missing').length
  return found
    ? 'Our rules found these points without AI. They can miss some, so compare them with the request and add the rest by hand.'
    : 'Our rules found no points. You can add them by hand.'
}

const NO_AI_CHECK: AiCheck = { state: 'idle', problem: '' }

/** A new open point for words that no point uses yet. */
const unusedWords = (quote: string): Point => ({
  id: '',
  key: 'custom',
  category: 'other',
  title: quote.replace(/[\s.,;:!?]+$/, '').slice(0, 60),
  value: '',
  status: 'unclear',
  excluded: false,
  evidence: { source: 'request', quote, start: null, end: null, reply_code: null },
  reasons: [ASKED_BY_YOU],
  awaiting_confirmation: false,
  edited_by_user: true,
  reviewed_by_user: false,
})

/** A brief that the developer shares with one client. It is kept on the server, not in this browser. */
export type Shared = {
  record: ClientRecord
  onSave: (project: Project, version: number) => Promise<ClientRecord>
}

type Props = {
  shared?: Shared
  /** Called when this brief was given to a client area. */
  onInvited?: (code: string, clientId: string) => void
}

export function App({ shared, onInvited }: Props) {
  const [project, setProject] = useState<Project | null>(shared?.record.project ?? null)
  // Which shared version `project` is based on. The server refuses to save over a newer one.
  const [version, setVersion] = useState(shared?.record.version ?? 0)
  const isShared = shared !== undefined
  const clientName = shared?.record.name ?? ''
  const [checklists, setChecklists] = useState<Checklists | null>(null)
  // “New brief” opens an empty form. The saved brief stays until the user starts the new one.
  const [isBlank, setIsBlank] = useState(!shared && window.location.search === '?new')
  const [step, setStep] = useState<Step>(shared?.record.started ? 'Review' : 'Home')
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
  const [aiCheck, setAiCheck] = useState(NO_AI_CHECK)
  // The AI check runs next to the user's work. These say what is on the screen when it answers.
  const latest = useRef(project)
  latest.current = project
  const lookNumber = useRef(0)

  useEffect(() => {
    getHealth()
      .then(setHealth)
      .catch(() => setHealth('offline'))
  }, [])

  /** Show the new number of AI calls. When this fails, the old number stays. */
  const countCalls = () => void getHealth().then(setHealth).catch(() => {})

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
    document.title = [step === 'Home' && !clientName ? '' : step, clientName, 'BriefReady'].filter(Boolean).join(' | ')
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
    if (record.changed_by === 'client' && !record.started) {
      // The form starts with the client's words, so it has to be drawn again.
      setPasteKey((key) => key + 1)
      setStep('Home')
      setNote(`${record.name} sent a request. Read it, and then start the brief.`)
    } else if (record.changed_by === 'client') setNote(`${record.name} answered. The brief is up to date.`)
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
      let changed = await work()
      // An AI check that came in during this call must not be lost.
      const looked = latest.current?.mistake_check
      if (project && looked && looked !== project.mistake_check && changed.original_request === project.original_request) {
        changed = { ...changed, mistake_check: { ...looked, current: false } }
      }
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
    let readBy = ''
    const work = async () => {
      const { result: changed, readBy: reader } = await suggestChecks(project)
      readBy = reader
      found = changed.done_checks.length - project.done_checks.length
      return changed
    }
    if (await update(work, true)) {
      setNote(
        found > 0
          ? `AI suggested checks in “Done when”${readBy && ` (read by ${readBy})`}. They do not count until you accept them.`
          : 'AI gave no check we could use. You can write them yourself.',
      )
    }
    countCalls()
  }

  /** AI only adds warnings. The points stay as they are, and the user can go on working. */
  async function checkWithAI(start: Project) {
    const number = ++lookNumber.current
    setAiCheck({ state: 'reading', problem: '' })
    try {
      const { result: found, readBy } = await findMistakes(start)
      if (number !== lookNumber.current) return // a new brief was started in the meantime
      const mistake_check = { ...found.mistake_check, current: false }
      if (latest.current === start) await keep(found)
      else if (latest.current) await keep({ ...latest.current, mistake_check })
      // Undo takes back a change of the brief, not this check.
      setPrevious((old) => old && { ...old, mistake_check })
      setAiCheck({ ...NO_AI_CHECK, readBy })
    } catch (error) {
      if (number !== lookNumber.current) return
      setAiCheck({ state: 'failed', problem: error instanceof Error ? error.message : 'Something went wrong.' })
    } finally {
      countCalls()
    }
  }

  function forgetAiCheck() {
    lookNumber.current++
    setAiCheck(NO_AI_CHECK)
  }

  /** From BriefGuard: make a question set that starts with this point. */
  async function askClient({ pointId, quote }: Target) {
    if (!project) return
    const point = project.points.find((each) => each.id === pointId)
    const openSet = project.question_sets.find((set) => set.state === 'open')
    const asked = openSet?.questions.find(
      (question) => point && !question.answer && (question.point_id ? question.point_id === pointId : question.point_key === point.key),
    )
    if (openSet && asked) {
      choose('Ask')
      return setNote(`This is already question ${asked.number} of S${openSet.number}.`)
    }
    if (openSet && !window.confirm(`Make new questions? Replies to S${openSet.number} will no longer work.`)) return
    const made = await update(async () => {
      let changed = project
      if (!point) changed = { ...project, points: [...project.points, unusedWords(quote)] }
      else if (point.status === 'confirmed') {
        const open: Point = { ...point, status: 'unclear', reasons: [ASKED_BY_YOU] }
        changed = { ...project, points: project.points.map((each) => (each === point ? open : each)) }
      }
      if (changed !== project) changed = withHistory(project, await checkPoints(changed))
      const added = changed.points.find((each) => each.evidence?.quote === quote && !project.points.some((old) => old.id === each.id))
      return askNext(changed, point ? pointId : added?.id)
    })
    if (made) setStep('Ask')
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
        setUnopened('none')
        if (isBlank) return setNote('Your last brief is still saved. Starting a new one replaces it.')
        setStep(saved.step === 'Home' ? 'Review' : saved.step)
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
    forgetAiCheck()
    setStep('Home')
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

  async function start(original_request: string, project_type: ProjectType, mode: StartMode) {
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
      rule_warnings: [],
      dismissed: [],
      history: [],
      finished: [],
      approvals: [],
    }
    const withAI = mode === 'ai'
    let aiProblem = ''
    let aiNote = ''
    if (busy.current) return
    forgetAiCheck()
    setAiReading(withAI)
    const started = await update(async () => {
      if (!checklists) setChecklists(await getChecklists())
      if (mode === 'hand') return checkPoints(empty)
      if (mode === 'rules') {
        const found = await analyseByRules(empty)
        aiNote = noteAboutRules(found)
        return found
      }
      try {
        const { result, readBy } = await analyse(empty)
        aiNote = noteAbout(result, readBy)
        return result.project
      } catch (error) {
        // AI is a helper, so the user can always go on without it.
        aiProblem = error instanceof Error ? error.message : 'AI did not work.'
        return analyseByRules(empty)
      }
    })
    setAiReading(false)
    if (withAI) countCalls()
    if (!started) return
    setUnopened('none')
    usedBlank()
    setStep('Review')
    setNote(aiNote)
    if (aiProblem) {
      setProblem(`${aiProblem} Our rules looked for points instead. They can miss some, so add those by hand, or try AI again in 1 Home.`)
    }
  }

  function usedBlank() {
    if (!isBlank) return
    setIsBlank(false)
    window.history.replaceState(null, '', window.location.pathname)
  }

  function choose(next: Step) {
    if (next !== 'Home') usedBlank()
    setProblem('')
    setNote('')
    setStep(next)
  }

  const hasOpenSet = project?.question_sets.some((set) => set.state === 'open') ?? false
  const openCount = project?.points.filter((point) => point.status !== 'confirmed').length ?? 0

  /** Next from Review also makes the questions, so the user does not have to ask for them. */
  async function goToAsk() {
    if (project && !hasOpenSet && openCount > 0 && !(await update(() => askNext(project)))) return
    setStep('Ask')
  }

  /** Copy this brief to a client area. The client then answers there with their own code. */
  async function invite(name: string, project_name: string) {
    if (!project) return
    const made = await run(async () => {
      const { code } = await openDemo()
      const client = await addClient(code, { name, contact: name, project_name })
      await saveProject(code, client.id, client.version, project)
      return { code, id: client.id }
    })
    if (made) onInvited?.(made.code, made.id)
  }

  // A client's new request has no points before the freelancer starts with it.
  const hasPoints = project !== null && project.points.length > 0

  const page = (
    <>
      <Steps
        current={step}
        canLeaveHome={hasPoints}
        onChoose={choose}
      />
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
        {project && step !== 'Home' && (
          <div className="counts-row">
            <Counts project={project} />
            {previous && (
              <button type="button" className="quiet" onClick={undo}>
                <Icon name="undo" />
                Undo the last change
              </button>
            )}
          </div>
        )}
        {unopened === 'try again' && (
          <div>
            <button type="button" onClick={openSaved}>
              Open my saved brief
            </button>
          </div>
        )}
        {step === 'Home' && (
          <HomeStep
            key={pasteKey}
            project={project}
            health={health}
            aiReading={aiReading}
            hasUnopenedWork={unopened !== 'none'}
            clientName={clientName}
            isBlank={isBlank}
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
            aiCheck={aiCheck}
            aiUsage={aiUsage(health)}
            onRecheck={() => void checkWithAI(project)}
            onAsk={(target) => void askClient(target)}
            onNote={addNote}
            onQuestions={() => void goToAsk()}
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
            onInvite={onInvited && !isShared ? (name, projectName) => void invite(name, projectName) : undefined}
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
        {step === 'Home' && hasPoints && !isBlank && <NextBar label="Next: Review" onNext={() => choose('Review')} />}
        {step === 'Review' && <NextBar label="Next: Ask the client" onNext={() => void goToAsk()} />}
        {step === 'Ask' && <NextBar label="Next: Brief" onNext={() => choose('Brief')} />}
        {step === 'Brief' && openCount > 0 && <NextBar label={`Ask about ${openPoints(openCount)}`} onNext={() => void goToAsk()} />}
        {step === 'Brief' && openCount === 0 && <NextBar label="Next: Start a new brief" onNext={() => choose('Home')} />}
        {!isShared && (project || unopened !== 'none') && (
          <footer className="actions">
            <p className="small">Your brief is saved in this browser only. On a shared computer, delete it when you finish.</p>
            <button type="button" onClick={deleteData}>
              Delete my data
            </button>
          </footer>
        )}
      </fieldset>
      <Assistant project={project} health={health} onAIUsed={countCalls} onGo={(next) => choose(hasPoints ? next : 'Home')} />
    </>
  )
  if (isShared) return page
  // Only for freelancers who have invited a client from this browser.
  return <Shell nav={readDemo() ? <SiteLink to="/developer/mine">My clients</SiteLink> : undefined}>{page}</Shell>
}
