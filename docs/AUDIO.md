# Sound

PALAX 0.18 replaces the computed sound with recordings made on Higgsfield (28 November 2026): a soundtrack, the sound effects and a voice for every line anyone says. This page records what was made, where it lives, how it is packed and what is still computed.

Nobody has listened to any of it yet. Every check so far is a measurement (length, level, where each clip starts, a speech-to-text pass over every line). The cast, the mix and each take are a suggestion until they have been heard and confirmed. Settings has SOUND TEST, MUSIC TEST and VOICE TEST for that, and SOUND SET: CLASSIC brings back the computed sound.

## What was generated

| | Model | Count | Notes |
|---|---|---|---|
| Music | `elevenlabs_music_v2_5` | 15 pieces, 18.9 minutes | prompts in `audio/music-prompts.json` |
| Effects | `mirelo_text_to_audio` | 78 takes of 43 sounds, plus 12 retakes | prompts in `audio/sfx-prompts.json` |
| Voices | `elevenlabs_v4` | 92 lines in 8 voices, 2 retakes | lines and acting notes in `audio/voice-lines.json` |

About 237 Higgsfield credits in all (music 165, effects 32, voices 40), of the 450 approved. In 0.27 the eight floor gun calls were added for 4.14 credits more (approved by Philip on 28 November 2026): four calls in each wingman's voice, and one retake of ANVIL's "Floor turrets dead ahead", whose first words were not clear. The first take is kept as `v091-take1.mp3`.

Every prompt asks for the same thing: a 1980s Japanese sci-fi anime OVA, analog and FM synthesizers, gated drums, no vocals in the music.

### Music

| Piece | Where it plays | Loop |
|---|---|---|
| `title` | title screen and every menu | 58 s |
| `brief` | mission briefing | 38 s |
| `themeA` | the prologue | 45 s |
| `themeB` | the fly-over before a mission | plays once |
| `titleHit` | under the mission card | plays once |
| `tuneKoran`, `tuneVelta`, `tuneDraxis`, `tuneNexus`, `tuneLyria` | flying each world | 40 to 77 s |
| `tuneBoss` | all five boss fights | 70 s |
| `results` | mission complete, after the fanfare | 33 s |
| `failed` | mission failed, after the jingle | 15 s |
| `win`, `lose` | the fanfare and the jingle themselves (packed with the effects) | once |

Each loop plays from the start of the file, and on reaching its end point jumps back to its start point. `scripts/build-audio.py` finds the two points (a place late in the piece that sounds like a place earlier on), cross-fades into the earlier material just before the end point, and copies what follows the start point in after it, so the jump lands on identical sound. The points it found are kept in `audio/loops.json`.

### Voices

The cast was chosen from each preset voice's own description and measured pitch, not by ear.

| Who | Voice | Lines |
|---|---|---|
| Nero | Andre | 36 |
| Narrator (prologue) | Alistair | 4 |
| Rixa | Vesper | 5 |
| Selaen | Sloane | 4 |
| Vorax | Gideon | 7 |
| The Lyria signal | Vlad, with echoes and a flutter added in the build | 4 |
| EMBER | Quinn | 18 |
| ANVIL | Harrison | 14 |

The words are the game's own text, written out in sentence case. Radio voices go through a band-pass and a little grit in the game (`voRadio` in `src/audio.ts`); the narrator is played clean. "Koran" is said the way the model reads the word.

## Where it lives

```
audio/originals/        every take as it came from Higgsfield (music, sfx, voice)
audio/levels.json       how loud each computed sound was, so its recording can match it
audio/voice-lines.json  the 92 lines: who, the words, the acting note, which pack
audio/loops.json        the loop points found for the music
scripts/build-audio.py  packs all of it
public/assets/palax/audio/   what the game loads (20 MP3 files, about 25 MB)
src/audio/recorded.json      the list: where every clip, line and loop is
src/audio/recorded.ts        reads the list
src/audio/lines.ts           every line anyone says, from the game's own text
```

`python3 -I scripts/build-audio.py` rebuilds everything; `sfx`, `voice` or `music` rebuilds one part; `music find` looks for the loop points again. It needs ffmpeg and numpy.

- **Effects** go into one file, `sfx.mp3` (45 sounds, 80 clips). Each take is trimmed to its attack, cut to about one and a half times the length of the sound it replaces, and set to that sound's loudness.
- **Voices** go into six files: one for each world and `voice-common.mp3` for what is said everywhere. A world's file is fetched when its mission starts.
- **Music** is one file a piece, fetched when it is first wanted. The title theme is fetched at the first press.
- Packed files open with a click a tenth of a second in. The game finds it after decoding and measures every clip from there, because browsers do not agree on how much silence an MP3 starts with.

## In the game

- `Audio.play(name)` plays a recorded take if there is one and the computed sound if not, so a missing or failed file is never silence.
- `Audio.music(name)` plays a recorded piece as soon as its file has arrived, and the computed tune if the file cannot be had. Three pieces are kept decoded at most. Music dips while someone is speaking.
- `Audio.say(who, lines)` speaks a line and returns its length. The radio box stays up at least that long.
- Radio lines queue: a second line waits for the first to finish (up to three waiting, dropped after nine seconds). A wingman's call for help, its thanks or loss, and Nero's line when the boss falls break in at once.
- The prologue is read by the narrator, a page at a time, and each page stays until it has been read.
- Settings: MUSIC, VOICES and the existing sound volume; SOUND SET RECORDED / CLASSIC; SOUND TEST, MUSIC TEST, VOICE TEST.

## Still computed

- The engine, wind and enemy motor loops, which change pitch with speed and distance.
- Everything, when SOUND SET is CLASSIC.
- The single-file copy of the game (`palax-first-flight.html` on its own, without its `assets` folder) has no recordings and plays the computed sound.

## Known weak spots

- `lockOn` is one short beep where two were asked for, and several interface blips are quieter than the sounds they replace.
- The loop points were chosen by measurement. A loop that can be heard turning over is fixed by deleting its entry in `audio/loops.json` and running `music find`, or by setting the two points by hand.
- The old pixel-style prologue (`?pixelmenus`) is not narrated.

## Licence

The recordings were generated on a paid Higgsfield plan. Check Higgsfield's terms for generated audio before the game is sold.

## Checks

`node scripts/e2e-sound.mjs <url>`: 17 checks. The list against the game (every effect, piece and line has its recording), the files decoded in a browser (clips start on their attack, lines sit where the list says, loops join), and the game playing them (menu music, Settings tests, narrated prologue, briefing, radio queue, voices off, results music).
