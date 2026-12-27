// Seed data. IMPORTANT: facts were cross-referenced against secondary summaries only; they have NOT been verified
// against the official portals, so every scheme/rule is DEMO_UNVERIFIED and rendered with the
// "DEMO DATA — NOT VERIFIED" badge. Official portal URLs are included as sources; use the in-app source check and review.
import type { Operator } from "./rules";

export interface SeedRule {
  id: string; field: string; op: Operator; value?: unknown; unit?: string; evidence?: string[];
  appliesIf?: { field: string; operator: Operator; value: unknown }; text: string; textTa?: string;
}
export interface SeedScheme {
  id: string; name: string; nameTa?: string; level: "CENTRAL" | "STATE"; state?: string;
  category: "EDUCATION" | "AGRICULTURE" | "HEALTH" | "WOMEN" | "LIVELIHOOD";
  department: string; summary: string; benefit: string; value: number; apply: string; urgency: number;
  deadline?: string; keywords: string; source: { title: string; url: string; publisher: string };
  rules: SeedRule[]; docs: { type: string; label: string }[];
}

const INC = ["income_certificate"];

export const SCHEMES: SeedScheme[] = [
  {
    id: "pm-kisan", name: "PM-KISAN Samman Nidhi", nameTa: "பிரதமரின் கிசான் சம்மான் நிதி", level: "CENTRAL", category: "AGRICULTURE",
    department: "Ministry of Agriculture & Farmers Welfare, Govt. of India",
    summary: "Income support for landholding farmer families, paid in three instalments.",
    benefit: "₹6,000 per year in three instalments of ₹2,000", value: 6000, apply: "https://pmkisan.gov.in/", urgency: 2,
    keywords: "farmer agriculture land income support kisan crop cultivation",
    source: { title: "PM-KISAN official portal", url: "https://pmkisan.gov.in/", publisher: "Ministry of Agriculture & Farmers Welfare" },
    rules: [
      { id: "land-owner", field: "owns_agri_land", op: "eq", value: true, evidence: ["land_record"], text: "Family owns cultivable land in the state land records" },
      { id: "no-itax", field: "income_tax_payer", op: "eq", value: false, text: "No family member pays income tax" },
      { id: "no-govt", field: "govt_employee_in_family", op: "eq", value: false, text: "No serving/retired government officer in the family (Group D / MTS excepted)" },
    ],
    docs: [{ type: "land_record", label: "Land record (patta / chitta)" }],
  },
  {
    id: "pm-kmy", name: "PM Kisan Maandhan Yojana (farmer pension)", level: "CENTRAL", category: "AGRICULTURE",
    department: "Ministry of Agriculture & Farmers Welfare, Govt. of India",
    summary: "Contributory pension for small and marginal farmers who join between ages 18 and 40.",
    benefit: "₹3,000 per month pension after age 60 (contributory)", value: 36000, apply: "https://maandhan.in/", urgency: 1,
    keywords: "farmer pension old age small marginal land maandhan",
    source: { title: "Maandhan portal", url: "https://maandhan.in/", publisher: "Ministry of Labour & Employment / CSC" },
    rules: [
      { id: "age-band", field: "age", op: "between", value: [18, 40], unit: "years", text: "Entry age between 18 and 40 years" },
      { id: "small-marginal", field: "land_total_acres", op: "lte", value: 4.94, unit: "acres", evidence: ["land_record"], appliesIf: { field: "owns_agri_land", operator: "eq", value: true }, text: "Cultivable land up to 2 hectares (≈4.94 acres)" },
      { id: "owns-land", field: "owns_agri_land", op: "eq", value: true, evidence: ["land_record"], text: "Owns cultivable land" },
      { id: "no-itax", field: "income_tax_payer", op: "eq", value: false, text: "Not an income-tax payer" },
    ],
    docs: [{ type: "land_record", label: "Land record (patta / chitta)" }],
  },
  {
    id: "kcc", name: "Kisan Credit Card", level: "CENTRAL", category: "AGRICULTURE",
    department: "Ministry of Agriculture & Farmers Welfare / Banks",
    summary: "Short-term crop credit at concessional interest for farmers, including tenant farmers.",
    benefit: "Crop loan at concessional interest (credit facility, not a grant)", value: 0, apply: "https://pmkisan.gov.in/", urgency: 1,
    keywords: "farmer credit loan crop kcc tenant",
    source: { title: "KCC information (PM-KISAN portal)", url: "https://pmkisan.gov.in/", publisher: "Ministry of Agriculture & Farmers Welfare" },
    rules: [
      { id: "farmer", field: "occupation", op: "in", value: ["farmer", "tenant_farmer"], text: "Engaged in cultivation (owner or tenant)" },
      { id: "age-band", field: "age", op: "between", value: [18, 75], unit: "years", text: "Age between 18 and 75 years" },
    ],
    docs: [{ type: "land_record", label: "Land record (patta / chitta)" }],
  },
  {
    id: "kmut", name: "Kalaignar Magalir Urimai Thogai", nameTa: "கலைஞர் மகளிர் உரிமைத் தொகை", level: "STATE", state: "Tamil Nadu", category: "WOMEN",
    department: "Government of Tamil Nadu",
    summary: "Monthly assistance to the woman head of an eligible Tamil Nadu family.",
    benefit: "₹1,000 per month (₹12,000 per year)", value: 12000, apply: "https://www.tn.gov.in/", urgency: 3,
    keywords: "women woman head family monthly assistance magalir urimai thogai ration card",
    source: { title: "Government of Tamil Nadu portal", url: "https://www.tn.gov.in/", publisher: "Government of Tamil Nadu" },
    rules: [
      { id: "tn-resident", field: "state", op: "eq", value: "Tamil Nadu", text: "Permanent resident of Tamil Nadu" },
      { id: "age", field: "age", op: "gte", value: 21, unit: "years", text: "Aged 21 years or above" },
      { id: "gender", field: "gender", op: "in", value: ["female", "transgender"], text: "Woman (or transgender person) head of family" },
      { id: "head", field: "is_family_head_woman", op: "eq", value: true, evidence: ["ration_card"], text: "Recorded as the woman head of the family on the family card" },
      { id: "income", field: "annual_family_income", op: "lt", value: 250000, unit: "₹", evidence: INC, text: "Annual family income below ₹2.5 lakh" },
      { id: "wet", field: "land_wet_acres", op: "lt", value: 5, unit: "acres", evidence: ["land_record"], appliesIf: { field: "owns_agri_land", operator: "eq", value: true }, text: "Wet land below 5 acres" },
      { id: "dry", field: "land_dry_acres", op: "lt", value: 10, unit: "acres", evidence: ["land_record"], appliesIf: { field: "owns_agri_land", operator: "eq", value: true }, text: "Dry land below 10 acres" },
      { id: "power", field: "annual_electricity_units", op: "lt", value: 3600, unit: "units/year", text: "Household electricity use below 3,600 units a year" },
      { id: "car", field: "owns_four_wheeler", op: "eq", value: false, text: "Family does not own a car / four-wheeler" },
      { id: "no-govt", field: "govt_employee_in_family", op: "eq", value: false, text: "No government employee / income-tax payer in the family" },
    ],
    docs: [{ type: "ration_card", label: "Ration (family) card" }, { type: "income_certificate", label: "Income certificate" }],
  },
  {
    id: "pudhumai-penn", name: "Pudhumai Penn (Moovalur Ramamirtham) Scheme", nameTa: "புதுமைப் பெண் திட்டம்", level: "STATE", state: "Tamil Nadu", category: "EDUCATION",
    department: "Social Welfare & Women Empowerment Dept., Government of Tamil Nadu",
    summary: "Monthly support for girls from government schools who go on to higher education.",
    benefit: "₹1,000 per month while pursuing the course", value: 12000, apply: "https://penkalvi.tn.gov.in/", urgency: 3,
    deadline: "Bonafide certification is required twice a year (check the portal).",
    keywords: "girl student college higher education government school scholarship stipend pudhumai penn",
    source: { title: "Pudhumai Penn portal", url: "https://penkalvi.tn.gov.in/", publisher: "Government of Tamil Nadu" },
    rules: [
      { id: "tn", field: "state", op: "eq", value: "Tamil Nadu", text: "Studied in Tamil Nadu" },
      { id: "gender", field: "gender", op: "eq", value: "female", text: "Girl student" },
      { id: "school", field: "school_type_6_12", op: "in", value: ["government", "government_aided"], evidence: ["school_certificate"], text: "Studied Classes 6–12 in a government / government-aided school" },
      { id: "enrolled", field: "enrolled_higher_ed", op: "eq", value: true, evidence: ["bonafide_certificate"], text: "Enrolled in a recognised higher-education course" },
      { id: "level", field: "course_level", op: "in", value: ["ug", "diploma", "iti"], evidence: ["bonafide_certificate"], appliesIf: { field: "enrolled_higher_ed", operator: "eq", value: true }, text: "UG degree, diploma or ITI course" },
      { id: "mode", field: "course_mode", op: "eq", value: "regular", appliesIf: { field: "enrolled_higher_ed", operator: "eq", value: true }, text: "Regular (not distance) mode" },
    ],
    docs: [{ type: "school_certificate", label: "School studied certificate" }, { type: "bonafide_certificate", label: "College bonafide certificate" }],
  },
  {
    id: "tamil-pudhalvan", name: "Tamil Pudhalvan Scheme", nameTa: "தமிழ்ப் புதல்வன் திட்டம்", level: "STATE", state: "Tamil Nadu", category: "EDUCATION",
    department: "Government of Tamil Nadu (School Education / Higher Education)",
    summary: "Monthly support for boys from government schools who go on to higher education.",
    benefit: "₹1,000 per month while pursuing the course", value: 12000, apply: "https://www.tn.gov.in/", urgency: 2,
    keywords: "boy student college higher education government school stipend tamil pudhalvan",
    source: { title: "Government of Tamil Nadu portal", url: "https://www.tn.gov.in/", publisher: "Government of Tamil Nadu" },
    rules: [
      { id: "tn", field: "state", op: "eq", value: "Tamil Nadu", text: "Studied in Tamil Nadu" },
      { id: "gender", field: "gender", op: "eq", value: "male", text: "Boy student" },
      { id: "school", field: "school_type_6_12", op: "in", value: ["government", "government_aided"], evidence: ["school_certificate"], text: "Studied Classes 6–12 in a government / government-aided school" },
      { id: "enrolled", field: "enrolled_higher_ed", op: "eq", value: true, evidence: ["bonafide_certificate"], text: "Enrolled in a recognised higher-education course" },
    ],
    docs: [{ type: "school_certificate", label: "School studied certificate" }, { type: "bonafide_certificate", label: "College bonafide certificate" }],
  },
  {
    id: "csss", name: "Central Sector Scholarship for College & University Students", level: "CENTRAL", category: "EDUCATION",
    department: "Department of Higher Education, Ministry of Education",
    summary: "Merit-cum-means scholarship for students above the 80th percentile in Class 12.",
    benefit: "₹12,000 per year (UG, first 3 years); ₹20,000 per year (PG)", value: 12000, apply: "https://scholarships.gov.in/", urgency: 3,
    deadline: "Applications usually close around 31 October — check NSP.",
    keywords: "scholarship merit college university student percentile income nsp",
    source: { title: "National Scholarship Portal", url: "https://scholarships.gov.in/", publisher: "Ministry of Electronics & IT / Ministry of Education" },
    rules: [
      { id: "percentile", field: "class12_percentile", op: "gte", value: 80, unit: "percentile", evidence: ["marksheet_12"], text: "Above the 80th percentile in Class 12 of your board/stream" },
      { id: "income", field: "annual_family_income", op: "lte", value: 450000, unit: "₹", evidence: INC, text: "Annual family income up to ₹4.5 lakh" },
      { id: "enrolled", field: "enrolled_higher_ed", op: "eq", value: true, evidence: ["bonafide_certificate"], text: "Enrolled in a regular course at a recognised institution" },
      { id: "mode", field: "course_mode", op: "eq", value: "regular", evidence: ["bonafide_certificate"], appliesIf: { field: "enrolled_higher_ed", operator: "eq", value: true }, text: "Regular (not distance) mode" },
      { id: "other", field: "other_scholarship", op: "eq", value: false, text: "Not availing another scholarship / fee waiver" },
    ],
    docs: [{ type: "marksheet_12", label: "Class 12 marksheet" }, { type: "income_certificate", label: "Income certificate" }, { type: "bonafide_certificate", label: "College bonafide certificate" }],
  },
  {
    id: "post-matric-sc", name: "Post Matric Scholarship for SC Students", level: "CENTRAL", category: "EDUCATION",
    department: "Department of Social Justice & Empowerment, Govt. of India",
    summary: "Financial assistance to Scheduled Caste students studying after Class 10.",
    benefit: "Maintenance allowance and fee reimbursement (amount varies by course group)", value: 15000, apply: "https://scholarships.gov.in/", urgency: 2,
    keywords: "scheduled caste sc scholarship post matric student fee",
    source: { title: "National Scholarship Portal", url: "https://scholarships.gov.in/", publisher: "Ministry of Electronics & IT / Ministry of Social Justice" },
    rules: [
      { id: "category", field: "category", op: "eq", value: "SC", evidence: ["community_certificate"], text: "Belongs to a Scheduled Caste" },
      { id: "income", field: "annual_family_income", op: "lte", value: 250000, unit: "₹", evidence: INC, text: "Annual family income up to ₹2.5 lakh" },
      { id: "enrolled", field: "enrolled_higher_ed", op: "eq", value: true, evidence: ["bonafide_certificate"], text: "Studying a post-matric course" },
    ],
    docs: [{ type: "community_certificate", label: "Community certificate" }, { type: "income_certificate", label: "Income certificate" }, { type: "bonafide_certificate", label: "College bonafide certificate" }],
  },
  {
    id: "first-graduate", name: "First Graduate Tuition Fee Concession (Tamil Nadu)", level: "STATE", state: "Tamil Nadu", category: "EDUCATION",
    department: "Government of Tamil Nadu — Higher / Technical Education",
    summary: "Tuition-fee concession for first-generation graduates in eligible professional courses.",
    benefit: "Tuition-fee concession (amount varies by course)", value: 25000, apply: "https://www.tn.gov.in/", urgency: 2,
    keywords: "first graduate fee concession engineering professional course tamil nadu",
    source: { title: "Government of Tamil Nadu portal", url: "https://www.tn.gov.in/", publisher: "Government of Tamil Nadu" },
    rules: [
      { id: "tn", field: "state", op: "eq", value: "Tamil Nadu", text: "Tamil Nadu student" },
      { id: "fg", field: "first_graduate", op: "eq", value: true, text: "First graduate in the family" },
      { id: "enrolled", field: "enrolled_higher_ed", op: "eq", value: true, evidence: ["bonafide_certificate"], text: "Enrolled in an eligible course" },
    ],
    docs: [{ type: "bonafide_certificate", label: "College bonafide certificate" }],
  },
  {
    id: "cmchis", name: "Chief Minister's Comprehensive Health Insurance Scheme", nameTa: "முதலமைச்சரின் விரிவான மருத்துவக் காப்பீட்டுத் திட்டம்", level: "STATE", state: "Tamil Nadu", category: "HEALTH",
    department: "Government of Tamil Nadu",
    summary: "Cashless health cover for Tamil Nadu families below an income ceiling.",
    benefit: "Cashless treatment cover (limits per policy)", value: 0, apply: "https://www.cmchistn.com/", urgency: 3,
    keywords: "health insurance hospital treatment cashless low income family cmchis",
    source: { title: "CMCHIS portal", url: "https://www.cmchistn.com/", publisher: "Government of Tamil Nadu" },
    rules: [
      { id: "tn", field: "state", op: "eq", value: "Tamil Nadu", text: "Tamil Nadu resident family" },
      { id: "income", field: "annual_family_income", op: "lte", value: 120000, unit: "₹", evidence: INC, text: "Annual family income up to ₹1.2 lakh" },
    ],
    docs: [{ type: "income_certificate", label: "Income certificate" }, { type: "ration_card", label: "Ration (family) card" }],
  },
  {
    id: "naan-mudhalvan", name: "Naan Mudhalvan Skilling Programme", nameTa: "நான் முதல்வன்", level: "STATE", state: "Tamil Nadu", category: "LIVELIHOOD",
    department: "Tamil Nadu Skill Development Corporation",
    summary: "Free skilling and career-guidance programmes for Tamil Nadu students.",
    benefit: "Free skill training courses", value: 0, apply: "https://www.naanmudhalvan.tn.gov.in/", urgency: 1,
    keywords: "skill training student career jobs livelihood naan mudhalvan",
    source: { title: "Naan Mudhalvan portal", url: "https://www.naanmudhalvan.tn.gov.in/", publisher: "Government of Tamil Nadu" },
    rules: [
      { id: "tn", field: "state", op: "eq", value: "Tamil Nadu", text: "Tamil Nadu student" },
      { id: "enrolled", field: "enrolled_higher_ed", op: "eq", value: true, evidence: ["bonafide_certificate"], text: "Enrolled in college / polytechnic / ITI" },
    ],
    docs: [{ type: "bonafide_certificate", label: "College bonafide certificate" }],
  },
];

