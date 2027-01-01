import { useEffect, useRef } from 'react'

/** Moves focus to the new step, so keyboard and screen reader users start in the right place. */
export function StepHeading({ children }: { children: string }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    // Start at the top, so that a message above the heading is not missed on a phone.
    document.documentElement.scrollTop = 0
  }, [])
  return (
    <h1 ref={heading} tabIndex={-1} className="step-heading">
      {children}
    </h1>
  )
}
