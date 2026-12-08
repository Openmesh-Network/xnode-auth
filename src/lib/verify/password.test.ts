import { describe, expect, it } from "vitest";
import { createHmac } from "crypto";
import { verifyXnodePasswordUser } from "./password";
import type { DomainData } from "../source";

describe("verifyXnodePasswordUser", () => {
  it("returns false when user is not configured", async () => {
    const data: DomainData = {};
    await expect(
      verifyXnodePasswordUser({
        user: "password:alice",
        message: "msg",
        signature: "x",
        data,
      }),
    ).resolves.toBe(false);
  });

  it("returns false when password is missing in config", async () => {
    const data: DomainData = { config: { password: { user: { alice: { password: "" } } } } };
    await expect(
      verifyXnodePasswordUser({
        user: "password:alice",
        message: "msg",
        signature: "x",
        data,
      }),
    ).resolves.toBe(false);
  });

  it("returns true for correct HMAC signature", async () => {
    const password = "secret";
    const message = "Xnode Auth authenticate example.com at 1700000000";
    const hmac = createHmac("sha256", password).update(message).digest("hex");
    const data: DomainData = { config: { password: { user: { alice: { password } } } } };
    await expect(
      verifyXnodePasswordUser({
        user: "password:alice",
        message,
        signature: hmac,
        data,
      }),
    ).resolves.toBe(true);
  });

  it("returns false for incorrect signature", async () => {
    const password = "secret";
    const message = "msg";
    const data: DomainData = { config: { password: { user: { alice: { password } } } } };
    await expect(
      verifyXnodePasswordUser({
        user: "password:alice",
        message,
        signature: "00".repeat(32),
        data,
      }),
    ).resolves.toBe(false);
  });

  it("returns false when signature is valid but for a different user", async () => {
    const password = "secret";
    const message = "msg";
    const hmac = createHmac("sha256", password).update(message).digest("hex");
    const data: DomainData = { config: { password: { user: { bob: { password } } } } };
    await expect(
      verifyXnodePasswordUser({
        user: "password:alice",
        message,
        signature: hmac,
        data,
      }),
    ).resolves.toBe(false);
  });
});
