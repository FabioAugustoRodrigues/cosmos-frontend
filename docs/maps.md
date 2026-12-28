# Maps

Every room of the game is a map made in [Tiled](https://www.mapeditor.org/), a free editor (tested with version 1.12). The rules are in [`../../cosmos-docs/design/world.md`](../../cosmos-docs/design/world.md). This file is the source of truth for the format.

## Files

| Path                          | What it is                                                              |
| ----------------------------- | ----------------------------------------------------------------------- |
| `maps/cosmos.tiled-project`   | Opens everything in Tiled, with the classes of the special points ready |
| `maps/<room>.tmj`             | One room. The file name is the ID of the room                           |
| `maps/tiles/<name>.tsj`       | A tileset: how an image is cut into tiles                               |
| `maps/tiles/<name>.png`       | The image of the tileset                                                |
| `maps/tiles/poeira_baixa.png` | Floor, walls and light of Poeira Baixa                                  |
| `maps/tiles/furniture.tsj`    | The furniture: one image per piece, each with its solid part            |
| `maps/tiles/furniture/`       | The images of the furniture                                             |

## Change a room

1. Run `npm run dev` and keep the game open in the browser.
2. In Tiled, use _File > Open File or Project_ and choose `maps/cosmos.tiled-project`. Open the room from the _Project_ panel.
3. To move furniture, choose the `furniture` layer, press `S` and drag the piece. Its solid part goes with it. To add a piece, press `T`, click it in the `furniture` tileset and click the place.
4. To paint the floor or the walls, choose the layer, press `B` and click a tile in the _Tilesets_ panel. `E` is the eraser. When a wall changes, also change its shape in `collision`.
5. Save with `Ctrl+S`. The game reloads by itself.

A layer hidden in Tiled (the eye in the _Layers_ panel) is also hidden in the game. Seiva's house uses this for its light: `power_on` with `power_on_floor`, `dark` (everything off) and `candle_light`. Show only one of the three at a time.

A hidden piece of furniture is also hidden, but its solid part still works. The scenes show and hide layers and pieces by their names ([scenes.md](scenes.md#steps)). The candle is an example: `candle_in_kitchen` starts visible and `candle_beside_seiva` starts hidden.

## Layers

Layers lower in the panel are drawn first. The object layers must have these names:

| Object layer | What it has                                                                                                                              |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `furniture`  | The loose pieces. A person whose feet are lower on the screen than the bottom of a piece appears in front of it, and otherwise behind it |
| `collision`  | What is solid and is not a loose piece, such as walls: rectangles (`R`) and polygons (`P`), not turned. Every room needs it              |
| `points`     | The special points                                                                                                                       |

Tile layers below `furniture` in the panel stay behind people, and the ones above it stay in front.

`collision` is hidden in Seiva's house, so that it does not cover the drawing. Click its eye to see it. Hidden or not, it always works.

The solid part of a piece is only its base on the floor. To change it, open the tileset `furniture` and use _View > Views and Toolbars > Tile Collision Editor_.

## Special points

They are in the object layer `points`. Each one has a **Class** and a **Name**, in the _Properties_ panel:

| Class       | Shape     | Name                                                                     | Example             |
| ----------- | --------- | ------------------------------------------------------------------------ | ------------------- |
| `character` | Point     | ID of the character in the content                                       | `character_seiva`   |
| `object`    | Rectangle | What Rember can examine or pick up, starting with `item` or `object`     | `object_test_desk`  |
| `door`      | Rectangle | Room and entrance it leads to, separated by `/`                          | `seiva_house/start` |
| `entrance`  | Point     | Where Rember appears when arriving. Unique in the room                   | `start`             |
| `spot`      | Rectangle | A place that the scenes use ([scenes.md](scenes.md)). Unique in the room | `kitchen`           |

What happens with each character and object is in a script ([scenes.md](scenes.md#interactions)). Draw the rectangle of an object down to the floor in front of it, because the distance is measured from Rember's feet.

To create one, choose the `points` layer and press `I` (point) or `R` (rectangle).

Rember goes through a door when the middle of the feet enters its rectangle, so keep every entrance outside the doors. The door of Seiva's house leads to `test_room_2`, a small empty room that only exists to test doors.

## Make a new room

1. _File > New > New Map_: orthogonal, layer format CSV, fixed size of at least 40 × 23 tiles, tiles of 16 × 16.
2. Save it in `maps/` as `.tmj` (JSON), with lowercase letters without accents, numbers and `_`.
3. Use the tilesets of `maps/tiles/`, without embedding them in the map.
4. Use only tile layers and object layers, each with its own name, as in [Layers](#layers). Draw the walls in `collision`.

The screen is 22.5 tiles high. In a room of exactly 23, it hides the top half of the first row, so put nothing important there.

## Checker

`npm run content` also checks the maps, and shows the point and the tile of each problem. The same check stops the build and runs on GitHub Actions.

| Check                                                                          | Rule |
| ------------------------------------------------------------------------------ | ---- |
| Every character exists in the content. The objects are checked with the scenes | RN07 |
| Every door leads to a room and an entrance that exist                          | RN07 |
| Rooms of at least 40 × 23 tiles                                                | RN09 |
| Tiles of 16 × 16                                                               | RF90 |
| Format the game can show, and points with the right class and shape            | RF02 |
| A `collision` layer that is not empty, with valid shapes                       | RF07 |
| No character or entrance on something solid                                    | RF07 |
| People can walk to the middle of every spot                                    | RF50 |
| No entrance on a door                                                          | RF01 |

No check replaces a person looking at the map in Tiled (RN08).
