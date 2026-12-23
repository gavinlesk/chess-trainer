# Chess Trainer

A Mac app for practising chess against a Stockfish bot, with a coach in the chat that points out mistakes and explains better moves.

## What's in it

**Learn**
- **Openings** – step through every opening line the bot uses, with a note on each move (development, gambits, trades). "Practice this line" jumps straight into playing it.
- **Endgames** – generate an endgame and watch the engine play the best moves for both sides.

**Practice**
- **Openings** – play an opening against the bot. Choose main lines, mixed, sharp lines (gambits and early trades) or rare lines.
- **Endgames** – drills such as king and queen against king, rook endgames and two bishops.
- **Random game** – start from a scenario partway into an opening, from a developed middlegame, or from a random endgame.
- **Puzzles** – Easy (2 moves), Intermediate (3–4 moves) and Hard (4–5 moves, always with at least one quiet move), all generated with Stockfish.

**Game review** – load a PGN, step through it with an engine evaluation, and play on from any move.

When you make a mistake, the coach offers **Explain** (why it's weaker, with a hint), **Redo** (take it back and try again) and **Best move** (highlights it and breaks down why it's best).

## Download and install

1. Open the [Releases](../../releases) page and download `Chess-Trainer-<version>.zip` from the latest release.
2. Unzip it and drag **Chess Trainer.app** into your Applications folder.
3. The first time, macOS will block the app because it isn't signed with an Apple Developer ID. Open it once, click **Done**, then go to **System Settings → Privacy & Security**, scroll down and click **Open Anyway**. After that it opens normally.

Requirements: macOS 13 or later on an Apple-silicon Mac (M1 or newer).

For a stronger engine that works offline, install Stockfish with [Homebrew](https://brew.sh) and reopen the app:

```bash
brew install stockfish
```

Without it, the app uses Stockfish 10 running in the app's web view, which needs an internet connection the first time.

## Feedback

Found a bug or have an idea? Open an issue on the [Issues](../../issues) page and describe what you did and what happened. A screenshot helps.

## Building from source

Needs Xcode or the Xcode command-line tools.

```bash
cd mac
./build.sh            # builds mac/dist/Chess Trainer.app
./build.sh --install  # also copies it to ~/Applications
```

The interface is a plain web page in `prototype/`. You can also run it in a browser:

```bash
python3 -m http.server 8765 --directory prototype
```

then open http://localhost:8765.

### Project layout

| Path | What it is |
|---|---|
| `prototype/` | The interface (HTML, CSS and JavaScript), shared by the browser version and the Mac app |
| `prototype/openings.js` | Opening lines the bot plays |
| `prototype/puzzles.js` | Puzzle bank (generated – don't edit by hand) |
| `mac/` | The Mac app: a Swift window around the interface, plus native Stockfish support |
| `tools/puzgen.html` | Puzzle generator: plays Stockfish games and keeps positions with a forced win |
| `tools/build_puzzles.js` | Checks the generated puzzles, sorts them into levels and writes `prototype/puzzles.js` |
| `tools/devserver.py` | Local server for the generator, which saves results to `tools/out/puzzles.json` |
| `tools/make_piece_styles.py` | Builds the wood, glass, marble and metal piece sets from the classic pieces |

## Credits

See [CREDITS.md](CREDITS.md) for the engine, libraries and piece designs this app uses.
