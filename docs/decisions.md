# Technical decisions

Each decision has a number that is never reused. When a decision changes, add a new one and mark the old one as replaced.

## 001: Scale only by whole numbers (2026-12-28)

In pixel art, a scale such as 2.5 makes some pixels larger than others. The game grows only by whole numbers, with a border around it. The cost: in Full HD, it reaches 3 times only in full screen, and stays at 2 times in a normal browser window. Rule: RF90.

## 002: No Docker in the frontend (2026-12-28)

The game needs no database or server, only Node. Running it directly on the computer is simpler and faster. Docker stays in the backend.

## 003: TypeScript 6.0 (2026-12-28)

TypeScript 7 already exists, but `typescript-eslint` 8.77 only supports versions below 6.1. Move to 7 when it is supported.
