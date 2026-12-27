import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const BANNER = "SAMPLE - FICTIONAL DEMO DOCUMENT - NOT A REAL GOVERNMENT RECORD";

const DOCS: Record<string, { title: string; lines: string[] }> = {
  "student-income_certificate": {
    title: "Income Certificate",
    lines: ["Issued by: Tahsildar (fictional demo office), Tamil Nadu", "Name of applicant: Kavya R. (fictional)", "Relationship: Daughter of R. (fictional)", "Annual Family Income: Rs. 180000", "Valid for: 1 year from date of issue", "This certificate is generated for software demonstration only."],
  },
  "farmer-land_record": {
    title: "Patta / Chitta - Land Record",
    lines: ["Revenue Village: Demo Village, Tamil Nadu (fictional)", "Patta holder: Murugan P. (fictional)", "Survey No: 123/4 (fictional)", "Wet Land: 1.5 acres", "Dry Land: 1.0 acres", "Land record extract generated for software demonstration only."],
  },
  "household-income_certificate": {
    title: "Income Certificate",
    lines: ["Issued by: Tahsildar (fictional demo office), Tamil Nadu", "Name of applicant: Lakshmi S. (fictional)", "Annual Family Income: Rs. 110000", "Valid for: 1 year from date of issue", "This certificate is generated for software demonstration only."],
  },
  "household-ration_card": {
    title: "Family Card (Ration Card) Extract",
    lines: ["Family card type: Priority household (fictional)", "Head of Family: Lakshmi S. (fictional)  Head of Family Gender: Female", "Members in family: 4", "Extract generated for software demonstration only."],
  },
};

export const SAMPLE_KEYS = Object.keys(DOCS);

export async function samplePdf(key: string) {
  const d = DOCS[key];
  if (!d) return null;
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  page.drawText(BANNER, { x: 40, y: 800, size: 9, font: bold, color: rgb(0.89, 0.36, 0.2) });
  page.drawText(d.title, { x: 40, y: 750, size: 22, font: bold, color: rgb(0.09, 0.09, 0.09) });
  d.lines.forEach((l, i) => page.drawText(l, { x: 40, y: 700 - i * 28, size: 12, font, color: rgb(0.2, 0.2, 0.2) }));
  return Buffer.from(await pdf.save());
}
