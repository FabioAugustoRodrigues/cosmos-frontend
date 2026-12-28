/** Port: how the core reads the content of the game. */
export interface ContentReader {
  /** The text with this ID, in the current language. Fails if the ID does not exist. */
  text(id: string): string;
}
