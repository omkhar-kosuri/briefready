import { Component, type ReactNode } from 'react'

/** If the page itself breaks, show a way out instead of a blank screen. React needs a class for this. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }

  static getDerivedStateFromError() {
    return { broken: true }
  }

  render() {
    if (!this.state.broken) return this.props.children
    return (
      <main className="width">
        <h1>Something went wrong on this page</h1>
        <p role="alert">Your last saved work is still in this browser. Reload the page to open it again.</p>
        <div>
          <button type="button" className="primary" onClick={() => window.location.reload()}>
            Reload the page
          </button>
        </div>
      </main>
    )
  }
}
