import { describe, expect, it } from "vitest";
import { compare, evaluate, summarizeScheme, type Rule } from "@/lib/rules";
import { checkSource } from "@/lib/source-check";

const rule = (o: Partial<Rule> = {}): Rule => ({ rule_id: "r", field: "annual_family_income", operator: "lt", value: 250000, unit: "₹", source_id: "s", required_evidence: [], verification_status: "DEMO_UNVERIFIED", ...o });

describe("rule operators", () => {
  it.each([
    ["eq", "Female", "female", true], ["neq", "a", "b", true], ["lt", 1, 2, true], ["lte", 2, 2, true], ["gt", 3, 2, true], ["gte", 2, 2, true],
    ["in", "SC", ["sc", "st"], true], ["not_in", "OC", ["sc"], true], ["exists", 0, undefined, true], ["exists", "", undefined, false], ["between", 25, [18, 40], true], ["between", 41, [18, 40], false],
  ] as const)("%s", (op, a, b, expected) => { expect(compare(op, a, b)).toBe(expected); });
});

describe("evaluate", () => {
  it("UNKNOWN income is never MET or NOT_MET", () => {
    const e = evaluate(rule(), {}, []);
    expect(e.status).toBe("UNKNOWN");
    const sum = summarizeScheme([e], [], []);
    expect(sum.overall).toBe("INCOMPLETE");
    expect(sum.overall).not.toBe("ELIGIBLE");
    expect(sum.overall).not.toBe("NOT_ELIGIBLE");
  });
  it("NOT_MET when value fails", () => expect(evaluate(rule(), { annual_family_income: 900000 }, []).status).toBe("NOT_MET"));
  it("MET when self-declared and no evidence required", () => expect(evaluate(rule(), { annual_family_income: 100000 }, []).status).toBe("MET"));
  it("NEEDS_VERIFICATION when evidence required but unverified", () => {
    const e = evaluate(rule({ required_evidence: ["income_certificate"] }), { annual_family_income: 100000 }, []);
    expect(e.status).toBe("NEEDS_VERIFICATION");
    expect(summarizeScheme([e], [], []).overall).toBe("LIKELY_ELIGIBLE");
  });
  it("unconfirmed document does not count; confirmed document flips to MET with evidence", () => {
    const r = rule({ required_evidence: ["income_certificate"] });
    expect(evaluate(r, { annual_family_income: 100000 }, [{ id: "d1", type: "income_certificate", confirmed: false, fields: {} }]).status).toBe("NEEDS_VERIFICATION");
    const e = evaluate(r, { annual_family_income: 100000 }, [{ id: "d1", type: "income_certificate", confirmed: true, fields: { annual_family_income: 100000 } }]);
    expect(e.status).toBe("MET");
    expect(e.evidence_refs).toContain("document:d1");
  });
  it("document conflicting with declared value needs verification", () => {
    const e = evaluate(rule({ required_evidence: ["income_certificate"] }), { annual_family_income: 100000 }, [{ id: "d1", type: "income_certificate", confirmed: true, fields: { annual_family_income: 900000 } }]);
    expect(e.status).toBe("NEEDS_VERIFICATION");
  });
  it("NOT_APPLICABLE via applies_if; UNKNOWN when applicability unknown", () => {
    const r = rule({ field: "land_wet_acres", operator: "lt", value: 5, applies_if: { field: "owns_agri_land", operator: "eq", value: true } });
    expect(evaluate(r, { owns_agri_land: false }, []).status).toBe("NOT_APPLICABLE");
    expect(evaluate(r, {}, []).status).toBe("UNKNOWN");
    expect(evaluate(r, { owns_agri_land: true, land_wet_acres: 1 }, []).status).toBe("MET");
  });
  it("derives total land", () => expect(evaluate(rule({ field: "land_total_acres", operator: "lte", value: 4.94 }), { land_wet_acres: 2, land_dry_acres: 1 }, []).status).toBe("MET"));
  it("readiness = met / applicable", () => {
    const s = summarizeScheme([{ status: "MET" }, { status: "UNKNOWN" }, { status: "NOT_APPLICABLE" }, { status: "NEEDS_VERIFICATION" }], ["a", "b"], ["a"]);
    expect(s.readiness).toBeCloseTo(1 / 3);
    expect(s.documentCompleteness).toBe(0.5);
  });
});

describe("source verification", () => {
  it("failure marks source UNVERIFIED", async () => {
    const bad = (async () => { throw new Error("network"); }) as unknown as typeof fetch;
    expect((await checkSource("https://x.invalid", bad)).status).toBe("UNVERIFIED");
    const notFound = (async () => new Response("", { status: 404 })) as unknown as typeof fetch;
    expect((await checkSource("https://x.invalid", notFound)).status).toBe("UNVERIFIED");
    const ok = (async () => new Response("ok", { status: 200 })) as unknown as typeof fetch;
    expect((await checkSource("https://x.invalid", ok)).status).toBe("REACHABLE_UNREVIEWED");
  });
});
