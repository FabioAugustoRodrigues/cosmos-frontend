# Technical decisions

Each decision has a number that is never reused. When a decision changes, add a new one and mark the old one as replaced.

## 001: Scale only by whole numbers (2026-12-28)

In pixel art, a scale such as 2.5 makes some pixels larger than others. The game grows only by whole numbers, with a border around it. The cost: in Full HD, it reaches 3 times only in full screen, and stays at 2 times in a normal browser window. Rule: RF90.

## 002: No Docker in the frontend (2026-12-28)

The game needs no database or server, only Node. Running it directly on the computer is simpler and faster. Docker stays in the backend.

## 003: TypeScript 6.0 (2026-12-28)

TypeScript 7 already exists, but `typescript-eslint` 8.77 only supports versions below 6.1. Move to 7 when it is supported.

## 004: Checks on GitHub Actions (2026-12-28)

Every push to `main` runs four jobs in parallel: `lint`, `test`, `build` and `audit`. Because we work directly on `main`, a failure is reported after the push and does not undo it. It must stop the publication of the game, when that exists (item 5.4). The audit covers only the packages that go into the game, because failures in development tools do not reach the player. Rule: RNF04.

## 005: Progress is loaded and saved asynchronously (2026-12-28)

The browser answers immediately, but the API will take time. The `ProgressStore` port is asynchronous from the start, so that connecting the backend does not change the core. Rule: RN60.
