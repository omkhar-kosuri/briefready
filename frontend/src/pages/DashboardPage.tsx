import { App } from '../App'
import { ConsequenceList } from '../components/ConsequenceList'
import { CopyCode } from '../components/CopyCode'
import { Menu } from '../components/Menu'
import { Shell } from '../components/Shell'
import { ConflictError } from '../lib/api'
import { getClient, saveProject } from '../lib/demo'
import { KIND_NAMES } from '../lib/text'
import type { Project } from '../lib/types'
import { usePolling } from '../lib/usePolling'
import { nextStep, TurnLabel, type Login } from './DeveloperPage'

/** Everything about one client, and nothing about the others. */
export function DashboardPage({ code, clientId, onSignOut }: Login & { clientId: string }) {
  const { data: record, problem, show, refresh } = usePolling(
    () => getClient(code, clientId),
    (error) => onSignOut(error.message),
  )

  async function save(project: Project, version: number) {
    try {
      const saved = await saveProject(code, clientId, version, project)
      show(saved)
      return saved
    } catch (error) {
      if (!(error instanceof ConflictError)) throw error
      await refresh()
      throw new Error(
        'This project changed while you were working, for example because the client answered. You now see the newest version. Your last change was not saved, so please make it again.',
      )
    }
  }

  const next = record && nextStep(record)

  return (
    <Shell menuAtSide nav={<Menu code={code} clientId={clientId} onSignOut={() => onSignOut()} />}>
      {problem && (
        <p role="alert" className="notice notice-problem">
          {problem}
        </p>
      )}
      {!record && !problem && <p role="status">Opening the dashboard…</p>}
      {record && next && (
        <>
          <section className="client-head" aria-labelledby="about-title">
            <div>
              <h2 id="about-title" className="page-title">
                {record.name}
              </h2>
              <p>
                {[record.project_name, record.project_type && KIND_NAMES[record.project_type], record.contact !== record.name && record.contact]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <div>
              <span className="small">Next step</span>
              <p>
                <TurnLabel turn={next.turn} /> {next.text}
              </p>
            </div>
            <CopyCode label="Client’s code" code={record.code} />
          </section>
          <App shared={{ record, onSave: save }} />
          {record.consequences.length > 0 && <ConsequenceList items={record.consequences} />}
        </>
      )}
    </Shell>
  )
}
