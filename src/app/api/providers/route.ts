import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { encryptKey, encryptionReady, isProvider, sameOrigin, type Provider } from "@/lib/provider-keys";

export const dynamic = "force-dynamic";

async function account() {
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  return error || !user ? null : { client, user };
}

export async function GET() {
  const auth = await account();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data, error } = await auth.client.from("provider_connections").select("provider,key_hint,updated_at");
  if (error) return NextResponse.json({ error: "Unable to load connections" }, { status: 500 });
  return NextResponse.json({ connections: data, ready: encryptionReady() });
}

async function validateKey(provider: Provider, key: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(provider === "openai" ? "https://api.openai.com/v1/models" : "https://api.anthropic.com/v1/models?limit=1", {
      method: "GET",
      headers: provider === "openai" ? { authorization: `Bearer ${key}` } : { "x-api-key": key, "anthropic-version": "2023-06-01" },
      cache: "no-store",
      signal: controller.signal,
    });
    return response.status;
  } finally { clearTimeout(timeout); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const auth = await account();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!encryptionReady()) return NextResponse.json({ error: "Connection storage is not configured yet" }, { status: 503 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const input = body as { provider?: unknown; key?: unknown } | null;
  if (!input || !isProvider(input.provider) || typeof input.key !== "string") return NextResponse.json({ error: "Choose a provider and enter its API key" }, { status: 400 });
  const key = input.key.trim();
  if (key.length < 20 || key.length > 500 || /\s/.test(key)) return NextResponse.json({ error: "Enter a valid API key" }, { status: 400 });
  let status: number;
  try { status = await validateKey(input.provider, key); }
  catch { return NextResponse.json({ error: "Could not reach the provider to check this key" }, { status: 502 }); }
  if (status === 401 || status === 403) return NextResponse.json({ error: "The provider rejected this key" }, { status: 400 });
  if (status !== 200) return NextResponse.json({ error: `The provider could not verify this key (HTTP ${status})` }, { status: 502 });
  const { error } = await auth.client.from("provider_connections").upsert({
    owner_id: auth.user.id,
    provider: input.provider,
    encrypted_key: encryptKey(key, auth.user.id, input.provider),
    key_hint: key.slice(-4),
    updated_at: new Date().toISOString(),
  }, { onConflict: "owner_id,provider" });
  if (error) return NextResponse.json({ error: "Could not save the connection" }, { status: 500 });
  return NextResponse.json({ connected: true });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const auth = await account();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const provider = (body as { provider?: unknown } | null)?.provider;
  if (!isProvider(provider)) return NextResponse.json({ error: "Invalid provider" }, { status: 400 });
  const { error } = await auth.client.from("provider_connections").delete().eq("owner_id", auth.user.id).eq("provider", provider);
  if (error) return NextResponse.json({ error: "Could not disconnect provider" }, { status: 500 });
  return NextResponse.json({ disconnected: true });
}
