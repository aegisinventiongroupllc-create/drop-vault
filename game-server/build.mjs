// Packs the referee server into the one file the owner's machine downloads (public/game-server/referee.mjs) and stamps which
// rule files it was built from, so a test can tell when the rules changed and the file was not rebuilt. Run: bun run build:referee
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

export const SOURCES = ["game-server/main.ts", "game-server/referee.ts", "src/lib/liveMatch.ts", "src/lib/dogfight.ts", "src/lib/shipBuild.ts", "src/lib/restrictedCountries.ts"];
export const stamp = () => { const hash = createHash("sha256"); for (const file of SOURCES) hash.update(readFileSync(file)); return hash.digest("hex"); };
const fileSha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

if (process.argv[1]?.endsWith("build.mjs")) {
  execFileSync("bun", ["build", "game-server/main.ts", "--target=node", "--format=esm", "--minify-whitespace", "--outfile=public/game-server/referee.mjs"], { stdio: "inherit" });
  writeFileSync("public/game-server/referee.stamp", stamp() + "\n");
  // The installer and the unattended updater both verify the exact bytes they downloaded.
  writeFileSync("public/game-server/referee.mjs.sha256", `${fileSha256("public/game-server/referee.mjs")}  referee.mjs\n`);
  writeFileSync("public/game-server/setup.sh.sha256", `${fileSha256("public/game-server/setup.sh")}  setup.sh\n`);
}
