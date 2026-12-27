// Shared (client + server) profile field catalogue. No Aadhaar / bank numbers are ever collected.
export type FieldType = "number" | "boolean" | "select";
export interface FieldDef {
  key: string;
  label: string;
  labelTa: string;
  type: FieldType;
  step: 1 | 2 | 3 | 4;
  options?: { value: string; label: string; labelTa: string }[];
  unit?: string;
  hint?: string;
  showIf?: { field: string; equals: unknown };
  min?: number;
  max?: number;
}

const o = (value: string, label: string, labelTa = label) => ({ value, label, labelTa });

export const FIELDS: FieldDef[] = [
  { key: "state", label: "State of residence", labelTa: "வசிக்கும் மாநிலம்", type: "select", step: 1,
    options: [o("Tamil Nadu", "Tamil Nadu", "தமிழ்நாடு"), o("Other", "Other state", "பிற மாநிலம்")] },
  { key: "age", label: "Age", labelTa: "வயது", type: "number", step: 1, min: 0, max: 120, unit: "years" },
  { key: "gender", label: "Gender", labelTa: "பாலினம்", type: "select", step: 1,
    options: [o("female", "Female", "பெண்"), o("male", "Male", "ஆண்"), o("transgender", "Transgender", "மூன்றாம் பாலினம்")] },
  { key: "category", label: "Community category", labelTa: "சமூகப் பிரிவு", type: "select", step: 1,
    options: [o("OC", "OC"), o("BC", "BC"), o("MBC", "MBC"), o("SC", "SC"), o("ST", "ST")] },

  { key: "occupation", label: "Main occupation", labelTa: "முதன்மைத் தொழில்", type: "select", step: 2,
    options: [o("student", "Student", "மாணவர்"), o("farmer", "Farmer (owns land)", "விவசாயி (நில உரிமையாளர்)"),
      o("tenant_farmer", "Tenant farmer", "குத்தகை விவசாயி"), o("daily_wage", "Daily-wage worker", "தினக்கூலி"),
      o("self_employed", "Self-employed", "சுயதொழில்"), o("homemaker", "Homemaker", "இல்லத்தரசி"),
      o("salaried_private", "Salaried (private)", "தனியார் ஊழியர்"), o("unemployed", "Not working", "வேலையில்லை")] },
  { key: "enrolled_higher_ed", label: "Currently enrolled in a college / ITI / diploma course?", labelTa: "தற்போது கல்லூரி / ஐ.டி.ஐ / டிப்ளமோ படிக்கிறீர்களா?", type: "boolean", step: 2 },
  { key: "course_level", label: "Course level", labelTa: "படிப்பு நிலை", type: "select", step: 2, showIf: { field: "enrolled_higher_ed", equals: true },
    options: [o("ug", "Undergraduate", "இளநிலை"), o("pg", "Postgraduate", "முதுநிலை"), o("diploma", "Diploma", "டிப்ளமோ"), o("iti", "ITI", "ஐ.டி.ஐ")] },
  { key: "course_mode", label: "Course mode", labelTa: "படிப்பு முறை", type: "select", step: 2, showIf: { field: "enrolled_higher_ed", equals: true },
    options: [o("regular", "Regular", "வழக்கமான"), o("distance", "Distance / correspondence", "தொலைநிலை")] },
  { key: "school_type_6_12", label: "School type attended in Classes 6–12", labelTa: "6–12 வகுப்பு படித்த பள்ளி வகை", type: "select", step: 2,
    options: [o("government", "Government", "அரசு"), o("government_aided", "Government-aided", "அரசு உதவி பெறும்"), o("private", "Private", "தனியார்")] },
  { key: "class12_percentile", label: "Class 12 percentile in your board/stream (if known)", labelTa: "12ஆம் வகுப்பு சதவீத நிலை (தெரிந்தால்)", type: "number", step: 2, min: 0, max: 100 },
  { key: "first_graduate", label: "First graduate in your family?", labelTa: "குடும்பத்தில் முதல் பட்டதாரியா?", type: "boolean", step: 2 },
  { key: "other_scholarship", label: "Already receiving another scholarship?", labelTa: "ஏற்கனவே வேறு உதவித்தொகை பெறுகிறீர்களா?", type: "boolean", step: 2 },

  { key: "household_size", label: "Household members", labelTa: "குடும்ப உறுப்பினர்கள்", type: "number", step: 3, min: 1, max: 30 },
  { key: "annual_family_income", label: "Annual family income", labelTa: "ஆண்டு குடும்ப வருமானம்", type: "number", step: 3, unit: "₹", min: 0 },
  { key: "has_ration_card", label: "Family has a ration (family) card?", labelTa: "குடும்ப அட்டை உள்ளதா?", type: "boolean", step: 3 },
  { key: "is_family_head_woman", label: "A woman is the head of the family on the ration card?", labelTa: "குடும்ப அட்டையில் பெண் குடும்பத் தலைவியா?", type: "boolean", step: 3 },
  { key: "owns_agri_land", label: "Family owns agricultural land?", labelTa: "குடும்பத்திற்கு விவசாய நிலம் உள்ளதா?", type: "boolean", step: 3 },
  { key: "land_wet_acres", label: "Wet land", labelTa: "நன்செய் நிலம்", type: "number", step: 3, unit: "acres", min: 0, showIf: { field: "owns_agri_land", equals: true } },
  { key: "land_dry_acres", label: "Dry land", labelTa: "புன்செய் நிலம்", type: "number", step: 3, unit: "acres", min: 0, showIf: { field: "owns_agri_land", equals: true } },
  { key: "income_tax_payer", label: "Any family member pays income tax?", labelTa: "குடும்பத்தில் யாரேனும் வருமான வரி செலுத்துகிறார்களா?", type: "boolean", step: 3 },
  { key: "govt_employee_in_family", label: "Any family member is a government employee / pensioner?", labelTa: "குடும்பத்தில் அரசு ஊழியர் / ஓய்வூதியதாரர் உள்ளாரா?", type: "boolean", step: 3 },
  { key: "annual_electricity_units", label: "Household electricity use (approx.)", labelTa: "வீட்டு மின் பயன்பாடு (தோராயமாக)", type: "number", step: 3, unit: "units/year", min: 0 },
  { key: "owns_four_wheeler", label: "Family owns a car / four-wheeler?", labelTa: "குடும்பத்திற்கு கார் / நான்கு சக்கர வாகனம் உள்ளதா?", type: "boolean", step: 3 },

  { key: "has_bank_account", label: "Has a bank account (we never ask for the number)", labelTa: "வங்கிக் கணக்கு உள்ளது (எண் கேட்கப்படாது)", type: "boolean", step: 4 },
];

