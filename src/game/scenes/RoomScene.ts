import { Scene, Tilemaps } from 'phaser';
import type { ContentReader } from '../../core/ports/ContentReader';
import { DUST_BLUE, IVORY, LED_RED, LIGHT_SILVER } from '../colors';
import { cameraArea, type RoomFiles, type RoomPoint } from '../rooms/room';

const MARK_COLORS: Record<RoomPoint['type'], string> = {
  character: IVORY,
  object: DUST_BLUE,
  door: LED_RED,
  entrance: LIGHT_SILVER,
};

/** Shows a room made in Tiled (RF02). */
export class RoomScene extends Scene {
  readonly #content: ContentReader;
  readonly #files: RoomFiles;
  readonly #roomId: string;

  constructor(content: ContentReader, files: RoomFiles, roomId: string) {
    super('room');
    this.#content = content;
    this.#files = files;
    this.#roomId = roomId;
  }

  preload(): void {
    for (const [name, address] of Object.entries(this.#files.tilesets)) {
      this.load.image(name, address);
    }
  }

  create(): void {
    const room = this.#files.rooms[this.#roomId];
    if (room === undefined) throw new Error(`There is no room with the ID "${this.#roomId}".`);

    this.cache.tilemap.add(this.#roomId, {
      format: Tilemaps.Formats.TILED_JSON,
      data: room.map,
    });
    const map = this.make.tilemap({ key: this.#roomId });

    for (const { name } of map.tilesets) map.addTilesetImage(name, name);
    for (const { name, visible } of map.layers) {
      // A layer hidden in Tiled is also hidden in the game.
      map.createLayer(name, map.tilesets)?.setVisible(visible);
    }
    for (const point of room.points) this.#showMark(point);

    const { x, y, width, height } = cameraArea(room);
    this.cameras.main.setBounds(x, y, width, height);

    // Until Rember walks (item 2.2), the camera stays at an entrance of the room.
    const entrance = room.points.find((point) => point.type === 'entrance');
    if (entrance !== undefined) this.cameras.main.centerOn(entrance.x, entrance.y);
  }

  /** Temporary: marks the special points until they have images (item 2.6). */
  #showMark(point: RoomPoint): void {
    const color = MARK_COLORS[point.type];
    const colorNumber = Number.parseInt(color.slice(1), 16);
    const centerX = point.x + point.width / 2;

    if (point.type === 'character') {
      // A figure with the feet on the point, to compare sizes with the furniture.
      this.add.rectangle(centerX, point.y - 14, 14, 28, Number.parseInt(LIGHT_SILVER.slice(1), 16));
      this.add.rectangle(centerX, point.y - 34, 10, 12, colorNumber);
    } else if (point.width > 0) {
      this.add
        .rectangle(centerX, point.y + point.height / 2, point.width, point.height)
        .setStrokeStyle(1, colorNumber);
    } else {
      this.add.star(centerX, point.y, 4, 2, 7, colorNumber);
    }

    if ('contentId' in point) {
      const isCharacter = point.type === 'character';
      const y = isCharacter ? point.y - 42 : point.y + point.height + 2;

      this.add
        .text(centerX, y, this.#content.text(point.contentId), {
          // Temporary font: the final one enters with the dialogue box (item 2.3).
          fontFamily: 'monospace',
          fontSize: '12px',
          color: IVORY,
        })
        .setOrigin(0.5, isCharacter ? 1 : 0);
    }
  }
}
