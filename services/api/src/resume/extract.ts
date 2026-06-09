import mammoth from "mammoth";
import { createRequire } from "node:module";

// pdf-parse ships as CommonJS; load it via require to avoid ESM interop issues.
const require = createRequire(import.meta.url);

export interface ExtractResult {
  text: string;
  needsOcr: boolean; // true when a PDF has no extractable text layer
}

/**
 * Extract plain text from an uploaded resume (PDF or DOCX). Scanned-image PDFs
 * produce little/no text — we flag needsOcr instead of crashing onboarding.
 */
export async function extractResumeText(
  buffer: Buffer,
  mimetype: string,
  filename: string
): Promise<ExtractResult> {
  const name = filename.toLowerCase();

  if (mimetype.includes("pdf") || name.endsWith(".pdf")) {
    const pdfParse = require("pdf-parse") as (b: Buffer) => Promise<{ text: string }>;
    const { text } = await pdfParse(buffer);
    const clean = text.trim();
    return { text: clean, needsOcr: clean.length < 30 };
  }

  if (
    mimetype.includes("word") ||
    mimetype.includes("officedocument") ||
    name.endsWith(".docx")
  ) {
    const { value } = await mammoth.extractRawText({ buffer });
    return { text: value.trim(), needsOcr: false };
  }

  // Plain text / unknown — best effort.
  return { text: buffer.toString("utf8").trim(), needsOcr: false };
}
