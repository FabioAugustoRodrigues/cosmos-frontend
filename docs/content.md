# Content

Every text the player sees is in `content/`, one folder per language. The rules are in [`../../cosmos-docs/design/scenes.md`](../../cosmos-docs/design/scenes.md). This file is the source of truth for the format.

## Format

```yaml
# content/pt-BR/ui.yaml
ui_title: COSMOS
```

- Each line links an **ID** to a **text**. The IDs are in English and the texts in Portuguese.
- An ID has lowercase letters without accents, numbers and `_`, and starts with its type: `character`, `excerpt`, `item`, `objective`, `place`, `revelation`, `room`, `scene`, `song`, `statistic`, `symbol` or `ui`.
- An ID is unique in the whole language, not only in its file.
- Files can be separated as needed, also in subfolders. They end in `.yaml`.
- Use quotes when the text has `: ` or ` #`, starts with a symbol, or is only a number.

The scripts of the scenes are in another folder ([scenes.md](scenes.md)).

## Songs

The songs are in `content/songs.yaml`, outside the languages, because they are the same in all of them (RN56). Their IDs start with `song_`, and only the step `sing` uses them ([scenes.md](scenes.md#steps)). The sound of each one is `assets/songs/<song ID>.wav`. Without it, the song is silent. The current ones are temporary (P-23).

## Characters

The name of a character is the text of its ID, in `characters.yaml`. The rest is found by the name of the file, so adding or replacing one does not change the code (RN98):

| File                                 | What it is                                                                                 | Without it                          |
| ------------------------------------ | ------------------------------------------------------------------------------------------ | ----------------------------------- |
| `assets/people/character_<x>.png`    | The person in the room                                                                     | The checker shows an error          |
| `assets/portraits/character_<x>.png` | Portrait of 64 × 64 pixels. Another face is another file, such as `character_kipi_shy.png` | The text uses the whole box         |
| `assets/voices/character_<x>.wav`    | Sound of each letter, of up to 0.05 s                                                      | The lines of the character are mute |

The drawings of the maps are in `assets/maps/` ([maps.md](maps.md#the-map-that-rember-draws)). The other sounds of the game are in `assets/sounds/`. The steps of Rember are `step_dust_1` to `4`, on a `soft_floor`, and `step_floor_1` to `4`, on any other floor. The game never plays the same one twice in a row, and changes its speed and volume a little. The the music of each place is in `assets/music/`, in `.mp3` ([maps.md](maps.md#life)). Each music ends with some seconds of silence, so that nobody hears where it repeats.

An image in `assets/people/` has one of these formats. In all of them, the feet are 4 pixels above the bottom, in the middle.

| Who                     | Size                                | Drawings                                                                                                               |
| ----------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Walks                   | 160 × 192                           | Drawings of 32 × 48. Rows: down, up, left, right. Columns: standing, and the four moments of the walk                  |
| Two who carry something | 480 × 192                           | The same as who walks, with drawings of 96 × 48                                                                        |
| Is still                | 32 wide, any height                 | One. Someone sitting has empty space below, because the point on the map is on the floor, in front of the seat         |
| Floats                  | 32 × a number of drawings, 192 high | Drawings of 32 × 48. The rows are the same as for who walks. The columns play one after the other, all the time (RF59) |

Someone still can also have an image with `_idle` after the ID, such as `character_example_idle.png`, to breathe, blink and follow Rember with the eyes (RF96). It has 4 columns (looking to the left, ahead, to the right, and with the eyes closed) and 3 rows (breathing out, half and in), each with the size of the still drawing.

A pose can also be a single row of drawings of 32 × 48, which play from the first one and start again after the last. Each one shows for 0.11 s. Who floats and is not moving turns the eyes to Rember.

A pose, such as carrying a candle, is another image with its name after the ID: `character_rember_candle.png` ([scenes.md](scenes.md#steps)). What each character looks like is in the [visual guide](../../cosmos-docs/design/visual-guide.md#people).

The current sounds are temporary.

## How it reaches the game

When the game is built, `tools/content/contentPlugin.ts` checks the files and converts them to JSON. The code reads a text by its ID, through the `ContentReader` port. With `npm run dev`, the game reloads when a content file is saved.

## Checker

`npm run content` checks the texts, then the maps ([maps.md](maps.md)) then the files in `assets/` and then the scenes ([scenes.md](scenes.md)). It shows the file, the line and the reason of each problem. It runs on GitHub Actions. Problems in the texts, in the maps and in the scenes also stop the build.

| Check                                                  | Rule |
| ------------------------------------------------------ | ---- |
| Valid YAML, with no empty text                         | RF57 |
| Valid and unique IDs                                   | RN51 |
| No measures of time from Earth                         | RN52 |
| Portraits and sounds belong to a character that exists | RF51 |
| The font has every letter that the texts use           | RF51 |

The forbidden words are in `tools/content/forbiddenWords.ts`. "Segunda", "quarta", "quinta" and "sexta" alone are allowed, because they are also ordinal numbers, so "volto na segunda" is not caught.
