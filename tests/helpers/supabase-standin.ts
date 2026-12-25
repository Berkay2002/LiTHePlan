// A stand-in for Supabase on this computer, for the account tests: sign-in, and saved plans under the same rules of
// access as the real database. No real data, no real service. Start it with `node tests/helpers/supabase-standin.ts 3175`.
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { SERVICE_KEY } from "./standin-address.ts";

interface User {
  confirmed: boolean;
  email: string;
  id: string;
  password: string | null;
}

interface SavedPlan {
  created_at: string;
  id: string;
  is_public: boolean;
  name: string;
  profile_data: unknown;
  updated_at: string;
  user_id: string;
}

/** What goes wrong for one person: `kind` is what they were doing, `times` how often (for ever when missing). */
interface Fault {
  delayMs?: number;
  /** "silence" never answers, a number is the status that comes back. */
  how: "silence" | "slow" | number;
  kind: "auth" | "read" | "write";
  times?: number;
}

interface State {
  confirmEmail: boolean;
  faults: Map<string, Fault[]>;
  log: { body: string; method: string; path: string; who: string }[];
  /** True once the migrations have run: nobody lists other people's plans any more, one plan per account. */
  migrated: boolean;
  plans: SavedPlan[];
  users: User[];
}

const ANYBODY = "anybody";

let state: State;
const reset = () => {
  state = {
    confirmEmail: false,
    faults: new Map(),
    log: [],
    migrated: false,
    plans: [],
    users: [],
  };
};
reset();

// Postgres sends microseconds, which a JavaScript Date would cut off.
const now = () =>
  new Date()
    .toISOString()
    .replace(
      "Z",
      `${String(process.hrtime()[1] % 1000).padStart(3, "0")}+00:00`
    );

const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

const describeUser = (user: User) => ({
  app_metadata: { provider: "email" },
  aud: "authenticated",
  confirmed_at: user.confirmed ? now() : undefined,
  created_at: now(),
  email: user.email,
  id: user.id,
  identities: [{ id: user.id, provider: "email" }],
  role: "authenticated",
  user_metadata: {},
});

const session = (user: User) => {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const claims = {
    aud: "authenticated",
    email: user.email,
    exp: expires,
    role: "authenticated",
    session_id: randomUUID(),
    sub: user.id,
  };
  return {
    access_token: `${encode({ alg: "HS256", typ: "JWT" })}.${encode(claims)}.c2lnbmF0dXJl`,
    expires_at: expires,
    expires_in: 3600,
    refresh_token: `refresh-${user.id}`,
    token_type: "bearer",
    user: describeUser(user),
  };
};

const bearer = (request: IncomingMessage) =>
  request.headers.authorization?.replace("Bearer ", "") ?? "";

const findCaller = (request: IncomingMessage): User | undefined => {
  try {
    const claims = JSON.parse(
      Buffer.from(bearer(request).split(".")[1], "base64url").toString()
    );
    return state.users.find(({ id }) => id === claims.sub);
  } catch {
    return;
  }
};

interface Answer {
  body?: unknown;
  headers?: Record<string, string>;
  status: number;
}

const refuse = (status: number, code: string, message: string): Answer => ({
  body: { code, error_code: code, message, msg: message },
  status,
});

function answerToken(url: URL, body: Record<string, string>): Answer {
  const grant = url.searchParams.get("grant_type");
  let user: User | undefined;
  if (grant === "refresh_token") {
    user = state.users.find(({ id }) => body.refresh_token === `refresh-${id}`);
  } else if (grant === "pkce") {
    // The code in the address after Google: here simply the person's email address
    user = state.users.find(({ email }) => email === body.auth_code);
  } else {
    user = state.users.find(
      ({ email, password }) =>
        email === body.email && password !== null && password === body.password
    );
  }
  if (!user) {
    return refuse(400, "invalid_credentials", "Invalid login credentials");
  }
  if (!user.confirmed) {
    return refuse(400, "email_not_confirmed", "Email not confirmed");
  }
  return { body: session(user), status: 200 };
}

function answerSignUp(body: Record<string, string>): Answer {
  if (state.users.some(({ email }) => email === body.email)) {
    // With confirmation on, the real service hides that the address is taken.
    return state.confirmEmail
      ? {
          body: {
            ...describeUser({
              confirmed: false,
              email: body.email,
              id: randomUUID(),
              password: null,
            }),
            identities: [],
          },
          status: 200,
        }
      : refuse(422, "user_already_exists", "User already registered");
  }
  const user = addUser(body.email, body.password, !state.confirmEmail);
  return {
    body: user.confirmed ? session(user) : describeUser(user),
    status: 200,
  };
}

