/** Something someone says. */
export interface Line {
  /** ID of the character, which also gives the name, the portrait and the sound. */
  speaker: string;
  /** ID of the text. */
  text: string;
}

/** When something happens. The IDs are of scenes already seen and of facts remembered (RF53). */
export interface Condition {
  /** All of these must have happened. */
  if?: readonly string[];
  /** None of these can have happened. */
  unless?: readonly string[];
}

/** One step of a scene (RF50). The format of the files is in docs/scenes.md. */
export type Step = Condition &
  (
    | { do: 'say'; line: Line }
    | { do: 'walk'; character: string; spot: string }
    | { do: 'sound'; sound: string }
    | { do: 'show' | 'hide'; layers: readonly string[] }
    | { do: 'wait'; milliseconds: number }
    | { do: 'until'; spot: string }
    | { do: 'go'; room: string; entrance: string }
    | { do: 'remember'; fact: string }
  );

/** A scene, already checked by tools/scenes. */
export interface SceneScript extends Condition {
  id: string;
  /** The scene starts when Rember is in this room. */
  room: string;
  steps: readonly Step[];
}
