import { describe, expect, it } from 'vitest';
import { readSendResponse } from './sms';

describe('readSendResponse (Semaphore replies)', () => {
  const record = (status: string) => [{ message_id: 1234567, recipient: '639171234567', status, network: 'Globe' }];

  it('counts a queued, pending or sent message as sent', () => {
    for (const s of ['Queued', 'Pending', 'Sent']) expect(readSendResponse(200, record(s))).toEqual({ ok: true, status: s });
  });

  it('does not count a message the network rejected', () => {
    expect(readSendResponse(200, record('Failed')).ok).toBe(false);
    expect(readSendResponse(200, record('Refunded')).ok).toBe(false);
  });

  it('treats an error body as a failure even with HTTP 200 (what Semaphore does for a bad key)', () => {
    const r = readSendResponse(200, { apikey: ['The selected apikey is invalid.'] });
    expect(r).toEqual({ ok: false, reason: 'HTTP 200, apikey: The selected apikey is invalid.' });
  });

  it('never puts a phone number in the reason', () => {
    const r = readSendResponse(200, { number: ['The number 639171234567 is invalid.'] });
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).not.toMatch(/\d{4}/);
    const plain = readSendResponse(500, 'Server error for 09171234567');
    expect(JSON.stringify(plain)).not.toMatch(/\d{4}/);
  });

  it('fails on an empty or unexpected reply', () => {
    expect(readSendResponse(200, []).ok).toBe(false);
    expect(readSendResponse(200, null).ok).toBe(false);
    expect(readSendResponse(200, '').ok).toBe(false);
  });
});
