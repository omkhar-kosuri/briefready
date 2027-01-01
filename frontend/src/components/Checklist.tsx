import { useEffect, useState } from 'react'
import type { DoneItem } from '../lib/types'

type Props = { items: DoneItem[]; onChange: (finished: string[]) => Promise<boolean> }

/** The confirmed work, with a box to tick. A tick is the user's own progress and needs no approval. */
export function Checklist({ items, onChange }: Props) {
  // The tick shows at once, and goes back when it could not be saved.
  const [waiting, setWaiting] = useState<string[] | null>(null)
  const finished = waiting ?? items.filter((item) => item.finished).map((item) => item.point_id)
  useEffect(() => setWaiting(null), [items])

  async function tick(id: string, on: boolean) {
    const changed = on ? [...finished, id] : finished.filter((each) => each !== id)
    setWaiting(changed)
    if (!(await onChange(changed))) setWaiting(null)
  }

  return (
    <section aria-labelledby="checklist-title">
      <h2 id="checklist-title">Deliverables checklist</h2>
      {items.length === 0 ? (
        <p className="small">Confirmed work appears here. Open points do not.</p>
      ) : (
        <>
          <ul className="plain checklist">
            {items.map((item) => (
              <li key={item.point_id}>
                <label>
                  <input
                    type="checkbox"
                    checked={finished.includes(item.point_id)}
                    onChange={(event) => void tick(item.point_id, event.target.checked)}
                  />
                  {item.item}
                </label>
              </li>
            ))}
          </ul>
          <p className="small">
            {finished.length} of {items.length} finished
          </p>
        </>
      )}
    </section>
  )
}
