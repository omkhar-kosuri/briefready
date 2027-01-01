import { useState } from 'react'
import { showCode } from '../lib/demo'
import { Icon } from './Icon'

/** A sign-in code with a button to copy it. Without permission to copy, it can be selected by hand. */
export function CopyCode({ label, code }: { label: string; code: string }) {
  const [message, setMessage] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(showCode(code))
      setMessage('Copied.')
    } catch {
      setMessage('Please select the code and copy it.')
    }
  }

  return (
    <div className="copy-code">
      <span className="small">{label}</span>
      <div>
        <strong className="code">{showCode(code)}</strong>
        <button type="button" className="quiet icon-button" aria-label={`Copy: ${label}`} onClick={copy}>
          <Icon name="copy" />
        </button>
      </div>
      <span role="status" className="small">
        {message}
      </span>
    </div>
  )
}
