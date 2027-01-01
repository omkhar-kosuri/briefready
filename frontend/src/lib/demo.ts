import { call, SignedOutError } from './api'
import type { Option, Project, ProjectType, Status } from './types'

// These shapes mirror backend/app/demo.py and consequences.py. Change them together.
export type Consequence = {
  point_key: string
  code: string
  feature: string
  consequence: string
  scope: string
  state: 'offered' | 'waiting' | 'discussing' | 'agreed' | 'declined'
}

export type ClientSummary = {
  id: string
  code: string
  name: string
  contact: string
  project_name: string
  project_type: ProjectType | null
  /** The freelancer has begun with the request. */
  started: boolean
  counts: Record<Status, number>
  unanswered: number
  waiting: number
  version: number
  changed_by: 'developer' | 'client'
}

export type ClientRecord = ClientSummary & { project: Project | null; consequences: Consequence[] }

export type AskedQuestion = {
  number: number
  text: string
  why_it_matters: string
  options: Option[]
  answer: string
  extra_work: Consequence | null
}

export type ClientView = {
  name: string
  contact: string
  developer: string
  project_name: string
  request: string
  project_type: ProjectType | null
  can_write: boolean
  set_number: number
  questions: AskedQuestion[]
  seen: string
  consequences: Consequence[]
  agreed: string[]
  open: string[]
}

export type Me = { role: 'developer' | 'client'; name: string }
export type GivenAnswer = { number: number; letter: string; words: string }
export type NewClient = { name: string; contact: string; project_name: string }

export type NewRequest = { name: string; project_name: string; project_type: ProjectType; original_request: string }

export const createDemo = () => call<{ code: string }>('/api/demo', {})
export const getMe = (code: string) => call<Me>('/api/demo/me', undefined, code)
export const deleteDemo = (code: string) => call<unknown>('/api/demo/delete', {}, code)
export const getClients = (code: string) => call<ClientSummary[]>('/api/demo/clients', undefined, code)
export const addClient = (code: string, client: NewClient) => call<ClientRecord>('/api/demo/clients', client, code)
export const getClient = (code: string, id: string) => call<ClientRecord>(`/api/demo/clients/${id}`, undefined, code)
export const saveProject = (code: string, id: string, version: number, project: Project) =>
  call<ClientRecord>(`/api/demo/clients/${id}/project`, { version, project }, code)
export const getMyProject = (code: string) => call<ClientView>('/api/demo/my-project', undefined, code)
export const sendRequest = (code: string, request: NewRequest) => call<ClientView>('/api/demo/my-project/request', request, code)
export const sendAnswers = (code: string, seen: string, answers: GivenAnswer[]) =>
  call<ClientView>('/api/demo/my-project/answers', { seen, answers }, code)

// Each tab has its own login, so the developer and a client can be open next to each other.
// The browser only remembers which demo is yours.
const LOGIN = 'briefready-login'
const DEMO = 'briefready-demo'

function read(storage: () => Storage, key: string): string {
  try {
    return storage().getItem(key) ?? ''
  } catch {
    return '' // the browser does not allow storage
  }
}

function write(storage: () => Storage, key: string, value: string) {
  try {
    if (value) storage().setItem(key, value)
    else storage().removeItem(key)
  } catch {
    // Without storage the login works until the page is reloaded.
  }
}

export const readLogin = () => read(() => sessionStorage, LOGIN)
export const keepLogin = (code: string) => write(() => sessionStorage, LOGIN, code)
export const readDemo = () => read(() => localStorage, DEMO)
export const keepDemo = (code: string) => write(() => localStorage, DEMO, code)

/** Groups of four are easier to read and type: ABCD-EFGH-JKMN. */
export const showCode = (code: string) => code.match(/.{1,4}/g)?.join('-') ?? ''

export type OwnDemo = { code: string; clients: ClientSummary[] }

async function openOrCreate(): Promise<OwnDemo> {
  const known = readDemo()
  if (known) {
    try {
      return { code: known, clients: await getClients(known) }
    } catch (error) {
      if (!(error instanceof SignedOutError)) throw error
    }
  }
  const { code } = await createDemo()
  keepDemo(code)
  return { code, clients: await getClients(code) }
}

const NEW_CLIENT = { name: 'New client', contact: 'New client', project_name: 'New project' }

/** Short codes for trying the client's side. They open the sample clients of this browser only. */
export const EXAMPLES = [
  { code: 'NEW', title: 'Write your own request', text: 'Type what you need and send it to the freelancer.', client: '' },
  { code: 'BAKERY', title: 'Bakery website', text: 'Answer five questions about an unclear request.', client: 'Sunrise Bakery' },
  { code: 'GYM', title: 'Gym video', text: 'Say yes or no to extra work before it is added.', client: 'Pulse Gym' },
  { code: 'MATHS', title: 'Maths club', text: 'Wait for questions, and see what is still open.', client: 'Bright Maths Club' },
  { code: 'SAREE', title: 'Saree shop', text: 'Clear up two phrases that say different things.', client: 'Lotus Sarees' },
  { code: 'WEDDING', title: 'Wedding film', text: 'Choose between two dates, and agree on the length.', client: 'Nila & Arjun' },
  { code: 'CLINIC', title: 'Dental clinic', text: 'See a project where every point is settled.', client: 'Smile Dental Clinic' },
]

/** The sign-in code behind one of the short codes. */
export async function openExample({ client }: (typeof EXAMPLES)[number]): Promise<string> {
  const { code, clients } = await openDemo()
  const name = client || NEW_CLIENT.name
  const known = clients.find((each) => each.name === name && (client || !each.project_type))
  if (known) return known.code
  if (client) throw new Error('This example is no longer there. Please try another one.')
  return (await addClient(code, NEW_CLIENT)).code
}

// React can run an effect twice while developing. Both must get the same demo.
let opening: Promise<OwnDemo> | null = null

/** Open the client area of this browser, or start one. */
export function openDemo(): Promise<OwnDemo> {
  opening ??= openOrCreate().finally(() => (opening = null))
  return opening
}
