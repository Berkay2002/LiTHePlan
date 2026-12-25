import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const ID = "22222222-2222-4222-8222-222222222222";
const ROW = { name: "Plan", profile_data: {}, updated_at: null };

const answer = (body: unknown, status = 200) => Response.json(body, { status });

const load = async (fetcher: typeof fetch) => {
  vi.stubGlobal("fetch", fetcher);
  const { loadSavedPlan } = await import("@/lib/saved-plan");
  return loadSavedPlan(ID);
};

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://stand-in.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "key");
  vi.stubEnv("NEXT_PUBLIC_ACCOUNTS_ENABLED", "");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a plan saved in the database", () => {
  it("comes from the function when it exists", async () => {
    const fetcher = vi.fn().mockResolvedValue(answer([ROW]));
    expect(await load(fetcher)).toEqual({ row: ROW, status: "found" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toContain("rpc/get_shared_plan");
  });

  it("comes from the table before that, by its own id and then by its owner's", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(answer({}, 404))
      .mockResolvedValueOnce(answer([]))
      .mockResolvedValueOnce(answer([ROW]));
    expect(await load(fetcher)).toEqual({ row: ROW, status: "found" });
    const [, byId, byOwner] = fetcher.mock.calls.map(([url]) => String(url));
    expect(byId).toContain(`?id=eq.${ID}`);
    expect(byOwner).toContain(`?user_id=eq.${ID}`);
    // Only what somebody has shared.
    expect(byId).toContain("is_public=eq.true");
    expect(byOwner).toContain("is_public=eq.true");
  });

  it("is missing when nobody has it", async () => {
    expect(await load(vi.fn().mockResolvedValue(answer([])))).toEqual({
      status: "missing",
    });
  });

  it.each([500, 503, 401])("is unavailable on %i", async (status) => {
    const fetcher = vi.fn().mockResolvedValue(answer({}, status));
    expect(await load(fetcher)).toEqual({ status: "unavailable" });
  });

  it("is unavailable when nobody answers", async () => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    expect(await load(fetcher)).toEqual({ status: "unavailable" });
  });

  it("asks nobody when accounts are off", async () => {
    vi.stubEnv("NEXT_PUBLIC_ACCOUNTS_ENABLED", "false");
    const fetcher = vi.fn();
    expect(await load(fetcher)).toEqual({ status: "unavailable" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
