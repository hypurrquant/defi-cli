import { describe, it, expect } from "vitest";

import { renderTable } from "./table.js";

// Strip ANSI color escapes for deterministic substring assertions.
function strip(s: string): string {
  // eslint-disable-next-line no-control-regex
  return s.replace(/\x1b\[[0-9;]*m/g, "");
}

describe("renderTable — shape detection", () => {
  it("returns null for primitives", () => {
    expect(renderTable("hello")).toBeNull();
    expect(renderTable(42)).toBeNull();
    expect(renderTable(true)).toBeNull();
    expect(renderTable(null)).toBeNull();
  });

  it("returns null for arrays", () => {
    expect(renderTable([1, 2, 3])).toBeNull();
  });

  it("returns null for unrecognised object shapes", () => {
    expect(renderTable({ foo: "bar", baz: 1 })).toBeNull();
  });
});

describe("renderTable — yield shape", () => {
  it("renders yield rates table when shape matches { rates, asset }", () => {
    const out = renderTable({
      chain: "hyperevm",
      asset: "USDC",
      best_supply: "hyperlend",
      rates: [
        { protocol: "hyperlend", supply_apy: 5.12, borrow_variable_apy: 8.0 },
        { protocol: "morpho", supply_apy: 0.5, borrow_variable_apy: 1.0 },
      ],
    });
    expect(out).not.toBeNull();
    const stripped = strip(out!);
    expect(stripped).toContain("USDC");
    expect(stripped).toContain("hyperlend");
    expect(stripped).toContain("morpho");
    expect(stripped).toContain("5.12");
  });
});

describe("renderTable — swap shape", () => {
  it("renders swap summary when shape matches { aggregator, amount_out }", () => {
    const out = renderTable({
      aggregator: "kyber",
      chain: "hyperevm",
      from: "USDC",
      to: "WHYPE",
      amount_in: 100,
      amount_out: 0.05,
      price_impact_pct: 0.1234,
    });
    expect(out).not.toBeNull();
    const stripped = strip(out!);
    expect(stripped).toContain("Swap on hyperevm via kyber");
    expect(stripped).toContain("USDC");
    expect(stripped).toContain("WHYPE");
    expect(stripped).toContain("0.1234%");
  });

  it("falls back to 'n/a' for missing price_impact_pct", () => {
    const out = renderTable({
      aggregator: "openocean",
      chain: "base",
      from: "WETH",
      to: "USDC",
      amount_in: 1,
      amount_out: 3000,
    });
    expect(strip(out!)).toContain("n/a");
  });
});

describe("renderTable — bridge shape", () => {
  it("renders bridge summary when shape matches { bridge, amount_out }", () => {
    const out = renderTable({
      bridge: "lifi",
      from_chain: "hyperevm",
      to_chain: "base",
      token: "USDC",
      amount_in: 100,
      amount_out: 99.5,
      total_cost_usd: 0.25,
      estimated_time_sec: 120,
    });
    expect(out).not.toBeNull();
    const stripped = strip(out!);
    expect(stripped).toContain("Bridge hyperevm -> base via lifi");
    expect(stripped).toContain("USDC");
    expect(stripped).toContain("$0.25");
    expect(stripped).toContain("120s");
  });
});

describe("renderTable — whales/holders shape", () => {
  it("renders top holders table when shape matches { holders }", () => {
    const out = renderTable({
      chain: "hyperevm",
      token: "USDC",
      holders: [
        { rank: 1, address: "0x1111111111111111111111111111111111111111", balance: 100000 },
        { rank: 2, address: "0x2222222222222222222222222222222222222222", balance: 50000 },
      ],
    });
    expect(out).not.toBeNull();
    const stripped = strip(out!);
    expect(stripped).toContain("USDC Top Holders");
    // address gets shortened to head...tail
    expect(stripped).toContain("0x11111111");
  });
});

describe("renderTable — status shape", () => {
  it("renders protocols table when shape matches { protocols, summary }", () => {
    const out = renderTable({
      chain: "hyperevm",
      summary: { total_protocols: 11, total_tokens: 8 },
      tokens: ["USDC", "WHYPE"],
      protocols: [
        { name: "hyperlend", category: "lending", interface: "aave_v3" },
        { name: "hyperswap-v3", category: "dex", interface: "algebra_v3" },
      ],
    });
    expect(out).not.toBeNull();
    const stripped = strip(out!);
    expect(stripped).toContain("hyperevm — 11 protocols");
    expect(stripped).toContain("hyperlend");
    expect(stripped).toContain("hyperswap-v3");
  });
});
