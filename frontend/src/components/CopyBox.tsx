import { useEffect, useId, useRef, useState } from 'react'

type Props = { label: string; text: string; button: string }

/** Text that can be copied with a button, or by hand if the browser does not allow it. */
export function CopyBox({ label, text, button }: Props) {
  const id = useId()
  const box = useRef<HTMLTextAreaElement>(null)
  const [message, setMessage] = useState('')

  useEffect(() => setMessage(''), [text])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setMessage('Copied.')
    } catch {
      box.current?.focus()
      box.current?.select()
      setMessage('Copying did not work. The text is selected: press Ctrl+C or Cmd+C.')
    }
  }

  return (
    <div className="stack">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} ref={box} readOnly value={text} rows={Math.min(text.split('\n').length + 1, 16)} />
      <div className="actions">
        <button type="button" className="primary" onClick={copy}>
          {button}
        </button>
        <span role="status">{message}</span>
      </div>
    </div>
  )
}
