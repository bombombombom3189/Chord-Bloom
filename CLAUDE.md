# Chord bloom

A colourful chord visualizer, songwriting, ear training, sight reading and rhythm app. One self-contained HTML page: vanilla JS, canvas, Web Audio, no dependencies.

## Files
- `theory.js`: chord engine (`Theory`): naming, spelling, voicing, scales, numerals, next-chord ideas.
- `app.js`: the interface. Look for the `// --- panel:` comments. `Drill` is Ear and Build, `Pulse` is Rhythm, `Time` maps key presses to the audio clock.
- `page.html`: markup, CSS, the "i" guide and the credits.
- `grand/ rhodes/ strings/ guitar/ pizz/`: mp3 samples, named by MIDI note.

These are the sources. Edit them directly.

## Build
`python3 build.py && python3 standalone.py`
- `build.py` makes `index.html`, which loads samples from the folders, so it needs a web server (`python3 -m http.server`).
- `standalone.py` makes `Chord bloom.html` with the samples inside. It opens from disk.
Never edit the two built files.

## Rules from the owner
- Update the "i" guide (`<dialog id="guide">`) with every change. Keep the credits.
- Change only what was asked.
- Chord names must be educationally accurate. Give other readings for ambiguous chords.
- Keep the coloured keyboard, 88 keys, circle of fifths as the default view, grand piano as the default sound.
- Do not pitch-shift the recordings to change tuning. Do not change a sound while fixing a bug.
- The first note must play the real sample. Drones stay steady.
- Notation is black on white and looks like real sheet music.

## Watch out
- The code is dense, with long lines. A `//` comment in the middle of a line swallows the rest: use `/* */`.
- `mod(x, n)` takes a second argument, so never write `.map(mod)` outside `Drill`, which has its own one-argument version.
- `app.js` shares one scope: check for name clashes.
- Settings are saved in localStorage under `chord-bloom-1` and checked by `tidy()`. New settings need a check there.
