import type { PastChange, Point, Project } from './types'

// The server refuses more, so the oldest changes are dropped first.
export const MAX_CHANGES = 100
/** The reason on a Confirmed point that the user wants to ask about. */
export const ASKED_BY_YOU = 'You want to ask the client about this.'
const ABSENT = 'Not in the brief'
const LABELS = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing' }

const shorten = (text: string) => (text.length <= 300 ? text : `${text.slice(0, 299)}…`)

/** One point in words, for example "Confirmed: 2 to 5 pages". */
function describe(point: Point): string {
  if (point.status === 'missing') return LABELS.missing
  const label = [
    LABELS[point.status],
    point.excluded && 'not wanted',
    point.awaiting_confirmation && 'awaiting client confirmation',
  ]
  const words = point.value || (point.evidence ? `“${point.evidence.quote}”` : '')
  return label.filter(Boolean).join(', ') + (words && `: ${words}`)
}

function replyBehind(point: Point | undefined): string {
  const code = point?.evidence?.source === 'client_reply' ? point.evidence.reply_code : ''
  return code ? `Client reply ${code}` : 'Client reply'
}

/** Compare the brief before and after one action, and say what caused each difference. */
export function findChanges(before: Project, after: Project, byReply: boolean): PastChange[] {
  const found: PastChange[] = []
  const add = (title: string, old: string, now: string, cause: string) => {
    if (old !== now) found.push({ title: shorten(title), before: shorten(old), after: shorten(now), cause })
  }
  const withoutPoint = (project: Project, key: string, text: string) =>
    project.not_needed.includes(key) ? 'Not needed' : text

  const stays = new Set(after.points.map((point) => point.id))
  const left = before.points.filter((point) => !stays.has(point.id))
  for (const point of after.points) {
    let old = before.points.find((each) => each.id === point.id)
    if (!old && point.key !== 'custom') {
      // A Missing item that is filled in gets a new number, but it is still the same item.
      const place = left.findIndex((each) => each.key === point.key)
      if (place >= 0) old = left.splice(place, 1)[0]
    }
    const wasConfirmed = old?.status === 'confirmed'
    let cause = old ? 'Changed by you' : 'Added by you'
    if (byReply) cause = replyBehind(point)
    else if (before.not_needed.includes(point.key)) cause = 'Brought back by you'
    else if (old && old.status !== 'missing' && point.status === 'missing') cause = 'Removed by you'
    else if (old?.status === 'missing') cause = 'Added by you'
    else if (wasConfirmed && point.reasons.includes(ASKED_BY_YOU)) cause = 'Opened again by you, to ask the client'
    // People cannot lower a label in another way.
    else if (wasConfirmed && point.status === 'unclear') cause = 'Our rules, after your change'
    else if (!wasConfirmed && point.reviewed_by_user) cause = 'Marked as Confirmed by you, after reading the reply'
    add(point.title, old ? describe(old) : withoutPoint(before, point.key, ABSENT), describe(point), cause)
  }
  for (const point of left) {
    const now = withoutPoint(after, point.key, 'Removed')
    const answer = after.points.find((each) => each.key === point.key && each.evidence?.source === 'client_reply')
    const byUser = now === 'Removed' ? 'Removed by you' : 'Decided by you, not by the client'
    add(point.title, describe(point), now, byReply ? replyBehind(answer) : byUser)
  }

  const sameLine = (one: { line_id: string; before: string }) => (two: { line_id: string; before: string }) =>
    one.line_id === two.line_id && one.before === two.before
  for (const edit of after.brief_edits) {
    const old = before.brief_edits.find(sameLine(edit))
    add('Words in the brief', old?.text ?? edit.before, edit.text, 'Edited by you')
  }
  for (const edit of before.brief_edits) {
    if (!after.brief_edits.some(sameLine(edit))) {
      add('Words in the brief', edit.text, edit.before, 'Edit removed by you')
    }
  }

  // A suggestion does not count yet, so it is not a change of the brief.
  const accepted = (project: Project, id: string) =>
    project.done_checks.find((check) => check.point_id === id && check.accepted)
  for (const id of new Set([...before.done_checks, ...after.done_checks].map((check) => check.point_id))) {
    const old = accepted(before, id)
    const now = accepted(after, id)
    let cause = 'Accepted by you'
    if (!now) {
      const isKept = after.done_checks.some((check) => check.point_id === id)
      cause = isKept ? 'The item changed, so the check must be read again' : 'Removed by you'
    }
    add(`Done when: ${(now ?? old)?.item}`, old?.text ?? 'No check', now?.text ?? 'No check', cause)
  }
  return found
}

/** Add what has changed to the list that is saved with the brief. */
export function withHistory(before: Project, after: Project, byReply = false): Project {
  const history = [...before.history, ...findChanges(before, after, byReply)].slice(-MAX_CHANGES)
  return { ...after, history }
}
