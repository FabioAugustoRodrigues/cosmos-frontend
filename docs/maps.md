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

A layer hidden in Tiled (the eye in the _Layers_ panel) is also hidden in the game. Rember's house uses this for its light: `power_on` with `power_on_floor`, `dark` (everything off), `pitch_dark` (nothing can be seen) and `last_slit` (a single light of the column). The light of the candle is not a layer: it goes with who carries it ([scenes.md](scenes.md#steps)).

A hidden piece of furniture is also hidden, but its solid part still works. The scenes show and hide layers and pieces by their names ([scenes.md](scenes.md#steps)). The piece `candle` is an example: it disappears when Rember takes it.

## Layers

Layers lower in the panel are drawn first. The object layers must have these names, and `life` and `map` can be missing:

| Object layer | What it has                                                                                                                              |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `furniture`  | The loose pieces. A person whose feet are lower on the screen than the bottom of a piece appears in front of it, and otherwise behind it |
| `collision`  | What is solid and is not a loose piece, such as walls: rectangles (`R`) and polygons (`P`), not turned. Every room needs it              |
| `points`     | The special points                                                                                                                       |
| `life`       | What moves by itself ([Life](#life))                                                                                                     |

Tile layers below `furniture` in the panel stay behind people, and the ones above it stay in front.

`collision` and `life` are hidden in Rember's house, so that they do not cover the drawing. Click the eye to see them. Hidden or not, they always work.

The solid part of a piece is only its base on the floor. To change it, open the tileset `furniture` and use _View > Views and Toolbars > Tile Collision Editor_.

The village uses its own tilesets: `poeira_baixa_village` (the whole drawing, cut into tiles) and `village` (loose pieces, which people can walk behind: pots, benches, flutes, the hot plate, doors and the stretches of the guide rope). `power_on` has what the power lights: the windows, the slits and their light on the floor. `power_off` has the light of the stars on the edge of the ground, and is hidden until the blackout.

### What answers Rember

The **Class** of a piece, in the tileset, says what it does when Rember comes close (RN139). To change it, open the tileset, choose the piece and look at the _Properties_ panel.

| Class      | What it does                                                                        |
| ---------- | ----------------------------------------------------------------------------------- |
| `wobbles`  | A pot: it shakes on its base and knocks when he touches it. The smaller, the higher |
| `trembles` | A rope between two posts: it moves in the middle and stays still at both ends       |
| `sings`    | A flute: one note each time he passes                                               |

Each one does it once, and again only after he goes away. The distances are in `src/game/rooms/reactions.ts`.

## Special points

They are in the object layer `points`. Each one has a **Class** and a **Name**, in the _Properties_ panel:

| Class       | Shape     | Name                                                                     | Example              |
| ----------- | --------- | ------------------------------------------------------------------------ | -------------------- |
| `character` | Point     | ID of the character in the content                                       | `character_kipi`     |
| `object`    | Rectangle | What Rember can examine or pick up, starting with `item` or `object`     | `object_desk`        |
| `door`      | Rectangle | Room and entrance it leads to, separated by `/`                          | `rember_house/start` |
| `entrance`  | Point     | Where Rember appears when arriving. Unique in the room                   | `start`              |
| `spot`      | Rectangle | A place that the scenes use ([scenes.md](scenes.md)). Unique in the room | `kitchen`            |

What happens with each character and object is in a script ([scenes.md](scenes.md#interactions)). Draw the rectangle of an object down to the floor in front of it, because the distance is measured from Rember's feet.

To create one, choose the `points` layer and press `I` (point) or `R` (rectangle).

Rember goes through a door when the middle of the feet enters its rectangle, so keep every entrance outside the doors.

## Life

The object layer `life` says what moves by itself in the room (RF96). The movement is in `src/game/life/`.

The **Name** is the layer or the piece of furniture that the object goes with: it moves while that layer is showing and stops when a scene hides it (RN130). An object without a name never stops.

| Class        | Shape                | What it does                                                                                                                                                                                                                                             |
| ------------ | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `slit`       | Rectangle            | Its layer beats like a heart. When the layer is hidden, the slits go out one by one, in the order of the panel _Objects_                                                                                                                                 |
| `current`    | Line (`L`)           | A light that runs from the start to the end of the line                                                                                                                                                                                                  |
| `flame`      | Rectangle            | A flame that stays in one place, of this size, its light, and the shadows of the furniture and the people. Do not paint the flame in the tiles                                                                                                           |
| `dust`       | Rectangle            | Grains that shine while they float in the light                                                                                                                                                                                                          |
| `dial`       | Rectangle            | The needle of a radio, which trembles, and lies on the left without power                                                                                                                                                                                |
| `cloth`      | Rectangle            | A strip of cloth tied at the top left, which flaps in the wind and shakes when someone passes. The bottom of the rectangle is on the floor: people below it pass in front of the cloth, and people above it pass behind                                  |
| `passer`     | Rectangle            | A window with light. Sometimes the shadow of someone passes behind it                                                                                                                                                                                    |
| `hanging`    | Rectangle            | A cloth tied by the top side. It takes the first 60% of the height, and the bottom is on the floor                                                                                                                                                       |
| `screen`     | Rectangle            | A cloth tied to a post on each side, which fills with the wind. It takes the first 70% of the height, and the bottom is on the floor. The posts are a piece of furniture                                                                                 |
| `flag`       | Rectangle            | A large cloth on a mast, tied by the left side, with a light patch. It takes the first 32% of the height, and the bottom is on the floor. The mast is a piece of furniture                                                                               |
| `burrower`   | Point                | A little creature that lives in the dust. It looks at Rember, hides when he is close and comes back when he leaves. The point is where its body goes into the ground                                                                                     |
| `steam`      | Rectangle            | Steam that goes up from the bottom left and leans with the wind                                                                                                                                                                                          |
| `whirl`      | Rectangle            | Now and then, a small whirl of dust crosses it to the right                                                                                                                                                                                              |
| `soft_floor` | Polygon or rectangle | Dust on the floor: who walks there leaves footprints, and the wind covers them. Who floats leaves none                                                                                                                                                   |
| `wind`       | Polygon or rectangle | Dust that runs to the right, only inside the shape. To go around a house, the shape goes to the house, around it, and back                                                                                                                               |
| `sky`        | Rectangle            | An image of `maps/tiles/`, with a hole where the land is. It stays in front of the darkness and keeps its color. The name is `layer/image`, such as `power_off/poeira_baixa_sky_clear`. Larger than the room, because the camera shows what is around it |
| `star`       | Point                | A star that sometimes shines more                                                                                                                                                                                                                        |
| `color_loss` | Point                | While its layer shows, the room has no color (RN136). Whoever carries a flame has color around them                                                                                                                                                      |
| `sound`      | Point                | A file of `assets/sounds/` that repeats. The name is `layer/sound`, such as `power_on/column_hum`, or only the sound if it never stops                                                                                                                   |
| `music`      | Rectangle            | A file of `assets/music/` that repeats, whole inside the rectangle and weaker until 300 pixels from it (RN137). The name is `layer/music`, such as `power_on/house_string`, or only the music                                                            |

The parts of the same music, such as the string and the flute of the village, are separate files of the same length. They start together, so each one can come in and go out by itself.

To make a new kind of movement, such as snow:

1. Add its class to `LifePart` (`src/game/rooms/room.ts`), to the checker (`tools/maps/checkMaps.ts`) and to `maps/cosmos.tiled-project`.
2. Write how it moves with the time as a function without Phaser, with a test, next to `motion.ts`.
3. Draw it in `RoomLife.ts`, in whole pixels and with the colors of the palette.

A movement never has the name of a room in the code: the map says where it happens, so that any room can use it.

## The map that Rember draws

A place outside has the object layer `map` (RF144), which says what of its drawing Rember already knows. The drawing is `assets/maps/<room>.png`, 516 × 196 pixels, transparent, only with the ink. The paper is the same for every place, `assets/maps/paper.png`. A room without this layer has no map of its own.

| Class    | Shape     | Name and what it does                                                                                                 |
| -------- | --------- | --------------------------------------------------------------------------------------------------------------------- |
| `frame`  | Rectangle | No name. The part of the room that the whole drawing shows. It can be larger than the room. Only one                  |
| `area`   | Rectangle | Its own name, such as `square`. It is drawn when Rember walks through it. The areas cover the room and do not overlap |
| `home`   | Rectangle | The same as `area`, but drawn from the start, because Rember knows it by heart                                        |
| `view`   | Rectangle | The ID of a scene. What is far away, drawn only after that scene. It wins over the areas                              |
| `label`  | Point     | The ID of a text. The middle of the top of a name on the paper, shown with the area where it is                       |
| `inside` | Point     | Another room, such as `rember_house`. Where Rember appears on this map while he is there                              |

For a new place, make the drawing and this layer. The code does not change. The areas are saved with the name of the room, so changing the name of one empties that part of the map of who already played.

## Make a new room

1. _File > New > New Map_: orthogonal, layer format CSV, fixed size of at least 40 × 23 tiles, tiles of 16 × 16.
2. Save it in `maps/` as `.tmj` (JSON), with lowercase letters without accents, numbers and `_`.
3. Use the tilesets of `maps/tiles/`, without embedding them in the map.
4. Use only tile layers and object layers, each with its own name, as in [Layers](#layers). Draw the walls in `collision`.
5. Create the object layer `life` with what the sheet of the place says ([Life](#life), RN131). Someone still needs drawings that move ([content.md](content.md#characters)).

Rember is always in the middle of the screen (RF07), so the player also sees what is around the room. To continue the floor there, add the property `outside` to the map (_Map > Map Properties_), with an image such as `tiles/poeira_baixa_dust.png`. It repeats from the corner of the room, so the floor near the edges must be the same drawing. Without it, what is around the room is dark.

## Checker

`npm run content` also checks the maps, and shows the point and the tile of each problem. The same check stops the build and runs on GitHub Actions.

| Check                                                                                     | Rule  |
| ----------------------------------------------------------------------------------------- | ----- |
| Every character exists in the content. The objects are checked with the scenes            | RN07  |
| Every door leads to a room and an entrance that exist                                     | RN07  |
| Rooms of at least 40 × 23 tiles                                                           | RN09  |
| Tiles of 16 × 16                                                                          | RF90  |
| Format the game can show, and points with the right class and shape                       | RF02  |
| A `collision` layer that is not empty, with valid shapes                                  | RF07  |
| No character or entrance on something solid                                               | RF07  |
| People can walk to the middle of every spot                                               | RF50  |
| Every object of `life` has the right class and shape, and goes with something that exists | RN130 |
| Every map has its drawing, one frame, names that are not repeated and IDs that exist      | RF144 |
| No entrance on a door                                                                     | RF01  |

No check replaces a person looking at the map in Tiled (RN08).
