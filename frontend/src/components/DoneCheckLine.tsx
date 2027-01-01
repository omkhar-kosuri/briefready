import type { DoneCheck, DoneItem } from '../lib/types'
import { EditableText } from './EditableText'

type Props = { item: DoneItem; checks: DoneCheck[]; onSave: (checks: DoneCheck[]) => Promise<boolean> }

const NOTES = {
  none: '',
  suggested: 'Suggested by AI. It does not count until you accept it.',
  changed: 'This item has changed since the check was made. Please read it again.',
  accepted: 'Accepted by you. The client has not confirmed it.',
}

/** The sentence under an item of the brief that says how to test it. */
export function DoneCheckLine({ item, checks, onSave }: Props) {
  const without = checks.filter((check) => check.point_id !== item.point_id)
  const accept = (text: string) => onSave([...without, { point_id: item.point_id, item: item.item, text, accepted: true }])
  const needsReading = item.state === 'suggested' || item.state === 'changed'

  return (
    <div className={item.state === 'accepted' ? 'done-when' : 'done-when not-printed'}>
      <EditableText
        name={`Done when, ${item.item}`}
        text={item.text}
        button={item.text ? 'Edit' : 'Write a check'}
        maxLength={300}
        onSave={accept}
      >
        <p>
          <strong>Done when:</strong> {item.text || 'no check yet'}
        </p>
        {NOTES[item.state] && <p className={needsReading ? 'small edited' : 'small'}>{NOTES[item.state]}</p>}
      </EditableText>
      {item.text && (
        <div className="actions not-printed">
          {needsReading && (
            <button type="button" aria-label={`Accept: ${item.item}`} onClick={() => accept(item.text)}>
              Accept
            </button>
          )}
          <button type="button" className="quiet" aria-label={`Remove the check: ${item.item}`} onClick={() => onSave(without)}>
            Remove
          </button>
        </div>
      )}
    </div>
  )
}
