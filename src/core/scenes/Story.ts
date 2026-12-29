import type { ProgressStore } from '../ports/ProgressStore';
import type { Stage } from '../ports/Stage';
import { type Progress, PROGRESS_VERSION, type SceneProgress } from '../progress';
import { applies, remembers, replay, waitOf } from './replay';
import type { Condition, Line, SceneScript, Step } from './script';

export interface Saving {
  store: ProgressStore;
  /** The game goes on, but the player should know. */
  onError: () => void;
}

/** Decides which scene happens, runs it step by step (RF50, RF53) and saves (RF60). */
export class Story {
  readonly #scenes: readonly SceneScript[];
  readonly #saving: Saving | undefined;
  /** Each save starts when the one before it ends, so that they never change order. */
  #lastSave = Promise.resolve();
  /** The scenes seen and the facts remembered, in order. */
  #happened = new Set<string>();
  #place = { room: '', entrance: '' };
  /** The scene that is happening, since its first wait. */
  #scene: { id: string; before: readonly string[]; until: string } | undefined;
  /** The scene to continue when Rember enters the room. */
  #resuming: { scene: SceneProgress; before: readonly string[] } | undefined;
  #playing = false;
  #interacting = false;
  /** What a scene is waiting for the player to do. */
  #waiting: 'spot' | { id: string; hear?: string; happened: () => void } | undefined;

  constructor(scenes: readonly SceneScript[], saving?: Saving) {
    this.#scenes = scenes;
    this.#saving = saving;
  }

  /** Prepares to continue from this progress, or to start a new game (RF61). */
  load(progress: Progress | null): void {
    const { happened: before = [], scene } = progress ?? {};
    this.#happened = new Set([...before, ...(scene?.happened ?? [])]);
    this.#resuming = scene === undefined ? undefined : { scene, before };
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
  async enter(room: string, stage: Stage, entrance = ''): Promise<void> {
    // A scene that changes rooms continues in the new one.
    if (this.#playing) return;

    this.#playing = true;
    this.#place = { room, entrance };
    try {
      const resumed = this.#resume(room, stage);
      let current = resumed === undefined ? room : await resumed;
      this.#save();
      let scene = this.#nextScene(current);

      while (scene !== undefined) {
        current = await this.#playScene(scene, current, stage);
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

  /** Whether the scene is waiting for the player to interact with this person or object (RN54). */
  isMandatory(target: string, room: string): boolean {
    const interaction = this.#findInteraction(target, room);
    if (interaction === undefined || typeof this.#waiting !== 'object') return false;

    const { id } = this.#waiting;
    return interaction.id === id || remembers(interaction, id);
  }

  /** The sound of what the player has to search for, while a scene waits for it (RN122). */
  get searching(): string | undefined {
    return typeof this.#waiting === 'object' ? this.#waiting.hear : undefined;
  }

  /** How many of the things that the scenes wait for the player already did (RF58). */
  get goalsReached(): number {
    const goals = this.#scenes.flatMap(({ steps }) =>
      steps.flatMap((step) => (step.do === 'untilHappened' ? [step.id] : [])),
    );
    return new Set(goals.filter((id) => this.hasHappened(id))).size;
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
    this.#save();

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

  /** Continues the scene that was saved, if there is one. Returns the room where it ends. */
  #resume(room: string, stage: Stage): Promise<string> | undefined {
    const saved = this.#resuming;
    this.#resuming = undefined;
    if (saved === undefined) return undefined;

    const scene = this.#scenes.find(({ id }) => id === saved.scene.id);
    const found = replay(this.#scenes, saved.before, saved.scene);
    // The game changed since then: the scene starts again.
    if (scene === undefined || found === undefined) return undefined;

    stage.restore(found.effects);
    return this.#playScene(scene, room, stage, { from: found.from, before: saved.before });
  }

  async #playScene(
    scene: SceneScript,
    room: string,
    stage: Stage,
    { from, before } = { from: 0, before: [...this.#happened] as readonly string[] },
  ): Promise<string> {
    try {
      const end = await this.#play(scene, room, stage, from, (until) => {
        this.#scene = { id: scene.id, before, until };
        this.#save();
      });
      this.#happened.add(scene.id);
      this.#scene = undefined;
      this.#save();
      return end;
    } finally {
      this.#scene = undefined;
    }
  }

  /** Saves by itself, without making the player wait (RN63). */
  #save(): void {
    if (this.#saving === undefined) return;
    const { store, onError } = this.#saving;

    const progress = this.#progress();
    this.#lastSave = this.#lastSave.then(() => store.save(progress)).catch(onError);
  }

  #progress(): Progress {
    const all = [...this.#happened];
    const now: Omit<Progress, 'happened' | 'scene'> = {
      version: PROGRESS_VERSION,
      savedAt: new Date().toISOString(),
      ...this.#place,
    };
    if (this.#scene === undefined) return { ...now, happened: all };

    const { id, before, until } = this.#scene;
    const happened = all.filter((entry) => !before.includes(entry));
    return { ...now, happened: before, scene: { id, until, happened } };
  }

  /** Returns the room where the scene ends. */
  async #play(
    scene: SceneScript,
    room: string,
    stage: Stage,
    from = 0,
    onWait: (until: string) => void = () => undefined,
  ): Promise<string> {
    let current = room;
    let lines: Line[] = [];

    for (const [i, step] of scene.steps.entries()) {
      if (i < from || !this.#applies(step)) continue;

      if (step.do === 'say') {
        lines.push(step.line);
        continue;
      }
      // Lines in a row are one conversation, and the box does not close between them.
      if (lines.length > 0) await stage.say(lines);
      lines = [];

      const until = waitOf(step);
      if (until !== undefined) onWait(until);

      if (step.do === 'remember') this.#happened.add(step.fact);
      else if (step.do === 'untilHappened') await this.#untilHappened(step);
      else if (step.do === 'until') {
        this.#waiting = 'spot';
        await stage.playerReaches(step.spot);
        this.#waiting = undefined;
      } else await perform(step, stage);
      if (step.do === 'go') {
        current = step.room;
        this.#place = { room: step.room, entrance: step.entrance };
      }
    }
    if (lines.length > 0) await stage.say(lines);

    return current;
  }

  async #untilHappened({ id, hear }: { id: string; hear?: string }): Promise<void> {
    if (this.hasHappened(id)) return;
    await new Promise<void>((happened) => {
      this.#waiting = { id, ...(hear === undefined ? {} : { hear }), happened };
    });
  }

  #applies(condition: Condition): boolean {
    return applies(condition, this.#happened);
  }
}

async function perform(
  step: Exclude<Step, { do: 'say' | 'remember' | 'until' | 'untilHappened' }>,
  stage: Stage,
): Promise<void> {
  switch (step.do) {
    case 'walk':
      return stage.walk(step.character, step.spot);
    case 'place':
      return stage.place(step.character, step.spot);
    case 'follow':
      return stage.follow(step.character);
    case 'light':
      return stage.light(step.character);
    case 'look':
      return stage.look(step.character, step.side);
    case 'pose':
      return stage.pose(step.character, step.pose);
    case 'hint':
      return stage.hint(step.text, step.action);
    case 'camera':
      return stage.moveCamera(step.target);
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
