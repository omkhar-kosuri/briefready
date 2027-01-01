import { useEffect, useRef, useState, type FormEvent } from 'react'
import { askAssistant, getClearMessage, type Health } from '../lib/api'
import type { ChatMessage, Project } from '../lib/types'
import { Icon, Shield } from './Icon'
import type { Step } from './Steps'

type Entry = ChatMessage & { from?: 'AI' | 'Rules'; goTo?: Step | ''; readBy?: string }

const HOW =
  'Paste your client’s message in 1 Home and press “Analyse with BriefGuard”. In 2 Review you see what is clear, unclear and missing, with the client’s words as proof. In 3 Ask you get short questions to send. 4 Brief is the finished document.'
const MAX_SENT = 11

type Props = {
  project: Project | null
  health: Health | 'checking' | 'offline'
  onGo: (step: Step) => void
  onAIUsed: () => void
}

/** A chat in the corner. It explains and suggests, and never changes the brief. */
export function Assistant({ project, health, onGo, onAIUsed }: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const [entries, setEntries] = useState<Entry[]>([])
  const [text, setText] = useState('')
  const [isWriting, setIsWriting] = useState(false)
  const [problem, setProblem] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)
  const ai = typeof health === 'object' && health.ai_configured ? health : null

  useEffect(() => {
    if (isOpen) (input.current?.disabled ? panel.current : input.current)?.focus()
    else if (wasOpen.current) opener.current?.focus()
    wasOpen.current = isOpen
  }, [isOpen])

  // The braces matter: in new browsers this returns a promise, which React would take for a clean-up.
  useEffect(() => {
    void end.current?.scrollIntoView({ block: 'nearest' })
  }, [entries, isWriting, problem])

  const add = (...added: Entry[]) => setEntries((old) => [...old, ...added])

  async function answerWith(question: string, work: () => Promise<Entry>) {
    setProblem('')
    add({ role: 'user', text: question })
    setIsWriting(true)
    try {
      add(await work())
      return true
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
      return false
    } finally {
      setIsWriting(false)
    }
  }

  async function send(event?: FormEvent) {
    event?.preventDefault()
    const question = text.trim()
    if (!question || isWriting || !ai) return
    setText('')
    const messages = [...entries, { role: 'user' as const, text: question }].slice(-MAX_SENT).map(({ role, text }) => ({ role, text }))
    const worked = await answerWith(question, async () => {
      const { result: found, readBy } = await askAssistant(project, messages)
      return { role: 'assistant', text: found.text, from: found.refused ? 'Rules' : 'AI', goTo: found.go_to, readBy }
    })
    if (!worked) setText(question)
    onAIUsed()
  }

  /** These answers need no AI, so they also work when AI is off or busy. */
  const quick: [string, () => Promise<Entry>][] = [['How does this work?', async () => ({ role: 'assistant', text: HOW, from: 'Rules', goTo: project ? '' : 'Home' })]]
  if (project) {
    const open = project.points.filter((point) => point.status !== 'confirmed')
    quick.unshift(
      ['What is still open?', async () => ({
        role: 'assistant',
        from: 'Rules',
        goTo: open.length ? 'Ask' : 'Brief',
        text: open.length
          ? `${open.length} open:\n${open.map((point) => `• ${point.title} (${point.status})`).join('\n')}`
          : 'Nothing. Every point is settled, so the brief is ready to quote.',
      })],
      ['Write a clear message', async () => ({
        role: 'assistant',
        from: 'Rules',
        goTo: '',
        text: (await getClearMessage(project)).text || 'There is no point with the client’s words yet, so there is nothing to write.',
      })],
    )
  }

  if (!isOpen) {
    return (
      <section className="assistant-corner" aria-label="Assistant">
        <button ref={opener} type="button" className="primary assistant-button" onClick={() => setIsOpen(true)}>
          <Icon name="chat" />
          <span>Ask the assistant</span>
        </button>
      </section>
    )
  }
  return (
    <section
      ref={panel}
      className="assistant"
      aria-label="Assistant"
      tabIndex={-1}
      onKeyDown={(event) => event.key === 'Escape' && setIsOpen(false)}
    >
      <header>
        <Shield />
        <div>
          <h2>BriefReady assistant</h2>
          <p className="small">{ai ? 'AI. It can be wrong, so check its answers.' : 'AI is off. The quick answers work.'}</p>
        </div>
        <button type="button" className="icon-button" aria-label="Close the assistant" onClick={() => setIsOpen(false)}>
          <Icon name="close" />
        </button>
      </header>
      {/* It can be scrolled, so it must be reachable with the keyboard. */}
      <div className="chat" role="log" aria-label="Chat" tabIndex={0}>
        <p className="bubble">
          Hello! {project ? 'Ask me about this brief, or let me help you write to your client.' : 'Ask me how to turn a client’s message into a clear brief.'}
        </p>
        {entries.map((entry, index) => (
          <div key={index} className={entry.role === 'user' ? 'bubble mine' : 'bubble'}>
            <p>{entry.text}</p>
            {entry.goTo && (
              <button type="button" onClick={() => { setIsOpen(false); onGo(entry.goTo as Step) }}>
                Open {entry.goTo}
                <Icon name="arrow" />
              </button>
            )}
            {entry.from && <p className="small">{entry.from === 'AI' ? `AI answer${entry.readBy ? ` from ${entry.readBy}` : ''}` : 'From our rules, not AI'}</p>}
          </div>
        ))}
        {isWriting && <p className="bubble typing">Writing…</p>}
        {problem && <p role="alert" className="notice notice-problem">{problem}</p>}
        <div ref={end} />
      </div>
      <div className="quick">
        {quick.map(([question, work]) => (
          <button key={question} type="button" disabled={isWriting} onClick={() => void answerWith(question, work)}>
            {question}
          </button>
        ))}
      </div>
      <form onSubmit={send}>
        <label htmlFor="assistant-text" className="only-read">Your message</label>
        <textarea
          id="assistant-text"
          ref={input}
          rows={1}
          maxLength={1000}
          placeholder={ai ? 'Type a message' : 'AI is not set up here'}
          disabled={!ai}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            void send()
          }}
        />
        <button className="primary icon-button" aria-label="Send" disabled={!ai || isWriting}>
          <Icon name="send" />
        </button>
      </form>
      {ai && (
        <p className="small privacy">
          {ai.ai_name} reads this chat{project ? ' and your brief' : ''}. We hide the emails and phone numbers we recognise. Our server keeps the answer in memory for up to a day. {ai.ai_warning}
        </p>
      )}
    </section>
  )
}
