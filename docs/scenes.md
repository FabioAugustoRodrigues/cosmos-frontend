# Scenes

A scene is a script: a list of steps that happen one after the other. The rules are in [`../../cosmos-docs/design/scenes.md`](../../cosmos-docs/design/scenes.md). This file is the source of truth for the format.

## Files

Each scene is a file in `scenes/`, and the name of the file is the ID of the scene. The scripts have no text: the lines are in `content/` ([content.md](content.md)), so translating the game does not change the scenes (RN111).

```yaml
# scenes/scene_example.yaml
room: rember_house
steps:
  - { until: kitchen, objective: objective_example_kitchen }
  - { say: scene_example_1, by: character_rember }
  - remember: fact_example_candle
  - { walk: character_rember, to: beside_bed }
```

The scene starts when Rember is in `room`, and happens only once in each game (RN110). When more than one can start, the first one in the order of the file names does, and the next ones follow.

## Steps

| Step                                                                  | What happens                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `say: <text ID>`, `by: <character ID>`                                | A line in the dialogue box. Lines in a row are one conversation. With `face: <face>`, uses the portrait `<character ID>_<face>.png`                                                                                                                                                                   |
| `sing: <song ID>`, `by: <character ID>`                               | A line that is sung: slower, with letters that move, and with `assets/songs/<song ID>.wav`                                                                                                                                                                                                            |
| `walk: <character ID>`, `to: <spot>`                                  | The person walks to the middle of the spot, around the furniture                                                                                                                                                                                                                                      |
| `place: <character ID>`, `at: <spot>`                                 | The person appears in the spot at once                                                                                                                                                                                                                                                                |
| `follow: <character ID>`                                              | The person goes with Rember, a little behind, until another step moves them (RF59). They do not block the way                                                                                                                                                                                         |
| `light: <character ID>`                                               | The person carries a flame until leaving the room: the light and the shadows go with them, and the rest is dark (RF59). Use it with `hide` for the layer that was dark, and with the pose that shows the candle                                                                                       |
| `shine: <character ID>`                                               | A soft light on the floor goes with the person until leaving the room, so that they are easy to see in a dark place                                                                                                                                                                                   |
| `send: <character ID>`, `to: <spot>`                                  | The person walks to the spot while the scene goes on, and returns to the normal pose. With `then: leave`, goes in there and disappears. A piece of furniture with the same name as the spot is the door, and rolls to the side                                                                        |
| `wander: <character ID>`, `to: <spot>`                                | The person walks between where they are and the spot, again and again, and stops when Rember is close                                                                                                                                                                                                 |
| `wind: <number>`                                                      | The strength of the wind until Rember leaves the room, from 0 to 3. The normal one is 1                                                                                                                                                                                                               |
| `look: <character ID>`, `to: <side>`                                  | The person turns `up`, `down`, `left` or `right`, such as to face who speaks after a walk                                                                                                                                                                                                             |
| `pose: <character ID>`, `as: <pose>`                                  | Changes the drawing to `assets/people/<character ID>_<pose>.png`. `as: normal` changes it back                                                                                                                                                                                                        |
| `sound: <name>`                                                       | Plays `assets/sounds/<name>.wav`, without waiting for it to end                                                                                                                                                                                                                                       |
| `show: <name>` or `hide: <name>`                                      | Shows or hides tile layers, such as light, or pieces of furniture, by name. Also accepts a list                                                                                                                                                                                                       |
| `hint: <text ID>`, `for: <action>`                                    | A tutorial (RF54). It appears when the player can do the action, `continue`, `walk`, `interact`, `menu` or `map`, and disappears for good when they do it, so another scene can repeat the same tutorial. The one of `menu` also disappears by itself after 6 seconds. The scene does not wait for it |
| `camera: <character ID>`                                              | The camera goes to this person and follows them from then on. With a spot, it goes there and stays                                                                                                                                                                                                    |
| `leave: <character ID>`                                               | The person disappears from the room                                                                                                                                                                                                                                                                   |
| `remove: <character ID>`                                              | The person is not in the room, from this moment. Also accepts a list, such as for a street that is empty when Rember arrives                                                                                                                                                                          |
| `end: <text ID>`                                                      | The screen gets dark and shows the text, and nothing else happens. Temporary, until the ship exists (item 3.1)                                                                                                                                                                                        |
| `wait: <milliseconds>`                                                | Nothing happens for this time                                                                                                                                                                                                                                                                         |
| `until: <spot>`, `objective: <text ID>`                               | The player controls Rember until he reaches the spot, which has the light and the star of a goal. In the other steps, he does not walk (RN112)                                                                                                                                                        |
| `until: <fact or scene ID>`, `objective: <text ID>`                   | The player controls Rember until an interaction makes it happen, such as `fact_example_candle`                                                                                                                                                                                                        |
| `search: <fact or scene ID>`, `hear: <sound>`, `objective: <text ID>` | The same, for what the player has to search for (RN122). The star only shows when Rember is near, and the sound repeats, louder when he is closer. After 45 seconds, the mark of the goal shows as a help                                                                                             |
| `go: <room>/<entrance>`                                               | Rember goes to another room, and the scene continues there                                                                                                                                                                                                                                            |
| `remember: <fact>`                                                    | Keeps that something happened. The name starts with `fact_`                                                                                                                                                                                                                                           |

