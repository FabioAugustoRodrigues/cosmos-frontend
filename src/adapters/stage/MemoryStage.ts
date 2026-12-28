import type { Stage } from '../../core/ports/Stage';
import type { Line, Side } from '../../core/scenes/script';

/** Shows nothing and keeps a list of what happened, for tests. */
export class MemoryStage implements Stage {
  readonly events: string[] = [];

  async say(lines: readonly Line[]): Promise<void> {
    await this.#add('say', ...lines.map(({ text }) => text));
  }

  async walk(character: string, spot: string): Promise<void> {
    await this.#add('walk', character, spot);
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

  showLayers(layers: readonly string[], visible: boolean): void {
    void this.#add(visible ? 'show' : 'hide', ...layers);
  }

  async wait(milliseconds: number): Promise<void> {
    await this.#add('wait', String(milliseconds));
  }

  async playerReaches(spot: string): Promise<void> {
    await this.#add('until', spot);
  }

  async go(room: string, entrance: string): Promise<void> {
    await this.#add('go', room, entrance);
  }

  #add(...event: string[]): Promise<void> {
    this.events.push(event.join(' '));
    return Promise.resolve();
  }
}
