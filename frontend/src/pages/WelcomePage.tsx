import { useContext, useEffect, useState } from 'react'
import { Assistant } from '../components/Assistant'
import { Icon, Shield } from '../components/Icon'
import { GoTo, Shell, SiteLink } from '../components/Shell'
import { getHealth, type Health } from '../lib/api'

/** The first page: two ways to go on, and nothing else to decide. */
export function WelcomePage({ message }: { message: string }) {
  const goTo = useContext(GoTo)
  const [health, setHealth] = useState<Health | 'checking' | 'offline'>('checking')

  useEffect(() => {
    getHealth()
      .then(setHealth)
      .catch(() => setHealth('offline'))
  }, [])

  return (
    <Shell noBar>
      <div className="welcome">
        <div className="welcome-title">
          <h1 tabIndex={-1} className="intro-heading">
            <Shield />
            BriefReady
          </h1>
          <p>Clear project briefs, with proof, before work starts</p>
        </div>
        {message && (
          <p role="alert" className="notice notice-problem">
            {message}
          </p>
        )}
        <div className="roles">
          <section className="role" aria-labelledby="freelancer-title">
            <img src="/freelancer.webp" alt="" width="576" height="344" />
            <h2 id="freelancer-title">I’m a Freelancer</h2>
            <p>Turn a client’s message into a clear brief.</p>
            <SiteLink to="/brief" className="button primary">
              Continue as Freelancer
              <Icon name="arrow" />
            </SiteLink>
          </section>
          <section className="role" aria-labelledby="client-title">
            <img src="/client.webp" alt="" width="580" height="344" />
            <h2 id="client-title">I’m a Client</h2>
            <p>Write your request, or answer with your code.</p>
            <SiteLink to="/join" className="button">
              Continue as Client
              <Icon name="arrow" />
            </SiteLink>
          </section>
        </div>
      </div>
      <Assistant project={null} health={health} onAIUsed={() => void getHealth().then(setHealth).catch(() => {})} onGo={() => goTo('/brief')} />
    </Shell>
  )
}
