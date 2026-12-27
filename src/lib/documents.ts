import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, extractedDocumentFields, documentSchemeMappings, schemeEligibilityRules } from "@/db/schema";
import { FIELD_MAP, DOC_TYPES } from "./profile-fields";

export const MAX_BYTES = 5 * 1024 * 1024;
export const STORAGE_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), ".data", "uploads"); // outside public/

export function sniff(buf: Buffer): "pdf" | "png" | "jpeg" | "text" | null {
  if (buf.subarray(0, 4).toString() === "%PDF") return "pdf";
  if (buf[0] === 0x89 && buf.subarray(1, 4).toString() === "PNG") return "png";
  if (buf[0] === 0xff && buf[1] === 0xd8) return "jpeg";
  const head = buf.subarray(0, 512);
  if (!head.includes(0) && buf.length > 0) return "text";
  return null;
}

const CLASSIFIERS: { type: string; words: string[] }[] = [
  { type: "income_certificate", words: ["income certificate", "annual family income", "annual income", "tahsildar"] },
  { type: "community_certificate", words: ["community certificate", "community:", "caste"] },
  { type: "ration_card", words: ["family card", "ration card", "head of family"] },
  { type: "land_record", words: ["patta", "chitta", "land record", "survey no", "wet land", "dry land"] },
  { type: "marksheet_12", words: ["higher secondary", "marksheet", "mark sheet", "percentile"] },
  { type: "bonafide_certificate", words: ["bonafide", "course level"] },
  { type: "school_certificate", words: ["transfer certificate", "school studied", "school type"] },
];

export function classify(text: string, filename: string) {
  const t = `${text}\n${filename}`.toLowerCase();
  let best: { type: string; score: number; total: number } | null = null;
  for (const c of CLASSIFIERS) {
    const score = c.words.filter((w) => t.includes(w)).length;
    if (score > 0 && (!best || score > best.score)) best = { type: c.type, score, total: c.words.length };
  }
  if (!best) return { type: null as string | null, confidence: 0 };
  return { type: best.type, confidence: Math.min(0.95, 0.4 + 0.25 * best.score) };
}

interface Extracted { field: string; value: string; confidence: number }
export function extractFields(type: string, text: string): Extracted[] {
  const out: Extracted[] = [];
  const add = (field: string, value: string | undefined, confidence = 0.8) => { if (value !== undefined && value !== "") out.push({ field, value, confidence }); };
  switch (type) {
    case "income_certificate": add("annual_family_income", text.match(/annual\s+(?:family\s+)?income[^0-9]{0,24}([\d,]{4,})/i)?.[1]?.replace(/,/g, "")); break;
    case "community_certificate": add("category", text.match(/community\s*[:\-]\s*(OC|BC|MBC|SC|ST)\b/i)?.[1]?.toUpperCase()); break;
    case "ration_card": {
      add("has_ration_card", "true", 0.9);
      const g = text.match(/head\s+of\s+(?:the\s+)?family[^\n]*?gender\s*[:\-]\s*(female|male|transgender)/i)?.[1]?.toLowerCase();
      if (g) add("is_family_head_woman", g === "male" ? "false" : "true", 0.85);
      add("household_size", text.match(/members[^0-9\n]{0,20}(\d{1,2})/i)?.[1], 0.7);
      break;
    }
    case "land_record": {
      add("owns_agri_land", "true", 0.85);
      add("land_wet_acres", text.match(/wet\s*land[^0-9\n]{0,20}([\d.]+)\s*acre/i)?.[1]);
      add("land_dry_acres", text.match(/dry\s*land[^0-9\n]{0,20}([\d.]+)\s*acre/i)?.[1]);
      break;
    }
    case "marksheet_12": add("class12_percentile", text.match(/percentile[^0-9\n]{0,24}([\d.]+)/i)?.[1]); break;
    case "bonafide_certificate":
      add("enrolled_higher_ed", "true", 0.85);
      add("course_level", text.match(/course\s+level\s*[:\-]\s*(ug|pg|diploma|iti)\b/i)?.[1]?.toLowerCase());
      add("course_mode", text.match(/mode\s*[:\-]\s*(regular|distance)/i)?.[1]?.toLowerCase());
      break;
    case "school_certificate": add("school_type_6_12", text.match(/school\s+type[^:\n]*[:\-]\s*(government[\s-]aided|government|private)/i)?.[1]?.toLowerCase().replace(/[\s-]/g, "_")); break;
  }
  return out;
}

async function pdfText(buf: Buffer) {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: true });
  return Array.isArray(text) ? text.join("\n") : text;
}

/** Extract text → classify → extract fields (unconfirmed). Never touches the profile. */
export async function processDocument(documentId: string, buf: Buffer, filename: string, hintType?: string | null) {
  const kind = sniff(buf);
  let text = ""; let method = "none"; let status = "NEEDS_CONFIRMATION"; let error: string | null = null;
  try {
    if (kind === "pdf") { text = await pdfText(buf); method = "pdf-text"; }
    else if (kind === "text") { text = buf.toString("utf8"); method = "plain-text"; }
    else if (kind === "png" || kind === "jpeg") {
      method = "ocr-unavailable"; status = "OCR_UNAVAILABLE";
      error = "Image OCR (Tesseract) is not installed in this deployment. Choose the document type and enter the values manually, then confirm.";
    } else { status = "FAILED"; error = "Unsupported or corrupted file."; }
    if (kind === "pdf" && text.trim().length < 10) { status = "OCR_UNAVAILABLE"; method = "pdf-no-text"; error = "This PDF has no readable text layer (likely a scan) and OCR is not installed. Enter values manually."; }
  } catch (e) {
    status = "FAILED"; error = `Could not read file: ${e instanceof Error ? e.message : "unknown"}`;
  }
  const cls = text ? classify(text, filename) : { type: hintType ?? null, confidence: 0 };
  const type = hintType || cls.type;
  await db.delete(extractedDocumentFields).where(eq(extractedDocumentFields.documentId, documentId));
  if (type && text) {
    const fields = extractFields(type, text);
    if (fields.length) await db.insert(extractedDocumentFields).values(fields.map((f) => ({ documentId, field: f.field, label: FIELD_MAP[f.field]?.label ?? f.field, value: f.value, confidence: f.confidence })));
    if (!fields.length && status === "NEEDS_CONFIRMATION") { error = "Document type recognised but no values could be read. Add them manually."; }
  }
  await db.update(documents).set({ extractedText: text.slice(0, 20000) || null, ocrMethod: method, status, error, docType: type, classificationConfidence: cls.confidence }).where(eq(documents.id, documentId));
  return { status, type, error };
}

export async function mapDocument(documentId: string, type: string | null) {
  await db.delete(documentSchemeMappings).where(eq(documentSchemeMappings.documentId, documentId));
  if (!type) return 0;
  const rules = await db.select().from(schemeEligibilityRules);
  const hits = rules.filter((r) => r.requiredEvidence.includes(type));
  if (hits.length) await db.insert(documentSchemeMappings).values(hits.map((r) => ({ documentId, schemeId: r.schemeId, ruleId: r.ruleId })));
  return hits.length;
}

export async function saveFile(userId: string, buf: Buffer, filename: string) {
  const dir = path.join(STORAGE_DIR, userId);
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomUUID()}${path.extname(filename).replace(/[^.\w]/g, "").slice(0, 8)}`;
  const full = path.join(dir, name);
  await fs.writeFile(full, buf);
  return full;
}

export { DOC_TYPES };
