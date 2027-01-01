import type { ReactNode } from 'react'
import type { VagueWord } from '../lib/types'
import { groupByAsk } from '../lib/vague'

type Span = { start: number; end: number }

/** The client's text with the vague words underlined in red, and one quote highlighted. */
export function MarkedText({ text, words, quote }: { text: string; words: VagueWord[]; quote?: Span | null }) {
  // Python counts an emoji as one character, so this does too.
  const characters = Array.from(text)
  const piece = (from: number, to: number): ReactNode[] => {
    const parts: ReactNode[] = []
    let position = from
    for (const each of words) {
      const start = Math.max(each.start, position)
      const end = Math.min(each.end, to)
      if (start >= end) continue
      parts.push(characters.slice(position, start).join(''))
      parts.push(
        <u key={start} className="vague" title={each.ask}>
          {characters.slice(start, end).join('')}
        </u>,
      )
      position = end
    }
    return [...parts, characters.slice(position, to).join('')]
  }
  if (!quote) return piece(0, characters.length)
  return (
    <>
      {piece(0, quote.start)}
      <mark>{piece(quote.start, quote.end)}</mark>
      {piece(quote.end, characters.length)}
    </>
  )
}

/** What to ask about the underlined words. */
export function VagueList({ words }: { words: VagueWord[] }) {
  return (
    <ul className="plain vague-list">
      {groupByAsk(words).map((group) => (
        <li key={group.ask}>
          <span>
            {group.words.map((each, index) => (
              <span key={each}>
                {index > 0 && ', '}
                <u className="vague">{each}</u>
              </span>
            ))}
          </span>
          <span className="small">{group.ask}</span>
        </li>
      ))}
    </ul>
  )
}

/** Two clear phrases that disagree are not vague. */
export const conflictCount = (count: number) => `${count} conflicting phrases`
export const vagueCount = (count: number) => `${count} vague ${count === 1 ? 'word' : 'words'}`
