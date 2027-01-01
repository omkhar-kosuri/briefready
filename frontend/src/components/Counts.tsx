import { openPoints } from '../lib/text'
import type { Project, Status } from '../lib/types'
import { STATUS_WORDS } from './StatusLabel'

export function Counts({ project }: { project: Project }) {
  const count = (status: Status) => project.points.filter((point) => point.status === status).length
  const open = count('unclear') + count('missing')
  return (
    <p className="counts" role="status">
      {(['confirmed', 'unclear', 'missing'] as const).map((status) => (
        <span key={status} className={`status-label status-${status}`}>
          {count(status)} {STATUS_WORDS[status]}
        </span>
      ))}
      <strong>{open ? `Not ready to quote: ${openPoints(open)}` : 'Ready to quote'}</strong>
    </p>
  )
}
