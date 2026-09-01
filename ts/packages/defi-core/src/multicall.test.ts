import { describe, it, expect } from "vitest";
import { decodeFunctionData, parseAbi, type Address, type Hex } from "viem";
import {
  MULTICALL3_ADDRESS,
  buildMulticall,
  decodeU256,
  decodeU128,
} from "./multicall.js";

// Lowercase addresses skip viem's EIP-55 checksum validation.
const TARGET_A = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" as Address;
const TARGET_B = "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" as Address;
const CALLDATA_1: Hex = "0xdeadbeef";
const CALLDATA_2: Hex = "0xcafebabe";

const multicall3Abi = parseAbi([
  "struct Call3 { address target; bool allowFailure; bytes callData; }",
  "function aggregate3(Call3[] calls) returns (bytes)",
]);

describe("MULTICALL3_ADDRESS", () => {
  it("is the canonical multicall3 deployment", () => {
    expect(MULTICALL3_ADDRESS).toBe("0xcA11bde05977b3631167028862bE2a173976CA11");
  });
});

describe("buildMulticall", () => {
  it("targets the canonical multicall3 with value=0", () => {
    const tx = buildMulticall([[TARGET_A, CALLDATA_1]]);
    expect(tx.to).toBe(MULTICALL3_ADDRESS);
    expect(tx.value).toBe(0n);
  });

  it("includes call count in description", () => {
    const tx = buildMulticall([
      [TARGET_A, CALLDATA_1],
      [TARGET_B, CALLDATA_2],
    ]);
    expect(tx.description).toContain("2 calls");
  });

  it("encodes aggregate3 with allowFailure=true for each call", () => {
    const tx = buildMulticall([
      [TARGET_A, CALLDATA_1],
      [TARGET_B, CALLDATA_2],
    ]);
    const decoded = decodeFunctionData({ abi: multicall3Abi, data: tx.data });
    expect(decoded.functionName).toBe("aggregate3");
    const calls = decoded.args![0] as Array<{
      target: Address;
      allowFailure: boolean;
      callData: Hex;
    }>;
    expect(calls).toHaveLength(2);
    expect(calls[0]?.target.toLowerCase()).toBe(TARGET_A.toLowerCase());
    expect(calls[0]?.allowFailure).toBe(true);
    expect(calls[0]?.callData).toBe(CALLDATA_1);
    expect(calls[1]?.target.toLowerCase()).toBe(TARGET_B.toLowerCase());
    expect(calls[1]?.allowFailure).toBe(true);
    expect(calls[1]?.callData).toBe(CALLDATA_2);
  });

  it("handles empty calls list", () => {
    const tx = buildMulticall([]);
    expect(tx.to).toBe(MULTICALL3_ADDRESS);
    expect(tx.description).toContain("0 calls");
  });
});

describe("decodeU256", () => {
  it("returns 0n for null", () => {
    expect(decodeU256(null)).toBe(0n);
  });

  it("returns 0n for short data (under 32 bytes)", () => {
    expect(decodeU256("0x1234" as Hex)).toBe(0n);
  });

  it("decodes a full 32-byte zero", () => {
    const z = ("0x" + "0".repeat(64)) as Hex;
    expect(decodeU256(z)).toBe(0n);
  });

  it("decodes a packed uint256 value", () => {
    // 100 padded to 32 bytes
    const hundred = ("0x" + "0".repeat(62) + "64") as Hex;
    expect(decodeU256(hundred)).toBe(100n);
  });

  it("decodes the maximum 32-byte value", () => {
    const max = ("0x" + "f".repeat(64)) as Hex;
    expect(decodeU256(max)).toBe((1n << 256n) - 1n);
  });

  it("ignores trailing bytes beyond first 32 bytes", () => {
    // first 32 bytes = 1, then garbage after
    const data = ("0x" + "0".repeat(63) + "1" + "ff".repeat(8)) as Hex;
    expect(decodeU256(data)).toBe(1n);
  });
});

describe("decodeU128", () => {
  it("returns 0n for null", () => {
    expect(decodeU128(null)).toBe(0n);
  });

  it("returns 0n for short data", () => {
    expect(decodeU128("0xab" as Hex)).toBe(0n);
  });

  it("masks the high 128 bits off (returns only low 128)", () => {
    // High 128 bits set to 1s, low 128 bits set to 42
    const high = "f".repeat(32);
    const low = "0".repeat(30) + "2a"; // 42 = 0x2a
    const data = ("0x" + high + low) as Hex;
    expect(decodeU128(data)).toBe(42n);
  });

  it("decodes the maximum uint128 value when low 128 bits are all 1", () => {
    const data = ("0x" + "0".repeat(32) + "f".repeat(32)) as Hex;
    expect(decodeU128(data)).toBe((1n << 128n) - 1n);
  });

  it("decodes 0 from all-zero 32 bytes", () => {
    const z = ("0x" + "0".repeat(64)) as Hex;
    expect(decodeU128(z)).toBe(0n);
  });
});
