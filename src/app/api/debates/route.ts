import { after, NextResponse } from "next/server";
import { decryptKey, sameOrigin } from "@/lib/provider-keys";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

type Client = Awaited<ReturnType<typeof createClient>>;
type ModelResult = { answer: string | null; error: string | null; usage: unknown };
const OPENAI_MODEL = "gpt-6.2-sol";
const ANTHROPIC_MODEL = "claude-sonnet-5-5";

async function account() {
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  return error || !user ? null : { client, user };
}

function failure(status: number) {
  if (status === 401 || status === 403) return "Connection rejected. Replace this API key.";
  if (status === 429) return "Rate or billing limit reached on this provider account.";
  return `Provider request failed (HTTP ${status}).`;
}

async function askOpenAI(key: string, prompt: string): Promise<ModelResult> {
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: OPENAI_MODEL, input: prompt, max_output_tokens: 1600, reasoning: { effort: "low" }, store: false }),
      cache: "no-store",
      signal: AbortSignal.timeout(90000),
    });
    if (!response.ok) return { answer: null, error: failure(response.status), usage: null };
    const data = await response.json() as { output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>; usage?: unknown };
    const answer = data.output?.flatMap(item => item.content ?? []).filter(item => item.type === "output_text").map(item => item.text ?? "").join("\n").trim();
    return { answer: answer || null, error: answer ? null : "The model returned no text. Try again.", usage: data.usage ?? null };
  } catch { return { answer: null, error: "The request timed out or the provider could not be reached.", usage: null }; }
}

async function askAnthropic(key: string, prompt: string): Promise<ModelResult> {
  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: ANTHROPIC_MODEL, max_tokens: 1200, messages: [{ role: "user", content: prompt }] }),
      cache: "no-store",
      signal: AbortSignal.timeout(90000),
    });
    if (!response.ok) return { answer: null, error: failure(response.status), usage: null };
    const data = await response.json() as { content?: Array<{ type?: string; text?: string }>; usage?: unknown };
    const answer = data.content?.filter(item => item.type === "text").map(item => item.text ?? "").join("\n").trim();
    return { answer: answer || null, error: answer ? null : "The model returned no text. Try again.", usage: data.usage ?? null };
  } catch { return { answer: null, error: "The request timed out or the provider could not be reached.", usage: null }; }
}

async function processRun(client: Client, ownerId: string, runId: string, prompt: string, openaiKey: string, anthropicKey: string) {
  await client.from("debate_runs").update({ status: "running", updated_at: new Date().toISOString() }).eq("id", runId).eq("owner_id", ownerId);
  const [openai, anthropic] = await Promise.all([askOpenAI(openaiKey, prompt), askAnthropic(anthropicKey, prompt)]);
  await client.from("debate_runs").update({
    status: openai.answer || anthropic.answer ? "completed" : "failed",
    openai_answer: openai.answer,
    anthropic_answer: anthropic.answer,
    openai_error: openai.error,
    anthropic_error: anthropic.error,
    openai_model: OPENAI_MODEL,
    anthropic_model: ANTHROPIC_MODEL,
    usage: { openai: openai.usage, anthropic: anthropic.usage },
    updated_at: new Date().toISOString(),
  }).eq("id", runId).eq("owner_id", ownerId);
}

