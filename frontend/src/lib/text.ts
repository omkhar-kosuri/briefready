import type { Brief, BriefLine, Point, ProjectType, QuestionSet } from './types'

export const KIND_NAMES: Record<ProjectType, string> = { website: 'Website', video: 'Video', general: 'Something else' }

/** Length as Python counts it. JavaScript counts most emoji as two characters, Python as one. */
export const characterCount = (text: string) => Array.from(text).length

/** Split the text around a quote, using positions counted by Python. */
export function splitAtQuote(text: string, start: number, end: number): [string, string, string] {
  const characters = Array.from(text)
  return [
    characters.slice(0, start).join(''),
    characters.slice(start, end).join(''),
    characters.slice(end).join(''),
  ]
}

/** The words the user has selected inside an element, and where they start. */
export function readSelection(container: HTMLElement): { quote: string; start: number } | null {
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return null
  const range = selection.getRangeAt(0)
  if (!container.contains(range.commonAncestorContainer)) return null
  const words = range.toString()
  if (!words.trim()) return null

  const before = range.cloneRange()
  before.selectNodeContents(container)
  before.setEnd(range.startContainer, range.startOffset)
  const leadingSpaces = words.length - words.trimStart().length
  return { quote: words.trim(), start: characterCount(before.toString()) + leadingSpaces }
}

/** The plain message the user copies into their own chat or email. */
export function questionMessage(set: QuestionSet): string {
  const questions = set.questions.map((question) => {
    const options = question.options.map(
      (option) => `${option.letter} ${option.text}${option.adds_work ? ` [adds work: ${option.scope}]` : ''}`,
    )
    return [`${question.number}. ${question.text}`, ...options].join('\n')
  })
  // The example shows a letter, another letter and "not sure", without suggesting real answers.
  const letters = ['B', 'A', 'N']
  const codes = set.questions.slice(0, 3).map((question, index) => question.number + letters[index]!)
  const example = `Just reply like this: S${set.number}: ${codes.join(' ')}`
  return [`Question set S${set.number}`, ...questions, example].join('\n\n')
}

/** The Reply Codes for the answers chosen on the cards, for example "S1: 1B 2X by phone". */
export function replyCodes(setNumber: number, choices: Record<number, { letter: string; words: string }>): string {
  const codes = Object.entries(choices).map(([number, { letter, words }]) => `${number}${letter} ${words.trim()}`.trim())
  return codes.length ? `S${setNumber}: ${codes.join(' ')}` : ''
}

/** One line for copying. It says when the words are the user's own, so nobody takes them for the client's. */
function copiedLine(line: BriefLine): string {
  const details = []
  if (line.before_edit) details.push(line.confirmed ? `edited, was: ${line.before_edit}` : 'edited, not confirmed by the client')
  if (line.proof) details.push(line.proof)
  return line.text + (details.length ? ` (${details.join('; ')})` : '')
}

/** Both sides have approved these exact words. */
export const isAgreed = (brief: Brief) => brief.approvals.filter((each) => each.current).length === 2

const statusText = (brief: Brief) =>
  isAgreed(brief) ? `Agreed brief, version ${brief.version}` : brief.ready_to_quote ? 'Ready to quote' : `DRAFT. Not ready to quote: ${openPoints(brief.open_count)}`

/** Only accepted checks are copied. They are marked, because the client has not seen them. */
function doneText(brief: Brief, pointId: string): string {
  const check = brief.done.find((item) => item.point_id === pointId && item.state === 'accepted')
  return check ? `\n    Done when (our words, not confirmed by the client): ${check.text}` : ''
}

const sectionText = (brief: Brief, { title, lines }: Brief['sections'][number]) =>
  [title, ...lines.map((line) => `- ${copiedLine(line)}${doneText(brief, line.id)}`)].join('\n')

export function briefText(brief: Brief, notes: string): string {
  const parts = [statusText(brief), ...brief.sections.map((section) => sectionText(brief, section))]
  const approved = brief.approvals.filter((each) => each.current)
  if (approved.length) {
    const lines = approved.map(
      (each) => `- ${each.who === 'client' ? 'Client' : 'Freelancer'}: ${each.when}${each.how && `, ${each.how}`}`,
    )
    parts.push([`Approval of version ${brief.version} (recorded by the freelancer)`, ...lines].join('\n'))
  }
  if (notes) parts.push(`Notes (not confirmed by the client)\n${notes}`)
  return parts.join('\n\n')
}

/** A message that asks the client to approve this version. The user's own notes stay out. */
export const approvalRequest = (brief: Brief) =>
  `Please read this brief. If everything is right, reply “I approve version ${brief.version}”.\n\n${briefText({ ...brief, approvals: [] }, '')}`

/** Only the work to do, with a box to tick for each item. */
export function checklistText(brief: Brief): string {
  const lines = brief.sections.flatMap((section) => section.lines)
  const work = lines.filter((line) => brief.done.some((item) => item.point_id === line.id))
  const isFinished = (id: string) => brief.done.some((item) => item.point_id === id && item.finished)
  const boxes = work.map((line) => `[${isFinished(line.id) ? 'x' : ' '}] ${copiedLine(line)}${doneText(brief, line.id)}`)
  return [statusText(brief), ['Checklist', ...boxes].join('\n')].join('\n\n')
}

export const openPoints = (count: number) => `${count} open ${count === 1 ? 'point' : 'points'}`

// The server gives this reason when a topic comes up in the request, but nothing was decided.
const MENTIONED = 'The request mentions this, but'

/** Our rules added this point only so that it is not called Missing. */
export const isOnlyMentioned = ({ status, evidence, reasons, reviewed_by_user }: Point) =>
  status === 'unclear' && evidence?.source === 'request' && !reviewed_by_user && reasons.some((reason) => reason.startsWith(MENTIONED))
