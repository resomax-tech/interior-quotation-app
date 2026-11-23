import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { NextResponse } from "next/server";
import {
  claudeCodeAllowed,
  readPlanWithClaudeCode,
} from "@/lib/claudeCodeRead";
import { dbConfigured } from "@/lib/db";
import { logAiRead, takeAiRead } from "@/lib/limits";
import { PLAN_PROMPT, PlanReadZ, northOf, toRooms } from "@/lib/planRead";
import { requireUser } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 180;

const MAX_BYTES = 7 * 1024 * 1024;
const MODEL = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";

const fail = (status: number, code: string, message: string) =>
  NextResponse.json({ error: code, message }, { status });

export async function POST(req: Request) {
  const who = await requireUser();
  if ("error" in who) return who.error;
  let image: unknown;
  try {
    image = ((await req.json()) as { image?: unknown }).image;
  } catch {
    return fail(400, "bad_request", "Send JSON with an image.");
  }
  const m =
    typeof image === "string"
      ? /^data:(image\/(?:png|jpeg|webp|gif));base64,([\s\S]+)$/.exec(image)
      : null;
  if (!m)
    return fail(
      400,
      "bad_image",
      "The plan must be a PNG, JPEG, WebP or GIF image.",
    );
  if (m[2].length * 0.75 > MAX_BYTES)
    return fail(
      413,
      "too_large",
      "That image is too large. Use one under about 7 MB.",
    );

  // count this read against the person's daily limit (only when there is a database to count in)
  let release = async () => {};
  if (dbConfigured()) {
    const t = await takeAiRead(who.user);
    if (!t.ok)
      return fail(
        429,
        t.reason === "daily" ? "daily_limit" : "monthly_limit",
        t.reason === "daily"
          ? `You have used all ${t.limit} plan reads for today. Enter the rooms by hand, or ask an admin to raise your limit.`
          : "The plan-reading budget for this month has been used up. Enter the rooms by hand, or ask an admin.",
      );
    release = t.release;
  }

  // Local development only: read the plan through the installed Claude Code instead of an API key (PLAN_READ_VIA=claude-code)
  if (claudeCodeAllowed()) {
    const r = await readPlanWithClaudeCode(m[1], m[2], MODEL);
    if (!r.ok) {
      await release().catch(() => {});
      return fail(
        r.code === "timeout" ? 504 : r.code === "unreadable" ? 502 : 503,
        r.code,
        r.message,
      );
    }
    if (dbConfigured())
      await logAiRead({
        userId: who.user.id,
        name: who.user.name,
        model: `${MODEL} (Claude Code)`,
        inputTokens: r.inputTokens,
        outputTokens: r.outputTokens,
        ok: true,
      }).catch(() => {});
    const { rooms, dropped } = toRooms(r.read);
    return NextResponse.json({
      rooms,
      dropped,
      warnings: r.read.warnings,
      north: northOf(r.read),
    });
  }

  const client = new Anthropic();
  try {
    const response = await client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: m[1] as
                  "image/png" | "image/jpeg" | "image/webp" | "image/gif",
                data: m[2],
              },
            },
            { type: "text", text: PLAN_PROMPT },
          ],
        },
      ],
      // Haiku may not accept the effort setting, so only send it for the larger models.
      output_config: {
        ...(MODEL.includes("haiku") ? {} : { effort: "high" as const }),
        format: zodOutputFormat(PlanReadZ),
      },
    });

    if (dbConfigured())
      await logAiRead({
        userId: who.user.id,
        name: who.user.name,
        model: MODEL,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        ok: response.stop_reason !== "refusal" && !!response.parsed_output,
      }).catch(() => {});
    if (response.stop_reason === "refusal")
      return fail(
        422,
        "refused",
        "The model declined to read this image. Enter the rooms by hand.",
      );
    if (response.stop_reason === "max_tokens" || !response.parsed_output)
      return fail(
        502,
        "unreadable",
        "The answer could not be read. Try again, or enter the rooms by hand.",
      );

    const { rooms, dropped } = toRooms(response.parsed_output);
    return NextResponse.json({
      rooms,
      dropped,
      warnings: response.parsed_output.warnings,
      north: northOf(response.parsed_output),
    });
  } catch (e) {
    await release().catch(() => {}); // the call did not complete, so the read is not counted
    if (
      e instanceof Anthropic.AuthenticationError ||
      (e instanceof Error &&
        /authentication method|api key|auth/i.test(e.message) &&
        !(e instanceof Anthropic.APIError))
    ) {
      return fail(
        503,
        "not_configured",
        "Plan reading is not set up yet. Add ANTHROPIC_API_KEY to .env.local and restart the app.",
      );
    }
    if (e instanceof Anthropic.RateLimitError)
      return fail(
        429,
        "rate_limited",
        "Too many requests right now. Wait a minute and try again.",
      );
    if (e instanceof Anthropic.APIError)
      return fail(
        502,
        "api_error",
        `The reading service returned an error (${e.status}). Try again.`,
      );
    return fail(500, "failed", "Something went wrong while reading the plan.");
  }
}
