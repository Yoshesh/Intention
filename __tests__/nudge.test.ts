import { describe, expect, it } from '@jest/globals';
import { quietNudge } from '../src/lib/nudge';

const now = Date.parse('2026-12-06T12:00:00Z');
const at = (hoursAgo: number) => new Date(now - hoursAgo * 3600_000).toISOString();

describe('quietNudge', () => {
  it('stays quiet for a fresh or empty conversation', () => {
    expect(quietNudge([], 'Mia', now)).toBeNull();
    expect(quietNudge([{ id: '1', fromMe: false, text: 'hi', sentAt: at(2) }], 'Mia', now)).toBeNull();
    expect(quietNudge([{ id: '1', fromMe: true, text: 'hi', sentAt: at(30) }], 'Mia', now)).toBeNull();
  });

  it('nudges when their message has waited half a day, or yours two days', () => {
    expect(quietNudge([{ id: '1', fromMe: false, text: 'hi', sentAt: at(13) }], 'Mia', now)).toMatch(/Mia is waiting/);
    expect(quietNudge([{ id: '1', fromMe: true, text: 'hi', sentAt: at(49) }], 'Mia', now)).toMatch(/quiet/);
  });
});
