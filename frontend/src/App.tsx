import { ServerStatus } from './components/ServerStatus'
import { StatusLabel } from './components/StatusLabel'
import { Steps } from './components/Steps'

export function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="top-bar">
        <div className="width">
          <p>BriefReady</p>
        </div>
      </header>
      <main id="main" className="width" tabIndex={-1}>
        <Steps current="Paste" />
        <div className="intro">
          <h1>Clear project briefs, with proof, before work starts</h1>
          <p>
            Paste a client’s request, check each point against their own words, and send short
            questions about the rest.
          </p>
        </div>
        <section aria-labelledby="labels-title">
          <h2 id="labels-title">What the labels mean</h2>
          <dl className="labels">
            <div>
              <dt>
                <StatusLabel status="confirmed" />
              </dt>
              <dd>The client said it clearly, and we can show their words.</dd>
            </div>
            <div>
              <dt>
                <StatusLabel status="unclear" />
              </dt>
              <dd>The client mentioned it, but it could mean different things.</dd>
            </div>
            <div>
              <dt>
                <StatusLabel status="missing" />
              </dt>
              <dd>The client did not mention it, and the project needs it.</dd>
            </div>
          </dl>
        </section>
        <ServerStatus />
      </main>
    </>
  )
}
