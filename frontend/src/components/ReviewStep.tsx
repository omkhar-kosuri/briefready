import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { isOnlyMentioned, readSelection } from '../lib/text'
import { conflictWords, useVagueWords, withUnclear } from '../lib/vague'
import type { ChecklistItem, Point, Project } from '../lib/types'
import { AddPoint } from './AddPoint'
import { ClearText } from './ClearText'
import { BriefGuard, countWarnings, type AiCheck, type Target } from './BriefGuard'
import { Shield } from './Icon'
import { NextQuestions } from './NextQuestions'
import { PointRow } from './PointRow'
import { StepHeading } from './StepHeading'
import { MarkedText, VagueList, conflictCount, vagueCount } from './Vague'

type Props = {
  project: Project
  checklist: ChecklistItem[]
  /** Empty when AI is not set up. */
  aiName: string
  aiCheck: AiCheck
  aiUsage: string
  onChange: (change: Partial<Project>) => void
  onRecheck: () => void
  onAsk: (target: Target) => void
  onNote: (note: string) => void
  onQuestions: () => void
}

const TABS = ['Request', 'Points', 'BriefGuard'] as const
type Tab = (typeof TABS)[number]

export function ReviewStep({ project, checklist, aiName, aiCheck, aiUsage, onChange, onRecheck, onAsk, onNote, onQuestions }: Props) {
  const { points, original_request: request, not_needed } = project
  const requestRef = useRef<HTMLParagraphElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const [selectedId, setSelectedId] = useState('')
  // On a small screen only one of the three parts is shown.
  const [tab, setTab] = useState<Tab>('Points')
  const [adding, setAdding] = useState(!points.some((point) => point.evidence && !isOnlyMentioned(point)))
  // A new number opens the form again with other words.
  const [form, setForm] = useState<{ number: number; quote: string; start: number | null; focus: boolean }>({
    number: 0, quote: '', start: null, focus: false,
  })
  const [hint, setHint] = useState('')
  const [guardOpen, setGuardOpen] = useState(false)

  const selected = points.find((point) => point.id === selectedId)?.evidence
  const quote =
    selected?.source === 'request' && selected.start !== null && selected.end !== null
      ? { start: selected.start, end: selected.end }
      : null
  const found = useVagueWords(request)
  const conflicts = conflictWords(points)
  const vague = withUnclear(found.words, points)
  const marked = [...vague, ...conflicts].sort((a, b) => a.start - b.start)
  const counts = [vague.length > 0 && vagueCount(vague.length), conflicts.length > 0 && conflictCount(conflicts.length)]

  // In a long request, bring the highlighted words into view.
  useEffect(() => {
    requestRef.current?.querySelector('mark')?.scrollIntoView({ block: 'nearest' })
  }, [selectedId, tab])

  const isRequired = (point: Point) => checklist.some((item) => item.key === point.key && item.required)
  const unused = checklist.filter(
    (item) => !points.some((point) => point.key === item.key && point.status !== 'missing' && !isOnlyMentioned(point)),
  )
  const optional = checklist.filter((item) => !item.required && !points.some((point) => point.key === item.key))
  const open = points.filter((point) => point.status !== 'confirmed')
  const confirmed = points.filter((point) => point.status === 'confirmed')

  function addMissing(item: ChecklistItem) {
    const point: Point = {
      id: '',
      key: item.key,
      category: item.category,
      title: item.title,
      value: '',
      status: 'missing',
      excluded: false,
      evidence: null,
      reasons: ['You chose to ask about this.'],
      awaiting_confirmation: false,
      edited_by_user: true,
      reviewed_by_user: false,
    }
    onChange({ points: [...points, point] })
  }

  function showTab(name: Tab) {
    setTab(name)
    if (name === 'BriefGuard') setGuardOpen(true)
  }

  function select(point: Point) {
    const isNew = point.id !== selectedId
    flushSync(() => {
      setSelectedId(isNew ? point.id : '')
      if (isNew) setTab('Request')
    })
    // On a small screen the point is hidden now, so go on from the button that leads back to it.
    backRef.current?.focus()
  }

  function goToPoint(id: string) {
    flushSync(() => setTab('Points'))
    const row = document.getElementById(`point-${id}`)
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'center' })
  }

  function openForm(words: string, start: number | null) {
    setTab('Points')
    setAdding(true)
    setHint('')
    setForm({ number: form.number + 1, quote: words, start, focus: true })
  }

  /** Only takes the user to the right place. The user makes the change. */
  function startFix({ pointId, quote: words }: Target) {
    if (!pointId) return openForm(request.includes(words) ? words : '', null)
    setSelectedId(pointId)
    goToPoint(pointId)
  }

  function addSelection() {
    const words = requestRef.current && readSelection(requestRef.current)
    if (!words) return setHint('Select some words in the request first.')
    openForm(words.quote, words.start)
  }

  const row = (point: Point) => (
    <PointRow
      key={point.id}
      point={point}
      selected={point.id === selectedId}
      canRemove={(point.status !== 'missing' && !isOnlyMentioned(point)) || !isRequired(point)}
      onSelect={() => select(point)}
      onRemove={() => onChange({ points: points.filter((each) => each.id !== point.id) })}
      onConfirm={() =>
        onChange({
          points: points.map((each) =>
            each.id === point.id ? { ...each, status: 'confirmed', reviewed_by_user: true, reasons: [] } : each,
          ),
        })
      }
      onNotNeeded={() => onChange({ not_needed: [...not_needed, point.key] })}
    />
  )

  const part = (name: Tab) => (tab === name ? 'part' : 'part hidden-when-small')

  return (
    <>
      <StepHeading>Review each point</StepHeading>
      <div className="tabs" role="group" aria-label="Show">
        {TABS.map((name) => (
          <button key={name} type="button" aria-pressed={tab === name} onClick={() => showTab(name)}>
            {name === 'BriefGuard' ? `BriefGuard (${countWarnings(project)})` : name}
          </button>
        ))}
      </div>
      <div className="review">
        <div className={`${part('Points')} stack`}>
          <section aria-label="Points" className="stack">
            {open.length > 0 && (
              <>
                <h2>Needs an answer first ({open.length})</h2>
                <ul className="points">{open.map(row)}</ul>
              </>
            )}
            {confirmed.length > 0 && (
              <>
                <h2>Confirmed ({confirmed.length})</h2>
                <ul className="points">{confirmed.map(row)}</ul>
              </>
            )}
          </section>
          {not_needed.length > 0 && (
            <section className="panel" aria-labelledby="not-needed-title">
              <h2 id="not-needed-title">Not needed</h2>
              <p className="small">You decided this, not the client. The brief says so.</p>
              <div className="actions">
                {checklist
                  .filter((item) => not_needed.includes(item.key))
                  .map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onChange({ not_needed: not_needed.filter((key) => key !== item.key) })}
                    >
                      Bring back: {item.title}
                    </button>
                  ))}
              </div>
            </section>
          )}
          <details open={adding} onToggle={(event) => setAdding(event.currentTarget.open)}>
            <summary>Add a point by hand</summary>
            <AddPoint
              key={form.number}
              firstQuote={form.quote}
              firstStart={form.start}
              focusFirst={form.focus}
              request={request}
              items={unused}
              onAdd={(point) => onChange({ points: [...points, point] })}
              onNote={onNote}
            />
          </details>
          {optional.length > 0 && (
            <details>
              <summary>Also worth asking</summary>
              <div className="actions">
                {optional.map((item) => (
                  <button key={item.key} type="button" onClick={() => addMissing(item)}>
                    Ask about: {item.title}
                  </button>
                ))}
              </div>
            </details>
          )}
          <ClearText project={project} />
        </div>
        <div className="side-column">
          <div className={`${part('Request')} stack`}>
            <section className="panel stack" aria-labelledby="original-title">
              <h2 id="original-title">Client’s request</h2>
              <p ref={requestRef} className="request-text">
                <MarkedText text={request} words={marked} quote={quote} />
              </p>
              {marked.length > 0 && (
                <details>
                  <summary>
                    <span className="vague-sign">{counts.filter(Boolean).join(' and ')}</span> underlined in red
                  </summary>
                  <VagueList words={marked} />
                </details>
              )}
              {quote && (
                <button ref={backRef} type="button" className="fit only-small" onClick={() => goToPoint(selectedId)}>
                  Back to the point
                </button>
              )}
              <div>
                {/* Stopping mousedown keeps the selection in the text. */}
                <button type="button" className="quiet" onMouseDown={(event) => event.preventDefault()} onClick={addSelection}>
                  Add selected words
                </button>
                <p role="status" className="small">{hint}</p>
              </div>
            </section>
          </div>
          <div className={part('BriefGuard')}>
            <details className="panel guard-fold" open={guardOpen} onToggle={(event) => setGuardOpen(event.currentTarget.open)}>
              <summary>
                <h2>
                  <Shield />
                  BriefGuard ({countWarnings(project)})
                </h2>
              </summary>
              <BriefGuard
                project={project}
                aiName={aiName}
                aiCheck={aiCheck}
                aiUsage={aiUsage}
                onRecheck={onRecheck}
                onAsk={onAsk}
                onFix={startFix}
                onDismiss={onChange}
              />
            </details>
          </div>
          <div className={part('Request')}>
              <NextQuestions project={project} onOpen={onQuestions} />
          </div>
        </div>
      </div>
    </>
  )
}
