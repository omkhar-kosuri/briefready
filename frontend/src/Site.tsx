import { useCallback, useEffect, useRef, useState } from 'react'
import { App } from './App'
import { GoTo } from './components/Shell'
import { keepLogin, readLogin } from './lib/demo'
import { keepFocus } from './lib/focus'
import { ClientPage } from './pages/ClientPage'
import { DashboardPage } from './pages/DashboardPage'
import { DeveloperPage } from './pages/DeveloperPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'

const TITLES: Record<string, string> = { '/login': 'Demo login', '/client': 'Your project', '/developer': 'Your clients' }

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
    setPath(next)
  }, [])

  // Like a new page: start at the top, and tell screen readers where they are.
  useEffect(() => {
    if (TITLES[path] || path === '/') document.title = [TITLES[path], 'BriefReady'].filter(Boolean).join(' | ')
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

  const signOut = useCallback(
    (reason = '') => {
      keepLogin('')
      setCode('')
      goTo('/login')
      setMessage(reason)
    },
    [goTo],
  )

  function page() {
    if (path === '/brief') return <App />
    const isDeveloper = path.startsWith('/developer')
    if (path === '/login' || ((isDeveloper || path === '/client') && !code)) {
      return <LoginPage message={message} onSignIn={signIn} />
    }
    const login = { code, onSignOut: signOut }
    if (path === '/client') return <ClientPage {...login} />
    const clientId = path.split('/')[2]
    // A key for each client, so nothing of one client is ever shown with another.
    if (isDeveloper && clientId) return <DashboardPage key={clientId} clientId={clientId} {...login} />
    if (isDeveloper) return <DeveloperPage {...login} />
    return <HomePage />
  }

  return <GoTo.Provider value={goTo}>{page()}</GoTo.Provider>
}
