import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from './Icon'

type Props = {
  label: string
  text: string
  button: string
  /** Hide the text until the user opens it, so that a long text does not fill a phone screen. */
  folded?: boolean
  rows?: number
}

/** Text that can be copied with a button, or by hand if the browser does not allow it. */
export function CopyBox({ label, text, button, folded = false, rows = 16 }: Props) {
  const id = useId()
  const box = useRef<HTMLTextAreaElement>(null)
  const details = useRef<HTMLDetailsElement>(null)
  const [message, setMessage] = useState('')

  useEffect(() => setMessage(''), [text])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setMessage('Copied.')
    } catch {
      if (details.current) details.current.open = true
      box.current?.focus()
      box.current?.select()
      setMessage('Copying did not work. The text is selected: press Ctrl+C or Cmd+C.')
    }
  }

  const textBox = (
    <div className="stack">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} ref={box} readOnly value={text} rows={Math.min(text.split('\n').length + 1, rows)} />
    </div>
  )
  const copyButton = (
    <div className="actions">
      <button type="button" className={folded ? undefined : 'primary'} onClick={copy}>
        <Icon name="copy" />
        {button}
      </button>
      <span role="status">{message}</span>
    </div>
  )
  if (!folded) {
    return (
      <div className="stack">
        {textBox}
        {copyButton}
      </div>
    )
  }
  return (
    <div>
      {copyButton}
      <details ref={details}>
        <summary>Show: {label}</summary>
        {textBox}
      </details>
    </div>
  )
}
