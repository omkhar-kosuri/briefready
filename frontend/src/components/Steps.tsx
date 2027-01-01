export const STEPS = ['Paste', 'Review', 'Ask', 'Brief'] as const
export type Step = (typeof STEPS)[number]

type Props = { current: Step; canLeavePaste: boolean; onChoose: (step: Step) => void }

export function Steps({ current, canLeavePaste, onChoose }: Props) {
  return (
    <nav aria-label="Steps">
      <ol className="steps">
        {STEPS.map((step, index) => (
          <li key={step}>
            <button
              type="button"
              aria-current={step === current ? 'step' : undefined}
              disabled={step !== 'Paste' && !canLeavePaste}
              onClick={() => onChoose(step)}
            >
              {index + 1} {step}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}
