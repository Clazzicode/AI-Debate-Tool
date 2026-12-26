import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export type Provider = "openai" | "anthropic";

export function isProvider(value: unknown): value is Provider {
  return value === "openai" || value === "anthropic";
}

function encryptionKey() {
  const encoded = process.env.CREDENTIAL_ENCRYPTION_KEY;
  if (!encoded) throw new Error("Credential encryption is not configured");
  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) throw new Error("Credential encryption key must be 32 bytes");
  return key;
}

export function encryptionReady() {
  try { encryptionKey(); return true; } catch { return false; }
}

export function encryptKey(value: string, ownerId: string, provider: Provider) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from(`${ownerId}:${provider}`));
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(":");
}

export function decryptKey(value: string, ownerId: string, provider: Provider) {
  const [version, ivText, tagText, ciphertextText, extra] = value.split(":");
  if (version !== "v1" || !ivText || !tagText || !ciphertextText || extra) throw new Error("Invalid stored credential");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivText, "base64url"));
  decipher.setAAD(Buffer.from(`${ownerId}:${provider}`));
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextText, "base64url")), decipher.final()]).toString("utf8");
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}
