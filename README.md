# CineFlip

A mobile-first party game built with React, TypeScript, Vite, Tailwind CSS and Lucide. One player holds the phone against their forehead, facing the group. Friends act silently, explain a plot without the listed words, or alternate modes. No accounts, API keys or gameplay server are required.

## Run locally

Use a recent Node.js LTS and npm. Development was tested with Node 26.

```sh
npm install
npm run dev
```

Open the localhost URL printed by Vite. On desktop, touch controls are the default. Press ↑ for correct, ↓ to skip and Space to pause or resume. On phones, use the settings gear to choose motion, reverse direction, audio, vibration, reduced animation, or a 30, 60, 90 or 120 second timer. Preferences, the last valid filters, the previous completed deck and your high score stay in localStorage when available. Reloading discards an active game.

Choose **Let's Play**, an industry, genres, difficulty and mode. Genres match any selected value. If fewer than 30 titles match, broaden the filters. Each of three rounds has ten unique titles. Correct answers earn one point. Skips and movies left when time expires score zero. Open Advanced settings to change genres, duration, tilt sensitivity or audio. In tilt mode, allow motion access if prompted and hold still in landscape. The same player guesses all three rounds. Take a breather during each seven-second countdown. Hold still during the last three countdown beeps. Play resumes automatically once the phone is steady. The final score earns one of nine titles, from Popcorn Expert to Ultimate CineFlip Champion. Sharing includes the score, title and game link. Expand Round breakdown to see the individual scores. Review all movies or share the score.

## Implementation

- `src/game.ts` contains rules, filtering, Fisher–Yates shuffling, selection and the reducer. Mixed play alternates draws from both industries before shuffling each round. Fresh titles take priority when one pool only has recent entries. Performance deadlines determine expiry and the time held during pauses.
- `src/useMotionControls.ts` projects the device orientation onto the screen axes, smooths angle changes and calibrates using at least eight stable samples over 1.5 seconds. The game switches to gravity readings if orientation events are unavailable during calibration. A lost signal pauses active play. Calibration automatically starts the countdown. Hold a tilt for 120 ms to answer. Normal sensitivity uses 15°, High uses 11° and Low uses 22°. The next gesture requires a return within 7° of neutral and 600 ms of cooldown. Motion listeners run during practice and active play. Rotation and tab hiding can pause play.
- `src/main.tsx` connects the screens, Web Audio cues, optional vibration and local storage. Outfit and the original SVG mascot are bundled locally.
- `vite.config.ts` generates a manifest and Workbox service worker for production. After an online first load and worker activation, the shell, font, icons and both JSON files are available offline. Rebuilding generates updated asset revisions. Allow the worker to update online and reopen the app. Browser storage eviction can remove offline data.

## Catalogue and editing

The catalogue contains 112 Hindi films and 112 Hollywood films. Nine additions use manually selected title and year facts from [Plex](https://watch.plex.tv/en-GB). Each includes a sourceUrl. No Plex descriptions or media are bundled. Movie names, years and classifications were curated manually from general film knowledge and the examples in the brief. Plot and acting clues were written for this project. No external API, web scraper, posters, film clips, IMDb datasets or TMDB content were used. Difficulty and genre are editorial choices. Release years have not been independently checked against a source for every film. Verify them before publication, particularly where festival and theatrical years differ.

Edit `scripts/bollywood.txt` or `scripts/hollywood.txt`. Each line uses five pipe-separated fields in this order. An optional sixth field stores a Plex path relative to watch.plex.tv.

```text
Title|YYYY e Genre Genre|Opening clue/Second clue/Final clue|Action one,Action two,Action three|Extra forbidden term
```

Use e, m or h for Easy, Medium or Hard. See `src/game.ts` for genre spellings. Write three connected plot clues that form a short sentence together. Omit its final period. Avoid delimiter characters in fields. The local importer derives the ID, language, full plot, explanation clues and title ban. Rebuild both JSON files after edits. Direct JSON changes are overwritten.

```sh
node scripts/import-movies.mjs
npm run validate:movies
npm run test
npm run build
npx vite preview
```

Validation checks structure, bounds, duplicates, hint repetition and categories, then prints counts. It cannot verify historical facts or rights. Vitest covers selection, game transitions, deadlines and simulated motion. Build runs TypeScript checking before bundling. No separate lint configuration or environment variables are required.

For future imports, [Wikidata structured data](https://www.wikidata.org/wiki/Wikidata:Licensing) is a possible CC0 source. Retain provenance for any additions and review redistribution terms before including third-party data or artwork. Do not import restricted IMDb datasets, copy plot text or put provider secrets in Vite client variables. Retain applicable dependency and font licenses.

## Phone testing

Use a trusted HTTPS origin. Localhost works on the same device, but a phone visiting an HTTP LAN address may lack sensor and service worker access. For local network testing, run Vite behind a trusted development HTTPS proxy. Use a certificate trusted by the phone.

Fullscreen is requested on Start Game and retained through pauses and handoffs. If you leave fullscreen, open Pause and choose Enter fullscreen. If the browser blocks it, try launching the installed game from the Home Screen.

1. In iOS Safari and Android Chrome, open **How to Play** and try motion. Grant permission on request. Hold the screen upright in landscape facing away from you. Keep still until ready.
2. Test both landscape directions. Tip the screen slightly towards the ceiling for correct, return upright, then towards the floor to skip. Hold a tilt to check for duplicate answers. Use reverse tilt if necessary.
3. Deny permission and play with buttons. Check backgrounding, returning to portrait, resuming, automatic round transitions, sound, vibration and long titles.
4. Load the production preview online, wait for the worker and reload offline. Check installation through the browser menu or Add to Home Screen where supported.

Physical sensor axes, event frequency, fullscreen, orientation lock, vibration, audio and sharing depend on browser and device support. Touch controls remain available. Automated tests use synthetic inputs. The current catalogue supports every difficulty per industry with All Genres, though many individual genre combinations require widening.

## Static deployment

Build with `npm run build` and serve `dist/` at the root of an HTTPS site. Deploy the complete directory together, including the service worker and data. Allow revalidation of HTML and worker scripts.

- **Vercel** — Import the repository, choose Vite, set the build command to `npm run build` and output directory to `dist`.
- **Cloudflare Pages** — Connect the repository to a Pages project, set the same build command and output directory, and select a compatible Node version.

Neither target requires a backend, database or runtime credentials.

## Sharing CineFlip

Use [playcineflip.vercel.app](https://playcineflip.vercel.app/) as the public link. The old Vercel hostname redirects to the same path. The two addresses have separate browser storage, so personal bests and preferences do not transfer automatically. Reinstall a Home Screen shortcut from the new address if needed.

The static Open Graph and Twitter card tags in `index.html` point to `public/cineflip.png`. The 1200 × 630 preview uses the same artwork as the locally rendered score cards. To refresh the preview during development, open the local Vite app and run this in its browser console, then replace the PNG in public with the download.

```js
const { renderCard } = await import("/src/share.ts")
const link = document.createElement("a")
link.href = URL.createObjectURL(await renderCard())
link.download = "cineflip.png"
link.click()
```

Share Score sends an image and challenge text where supported, with text sharing and clipboard fallbacks. Save Score Image downloads a PNG. No player data is sent to a card generation service.
