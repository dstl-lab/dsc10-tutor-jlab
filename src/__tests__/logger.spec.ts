import { logEvent } from '../api/logger';

test('ChatSight never forwards notebook or tutor events', () => {
  const original = globalThis.fetch;
  const send = jest.fn().mockResolvedValue({});
  globalThis.fetch = send;
  try {
    for (const event_type of [
      'session_start',
      'tutor_query',
      'tutor_response'
    ]) {
      logEvent({ event_type, payload: { question: 'local test' } });
    }
    expect(send).not.toHaveBeenCalled();
  } finally {
    globalThis.fetch = original;
  }
});
