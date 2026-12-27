// Source verification: reachability check only. A reachable URL is NOT proof a fact is correct;
// facts stay DEMO_UNVERIFIED until a human reviews them. A failed check marks the source UNVERIFIED.
export type SourceStatus = "REACHABLE_UNREVIEWED" | "UNVERIFIED";
export async function checkSource(url: string, fetchImpl: typeof fetch = fetch): Promise<{ ok: boolean; httpStatus: number | null; status: SourceStatus }> {
  try {
    const res = await fetchImpl(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "user-agent": "NYAYA-LENS-source-check/1.0" } });
    const ok = res.status >= 200 && res.status < 400;
    return { ok, httpStatus: res.status, status: ok ? "REACHABLE_UNREVIEWED" : "UNVERIFIED" };
  } catch {
    return { ok: false, httpStatus: null, status: "UNVERIFIED" };
  }
}
