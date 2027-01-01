export const STEPS = ['Paste', 'Review', 'Ask', 'Brief'] as const
export type Step = (typeof STEPS)[number]

export function Steps({ current }: { current: Step }) {
  return (
    <ol className="steps" aria-label="Steps">
      {STEPS.map((step, index) => (
        <li key={step} aria-current={step === current ? 'step' : undefined}>
          {index + 1} {step}
        </li>
      ))}
    </ol>
  )
}
