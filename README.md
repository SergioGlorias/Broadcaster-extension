# Lichess Broadcaster Tools

Browser extension (Chrome and Firefox) to help the Lichess broadcast team.

## Features

- **Reset round** — ⟳ icon (*Reload*, ``) in the *Broadcast manager* header,
  right next to the gear. Asks for confirmation using Lichess's own dialog
  (`lichess.dialog.confirm`) and does the same as the "Reset this round" button on the
  round edit page (`POST /broadcast/round/{id}/reset`). Only shown to users who have
  access to the Broadcast manager (contributors).

## Technical notes

- The content script runs in the *MAIN world* (the page's context) so it can use
  `window.lichess.dialog.*` and other Lichess APIs. Requires **Chrome 111+** and **Firefox 128+**.
- `chrome.i18n` is not available in that context: UI texts follow the language chosen on
  Lichess (`<html lang>`). `_locales/` only translates the extension's name/description.
- Available icons: <https://lichess.org/assets/oops/font.html> (use `data-icon="\ueXXX"`).

## Install (development mode)

### Chrome / Edge / Brave
1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** → select this folder

### Firefox (128+)
1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…** → select `manifest.json`
   (stays active until Firefox is closed; a permanent install requires signing on addons.mozilla.org)

## Structure

```
manifest.json          Manifest V3 (shared by Chrome and Firefox)
src/content.js         Injects the button into the Broadcast manager (MAIN world)
src/content.css        Styles
_locales/              Translated name/description (en, pt_PT, pt_BR)
```

## Packaging

```sh
zip -r lichess-broadcaster-tools.zip manifest.json src _locales
```