function answerAuth(
  request: IncomingMessage,
  url: URL,
  body: Record<string, string>,
  caller: User | undefined
): Answer {
  const path = url.pathname.replace("/auth/v1", "");
  if (path === "/token") {
    return answerToken(url, body);
  }
  if (path === "/signup") {
    return answerSignUp(body);
  }
  if (path === "/recover" || path === "/resend") {
    return { body: {}, status: 200 };
  }
  // No mail is sent here, so every link in one is an old one.
  if (path === "/verify") {
    return refuse(403, "otp_expired", "Email link is invalid or has expired");
  }
  if (path === "/logout") {
    return { status: 204 };
  }
  if (path === "/user") {
    if (!caller) {
      return refuse(403, "session_not_found", "Session not found");
    }
    if (request.method === "PUT" && body.password) {
      caller.password = body.password;
    }
    return { body: describeUser(caller), status: 200 };
  }
  const deleted = path.match(/^\/admin\/users\/(.+)$/)?.[1];
  if (deleted && request.method === "DELETE") {
    if (bearer(request) !== SERVICE_KEY) {
      return refuse(403, "not_admin", "User not allowed");
    }
    state.users = state.users.filter(({ id }) => id !== deleted);
    state.plans = state.plans.filter(({ user_id }) => user_id !== deleted);
    return { body: {}, status: 200 };
  }
  return refuse(404, "not_found", `The stand-in has no ${path}`);
}

/** Row level security: which plans this caller may read, or change. */
const visible = (
  caller: User | undefined,
  isAdmin: boolean,
  toChange: boolean
) =>
  state.plans.filter(
    (plan) =>
      isAdmin ||
      plan.user_id === caller?.id ||
      !(toChange || state.migrated || !plan.is_public)
  );

const matches = (plan: SavedPlan, url: URL) =>
  [...url.searchParams].every(
    ([column, wanted]) =>
      !/^(eq|is)\./.test(wanted) ||
      String(plan[column as keyof SavedPlan]) === wanted.slice(3)
  );

const sortAndCut = (plans: SavedPlan[], url: URL) => {
  const [column, direction] = (url.searchParams.get("order") ?? "").split(".");
  const sorted = column
    ? plans.toSorted(
        (a, b) =>
          String(a[column as keyof SavedPlan]).localeCompare(
            String(b[column as keyof SavedPlan])
          ) * (direction === "desc" ? -1 : 1)
      )
    : plans;
  return sorted.slice(0, Number(url.searchParams.get("limit") ?? 1000));
};

const answerRows = (
  request: IncomingMessage,
  rows: unknown[],
  status: number
): Answer => {
  if (request.headers.accept?.includes("vnd.pgrst.object")) {
    return rows.length === 1
      ? { body: rows[0], status }
      : refuse(406, "PGRST116", `The result contains ${rows.length} rows`);
  }
  const wantsRows =
    request.method === "GET" ||
    request.headers.prefer?.includes("return=representation");
  return wantsRows
    ? { body: rows, status }
    : { status: status === 200 ? 204 : status };
};

function answerPlans(
  request: IncomingMessage,
  url: URL,
  body: Partial<SavedPlan>,
  caller: User | undefined
): Answer {
  const isAdmin = bearer(request) === SERVICE_KEY;
  if (request.method === "GET") {
    const rows = visible(caller, isAdmin, false).filter((plan) =>
      matches(plan, url)
    );
    return answerRows(request, sortAndCut(rows, url), 200);
  }
  if (request.method === "POST") {
    const mine = caller && body.user_id === caller.id;
    if (!(mine || isAdmin)) {
      return refuse(
        403,
        "42501",
        'new row violates row-level security policy for table "academic_profiles"'
      );
    }
    if (
      state.migrated &&
      state.plans.some(({ user_id }) => user_id === body.user_id)
    ) {
      return refuse(409, "23505", "This account already has a plan");
    }
    const plan = addPlan(body);
    return answerRows(request, [plan], 201);
  }
  const rows = visible(caller, isAdmin, true).filter((plan) =>
    matches(plan, url)
  );
  if (request.method === "DELETE") {
    state.plans = state.plans.filter((plan) => !rows.includes(plan));
  } else {
    for (const plan of rows) {
      Object.assign(plan, body, { updated_at: now() });
    }
  }
  return answerRows(request, rows, 200);
}

