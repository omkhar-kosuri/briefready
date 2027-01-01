import type { Point } from '../lib/types'
import { StatusLabel } from './StatusLabel'

type Props = {
  point: Point
  selected: boolean
  canRemove: boolean
  onSelect: () => void
  onRemove: () => void
  onConfirm: () => void
  onNotNeeded: () => void
}

export function PointRow({ point, selected, canRemove, onSelect, onRemove, onConfirm, onNotNeeded }: Props) {
  const { evidence } = point
  const title = point.excluded ? `${point.title} (not wanted)` : point.title
  // The client answered in their own words, so a person must read them first.
  const needsReview =
    point.status === 'unclear' &&
    evidence?.source === 'client_reply' &&
    !point.awaiting_confirmation &&
    !point.reviewed_by_user
  return (
    <li id={`point-${point.id}`} tabIndex={-1} className={selected ? 'point selected' : 'point'}>
      <StatusLabel status={point.status} />
      <div>
        <p>
          <strong>{title}</strong>
          {evidence?.source === 'client_reply' && point.value && `: ${point.value}`}
        </p>
        {evidence?.source === 'request' && (
          <button type="button" className="quote" aria-pressed={selected} onClick={onSelect}>
            “{evidence.quote}”
          </button>
        )}
        {evidence?.source === 'client_reply' && <p className="small">Client reply {evidence.reply_code}</p>}
        {point.status === 'missing' && <p className="small">To be confirmed</p>}
        {point.reasons.map((reason) => (
          <p key={reason} className="small">
            {reason}
          </p>
        ))}
        {needsReview && (
          <div className="actions">
            <button type="button" aria-label={`Mark ${point.title} as Confirmed`} onClick={onConfirm}>
              Mark as Confirmed
            </button>
          </div>
        )}
      </div>
      {canRemove && (
        <button type="button" aria-label={`Remove ${point.title}`} onClick={onRemove}>
          Remove
        </button>
      )}
      {!canRemove && (
        <button type="button" aria-label={`${point.title} is not needed`} onClick={onNotNeeded}>
          Not needed
        </button>
      )}
    </li>
  )
}