export const PERSONAS = {
  student: {
    label: "First-generation college student, Tamil Nadu", name: "Kavya R.",
    profile: { state: "Tamil Nadu", age: 19, gender: "female", category: "BC", occupation: "student", enrolled_higher_ed: true, course_level: "ug", course_mode: "regular", school_type_6_12: "government", class12_percentile: 86, first_graduate: true, other_scholarship: false, household_size: 4, annual_family_income: 180000, has_ration_card: true, is_family_head_woman: false, owns_agri_land: false, income_tax_payer: false, govt_employee_in_family: false, owns_four_wheeler: false, has_bank_account: true, documents_held: ["ration_card", "community_certificate", "marksheet_12"] },
    docs: ["income_certificate"],
  },
  farmer: {
    label: "Small farmer, Tamil Nadu", name: "Murugan P.",
    profile: { state: "Tamil Nadu", age: 38, gender: "male", category: "MBC", occupation: "farmer", enrolled_higher_ed: false, household_size: 5, annual_family_income: 150000, has_ration_card: true, is_family_head_woman: false, owns_agri_land: true, land_wet_acres: 1.5, land_dry_acres: 1, income_tax_payer: false, govt_employee_in_family: false, annual_electricity_units: 2400, owns_four_wheeler: false, has_bank_account: true, documents_held: ["ration_card"] },
    docs: ["land_record"],
  },
  household: {
    label: "Low-income household, Tamil Nadu", name: "Lakshmi S.",
    profile: { state: "Tamil Nadu", age: 42, gender: "female", category: "SC", occupation: "daily_wage", enrolled_higher_ed: false, household_size: 4, annual_family_income: 110000, has_ration_card: true, is_family_head_woman: true, owns_agri_land: false, income_tax_payer: false, govt_employee_in_family: false, annual_electricity_units: 1800, owns_four_wheeler: false, has_bank_account: true, documents_held: ["ration_card"] },
    docs: ["income_certificate", "ration_card"],
  },
} as const;
export type PersonaKey = keyof typeof PERSONAS;
