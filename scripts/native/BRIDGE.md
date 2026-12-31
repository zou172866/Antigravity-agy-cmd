# agy-cmd v4.1.0 → stable v5

This branch keeps the v4.1.0 source version and its two installer layouts.
The old panel looks up the latest stable release by exact asset name and
checks the legacy hooks before installation. The bridge therefore uses the
target version in the packaged metadata. Build fresh archives for each v5
release using the same source commit and a matching signed payload.

Prepare a disposable export of this commit with `git archive`. From that
export, use the signed v5 manifest and the matching official Node ZIP as inputs.

```sh
node scripts/native/prepare-bridge.mjs ../latest.json "../agy-cmd-node-v${VERSION}.zip"
node --test scripts/native/bridge.test.mjs
go test ./...
node scripts/native/bundle.mjs --out-dir ../native
node scripts/pack-release.mjs --out-dir ../portable
```

Check that each of the seven archives contains the original signed manifest,
the exact Node ZIP and the migration script in `sidecars/panel`. Publish the
legacy names on the matching stable release with separate checksums.
Keep the original Node archive, SHA256SUMS.txt and signed feed intact.

In the v4.1.0 panel, check for updates and choose Update now. Restart
Antigravity and open the panel. With Node.js 20+ and the host SDK available,
the bridge verifies the embedded v5 release and uses the existing installation
transaction to switch to v5. Without those prerequisites it keeps the bridge.
Verify the installed files against the rendered v5 release, reopen the panel
and check the SessionStart hook and saved settings. Test the previous v5 release separately
to confirm it continues to select the signed Node asset.
