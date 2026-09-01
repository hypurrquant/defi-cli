import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { loadWhitelist } from "./whitelist.js";

let prevHome: string | undefined;
let workDir = "";

beforeEach(() => {
  prevHome = process.env["HOME"];
  workDir = mkdtempSync(join(tmpdir(), "defi-whitelist-test-"));
  process.env["HOME"] = workDir;
});

afterEach(() => {
  if (prevHome === undefined) delete process.env["HOME"];
  else process.env["HOME"] = prevHome;
  rmSync(workDir, { recursive: true, force: true });
});

function writePoolsToml(content: string): void {
  const dir = join(workDir, ".defi");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "pools.toml"), content, "utf-8");
}

describe("loadWhitelist", () => {
  it("returns empty array when ~/.defi/pools.toml does not exist", () => {
    expect(loadWhitelist()).toEqual([]);
  });

  it("returns empty array when file exists but has no [[whitelist]] entries", () => {
    writePoolsToml("# empty config\n");
    expect(loadWhitelist()).toEqual([]);
  });

  it("parses a single [[whitelist]] entry", () => {
    writePoolsToml(`
[[whitelist]]
chain = "hyperevm"
protocol = "hyperlend"
asset = "USDC"
type = "lending"
max_allocation_pct = 25.0
`);
    const result = loadWhitelist();
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      chain: "hyperevm",
      protocol: "hyperlend",
      asset: "USDC",
      type: "lending",
      max_allocation_pct: 25,
    });
  });

  it("parses multiple entries with different types", () => {
    writePoolsToml(`
[[whitelist]]
chain = "mantle"
protocol = "merchantmoe"
pool = "USDC-WMNT"
type = "lb"
max_allocation_pct = 50

[[whitelist]]
chain = "base"
protocol = "aerodrome"
pool = "WETH-USDC"
type = "gauge"
max_allocation_pct = 30
`);
    const result = loadWhitelist();
    expect(result).toHaveLength(2);
    expect(result.map((r) => r.type).sort()).toEqual(["gauge", "lb"]);
  });

  it("returns empty array when file is malformed TOML", () => {
    writePoolsToml("this = is = not [ valid toml");
    expect(loadWhitelist()).toEqual([]);
  });
});
