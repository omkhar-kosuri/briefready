import { createContext, useContext, type ReactNode } from 'react'
import { Shield } from './Icon'

export const GoTo = createContext<(path: string) => void>((path) => window.location.assign(path))

type LinkProps = { to: string; className?: string; onOpen?: () => void; children: ReactNode }

/** A normal link that changes the page without loading everything again. */
export function SiteLink({ to, className, onOpen, children }: LinkProps) {
  const goTo = useContext(GoTo)
  return (
    <a
      href={to}
      className={className}
      onClick={(event) => {
        // Let the browser open new tabs and windows.
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return
        event.preventDefault()
        goTo(to)
        onOpen?.()
      }}
    >
      {children}
    </a>
  )
}

/** The frame around every page. */
export function Shell({ nav, onHome, children }: { nav?: ReactNode; onHome?: () => void; children: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="top-bar">
        <div className="width">
          <SiteLink to="/" className="brand" onOpen={onHome}>
            <Shield />
            BriefReady
          </SiteLink>
          {nav && <nav aria-label="Site">{nav}</nav>}
        </div>
      </header>
      <main id="main" className="width" tabIndex={-1}>
        {children}
      </main>
    </>
  )
}
