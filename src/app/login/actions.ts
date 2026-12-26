"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function credentials(formData: FormData) {
  const email = formData.get("email");
  const password = formData.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email.includes("@") || password.length < 8) {
    return null;
  }
  return { email: email.trim(), password };
}

export async function signIn(formData: FormData) {
  const data = credentials(formData);
  if (!data) redirect("/login?status=invalid");
  const client = await createClient();
  const { error } = await client.auth.signInWithPassword(data);
  if (error?.code === "email_not_confirmed") redirect("/login?status=confirm_email");
  if (error) redirect("/login?status=signin_failed");
  redirect("/workspace");
}

export async function signUp(formData: FormData) {
  const data = credentials(formData);
  if (!data) redirect("/login?status=invalid");
  const client = await createClient();
  const { error } = await client.auth.signUp(data);
  if (error?.code === "over_email_send_rate_limit") redirect("/login?status=email_recently_sent");
  if (error) redirect("/login?status=signup_failed");
  redirect("/login?status=check_email");
}

export async function resendConfirmation(formData: FormData) {
  const email = formData.get("email");
  if (typeof email !== "string" || !email.trim().includes("@")) redirect("/login?status=invalid_email");
  const client = await createClient();
  const { error } = await client.auth.resend({ type: "signup", email: email.trim() });
  if (error?.code === "over_email_send_rate_limit") redirect("/login?status=email_recently_sent");
  if (error) redirect("/login?status=resend_failed");
  redirect("/login?status=check_email");
}

export async function signOut() {
  const client = await createClient();
  await client.auth.signOut();
  redirect("/login");
}
