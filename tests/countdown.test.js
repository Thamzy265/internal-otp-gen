import { describe, it, expect } from 'vitest';
import { secondsRemaining, expiryFromResponse } from '../src/renderer/countdown.js';

describe('expiryFromResponse', () => {
  it('prefers expiresAt when both present', () => {
    const now = 1_700_000_000_000;
    const expiresAt = new Date(now + 30_000).toISOString();
    const out = expiryFromResponse({ expiresAt, expiresIn: 60 }, now);
    expect(out).toBe(now + 30_000);
  });

  it('uses expiresIn (seconds) + now when no expiresAt', () => {
    const now = 1_700_000_000_000;
    const out = expiryFromResponse({ expiresIn: 30 }, now);
    expect(out).toBe(now + 30_000);
  });

  it('returns null when neither field is present', () => {
    expect(expiryFromResponse({}, 1_700_000_000_000)).toBeNull();
  });

  it('returns null when expiresAt is not a parseable date', () => {
    expect(expiryFromResponse({ expiresAt: 'nonsense' }, 1_700_000_000_000)).toBeNull();
  });
});

describe('secondsRemaining', () => {
  it('returns ceil((expiryMs - now)/1000)', () => {
    expect(secondsRemaining(1_700_000_030_000, 1_700_000_000_000)).toBe(30);
    expect(secondsRemaining(1_700_000_029_500, 1_700_000_000_000)).toBe(30);
    expect(secondsRemaining(1_700_000_000_500, 1_700_000_000_000)).toBe(1);
  });

  it('returns 0 when expired', () => {
    expect(secondsRemaining(1_700_000_000_000, 1_700_000_000_000)).toBe(0);
    expect(secondsRemaining(1_699_999_999_000, 1_700_000_000_000)).toBe(0);
  });

  it('returns 0 when expiry is null', () => {
    expect(secondsRemaining(null, 1_700_000_000_000)).toBe(0);
  });
});
