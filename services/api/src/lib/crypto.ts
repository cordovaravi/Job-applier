import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";
import { config } from "../config.js";

// AES-256-GCM encryption for third-party site credentials at rest.
// Format: base64(iv).base64(authTag).base64(ciphertext)
//
// The key comes from CREDENTIAL_ENCRYPTION_KEY (base64, 32 bytes). In dev, if
// unset, we derive a deterministic key so round-trips work — but we refuse to
// start with a missing key in production (see assertEncryptionReady).

const IV_LENGTH = 12; // GCM standard nonce length

function getKey(): Buffer {
  const raw = config.credentialEncryptionKey;
  if (raw) {
    const key = Buffer.from(raw, "base64");
    if (key.length !== 32) {
      throw new Error("CREDENTIAL_ENCRYPTION_KEY must be 32 bytes (base64-encoded).");
    }
    return key;
  }
  if (config.nodeEnv === "production") {
    throw new Error("CREDENTIAL_ENCRYPTION_KEY is required in production.");
  }
  // Dev fallback: stable key derived from a constant so encrypt/decrypt agree.
  return createHash("sha256").update("dev-insecure-key").digest();
}

export function assertEncryptionReady(): void {
  // Surfaces config errors at boot rather than at first use.
  getKey();
}

export function encryptSecret(plaintext: string): string {
  const key = getKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [
    iv.toString("base64"),
    authTag.toString("base64"),
    ciphertext.toString("base64"),
  ].join(".");
}

export function decryptSecret(blob: string): string {
  const key = getKey();
  const [ivB64, tagB64, dataB64] = blob.split(".");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Malformed credential ciphertext.");
  }
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
