import { describe, expect, it } from "vitest";
import { readSessionUser } from "./account-session";
import {
  ADDRESS_TAKEN,
  describeAuthError,
  SIGN_IN_UNAVAILABLE,
} from "./accounts";

const session = {
  access_token: "x",
  user: { email: "åsa@example.com", id: "user-1" },
};
const encoded = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;

describe("readSessionUser", () => {
  it("reads who is signed in, whole or cut in pieces and in any order", () => {
    const half = Math.floor(encoded.length / 2);
    const [first, second] = [encoded.slice(0, half), encoded.slice(half)];
    for (const cookies of [
      `sb-abc-auth-token=${encoded}`,
      `a=b; sb-abc-auth-token.1=${second}; sb-abc-auth-token.0=${first}; c=d`,
    ]) {
      expect(readSessionUser(cookies)).toEqual(session.user);
    }
  });

  it("sees nobody in other cookies, half a sign-in or broken ones", () => {
    for (const cookies of [
      "",
      "theme=dark",
      "sb-abc-auth-token-code-verifier=base64-abc",
      "sb-abc-auth-token=base64-%%%",
      "sb-abc-auth-token=base64-e30",
    ]) {
      expect(readSessionUser(cookies)).toBeNull();
    }
  });
});

describe("describeAuthError", () => {
  it("never calls a silent or broken database a wrong password", () => {
    expect(describeAuthError({})).toBe(SIGN_IN_UNAVAILABLE);
    expect(describeAuthError({ status: 500 })).toBe(SIGN_IN_UNAVAILABLE);
    expect(describeAuthError({ code: "unexpected_failure", status: 500 })).toBe(
      SIGN_IN_UNAVAILABLE
    );
  });

  it("tells a wrong password from too many attempts", () => {
    expect(
      describeAuthError({ code: "invalid_credentials", status: 400 })
    ).toContain("wrong");
    expect(describeAuthError({ status: 429 })).toContain("Too many");
  });

  it("says what to do about a taken address and a session that ran out", () => {
    for (const code of ["user_already_exists", "email_exists"]) {
      expect(describeAuthError({ code, status: 422 })).toBe(ADDRESS_TAKEN);
    }
    expect(
      describeAuthError({ name: "AuthSessionMissingError", status: 400 })
    ).toContain("Sign in again");
  });
});
