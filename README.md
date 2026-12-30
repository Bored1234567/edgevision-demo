# EdgeVision

EdgeVision is an original retro TV website inspired by the channel-flipping fun of cable99.live. It opens in a 90s video rental store with a CRT television. Every channel and movie is free, as are the standard rooms, including the 90s basement, and Streamer Mode. Extra supporter rooms are optional rewards for tipping.

## Run it

It's a static site with no build step. Serve the folder over HTTP, for example:

    python3 -m http.server 8080

Then open http://localhost:8080/. Opening index.html directly from disk also works, but browsers may limit saving there, and share links only work for other people once the site is hosted.

## Files

- index.html: page structure, remote, dialogs, and home screen metadata.
- styles.css: retro styling and responsive layouts for desktop, Android phones, and iPads.
- channels.js: the built-in channels and the two rooms, including each TV screen's position.
- app.js: playback, live-style scheduling, saving, custom channels, favorites, sharing, and streamer mode.
- manifest.webmanifest, sw.js, assets/icon-*.png, assets/apple-touch-icon.png: home screen support ("Add to Home screen" on Android, "Add to Home Screen" on iPad). All paths are relative, so the site works from a subdirectory.
- assets/room-*.webp: original room artwork.

## Features

- 33 built-in channels (02 to 34) with 198 YouTube videos, mostly official uploads. Channels 05 and 22 to 28 use NASA, ESA, NOAA, science, archive, or public-domain sources.
- Live-style playback: each channel follows a shared clock, so tuning in joins whatever is on at that moment.
- Custom channels from YouTube video or playlist links. A playlist is expanded into its videos the first time it plays, so it follows the live schedule too. Custom channels are numbered from 50 so they never collide with built-in numbers.
- Favorites, a channel guide with search, and sharing by link. "Just watch" on a shared channel keeps it for the current visit only and never saves it.
- Streamer Mode, with an OBS link that carries the brand, tagline, colors, background, room, and current channel, including a custom channel.
- Settings, backup download and restore, and reset. Everything is saved in the browser (IndexedDB and localStorage). There are no accounts.

## Known limitations

- Videos play through YouTube, Internet Archive, Wikimedia Commons, Dailymotion, and other public sources. A video can stop working later if it is removed or embedding is disabled.
- On the development computer, embedded YouTube videos sometimes stall or stop after seeking, including in plain YouTube embeds outside EdgeVision. Live-style scheduling is kept.
- A custom playlist channel follows the live schedule only after each of its videos has played once and its length is known.
- Share and OBS links only work for other people once the site is hosted online.
