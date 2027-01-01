import { getClients } from '../lib/demo'
import { usePolling } from '../lib/usePolling'
import { Icon } from './Icon'
import { SiteLink } from './Shell'

type Props = { code?: string; clientId?: string; onSignOut: () => void }

/** The menu of the freelancer's area. */
export function Menu({ code, clientId, onSignOut }: Props) {
  return (
    <>
      <SiteLink to="/developer" className={clientId ? undefined : 'here'}>
        <Icon name="people" />
        All clients
      </SiteLink>
      {code && <ClientLinks code={code} clientId={clientId} />}
      <SiteLink to="/brief?new">
        <Icon name="pencil" />
        New brief
      </SiteLink>
      <button type="button" className="quiet" onClick={onSignOut}>
        <Icon name="leave" />
        Sign out
      </button>
    </>
  )
}

/** Changes to another client with one click. Only on a large screen, where there is room. */
function ClientLinks({ code, clientId }: { code: string; clientId?: string }) {
  // The page itself says when the login has ended.
  const { data: clients } = usePolling(() => getClients(code), () => {})
  return (
    <ul className="plain client-links">
      {clients?.map(({ id, name }) => (
        <li key={id}>
          <SiteLink to={`/developer/${id}`} className={id === clientId ? 'here' : undefined}>
            {name}
          </SiteLink>
        </li>
      ))}
    </ul>
  )
}
