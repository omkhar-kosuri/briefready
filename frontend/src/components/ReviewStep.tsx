import { useEffect, useRef, useState } from 'react'
import { splitAtQuote } from '../lib/text'
import type { ChecklistItem, Point, Project } from '../lib/types'
import { AddPoint } from './AddPoint'
import { PointRow } from './PointRow'
import { StepHeading } from './StepHeading'

type Props = {
  project: Project
  checklist: ChecklistItem[]
  onChange: (change: Partial<Project>) => void
  onNote: (note: string) => void
}

export function ReviewStep({ project, checklist, onChange, onNote }: Props) {
  const requestRef = useRef<HTMLParagraphElement>(null)
  const [selectedId, setSelectedId] = useState('')
  const { points, original_request: request, not_needed } = project

  const selected = points.find((point) => point.id === selectedId)?.evidence
  const [before, quote, after] =
    selected?.source === 'request' && selected.start !== null && selected.end !== null
      ? splitAtQuote(request, selected.start, selected.end)
      : [request, '', '']

  // In a long request, bring the highlighted words into view.
  useEffect(() => {
    requestRef.current?.querySelector('mark')?.scrollIntoView({ block: 'nearest' })
  }, [selectedId])

  const isRequired = (point: Point) => checklist.some((item) => item.key === point.key && item.required)
  const unused = checklist.filter(
    (item) => !points.some((point) => point.key === item.key && point.status !== 'missing'),
  )
  const optional = checklist.filter(
    (item) => !item.required && !points.some((point) => point.key === item.key),
  )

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

  return (
    <>
      <StepHeading>Review each point</StepHeading>
      <div className="split">
        <section className="panel original" aria-labelledby="original-title">
          <h2 id="original-title">Original request</h2>
          <p ref={requestRef} className="request-text">
            {before}
            {quote && <mark>{quote}</mark>}
            {after}
          </p>
        </section>
        <div className="stack">
          <ul className="points" aria-label="Points">
            {points.map((point) => (
              <PointRow
                key={point.id}
                point={point}
                selected={point.id === selectedId}
                canRemove={point.status !== 'missing' || !isRequired(point)}
                onSelect={() => setSelectedId(point.id === selectedId ? '' : point.id)}
                onRemove={() => onChange({ points: points.filter((each) => each.id !== point.id) })}
                onConfirm={() =>
                  onChange({
                    points: points.map((each) =>
                      each.id === point.id
                        ? { ...each, status: 'confirmed', reviewed_by_user: true, reasons: [] }
                        : each,
                    ),
                  })
                }
                onNotNeeded={() => onChange({ not_needed: [...not_needed, point.key] })}
              />
            ))}
          </ul>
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
          <AddPoint
            request={request}
            getRequestElement={() => requestRef.current}
            items={unused}
            onAdd={(point) => onChange({ points: [...points, point] })}
            onNote={onNote}
          />
        </div>
      </div>
    </>
  )
}
