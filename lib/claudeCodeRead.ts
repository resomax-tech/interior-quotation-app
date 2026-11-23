import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { PLAN_PROMPT, PlanReadZ, type PlanRead } from "./planRead";

/** Only for a developer's own machine: reads the plan through the installed Claude Code (logged in with their own account), not the API. */
export const claudeCodeAllowed = () =>
  process.env.PLAN_READ_VIA === "claude-code" &&
  process.env.NODE_ENV !== "production" &&
  !process.env.VERCEL;

const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** The answer format the model must follow, as JSON Schema, so it can be written into the prompt. */
const schemaText = () => JSON.stringify(z.toJSONSchema(PlanReadZ));

/** Pulls the JSON object out of the model's reply, which may have text or a code fence around it. */
export function extractJson(text: string): unknown {
  const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const body = fence ? fence[1] : text;
  const a = body.indexOf("{");
  const b = body.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try {
    return JSON.parse(body.slice(a, b + 1));
  } catch {
    return null;
  }
}

export type ClaudeCodeResult =
  | { ok: true; read: PlanRead; inputTokens: number; outputTokens: number }
  | {
      ok: false;
      code: "not_installed" | "failed" | "unreadable" | "timeout";
      message: string;
    };

export async function readPlanWithClaudeCode(
  mime: string,
  base64: string,
  model: string,
  timeoutMs = 170_000,
): Promise<ClaudeCodeResult> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "itivas-plan-"));
  const file = path.join(dir, `plan.${EXT[mime] ?? "png"}`);
  try {
    await fs.writeFile(file, Buffer.from(base64, "base64"));
    const prompt = `${PLAN_PROMPT}

The floor plan image is the file ${file}. Open it with the Read tool and look at it carefully.

Answer with one JSON object only, no other text, that follows this JSON Schema exactly:
${schemaText()}`;

    const out = await new Promise<{
      code: number | null;
      stdout: string;
      stderr: string;
      missing?: boolean;
      timedOut?: boolean;
    }>((resolve) => {
      // the prompt goes in on standard input, so nothing in it needs quoting on the command line
      const child = spawn(
        "claude",
        [
          "-p",
          "--model",
          model,
          "--output-format",
          "json",
          "--allowedTools",
          "Read",
          "--add-dir",
          `"${dir}"`,
        ],
        { cwd: dir, shell: process.platform === "win32", windowsHide: true },
      );
      let stdout = "";
      let stderr = "";
      let timedOut = false;
      const t = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, timeoutMs);
      child.stdout.on("data", (d) => (stdout += d));
      child.stderr.on("data", (d) => (stderr += d));
      child.on("error", (e) => {
        clearTimeout(t);
        resolve({
          code: null,
          stdout,
          stderr,
          missing: (e as NodeJS.ErrnoException).code === "ENOENT",
        });
      });
      child.on("close", (code) => {
        clearTimeout(t);
        resolve({
          code,
          stdout,
          stderr,
          timedOut,
          missing: code === 127 || /not recognized/i.test(stderr),
        });
      });
      child.stdin.end(prompt);
    });

    if (out.timedOut)
      return {
        ok: false,
        code: "timeout",
        message: "Claude Code took too long to read the plan. Try again.",
      };
    if (out.missing)
      return {
        ok: false,
        code: "not_installed",
        message:
          "Claude Code is not installed or not on the PATH of this app. Install it and sign in, then restart the app.",
      };
    if (out.code !== 0)
      return {
        ok: false,
        code: "failed",
        message: `Claude Code could not read the plan${out.stderr ? `: ${out.stderr.trim().slice(0, 200)}` : "."}`,
      };

    let wrapper: {
      result?: string;
      is_error?: boolean;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    try {
      wrapper = JSON.parse(out.stdout);
    } catch {
      return {
        ok: false,
        code: "unreadable",
        message:
          "Claude Code gave an answer that could not be read. Try again.",
      };
    }
    if (wrapper.is_error)
      return {
        ok: false,
        code: "failed",
        message: `Claude Code reported a problem: ${String(wrapper.result ?? "").slice(0, 200)}`,
      };
    const parsed = PlanReadZ.safeParse(
      extractJson(String(wrapper.result ?? "")),
    );
    if (!parsed.success)
      return {
        ok: false,
        code: "unreadable",
        message:
          "The answer could not be read. Try again, or enter the rooms by hand.",
      };
    return {
      ok: true,
      read: parsed.data,
      inputTokens: wrapper.usage?.input_tokens ?? 0,
      outputTokens: wrapper.usage?.output_tokens ?? 0,
    };
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
