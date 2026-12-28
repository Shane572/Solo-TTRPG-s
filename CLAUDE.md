# Solo RPG table

An offline Android tablet app for solo tabletop RPGs. Plain HTML, CSS and JavaScript in `app/`, with no build
step, inside a small Java WebView wrapper in `android/`.

## How updates reach the tablet

- A push to `main` that touches `app/`, `android/` or the workflow runs `.github/workflows/build.yml`, which
  publishes release `build-N` with versionCode N. Changes to docs only do not make a version.
- The app checks this repo's `releases/latest` when it opens (`Updater.java`) and shows **Update available**.
- The repo must stay **public** for that check to work without a login.
- Every build is signed with the same key: the `SIGNING_KEY` Actions secret (base64), and the owner's local copy at
  `android/signing.keystore`, which is ignored by git. **Never commit, change or regenerate it.** A new key means
  the owner has to uninstall and loses every story.
- Never rename or delete the workflow file: build numbers would restart at 1 and tablets would stop seeing updates.

## Ground rules

- The owner is new to these games and wants **real published games**, not invented ones. Only build in games whose
  licence allows it, and credit them in the app and the README. Anything else goes through "Your own rulebook".
- Some Ironsworn content is non-commercial. Never add payments or ads.
- The repo is public: no personal details, and no rulebook PDFs.
- The owner's tablet runs Android 12, and Android's own file picker has been missing or broken on it. Saving goes straight to
  Downloads through MediaStore; they use File Manager +. PDFs and backups can arrive by Share or Open with (`receive` in `MainActivity.java`).
  Do not make anything depend on the system picker.
- Saved stories belong to the address in `MainActivity.HOST` and the `sr:` localStorage keys. Changing either loses them.
- Every version must open. Test before pushing.

## Map

- `app/core.js`: saving, undo, dice (every roll goes through `dice()`), tables, journal, backup, shared UI helpers
- `app/app.js`: shelf, updates banner, play screen, dice tray, sketchbook, PDF reader, wiring (`data-a="x"` calls `A.x`)
- `app/sheets.js`: adding PDFs, My PDFs, and filling in character sheet PDFs. PDFs live once in IndexedDB (`Books.list`,
  `kind: 'sheet'` for sheets); what is written on one belongs to the story, in `C.sheets`
- `app/games/*.js`: one file for each game, registered in `G`
- `app/data-ironsworn.js`: generated from `vendor-data/` by `node tools/build-data.js`. Do not edit it by hand.
- `android/build.ps1`: builds the APK without Gradle, on Windows or Linux
- `tools/monkey.js`: random-tap stress test, pasted into the browser console

## Try it

Serve `app/` with `python -m http.server 8123 --directory app` and open it in a browser.
Build with `pwsh -File android/build.ps1 -Code 1`.
