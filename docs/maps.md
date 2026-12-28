# Maps

Every room of the game is a map made in [Tiled](https://www.mapeditor.org/), a free editor (tested with version 1.12). The rules are in [`../../cosmos-docs/design/world.md`](../../cosmos-docs/design/world.md). This file is the source of truth for the format.

## Files

| Path                         | What it is                                                              |
| ---------------------------- | ----------------------------------------------------------------------- |
| `maps/cosmos.tiled-project`  | Opens everything in Tiled, with the classes of the special points ready |
| `maps/<room>.tmj`            | One room. The file name is the ID of the room                           |
| `maps/tiles/<name>.tsj`      | A tileset: how an image is cut into tiles                               |
| `maps/tiles/<name>.png`      | The image of the tileset                                                |
| `maps/tiles/placeholder.png` | Temporary tiles, until the art of item 2.6                              |

## Change a room

1. Run `npm run dev` and keep the game open in the browser.
2. In Tiled, use _File > Open File or Project_ and choose `maps/cosmos.tiled-project`. Open the room from the _Project_ panel.
3. In the _Layers_ panel, choose the layer to change, such as `floor`, `walls` or `furniture`.
4. To move furniture, press `R`, drag over it, press `Ctrl+X` and `Ctrl+V`, and click the new place. To paint, press `B` and click a tile in the _Tilesets_ panel. `E` is the eraser.
5. Save with `Ctrl+S`. The game reloads by itself.

A layer hidden in Tiled (the eye in the _Layers_ panel) is also hidden in the game. The test room uses this for its two lights: `power_on` and `power_off`, the blackout. Show only one of them at a time.

## Special points

They are in the object layer `points`. Each one has a **Class** and a **Name**, in the _Properties_ panel:

| Class       | Shape     | Name                                                        | Example            |
| ----------- | --------- | ----------------------------------------------------------- | ------------------ |
| `character` | Point     | ID of the character in the content                          | `character_seiva`  |
| `object`    | Rectangle | ID of the content it shows, starting with `item` or `scene` | `scene_test_table` |
| `door`      | Rectangle | Room and entrance it leads to, separated by `/`             | `test_room/start`  |
| `entrance`  | Point     | Where Rember appears when arriving. Unique in the room      | `start`            |

To create one, choose the `points` layer and press `I` (point) or `R` (rectangle).

The door of the test room leads to the same room, because there is no other one yet.

## Make a new room

1. _File > New > New Map_: orthogonal, layer format CSV, fixed size of at least 40 × 23 tiles, tiles of 16 × 16.
2. Save it in `maps/` as `.tmj` (JSON), with lowercase letters without accents, numbers and `_`.
3. Use the tilesets of `maps/tiles/`, without embedding them in the map.
4. Use only tile layers and object layers, each tile layer with its own name. Layers lower in the panel are drawn first.

The screen is 22.5 tiles high. In a room of exactly 23, it hides the top half of the first row, so put nothing important there.

## Checker

`npm run content` also checks the maps, and shows the point and the tile of each problem. The same check stops the build and runs on GitHub Actions.

| Check                                                               | Rule |
| ------------------------------------------------------------------- | ---- |
| Every character and object refers to an ID that exists              | RN07 |
| Every door leads to a room and an entrance that exist               | RN07 |
| Rooms of at least 40 × 23 tiles                                     | RN09 |
| Tiles of 16 × 16                                                    | RF90 |
| Format the game can show, and points with the right class and shape | RF02 |

No check replaces a person looking at the map in Tiled (RN08).
