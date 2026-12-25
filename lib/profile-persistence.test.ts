import { describe, expect, it, vi } from "vitest";
import type { StudentProfile } from "../types/profile";
import type { MasterProgramTerm } from "./profile-constants";
import {
  createProfilePersistence,
  type ProfileUser,
} from "./profile-persistence";

const createProfile = (): StudentProfile => ({
  created_at: new Date("2026-01-01T00:00:00.000Z"),
  id: "profile-1",
  metadata: {
    advanced_credits: 0,
    is_valid: true,
    total_credits: 0,
  },
  name: "My Master's Plan",
  terms: {
    7: [],
    8: [],
    9: [],
  } as Record<MasterProgramTerm, StudentProfile["terms"][MasterProgramTerm]>,
  updated_at: new Date("2026-01-02T00:00:00.000Z"),
});

describe("createProfilePersistence", () => {
  it("falls back to local storage when authenticated cloud save fails", async () => {
    const profile = createProfile();
    const saveLocal = vi
      .fn<(profile: StudentProfile) => Promise<void>>()
      .mockResolvedValue();
    const saveCloud = vi
      .fn<(profile: StudentProfile, user: ProfileUser) => Promise<void>>()
      .mockRejectedValue(new Error("cloud unavailable"));

    const persistence = createProfilePersistence({
      cloudStore: {
        load: vi.fn().mockResolvedValue(null),
        save: saveCloud,
      },
      localStore: {
        clear: vi.fn(),
        load: vi.fn(),
        save: saveLocal,
      },
    });
    await persistence.loadProfile({
      email: "student@example.com",
      id: "user-1",
    });

    await persistence.saveProfile(profile, {
      email: "student@example.com",
      id: "user-1",
    });

    expect(saveCloud).toHaveBeenCalledWith(profile, {
      email: "student@example.com",
      id: "user-1",
    });
    expect(saveLocal).toHaveBeenCalledWith(profile);
  });

  it("never replaces a saved plan that could not be loaded", async () => {
    const user = { email: "student@example.com", id: "user-1" };
    const saveCloud = vi.fn().mockResolvedValue(undefined);
    const saveLocal = vi.fn();
    const persistence = createProfilePersistence({
      cloudStore: {
        load: vi
          .fn()
          .mockRejectedValueOnce(new Error("cloud unavailable"))
          .mockResolvedValue(createProfile()),
        save: saveCloud,
      },
      localStore: { clear: vi.fn(), load: () => null, save: saveLocal },
    });

    await persistence.loadProfile(user);
    await persistence.saveProfile(createProfile(), user);
    expect(saveCloud).not.toHaveBeenCalled();
    expect(saveLocal).toHaveBeenCalledOnce();

    await persistence.loadProfile(user);
    await persistence.saveProfile(createProfile(), user);
    expect(saveCloud).toHaveBeenCalledOnce();
  });

  it("keeps saving to the account while a plan reloads, and after that reload fails", async () => {
    const user = { email: "student@example.com", id: "user-1" };
    const saveCloud = vi.fn().mockResolvedValue(undefined);
    const saveLocal = vi.fn();
    let failReload: (error: Error) => void = () => undefined;
    const persistence = createProfilePersistence({
      cloudStore: {
        load: vi
          .fn()
          .mockResolvedValueOnce(createProfile())
          .mockReturnValueOnce(
            new Promise((_, reject) => {
              failReload = reject;
            })
          )
          .mockRejectedValue(new Error("cloud unavailable")),
        save: saveCloud,
      },
      localStore: { clear: vi.fn(), load: createProfile, save: saveLocal },
    });
    await persistence.loadProfile(user);

    const reload = persistence.loadProfile(user);
    await persistence.saveProfile(createProfile(), user);
    failReload(new Error("cloud unavailable"));
    // Not the browser's old guest plan: it would replace the one on screen
    expect(await reload).toBeNull();
    await persistence.saveProfile(createProfile(), user);
    expect(saveCloud).toHaveBeenCalledTimes(2);
    expect(saveLocal).not.toHaveBeenCalled();

    const other = { email: "other@example.com", id: "user-2" };
    await persistence.loadProfile(other);
    await persistence.saveProfile(createProfile(), other);
    expect(saveCloud).toHaveBeenCalledTimes(2);
    expect(saveLocal).toHaveBeenCalledOnce();
  });
});
