# Scenes

A scene is a script: a list of steps that happen one after the other. The rules are in [`../../cosmos-docs/design/scenes.md`](../../cosmos-docs/design/scenes.md). This file is the source of truth for the format.

## Files

Each scene is a file in `scenes/`, and the name of the file is the ID of the scene. The scripts have no text: the lines are in `content/` ([content.md](content.md)), so translating the game does not change the scenes (RN111).

```yaml
# scenes/scene_example.yaml
room: test_room
steps:
  - until: kitchen
  - { say: scene_example_1, by: character_rember }
  - remember: fact_example_candle
  - { walk: character_rember, to: beside_seiva }
```

The scene starts when Rember is in `room`, and happens only once in each game (RN110). When more than one can start, the first one in the order of the file names does, and the next ones follow.

## Steps

| Step                                   | What happens                                                                                       |
| -------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `say: <text ID>`, `by: <character ID>` | A line in the dialogue box. Lines in a row are one conversation                                    |
| `walk: <character ID>`, `to: <spot>`   | The person walks to the middle of the spot, around the furniture                                   |
| `sound: <name>`                        | Plays `assets/sounds/<name>.wav`, without waiting for it to end                                    |
| `show: <layer>` or `hide: <layer>`     | Shows or hides tile layers of the room, such as light. Also accepts a list                         |
| `wait: <milliseconds>`                 | Nothing happens for this time                                                                      |
| `until: <spot>`                        | The player controls Rember until he reaches the spot. In the other steps, he does not walk (RN112) |
| `go: <room>/<entrance>`                | Rember goes to another room, and the scene continues there                                         |
| `remember: <fact>`                     | Keeps that something happened. The name starts with `fact_`                                        |

A spot is a rectangle marked in Tiled ([maps.md](maps.md#special-points)). Layers changed by a scene return to how they are in Tiled when Rember leaves the room.

## Conditions

`if` and `unless` accept facts and IDs of scenes already seen, one or a list. They work in a scene, next to `room`, and in any step:

```yaml
- { say: scene_example_2, by: character_seiva, if: fact_example_candle }
- { say: scene_example_3, by: character_seiva, unless: [scene_example_a, scene_example_b] }
```

With a list, `if` needs all of them, and `unless` needs none of them.

What happened is kept only while the page is open, until item 2.8.

## Checker

`npm run content` shows the file and the line of each problem: a text, character, spot, layer, sound, room or entrance that does not exist, a step written in the wrong way, and a condition that nothing makes happen (RF57). The same check stops the build.
