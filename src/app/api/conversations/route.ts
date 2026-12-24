import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

async function authenticatedClient() {
  if (!isSupabaseConfigured()) return null;
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) return null;
  return { client, user };
}

export async function GET() {
  const auth = await authenticatedClient();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data, error } = await auth.client.from("conversations").select("id,title,created_at,updated_at").order("created_at", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: "Unable to load conversations" }, { status: 500 });
  return NextResponse.json({ conversations: data });
}

export async function POST(request: Request) {
  const auth = await authenticatedClient();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const title = typeof body === "object" && body !== null && "title" in body ? (body as { title: unknown }).title : null;
  if (typeof title !== "string" || title.trim().length < 1 || title.trim().length > 200) return NextResponse.json({ error: "Title must be 1–200 characters" }, { status: 400 });
  const { data, error } = await auth.client.from("conversations").insert({ owner_id: auth.user.id, title: title.trim() }).select("id,title,created_at").single();
  if (error) return NextResponse.json({ error: "Unable to create conversation" }, { status: 500 });
  return NextResponse.json({ conversation: data }, { status: 201 });
}
