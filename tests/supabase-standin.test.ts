import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SERVICE_KEY } from "./helpers/standin-address";
import { startStandin, stopStandin } from "./helpers/supabase-standin";

// The account tests are worth no more than the stand-in is, so it is tried here with the real client library.
let address: string;
const PASSWORD = "correct-horse";

const connect = (key = "public-key") =>
  createClient(address, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

const tell = (path: string, body: unknown = {}) =>
  fetch(`${address}${path}`, { body: JSON.stringify(body), method: "POST" });

const signIn = async (email: string) => {
  await tell("/__user", { email, password: PASSWORD });
  const client = connect();
  const { data } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  return { client, id: data.user?.id ?? "" };
};

const plans = (client: ReturnType<typeof connect>) =>
  client.from("academic_profiles");

beforeAll(async () => {
  address = await startStandin(0);
});
afterAll(stopStandin);
beforeEach(() => tell("/__reset"));

describe("the stand-in for Supabase", () => {
  it("signs in with the right password only", async () => {
    await tell("/__user", { email: "a@example.com", password: PASSWORD });
    const { error } = await connect().auth.signInWithPassword({
      email: "a@example.com",
      password: "wrong",
    });

    expect(error).toMatchObject({ code: "invalid_credentials", status: 400 });
    expect((await signIn("b@example.com")).id).not.toBe("");
  });

  it("asks for a confirmed address when that is switched on", async () => {
    await tell("/__reset", { confirmEmail: true });
    const client = connect();
    const { data } = await client.auth.signUp({
      email: "new@example.com",
      password: PASSWORD,
    });
    const { error } = await client.auth.signInWithPassword({
      email: "new@example.com",
      password: PASSWORD,
    });

    expect(data.session).toBeNull();
    expect(error?.code).toBe("email_not_confirmed");
  });

  it("lets nobody write another person's plan", async () => {
    const owner = await signIn("a@example.com");
    const stranger = await signIn("b@example.com");
    const plan = { name: "Mine", profile_data: { terms: {} } };
    const { data } = await plans(owner.client)
      .insert({ ...plan, user_id: owner.id })
      .select()
      .single();

    const forged = await plans(stranger.client).insert({
      ...plan,
      user_id: owner.id,
    });
    const changed = await plans(stranger.client)
      .update({ name: "Taken" })
      .eq("id", data.id)
      .select();

    expect(forged.error?.code).toBe("42501");
    expect(changed.data).toEqual([]);
  });

  it("changes a plan only when it is still the one that was read", async () => {
    const { client, id } = await signIn("a@example.com");
    const { data: first } = await plans(client)
      .insert({ name: "Mine", profile_data: {}, user_id: id })
      .select()
      .single();
    const save = () =>
      plans(client)
        .update({ name: "Newer" })
        .eq("id", first.id)
        .eq("updated_at", first.updated_at)
        .select("updated_at");

    expect((await save()).data).toHaveLength(1);
    expect((await save()).data).toHaveLength(0);
  });

  it("hides the list of plans after the migrations, but opens a shared link", async () => {
    const { client, id } = await signIn("a@example.com");
    await plans(client).insert({
      is_public: true,
      name: "Mine",
      profile_data: {},
      user_id: id,
    });
    expect((await plans(connect()).select()).data).toHaveLength(1);
    const [{ id: planId }] = (await plans(client).select("id")).data ?? [];
    expect(
      (await connect().rpc("get_shared_plan", { plan_id: planId })).error
    ).not.toBeNull();

    // The same plan, once the database has changed
    await tell("/__migrate");
    expect((await plans(connect()).select()).data).toHaveLength(0);
    expect(
      (await connect().rpc("get_shared_plan", { plan_id: planId })).data
    ).toMatchObject([{ name: "Mine" }]);
  });

  it("fails for one person, as often as it is told", async () => {
    const { client } = await signIn("a@example.com");
    await tell("/__fault", {
      how: 500,
      kind: "read",
      times: 1,
      who: "a@example.com",
    });

    expect((await plans(client).select()).error).not.toBeNull();
    expect((await plans(client).select()).error).toBeNull();
  });

  it("deletes an account and its plans with the secret key only", async () => {
    const { client, id } = await signIn("a@example.com");
    await plans(client).insert({ name: "Mine", profile_data: {}, user_id: id });

    expect((await connect().auth.admin.deleteUser(id)).error).not.toBeNull();
    expect(
      (await connect(SERVICE_KEY).auth.admin.deleteUser(id)).error
    ).toBeNull();
    expect((await plans(connect(SERVICE_KEY)).select()).data).toEqual([]);
  });
});
