# Content

Every text the player sees is in `content/`, one folder per language. The rules are in [`../../cosmos-docs/design/scenes.md`](../../cosmos-docs/design/scenes.md). This file is the source of truth for the format.

## Format

```yaml
# content/pt-BR/ui.yaml
ui_title: COSMOS
```

- Each line links an **ID** to a **text**. The IDs are in English and the texts in Portuguese.
- An ID has lowercase letters without accents, numbers and `_`, and starts with its type: `character`, `excerpt`, `item`, `place`, `revelation`, `scene`, `statistic`, `symbol` or `ui`.
- An ID is unique in the whole language, not only in its file.
- Files can be separated as needed, also in subfolders. They end in `.yaml`.
- Use quotes when the text has `: ` or ` #`, starts with a symbol, or is only a number.

The format of the scenes is defined in item 2.4.

## How it reaches the game

When the game is built, `tools/content/contentPlugin.ts` checks the files and converts them to JSON. The code reads a text by its ID, through the `ContentReader` port. With `npm run dev`, the game reloads when a content file is saved.

## Checker

`npm run content` checks the texts and then the maps ([maps.md](maps.md)). It shows the file, the line and the reason of each problem. The same check stops the build and runs on GitHub Actions.

| Check                          | Rule |
| ------------------------------ | ---- |
| Valid YAML, with no empty text | RF57 |
| Valid and unique IDs           | RN51 |
| No measures of time from Earth | RN52 |

The forbidden words are in `tools/content/forbiddenWords.ts`. "Segunda", "quarta", "quinta" and "sexta" alone are allowed, because they are also ordinal numbers, so "volto na segunda" is not caught.
