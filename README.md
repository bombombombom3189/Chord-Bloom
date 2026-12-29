# Chord bloom

Play a chord, and the interface identifies it. Very synesthesia-friendly. You are able to customize which notes represent which colors.

![Fmaj9 on the circle of fifths](screenshots/main.png)

Every note gets its own colour, so every chord ends up with its own look. Hit some keys and it tells you what you played, why it's called that, and what else it could be.

## Get lost in it

Pick a chord and see where it could go next. Click one, and keep going.

![The Explore map](screenshots/explore.png)

If you find something good, the Write tab turns it into a progression.

## Practise with it

Name the chords while the music keeps moving.

![A finished ear training chart](screenshots/ear.png)

Tap along to a click that disappears on you, then find out how far you drifted.

![Sixteenths in the Rhythm tab](screenshots/rhythm.png)

Read real notation and answer on the piano.

![Sight reading](screenshots/sight-read.png)

There's also chord building, 251 scales, and a full chord library.

## Run it

Download [Chord.bloom.html](https://github.com/bombombombom3189/Chord-Bloom/releases/latest/download/Chord.bloom.html) and open it. That's the whole install.

Click the keys, use your computer keyboard, or plug in a MIDI piano. Press **i** if you get stuck.

To build it yourself:

```
python3 build.py
python3 standalone.py
```

No frameworks, no dependencies. The code is in `app.js`, `theory.js` and `page.html`.

## Credits

- Piano: [Salamander Grand](https://sfzinstruments.github.io/pianos/salamander) by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Rhodes: [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d) by Jeff Learman, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- Pads: modelled on [FluidR3 GM](https://github.com/gleitz/midi-js-soundfonts) by Frank Wen, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/us/)
- Strings: [VSCO 2 Community Edition](https://versilian-studios.com/vsco-community/) by Versilian Studios, CC0
- Guitar: [Spanish Classical Guitar](https://github.com/freepats/spanish-classical-guitar) from FreePats, CC0
- Music symbols: [Bravura](https://github.com/steinbergmedia/bravura) by Steinberg, [SIL OFL](https://openfontlicense.org)

The recordings were shortened and matched in level and tuning.

## Licence

The code is [MIT](LICENSE). The recordings and music symbols keep their own licences, listed above.
