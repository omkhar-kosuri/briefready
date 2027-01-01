import type { Brief, QuestionSet } from './types'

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

export function briefText(brief: Brief): string {
  const status = brief.ready_to_quote
    ? 'Ready to quote'
    : `DRAFT. Not ready to quote: ${openPoints(brief.open_count)}`
  const sections = brief.sections.map((section) => {
    const box = section.title === 'Checklist' ? '[ ] ' : '- '
    const lines = section.lines.map((line) => box + line.text + (line.proof ? ` (${line.proof})` : ''))
    return [section.title, ...lines].join('\n')
  })
  return [status, ...sections].join('\n\n')
}

export const openPoints = (count: number) => `${count} open ${count === 1 ? 'point' : 'points'}`
