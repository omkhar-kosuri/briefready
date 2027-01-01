import type { DoneCheck, DoneItem } from '../lib/types'
import { EditableText } from './EditableText'

type Props = {
  items: DoneItem[]
  checks: DoneCheck[]
  aiName: string
  onSave: (checks: DoneCheck[]) => Promise<boolean>
  onSuggest: () => void
}

const NOTES = {
  none: 'No check yet.',
  suggested: 'Suggested by AI. It does not count until you accept it.',
  changed: 'This item has changed since the check was made. Please read it again.',
  accepted: 'Accepted by you. The client has not confirmed it.',
}

/** One sentence for each confirmed item that says how to test it. */
export function DoneWhen({ items, checks, aiName, onSave, onSuggest }: Props) {
  const without = (item: DoneItem) => checks.filter((check) => check.point_id !== item.point_id)
  const accept = (item: DoneItem, text: string) =>
    onSave([...without(item), { point_id: item.point_id, item: item.item, text, accepted: true }])

  return (
    <section className="panel stack" aria-labelledby="done-title">
      <h2 id="done-title">Done when</h2>
      <p className="small">
        {items.length === 0
          ? 'When something to make is Confirmed, you can write here how to test that it is finished.'
          : 'Write one sentence for each confirmed item that anyone can test with yes or no, such as “A visitor can open the contact page from the home page.” Accepted checks are copied with the brief.'}
      </p>
      {aiName && items.some((item) => item.state === 'none') && (
        <div className="stack">
          <button type="button" className="fit" aria-describedby="done-ai" onClick={onSuggest}>
            Suggest checks with AI
          </button>
          <p id="done-ai" className="small">
            {aiName} reads the confirmed items and the client’s words behind them. We first hide the emails and phone
            numbers we recognise.
          </p>
        </div>
      )}
      <ul className="changes">
        {items.map((item) => (
          <li key={item.point_id} className="change">
            <h3>{item.item}</h3>
            <EditableText
              name={`Done when, ${item.item}`}
              text={item.text}
              button={item.text ? 'Edit' : 'Write a check'}
              maxLength={300}
              onSave={(text) => accept(item, text)}
            >
              {item.text && <p>{item.text}</p>}
              <p className={item.state === 'suggested' || item.state === 'changed' ? 'small edited' : 'small'}>
                {NOTES[item.state]}
              </p>
            </EditableText>
            {item.text && (
              <div className="actions">
                {item.state !== 'accepted' && (
                  <button type="button" aria-label={`Accept: ${item.item}`} onClick={() => accept(item, item.text)}>
                    Accept
                  </button>
                )}
                <button type="button" aria-label={`Remove the check: ${item.item}`} onClick={() => onSave(without(item))}>
                  Remove
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
