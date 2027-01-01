import type { MistakeWarning, Project } from '../lib/types'
import { Icon } from './Icon'

// The server refuses more, so the oldest ones are dropped first.
const MAX_IGNORED = 50

/** Up to this many unused sentences stand open in the list. */
const FEW = 3

const AI_KINDS: Record<MistakeWarning['kind'], { title: string; why: string }> = {
  missed: { title: 'Missed point?', why: 'A wish that is not in the brief can turn into unpaid work later.' },
  meaning: { title: 'Wrong meaning?', why: 'You could build something the client did not ask for.' },
  conflict: { title: 'Disagreement?', why: 'Both cannot be true. Building the wrong one means doing the work twice.' },
  guess: { title: 'A guess?', why: 'You may promise something the client never said.' },
}

/** Where a warning points to. Without a point, it is about words that no point uses. */
export type Target = { pointId: string; quote: string }

export type AiCheck = { state: 'idle' | 'reading' | 'failed'; problem: string; readBy?: string }

type Props = {
  project: Project
  /** Empty when AI is not set up. */
  aiName: string
  aiCheck: AiCheck
  aiUsage: string
  onRecheck: () => void
  onAsk: (target: Target) => void
  onFix: (target: Target) => void
  onDismiss: (change: Partial<Project>) => void
}

type Card = Target & { id: string; title: string; what: string; why: string; others: string[]; isUnused: boolean; fromAI: boolean; dismissed: Partial<Project> }

/** Everything that is open in the panel: our rules first, then what AI noticed. */
function cardsOf(project: Project): Card[] {
  const check = project.mistake_check
  const rules = project.rule_warnings.map((warning) => ({
    id: warning.id,
    title: warning.title,
    what: warning.what,
    why: warning.why,
    pointId: warning.point_id,
    quote: warning.quote,
    others: warning.others,
    isUnused: warning.point_id === '',
    fromAI: false,
    dismissed: { dismissed: [...project.dismissed, warning.id] },
  }))
  const ai = check.warnings.map((warning, index) => {
    const point = project.points.find((each) => each.id === warning.point_id)
    const kind = AI_KINDS[warning.kind]
    return {
      id: `ai-${index}`,
      title: point ? `${kind.title} ${point.title}` : kind.title,
      what: warning.message,
      why: kind.why,
      pointId: point?.id ?? '',
      quote: warning.quote,
      others: [],
      isUnused: false,
      fromAI: true,
      dismissed: {
        mistake_check: {
          ...check,
          warnings: check.warnings.filter((each) => each !== warning),
          ignored: [...check.ignored, warning].slice(-MAX_IGNORED),
        },
      },
    }
  })
  return [...rules, ...ai]
}

export const countWarnings = (project: Project) => project.rule_warnings.length + project.mistake_check.warnings.length

/** Warns next to the points. It never changes the brief: every button only does what the user asks. */
export function BriefGuard({ project, aiName, aiCheck, aiUsage, onRecheck, onAsk, onFix, onDismiss }: Props) {
  const cards = cardsOf(project)
  const unused = cards.filter((card) => card.isUnused)
  const check = project.mistake_check
  const wasChecked = check.version !== ''
  const reading = aiCheck.state === 'reading'

  const row = (card: Card) => (
    <li key={card.id} className="warning stack">
      <h3>
        <Icon name="warning" />
        {card.title}
      </h3>
      <p>{card.fromAI ? `AI says: ${card.what}` : card.what}</p>
      <p className="small">
        <strong>Why it matters:</strong> {card.why}
      </p>
      {[card.quote, ...card.others].map((quote) => (
        <blockquote key={quote}>“{quote}”</blockquote>
      ))}
      <div className="actions">
        <button type="button" aria-label={`Ask client: ${card.title}, ${card.quote}`} onClick={() => onAsk(card)}>
          Ask client
        </button>
        <button type="button" aria-label={`Fix: ${card.title}, ${card.quote}`} onClick={() => onFix(card)}>
          Fix
        </button>
        <button
          type="button"
          className="quiet"
          aria-label={`Dismiss: ${card.title}, ${card.quote}`}
          onClick={() => onDismiss(card.dismissed)}
        >
          Dismiss
        </button>
      </div>
    </li>
  )

  return (
    <section className="guard stack" aria-label="BriefGuard">
      <p className="small">It only warns, and it can be wrong. It never changes your brief.</p>
      {cards.length === 0 ? (
        <p>No open warnings. That does not prove that everything is right.</p>
      ) : (
        <ul className="plain stack" aria-label="Warnings">
          {cards.filter((card) => !card.isUnused).map(row)}
          {unused.length <= FEW && unused.map(row)}
        </ul>
      )}
      {/* A long letter would push the serious warnings away, so its other sentences fold up. */}
      {unused.length > FEW && (
        <details>
          <summary>{unused.length} sentences that no point uses</summary>
          <ul className="plain stack" aria-label="Unused sentences">{unused.map(row)}</ul>
        </details>
      )}
      <div className="ai-check stack">
        <p className="small" role="status">
          {reading && 'AI is checking the brief. You can go on working.'}
          {aiCheck.state === 'failed' && `The AI check did not work. ${aiCheck.problem} The rule checks still work.`}
          {aiCheck.state === 'idle' && aiName && check.current && `Rules and AI have checked this version.${aiCheck.readBy ? ` Read by ${aiCheck.readBy}.` : ''}`}
          {aiCheck.state === 'idle' && aiName && !check.current &&
            (wasChecked ? 'Rules are up to date. The brief has changed since the last AI check.' : 'Rules are up to date. AI has not checked this brief.')}
          {!aiName && 'Rules are up to date. AI is not set up, so there is no AI check.'}
        </p>
        {aiName && (
          <>
            <button type="button" className="fit" disabled={reading || check.current} aria-describedby="guard-ai" onClick={onRecheck}>
              <Icon name="refresh" />
              {wasChecked || aiCheck.state !== 'idle' ? 'Recheck' : 'Check with AI'}
            </button>
            <p id="guard-ai" className="small">
              {aiName} reads the request, your points and the replies behind them. We first hide the emails and phone
              numbers we recognise. {aiUsage}
            </p>
          </>
        )}
      </div>
    </section>
  )
}
