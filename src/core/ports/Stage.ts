import type { HintAction, LastingStep, Line, Side } from '../scenes/script';

/**
 * Port: who shows a scene. The core says what happens, and each promise ends when it has happened,
 * so that the next step can start.
 */
export interface Stage {
  /** Shows a conversation, until the player closes the last line. */
  say(lines: readonly Line[]): Promise<void>;
  /** Takes a character to a spot of the room. */
  walk(character: string, spot: string): Promise<void>;
  /** Puts a character in a spot of the room, at once. */
  place(character: string, spot: string): void;
  /** From then on the character goes with Rember, until another step moves them (RF59). */
  follow(character: string): void;
  /** The character carries a flame from then on, until leaving the room (RF59). */
  light(character: string): void;
  /** Turns a character to one side. */
  look(character: string, side: Side): void;
  /** Changes how a character is drawn, until leaving the room. Without a pose, returns to normal. */
  pose(character: string, pose?: string): void;
  /** Starts a sound, without waiting for it to end. */
  playSound(sound: string): void;
  /** Shows or hides layers of the room, such as light, or pieces of furniture. */
  show(names: readonly string[], visible: boolean): void;
  /** Shows a tutorial when the player can do the action, until they do it (RF54). */
  hint(text: string, action: HintAction): void;
  /** Moves the camera to a character, who it follows from then on, or to a spot. */
  moveCamera(target: string): Promise<void>;
  /** Takes a character out of the room. */
  leave(character: string): Promise<void>;
  /** Ends the game with a text on a dark screen. */
  end(text: string): Promise<void>;
  wait(milliseconds: number): Promise<void>;
  /** Gives the control to the player until Rember reaches a spot. */
  playerReaches(spot: string): Promise<void>;
  /** Leaves the room as after these steps, at once and without showing them (RF61). */
  restore(steps: readonly LastingStep[]): void;
  /** Takes Rember to another room. */
  go(room: string, entrance: string): Promise<void>;
}
