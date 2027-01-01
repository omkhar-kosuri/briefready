import { App } from '../App'
import { ConsequenceList } from '../components/ConsequenceList'
import { Shell, SiteLink } from '../components/Shell'
import { ConflictError } from '../lib/api'
import { getClient, saveProject, showCode } from '../lib/demo'
import { KIND_NAMES } from '../lib/text'
import type { Project } from '../lib/types'
import { usePolling } from '../lib/usePolling'
import type { Login } from './DeveloperPage'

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

  return (
    <Shell
      nav={
        <>
          <SiteLink to="/developer">All clients</SiteLink>
          <button type="button" onClick={() => onSignOut()}>
            Sign out
          </button>
        </>
      }
    >
      {problem && (
        <p role="alert" className="notice notice-problem">
          {problem}
        </p>
      )}
      {!record && !problem && <p role="status">Opening the dashboard…</p>}
      {record && (
        <>
          <div className="split even">
            <section className="panel stack" aria-labelledby="about-title">
              <h2 id="about-title">{record.name}</h2>
              <dl className="values">
                <dt>Project</dt>
                <dd>{record.project_name}</dd>
                <dt>Kind</dt>
                <dd>{record.project_type ? KIND_NAMES[record.project_type] : 'Not chosen yet'}</dd>
                <dt>Contact</dt>
                <dd>{record.contact}</dd>
                <dt>Questions</dt>
                <dd>{record.unanswered ? `${record.unanswered} waiting for an answer` : 'None waiting'}</dd>
                <dt>Client’s code</dt>
                <dd>{showCode(record.code)}</dd>
              </dl>
              <p className="small">With this code, {record.contact} can sign in and answer your questions.</p>
            </section>
            <ConsequenceList items={record.consequences} />
          </div>
          <App shared={{ record, onSave: save }} />
        </>
      )}
    </Shell>
  )
}
