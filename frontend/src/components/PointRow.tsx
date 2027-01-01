import type { Point } from '../lib/types'
import { StatusLabel } from './StatusLabel'

type Props = {
  point: Point
  selected: boolean
  canRemove: boolean
  onSelect: () => void
  onRemove: () => void
}

export function PointRow({ point, selected, canRemove, onSelect, onRemove }: Props) {
  const { evidence } = point
  const title = point.excluded ? `${point.title} (not wanted)` : point.title
  return (
    <li className={selected ? 'point selected' : 'point'}>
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
      </div>
      {canRemove && (
        <button type="button" aria-label={`Remove ${point.title}`} onClick={onRemove}>
          Remove
        </button>
      )}
    </li>
  )
}
