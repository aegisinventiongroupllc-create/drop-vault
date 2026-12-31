// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error a plain build script without types
import { stamp } from "../../game-server/build.mjs";

describe("referee server download", () => {
  it("was rebuilt after the last change to the rules it runs (bun run build:referee)", () => {
    expect(readFileSync("public/game-server/referee.stamp", "utf8").trim()).toBe(stamp());
  });
  it("is the referee program the setup script checks for", () => {
    const program = readFileSync("public/game-server/referee.mjs", "utf8"), setup = readFileSync("public/game-server/setup.sh", "utf8");
    expect(program).toContain("DTT Space Galaxy referee");
    expect(setup).toContain('grep -q "DTT Space Galaxy referee"');
    // The program reaches for nothing a server does not have, and carries no key or address of the DTT backend.
    expect(program).not.toMatch(/supabase|localStorage|sb_publishable/);
  });
});
