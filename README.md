# Castle Siege

Take turns pulling back on your phone like a slingshot, and knock the other castle down before yours falls. For 2 to 4 teams, or alone against a practice castle. The TV follows the boulder and each player's phone is the catapult.

Part of [Game Night](https://github.com/djamriska/game-night). It is all static files: no server code and no build step.

## Play
- **GitHub Pages:** in Settings, then Pages, choose "Deploy from a branch", `main` and `/ (root)`. Open the address it gives you on the TV computer.
- **From a laptop:** run `python3 -m http.server 8080` here and open `http://YOUR-WIFI-ADDRESS:8080`. Phones can't open `localhost`.

Keep the game tab in front on the TV computer, because the game runs inside it. Phones and laptop need internet. On GitHub Pages, phones can use their own cellular data. From a laptop, they need to be on the same wifi.

## Changing things
- Numbers such as timers and scoring: the `SETTINGS` block at the top of `game.js`.
- `game.js` is the rules, `show.js` is the TV picture, and `kit/` is the shared lobby and phone code (the same in every game).

Uses three.js, PeerJS and qrcode-generator, all MIT licensed.
