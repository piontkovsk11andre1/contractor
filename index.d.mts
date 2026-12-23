import type { InvocationContext, RuntimeOptions } from "@p10i/rundown";
import { invokeAcp } from "@p10i/rundown/acp";
export interface Host extends Pick<
  RuntimeOptions,
  "observe" | "captureContent" | "observability"
> {
  cwd?: string;
  signal?: AbortSignal;
  context?: InvocationContext;
  connection?: Parameters<typeof invokeAcp>[1];
  acp?: (
    ...args: [
      ...Parameters<typeof invokeAcp>,
      { definition: string; revision: string },
    ]
  ) => ReturnType<typeof invokeAcp>;
}
export interface Definition {
  definition: string;
}
export interface Processor extends Definition {
  sources: string[];
}
export interface Invocation {
  parameters?: Record<string, unknown>;
  settings?: {
    model?: string;
    sessionId?: string;
    timeoutMs?: number;
    cwd?: string;
  };
}
export interface Match {
  path: string;
  line: number;
  column: number;
  start: number;
  end: number;
  captures: Record<string, unknown>;
}
export function validate(
  input: Definition,
  host?: Host,
): Promise<{
  valid: boolean;
  diagnostics: { file: string; line: number; message: string }[];
}>;
export function match(
  input: Processor,
  host?: Host,
): Promise<{ matches: Match[] }>;
export function run(
  input: Processor & Invocation,
  host?: Host,
): Promise<{ status: "completed" }>;
export function execute(
  input: Definition & Invocation,
  host?: Host,
): Promise<{ status: "completed" | "no-result" }>;
