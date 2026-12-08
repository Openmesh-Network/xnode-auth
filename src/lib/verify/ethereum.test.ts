import { describe, expect, it } from "vitest";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { signMessage } from "viem/accounts";
import { verifyXnodeEthereumUser } from "./ethereum";
import type { DomainData } from "../source";

describe("verifyXnodeEthereumUser", () => {
  it("returns false for invalid signature hex", async () => {
    const data: DomainData = {};
    await expect(
      verifyXnodeEthereumUser({
        user: "ethereum:0x0000000000000000000000000000000000000001",
        message: "msg",
        signature: "not-hex",
        data,
      }),
    ).resolves.toBe(false);
  });

  it("returns false for invalid address", async () => {
    const data: DomainData = {};
    await expect(
      verifyXnodeEthereumUser({
        user: "ethereum:not-an-address",
        message: "msg",
        signature: "0x" + "00".repeat(65),
        data,
      }),
    ).resolves.toBe(false);
  });

  it("returns false for incorrect signature", async () => {
    const data: DomainData = {};
    await expect(
      verifyXnodeEthereumUser({
        user: "ethereum:0x0000000000000000000000000000000000000001",
        message: "msg",
        signature: "0x" + "11".repeat(65),
        data,
      }),
    ).resolves.toBe(false);
  });

  it("returns false when signature is valid but for a different address", async () => {
    const message = "Xnode Auth authenticate example.com at 1700000000";
    const pk1 = generatePrivateKey();
    const acct1 = privateKeyToAccount(pk1);
    const signature = await acct1.signMessage({ message });

    const pk2 = generatePrivateKey();
    const acct2 = privateKeyToAccount(pk2);

    const data: DomainData = { config: { ethereum: { rpc: [] } } };
    await expect(
      verifyXnodeEthereumUser({
        user: `ethereum:${acct2.address}`,
        message,
        signature,
        data,
      }),
    ).resolves.toBe(false);
  });

  it("returns false when no RPCs are configured and local EOA verification fails", async () => {
    const data: DomainData = { config: { ethereum: { rpc: [] } } };
    await expect(
      verifyXnodeEthereumUser({
        user: "ethereum:0x0000000000000000000000000000000000000001",
        message: "different message",
        signature: "0x" + "22".repeat(65),
        data,
      }),
    ).resolves.toBe(false);
  });
});
