// Run only in a disposable export of this branch. The existing v4 packers
// then build the portable and six platform archives for the v5.0.2 release.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { verifyManifestSignature } from "../../sidecars/panel/manifest-signature.mjs";
import { verifyArchiveSha256 } from "../../sidecars/panel/update-archive.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const panel = path.join(root, "sidecars/panel");
const [manifestPath, archivePath] = process.argv.slice(2);
if (fs.existsSync(path.join(root, ".git")) || !manifestPath || !archivePath) {
  throw new Error("Use a fresh git archive and supply the signed v5.0.2 manifest and ZIP");
}
const manifest = fs.readFileSync(manifestPath);
const release = JSON.parse(manifest);
if (release.version !== "5.0.2" || release.tag !== "v5.0.2" ||
    release.assetName !== "agy-cmd-node-v5.0.2.zip" || !verifyManifestSignature(release).ok) {
  throw new Error("Expected signed v5.0.2 Node release");
}
const zip = fs.readFileSync(archivePath);
verifyArchiveSha256(zip, release.assetSha256);
execFileSync(process.execPath, [path.join(root, "scripts/sync-version.mjs"), "--set", release.version]);
fs.writeFileSync(path.join(panel, "bridge-v5.json"), manifest, { flag: "wx" });
fs.writeFileSync(path.join(panel, "bridge-v5.zip"), zip, { flag: "wx" });
