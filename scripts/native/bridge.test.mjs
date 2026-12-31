// Run from the prepared bridge tree with the signed v5 payload in place.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { readReleaseArchive } from "../../sidecars/panel/update-archive.mjs";
import { verifyBridgeRelease } from "../../sidecars/panel/bridge-release.mjs";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const release = "sidecars/panel/bridge-v5.zip";
const source = path.join(repo, release);

test("the v4 bridge validates the official payload before replacing only the installed plugin", {
  skip: !fs.existsSync(source) && "requires the prepared v4 bridge tree"
}, async (t) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(repo, "sidecars/panel/bridge-v5.json")));
  assert.throws(() => verifyBridgeRelease(manifest, "5.0.0" === manifest.version ? "5.0.1" : "5.0.0"), /matching signed/);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "agy-cmd-bridge-"));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const config = path.join(home, ".gemini", "config");
  const root = path.join(config, "plugins", "agy-cmd");
  const at = name => path.join(root, name);
  for (const name of ["package.json", "plugin.json", "hooks.json", "hooks", "sidecars", "rules"]) {
    fs.cpSync(path.join(repo, name), at(name), { recursive: true });
  }
  fs.writeFileSync(at("rules/test.local.md"), "local");
  const run = () => spawnSync(process.execPath, [at("sidecars/panel/finish-v5.mjs")], {
    cwd: at("sidecars/panel"), windowsHide: true, encoding: "utf8",
    env: {
      ...process.env, HOME: home, USERPROFILE: home, GEMINI_HOME: path.dirname(config),
      ANTIGRAVITY_LS_ADDRESS: "127.0.0.1:0", ANTIGRAVITY_SIDECAR_WEB_PORT: "0",
      ANTIGRAVITY_CSRF_TOKEN: "test", ANTIGRAVITY_SIDECAR_UI_TOKEN: "test"
    }
  });
  const original = fs.readFileSync(at("hooks.json"));
  assert.match(run().stderr, /Open the panel in Antigravity/);
  const sdk = path.join(config, "node_modules", "sidecar_sdk");
  fs.mkdirSync(sdk, { recursive: true });
  fs.writeFileSync(path.join(sdk, "index.mjs"), "export class SidecarApp {}");
  fs.writeFileSync(at(release), "damaged");
  assert.notEqual(run().status, 0);
  assert.deepEqual(fs.readFileSync(at("hooks.json")), original);
  const zip = fs.readFileSync(source);
  fs.writeFileSync(at(release), zip);
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(at(release)), false);
  assert.equal(fs.readFileSync(at("rules/test.local.md"), "utf8"), "local");
  const spec = JSON.parse(fs.readFileSync(at("hooks.json")))["agy-cmd-router"];
  assert.deepEqual(Object.keys(spec), ["SessionStart"]);
  for (const [name, bytes] of await readReleaseArchive(zip)) {
    if (name !== "hooks.json") assert.deepEqual(fs.readFileSync(at(name)), bytes, name);
  }
});
