/** Something someone says. */
export interface Line {
  /** ID of the character, which also gives the name, the portrait and the sound. */
  speaker: string;
  /** ID of the text. */
  text: string;
  /** Sung, and not spoken. */
  sung?: boolean;
  /** Another expression in the portrait. Without it, the normal one. */
  face?: string;
}

/** Where a character looks, as drawn. */
export const SIDES = ['down', 'up', 'left', 'right'] as const;
export type Side = (typeof SIDES)[number];

/** What the player learns to do in a tutorial (RF54). */
export const HINT_ACTIONS = ['continue', 'walk', 'interact', 'menu', 'map'] as const;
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
    /** Puts a character in a spot at once. */
    | { do: 'place'; character: string; spot: string }
    /** The character goes with Rember from then on, until another step moves them (RF59). */
    | { do: 'follow'; character: string }
    /** The character carries a flame, and its light goes with them (RF59). */
    | { do: 'light'; character: string }
    /** A soft light on the floor goes with the character, until leaving the room. */
    | { do: 'shine'; character: string }
    /** Starts to walk to the spot while the scene goes on. With "leaves", goes in there. */
    | { do: 'send'; character: string; spot: string; leaves: boolean }
    /** Walks between here and the spot all the time, and stops when Rember is close. */
    | { do: 'wander'; character: string; spot: string }
    /** How strong the wind of the room is. The normal one is 1. */
    | { do: 'wind'; strength: number }
    | { do: 'look'; character: string; side: Side }
    /** Without a pose, the character returns to normal. */
    | { do: 'pose'; character: string; pose?: string }
    | { do: 'sound'; sound: string }
    /** Does not wait for the player. */
    | { do: 'hint'; text: string; action: HintAction }
    /** To a character, who it follows, or to a spot, where it stays. */
    | { do: 'camera'; target: string }
    | { do: 'leave'; character: string }
    /** They are not in the room, such as when it is empty from the start. */
    | { do: 'remove'; characters: readonly string[] }
    | { do: 'end'; text: string }
    /** The names of layers or of pieces of furniture. */
    | { do: 'show' | 'hide'; names: readonly string[] }
    | { do: 'wait'; milliseconds: number }
    | { do: 'until'; spot: string; objective?: string }
    /** Waits for the player to make something happen, through an interaction (RN54). */
    | {
        do: 'untilHappened';
        id: string;
        /** ID of the text that says what to do (RN144). */
        objective?: string;
        /** The player has to search for it, and hears this sound (RN122). */
        hear?: string;
      }
    | { do: 'go'; room: string; entrance: string }
    | { do: 'remember'; fact: string }
  );

/** The steps that change the room until Rember leaves it. */
export type LastingStep = Extract<
  Step,
  {
    do:
      | 'walk'
      | 'place'
      | 'follow'
      | 'light'
      | 'shine'
      | 'send'
      | 'wander'
      | 'wind'
      | 'look'
      | 'pose'
      | 'show'
      | 'hide'
      | 'leave'
      | 'remove'
      | 'camera'
      | 'hint';
  }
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
  /** The game never points at it. The player finds it alone (RN151). */
  secret?: boolean;
  /** Starts, only once, when Rember passes by this spot and the player controls him. */
  at?: string;
  steps: readonly Step[];
}
