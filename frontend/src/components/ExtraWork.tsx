import { useState } from 'react'
import { useFocusBack } from '../lib/focus'
import type { Option, QuestionSet } from '../lib/types'
import { Consequence } from './Consequence'

type Props = { set: QuestionSet; onChange: (set: QuestionSet) => void }

/** The Consequence Preview for every option that adds work. The user can change the words. */
export function ExtraWork({ set, onChange }: Props) {
  const options = set.questions.flatMap((question) =>
    question.answer ? [] : question.options.filter((option) => option.adds_work).map((option) => ({ question, option })),
  )
  if (options.length === 0) return null

  const save = (number: number, changed: Option) =>
    onChange({
      ...set,
      questions: set.questions.map((question) =>
        question.number === number
          ? {
              ...question,
              options: question.options.map((option) => (option.letter === changed.letter ? changed : option)),
            }
          : question,
      ),
    })

  return (
    <details>
      <summary>Options that add work ({options.length})</summary>
      <ul className="points">
        {options.map(({ question, option }) => (
          <ExtraWorkItem
            key={`${set.number}-${question.number}${option.letter}`}
            code={`${question.number}${option.letter}`}
            option={option}
            onSave={(changed) => save(question.number, changed)}
          />
        ))}
      </ul>
    </details>
  )
}

function ExtraWorkItem({ code, option, onSave }: { code: string; option: Option; onSave: (option: Option) => void }) {
  const [draft, setDraft] = useState<Option | null>(null)
  const editButton = useFocusBack(draft !== null)
  if (!draft) {
    return (
      <li className="extra-work">
        <Consequence
          feature={`${code}: ${option.text}`}
          consequence={option.consequence}
          scope={option.scope}
          status="Only if the client chooses it and then says yes"
        />
        <div className="actions">
          <button type="button" ref={editButton} aria-label={`Edit the words for ${code}`} onClick={() => setDraft(option)}>
            Edit
          </button>
        </div>
      </li>
    )
  }
  const complete = draft.consequence.trim() && draft.scope.trim()
  return (
    <li className="extra-work stack">
      <strong>{`${code}: ${option.text}`}</strong>
      <label htmlFor={`consequence-${code}`}>Consequence</label>
      <input
        id={`consequence-${code}`}
        autoFocus
        value={draft.consequence}
        maxLength={150}
        onChange={(event) => setDraft({ ...draft, consequence: event.target.value })}
      />
      <label htmlFor={`scope-${code}`}>Scope</label>
      <input
        id={`scope-${code}`}
        value={draft.scope}
        maxLength={150}
        onChange={(event) => setDraft({ ...draft, scope: event.target.value })}
      />
      <div className="actions">
        <button
          type="button"
          className="primary"
          disabled={!complete}
          onClick={() => {
            onSave({ ...draft, consequence: draft.consequence.trim(), scope: draft.scope.trim() })
            setDraft(null)
          }}
        >
          Save
        </button>
        <button type="button" onClick={() => setDraft(null)}>
          Cancel
        </button>
      </div>
    </li>
  )
}
