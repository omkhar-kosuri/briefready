const PATHS = {
  tick: 'm5 12.5 4.5 4.5L19 7',
  question: 'M9 9a3 3 0 1 1 4.2 2.7c-.8.4-1.2 1-1.2 1.8v.5M12 17.5v.01',
  gap: 'M6 12h12',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  pencil: 'm4 20 1-4L16 5l3 3L8 19l-4 1ZM14 7l3 3',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z',
  warning: 'M12 4 3 20h18L12 4ZM12 10v4M12 17v.01',
  undo: 'M5 9h9a5 5 0 0 1 0 10H8M9 5 5 9l4 4',
  refresh: 'M19 12a7 7 0 1 1-2-5M19 4v4h-4',
}

/** A small line drawing. The words next to it, or the name of the button, say the same. */
export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** The shield with a tick. public/favicon.svg is the same drawing. */
export function Shield() {
  return (
    <svg className="shield" viewBox="0 0 32 32" aria-hidden="true">
      <path className="shield-body" d="M16 2.5 4.5 6.5v9c0 7 4.8 11.8 11.5 14 6.7-2.2 11.5-7 11.5-14v-9L16 2.5Z" />
      <path className="shield-tick" d="m10 16 4.5 4.5L22.5 11" />
    </svg>
  )
}