export const FIELD_MAP: Record<string, FieldDef> = Object.fromEntries(FIELDS.map((f) => [f.key, f]));
export const ESSENTIAL_FIELDS = ["state", "age", "gender", "annual_family_income"];

export const DOC_TYPES: Record<string, { label: string; labelTa: string }> = {
  income_certificate: { label: "Income certificate", labelTa: "வருமானச் சான்றிதழ்" },
  community_certificate: { label: "Community certificate", labelTa: "சாதிச் சான்றிதழ்" },
  ration_card: { label: "Ration (family) card", labelTa: "குடும்ப அட்டை" },
  land_record: { label: "Land record (patta / chitta)", labelTa: "நில ஆவணம் (பட்டா / சிட்டா)" },
  marksheet_12: { label: "Class 12 marksheet", labelTa: "12ஆம் வகுப்பு மதிப்பெண் சான்று" },
  bonafide_certificate: { label: "College bonafide certificate", labelTa: "கல்லூரி போனபைடு சான்றிதழ்" },
  school_certificate: { label: "School studied certificate", labelTa: "பள்ளி படித்த சான்றிதழ்" },
};

export function fieldLabel(key: string, lang: "en" | "ta" = "en") {
  const f = FIELD_MAP[key];
  if (!f) return key;
  return lang === "ta" ? f.labelTa : f.label;
}

export function coerce(key: string, raw: unknown): unknown {
  const f = FIELD_MAP[key];
  if (raw === "" || raw === null || raw === undefined) return undefined;
  if (!f) return raw;
  if (f.type === "number") { const n = Number(String(raw).replace(/,/g, "")); return Number.isFinite(n) ? n : undefined; }
  if (f.type === "boolean") return raw === true || raw === "true" || raw === "yes";
  return String(raw);
}

export function visible(f: FieldDef, data: Record<string, unknown>) {
  return !f.showIf || data[f.showIf.field] === f.showIf.equals;
}

/** Fields a document type can evidence — used for manual entry when OCR is unavailable. */
export const DOC_FIELDS: Record<string, string[]> = {
  income_certificate: ["annual_family_income"],
  community_certificate: ["category"],
  ration_card: ["has_ration_card", "is_family_head_woman", "household_size"],
  land_record: ["owns_agri_land", "land_wet_acres", "land_dry_acres"],
  marksheet_12: ["class12_percentile"],
  bonafide_certificate: ["enrolled_higher_ed", "course_level", "course_mode"],
  school_certificate: ["school_type_6_12"],
};
