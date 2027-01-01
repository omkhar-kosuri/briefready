import { useContext, useEffect, useState } from 'react'
import { Assistant } from '../components/Assistant'
import { Icon } from '../components/Icon'
import { GoTo, Shell, SiteLink } from '../components/Shell'
import { getHealth, type Health } from '../lib/api'

/** The first page: two ways to go on, and nothing else to decide. */
export function WelcomePage() {
  const goTo = useContext(GoTo)
  const [health, setHealth] = useState<Health | 'checking' | 'offline'>('checking')

  useEffect(() => {
    getHealth()
      .then(setHealth)
      .catch(() => setHealth('offline'))
  }, [])

  return (
    <Shell
      nav={
        <SiteLink to="/developer/sample">
          <Icon name="play" />
          Explore sample project
        </SiteLink>
      }
    >
      <div className="welcome">
        <div className="welcome-title">
          <h1 tabIndex={-1} className="intro-heading">
            Clear requirements. <span>Confident agreements.</span>
          </h1>
          <p>How would you like to continue?</p>
        </div>
        <div className="roles">
          <section className="role" aria-labelledby="freelancer-title">
            <img src="/freelancer.webp" alt="" width="576" height="344" />
            <h2 id="freelancer-title">I’m a Freelancer</h2>
            <p>Turn a client’s messy message into a clear project brief.</p>
            <SiteLink to="/brief" className="button primary">
              Continue as Freelancer
              <Icon name="arrow" />
            </SiteLink>
          </section>
          <section className="role" aria-labelledby="client-title">
            <img src="/client.webp" alt="" width="580" height="344" />
            <h2 id="client-title">I’m a Client</h2>
            <p>Answer questions and see what is agreed for your project.</p>
            <SiteLink to="/join" className="button">
              Continue as Client
              <Icon name="arrow" />
            </SiteLink>
          </section>
        </div>
        <p className="code-line">
          Have an invitation code? <SiteLink to="/join">Enter code</SiteLink>
        </p>
      </div>
      <Assistant project={null} health={health} onGo={() => goTo('/brief')} />
    </Shell>
  )
}
