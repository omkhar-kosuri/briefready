import { useCallback, useEffect, useRef, useState } from 'react'
import { App } from './App'
import { GoTo } from './components/Shell'
import { keepLogin, readLogin } from './lib/demo'
import { keepFocus } from './lib/focus'
import { ClientPage } from './pages/ClientPage'
import { DashboardPage } from './pages/DashboardPage'
import { DeveloperPage } from './pages/DeveloperPage'
import { JoinPage } from './pages/JoinPage'
import { LoginPage } from './pages/LoginPage'
import { OpenOwn } from './pages/OpenOwn'
import { WelcomePage } from './pages/WelcomePage'

const TITLES: Record<string, string> = {
  '/': 'Clear project briefs',
  '/join': 'Open your project',
  '/login': 'Demo login', '/client': 'Your project', '/developer': 'Your clients' }

/** Chooses the page for the address. backend/app/main.py knows the same addresses. */
export function Site() {
  const [path, setPath] = useState(window.location.pathname)
  const [code, setCode] = useState(readLogin)
  const [message, setMessage] = useState('')
  const isFirst = useRef(true)

  useEffect(() => {
    const show = () => setPath(window.location.pathname)
    window.addEventListener('popstate', show)
    return () => window.removeEventListener('popstate', show)
  }, [])

  const goTo = useCallback((next: string) => {
    window.history.pushState(null, '', next)
    setMessage('')
    setPath(window.location.pathname)
  }, [])

  // Like a new page: start at the top, and tell screen readers where they are.
  useEffect(() => {
    if (TITLES[path]) document.title = `${TITLES[path]} | BriefReady`
    if (isFirst.current) {
      isFirst.current = false
      return
    }
    document.documentElement.scrollTop = 0
    keepFocus()
  }, [path])

  function signIn(newCode: string, role: 'developer' | 'client') {
    keepLogin(newCode)
    setCode(newCode)
    goTo(role === 'developer' ? '/developer' : '/client')
  }

  /** Sign in as the freelancer, and show one client or all of them. */
  function openOwn(own: string, clientId: string) {
    keepLogin(own)
    setCode(own)
    // Replace the address, so that Back does not lead to a page that only forwards.
    window.history.replaceState(null, '', clientId ? `/developer/${clientId}` : '/developer')
    setMessage('')
    setPath(window.location.pathname)
  }

  const signOut = useCallback(
    (reason = '') => {
      // A client goes back to where clients sign in, and a freelancer to the first page.
      const next = window.location.pathname === '/client' ? '/join' : '/'
      keepLogin('')
      setCode('')
      goTo(next)
      setMessage(reason)
    },
    [goTo],
  )

  function page() {
    const isDeveloper = path.startsWith('/developer')
    if (path === '/') return <WelcomePage message={message} />
    if (path === '/login') return <LoginPage message={message} onSignIn={signIn} />
    if (path === '/join' || (path === '/client' && !code)) return <JoinPage message={message} onSignIn={signIn} />
    // "mine" and "sample" are not clients: they open the area of this browser, whoever is signed in now.
    if (isDeveloper && (!code || path === '/developer/mine' || path === '/developer/sample')) {
      const wanted = path.split('/')[2] ?? ''
      const isOwn = ['', 'mine', 'sample'].includes(wanted)
      return <OpenOwn sample={path === '/developer/sample'} onOpen={(own, first) => openOwn(own, isOwn ? first : wanted)} />
    }
    const login = { code, onSignOut: signOut }
    if (path === '/client') return <ClientPage {...login} />
    const clientId = path.split('/')[2]
    // A key for each client, so nothing of one client is ever shown with another.
    if (isDeveloper && clientId) return <DashboardPage key={clientId} clientId={clientId} {...login} />
    if (isDeveloper) return <DeveloperPage {...login} />
    return <App onInvited={openOwn} />
  }

  return <GoTo.Provider value={goTo}>{page()}</GoTo.Provider>
}
