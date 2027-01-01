import { Consequence } from '../components/Consequence'
import { Shell, SiteLink } from '../components/Shell'
import { StatusLabel } from '../components/StatusLabel'
import { loadWork } from '../lib/storage'

export function HomePage() {
  const hasWork = loadWork() !== 'empty'
  const briefLink = hasWork ? 'Open my saved brief' : 'Use it without a login'
  return (
    <Shell
      wide
      nav={
        <>
          <SiteLink to="/brief">Brief maker</SiteLink>
          <SiteLink to="/login">Demo login</SiteLink>
        </>
      }
    >
      <section className="hero">
        <div className="width hero-inner">
          <div className="stack hero-words">
            <h1 tabIndex={-1} className="hero-title">
              Agree on the work before you start it
            </h1>
            <p>
              BriefReady turns a client’s vague message into a brief you can quote from. Every confirmed point
              shows the client’s own words, and every extra shows what it adds.
            </p>
            <div className="actions">
              <SiteLink to="/login" className="button light">
                Try the demo login
              </SiteLink>
              <SiteLink to="/brief" className="button outline">
                {briefLink}
              </SiteLink>
            </div>
          </div>
          <figure className="sheet">
            <figcaption className="small">A bakery’s request, sorted</figcaption>
            <ul className="plain">
              <li>
                <StatusLabel status="confirmed" />
                <span>“Must have a menu page”</span>
              </li>
              <li>
                <StatusLabel status="unclear" />
                <span>“Maybe online orders”</span>
              </li>
              <li>
                <StatusLabel status="missing" />
                <span>Who sends the text and photos?</span>
              </li>
            </ul>
            <Consequence
              feature="Order form"
              consequence="Additional development time"
              scope="Form validation and order submission"
              status="Waiting for a clear yes from the client"
            />
          </figure>
        </div>
      </section>
      <div className="width home">
        <section aria-labelledby="both-title">
          <h2 id="both-title">One project, two logins</h2>
          <div className="split even">
            <div className="stack">
              <h3>For the developer</h3>
              <p>
                Each client has a separate dashboard with their request, brief and questions. Send up to five
                short questions at a time and watch the answers come in.
              </p>
            </div>
            <div className="stack">
              <h3>For the client</h3>
              <p>
                Answer by choosing an option or in your own words. Before you send a choice, you see what it adds
                to the work. You only ever see your own project.
              </p>
            </div>
          </div>
        </section>
        <section aria-labelledby="trust-title">
          <h2 id="trust-title">Nothing is confirmed by guessing</h2>
          <p className="measure">
            AI may suggest points, but fixed rules check them. Without the client’s words or answer, a point is
            never Confirmed. Work that costs extra needs a second, clear yes.
          </p>
        </section>
      </div>
    </Shell>
  )
}
