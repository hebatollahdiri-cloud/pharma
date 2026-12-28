# Chess coach

A chess game that teaches while you play: win/draw/loss chances before every move, the three best moves with reasons,
threat warnings, a grade after each move, and practice positions. No install and no server: open `index.html`.

- `engine.js` rules and search (runs in a Web Worker)
- `coach.js` winning chances, explanations, openings, practice positions
- `app.js`, `index.html` the board and coach panel
- Tests: `node engine.test.js`

The percentages are estimates from this engine's score, for two evenly matched club players.
