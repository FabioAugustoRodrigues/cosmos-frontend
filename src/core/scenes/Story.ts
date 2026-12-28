import type { Stage } from '../ports/Stage';
import type { Condition, Line, SceneScript, Step } from './script';

/** Decides which scene happens and runs it step by step (RF50, RF53). */
export class Story {
  readonly #scenes: readonly SceneScript[];
  /** The scenes seen and the facts remembered. */
  readonly #happened = new Set<string>();
  #playing = false;
  #interacting = false;
  /** What a scene is waiting for the player to do. */
  #waiting: 'spot' | { id: string; happened: () => void } | undefined;

  constructor(scenes: readonly SceneScript[]) {
    this.#scenes = scenes;
  }

  /** Whether a scene is happening. The doors do not work until it ends (RN112). */
  get playing(): boolean {
    return this.#playing;
  }

  /** Whether the player controls Rember. During a scene, only when it waits for them (RN112). */
  get playerInControl(): boolean {
    return !this.#interacting && (!this.#playing || this.#waiting !== undefined);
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

  /** Whether something happens when Rember interacts with this person or object now. */
  canInteract(target: string, room: string): boolean {
    return this.#findInteraction(target, room) !== undefined;
  }

  /** Rember interacts with a person or an object. It can happen again (RF52, RN114). */
  async interact(target: string, room: string, stage: Stage): Promise<void> {
    const interaction = this.#findInteraction(target, room);
    if (interaction === undefined || !this.playerInControl) return;

    this.#interacting = true;
    try {
      await this.#play(interaction, room, stage);
      this.#happened.add(interaction.id);
    } finally {
      this.#interacting = false;
    }

    // The scene only continues when the whole interaction has ended.
    if (typeof this.#waiting === 'object' && this.hasHappened(this.#waiting.id)) {
      this.#waiting.happened();
      this.#waiting = undefined;
    }
  }

  #findInteraction(target: string, room: string): SceneScript | undefined {
    return this.#scenes.find(
      (scene) => scene.with === target && scene.room === room && this.#applies(scene),
    );
  }

  #nextScene(room: string): SceneScript | undefined {
    return this.#scenes.find(
      (scene) =>
        scene.with === undefined &&
        scene.room === room &&
        !this.hasHappened(scene.id) &&
        this.#applies(scene),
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
      else if (step.do === 'untilHappened') await this.#untilHappened(step.id);
      else if (step.do === 'until') {
        this.#waiting = 'spot';
        await stage.playerReaches(step.spot);
        this.#waiting = undefined;
      } else await perform(step, stage);
      if (step.do === 'go') current = step.room;
    }
    if (lines.length > 0) await stage.say(lines);

    return current;
  }

  async #untilHappened(id: string): Promise<void> {
    if (this.hasHappened(id)) return;
    await new Promise<void>((happened) => (this.#waiting = { id, happened }));
  }

  #applies({ if: needed = [], unless: avoided = [] }: Condition): boolean {
    return (
      needed.every((id) => this.hasHappened(id)) && !avoided.some((id) => this.hasHappened(id))
    );
  }
}

async function perform(
  step: Exclude<Step, { do: 'say' | 'remember' | 'until' | 'untilHappened' }>,
  stage: Stage,
): Promise<void> {
  switch (step.do) {
    case 'walk':
      return stage.walk(step.character, step.spot);
    case 'look':
      return stage.look(step.character, step.side);
    case 'pose':
      return stage.pose(step.character, step.pose);
    case 'hint':
      return stage.hint(step.text, step.action);
    case 'camera':
      return stage.moveCamera(step.character);
    case 'leave':
      return stage.leave(step.character);
    case 'end':
      return stage.end(step.text);
    case 'sound':
      return stage.playSound(step.sound);
    case 'show':
    case 'hide':
      return stage.show(step.names, step.do === 'show');
    case 'wait':
      return stage.wait(step.milliseconds);
    case 'go':
      return stage.go(step.room, step.entrance);
  }
}
