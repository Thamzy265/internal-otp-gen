import { describe, it, expect } from 'vitest';
import { pickIpv4Addresses, collect } from '../src/main/device.js';

describe('pickIpv4Addresses', () => {
  it('returns non-internal IPv4 addresses in interface iteration order', () => {
    const ips = pickIpv4Addresses({
      lo0: [
        { family: 'IPv4', address: '127.0.0.1', internal: true },
        { family: 'IPv6', address: '::1', internal: true },
      ],
      en0: [
        { family: 'IPv6', address: 'fe80::1', internal: false },
        { family: 'IPv4', address: '192.168.1.42', internal: false },
      ],
      en1: [
        { family: 'IPv4', address: '10.0.0.15', internal: false },
      ],
    });
    expect(ips).toEqual(['192.168.1.42', '10.0.0.15']);
  });

  it('skips internal IPv4 addresses', () => {
    const ips = pickIpv4Addresses({
      lo0: [{ family: 'IPv4', address: '127.0.0.1', internal: true }],
    });
    expect(ips).toEqual([]);
  });

  it('skips IPv6 addresses', () => {
    const ips = pickIpv4Addresses({
      en0: [
        { family: 'IPv6', address: 'fe80::1', internal: false },
        { family: 'IPv6', address: '2001:db8::1', internal: false },
      ],
    });
    expect(ips).toEqual([]);
  });

  it('handles empty and missing interface arrays', () => {
    expect(pickIpv4Addresses({})).toEqual([]);
    expect(pickIpv4Addresses({ lo0: [], en0: undefined })).toEqual([]);
  });
});

describe('collect', () => {
  it('returns osUsername, hostname, localIps, and localIp with correct shape', () => {
    const info = collect();
    expect(typeof info.osUsername).toBe('string');
    expect(info.osUsername.length).toBeGreaterThan(0);
    expect(typeof info.hostname).toBe('string');
    expect(info.hostname.length).toBeGreaterThan(0);
    expect(Array.isArray(info.localIps)).toBe(true);
    for (const ip of info.localIps) {
      expect(ip).toMatch(/^\d+\.\d+\.\d+\.\d+$/);
    }
    if (info.localIps.length === 0) {
      expect(info.localIp).toBeNull();
    } else {
      expect(info.localIp).toBe(info.localIps[0]);
    }
  });
});
