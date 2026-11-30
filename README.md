# Lull 2.0 — 眠语

An interactive psychological-horror experience built with vanilla HTML, CSS and JavaScript. Designed for static hosting on GitHub Pages.

## Run locally

Because the project uses JavaScript modules, serve this folder with a local static server (for example, `python -m http.server 8000`) and open `http://localhost:8000`.

## Deploy to GitHub Pages

1. Upload the contents of this folder to the root of your GitHub repository.
2. In **Settings → Pages**, choose **Deploy from a branch**.
3. Select your default branch and `/ (root)`, then save.
4. Wait for GitHub Pages to publish the site.

## Features

- English / Simplified Chinese interface and story text.
- Scroll-led narrative progression and visual state transitions.
- Hidden archive interaction and multiple ending states.
- Optional synthesized ambient audio (off by default).
- Local-only progress memory via `localStorage`.
- Reduced-motion support and mobile navigation.
- No microphone, camera, account, or server-side data collection.

## Notes

The sleep-service copy and sleep report are fictional narrative devices, not real monitoring or medical services. The experience does not access microphone or camera. Audio starts only after an explicit user action.
