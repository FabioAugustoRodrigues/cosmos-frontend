/** Something someone says. */
export interface Line {
  /** ID of the character, which also gives the name, the portrait and the sound. */
  speaker: string;
  /** ID of the text. */
  text: string;
  /** Sung, and not spoken. */
  sung?: boolean;
}

/** Where a character looks, as drawn. */
export const SIDES = ['down', 'up', 'left', 'right'] as const;
export type Side = (typeof SIDES)[number];

/** What the player learns to do in a tutorial (RF54). */
export const HINT_ACTIONS = ['continue', 'walk', 'interact'] as const;
export type HintAction = (typeof HINT_ACTIONS)[number];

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
    | { do: 'look'; character: string; side: Side }
    /** Without a pose, the character returns to normal. */
    | { do: 'pose'; character: string; pose?: string }
    | { do: 'sound'; sound: string }
    /** Does not wait for the player. */
    | { do: 'hint'; text: string; action: HintAction }
    | { do: 'camera' | 'leave'; character: string }
    | { do: 'end'; text: string }
    /** The names of layers or of pieces of furniture. */
    | { do: 'show' | 'hide'; names: readonly string[] }
    | { do: 'wait'; milliseconds: number }
    | { do: 'until'; spot: string }
    /** Waits for the player to make something happen, through an interaction (RN54). */
    | { do: 'untilHappened'; id: string }
    | { do: 'go'; room: string; entrance: string }
    | { do: 'remember'; fact: string }
  );

/** The steps that change the room until Rember leaves it. */
export type LastingStep = Extract<
  Step,
  { do: 'walk' | 'look' | 'pose' | 'show' | 'hide' | 'leave' | 'camera' | 'hint' }
>;

/**
 * A scene, already checked by tools/scenes. It starts when Rember enters the room or, with "with",
 * when he interacts with someone or something there.
 */
export interface SceneScript extends Condition {
  id: string;
  room: string;
  /** ID of the person or object of the interaction (RF52). */
  with?: string;
  steps: readonly Step[];
}
