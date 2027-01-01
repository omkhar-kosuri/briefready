import { Icon } from './Icon'

/** The one main way forward. It stays at the bottom of the screen on every step. */
export function NextBar({ label, onNext }: { label: string; onNext: () => void }) {
  return (
    <div className="next-bar">
      <button type="button" className="primary" onClick={onNext}>
        {label}
        <Icon name="arrow" />
      </button>
    </div>
  )
}
