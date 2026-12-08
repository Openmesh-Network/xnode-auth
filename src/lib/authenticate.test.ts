import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

vi.mock("./verify/ethereum", () => ({
  verifyXnodeEthereumUser: vi.fn(),
}));
vi.mock("./verify/passkey", () => ({
  verifyXnodePasskeyUser: vi.fn(),
}));
vi.mock("./verify/password", () => ({
  verifyXnodePasswordUser: vi.fn(),
}));

import { authenticate } from "./authenticate";
import { verifyXnodeEthereumUser } from "./verify/ethereum";
import { verifyXnodePasskeyUser } from "./verify/passkey";
import { verifyXnodePasswordUser } from "./verify/password";
import type { DomainData } from "./source";

function makeCookies(map: Record<string, string> = {}) {
  return {
    get(name: string) {
      const v = map[name];
      return v === undefined ? undefined : { value: v };
    },
  } as any;
}

function makeRequest(headers: Record<string, string> = {}) {
  return {
    headers: {
      get(name: string) {
        return headers[name] ?? null;
      },
    },
  } as any;
}

describe("authenticate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    vi.mocked(verifyXnodeEthereumUser).mockReset();
    vi.mocked(verifyXnodePasskeyUser).mockReset();
    vi.mocked(verifyXnodePasswordUser).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns authenticated user for ethereum with valid signature", async () => {
    vi.mocked(verifyXnodeEthereumUser).mockResolvedValue(true);
    const data: DomainData = { config: { signatureExpiry: 3600 } };
    const now = Math.floor(Date.now() / 1000);
    const cookies = makeCookies({
      xnode_auth_user: "ethereum:0xabc",
      xnode_auth_signature: "0xsig",
      xnode_auth_timestamp: String(now),
    });
    const req = makeRequest();
    await expect(
      authenticate({ request: req, cookies, data, signatureDomain: "auth.example.com" }),
    ).resolves.toBe("ethereum:0xabc");
    expect(verifyXnodeEthereumUser).toHaveBeenCalledTimes(1);
  });

  it("returns authenticated user for passkey with valid signature", async () => {
    vi.mocked(verifyXnodePasskeyUser).mockResolvedValue(true);
    const data: DomainData = { config: { signatureExpiry: 3600 } };
    const now = Math.floor(Date.now() / 1000);
    const cookies = makeCookies({
      xnode_auth_user: "passkey:abc",
      xnode_auth_signature: "{}",
      xnode_auth_timestamp: String(now),
    });
    const req = makeRequest();
    await expect(
      authenticate({ request: req, cookies, data, signatureDomain: "auth.example.com" }),
    ).resolves.toBe("passkey:abc");
    expect(verifyXnodePasskeyUser).toHaveBeenCalledTimes(1);
  });

  it("returns authenticated user for password with valid signature", async () => {
    vi.mocked(verifyXnodePasswordUser).mockResolvedValue(true);
    const data: DomainData = { config: { signatureExpiry: 3600 } };
    const now = Math.floor(Date.now() / 1000);
    const cookies = makeCookies({
      xnode_auth_user: "password:alice",
      xnode_auth_signature: "deadbeef",
      xnode_auth_timestamp: String(now),
    });
    const req = makeRequest();
    await expect(
      authenticate({ request: req, cookies, data, signatureDomain: "auth.example.com" }),
    ).resolves.toBe("password:alice");
    expect(verifyXnodePasswordUser).toHaveBeenCalledTimes(1);
  });

  it("returns authenticated user for ip when ip matches", async () => {
    const data: DomainData = {};
    const cookies = makeCookies({ xnode_auth_user: "ip:1.2.3.4" });
    const req = makeRequest({ "X-Forwarded-For": "1.2.3.4" });
    await expect(
      authenticate({ request: req, cookies, data, signatureDomain: "auth.example.com" }),
    ).resolves.toBe("ip:1.2.3.4");
  });

  it("throws when signature is missing", async () => {
    const data: DomainData = {};
    const cookies = makeCookies({
      xnode_auth_user: "password:alice",
      xnode_auth_timestamp: String(Math.floor(Date.now() / 1000)),
    });
    const req = makeRequest();
    await expect(
      authenticate({ request: req, cookies, data, signatureDomain: "auth.example.com" }),
    ).rejects.toThrow("Signature is missing.");
  });

  it("throws when timestamp is missing", async () => {
    const data: DomainData = {};
    const cookies = makeCookies({
      xnode_auth_user: "password:alice",
      xnode_auth_signature: "deadbeef",
    });
    const req = makeRequest();
    await expect(
      authenticate({ request: req, cookies, data, signatureDomain: "auth.example.com" }),
    ).rejects.toThrow(/not a valid number|Timestamp/);
  });

  it("throws when timestamp is not a number", async () => {
    const data: DomainData = {};
    const cookies = makeCookies({
      xnode_auth_user: "password:alice",
      xnode_auth_signature: "deadbeef",
      xnode_auth_timestamp: "not-a-number",
    });
    const req = makeRequest();
    await expect(
      authenticate({ request: req, cookies, data, signatureDomain: "auth.example.com" }),
    ).rejects.toThrow("Timestamp not-a-number is not a valid number.");
  });

  it("throws when timestamp is in the future", async () => {
    const data: DomainData = {};
    const now = Math.floor(Date.now() / 1000);
    const cookies = makeCookies({
      xnode_auth_user: "password:alice",
      xnode_auth_signature: "deadbeef",
      xnode_auth_timestamp: String(now + 10),
    });
    const req = makeRequest();
    await expect(
      authenticate({ request: req, cookies, data, signatureDomain: "auth.example.com" }),
    ).rejects.toThrow(/in the future/);
  });

  it("throws when signature is expired", async () => {
    const data: DomainData = { config: { signatureExpiry: 60 } };
    const now = Math.floor(Date.now() / 1000);
    const cookies = makeCookies({
      xnode_auth_user: "password:alice",
      xnode_auth_signature: "deadbeef",
      xnode_auth_timestamp: String(now - 61),
    });
    const req = makeRequest();
    await expect(
      authenticate({ request: req, cookies, data, signatureDomain: "auth.example.com" }),
    ).rejects.toThrow("Login expired.");
  });

  it("throws when ip does not match", async () => {
    const data: DomainData = {};
    const cookies = makeCookies({ xnode_auth_user: "ip:1.2.3.4" });
    const req = makeRequest({ "X-Forwarded-For": "5.6.7.8" });
    await expect(
      authenticate({ request: req, cookies, data, signatureDomain: "auth.example.com" }),
    ).rejects.toThrow("Invalid ip for ip:1.2.3.4");
  });

  it("throws when user prefix is invalid", async () => {
    const data: DomainData = {};
    const cookies = makeCookies({ xnode_auth_user: "weird:abc" });
    const req = makeRequest();
    await expect(
      authenticate({ request: req, cookies, data, signatureDomain: "auth.example.com" }),
    ).rejects.toThrow("Invalid user weird:abc");
  });
});
