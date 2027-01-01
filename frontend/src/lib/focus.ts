import { useEffect, useRef } from 'react'

/** When the focused button has disappeared, go on from the heading instead of the top of the page. */
export function keepFocus() {
  const active = document.activeElement
  if (active && active !== document.body && active.id !== 'root') return
  document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
}

/** For an Edit button that is replaced by a form: focus it again when the form closes. */
export function useFocusBack(editing: boolean) {
  const button = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)
  useEffect(() => {
    if (wasEditing.current && !editing) button.current?.focus()
    wasEditing.current = editing
  }, [editing])
  return button
}

/** The page scrolls above the bottom bar when there is one, and as a whole when there is none. */
export function scrollToTop() {
  document.documentElement.scrollTop = 0
  const page = document.getElementById('root')
  if (page) page.scrollTop = 0
}
