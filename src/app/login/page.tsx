import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { resendConfirmation, signIn, signUp } from "./actions";

const statuses: Record<string, string> = {
  invalid: "Enter a valid email and a password of at least eight characters.",
  signin_failed: "Sign in failed. Check your email and password.",
  signup_failed: "Sign up failed. Check your details or try signing in.",
  check_email: "Check your email for the confirmation link, then sign in.",
  confirm_email: "Confirm your email using the link we sent before signing in. Check your spam folder too.",
  email_recently_sent: "A confirmation email was recently requested. Check your inbox and spam folder before trying again.",
  invalid_email: "Enter your email address to request a new confirmation link.",
  resend_failed: "We could not send a new confirmation link. Check your email address and try again.",
  confirmation_failed: "That confirmation link expired or is invalid. Try creating your account again.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <main className="auth-shell"><Link href="/">← Demo</Link><h1>AI Debate Tool</h1><p>Sign in to keep conversations in your private workspace.</p>{!isSupabaseConfigured() ? <p role="status">Hosted accounts are being set up. The local demo is still available.</p> : <><form><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required /><label htmlFor="password">Password</label><input id="password" name="password" type="password" minLength={8} autoComplete="current-password" required />{status && statuses[status] && <p role="status">{statuses[status]}</p>}<div className="auth-actions"><button formAction={signIn}>Sign in</button><button formAction={signUp}>Create account</button></div></form><form action={resendConfirmation}><label htmlFor="resend-email">Need a new confirmation link?</label><input id="resend-email" name="email" type="email" autoComplete="email" required /><button type="submit">Resend confirmation email</button></form></>}</main>;
}
