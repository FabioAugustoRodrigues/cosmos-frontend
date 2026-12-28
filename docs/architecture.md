# Architecture

The general architecture (core, ports and adapters) is in [`../../cosmos-docs/project.md`](../../cosmos-docs/project.md#2-architecture). This file describes how it is organized in this repository.

## Folders

| Path                 | What it has                                                               |
| -------------------- | ------------------------------------------------------------------------- |
| `index.html`         | The page that holds the game                                              |
| `src/main.ts`        | Starting point: creates the game                                          |
| `src/game/`          | Everything that uses Phaser: screen, scenes, controls, sound              |
| `src/game/scenes/`   | Phaser scenes                                                             |
| `src/game/screen.ts` | Base resolution and scale. It does not depend on Phaser                   |
| `src/game/rooms/`    | Rooms, doors, walking and collision. It does not depend on Phaser         |
| `src/core/`          | The rules of the game. It imports only its own files                      |
| `src/core/ports/`    | The ports: what the core asks from the outside                            |
| `src/adapters/`      | Who answers each port, one folder per port                                |
| `content/`           | The texts of the game, one folder per language ([content.md](content.md)) |
| `maps/`              | The rooms, made in Tiled ([maps.md](maps.md))                             |
| `tools/content/`     | The content checker and the conversion from YAML to JSON                  |
| `tools/maps/`        | The map checker and the preparation of the rooms for the game             |

## Core, ports and adapters

| Port            | Adapters                                                                       |
| --------------- | ------------------------------------------------------------------------------ |
| `ContentReader` | `JsonContentReader` (game and tests)                                           |
| `ProgressStore` | `MemoryProgressStore` (tests)                                                  |
| `EventSender`   | `MemoryEventSender` (tests), `SilentEventSender` (the MVP, ignores everything) |

The core receives its adapters from outside and never creates them.

Two checks keep the core independent (RNF01), and both run in `npm run lint`:

- **Imports:** `eslint.config.js` stops core files from importing packages, `src/game/` or `src/adapters/`.
- **Browser and network:** `tsconfig.core.json` checks the core without the browser types, so `window`, `localStorage` or `fetch` become errors.

Test files inside `src/core/` are outside both checks, because they need the test tools and the test adapters.

## Screen

The game always draws 640 × 360 pixels. `screen.ts` calculates the largest whole number of times this fits in the window, and Phaser enlarges the canvas by it. The page around the canvas is filled with graphite.

The calculation uses physical pixels, not CSS pixels. When the system enlarges the screen (125%, 150%), the zoom given to Phaser is not a whole number, but each game pixel still takes a whole number of physical pixels.

## Rooms

`tools/maps/mapsPlugin.ts` checks the maps and gives them to the game as the module `virtual:maps`. Each room arrives with its special points already read, so the game does not need to know the format of Tiled. `RoomScene` draws the room, moves Rember and changes rooms: a door fades the screen out and starts the scene again in the other room.

**Walking** (RF07): `Controls` reads the keys and `walking.ts` calculates the new position. The feet are a circle, and everything solid is a shape with corners. When the feet enter a shape, they are pushed out by the shortest way, which makes Rember slide along walls.

**In front and behind:** the depth of each piece of furniture and each person is the height of its base on the screen. The lower one is drawn last.

The figures of the people, and the marks and names over the special points, are temporary, until the art of item 2.6.
