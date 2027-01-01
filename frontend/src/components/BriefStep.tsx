import { useEffect, useState } from 'react'
import { getBrief } from '../lib/api'
import { briefText } from '../lib/text'
import type { Brief, Project } from '../lib/types'
import { CopyBox } from './CopyBox'
import { StepHeading } from './StepHeading'

export function BriefStep({ project }: { project: Project }) {
  const [brief, setBrief] = useState<Brief | null>(null)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    let current = true
    getBrief(project)
      .then((result) => current && setBrief(result))
      .catch((error: Error) => current && setProblem(error.message))
    return () => {
      current = false
    }
  }, [project])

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
        <div className="split even">
          <div className="panel brief">
            {brief.sections.map((section) => (
              <section key={section.title}>
                <h2>{section.title}</h2>
                <ul>
                  {section.lines.map((line, index) => (
                    <li key={index}>
                      {line.text} {line.proof && <span className="small">{line.proof}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <div className="panel">
            <CopyBox label="Brief as plain text" text={briefText(brief)} button="Copy brief" />
          </div>
        </div>
      )}
    </>
  )
}
