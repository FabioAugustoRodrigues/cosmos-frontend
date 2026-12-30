import type { Stage } from '../../core/ports/Stage';
import type { HintAction, LastingStep, Line, Side } from '../../core/scenes/script';

/** Shows nothing and keeps a list of what happened, for tests. */
export class MemoryStage implements Stage {
  readonly events: string[] = [];

  async say(lines: readonly Line[]): Promise<void> {
    await this.#add('say', ...lines.map(({ text }) => text));
  }

  async walk(character: string, spot: string): Promise<void> {
    await this.#add('walk', character, spot);
  }

  place(character: string, spot: string): void {
    void this.#add('place', character, spot);
  }

  follow(character: string): void {
    void this.#add('follow', character);
  }

  light(character: string): void {
    void this.#add('light', character);
  }

  shine(character: string): void {
    void this.#add('shine', character);
  }

  send(character: string, spot: string, leaves: boolean): void {
    void this.#add('send', character, spot, ...(leaves ? ['leaves'] : []));
  }

  wander(character: string, spot: string): void {
    void this.#add('wander', character, spot);
  }

  setWind(strength: number): void {
    void this.#add('wind', String(strength));
  }

  look(character: string, side: Side): void {
    void this.#add('look', character, side);
  }

  pose(character: string, pose = 'normal'): void {
    void this.#add('pose', character, pose);
  }

  playSound(sound: string): void {
    void this.#add('sound', sound);
  }

  show(names: readonly string[], visible: boolean): void {
    void this.#add(visible ? 'show' : 'hide', ...names);
  }

  hint(text: string, action: HintAction): void {
    void this.#add('hint', text, action);
  }

  async moveCamera(target: string): Promise<void> {
    await this.#add('camera', target);
  }

  async leave(character: string): Promise<void> {
    await this.#add('leave', character);
  }

  remove(characters: readonly string[]): void {
    void this.#add('remove', ...characters);
  }

  async end(text: string): Promise<void> {
    await this.#add('end', text);
  }

  async wait(milliseconds: number): Promise<void> {
    await this.#add('wait', String(milliseconds));
  }

  async playerReaches(spot: string): Promise<void> {
    await this.#add('until', spot);
  }

  restore(steps: readonly LastingStep[]): void {
    void this.#add('restore', ...steps.map((step) => step.do));
  }

  async go(room: string, entrance: string): Promise<void> {
    await this.#add('go', room, entrance);
  }

  #add(...event: string[]): Promise<void> {
    this.events.push(event.join(' '));
    return Promise.resolve();
  }
}
