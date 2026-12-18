import { defineRpc, defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

/** Agent metadata key for the rundown. Only the server writes it, so writes never race. */
export const RUNDOWN_KEY = "rundown";
/** ISO time while an update runs, `null` otherwise. Server-written. */
export const BUSY_KEY = "rundown.busy";

export const TITLE_CHARS = 60;
export const FIELD_CHARS = 280;

export const rundownSchema = z.object({
  title: z.string().nullable().default(null),
  /** The user wrote the title. Only an explicit regenerate replaces it. */
  titleLocked: z.boolean().default(false),
  ask: z.string().nullable().default(null),
  progress: z.string().nullable().default(null),
  current: z.string().nullable().default(null),
  /** Turns summarized so far. Paces automatic title changes. */
  turns: z.number().default(0),
  /** Last title written to the agent (the tab label). A different agent title means a manual rename. */
  appliedTitle: z.string().nullable().default(null),
  model: z.string().nullable().default(null),
  updatedAt: z.string().nullable().default(null),
  error: z.string().nullable().default(null),
});
export type Rundown = z.infer<typeof rundownSchema>;

export function readRundown(raw: unknown): Rundown | null {
  if (raw == null) return null;
  const parsed = rundownSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export const fields = ["title", "ask", "progress", "current"] as const;
export type RundownField = (typeof fields)[number];

export const regenerateRpc = defineRpc({
  name: "rundown.regenerate",
  input: z.object({
    agentId: z.string(),
    /** Write a new title even if the user set one. */
    retitle: z.boolean().optional(),
    /** One-off guidance for this update, from `/rundown <note>`. */
    note: z.string().max(1000).optional(),
  }),
  output: z.object({ ok: z.literal(true) }),
});

export const editRpc = defineRpc({
  name: "rundown.edit",
  input: z.object({
    agentId: z.string(),
    field: z.enum(fields),
    text: z.string().trim().min(1).max(1000),
  }),
  output: z.object({ ok: z.literal(true) }),
});

export const rundownSettings = defineSettings({
  id: "rundown",
  scope: "host",
  version: 1,
  schema: z.object({
    /** `provider/model` for the summarizer. Empty means the session's own model. */
    model: z.string().default(""),
    /** Also update subagents after each turn. Off by default to limit model usage. */
    subagents: z.boolean().default(false),
  }),
});
