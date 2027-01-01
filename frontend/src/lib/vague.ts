import { useEffect, useState } from 'react'
import { call } from './api'
import { isOnlyMentioned } from './text'
import type { Point, VagueWord } from './types'

const WAIT = 400

export type Found = { text: string; words: VagueWord[]; failed: boolean }

/** The vague words in a text, a moment after the user stops typing. The words always belong to `text`. */
export function useVagueWords(text: string): Found {
  const [found, setFound] = useState<Found>({ text: '', words: [], failed: false })
  useEffect(() => {
    if (!text.trim() || Array.from(text).length > 6000) return setFound({ text: '', words: [], failed: false })
    let current = true
    const timer = window.setTimeout(() => {
      call<VagueWord[]>('/api/vague-words', { text })
        .then((words) => current && setFound({ text, words, failed: false }))
        .catch(() => current && setFound({ text, words: [], failed: true }))
    }, WAIT)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [text])
  return found
}

// The server starts a reason with these words when two phrases disagree.
const DISAGREES = 'This disagrees with'
const isConflict = ({ status, reasons }: Point) => status === 'unclear' && reasons.some((reason) => reason.startsWith(DISAGREES))

/** Phrases that disagree with each other. Each one can be clear on its own, so they are not vague words. */
export function conflictWords(points: Point[]): VagueWord[] {
  const found: VagueWord[] = []
  for (const point of points) {
    const { evidence } = point
    if (!isConflict(point) || evidence?.source !== 'request' || evidence.start === null || evidence.end === null) continue
    if (found.some((each) => each.start === evidence.start && each.end === evidence.end)) continue
    found.push({ start: evidence.start, end: evidence.end, words: evidence.quote, ask: 'These phrases conflict. Which one is right?' })
  }
  return found
}

/** Words that AI or the user marked Unclear are vague too, also when our rules do not know them. */
export function withUnclear(words: VagueWord[], points: Point[]): VagueWord[] {
  const all = [...words]
  for (const point of points) {
    const { status, evidence, reasons } = point
    if (isConflict(point) || isOnlyMentioned(point)) continue
    if (status !== 'unclear' || evidence?.source !== 'request' || evidence.start === null || evidence.end === null) continue
    const { start, end, quote } = evidence
    if (all.some((each) => each.start < end && each.end > start)) continue
    all.push({ start, end, words: quote, ask: reasons[0] ?? 'This is not clear yet.' })
  }
  return all.sort((a, b) => a.start - b.start)
}

/** One line for each question, so "simple" and "modern" stand together. */
export function groupByAsk(words: VagueWord[]): { ask: string; words: string[] }[] {
  const groups = new Map<string, string[]>()
  for (const { ask, words: each } of words) {
    const group = groups.get(ask) ?? []
    if (!group.some((other) => other.toLowerCase() === each.toLowerCase())) group.push(each)
    groups.set(ask, group)
  }
  return Array.from(groups, ([ask, group]) => ({ ask, words: group }))
}
