# Putting Slipknife online

This folder is everything a host needs.

One small program, `server/index.mjs`, does both jobs: it hands out the game and runs the matches. It needs Node 22.15 or newer and has nothing to install.

## Try it on your own computer

```
npm test
npm start
```

Then open http://localhost:8080. The home screen now has a "Play online" button. Open the page in a second window to play against yourself.

To play with someone on the same wifi, they open `http://<your computer's address>:8080`. Windows may ask you to allow Node through the firewall.

## When you want it online

Any host that runs a Docker container and allows WebSockets works. Two are already set up:

- **Render:** put this folder in a GitHub repository, then in Render choose New, Blueprint, and pick the repository. It reads `render.yaml`. It uses the free plan, which goes to sleep after 15 quiet minutes and takes about a minute to wake up.
- **Fly.io:** change the app name in `fly.toml`, then run `fly launch --copy-config` and `fly scale count 1`. Check the price there too.

Things to know:

- **Run one copy only.** Matches live in the memory of one server. Two copies would put friends with the same room code in different places.
- **Pick a region near the players.** It matters more than the size of the machine.
- **It must be https.** Both hosts above do this for you.
- **Restarting ends the matches being played.** Players are sent back to the home screen with a message.

## Settings (environment variables, all optional)

| Name | Default | What it does |
| --- | --- | --- |
| `PORT` | 8080 | Port to listen on |
| `HOST` | 0.0.0.0 | `127.0.0.1` keeps it to this computer |
| `MAX_ROOMS` | 24 | Most matches at once |
| `MAX_PER_IP` | 10 | Most connections from one address |
| `IP_HEADER` | none | Header where your host puts the visitor's real address. Without it, behind a host's proxy everyone can count as one address, so raise `MAX_PER_IP` |
| `ALLOWED_ORIGINS` | none | Other websites allowed to connect, separated by commas |

`/healthz` shows how many rooms and players there are.

## What works differently from the claude.ai copy

- Progress saves in each player's own browser. There are no accounts, so clearing the browser clears it. Profile, Move my profile gives a code that carries everything to another address or device.
- The server decides health, hits, ammo, scores and time, and refuses impossible movement. It does not stop someone from using an aim cheat.
- There is no chat. Names are cleaned of symbols, but there is no bad-word filter.

## Smooth aim for clips

Open your hosted game once with `?clips` at the end of the address. Settings then has a Clips section in that browser, and V turns it on and off in a match. It works against bots and in private rooms, and the game keeps it off in quick match. Anyone who knows the address can do the same, so keep it to yourself.

## If you change a map

Run `npm install` once, then `npm run maps`. The server keeps its own copy of the walls in `server/maps.json`, and the two must match.
