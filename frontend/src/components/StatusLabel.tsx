import type { Status } from '../lib/types'
import { Icon } from './Icon'

export const STATUS_WORDS: Record<Status, string> = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
}
export const STATUS_ICONS = { confirmed: 'tick', unclear: 'question', missing: 'gap' } as const

/** Always shows the word, so nobody has to rely on colour or on the icon. */
export function StatusLabel({ status }: { status: Status }) {
  return (
    <span className={`status-label status-${status}`}>
      <Icon name={STATUS_ICONS[status]} />
      {STATUS_WORDS[status]}
    </span>
  )
}
