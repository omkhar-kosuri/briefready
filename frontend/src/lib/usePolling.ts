import { useCallback, useEffect, useRef, useState } from 'react'

const EVERY = 4000

/** Load something now and every few seconds, so one login sees what the other has done. */
export function usePolling<T>(load: () => Promise<T>, onSignedOut: (error: Error) => void) {
  const [data, setData] = useState<T | null>(null)
  const [problem, setProblem] = useState('')
  const latest = useRef({ load, onSignedOut })
  latest.current = { load, onSignedOut }
  // An answer that was asked for before a save is older than that save, so it is not used.
  const turn = useRef(0)

  const show = useCallback((newest: T) => {
    turn.current += 1
    setProblem('')
    // The same answer again must not draw the page again.
    setData((old) => (JSON.stringify(old) === JSON.stringify(newest) ? old : newest))
  }, [])

  const refresh = useCallback(async () => {
    const mine = ++turn.current
    try {
      const newest = await latest.current.load()
      if (mine === turn.current) show(newest)
    } catch (error) {
      if (mine !== turn.current || !(error instanceof Error)) return
      if (error.name === 'SignedOutError') latest.current.onSignedOut(error)
      else setProblem(error.message)
    }
  }, [show])

  useEffect(() => {
    void refresh()
    // A tab in the background does not need to ask.
    const ask = () => document.visibilityState === 'visible' && void refresh()
    const timer = window.setInterval(ask, EVERY)
    document.addEventListener('visibilitychange', ask)
    return () => {
      turn.current += 1
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', ask)
    }
  }, [refresh])

  return { data, problem, show, refresh }
}
