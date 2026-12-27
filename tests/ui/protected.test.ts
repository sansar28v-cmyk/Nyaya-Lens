import { beforeEach, describe, expect, it, vi } from "vitest";

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn((url: string) => { throw new Error(`REDIRECT:${url}`); }) }));
vi.mock("next/navigation", () => ({ redirect: (u: string) => redirect(u) }));
const session = { user: null as null | { id: string } };
vi.mock("@/lib/auth", () => ({ getSessionUser: async () => session.user }));

describe("protected routes", () => {
  beforeEach(() => { redirect.mockClear(); });
  it("redirects anonymous visitors to /login with a next param", async () => {
    session.user = null;
    const { requireUser } = await import("@/lib/server-auth");
    await expect(requireUser("/app/documents")).rejects.toThrow("REDIRECT:/login?next=%2Fapp%2Fdocuments");
  });
  it("lets signed-in users through", async () => {
    session.user = { id: "u1" };
    const { requireUser } = await import("@/lib/server-auth");
    await expect(requireUser()).resolves.toEqual({ id: "u1" });
    expect(redirect).not.toHaveBeenCalled();
  });
});
