import { useEffect, useState } from 'react'
import { getBrief } from '../lib/api'
import { keepFocus } from '../lib/focus'
import { briefText, checklistText, isAgreed, openPoints } from '../lib/text'
import type { Brief, BriefEdit, BriefLine, Project } from '../lib/types'
import { ApprovalRecord } from './Approval'
import { Checklist } from './Checklist'
import { CopyBox } from './CopyBox'
import { DoneCheckLine } from './DoneCheckLine'
import { EditableText } from './EditableText'
import { Icon } from './Icon'
import { StepHeading } from './StepHeading'
import { WhatChanged } from './WhatChanged'

type Props = {
  project: Project
  /** Empty when AI is not set up. */
  aiName: string
  onChange: (change: Partial<Project>) => Promise<boolean>
  onSuggest: () => void
}

export function BriefStep({ project, aiName, onChange, onSuggest }: Props) {
  const [brief, setBrief] = useState<Brief | null>(null)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    let current = true
    setProblem('')
    getBrief(project)
      .then((result) => current && setBrief(result))
      .catch((error: Error) => current && setProblem(error.message))
    return () => {
      current = false
    }
  }, [project])

  // Deleting an edit also removes the button that was pressed.
  useEffect(() => {
    if (brief) keepFocus()
  }, [brief])

  const without = (line: { line_id: string; before: string }) =>
    project.brief_edits.filter((edit) => edit.line_id !== line.line_id || edit.before !== line.before)

  /** Keep the user's wording next to our own line. Writing our line again removes the edit. */
  function editLine(line: BriefLine, text: string) {
    const edit: BriefEdit = { line_id: line.id, before: line.before_edit || line.text, text }
    return onChange({ brief_edits: text === edit.before ? without(edit) : [...without(edit), edit] })
  }

  return (
    <>
      <StepHeading>Project brief</StepHeading>
      {problem && (
        <p role="alert" className="notice notice-problem">
          {problem}
        </p>
      )}
      {!brief && !problem && <p role="status">Building the brief…</p>}
      {brief && (
        <div className="stack">
          <div className="toolbar">
            <CopyBox folded label="Brief as plain text" text={briefText(brief, project.user_notes)} button="Copy brief" />
            <CopyBox folded label="Checklist as plain text" text={checklistText(brief)} button="Copy checklist" />
            <button type="button" onClick={() => window.print()}>
              <Icon name="print" />
              Print / Save as PDF
            </button>
          </div>
          <div className="brief-layout">
          <article className="document brief" aria-label="Brief">
            <p className={brief.ready_to_quote ? 'stamp ready' : 'stamp'}>
              {isAgreed(brief) ? `Agreed brief, version ${brief.version}` : brief.ready_to_quote ? 'Ready to quote' : `Draft. Not ready to quote: ${openPoints(brief.open_count)}`}
            </p>
            {brief.sections.map((section) => (
              <section key={section.title} className={section.title === 'Open points' ? 'open-points' : undefined}>
                <h2>{section.title}</h2>
                <ul>
                  {section.lines.map((line) => {
                    const done = brief.done.find((item) => item.point_id === line.id)
                    return (
                      <li key={line.id}>
                        <EditableText
                          name={`${section.title}, ${line.before_edit || line.text}`}
                          text={line.text}
                          onSave={(text) => editLine(line, text)}
                        >
                          <p>{line.text}</p>
                          {line.before_edit && (
                            <p className="small edited">
                              <strong>Edited by you.</strong>{' '}
                              {!line.confirmed && 'The client has not confirmed this. '}
                              Before: {line.before_edit}
                            </p>
                          )}
                          {line.proof && <p className="small">{line.proof}</p>}
                        </EditableText>
                        {line.before_edit && (
                          <button
                            type="button"
                            className="quiet"
                            aria-label={`Remove your edit: ${section.title}, ${line.before_edit}`}
                            onClick={() => editLine(line, line.before_edit)}
                          >
                            Remove your edit
                          </button>
                        )}
                        {done && (
                          <DoneCheckLine
                            item={done}
                            checks={project.done_checks}
                            onSave={(done_checks) => onChange({ done_checks })}
                          />
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
            <Checklist items={brief.done} onChange={(finished) => onChange({ finished })} />
            {brief.old_edits.length > 0 && (
              <section className="notice notice-problem not-printed">
                <h2>Edits that no longer fit</h2>
                <p className="small">
                  These lines have changed since you edited them, so your words are not in the brief.
                </p>
                <ul>
                  {brief.old_edits.map((edit) => (
                    <li key={edit.line_id + edit.before}>
                      <p>{edit.text}</p>
                      <p className="small">Was written for: {edit.before}</p>
                      <button
                        type="button"
                        aria-label={`Delete this edit: ${edit.text}`}
                        onClick={() => onChange({ brief_edits: without(edit) })}
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className={project.user_notes ? undefined : 'not-printed'}>
              <h2>Your notes</h2>
              <EditableText
                isNote
                name="Your notes"
                text={project.user_notes}
                button={project.user_notes ? 'Edit' : 'Add a note'}
                onSave={(user_notes) => onChange({ user_notes })}
              >
                <p className="request-text">{project.user_notes || 'No notes yet.'}</p>
                <p className="small">Notes are copied with the brief, marked as not confirmed by the client.</p>
              </EditableText>
            </section>
            <ApprovalRecord brief={brief} saved={project.approvals} onChange={(approvals) => onChange({ approvals })} />
          </article>
          <div className="stack beside">
          <div className="stack">
            <p className="small">
              You can change the words of every line. This never changes a label: only the client’s words can make a
              point Confirmed. “Done when” says how to test that an item is finished. Accepted checks are copied with
              the brief.
            </p>
            {aiName && brief.done.some((item) => item.state === 'none') && (
              <>
                <button type="button" className="fit" aria-describedby="done-ai" onClick={onSuggest}>
                  Suggest checks with AI
                </button>
                <p id="done-ai" className="small">
                  {aiName} reads the confirmed items and the client’s words behind them. We first hide the emails and
                  phone numbers we recognise.
                </p>
              </>
            )}
          </div>
          <WhatChanged history={project.history} />
          </div>
          </div>
        </div>
      )}
    </>
  )
}
