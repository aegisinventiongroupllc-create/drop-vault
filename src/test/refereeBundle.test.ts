// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { stamp } from "../../game-server/build.mjs";

describe("referee server download", () => {
  it("was rebuilt after the last change to the rules it runs (bun run build:referee)", () => {
    expect(readFileSync("public/game-server/referee.stamp", "utf8").trim()).toBe(stamp());
  });
  it("is the referee program the setup script checks for", () => {
    const program = readFileSync("public/game-server/referee.mjs", "utf8"), setup = readFileSync("public/game-server/setup.sh", "utf8");
    expect(program).toContain("DTT Space Galaxy referee");
    expect(setup).toContain('grep -q "DTT Space Galaxy referee"');
    expect(setup).toContain("sha256sum -c referee.mjs.sha256");
    expect(setup).toContain("ProtectKernelModules=true");
    expect(setup).toContain("PrivateDevices=true");
    expect(setup).not.toMatch(/curl[^\n]*\|\s*(bash|sh)/);
    // The program reaches for nothing a server does not have, and carries no key or address of the DTT backend.
    expect(program).not.toMatch(/supabase|localStorage|sb_publishable/);
  });

  it("ships matching checksums for the installer and the referee", () => {
    for (const file of ["setup.sh", "referee.mjs"]) {
      const bytes = readFileSync(`public/game-server/${file}`);
      const expected = createHash("sha256").update(bytes).digest("hex");
      expect(readFileSync(`public/game-server/${file}.sha256`, "utf8").trim()).toBe(`${expected}  ${file}`);
    }
  });

  it("tells the owner to verify and review the installer before running it", () => {
    const guide = readFileSync("public/game-server/INSTALL.md", "utf8");
    expect(guide).toContain("sha256sum -c setup.sh.sha256");
    expect(guide).toContain("less setup.sh");
    expect(guide).toContain("bash /tmp/dtt-referee-setup/setup.sh");
    expect(guide).not.toMatch(/curl[^\n]*\|\s*bash/);
  });
});
