import { useState } from 'react'
import { readSelection } from '../lib/text'
import type { Category, ChecklistItem, Point } from '../lib/types'

const CATEGORIES: Record<Category, string> = {
  deliverable: 'Something to deliver',
  feature: 'A feature',
  constraint: 'A limit or rule',
  date: 'A date',
  responsibility: 'Who does what',
  style: 'Style',
  other: 'Other',
}

type Props = {
  /** Words to start with, when the user wants to fix a warning. */
  firstQuote?: string
  focusFirst?: boolean
  request: string
  /** The element that shows the request, so we can read what is selected in it. */
  getRequestElement: () => HTMLElement | null
  items: ChecklistItem[]
  onAdd: (point: Point) => void
  /** For ideas that are not in the request. They must not become points. */
  onNote: (note: string) => void
}

export function AddPoint({ firstQuote = '', focusFirst = false, request, getRequestElement, items, onAdd, onNote }: Props) {
  const [quote, setQuote] = useState(firstQuote)
  const [start, setStart] = useState<number | null>(null)
  const [key, setKey] = useState('custom')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<Category>('feature')
  // Unclear is the safe start: Confirmed must be a deliberate choice.
  const [status, setStatus] = useState<'confirmed' | 'unclear'>('unclear')
  const [excluded, setExcluded] = useState(false)
  const [problem, setProblem] = useState('')
  const [canBeNote, setCanBeNote] = useState(false)

  function takeSelection() {
    const element = getRequestElement()
    const selected = element && readSelection(element)
    if (!selected) return setProblem('Select some words in the original request first.')
    setQuote(selected.quote)
    setStart(selected.start)
    setCanBeNote(false)
    setProblem('')
  }

  function chooseKey(newKey: string) {
    const item = items.find((each) => each.key === newKey)
    setKey(newKey)
    setTitle(item?.title ?? '')
    setCategory(item?.category ?? 'feature')
  }

  function add() {
    setCanBeNote(false)
    if (!quote.trim() || !request.includes(quote)) {
      setCanBeNote(quote.trim() !== '')
      return setProblem('The client’s words must be copied exactly from the original request.')
    }
    if (!title.trim()) return setProblem('Please give this point a short name.')
    onAdd({
      id: '',
      key,
      category,
      title: title.trim(),
      // For a checklist item such as "Deadline", the client's words are the answer.
      value: key !== 'custom' && !excluded ? quote : '',
      status,
      excluded,
      evidence: { source: 'request', quote, start, end: null, reply_code: null },
      reasons: [],
      awaiting_confirmation: false,
      edited_by_user: true,
      reviewed_by_user: false,
    })
    reset()
  }

  function addNote() {
    onNote(title.trim() ? `${title.trim()}: ${quote.trim()}` : quote.trim())
    reset()
  }

  function reset() {
    setCanBeNote(false)
    setQuote('')
    setStart(null)
    chooseKey('custom')
    setStatus('unclear')
    setExcluded(false)
    setProblem('')
  }

  return (
    <form
      className="stack panel"
      aria-labelledby="add-title"
      onSubmit={(event) => {
        event.preventDefault()
        add()
      }}
    >
      <h2 id="add-title">Add a point</h2>
      <label htmlFor="quote">Client’s exact words</label>
      <input
        id="quote"
        autoFocus={focusFirst}
        value={quote}
        onChange={(event) => {
          setQuote(event.target.value)
          setStart(null)
          setCanBeNote(false)
          setProblem('')
        }}
      />
      <div className="actions">
        {/* Stopping mousedown keeps the selection in the original text. */}
        <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={takeSelection}>
          Use selected words
        </button>
      </div>
      <label htmlFor="key">What is it about?</label>
      <select id="key" value={key} onChange={(event) => chooseKey(event.target.value)}>
        <option value="custom">Something else</option>
        {items.map((item) => (
          <option key={item.key} value={item.key}>
            {item.title}
          </option>
        ))}
      </select>
      <label htmlFor="title">Short name</label>
      <input id="title" value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} />
      {key === 'custom' && (
        <>
          <label htmlFor="category">Kind of point</label>
          <select
            id="category"
            value={category}
            onChange={(event) => setCategory(event.target.value as Category)}
          >
            {Object.entries(CATEGORIES).map(([value, words]) => (
              <option key={value} value={value}>
                {words}
              </option>
            ))}
          </select>
        </>
      )}
      <fieldset>
        <legend>How clear is it?</legend>
        <label>
          <input
            type="radio"
            name="status"
            checked={status === 'confirmed'}
            onChange={() => setStatus('confirmed')}
          />
          Confirmed: the meaning is clear
        </label>
        <label>
          <input
            type="radio"
            name="status"
            checked={status === 'unclear'}
            onChange={() => setStatus('unclear')}
          />
          Unclear: it could mean different things
        </label>
      </fieldset>
      <label>
        <input type="checkbox" checked={excluded} onChange={(event) => setExcluded(event.target.checked)} />
        The client does not want this
      </label>
      {problem && (
        <p role="alert" className="notice notice-problem">
          {problem}
        </p>
      )}
      {canBeNote && (
        <div className="actions">
          <button type="button" onClick={addNote}>
            Save it as my own note
          </button>
        </div>
      )}
      <div className="actions">
        <button className="primary">Add point</button>
      </div>
    </form>
  )
}
