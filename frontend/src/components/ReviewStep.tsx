import { useEffect, useRef, useState } from 'react'
import { splitAtQuote } from '../lib/text'
import type { ChecklistItem, Point, Project } from '../lib/types'
import { AddPoint } from './AddPoint'
import { PointRow } from './PointRow'
import { StepHeading } from './StepHeading'

type Props = {
  project: Project
  checklist: ChecklistItem[]
  onChange: (points: Point[]) => void
}

export function ReviewStep({ project, checklist, onChange }: Props) {
  const requestRef = useRef<HTMLParagraphElement>(null)
  const [selectedId, setSelectedId] = useState('')
  const { points, original_request: request } = project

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
    onChange([
      ...points,
      {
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
      },
    ])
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
                onRemove={() => onChange(points.filter((each) => each.id !== point.id))}
                onConfirm={() =>
                  onChange(
                    points.map((each) =>
                      each.id === point.id
                        ? { ...each, status: 'confirmed', reviewed_by_user: true, reasons: [] }
                        : each,
                    ),
                  )
                }
              />
            ))}
          </ul>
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
            onAdd={(point) => onChange([...points, point])}
          />
        </div>
      </div>
    </>
  )
}
