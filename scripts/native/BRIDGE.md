# agy-cmd v4.1.0 → v5.0.2

This branch keeps the v4.1.0 source version and its two installer layouts.
The old panel looks up the latest stable release by exact asset name and
checks the legacy hooks before installation. The bridge therefore uses the
target version in the packaged metadata, with a separate source tag
`v5.0.2-bridge.1`.

Prepare a disposable export of this commit with `git archive`. From that
export, use the signed v5.0.2 manifest and the official Node ZIP as inputs.

```sh
node scripts/native/prepare-bridge.mjs ../latest.json ../agy-cmd-node-v5.0.2.zip
node --test scripts/native/bridge.test.mjs
go test ./...
node scripts/native/bundle.mjs --out-dir ../native
node scripts/pack-release.mjs --out-dir ../portable
```

Check that each of the seven archives contains the original signed manifest,
the exact Node ZIP and the migration script in `sidecars/panel`. Publish the
legacy names as supplemental assets on v5.0.2 with separate checksums.
Leave the stable tag, Node archive, SHA256SUMS.txt and main/latest.json intact.

In the v4.1.0 panel, check for updates and choose Update now. Restart
Antigravity and open the panel. With Node.js 20+ and the host SDK available,
the bridge verifies the embedded v5 release and uses the existing installation
transaction to switch to v5. Without those prerequisites it keeps the bridge.
Verify the installed files against the rendered v5 release, reopen the panel
and check the SessionStart hook and saved settings. Test v5.0.1 separately
to confirm it continues to select the signed Node asset.
