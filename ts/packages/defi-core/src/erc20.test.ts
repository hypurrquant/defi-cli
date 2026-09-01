import { describe, it, expect } from "vitest";
import { decodeFunctionData, type Address } from "viem";
import { buildApprove, buildTransfer, erc20Abi } from "./erc20.js";

// Lowercase addresses skip viem's EIP-55 checksum validation.
const TOKEN = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" as Address;
const SPENDER = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" as Address;
const RECIPIENT = "0xcccccccccccccccccccccccccccccccccccccccc" as Address;

describe("buildApprove", () => {
  it("populates DeFiTx fields with token + value=0", () => {
    const tx = buildApprove(TOKEN, SPENDER, 1_000_000n);
    expect(tx.to).toBe(TOKEN);
    expect(tx.value).toBe(0n);
    expect(tx.gas_estimate).toBe(60_000);
    expect(tx.description).toContain(SPENDER);
    expect(tx.description).toContain(TOKEN);
  });

  it("encodes approve(spender, amount) calldata that round-trips", () => {
    const amount = 12345n;
    const tx = buildApprove(TOKEN, SPENDER, amount);
    const decoded = decodeFunctionData({ abi: erc20Abi, data: tx.data });
    expect(decoded.functionName).toBe("approve");
    const [spender, amt] = decoded.args as [string, bigint];
    expect(spender.toLowerCase()).toBe(SPENDER.toLowerCase());
    expect(amt).toBe(amount);
  });

  it("encodes the 4byte selector 0x095ea7b3 (approve)", () => {
    const tx = buildApprove(TOKEN, SPENDER, 1n);
    expect(tx.data.slice(0, 10).toLowerCase()).toBe("0x095ea7b3");
  });

  it("supports zero-amount approve (reset pattern)", () => {
    const tx = buildApprove(TOKEN, SPENDER, 0n);
    const decoded = decodeFunctionData({ abi: erc20Abi, data: tx.data });
    const [spender, amt] = decoded.args as [string, bigint];
    expect(spender.toLowerCase()).toBe(SPENDER.toLowerCase());
    expect(amt).toBe(0n);
  });

  it("supports max uint256 (infinite approval)", () => {
    const MAX = (1n << 256n) - 1n;
    const tx = buildApprove(TOKEN, SPENDER, MAX);
    const decoded = decodeFunctionData({ abi: erc20Abi, data: tx.data });
    const [spender, amt] = decoded.args as [string, bigint];
    expect(spender.toLowerCase()).toBe(SPENDER.toLowerCase());
    expect(amt).toBe(MAX);
  });
});

describe("buildTransfer", () => {
  it("populates DeFiTx fields with token + value=0", () => {
    const tx = buildTransfer(TOKEN, RECIPIENT, 500n);
    expect(tx.to).toBe(TOKEN);
    expect(tx.value).toBe(0n);
    expect(tx.gas_estimate).toBe(65_000);
    expect(tx.description).toContain(RECIPIENT);
    expect(tx.description).toContain(TOKEN);
  });

  it("encodes transfer(to, amount) calldata that round-trips", () => {
    const amount = 7777n;
    const tx = buildTransfer(TOKEN, RECIPIENT, amount);
    const decoded = decodeFunctionData({ abi: erc20Abi, data: tx.data });
    expect(decoded.functionName).toBe("transfer");
    const [to, amt] = decoded.args as [string, bigint];
    expect(to.toLowerCase()).toBe(RECIPIENT.toLowerCase());
    expect(amt).toBe(amount);
  });

  it("encodes the 4byte selector 0xa9059cbb (transfer)", () => {
    const tx = buildTransfer(TOKEN, RECIPIENT, 1n);
    expect(tx.data.slice(0, 10).toLowerCase()).toBe("0xa9059cbb");
  });

  it("approve and transfer produce distinct selectors", () => {
    const a = buildApprove(TOKEN, SPENDER, 1n);
    const t = buildTransfer(TOKEN, RECIPIENT, 1n);
    expect(a.data.slice(0, 10)).not.toBe(t.data.slice(0, 10));
  });
});

describe("erc20Abi", () => {
  it("exposes the standard ERC-20 surface", () => {
    const fns = erc20Abi
      .filter((e) => e.type === "function")
      .map((e) => (e as { name: string }).name);
    for (const name of [
      "name",
      "symbol",
      "decimals",
      "totalSupply",
      "balanceOf",
      "transfer",
      "allowance",
      "approve",
      "transferFrom",
    ]) {
      expect(fns).toContain(name);
    }
  });
});
