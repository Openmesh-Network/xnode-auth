import { describe, expect, it } from "vitest";
import { getAlias, hasAccess } from "./access";
import type { DomainData } from "./source";

describe("getAlias", () => {
  it("returns raw user when no alias is defined", () => {
    const data: DomainData = { users: {} };
    expect(getAlias({ data, user: "ip:1.2.3.4" })).toEqual({
      alias: "ip:1.2.3.4",
      raw: "ip:1.2.3.4",
    });
  });

  it("returns alias-prefixed alias when alias exists", () => {
    const data: DomainData = {
      users: {
        "ip:1.2.3.4": { roles: [], alias: "alice" },
      },
    };
    expect(getAlias({ data, user: "ip:1.2.3.4" })).toEqual({
      alias: "alias:alice",
      raw: "ip:1.2.3.4",
    });
  });
});

describe("hasAccess", () => {
  it("returns allowed result when role allows path", async () => {
    const data: DomainData = {
      users: {
        "ip:1.2.3.4": { roles: ["user"] },
      },
      roles: {
        user: { pathPatterns: [["^/allowed(/.*)?$"]] },
      },
    };
    await expect(
      hasAccess({ users: ["ip:1.2.3.4"], path: "/allowed/foo", data }),
    ).resolves.toEqual({ alias: "ip:1.2.3.4", raw: "ip:1.2.3.4" });
  });

  it("returns undefined when no role allows path", async () => {
    const data: DomainData = {
      users: {
        "ip:1.2.3.4": { roles: ["user"] },
      },
      roles: {
        user: { pathPatterns: [["^/allowed(/.*)?$"]] },
      },
    };
    await expect(
      hasAccess({ users: ["ip:1.2.3.4"], path: "/secret", data }),
    ).resolves.toBeUndefined();
  });

  it("returns allowed result via userPatterns", async () => {
    const data: DomainData = {
      userPatterns: [{ patterns: ["^ip:.*$"], roles: ["guest"] }],
      roles: {
        guest: { pathPatterns: [["^/public$"]] },
      },
    };
    await expect(
      hasAccess({ users: ["ip:9.9.9.9"], path: "/public", data }),
    ).resolves.toEqual({ alias: "ip:9.9.9.9", raw: "ip:9.9.9.9" });
  });

  it("returns allowed result when roles match alias", async () => {
    const data: DomainData = {
      users: {
        "ip:1.2.3.4": { roles: [], alias: "alice" },
        "alias:alice": { roles: ["admin"] },
      },
      roles: {
        admin: { pathPatterns: [["^/admin(/.*)?$"]] },
      },
    };
    await expect(
      hasAccess({ users: ["ip:1.2.3.4"], path: "/admin", data }),
    ).resolves.toEqual({ alias: "alias:alice", raw: "ip:1.2.3.4" });
  });

  it("returns undefined when aliased user has no matching role for path", async () => {
    const data: DomainData = {
      users: {
        "ip:1.2.3.4": { roles: [], alias: "alice" },
        "alias:alice": { roles: ["user"] },
      },
      roles: {
        user: { pathPatterns: [["^/only-user$"]] },
      },
    };
    await expect(
      hasAccess({ users: ["ip:1.2.3.4"], path: "/admin", data }),
    ).resolves.toBeUndefined();
  });

  it("returns undefined when users list is empty", async () => {
    const data: DomainData = {};
    await expect(hasAccess({ users: [], path: "/", data })).resolves.toBeUndefined();
  });
});

