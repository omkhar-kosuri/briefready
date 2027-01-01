import { useId, useState, type ReactNode } from 'react'
import { useFocusBack } from '../lib/focus'
import { Icon } from './Icon'

type Props = {
  /** What is being edited, for the label and for screen readers. */
  name: string
  text: string
  button?: string
  /** Notes may be empty and have several lines. A line of the brief may not. */
  isNote?: boolean
  maxLength?: number
  onSave: (text: string) => Promise<boolean>
  children: ReactNode
}

/** Shows something with an Edit button, and a small form while it is being edited. */
export function EditableText({ name, text, button = 'Edit', isNote = false, maxLength = isNote ? 2000 : 6000, onSave, children }: Props) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const editButton = useFocusBack(draft !== null)

  if (draft === null) {
    return (
      <div className="editable">
        <div>{children}</div>
        <button type="button" className={button === 'Edit' ? 'quiet icon-button' : 'quiet'} ref={editButton} aria-label={`${button}: ${name}`} onClick={() => setDraft(text)}>
          {button === 'Edit' ? <Icon name="pencil" /> : button}
        </button>
      </div>
    )
  }
  // A line must stay one line, or it could look like several points in the copied text.
  const cleaned = isNote ? draft.trim() : draft.trim().replace(/\s+/g, ' ')
  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault()
        if (cleaned === text || (await onSave(cleaned))) setDraft(null)
      }}
    >
      <label htmlFor={id}>{name}</label>
      <textarea
        id={id}
        autoFocus
        rows={isNote ? 5 : 2}
        value={draft}
        maxLength={maxLength}
        onChange={(event) => setDraft(event.target.value)}
      />
      <div className="actions">
        <button className="primary" disabled={!isNote && !cleaned}>
          Save
        </button>
        <button type="button" onClick={() => setDraft(null)}>
          Cancel
        </button>
      </div>
    </form>
  )
}
