interface ILogEvent {
  event_type: string;
  user_email?: string;
  payload?: Record<string, unknown>;
}

// The ChatSight test branch must never forward events to either logging API.
// SummaryCollector writes the eight counters separately to this Jupyter server.
export function logEvent(_event: ILogEvent): void {
  return;
}
