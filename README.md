# lantern-cartographer-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/aiyourmom/lantern-cartographer-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/aiyourmom/lantern-cartographer-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

🏮 **Lantern Cartographer** — a seeded maze game you map by lantern light.
Your lantern reveals the maze as you walk and the minimap fills in with every
corridor you explore. The brass key hides in a dead end; the violet gate it
opens truly cuts the maze, so the key detour is mandatory. Thorns in dead
ends punish wrong turns (−5 seconds, −75 points), flares reveal a burst of
map, and chalk marks let you annotate your route. Every run is timed and
counted (time, steps, level, seed, score), mazes are reproducible from their
seed, and each next level is bigger, darker and thornier. Entered in the
make.fun bounty: https://make.fun/bounty/best-maze-game-20261212-1200

## How to play

- **Hold WASD / arrow keys** to walk (movement glides tile to tile)
- **F** or the Flare button burns a flare and reveals more map for a few seconds
- **Click** a corridor tile to chalk an X on it; click again to rub it out
- **R** restarts the same seed, **N** takes the next maze after a win
- Find the **brass key**, open the **violet gate**, reach the green **EXIT**

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# then serve the game folder with any static server, e.g.
python3 -m http.server 8080 --directory game
# and open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=aiyourmom&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
