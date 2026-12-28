import type { Line } from '../scenes/script';

/**
 * Port: who shows a scene. The core says what happens, and each promise ends when it has happened,
 * so that the next step can start.
 */
export interface Stage {
  /** Shows a conversation, until the player closes the last line. */
  say(lines: readonly Line[]): Promise<void>;
  /** Takes a character to a spot of the room. */
  walk(character: string, spot: string): Promise<void>;
  /** Starts a sound, without waiting for it to end. */
  playSound(sound: string): void;
  /** Shows or hides layers of the room, such as light. */
  showLayers(layers: readonly string[], visible: boolean): void;
  wait(milliseconds: number): Promise<void>;
  /** Gives the control to the player until Rember reaches a spot. */
  playerReaches(spot: string): Promise<void>;
  /** Takes Rember to another room. */
  go(room: string, entrance: string): Promise<void>;
}
