# Edge5 Chess — Credits & licenses

Edge5 Chess v1.4 is a single-file web app (`Edge5-Chess.html`). Its own code, pieces, avatars and sounds are
original. The board art, app icon, trophy banner and streak badge in `assets/` (and `icon-*.png`), and the puzzle,
lesson, coach-tip and table-talk text, were generated for this project with Google Gemini and then reviewed,
resized/compressed and (for puzzles and lessons) checked with Stockfish 17 and python-chess. It loads two third-party libraries as **separate files** from `./vendor/`:

| Component | Version | License | File | Upstream source |
|---|---|---|---|---|
| Stockfish (JavaScript build "stockfish.js") | 10.0.2 | GNU GPL v3.0 | `vendor/stockfish.js` | https://github.com/nmrugg/stockfish.js (tag v10.0.2) · engine: https://github.com/official-stockfish/Stockfish |
| PeerJS | 1.5.5 | MIT | `vendor/peerjs.min.js` | https://github.com/peers/peerjs (tag v1.5.5) |

Full license texts: `vendor/LICENSE-stockfish-GPL-3.0.txt`, `vendor/LICENSE-peerjs-MIT.txt`
(copies in `LICENSES/`).

**Stockfish / GPL-3.0.** Stockfish is free software: you can redistribute it and/or modify it under the terms
of the GNU General Public License version 3. It comes with NO WARRANTY. `vendor/stockfish.js` is distributed
unmodified, exactly as published for stockfish.js 10.0.2 (SHA-256 recorded in `vendor-manifest.json`).
The complete corresponding source code is available at the upstream links above; if you received this app
and want the source, it is also available on request from whoever gave you the app.

**PeerJS / MIT.** Copyright (c) 2015 Michelle Bu and Eric Zhang, http://peerjs.com. Used for invite-code games.
Live games use the free public PeerJS signaling server and Google's public STUN servers only to connect two
devices directly; no game data is stored on any server.

No analytics, ads, accounts or tracking. Coins cannot be obtained with money.