A spot is a rectangle marked in Tiled ([maps.md](maps.md#special-points)). Layers and furniture return to how they are in Tiled, and poses to normal, when Rember leaves the room.

## Objectives

Every time a scene waits for the player, with `until` or `search`, it has an `objective`: the ID of a text in `content/<language>/objectives.yaml` that says what to do (RF140, RN144). The rules for the text are in [`../../cosmos-docs/design/objectives.md`](../../cosmos-docs/design/objectives.md).

- Each objective belongs to only one step in the whole game, because the save keeps the completed ones by ID.
- It is completed when the wait ends. The star of the sign lights up a little before, with the light on the floor.
- The menu counts as a **discovery** each person or object with an interaction that no scene waits for (RF143). Nothing needs to be written for this, except the name of the room, `room_<room ID>`, in `content/<language>/rooms.yaml`.
- The menu shows the last 4 completed objectives and the last 3 rooms. When the game has more than that, it needs a way to scroll.

## Interactions

A script with `with` starts when the player interacts with a person or an object of the room, instead of when Rember enters it:

```yaml
# scenes/scene_example_candle.yaml
room: rember_house
with: item_example_candle
unless: fact_example_candle
steps:
  - { say: scene_example_1, by: character_rember }
  - remember: fact_example_candle
```

- It can happen many times (RN114). To say something else later, write another script for the same person, with conditions. The first one that can happen, in the order of the file names, is used. A new script also brings the glint back, and the same script with other lines does not. That is why what Kípi says about the house is in files that end with `_kipi`.
- When no script can happen, the star does not appear.
- **Mandatory or optional** (RN54): an interaction is mandatory when a scene waits for it with `until`. The other ones are free while the scene waits.
- It cannot have `until`, `search`, `go` or `end`, because it can happen in the middle of a scene that is waiting.

### Secrets

With `secret: true`, next to `with`, the person or object has no glint and is not in the total of the discoveries (RN151). The map must give a sign of it (RN152).

```yaml
room: poeira_baixa_village
with: object_dark_house
secret: true
```

## Scenes of a spot

A script with `at` starts when Rember passes by a spot of the room while the player controls him, such as a place with a view:

```yaml
# scenes/scene_example_view.yaml
room: poeira_baixa_village
at: windows
steps:
  - { say: scene_example_4, by: character_kipi }
```

- It happens only once, also in the middle of a scene that is waiting. It is not a discovery.
- It cannot have `with`, `until`, `search`, `go` or `end`.
- It can also have no lines, such as to `send` people home when Rember passes.
- To make sure that everyone sees it, the spot goes from one side of the way to the other.

## The star

The star is always over what the scene waits for with `until`, and over the other ones when Rember can reach them, until he sees them (RN113). From farther away, everything not seen yet has a glint (RN126), except while the layer `dark` of the room shows. When it is seen, the glint turns into sparks (`src/game/FoundLight.ts`) and plays one of `found_1.wav` to `found_8.wav`, or `found_all.wav` when it was the last one of the room (RF145). To interact, Rember must be close and looking at the target. What the scene waits for also has a light on the floor, and doing it plays the next of the sounds `goal_1.wav` to `goal_6.wav` (RF58). The distance is in `src/game/rooms/reach.ts`.

## Conditions

`if` and `unless` accept facts and IDs of scenes already seen, one or a list. They work in a scene, next to `room`, and in any step:

```yaml
- { say: scene_example_2, by: character_kipi, if: fact_example_candle }
- { say: scene_example_3, by: character_kipi, unless: [scene_example_a, scene_example_b] }
```

With a list, `if` needs all of them, and `unless` needs none of them.

## Saving

The game saves at each `until` and `search`, after each interaction and at the end of each scene. Whoever closes the game in the middle continues from the last `until` that started, with the room as it was, or from the start of the scene when there was none. A long scene without `until` is lost when the player closes it.

- A scene cannot wait twice for the same thing, because the save would not know where it stopped.
- Changing the ID of a scene, of a fact or of an objective makes old saves forget it.

## Checker

`npm run content` shows the file and the line of each problem: a text, character, portrait, spot, layer, piece of furniture, pose, sound, room or entrance that does not exist, a step written in the wrong way, a wait without its own objective, a room without a name (RF143), and a condition that nothing makes happen (RF57). It also finds a person or object without interaction (RF52), except a person who takes part in a scene of the room, with steps such as `follow` or `send`, and a scene that would wait forever (RN54) or that waits twice for the same thing (RF61). The same check stops the build.
