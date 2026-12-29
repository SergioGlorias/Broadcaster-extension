# Lichess Broadcaster Tools

Browser extension (Chrome and Firefox) to help the Lichess broadcast team.

## Features

Round actions appear in a separate row below the Broadcast manager title and gear.

- **Round summary** — the Broadcast manager shows total, finished and ongoing games.
  A lone `Chapter 1` is a placeholder and counts as zero games.
  Games with `*` or no result count as ongoing. Counts follow the chapter list live,
  including hidden rows. While the chapter list is unavailable or empty, the summary
  uses the public games list, counting pinned boards once. If neither list provides
  results, it checks round previews once a minute while the browser tab is visible.

- **Time since last move** — click **Ongoing** to take a snapshot of unfinished games,
  sorted by longest wait first. Click a game to open it. Click **Ongoing** again to
  refresh. Each snapshot uses one queued round preview request. Missing timestamps
  appear last. The elapsed time can include normal thinking time. Lila tracks orphan
  boards separately by matching chapters against games received from the source.

- **Check for incomplete analyses** — the magnifying glass scans finished games on demand.
  It never requests analysis or changes annotations. The inline report links to games
  with missing, possibly incomplete or unverifiable analyses. A count of 72/80 means
  the main line had 72 half-moves at request time and now has 80. Matching lengths
  cannot rule out moves being replaced or gaps within the analysis.

- **Analyse finished games** — the microscope in the Broadcast manager asks for confirmation before checking all finished games in the round, including hidden chapters. It skips pending and completed computer analyses, preserves annotations and variations, and reports the number of requests sent. If a chapter disappears (404/410), the check continues and reports skipped checks. Network errors, rate limits and unexpected study or chapter IDs stop the batch. The server decides which requests to accept.

  Both actions show progress and a dismissible report below the round summary.
  A rate limit leaves partial results visible with a countdown.
  Both actions and the summary share a queue per tab. Study reads run one at a time
  with a one-second pause after each response. HTTP 429 stops the batch and pauses
  reads for at least 60 seconds, or longer if requested by `Retry-After`.
  Restart the batch manually after the cooldown.

- **Reset round** — ⟳ icon (*Reload*, `\ue078`) at the end of the round actions row. Asks for confirmation using Lichess's own dialog
  (`lichess.dialog.confirm`) and does the same as the "Reset this round" button on the
  round edit page (`POST /broadcast/round/{id}/reset`). Only shown to users who have
  access to the Broadcast manager (contributors).
- **Delete chapter** — 🗑 icon (*Trash*, `\ue04f`) on each chapter of the chapter list
  (`div.study-list`), next to the chapter gear. The confirmation dialog highlights the
  name of the chapter that will be deleted. Sends the same `deleteChapter` socket message
  as the "Delete chapter" button of the chapter edit form. Only shown to contributors.
- **Clear and re-analyse** — 🔬 icon (*Microscope*, `\ue01f`) on each chapter, for when
  the automatic broadcast analysis started at the wrong time and is incomplete. After a
  confirmation (with the chapter name highlighted) it runs, in order:
  1. `clearAnnotations` — deletes comments, glyphs **and the current computer analysis**
     (without this Lichess refuses a new analysis request);
  2. `clearVariations` — deletes side lines, keeps the main line;
  3. `requestAnalysis` — requests a new computer analysis.

  The messages are sent in order without waiting: Lichess runs every change of a study
  through one queue per study (`StudySequencer`), in arrival order, so the analysis
  request is only handled after the chapter has been cleared. Lichess only analyses chapters with more than 3 moves in the main line.

  While the game has no result yet (`<res>` shows `*`, or is missing) the button switches
  to the *LineGraph* icon (`\ue017`) and only runs steps 1–2 (clear, no analysis request).
  It switches back to the microscope as soon as a result appears.

  **Shift+click** on a finished game also runs only steps 1–2 (clear, no analysis request).
  While Shift is held, the icon of finished games switches to *LineGraph* to show this mode.
- **Selected chapter highlight** — the active chapter in the list gets a stronger
  background, a left accent bar and a bold name, so it is easy to spot.

## Technical notes

- The content script runs in the *MAIN world* (the page's context) so it can use
  `window.lichess.dialog.*` and other Lichess APIs. Requires **Chrome 111+** and **Firefox 140+** (142+ on Android).
- Socket messages (`deleteChapter`, `clearAnnotations`, ...) are sent through
  `lichess.pubsub.emit('socket.send', type, data)`, the page's own socket. Lichess exposes
  `lichess.pubsub` on broadcast pages to contributors only (lila commit `3aaef3f`).
- DOM code uses **cash** (`window.cash` / `window.$`), the jQuery-like library Lichess
  already loads on every page (`public/javascripts/vendor/cash.min.js`), so the extension
  ships no library of its own. Dialog texts are built with cash's `.text()`, so chapter
  names are always escaped.
- `chrome.i18n` is not available in that context: UI texts follow the language chosen on
  Lichess (`<html lang>`). `_locales/` only translates the extension's name/description.
- Available icons: <https://lichess.org/assets/oops/font.html> (use `data-icon="\ueXXX"`).

## Sites

The extension runs on broadcast pages (`/broadcast/*`) of:

- `lichess.org` — production
- `lichess.dev` — Lichess test server
- `preview.lichess.app` and any `*.preview.lichess.app` — preview deployments
  (in match patterns `*.preview.lichess.app` also matches `preview.lichess.app` itself)

## Install (development mode)

### Chrome / Edge / Brave
1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** → select this folder

### Firefox (140+)
1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…** → select `manifest.json`
   (stays active until Firefox is closed; a permanent install requires signing on addons.mozilla.org)

## Structure

```
manifest.json          Manifest V3 (shared by Chrome and Firefox)
src/common.js          Shared helpers (on top of cash): i18n, icons, Lichess dialogs, chapter list, DOM watcher
src/study-requests.js  Shared study request queue and rate limit handling
src/features/          Round summary, actions, inline reports and chapter tools
src/content.css        Styles
_locales/              Translated name/description (en, pt_PT, pt_BR)
```

## Packaging

```sh
rm -f lichess-broadcaster-tools.zip
zip -r lichess-broadcaster-tools.zip manifest.json src _locales icons
```

Lint the **zip**, not the project folder (otherwise `.git/` hooks are flagged as binary files):

```sh
npx addons-linter lichess-broadcaster-tools.zip
```

Firefox requires `browser_specific_settings.gecko.data_collection_permissions` for new
extensions. This extension collects no data, so it declares `"required": ["none"]`; that key
needs Firefox 140+ (Android 142+), hence the minimum versions in the manifest.
