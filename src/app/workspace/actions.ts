"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function changePassword(formData: FormData) {
  const currentPassword = formData.get("current_password");
  const newPassword = formData.get("new_password");
  const confirmation = formData.get("confirm_password");
  if (
    typeof currentPassword !== "string" || !currentPassword ||
    typeof newPassword !== "string" || newPassword.length < 12 ||
    confirmation !== newPassword || currentPassword === newPassword
  ) redirect("/workspace?status=password_invalid");

  const client = await createClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user) redirect("/login");
  const { error } = await client.auth.updateUser({ current_password: currentPassword, password: newPassword });
  if (error) redirect("/workspace?status=password_error");
  redirect("/workspace?status=password_updated");
}
