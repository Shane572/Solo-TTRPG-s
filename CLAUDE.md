# Solo RPG table

An offline Android tablet app for learning and playing **Ironsworn** alone. Plain HTML, CSS and JavaScript in `app/`, with no build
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

- The app is for **Ironsworn only**, at the owner's request. Do not add or suggest other games, and leave out the Delve expansion.
- The owner is new to the game, is learning to play by all the rules, and writes the story in a real notebook. Keep it simple.
  Writing in the app is optional (`S.write`, off by default). They also use their own PDFs, and like the layout as it is.
- Rules must match the official text in `app/data.js`. Never invent any. After changing `app/moves.js`, `app/game.js` or
  `app/assets.js`, run `node tools/test-rules.js` and `node tools/test-assets.js`.
- Moves, assets and oracles are CC BY 4.0. Foes, truths and regions are CC BY-NC-SA 4.0. Keep the credits in the app and the
  README. Never add payments or ads.
- The repo is public: no personal details, and no rulebook PDFs.
- The owner's tablet runs Android 12, and Android's own file picker has been missing or broken on it. Saving goes straight to
  Downloads through MediaStore; they use File Manager +. PDFs and backups can arrive by Share or Open with (`receive` in `MainActivity.java`).
  Do not make anything depend on the system picker.
- Saved stories belong to the address in `MainActivity.HOST` and the `sr:` localStorage keys. Changing either loses them.
- Every version must open. Test before pushing.

## Map

- `app/core.js`: saving, undo, dice (every roll goes through `dice()`), tables, journal, backup, shared UI helpers
- `app/app.js`: first screen with covers, updates banner, play screen, dice tray, sketchbook, PDF reader, wiring (`data-a="x"` calls `A.x`)
- `app/sheets.js`: adding PDFs, My PDFs, and filling in character sheet PDFs. PDFs live once in IndexedDB (`Books.list`,
  `kind: 'sheet'` for sheets); what is written on one belongs to the character, in `C.sheets`
- `app/pages.js`: `Pages`, the scrolling list of PDF pages used by the rulebook and by sheets. Draws only what is near the screen
- `app/data.js`: the official text, as `IW`. Made by `node tools/build-data.js` from `vendor-data/classic.json`. Do not edit it by hand
- `app/moves.js`: the rules. `RES` lists what each result lets you do, `PLUS` the built-in bonuses. The move being made is kept in
  `C.iw.turn`, and moves the rules say come next in `C.iw.due`, so nothing is lost if the app closes
- `app/assets.js`: what every asset does in play. `AID` has one short line per effect (the top of the file explains how to read them): it becomes
  a tick box before the roll and rewards after it. Also companions, asset rolls such as rituals (`asset/<id>/<ability>`), and what is
  in effect right now (`a.st`)
- `app/game.js`: making a character, the Now screen, the character sheet, vows, journeys, fights, foes and assets.
  `fit()` opens games from every earlier version (ids `book` and `ironsworn`). Games with other old ids are left in storage but not shown
- `app/oracle.js`: yes or no answers and the oracle tables
- `app/learn.js`: the lessons, the practice roll and the Moves screen
- `app/map.js`: the map of the Ironlands (`app/ironlands.jpg`, drawn by the owner), where its places are (`PLACES`), and moving and zooming it.
  Notes, own places and "we are here" belong to the character, in `C.map`. The id of a place must never change: notes hang on it
- `app/art.js`: the cover for a game that has no PDF
- `android/build.ps1`: builds the APK without Gradle, on Windows or Linux
- `tools/test-rules.js`: plays every move with fixed dice and checks the numbers
- `tools/test-assets.js`: compares every asset with its card, then plays every line at every result
- `tools/monkey.js`: random-tap stress test, pasted into the browser console

## Try it

Serve `app/` with `python -m http.server 8123 --directory app` and open it in a browser.
Build with `pwsh -File android/build.ps1 -Code 1`.
