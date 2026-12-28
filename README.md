# cosmos-frontend

[![CI](https://github.com/FabioAugustoRodrigues/cosmos-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/FabioAugustoRodrigues/cosmos-frontend/actions/workflows/ci.yml)

The game of **Cosmos**: Phaser with TypeScript, running in the browser.

What the game does, its rules and the roadmap are in [`cosmos-docs`](https://github.com/FabioAugustoRodrigues/cosmos-docs), which must be cloned next to this repository.

## Run

You need Node 22 (22.13 or newer) or Node 24.

```bash
npm install
npm run dev
```

Open the address shown in the terminal, normally http://localhost:5173.

## Commands

| Command           | What it does                                                  |
| ----------------- | ------------------------------------------------------------- |
| `npm run dev`     | Opens the game for development and reloads it on every change |
| `npm run test`    | Runs the automated tests                                      |
| `npm run content` | Checks the texts, the maps, the assets and the scenes         |
| `npm run lint`    | Checks common mistakes, formatting and types                  |
| `npm run fix`     | Fixes formatting and what can be fixed automatically          |
| `npm run build`   | Builds the final version in `dist/`                           |
| `npm run preview` | Serves the final version, after a build                       |

## Documentation

- [`docs/architecture.md`](docs/architecture.md): folders and how the parts connect
- [`docs/content.md`](docs/content.md): how to write the content of the game
- [`docs/scenes.md`](docs/scenes.md): how to write a scene
- [`docs/maps.md`](docs/maps.md): how to make and change rooms in Tiled
- [`docs/testing.md`](docs/testing.md): how to write tests
- [`docs/decisions.md`](docs/decisions.md): technical decisions and their reasons
- [`AGENTS.md`](AGENTS.md): mandatory conventions, for people and AI agents
