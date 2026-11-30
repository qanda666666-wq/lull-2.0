# Lull 2.0 — Audio Fix

This patch replaces `audio.js`, updates `main.js` and `i18n.js`, and keeps the flat root layout already used by the `qanda666666-wq/lull-2.0` GitHub repository.

## Upload
1. Open the `qanda666666-wq/lull-2.0` repository.
2. Replace the existing root-level `audio.js`, `main.js`, and `i18n.js` with the same-named files in this package.
3. Do not upload the `css/` or `js/` folders from the original archive. The repository currently uses root-level files.
4. Commit the changes directly to `main`.
5. Wait for GitHub Pages to redeploy, then hard-refresh the site.

## Test on Android
1. Open the published HTTPS site in Chrome.
2. Set the phone's **media** volume to a moderate level (not only ringtone volume).
3. Tap **Enter with sound**. A short confirmation tone and quiet ambient hum should start.
4. Tap the top Sound button to turn audio off/on.
5. Scroll beyond the middle of the page; a soft, irregular heartbeat layer should appear in the watched/final stages.

Audio is synthesized locally with Web Audio API after an explicit user gesture. The patch does not request microphone/camera access and does not download audio from a third-party server.