export async function GET(request: Request) {
  const auth = await account();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const conversationId = new URL(request.url).searchParams.get("conversation_id");
  if (!conversationId || !/^[0-9a-f-]{36}$/i.test(conversationId)) return NextResponse.json({ error: "Choose a conversation" }, { status: 400 });
  const { data, error } = await auth.client.from("debate_runs")
    .select("id,conversation_id,prompt,status,openai_answer,anthropic_answer,openai_error,anthropic_error,openai_model,anthropic_model,usage,created_at")
    .eq("owner_id", auth.user.id).eq("conversation_id", conversationId).order("created_at", { ascending: true }).limit(50);
  if (error) return NextResponse.json({ error: "Could not load this conversation" }, { status: 500 });
  return NextResponse.json({ runs: data });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const auth = await account();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const input = body as { prompt?: unknown; conversation_id?: unknown } | null;
  const prompt = typeof input?.prompt === "string" ? input.prompt.trim() : "";
  if (!prompt || prompt.length > 10000) return NextResponse.json({ error: "Enter a prompt of up to 10,000 characters" }, { status: 400 });
  if (input?.conversation_id != null && (typeof input.conversation_id !== "string" || !/^[0-9a-f-]{36}$/i.test(input.conversation_id)))
    return NextResponse.json({ error: "Invalid conversation" }, { status: 400 });

  const { data: connections, error: connectionsError } = await auth.client.from("provider_connections").select("provider,encrypted_key").eq("owner_id", auth.user.id);
  if (connectionsError) return NextResponse.json({ error: "Could not load connections" }, { status: 500 });
  const openaiStored = connections?.find(item => item.provider === "openai")?.encrypted_key;
  const anthropicStored = connections?.find(item => item.provider === "anthropic")?.encrypted_key;
  if (!openaiStored || !anthropicStored) return NextResponse.json({ error: "Connect both providers before chatting" }, { status: 400 });
  let openaiKey: string, anthropicKey: string;
  try {
    openaiKey = decryptKey(openaiStored, auth.user.id, "openai");
    anthropicKey = decryptKey(anthropicStored, auth.user.id, "anthropic");
  } catch { return NextResponse.json({ error: "A saved connection could not be opened. Reconnect that provider." }, { status: 503 }); }

  const recentCutoff = new Date(Date.now() - 3 * 60 * 1000).toISOString();
  const { data: active } = await auth.client.from("debate_runs").select("id").eq("owner_id", auth.user.id).in("status", ["pending", "running"]).gte("created_at", recentCutoff).limit(1);
  if (active?.length) return NextResponse.json({ error: "A comparison is already running. Wait for it to finish." }, { status: 409 });

  let conversationId = input?.conversation_id as string | undefined;
  let previous: Array<{ prompt: string; openai_answer: string | null; anthropic_answer: string | null }> = [];
  if (conversationId) {
    const { data: conversation } = await auth.client.from("conversations").select("id").eq("id", conversationId).eq("owner_id", auth.user.id).maybeSingle();
    if (!conversation) return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    const { data } = await auth.client.from("debate_runs").select("prompt,openai_answer,anthropic_answer").eq("conversation_id", conversationId).eq("owner_id", auth.user.id).eq("status", "completed").order("created_at", { ascending: false }).limit(3);
    previous = (data ?? []).reverse();
  } else {
    const { data, error } = await auth.client.from("conversations").insert({ owner_id: auth.user.id, title: prompt.slice(0, 100) }).select("id").single();
    if (error || !data) return NextResponse.json({ error: "Could not start a conversation" }, { status: 500 });
    conversationId = data.id;
  }

  const { data: run, error: runError } = await auth.client.from("debate_runs").insert({ owner_id: auth.user.id, conversation_id: conversationId, prompt }).select("id").single();
  if (runError || !run) return NextResponse.json({ error: "Could not queue this comparison" }, { status: 500 });
  const context = previous.map((item, index) => `Round ${index + 1}\nUser: ${item.prompt.slice(0, 2000)}\nGPT: ${(item.openai_answer ?? "No answer").slice(0, 2500)}\nClaude: ${(item.anthropic_answer ?? "No answer").slice(0, 2500)}`).join("\n\n");
  const fullPrompt = context ? `Previous discussion for context:\n${context}\n\nNew user message:\n${prompt}\n\nRespond to the new user message. You may identify a specific claim from the other assistant that you disagree with.` : prompt;
  after(async () => {
    try { await processRun(auth.client, auth.user.id, run.id, fullPrompt, openaiKey, anthropicKey); }
    catch {
      await auth.client.from("debate_runs").update({ status: "failed", openai_error: "The comparison stopped unexpectedly. Please try again.", anthropic_error: "The comparison stopped unexpectedly. Please try again.", updated_at: new Date().toISOString() }).eq("id", run.id).eq("owner_id", auth.user.id);
    }
  });
  return NextResponse.json({ run_id: run.id, conversation_id: conversationId }, { status: 202 });
}
