export const STEPS = ['Home', 'Review', 'Ask', 'Brief'] as const
export type Step = (typeof STEPS)[number]

type Props = { current: Step; canLeaveHome: boolean; onChoose: (step: Step) => void }

export function Steps({ current, canLeaveHome, onChoose }: Props) {
  return (
    <nav aria-label="Steps" className="steps-nav">
      <ol className="steps">
        {STEPS.map((step, index) => (
          <li key={step}>
            <button
              type="button"
              aria-current={step === current ? 'step' : undefined}
              disabled={step !== 'Home' && !canLeaveHome}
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
