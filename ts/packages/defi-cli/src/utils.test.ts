import { Command } from "commander";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Registry } from "@hypurrquant/defi-core";

import { parseOutputMode } from "./output.js";
import {
  errMsg,
  getChainKeys,
  parseBigIntValue,
  requireChain,
  resolveTokenAddress,
  resolveWallet,
} from "./utils.js";

function buildProgram(): Command {
  const program = new Command();
  program.exitOverride();
  program.option("--chain <chain>", "Target chain");
  program.option("--json", "Output JSON");
  return program;
}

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
  vi.restoreAllMocks();
});

describe("parseBigIntValue", () => {
  it("parses decimal strings", () => {
    expect(parseBigIntValue("12345")).toBe(12345n);
  });

  it("parses 0x-prefixed hex strings", () => {
    expect(parseBigIntValue("0x10")).toBe(16n);
  });

  it("treats empty string as 0", () => {
    expect(parseBigIntValue("")).toBe(0n);
  });

  it("parses 0", () => {
    expect(parseBigIntValue("0")).toBe(0n);
  });

  it("parses large hex values", () => {
    expect(parseBigIntValue("0xff")).toBe(255n);
  });
});

describe("errMsg", () => {
  it("extracts Error.message", () => {
    expect(errMsg(new Error("boom"))).toBe("boom");
  });

  it("stringifies non-Error values", () => {
    expect(errMsg("plain string")).toBe("plain string");
    expect(errMsg(42)).toBe("42");
    expect(errMsg(null)).toBe("null");
    expect(errMsg(undefined)).toBe("undefined");
  });

  it("stringifies plain objects via String()", () => {
    expect(errMsg({ a: 1 })).toBe("[object Object]");
  });
});

describe("requireChain", () => {
  it("returns lowercased chain name when provided", () => {
    const program = buildProgram();
    program.parse(["--chain", "HyperEVM"], { from: "user" });
    const out = requireChain(program, () => parseOutputMode(program.opts()));
    expect(out).toBe("hyperevm");
  });

  it("returns null and writes error when missing", () => {
    const program = buildProgram();
    program.parse([], { from: "user" });
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errSpy = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);
    const out = requireChain(program, () => parseOutputMode(program.opts()));
    expect(out).toBeNull();
    // either stdout or stderr received the error payload
    const merged = [logSpy.mock.calls.flat(), errSpy.mock.calls.flat()]
      .flat()
      .join(" ");
    expect(merged).toContain("--chain is required");
  });
});

describe("getChainKeys", () => {
  it("returns single lowercased chain when --chain is set", () => {
    const program = buildProgram();
    program.parse(["--chain", "BASE"], { from: "user" });
    const registry = Registry.loadEmbedded();
    expect(getChainKeys(program, registry)).toEqual(["base"]);
  });

  it("returns all configured chain keys when --chain absent", () => {
    const program = buildProgram();
    program.parse([], { from: "user" });
    const registry = Registry.loadEmbedded();
    const keys = getChainKeys(program, registry);
    expect(keys.length).toBeGreaterThan(1);
    // Must include core chains
    expect(keys).toContain("hyperevm");
  });
});

describe("resolveTokenAddress", () => {
  it("returns address as-is for valid 0x-prefixed 20-byte hex", () => {
    const registry = Registry.loadEmbedded();
    const addr = "0xAAAAaaAAAAaAAAAaaAAaaAAaAaaaaaAAaAaAAaaA";
    expect(resolveTokenAddress(registry, "hyperevm", addr)).toBe(addr);
  });

  it("resolves known token symbol via registry", () => {
    const registry = Registry.loadEmbedded();
    const usdc = resolveTokenAddress(registry, "hyperevm", "USDC");
    expect(usdc).toMatch(/^0x[0-9a-fA-F]{40}$/);
  });

  it("throws for unknown token symbol", () => {
    const registry = Registry.loadEmbedded();
    expect(() => resolveTokenAddress(registry, "hyperevm", "NOSUCH")).toThrow();
  });
});

describe("resolveWallet", () => {
  it("returns override address when provided", () => {
    expect(resolveWallet("0x1234567890123456789012345678901234567890")).toBe(
      "0x1234567890123456789012345678901234567890",
    );
  });

  it("uses DEFI_WALLET_ADDRESS from env", () => {
    process.env["DEFI_WALLET_ADDRESS"] =
      "0x000000000000000000000000000000000000dEaD";
    expect(resolveWallet()).toBe(
      "0x000000000000000000000000000000000000dEaD",
    );
  });

  it("falls back to placeholder when no wallet configured (warns once)", () => {
    const errSpy = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);
    const out = resolveWallet();
    expect(out).toBe("0x0000000000000000000000000000000000000001");
    // warning fires at most once; we may not see it here if a prior test triggered it,
    // but the placeholder address is the stable contract.
    errSpy.mockRestore();
  });
});
