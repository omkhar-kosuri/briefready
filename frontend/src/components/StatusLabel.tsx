import type { Status } from '../lib/types'

export const STATUS_WORDS: Record<Status, string> = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
}

/** Always shows the word, so nobody has to rely on colour. */
export function StatusLabel({ status }: { status: Status }) {
  return <span className={`status-label status-${status}`}>{STATUS_WORDS[status]}</span>
}
