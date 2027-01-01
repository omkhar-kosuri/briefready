import type { Question } from '../lib/types'
import { Consequence } from './Consequence'

export type Choice = { letter: string; words: string }

type Props = {
  question: Question
  choice: Choice | undefined
  onChoose: (choice: Choice) => void
}

/** One question with its options. Choosing one only writes the Reply Code, nothing is applied yet. */
export function QuestionCard({ question, choice, onChoose }: Props) {
  const name = `question-${question.number}`
  const answered = question.options.find((option) => option.letter === question.answer)
  if (answered) {
    return (
      <div className="question">
        <p>
          <strong>
            {question.number}. {question.text}
          </strong>
        </p>
        <p className="small">
          Answered: {answered.letter} {answered.text}
        </p>
      </div>
    )
  }
  return (
    <fieldset className="question">
      <legend>
        {question.number}. {question.text}
      </legend>
      <p className="small">{question.why_it_matters}</p>
      <div className="options">
        {question.options.map((option) => {
          const isChosen = choice?.letter === option.letter
          return (
            <div key={option.letter} className={isChosen ? 'option chosen' : 'option'}>
              <label>
                <input
                  type="radio"
                  name={name}
                  checked={isChosen}
                  onChange={() => onChoose({ letter: option.letter, words: '' })}
                />
                <span className="letter">{option.letter}</span>
                <span>{option.text}</span>
                {option.adds_work && <span className="tag">Adds work</span>}
              </label>
              {isChosen && option.adds_work && (
                <Consequence
                  feature={option.text}
                  consequence={option.consequence}
                  scope={option.scope}
                  status={question.confirms ? 'Agreed when you apply it' : 'Needs a second, clear yes'}
                />
              )}
              {isChosen && option.letter === 'X' && (
                <>
                  <label htmlFor={`${name}-words`}>Client’s own words for question {question.number}</label>
                  <input
                    id={`${name}-words`}
                    value={choice.words}
                    maxLength={300}
                    onChange={(event) => onChoose({ letter: 'X', words: event.target.value })}
                  />
                </>
              )}
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}
