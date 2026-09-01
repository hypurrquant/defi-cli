import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { resolveWalletWithSigner } from "./resolve.js";

// A well-known anvil test private key (publicly documented; no real funds).
// Address: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
const ANVIL_PK =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const ANVIL_ADDR = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

const ENV_KEYS = ["DEFI_WALLET_ADDRESS", "DEFI_PRIVATE_KEY"] as const;
let snapshot: Record<string, string | undefined> = {};

beforeEach(() => {
  snapshot = {};
  for (const k of ENV_KEYS) {
    snapshot[k] = process.env[k];
    delete process.env[k];
  }
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (snapshot[k] === undefined) delete process.env[k];
    else process.env[k] = snapshot[k];
  }
});

describe("resolveWalletWithSigner — env precedence", () => {
  it("derives address from DEFI_PRIVATE_KEY and leaves signer null", () => {
    process.env["DEFI_PRIVATE_KEY"] = ANVIL_PK;
    const { address, signer } = resolveWalletWithSigner();
    expect(address.toLowerCase()).toBe(ANVIL_ADDR.toLowerCase());
    expect(signer).toBeNull();
  });

  it("falls back to DEFI_WALLET_ADDRESS when no private key set", () => {
    process.env["DEFI_WALLET_ADDRESS"] = ANVIL_ADDR;
    const { address, signer } = resolveWalletWithSigner();
    expect(address).toBe(ANVIL_ADDR);
    expect(signer).toBeNull();
  });

  it("DEFI_PRIVATE_KEY takes precedence over plain DEFI_WALLET_ADDRESS", () => {
    process.env["DEFI_PRIVATE_KEY"] = ANVIL_PK;
    process.env["DEFI_WALLET_ADDRESS"] =
      "0x000000000000000000000000000000000000dEaD";
    const { address } = resolveWalletWithSigner();
    expect(address.toLowerCase()).toBe(ANVIL_ADDR.toLowerCase());
  });

  it("throws a descriptive error when no wallet is configured", () => {
    expect(() => resolveWalletWithSigner()).toThrow(/No wallet configured/);
  });

  it("error message references all supported config sources", () => {
    try {
      resolveWalletWithSigner();
      throw new Error("expected resolveWalletWithSigner to throw");
    } catch (e) {
      const msg = (e as Error).message;
      expect(msg).toMatch(/--wallet/);
      expect(msg).toMatch(/DEFI_WALLET_ADDRESS/);
      expect(msg).toMatch(/DEFI_PRIVATE_KEY/);
    }
  });
});
