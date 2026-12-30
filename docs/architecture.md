# Architecture

The general architecture (core, ports and adapters) is in [`../../cosmos-docs/project.md`](../../cosmos-docs/project.md#2-architecture). This file describes how it is organized in this repository.

## Folders

| Path                   | What it has                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------- |
| `index.html`           | The page that holds the game                                                                            |
| `src/main.ts`          | Starting point: creates the game                                                                        |
| `src/game/`            | Everything that uses Phaser: screen, scenes, controls, sound                                            |
| `src/game/scenes/`     | Phaser scenes                                                                                           |
| `src/game/screen.ts`   | Base resolution and scale. It does not depend on Phaser                                                 |
| `src/game/rooms/`      | Rooms, doors, walking and collision. It does not depend on Phaser                                       |
| `src/game/dialogue/`   | Pages and pace of a conversation. It does not depend on Phaser                                          |
| `src/core/`            | The rules of the game. It imports only its own files                                                    |
| `src/core/scenes/`     | What happens in the story, and when                                                                     |
| `src/core/progress.ts` | What is saved, and its version                                                                          |
| `src/core/ports/`      | The ports: what the core asks from the outside                                                          |
| `src/adapters/`        | Who answers each port, one folder per port                                                              |
| `content/`             | The texts of the game, one folder per language ([content.md](content.md))                               |
| `assets/`              | Fonts, maps, people, portraits, music, songs and the other sounds ([content.md](content.md#characters)) |
| `scenes/`              | The scripts of the scenes ([scenes.md](scenes.md))                                                      |
| `maps/`                | The rooms, made in Tiled ([maps.md](maps.md))                                                           |
| `tools/content/`       | The content checker and the conversion from YAML to JSON                                                |
| `tools/assets/`        | The checker of `assets/`                                                                                |
| `tools/scenes/`        | The checker of the scenes and their preparation for the game                                            |
| `tools/maps/`          | The map checker and the preparation of the rooms for the game                                           |

## Core, ports and adapters

| Port            | Adapters                                                                       |
| --------------- | ------------------------------------------------------------------------------ |
| `ContentReader` | `JsonContentReader` (game and tests)                                           |
| `ProgressStore` | `BrowserProgressStore` (game), `MemoryProgressStore` (tests)                   |
| `EventSender`   | `MemoryEventSender` (tests), `SilentEventSender` (the MVP, ignores everything) |
| `Stage`         | `RoomScene` (game), `MemoryStage` (tests)                                      |

The core receives its adapters from outside and never creates them.

Two checks keep the core independent (RNF01), and both run in `npm run lint`:

- **Imports:** `eslint.config.js` stops core files from importing packages, `src/game/` or `src/adapters/`.
- **Browser and network:** `tsconfig.core.json` checks the core without the browser types, so `window`, `localStorage` or `fetch` become errors.

Test files inside `src/core/` are outside both checks, because they need the test tools and the test adapters.

## Screen

The game fills the whole window (RF90). `screen.ts` chooses how many times each pixel is enlarged, always a whole number, and how much of the game appears: about 640 × 360 pixels, never less than 640 wide or 288 high ([decision 010](decisions.md)).

The size changes with the window, so a scene never uses 640 × 360 as the size of the screen. It uses `this.scale.width` and `this.scale.height`, or places things in `onResize`, which runs at the start and at each change. The dialogue box keeps its size, so that the pages of a text are the same for everyone.

The calculation uses physical pixels, not CSS pixels. When the system enlarges the screen (125%, 150%), the zoom given to Phaser is not a whole number, but each game pixel still takes a whole number of physical pixels.

## Rooms

`tools/maps/mapsPlugin.ts` checks the maps and gives them to the game as the module `virtual:maps`. Each room arrives with its special points already read, so the game does not need to know the format of Tiled. `RoomScene` draws the room, moves Rember and changes rooms: a door fades the screen out and starts the scene again in the other room.

**Walking** (RF07): `Controls` reads the keys and `walking.ts` calculates the new position. The feet are a circle, and everything solid is a shape with corners. When the feet enter a shape, they are pushed out by the shortest way, which makes Rember slide along walls.

**In front and behind:** the depth of each piece of furniture and each person is the height of its base on the screen. The lower one is drawn last.

**Filters** (RF92): `filters.ts` puts light that spreads, dark corners and film grain over the room, and not over the dialogue box, so that the text stays sharp. The strength of each one is at the top of the file.

## Dialogue

`LoadingScene` loads what the whole game uses. `DialogueScene` shows the box over any other scene, which opens it with the lines and is told when they end. `pages.ts` separates the text into pages (RN58), `boxArea.ts` chooses the bottom or the top of the screen, and `Conversation.ts` decides which letters are visible and what the key does (RN59).

Every text uses the font in `assets/fonts/dialogue`, except the objective on the screen, which uses the small one in `assets/fonts/objective`, drawn for the game. Both are in the BMFont format: an image and a list of letters. To change it, replace both files ([decision 009](decisions.md)).

`OverlayScene` writes over the room: the sign of the objective (`ObjectiveSign.ts`), the star at the edge that shows the way (`EdgeStar.ts`, and `rooms/guide.ts` decides when), the tutorials and the text at the end. `hints.ts` decides which tutorial appears.

## Menu

After loading, `MenuScene` reads the progress and shows the menu. `menu.ts` decides which options exist and what each one does (RF61, RN66). A save in a room or an entrance that no longer exists counts as no save.

During the game, Esc opens `GameMenuScene` over the room, which is paused (RF142). It has one tab for the objectives, one for the map and one for the discoveries, in the list `TABS`. The key M opens it on the map, which `PlaceMapView.ts` draws with what `rooms/placeMap.ts` decides. `Story` knows the current objective, the completed ones and the discoveries, and the menu only shows them.

## Saving

`Story` saves by itself when Rember enters a room, when the player gets control during a scene, after each interaction and when a scene ends (RF60). A failure does not stop the game: `OverlayScene` shows a notice once.

- **What is saved** (`progress.ts`): the version of the format, the date and time, the room and the entrance, and the IDs of what happened, completed objectives included. In the middle of a scene, also its ID and the wait where it stopped.
- **How it continues** (`replay.ts`): the steps before that wait are read again without being shown, to find how the room was: light, furniture, places and poses. The stage receives all of it at once, in `restore`, and the scene goes on. If the scene changed and the wait no longer exists, the scene starts again.
- **Where** (`BrowserProgressStore`): two places in `localStorage`. Each save goes over the older one, so the previous save is still there if the last one is damaged (RNF07).

When the format changes, raise `PROGRESS_VERSION` and convert the older saves in `readProgress`. Another place to save, such as the API, only needs another adapter.

## Scenes

`Story`, in the core, chooses the scene that happens in a room and runs its steps ([scenes.md](scenes.md)). It asks the `Stage` port to show each one and waits for its promise. `RoomScene` is that stage: it is an adapter that stays in `src/game/`, because it is also the room.

The player interacts through `Story` too: `RoomScene` finds what is in reach (`rooms/reach.ts`), and `Story` decides whether something happens and whether the player is in control.

People who walk alone use `findPath`, in `rooms/path.ts`. If something closes the way, they stop as close as possible, so that a scene never gets stuck.
