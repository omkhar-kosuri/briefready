import { createContext, useContext, type ReactNode } from 'react'

export const GoTo = createContext<(path: string) => void>((path) => window.location.assign(path))

type LinkProps = { to: string; className?: string; children: ReactNode }

/** A normal link that changes the page without loading everything again. */
export function SiteLink({ to, className, children }: LinkProps) {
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
      }}
    >
      {children}
    </a>
  )
}

/** The frame around every page. `wide` is for a page that draws its own full-width bands. */
export function Shell({ nav, wide, children }: { nav: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="top-bar">
        <div className="width">
          <SiteLink to="/" className="brand">
            BriefReady
          </SiteLink>
          <nav aria-label="Site">{nav}</nav>
        </div>
      </header>
      <main id="main" className={wide ? undefined : 'width'} tabIndex={-1}>
        {children}
      </main>
    </>
  )
}
