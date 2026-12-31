import { verifyManifestSignature } from "./manifest-signature.mjs";

// The legacy envelope and its signed Node payload must target the same stable v5 release.
export function verifyBridgeRelease(release, version) {
  const tag = `v${version}`;
  const name = `agy-cmd-node-${tag}.zip`;
  if (!/^5\.\d+\.\d+$/.test(version) || release.version !== version || release.tag !== tag ||
      release.assetName !== name || release.assetFormat !== "zip" || !verifyManifestSignature(release).ok) {
    throw new Error("Expected a matching signed agy-cmd v5 Node release");
  }
}
