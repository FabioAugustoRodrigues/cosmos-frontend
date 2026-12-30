import type { ProgressStore } from '../ports/ProgressStore';
import type { Stage } from '../ports/Stage';
import { type Progress, PROGRESS_VERSION, type SceneProgress } from '../progress';
import { applies, isInteraction, objectiveOf, remembers, replay, waitOf } from './replay';
import type { Condition, Line, SceneScript, Step } from './script';

export interface Saving {
  store: ProgressStore;
  /** The game goes on, but the player should know. */
  onError: () => void;
}

/** The optional things of a room, and how many of them the player looked at (RF143). */
export interface Discoveries {
  room: string;
  seen: number;
  total: number;
  /** How many were found. How many there are is never told (RN151). */
  secrets: number;
}

/** Decides which scene happens, runs it step by step (RF50, RF53) and saves (RF60). */
export class Story {
  readonly #scenes: readonly SceneScript[];
  readonly #saving: Saving | undefined;
  /** Each save starts when the one before it ends, so that they never change order. */
  #lastSave = Promise.resolve();
  /** The scenes seen, the facts remembered and the objectives completed, in order. */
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
  /** The text that says what to do now (RF140). Only one at a time (RN140). */
  #objective: string | undefined;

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

  /** Whether something happens when Rember interacts with this now, or passes by this spot. */
  canInteract(target: string, room: string): boolean {
    return this.#findInteraction(target, room) !== undefined;
  }

  /** Whether something the player has not seen yet happens when Rember interacts with this now. */
  isNew(target: string, room: string): boolean {
    const interaction = this.#findInteraction(target, room);
    return interaction !== undefined && !this.hasHappened(interaction.id);
  }

  /** Whether the player has to find this alone, without a mark (RN151). */
  isSecret(target: string, room: string): boolean {
    return this.#scenes.some((s) => s.secret === true && s.with === target && s.room === room);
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

  /** What the player has to do now, while a scene waits for it (RF140). */
  get objective(): string | undefined {
    return this.#objective;
  }

  /** The objectives the player already completed, from the last to the first (RF142). */
  get completedObjectives(): string[] {
    const all = new Set(this.#scenes.flatMap(({ steps }) => steps.map(objectiveOf)));
    return [...this.#happened].filter((id) => all.has(id)).reverse();
  }

  /** The rooms where something happened, with the optional things of each one (RF143, RN145). */
  get discoveries(): Discoveries[] {
    const isKnown = (room: string) =>
      room === this.#place.room ||
      this.#scenes.some((scene) => scene.room === room && this.hasHappened(scene.id));

    return [...new Set(this.#scenes.map(({ room }) => room))].filter(isKnown).flatMap((room) => {
      const optional = this.#optionalIn(room);
      const seen = optional.filter((scenes) => scenes.some(({ id }) => this.hasHappened(id)));
      const isSecret = (scenes: SceneScript[]) => scenes.some(({ secret }) => secret === true);
      const secrets = seen.filter(isSecret).length;
      const total = optional.filter((scenes) => !isSecret(scenes)).length;
      return total + secrets === 0 ? [] : [{ room, seen: seen.length - secrets, total, secrets }];
    });
  }

  /** What the player already saw of the optional things of a room, without the secrets (RN157). */
  seenIn(room: string): string[] {
    const seen = this.#optionalIn(room).filter(
      (scenes) =>
        !scenes.some(({ secret }) => secret === true) &&
        scenes.some(({ id }) => this.hasHappened(id)),
    );
    return seen.flatMap(([scene]) => scene?.with ?? []);
  }

  /** Whether Rember already drew this part of the map of a room (RN155). */
  hasVisited(area: string, room: string): boolean {
    return this.hasHappened(areaId(area, room));
  }

  /** Rember walks through this part of the room, and draws it. Returns whether it is new. */
  visit(area: string, room: string): boolean {
    if (!this.playerInControl || this.hasVisited(area, room)) return false;

    this.#happened.add(areaId(area, room));
    this.#save();
    return true;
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

  /** The interactions of each person or object that no scene waits for. */
  #optionalIn(room: string): SceneScript[][] {
    const waits = this.#scenes.flatMap(({ steps }) => steps.map(waitOf));
    const isOptional = (scene: SceneScript) =>
      !waits.some((id) => id !== undefined && (id === scene.id || remembers(scene, id)));

    const byTarget = new Map<string, SceneScript[]>();
    for (const scene of this.#scenes) {
      if (scene.room !== room || scene.with === undefined) continue;
      byTarget.set(scene.with, [...(byTarget.get(scene.with) ?? []), scene]);
    }
    return [...byTarget.values()].filter((scenes) => scenes.every(isOptional));
  }

  #findInteraction(target: string, room: string): SceneScript | undefined {
    return this.#scenes.find(
      (scene) =>
        (scene.with === target || (scene.at === target && !this.hasHappened(scene.id))) &&
        scene.room === room &&
        this.#applies(scene),
    );
  }

  #nextScene(room: string): SceneScript | undefined {
    return this.#scenes.find(
      (scene) =>
        !isInteraction(scene) &&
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

      const objective = objectiveOf(step);
      this.#objective = objective ?? this.#objective;

      if (step.do === 'remember') this.#happened.add(step.fact);
      else if (step.do === 'untilHappened') await this.#untilHappened(step);
      else if (step.do === 'until') {
        this.#waiting = 'spot';
        await stage.playerReaches(step.spot);
        this.#waiting = undefined;
      } else await perform(step, stage);
      if (objective !== undefined) {
        this.#happened.add(objective);
        this.#objective = undefined;
      }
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

/** A part of the map, among what happened. */
function areaId(area: string, room: string): string {
  return `area_${room}_${area}`;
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
    case 'shine':
      return stage.shine(step.character);
    case 'send':
      return stage.send(step.character, step.spot, step.leaves);
    case 'wander':
      return stage.wander(step.character, step.spot);
    case 'wind':
      return stage.setWind(step.strength);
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
    case 'remove':
      return stage.remove(step.characters);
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
