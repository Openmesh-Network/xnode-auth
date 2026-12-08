import { describe, expect, it } from "vitest";
import { createHash, generateKeyPairSync, sign } from "crypto";
import { verifyXnodePasskeyUser } from "./passkey";

describe("verifyXnodePasskeyUser", () => {
  it("returns false for invalid JSON signature", async () => {
    await expect(
      verifyXnodePasskeyUser({
        user: "passkey:AAAA",
        message: "msg",
        signature: "not-json",
      }),
    ).resolves.toBe(false);
  });

  it("returns false when challenge does not match message", async () => {
    const clientData = Buffer.from(
      JSON.stringify({ challenge: Buffer.from("other").toString("base64url"), type: "webauthn.get" }),
      "utf8",
    ).toString("base64url");
    const sig = JSON.stringify({
      response: {
        authenticatorData: Buffer.from("a").toString("base64url"),
        clientDataJSON: clientData,
        signature: Buffer.from("s").toString("base64url"),
      },
    });
    await expect(
      verifyXnodePasskeyUser({
        user: "passkey:AAAA",
        message: "msg",
        signature: sig,
      }),
    ).resolves.toBe(false);
  });

  it("returns false for malformed key or signature data", async () => {
    const message = "msg";
    const clientData = Buffer.from(
      JSON.stringify({ challenge: Buffer.from(message).toString("base64url"), type: "webauthn.get" }),
      "utf8",
    ).toString("base64url");
    const sig = JSON.stringify({
      response: {
        authenticatorData: Buffer.from("a").toString("base64url"),
        clientDataJSON: clientData,
        signature: Buffer.from("s").toString("base64url"),
      },
    });
    await expect(
      verifyXnodePasskeyUser({
        user: "passkey:not-a-valid-der",
        message,
        signature: sig,
      }),
    ).resolves.toBe(false);
  });

  it("returns false when signature is valid but for a different public key", async () => {
    const message = "Xnode Auth authenticate example.com at 1700000000";
    const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const authenticatorData = Buffer.from("authdata");
    const clientDataJSON = Buffer.from(
      JSON.stringify({ challenge: Buffer.from(message).toString("base64url"), type: "webauthn.get" }),
      "utf8",
    );
    const toSign = Buffer.concat([
      authenticatorData,
      createHash("sha256").update(clientDataJSON).digest(),
    ]);
    const signatureDer = sign("sha256", toSign, privateKey);
    const assertion = JSON.stringify({
      response: {
        authenticatorData: authenticatorData.toString("base64url"),
        clientDataJSON: clientDataJSON.toString("base64url"),
        signature: signatureDer.toString("base64url"),
      },
    });

    const other = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const otherSpkiDer = other.publicKey.export({ type: "spki", format: "der" }) as Buffer;
    const user = `passkey:${otherSpkiDer.toString("base64url")}`;

    await expect(
      verifyXnodePasskeyUser({ user, message, signature: assertion }),
    ).resolves.toBe(false);
  });
});
