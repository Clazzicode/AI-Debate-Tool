import Link from "next/link";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";

export const dynamic = "force-dynamic";

export default async function Workspace() {
  if (!isSupabaseConfigured()) redirect("/login");
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) redirect("/login");
  const { data: conversations, error: queryError } = await client.from("conversations").select("id,title,created_at").order("created_at", { ascending: false });
  return <main className="auth-shell"><Link href="/">← Demo</Link><h1>Your workspace</h1><p>Signed in as {user.email}</p><form action={signOut}><button>Sign out</button></form><h2>Conversations</h2>{queryError ? <p role="alert">Could not load conversations. Check the database migration.</p> : conversations?.length ? <ul>{conversations.map(item => <li key={item.id}>{item.title}</li>)}</ul> : <p>No conversations yet. The authenticated backend is ready for the comparison workflow.</p>}</main>;
}
