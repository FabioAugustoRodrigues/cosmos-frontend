import { type GameObjects, Scene } from 'phaser';
import type { ContentReader } from '../../core/ports/ContentReader';
import type { Story } from '../../core/scenes/Story';
import { assetKey, FONT } from '../assets';
import {
  colorNumber,
  GRAPHITE,
  IVORY,
  LIGHT_SILVER,
  RUST,
  SILVER_GRAY,
  SMOKE_BLACK,
} from '../colors';
import { Controls } from '../Controls';
import { drawRow, ROW } from '../ObjectiveSign';
import { onResize } from '../onResize';
import { Opening } from '../Opening';
import { PlaceMapView } from '../PlaceMapView';
import { homeOf, placeAround, type PlaceShown } from '../rooms/placeMap';
import { centerOf, type Position, type Room } from '../rooms/room';
import { drawLargeStar, drawStar } from '../star';

/** It fits in the smallest screen of the game (screen.ts). */
const WIDTH = 540;
const HEIGHT = 238;
const PADDING = 16;
const TITLE_HEIGHT = 24;
const TAB_SPACE = 6;
const LINE = 24;
/** The last ones, as many as fit. */
const MOST_COMPLETED = 4;
const MOST_ROOMS = 3;

/** Each tab is the ID of its title. */
const TABS = ['ui_objectives', 'ui_map', 'ui_discoveries'] as const;
type Tab = (typeof TABS)[number];
const MAP_PLACE = { x: 12, y: 8 };
/** A discovery is marked above it. For a person, this far above the feet. */
const HEAD = 40;
const STAR_SPACE = 14;
const VOLUME = 0.22;
const PENCIL_VOLUME = 0.3;

export interface MenuSetup {
  /** Which tab opens first. */
  opens: Tab;
  room: string;
  /** Where Rember is, and the goal, if the player may see it (RN158). */
  feet: Position;
  goal: Position | undefined;
}

/** What the room knows when the menu closes. */
export interface MenuClosed {
  sawMap: boolean;
}

/** Over the room, which stops: what to do, what was done and what was found (RF142, RF143). */
export class GameMenuScene extends Scene {
  readonly #content: ContentReader;
  readonly #story: Story;
  readonly #rooms: Readonly<Record<string, Room>>;
  #setup!: MenuSetup;
  /** The map of where Rember is. Without one, there is no tab for it. */
  #place: PlaceShown | undefined;
  #map: PlaceMapView | undefined;
  #sawMap = false;
  /** What was on each map when the player last saw it, so that only the new part draws itself. */
  readonly #seen = new Map<string, ReadonlySet<string>>();
  #tabs: readonly Tab[] = TABS;
  #controls!: Controls;
  #tab = 0;
  /** What changes with the tab. */
  #panel!: GameObjects.Container;
  readonly #opening = new Opening();

  constructor(content: ContentReader, story: Story, rooms: Readonly<Record<string, Room>>) {
    super('game_menu');
    this.#content = content;
    this.#story = story;
    this.#rooms = rooms;
  }

  init(setup: MenuSetup): void {
    this.#setup = setup;
    this.#place = placeAround(this.#rooms, setup.room, setup.feet);
    this.#tabs = TABS.filter((tab) => tab !== 'ui_map' || this.#place !== undefined);
    this.#sawMap = false;
  }

  create(): void {
    this.#controls = new Controls(this);
    const shade = this.add
      .rectangle(0, 0, 1, 1, colorNumber(SMOKE_BLACK), 0.75)
      .setOrigin(0)
      .setScrollFactor(0);
    // Everything is placed from the corner of the panel, in the middle of the window.
    onResize(this, (width, height) => {
      shade.setSize(width, height);
      this.cameras.main.setScroll(
        -Math.round((width - WIDTH) / 2),
        -Math.round((height - HEIGHT + TITLE_HEIGHT) / 2),
      );
    });

    this.#panel = this.add.container();
    this.#open(Math.max(0, this.#tabs.indexOf(this.#setup.opens)));
    this.#opening.open();
    this.#show();
  }

  override update(_time: number, milliseconds: number): void {
    this.#opening.update(milliseconds);
    this.#map?.update(milliseconds);
    this.#show();
    if (this.#opening.isClosing) {
      if (!this.#opening.isClosed) return;
      const closed: MenuClosed = { sawMap: this.#sawMap };
      this.scene.resume('room', closed);
      this.scene.stop();
      return;
    }

    const tab = this.#tab + this.#controls.sideSteps();
    if (tab !== this.#tab && this.#tabs[tab] !== undefined) {
      this.#open(tab);
      this.#play('menu_tab');
    }

    const map = this.#tabs.indexOf('ui_map');
    const togglesMap = this.#controls.togglesMap() && map !== -1;
    if (togglesMap && this.#tab !== map) {
      this.#open(map);
      this.#play('menu_tab');
      return;
    }
    if (!this.#controls.togglesMenu() && !togglesMap) return;
    this.#play('menu_close');
    this.#opening.close();
  }

  /** The panel comes from a little below. */
  #show(): void {
    this.#panel.setY(this.#opening.distance);
    this.cameras.main.setAlpha(this.#opening.alpha);
  }

  #play(sound: string, volume = VOLUME): void {
    this.sound.play(assetKey('sounds', sound), { volume });
  }

  #open(tab: number): void {
    this.#tab = tab;
    this.#panel.removeAll(true);
    this.#map = undefined;
    this.#showFrame();
    if (this.#tabs[tab] === 'ui_objectives') this.#showObjectives();
    else if (this.#tabs[tab] === 'ui_map') this.#showMap();
    else this.#showDiscoveries();
  }

  #showFrame(): void {
    const frame = this.#draw();
    frame
      .fillStyle(colorNumber(LIGHT_SILVER))
      .fillRect(0, 0, WIDTH, HEIGHT)
      .fillStyle(colorNumber(GRAPHITE))
      .fillRect(1, 1, WIDTH - 2, HEIGHT - 2);

    let x = PADDING;
    this.#tabs.forEach((id, i) => {
      const isOpen = i === this.#tab;
      const title = this.#write(id, x + 10, 3 - TITLE_HEIGHT, isOpen ? IVORY : LIGHT_SILVER);
      const width = title.width + 20;
      // The open one has no line between it and the panel.
      frame
        .fillStyle(colorNumber(isOpen ? LIGHT_SILVER : SILVER_GRAY))
        .fillRect(x, -TITLE_HEIGHT, width, TITLE_HEIGHT)
        .fillStyle(colorNumber(isOpen ? GRAPHITE : SMOKE_BLACK))
        .fillRect(x + 1, 1 - TITLE_HEIGHT, width - 2, TITLE_HEIGHT - (isOpen ? 0 : 1));
      x += width + TAB_SPACE;
    });

    const bottom = HEIGHT - PADDING - 14;
    this.#write('ui_menu_tabs', PADDING, bottom, LIGHT_SILVER);
    const close = this.#write('ui_menu_close', 0, bottom, LIGHT_SILVER);
    close.setX(WIDTH - PADDING - close.width);
  }