function answerRest(
  request: IncomingMessage,
  url: URL,
  body: Record<string, unknown>,
  caller: User | undefined
): Answer {
  const path = url.pathname.replace("/rest/v1/", "");
  if (path === "academic_profiles") {
    return answerPlans(request, url, body, caller);
  }
  if (path === "rpc/get_shared_plan" && state.migrated) {
    return {
      body: state.plans
        .filter(({ id, is_public }) => id === body.plan_id && is_public)
        .map(({ name, profile_data, updated_at }) => ({
          name,
          profile_data,
          updated_at,
        })),
      status: 200,
    };
  }
  // The real answer for a function or table that isn't there
  return refuse(404, "PGRST202", `Could not find ${path} in the schema cache`);
}

const addUser = (email: string, password: string | null, confirmed = true) => {
  const user = { confirmed, email, id: randomUUID(), password };
  state.users.push(user);
  return user;
};

const addPlan = (plan: Partial<SavedPlan>): SavedPlan => {
  const row = {
    created_at: now(),
    id: randomUUID(),
    is_public: !state.migrated,
    name: "My Master's Plan",
    profile_data: {},
    updated_at: now(),
    user_id: "",
    ...plan,
  };
  state.plans.push(row);
  return row;
};

/** What the tests ask of the stand-in itself. */
function control(path: string, body: unknown): unknown {
  switch (path) {
    case "/__reset":
      reset();
      Object.assign(state, body);
      return {};
    case "/__migrate":
      state.migrated = true;
      return {};
    case "/__user": {
      const { email, password } = body as User;
      return addUser(email, password ?? null);
    }
    case "/__plan":
      return addPlan(body as Partial<SavedPlan>);
    case "/__fault": {
      const { who = ANYBODY, ...fault } = body as Fault & { who?: string };
      state.faults.set(who, [...(state.faults.get(who) ?? []), fault]);
      return {};
    }
    case "/__mend":
      state.faults.clear();
      return {};
    default:
      return { log: state.log, plans: state.plans, users: state.users };
  }
}

const takeFault = (who: string, kind: Fault["kind"]) => {
  const fault = [who, ANYBODY]
    .flatMap((name) => state.faults.get(name) ?? [])
    .find((one) => one.kind === kind && one.times !== 0);
  if (fault?.times) {
    fault.times -= 1;
  }
  return fault;
};

const kindOf = (request: IncomingMessage, url: URL): Fault["kind"] => {
  if (url.pathname.startsWith("/auth/")) {
    return "auth";
  }
  return request.method === "GET" || url.pathname.includes("/rpc/")
    ? "read"
    : "write";
};

const readBody = async (request: IncomingMessage) => {
  let text = "";
  for await (const part of request) {
    text += part;
  }
  return text;
};

const server = createServer(async (request, response) => {
  const text = await readBody(request);
  const url = new URL(request.url ?? "/", "http://standin");
  const send = ({ body, headers, status }: Answer) => {
    response.writeHead(status, {
      "access-control-allow-headers":
        request.headers["access-control-request-headers"] ?? "*",
      "access-control-allow-methods": "GET, POST, PATCH, PUT, DELETE",
      "access-control-allow-origin": "*",
      "content-type": "application/json",
      ...headers,
    });
    response.end(body === undefined ? undefined : JSON.stringify(body));
  };

  if (request.method === "OPTIONS") {
    send({ status: 204 });
    return;
  }
  const parsed = text ? JSON.parse(text) : {};
  const body = Array.isArray(parsed) ? parsed[0] : parsed;
  if (url.pathname.startsWith("/__")) {
    send({ body: control(url.pathname, body), status: 200 });
    return;
  }

  const caller = findCaller(request);
  const who = caller?.email ?? body.email ?? ANYBODY;
  state.log.push({
    body: text,
    method: request.method ?? "",
    path: url.pathname + url.search,
    who,
  });

  const fault = takeFault(who, kindOf(request, url));
  if (fault?.how === "silence") {
    return;
  }
  if (typeof fault?.how === "number") {
    send(refuse(fault.how, "standin_fault", "The stand-in was told to fail"));
    return;
  }
  if (fault) {
    await new Promise((resolve) => setTimeout(resolve, fault.delayMs ?? 3000));
  }
  send(
    url.pathname.startsWith("/auth/v1/")
      ? answerAuth(request, url, body, caller)
      : answerRest(request, url, body, caller)
  );
});

/** Port 0 takes any free one. Gives back the address. */
export const startStandin = (port: number) =>
  new Promise<string>((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      const address = server.address();
      const taken = typeof address === "object" ? address?.port : port;
      resolve(`http://127.0.0.1:${taken}`);
    });
  });

export const stopStandin = () => {
  server.closeAllConnections();
  server.close();
};

if (process.argv[1] === import.meta.filename) {
  const address = await startStandin(Number(process.argv[2] ?? 3175));
  process.stdout.write(`Supabase stand-in on ${address}\n`);
}
