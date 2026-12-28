import type { Stage } from '../ports/Stage';
import type { Condition, Line, SceneScript, Step } from './script';

/** Decides which scene happens and runs it step by step (RF50, RF53). */
export class Story {
  readonly #scenes: readonly SceneScript[];
  /** The scenes seen and the facts remembered. */
  readonly #happened = new Set<string>();
  #playing = false;

  constructor(scenes: readonly SceneScript[]) {
    this.#scenes = scenes;
  }

  /** Whether a scene is happening. The player only controls Rember when it asks (RN112). */
  get playing(): boolean {
    return this.#playing;
  }

  hasHappened(id: string): boolean {
    return this.#happened.has(id);
  }

  /** Rember is in this room: plays the scenes that can happen now, each one only once (RN110). */
  async enter(room: string, stage: Stage): Promise<void> {
    // A scene that changes rooms continues in the new one.
    if (this.#playing) return;

    this.#playing = true;
    try {
      let current = room;
      let scene = this.#nextScene(current);

      while (scene !== undefined) {
        current = await this.#play(scene, current, stage);
        this.#happened.add(scene.id);
        scene = this.#nextScene(current);
      }
    } finally {
      this.#playing = false;
    }
  }

  #nextScene(room: string): SceneScript | undefined {
    return this.#scenes.find(
      (scene) => scene.room === room && !this.hasHappened(scene.id) && this.#applies(scene),
    );
  }

  /** Returns the room where the scene ends. */
  async #play(scene: SceneScript, room: string, stage: Stage): Promise<string> {
    let current = room;
    let lines: Line[] = [];

    for (const step of scene.steps) {
      if (!this.#applies(step)) continue;

      if (step.do === 'say') {
        lines.push(step.line);
        continue;
      }
      // Lines in a row are one conversation, and the box does not close between them.
      if (lines.length > 0) await stage.say(lines);
      lines = [];

      if (step.do === 'remember') this.#happened.add(step.fact);
      else await perform(step, stage);
      if (step.do === 'go') current = step.room;
    }
    if (lines.length > 0) await stage.say(lines);

    return current;
  }

  #applies({ if: needed = [], unless: avoided = [] }: Condition): boolean {
    return (
      needed.every((id) => this.hasHappened(id)) && !avoided.some((id) => this.hasHappened(id))
    );
  }
}

async function perform(
  step: Exclude<Step, { do: 'say' | 'remember' }>,
  stage: Stage,
): Promise<void> {
  switch (step.do) {
    case 'walk':
      return stage.walk(step.character, step.spot);
    case 'sound':
      return stage.playSound(step.sound);
    case 'show':
    case 'hide':
      return stage.showLayers(step.layers, step.do === 'show');
    case 'wait':
      return stage.wait(step.milliseconds);
    case 'until':
      return stage.playerReaches(step.spot);
    case 'go':
      return stage.go(step.room, step.entrance);
  }
}
