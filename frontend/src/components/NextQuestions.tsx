import type { Project } from '../lib/types'

/** The next question for the client, as it stands in the question set. Answers are given in Ask. */
export function NextQuestions({ project, onOpen }: { project: Project; onOpen: () => void }) {
  const open = project.points.filter((point) => point.status !== 'confirmed').length
  const set = project.question_sets.find((each) => each.state === 'open')
  const question = set?.questions.find((each) => !each.answer)
  const left = set?.questions.filter((each) => !each.answer).length ?? 0
  return (
    <section className="panel" aria-labelledby="next-title">
      <h2 id="next-title">{set ? `Question set S${set.number}` : 'Questions for the client'}</h2>
      {question ? (
        <>
          <p>
            <strong>
              {question.number}. {question.text}
            </strong>
          </p>
          <ul className="plain choices">
            {question.options.map((option) => (
              <li key={option.letter}>
                <strong>{option.letter}</strong> {option.text}
              </li>
            ))}
          </ul>
          {left > 1 && <p className="small">And {left - 1} more in this set.</p>}
        </>
      ) : (
        <p className="small">
          {open ? 'Short questions with ready answers, about the open points only.' : 'Every point is settled, so there is nothing to ask.'}
        </p>
      )}
      {open > 0 && (
        <button type="button" className="fit" onClick={onOpen}>
          {question ? 'Copy or answer the questions' : 'Write the questions'}
        </button>
      )}
    </section>
  )
}
