// One-shot handoff for the v4-compatible archives. This process exits before
// the panel imports v5, so the two versions never share an ESM module cache.
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadPanelSdk } from "./server-runtime.mjs";
import { verifyManifestSignature } from "./manifest-signature.mjs";
import { readReleaseArchive, verifyArchiveSha256 } from "./update-archive.mjs";
import { replaceInstalledFiles, resolveInstalledRoot, shouldPreserveExecutableMode } from "./version-update.mjs";

const directory = dirname(fileURLToPath(import.meta.url));
const root = await resolveInstalledRoot(directory);
if (!(await loadPanelSdk(root)).SidecarApp) {
  throw new Error("Open the panel in Antigravity to complete the v5 upgrade");
}
const json = async name => JSON.parse(await readFile(join(root, name), "utf8"));
const release = await json("sidecars/panel/bridge-v5.json");
const plugin = await json("plugin.json");
if (Number(process.versions.node.split(".")[0]) < 20 ||
    plugin.name !== "agy-cmd" || plugin.version !== "5.0.2" ||
    release.version !== plugin.version || release.tag !== "v5.0.2" ||
    release.assetName !== "agy-cmd-node-v5.0.2.zip" || !verifyManifestSignature(release).ok) {
  throw new Error("Expected Node.js 20+ and the signed agy-cmd v5.0.2 release");
}
const archive = await readFile(join(directory, "bridge-v5.zip"));
verifyArchiveSha256(archive, release.assetSha256);
const files = await readReleaseArchive(archive);
const work = await mkdtemp(join(dirname(root), ".agy-cmd-update-"));
let keepBackup = false;
try {
  const stage = join(work, "next");
  for (const [name, bytes] of files) {
    const dest = join(stage, name);
    await mkdir(dirname(dest), { recursive: true });
    const mode = shouldPreserveExecutableMode(name, bytes) ? 0o755 : 0o644;
    await writeFile(dest, bytes, { flag: "wx", mode });
  }
  // Use the signed v5 validator and renderer for the new single-hook layout.
  const { prepareReleaseFiles } = await import(pathToFileURL(join(stage, "sidecars/panel/version-update.mjs")));
  const selected = prepareReleaseFiles(files, release.version, {
    installedRoot: root,
    installedSidecar: await json("sidecars/panel/sidecar.json")
  });
  for (const [name, bytes] of selected) {
    if (bytes !== files.get(name)) await writeFile(join(stage, name), bytes);
  }
  // The host may hold the panel's working directory open on Windows.
  await replaceInstalledFiles(root, stage, join(work, "backup"), plugin.version,
    [...selected.keys()], rename, { targetVersion: release.version });
  // Windows holds the running v4 launcher open until the panel closes.
  // Keep that disposable copy in the user's temp directory, outside plugins.
  if (process.platform === "win32") {
    const old = join(work, "backup", "obsolete", "hooks", "agy-cmd.exe");
    await rename(old, join(tmpdir(), `agy-cmd-v4-${randomUUID()}.bak`)).catch(() => {});
  }
} catch (error) {
  keepBackup = error.reason === "recovery";
  throw error;
} finally {
  // Never block the new panel on a locked backup (e.g. temp on another drive).
  if (!keepBackup) await rm(work, { recursive: true, force: true }).catch((err) => {
    console.error("[agy-cmd] Could not remove migration backup:", work, err.code);
  });
}