  #showObjectives(): void {
    const { objective, completedObjectives } = this.#story;
    let y = PADDING - 6;

    if (objective !== undefined) {
      this.#write('ui_objectives_now', PADDING, y, LIGHT_SILVER);
      this.#showSign(objective, y + LINE, false);
      y += LINE + ROW.height + 10;
    }
    if (completedObjectives.length === 0) return;

    this.#write('ui_objectives_completed', PADDING, y, LIGHT_SILVER);
    completedObjectives.slice(0, MOST_COMPLETED).forEach((id, i) => {
      this.#showSign(id, y + LINE + i * (ROW.height + 4), true);
    });
  }

  #showSign(id: string, y: number, completed: boolean): void {
    const frame = this.#draw().setPosition(PADDING, y);
    const text = this.#write(id, PADDING + ROW.textX, y + 3, IVORY);
    drawRow(frame, text, completed, WIDTH - PADDING * 2);
    if (completed) {
      const star = drawLargeStar(this, IVORY, 6);
      this.#panel.add(star.setPosition(PADDING + ROW.markX, y + ROW.height / 2));
    }
  }

  /** What Rember drew until now, where he is and the goal (RF144). */
  #showMap(): void {
    const place = this.#place;
    if (place === undefined) return;

    const { room, map } = place;
    const known = new Set([
      ...homeOf(map),
      ...map.areas.map(({ name }) => name).filter((name) => this.#story.hasVisited(name, room)),
      ...map.views.map(({ scene }) => scene).filter((scene) => this.#story.hasHappened(scene)),
    ]);
    const seen = new Set(this.#story.seenIn(room));
    const found = (this.#rooms[room]?.points ?? []).flatMap((point) =>
      'contentId' in point && seen.has(point.contentId)
        ? [{ x: centerOf(point).x, y: point.type === 'character' ? point.y - HEAD : point.y }]
        : [],
    );
    // The goal is in a room inside this place, so it is where Rember is on the map.
    const goal = this.#setup.goal && (place.isInside ? place.at : this.#setup.goal);
    const before = this.#seen.get(room) ?? new Set(homeOf(map));
    this.#map = new PlaceMapView(this, this.#content, { place, known, before, found, goal });
    this.#panel.add(this.#map.all.setPosition(MAP_PLACE.x, MAP_PLACE.y));
    if (this.#map.hasNews) this.#play('map_draw', PENCIL_VOLUME);
    this.#seen.set(room, known);
    this.#sawMap = true;
  }

  #showDiscoveries(): void {
    this.#story.discoveries.slice(-MOST_ROOMS).forEach(({ room, seen, total, secrets }, i) => {
      const y = PADDING - 4 + i * (LINE * 2 + 6);
      this.#write(`room_${room}`, PADDING, y, IVORY);
      const count = this.#content
        .text('ui_discoveries_count')
        .replace('#', String(seen))
        .replace('#', String(total));
      const number = this.#add(count, 0, y, IVORY);
      number.setX(WIDTH - PADDING - number.width);

      for (let n = 0; n < total; n++) {
        const x = PADDING + 5 + n * STAR_SPACE;
        const star = drawStar(this, n < seen ? IVORY : SILVER_GRAY);
        this.#panel.add(star.setPosition(x, y + LINE + 8));
      }
      if (secrets > 0) this.#showSecrets(secrets, y + LINE);
    });
  }

  /** Only the ones found, so that nobody knows whether there are more (RN151). */
  #showSecrets(found: number, y: number): void {
    const start = WIDTH - PADDING - found * STAR_SPACE;
    for (let n = 0; n < found; n++) {
      this.#panel.add(drawStar(this, RUST).setPosition(start + 9 + n * STAR_SPACE, y + 8));
    }
    const title = this.#write('ui_secrets', 0, y - 3, LIGHT_SILVER);
    title.setX(start - 6 - title.width);
  }

  #write(id: string, x: number, y: number, color: string): GameObjects.BitmapText {
    return this.#add(this.#content.text(id), x, y, color);
  }

  #add(text: string, x: number, y: number, color: string): GameObjects.BitmapText {
    const object = this.add.bitmapText(x, y, FONT, text).setTint(colorNumber(color));
    this.#panel.add(object);
    return object;
  }

  #draw(): GameObjects.Graphics {
    const graphics = this.add.graphics();
    this.#panel.add(graphics);
    return graphics;
  }
}
