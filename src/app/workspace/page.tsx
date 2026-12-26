import Link from "next/link";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";
import { changePassword } from "./actions";
import { HostedChat } from "./hosted-chat";
import { encryptionReady } from "@/lib/provider-keys";

export const dynamic = "force-dynamic";

const statuses: Record<string, string> = {
  password_invalid: "Enter your current password and a different new password of at least 12 characters. Both new password fields must match.",
  password_error: "The password could not be changed. Check your current password and try again.",
  password_updated: "Your password was changed. Use the new password next time you sign in.",
};

export default async function Workspace({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!isSupabaseConfigured()) redirect("/login");
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) redirect("/login");
  const [{ data: conversations, error: queryError }, { data: connections }] = await Promise.all([
    client.from("conversations").select("id,title,created_at").order("created_at", { ascending: false }),
    client.from("provider_connections").select("provider,key_hint"),
  ]);
  const { status } = await searchParams;
  return <main className="workspace-shell"><div className="workspace-header"><div><Link href="/">← Demo</Link><h1>Your workspace</h1><p>Signed in as {user.email}</p></div><form action={signOut}><button>Sign out</button></form></div>{queryError ? <p role="alert">Could not load conversations. Check the database migration.</p> : <HostedChat initialConversations={conversations ?? []} initialConnections={(connections ?? []).filter(item => item.provider === "openai" || item.provider === "anthropic") as Array<{ provider: "openai" | "anthropic"; key_hint: string }>} ready={encryptionReady()} />}<details className="account-settings"><summary>Account settings</summary><h2>Change password</h2><form action={changePassword}><label htmlFor="current-password">Current password</label><input id="current-password" name="current_password" type="password" autoComplete="current-password" required /><label htmlFor="new-password">New password</label><input id="new-password" name="new_password" type="password" autoComplete="new-password" minLength={12} required /><label htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" name="confirm_password" type="password" autoComplete="new-password" minLength={12} required />{status && statuses[status] && <p role="status">{statuses[status]}</p>}<button type="submit">Change password</button></form></details></main>;
}
