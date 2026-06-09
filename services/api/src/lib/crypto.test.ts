import { describe, expect, it } from "vitest";
import { encryptSecret, decryptSecret } from "./crypto.js";

describe("credential crypto (AES-256-GCM)", () => {
  it("round-trips a secret", () => {
    const secret = "hunter2-the-password!";
    const blob = encryptSecret(secret);
    expect(blob).not.toContain(secret);
    expect(blob.split(".")).toHaveLength(3);
    expect(decryptSecret(blob)).toBe(secret);
  });

  it("produces a unique ciphertext per call (random IV)", () => {
    const a = encryptSecret("same-input");
    const b = encryptSecret("same-input");
    expect(a).not.toBe(b);
    expect(decryptSecret(a)).toBe("same-input");
    expect(decryptSecret(b)).toBe("same-input");
  });

  it("rejects a tampered ciphertext", () => {
    const blob = encryptSecret("secret");
    const [iv, tag, data] = blob.split(".");
    const tampered = [iv, tag, Buffer.from("evil").toString("base64")].join(".");
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("rejects malformed input", () => {
    expect(() => decryptSecret("not-a-valid-blob")).toThrow();
  });
});
