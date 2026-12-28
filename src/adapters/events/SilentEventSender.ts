import type { EventSender } from '../../core/ports/EventSender';

/** Used in the MVP, which has no telemetry: ignores every event. */
export class SilentEventSender implements EventSender {
  send(): void {
    // Nothing to do.
  }
}
