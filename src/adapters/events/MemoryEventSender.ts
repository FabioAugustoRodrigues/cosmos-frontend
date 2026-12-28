import type { EventSender, GameEvent } from '../../core/ports/EventSender';

/** Test version: keeps the events, so that a test can check them. */
export class MemoryEventSender implements EventSender {
  readonly sent: GameEvent[] = [];

  send(event: GameEvent): void {
    this.sent.push(event);
  }
}
