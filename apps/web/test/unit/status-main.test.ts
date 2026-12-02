import { describe, expect, it } from 'vitest';
import { mainStatus } from '@/app/status/main-status';

// The DeWEB build's /status/ links the main site's /status/ when the deployment names it (webUrl). The e2e build has
// no webUrl, so this is where the link itself is checked.
describe('mainStatus', () => {
  it("links the main site's /status/ from the deployment's webUrl", () => {
    expect(mainStatus('https://atropyle.xyz')?.href).toBe('https://atropyle.xyz/status/');
    expect(mainStatus('https://atropyle.xyz/')?.host).toBe('atropyle.xyz');
    expect(mainStatus('http://127.0.0.1:3000/')?.href).toBe('http://127.0.0.1:3000/status/');
  });

  it('links nothing without a webUrl, or with one that is not http(s)', () => {
    for (const webUrl of [null, undefined, '', 'not a url', 'javascript:alert(1)', 'ftp://atropyle.xyz/']) {
      expect(mainStatus(webUrl), String(webUrl)).toBeNull();
    }
  });
});
