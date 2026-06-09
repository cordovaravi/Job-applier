import Anthropic from "@anthropic-ai/sdk";
import type { ResumeProfile } from "@job-applier/shared";
import { config, usingLiveAnthropic } from "../config.js";

let anthropic: Anthropic | null = null;
function client(): Anthropic {
  if (!anthropic) anthropic = new Anthropic({ apiKey: config.anthropic.apiKey });
  return anthropic;
}

const PARSE_SYSTEM = `You extract structured data from resumes. Respond with ONLY a JSON object matching this TypeScript type, no prose:
{
  fullName?: string; email?: string; phone?: string; location?: string;
  headline?: string; summary?: string; skills: string[]; yearsExperience?: number;
  workHistory: { company: string; title: string; startDate?: string; endDate?: string; description?: string }[];
  education: { institution: string; degree?: string; field?: string; endDate?: string }[];
  suggestedTitles: string[]
}
suggestedTitles = 3-6 realistic job titles this candidate is well qualified for.`;

/**
 * Parse resume text into a structured profile. Uses Claude when an API key is
 * configured; otherwise falls back to a deterministic heuristic stub so the
 * onboarding flow works offline.
 */
export async function parseResume(rawText: string): Promise<ResumeProfile> {
  if (!usingLiveAnthropic()) return stubParse(rawText);

  try {
    const msg = await client().messages.create({
      model: config.anthropic.model,
      max_tokens: 2000,
      system: PARSE_SYSTEM,
      messages: [{ role: "user", content: rawText.slice(0, 24000) }],
    });
    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    return normalize(JSON.parse(extractJson(text)));
  } catch (err) {
    // Never break onboarding on an AI hiccup — fall back to the stub.
    console.error("[claude] parseResume failed, using stub:", err);
    return stubParse(rawText);
  }
}

function extractJson(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("No JSON object in model output");
  return text.slice(start, end + 1);
}

function normalize(p: Partial<ResumeProfile>): ResumeProfile {
  return {
    fullName: p.fullName,
    email: p.email,
    phone: p.phone,
    location: p.location,
    headline: p.headline,
    summary: p.summary,
    skills: p.skills ?? [],
    yearsExperience: p.yearsExperience,
    workHistory: p.workHistory ?? [],
    education: p.education ?? [],
    suggestedTitles: p.suggestedTitles?.length ? p.suggestedTitles : ["Software Engineer"],
  };
}

// ── Heuristic offline parser ────────────────────────────────────────────────
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE_RE = /(\+?\d[\d ()-]{7,}\d)/;
const COMMON_SKILLS = [
  "javascript", "typescript", "python", "java", "go", "rust", "react", "node",
  "aws", "gcp", "azure", "kubernetes", "docker", "sql", "postgres", "redis",
  "product management", "marketing", "sales", "design", "figma", "leadership",
];

function stubParse(rawText: string): ResumeProfile {
  const text = rawText.replace(/\r/g, "");
  const lower = text.toLowerCase();
  const skills = COMMON_SKILLS.filter((s) => lower.includes(s));
  const firstLine = text.split("\n").map((l) => l.trim()).find((l) => l.length > 0);
  return normalize({
    fullName: firstLine && !EMAIL_RE.test(firstLine) ? firstLine : undefined,
    email: text.match(EMAIL_RE)?.[0],
    phone: text.match(PHONE_RE)?.[0],
    skills,
    suggestedTitles: deriveTitles(skills),
    workHistory: [],
    education: [],
  });
}

function deriveTitles(skills: string[]): string[] {
  const has = (s: string) => skills.includes(s);
  const titles = new Set<string>();
  if (has("react") || has("typescript") || has("javascript")) titles.add("Frontend Engineer");
  if (has("node") || has("python") || has("go") || has("java")) titles.add("Backend Engineer");
  if (has("aws") || has("kubernetes") || has("docker")) titles.add("DevOps Engineer");
  if (has("product management")) titles.add("Product Manager");
  if (has("marketing")) titles.add("Marketing Manager");
  if (titles.size === 0) titles.add("Software Engineer");
  return [...titles].slice(0, 6);
}
