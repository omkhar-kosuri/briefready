// These shapes mirror backend/app/models.py. Change both together.
export type ProjectType = 'website' | 'video' | 'general'
export type Status = 'confirmed' | 'unclear' | 'missing'
export type Category =
  | 'deliverable'
  | 'feature'
  | 'constraint'
  | 'date'
  | 'responsibility'
  | 'style'
  | 'other'

export type Evidence = {
  source: 'request' | 'client_reply'
  quote: string
  start: number | null
  end: number | null
  reply_code: string | null
}

export type Point = {
  id: string
  key: string
  category: Category
  title: string
  value: string
  status: Status
  excluded: boolean
  evidence: Evidence | null
  reasons: string[]
  awaiting_confirmation: boolean
  edited_by_user: boolean
  reviewed_by_user: boolean
}

export type Option = {
  letter: string
  text: string
  excludes: boolean
  adds_work: boolean
  consequence: string
  scope: string
}

export type Question = {
  number: number
  point_key: string
  text: string
  why_it_matters: string
  options: Option[]
  point_id: string
  confirms: string
  answer: string
}

export type QuestionSet = {
  number: number
  questions: Question[]
  state: 'open' | 'answered' | 'replaced'
}

/** The user's own wording for one line of the brief. */
export type BriefEdit = { line_id: string; before: string; text: string }

/** How to test one confirmed item. These are the user's words, never the client's. */
export type DoneCheck = { point_id: string; item: string; text: string; accepted: boolean }

/** Something a second AI look found strange. It changes nothing. */
export type MistakeWarning = {
  kind: 'missed' | 'meaning' | 'conflict' | 'guess'
  point_id: string
  item: string
  quote: string
  message: string
}

export type MistakeCheck = {
  version: string
  current: boolean
  warnings: MistakeWarning[]
  ignored: MistakeWarning[]
}

/** A warning from our own rules. The server works it out again after every change. */
export type RuleWarning = {
  id: string
  kind: 'conflict' | 'date' | 'vague' | 'undecided' | 'order' | 'unused'
  point_id: string
  title: string
  what: string
  why: string
  quote: string
  /** The other phrases of a conflict. */
  others: string[]
}

/** The user's note that somebody approved one version of the brief. */
export type Approval = { who: 'freelancer' | 'client'; version: string; when: string; how: string }

/** One line of the "What changed" list. */
export type PastChange = { title: string; before: string; after: string; cause: string }

export type Project = {
  original_request: string
  project_type: ProjectType
  points: Point[]
  question_sets: QuestionSet[]
  brief_edits: BriefEdit[]
  user_notes: string
  not_needed: string[]
  done_checks: DoneCheck[]
  mistake_check: MistakeCheck
  rule_warnings: RuleWarning[]
  /** Ids of the rule warnings that the user has dismissed. */
  dismissed: string[]
  history: PastChange[]
  /** Ids of the points that are ticked in the checklist. */
  finished: string[]
  approvals: Approval[]
}

export type ChecklistItem = { key: string; title: string; category: Category; required: boolean }
export type Checklists = Record<ProjectType, ChecklistItem[]>

export type ReplyPreview = {
  changes: {
    point_id: string
    title: string
    before: Status
    after: Status
    excluded: boolean
    value: string
    note: string
    consequence: string
    scope: string
  }[]
  other_words: string
  project: Project
}

export type Analysis = { project: Project; suggested_type: ProjectType }

export type BriefLine = { id: string; text: string; proof: string; confirmed: boolean; before_edit: string }

export type DoneItem = {
  point_id: string
  item: string
  text: string
  state: 'none' | 'suggested' | 'changed' | 'accepted'
  finished: boolean
}

export type Brief = {
  open_count: number
  ready_to_quote: boolean
  sections: { title: string; lines: BriefLine[] }[]
  old_edits: BriefEdit[]
  done: DoneItem[]
  version: string
  approvals: { who: Approval['who']; when: string; how: string; current: boolean }[]
}

// backend/app/vague_words.py
export type VagueWord = { start: number; end: number; words: string; ask: string }

// backend/app/clear_message.py and assistant.py
export type ClearMessage = { text: string; left_out: { words: string; why: string }[] }
export type ChatMessage = { role: 'user' | 'assistant'; text: string }
export type ChatAnswer = { text: string; go_to: '' | 'Home' | 'Review' | 'Ask' | 'Brief'; refused: boolean }
