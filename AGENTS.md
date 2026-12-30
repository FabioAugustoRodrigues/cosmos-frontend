# AGENTS.md

Mandatory conventions and commands of **cosmos-frontend**, for people and AI agents. `CLAUDE.md` only imports this file.

**How we work** (start of session, task cycle, roadmap, git): [`../cosmos-docs/instructions/workflow.md`](../cosmos-docs/instructions/workflow.md). **Language and writing rules:** [`../cosmos-docs/AGENTS.md`](../cosmos-docs/AGENTS.md). Both apply here. This file only adds what belongs to this repository.

**Stack:** Phaser 4, TypeScript, Vite, Vitest, ESLint, Prettier.

Before changing anything, read the specification of the system in [`../cosmos-docs/design/`](../cosmos-docs/design/) and the documentation in [`docs/`](docs/).

## Commands

```bash
npm run dev      # opens the game for development
npm run test     # automated tests
npm run content  # checks the texts, the maps, the assets and the scenes
npm run lint     # common mistakes, formatting and types
npm run fix      # fixes formatting and simple mistakes
npm run build    # final version in dist/
```

## Non-negotiable rules

1. **Phaser shows, the core decides.** Rules of the story and of progress go in `src/core/`, never in `src/game/` or `src/adapters/`. The core imports only its own files (RNF01) ([`../cosmos-docs/project.md`](../cosmos-docs/project.md#2-architecture)).
2. **No player text in the code.** It comes from the content files (RN50). Guides: [`docs/content.md`](docs/content.md) and [`docs/scenes.md`](docs/scenes.md).
3. **Every rule built has a test** with its ID at the start of the name: `it('RF90: ...')`. Guide: [`docs/testing.md`](docs/testing.md).
4. **Exact versions** in `package.json`. Check the license of a new package before adding it: only free licenses (MIT, Apache, BSD, ISC).
5. **Rooms are made in Tiled**, and a person checks each one before it enters the game (RN08). Guide: [`docs/maps.md`](docs/maps.md).
6. **No drawing without its sheet.** Before making or changing any image, map or visual object, read and follow the visual guide, including its checklist (RN106, RN107): [`../cosmos-docs/design/visual-guide.md`](../cosmos-docs/design/visual-guide.md).
7. **Everything the player does gets an answer.** Before planning or building a room, an object, a person, a menu or a scene, read and follow the game feel rules, including the checklist (RN139): [`../cosmos-docs/design/game-feel.md`](../cosmos-docs/design/game-feel.md).
8. **Colors come from the palette** in [`../cosmos-docs/design/art-and-sound.md`](../cosmos-docs/design/art-and-sound.md), through `src/game/colors.ts`.

## Before saying it is done

- `npm run test`, `npm run content`, `npm run lint` and `npm run build` pass
- The game was opened in the browser, when the item has something to see
- The checklist of the game feel was followed, when the item has something to see, hear or touch
- The files in `docs/` match the code
- After the push, GitHub Actions is green (`gh run watch`, or the _Actions_ tab)
