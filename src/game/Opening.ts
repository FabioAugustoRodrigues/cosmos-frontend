/** How long a box or a menu takes to come in and to go out, in milliseconds. */
const OPENS_IN = 130;
const CLOSES_IN = 90;
/** From how far it comes, in pixels. */
const FROM = 9;

/** The dialogue box and the menu come in and go out with a short movement (RN139). */
export class Opening {
  /** From 0, out of the screen, to 1, in its place. */
  #part = 0;
  #isClosing = true;

  get isOpen(): boolean {
    return this.#part === 1 && !this.#isClosing;
  }

  get isClosing(): boolean {
    return this.#isClosing;
  }

  get isClosed(): boolean {
    return this.#part === 0 && this.#isClosing;
  }

  /** A box that was still going out comes back from where it is. */
  open(): void {
    this.#isClosing = false;
  }

  close(): void {
    this.#isClosing = true;
  }

  update(milliseconds: number): void {
    const step = this.#isClosing ? -milliseconds / CLOSES_IN : milliseconds / OPENS_IN;
    this.#part = Math.max(0, Math.min(1, this.#part + step));
  }

  get alpha(): number {
    return this.#part;
  }

  /** How far the box is from its place. It slows down when it arrives. */
  get distance(): number {
    return Math.round((1 - this.#part) ** 2 * FROM);
  }
}
