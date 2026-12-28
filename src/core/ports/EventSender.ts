/** Something that happened in the game. The other fields are defined with the telemetry. */
export interface GameEvent {
  readonly name: string;
}

/** Port: tells the outside what happened. The core does not wait for an answer. */
export interface EventSender {
  send(event: GameEvent): void;
}
