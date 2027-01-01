import type { MistakeWarning, Project } from '../lib/types'

const KINDS: Record<MistakeWarning['kind'], string> = {
  missed: 'Missed point?',
  meaning: 'Wrong meaning?',
  conflict: 'Disagreement?',
  guess: 'A guess?',
}

// The server refuses more, so the oldest ones are dropped first.
const MAX_IGNORED = 50

type Props = {
  project: Project
  aiName: string
  onCheck: () => void
  onFix: (warning: MistakeWarning) => void
  onIgnore: (change: Partial<Project>) => void
}

/** A second look by AI. It can only warn: every change is made by the user. */
export function MistakeChecker({ project, aiName, onCheck, onFix, onIgnore }: Props) {
  const check = project.mistake_check
  const { warnings } = check
  if (!aiName && warnings.length === 0) return null
  const title = (warning: MistakeWarning) => {
    const point = project.points.find((each) => each.id === warning.point_id)
    return point ? `${KINDS[warning.kind]} ${point.title}` : KINDS[warning.kind]
  }

  return (
    <section className="panel stack" aria-labelledby="mistakes-title">
      <h2 id="mistakes-title">Mistake Checker</h2>
      <p className="small">
        AI looks a second time for missed points, wrong meaning, disagreements and guesses. It only warns, it can be
        wrong, and it never changes your brief.
      </p>
      {check.current && (
        <p className="small">
          {warnings.length === 0 && 'No open warnings for this version. That does not prove that everything is right. '}
          You can check again after a point changes.
        </p>
      )}
      {aiName && !check.current && (
        <>
          <button type="button" className="fit" aria-describedby="mistakes-ai" onClick={onCheck}>
            Check for mistakes
          </button>
          <p id="mistakes-ai" className="small">
            {aiName} reads the request, your points and the replies behind them. We first hide the emails and phone
            numbers we recognise.
          </p>
        </>
      )}
      {warnings.length > 0 && (
        <>
          <ul className="changes" aria-label="Warnings">
            {warnings.map((warning, index) => (
              <li key={index} className="change">
                <h3>{title(warning)}</h3>
                <p>“{warning.quote}”</p>
                <p className="small edited">AI says: {warning.message}</p>
                <div className="actions">
                  <button type="button" aria-label={`Fix: ${title(warning)}, ${warning.quote}`} onClick={() => onFix(warning)}>
                    Fix
                  </button>
                  <button
                    type="button"
                    aria-label={`Ignore: ${title(warning)}, ${warning.quote}`}
                    onClick={() =>
                      onIgnore({
                        mistake_check: {
                          ...check,
                          warnings: warnings.filter((each) => each !== warning),
                          ignored: [...check.ignored, warning].slice(-MAX_IGNORED),
                        },
                      })
                    }
                  >
                    Ignore
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="small">
            Fix takes you to the point or to “Add a point”, with the words filled in. To correct a point, remove it and
            add it again.
          </p>
        </>
      )}
    </section>
  )
}
