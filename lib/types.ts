export type Status =
  | "understanding" | "needs_clarification" | "awaiting_approval" | "executing" | "verifying"
  | "completed" | "failed" | "cancelled";

export type Item = { name: string; quantity: string | null; unit_price: string | null; hsn?: string };
export type Finding = { key: string; level: "must" | "check" | "ok"; title: string; text: string; link: string; accepted?: boolean };
export type Value = string | string[] | Item[] | null;
export type Option = { value: string; label: string };
export type Kind = "text" | "longtext" | "number" | "money" | "date" | "datetime" | "choice" | "list" | "items";

export type Question = {
  key: string; kind: Kind; label: string; question: string; hint: string; required: boolean;
  options: Option[]; value: Value; assumed: boolean; min: number | null; max: number | null;
};
export type Fact = {
  key: string; label: string; kind: Kind; required: boolean; options: Option[]; value: Value;
  source: "stated" | "interpreted" | "answered" | "assumed" | "document" | "missing"; evidence: string;
};
export type Check = { name: string; passed: boolean; detail: string };
export type Step = {
  key: string; description: string; tool_name: string; expected_output: string; depends_on: string[];
  optional: boolean; status: "pending" | "running" | "done" | "failed" | "skipped"; checks: Check[];
  error: string | null; attempts: number; started_at: string | null; completed_at: string | null;
};
export type FileInfo = {
  id: string; execution_id: string | null; filename: string; file_type: "pdf" | "docx" | "xlsx"; size: number;
  verification_status: string; created_at: string;
};
export type DocModel = {
  title: string; subtitle: string; meta: [string, string][]; totals: [string, string][]; footer: string;
  sections: {
    heading: string; paragraphs: string[]; bullets: string[];
    table?: { columns: string[]; rows: string[][]; numeric?: number[] };
  }[];
};
export type Brief = {
  id: string; conversation_id: string | null; workflow: string; title: string; status: Status;
  error_message: string | null; created_at: string; completed_at: string | null; steps_done: number;
  steps_total: number; current_step: string | null;
};
export type Execution = Brief & {
  instruction: string; language: string; questions: Question[]; facts: Fact[]; steps: Step[]; files: FileInfo[];
  understanding: {
    summary?: string; rejected?: { key: string; value: string; reason: string }[];
    route?: { choice?: string; confidence?: number; agrees?: boolean; unavailable?: string };
  };
  result: { document?: DocModel | null; tasks?: number; reminders?: number; total?: string | null };
  verification: {
    checks?: (Check & { step: string })[]; passed?: number; total?: number; assumptions?: string[]; skipped?: string[];
    judgement?: { fulfils?: number; invented?: number; unavailable?: string };
  };
  plan_version: string | null;
  compliance: Finding[];
  preview: {
    lines: (Item & { amount: string })[]; subtotal: string; gst: string; gst_rate: string; delivery: string; total: string;
    taxes: { name: string; rate: string; amount: string }[]; tax_delivery: boolean;
  } | null;
};
export type Event = {
  id: number; event_type: string; status: string; tool_name: string | null; summary: string; created_at: string;
  execution_id?: string | null; meta?: Record<string, unknown>;
};
export type SarvamCall = {
  id: string; product: string; model: string; purpose: string; status: string; latency_ms: number;
  request_id: string | null; created_at: string; http_status?: number | null;
};
export type ExecutionDetail = Execution & { events: Event[]; sarvam_calls: SarvamCall[] };
export type Message = {
  id: string; role: "user" | "assistant"; content: string; original_language: string;
  meta: { kind?: string; execution_id?: string }; created_at: string;
};
export type ConversationInfo = { id: string; title: string; language: string; saved: boolean; updated_at: string };
export type Conversation = ConversationInfo & { messages: Message[]; executions: Execution[] };
export type Task = {
  id: string; title: string; description: string; category: string; priority: "low" | "medium" | "high";
  status: "todo" | "in_progress" | "done"; due_at: string | null; parent_id: string | null;
  depends_on_id: string | null; execution_id: string | null; conversation_id: string | null;
};
export type StudioJob<Request, Result> = {
  id: string; title: string; status: "running" | "ready" | "failed"; request: Request; result: Partial<Result>; error: string | null; created_at: string;
};
export type VoiceNote = StudioJob<{ language: string; targets: string[]; seconds: number }, { progress: number; notes: { language: string; text: string }[] }>;
export type Research = StudioJob<{ question: string; language: string }, {
  points: { claim: string; said?: string; quote: string; url: string; title: string }[]; dropped: number; pages: number;
}>;
export type Me = {
  id: string; email: string | null; is_guest: boolean; name: string; profession: string; organisation: string;
  work_description: string; preferred_language: string; response_language: string; timezone: string;
  gstin: string; address: string; consent: { active: boolean; version: string | null; current: string; at: string | null };
  onboarded: boolean; sarvam_connected: boolean; voice_agent: boolean;
  preferences: {
    work_start: string; work_end: string; interaction_mode: string; output_style: string; speaking_style: string; voice_pace: number; common_tasks: string[];
    notifications: Record<string, boolean>; retention_days: number | null;
  };
};
export type Template = { key: string; name: string; category: string; purpose: string; required: string[]; optional: string[] };
