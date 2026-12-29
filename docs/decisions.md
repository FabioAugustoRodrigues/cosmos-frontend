# Technical decisions

Each decision has a number that is never reused. When a decision changes, add a new one and mark the old one as replaced.

## 001: Scale only by whole numbers (2026-12-28)

Replaced in part by 010: the scale is still a whole number, but there is no border.

In pixel art, a scale such as 2.5 makes some pixels larger than others. The game grows only by whole numbers, with a border around it. The cost: in Full HD, it reaches 3 times only in full screen, and stays at 2 times in a normal browser window. Rule: RF90.

## 002: No Docker in the frontend (2026-12-28)

The game needs no database or server, only Node. Running it directly on the computer is simpler and faster. Docker stays in the backend.

## 003: TypeScript 6.0 (2026-12-28)

TypeScript 7 already exists, but `typescript-eslint` 8.77 only supports versions below 6.1. Move to 7 when it is supported.

## 004: Checks on GitHub Actions (2026-12-28)

Every push to `main` runs these jobs in parallel: `lint`, `content`, `test`, `build` and `audit`. Because we work directly on `main`, a failure is reported after the push and does not undo it. It must stop the publication of the game, when that exists (item 5.4). The audit covers only the packages that go into the game, because failures in development tools do not reach the player. Rule: RNF04.

## 005: Progress is loaded and saved asynchronously (2026-12-28)

The browser answers immediately, but the API will take time. The `ProgressStore` port is asynchronous from the start, so that connecting the backend does not change the core. Rule: RN60.

## 006: The content checker runs through Vite (2026-12-28)

The checker is written in TypeScript. The official Node 22 can run it directly, but the version installed by some Linux distributions cannot. `tools/content/run.js` asks Vite, which the project already uses, to run it. No extra package is needed.

## 007: Tilesets are separate files, joined when the game is built (2026-12-28)

Several rooms share the same tileset, so it stays in its own file and is changed in one place. Phaser only reads tilesets that are inside the map. `tools/maps` joins them when the game is built, and nobody needs to export the maps by hand. Rule: RF02.

## 008: Our own collision, with shapes (2026-12-28)

The physics engines of Phaser bring gravity, speed and bounce, which this game does not use. The simplest one also only knows upright rectangles and circles, and the walls of Rember's house are slanted. `walking.ts` solves it in one small file, tested without a browser. The solid shapes are drawn in Tiled instead of painted tile by tile, because painted tiles would turn a slanted wall into stairs. Rule: RF07.

## 009: The font is an image (2026-12-28)

The browser smooths the edges of normal fonts, which blurs pixel art and breaks RF90. The font is an image with every letter already drawn, so it is the same in every browser. The product owner chose Kodus Pixel, a serif font with a free license (SIL OFL 1.1). The license reserves the original name, so the converted version is called `dialogue`. The license file stays next to it and must be published with the game. A new letter must be added to the image, and the checker tells when one is missing.

## 010: The game shows more or less of the room to fill the window (2026-12-29)

The product owner wants the game to fill the window. Stretching the picture would bring back pixels of different sizes and blurred letters. Instead, `screen.ts` chooses the whole number that shows a height close to 360 pixels, and the rest of the window shows more of the room. The cost: each player sees a slightly different part of the room, and nothing can depend on being out of the screen. In a window with an unusual shape, much more of the room appears. Rule: RF90.
