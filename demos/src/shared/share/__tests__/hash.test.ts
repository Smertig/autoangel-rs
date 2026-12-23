// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  buildShareUrl,
  clearShareCodeFromHash,
  parseGuestNameFromHash,
  parseShareCodeFromHash,
} from '../hash';

describe('share link hash', () => {
  it('carries an optional guest name next to the code', () => {
    const hash = '#share=ROOM&name=%D0%90%D0%B3%D0%B5%D0%BD%D1%82%3A%20GFX';
    expect(parseShareCodeFromHash(hash)).toBe('ROOM');
    expect(parseGuestNameFromHash(hash)).toBe('Агент: GFX');
    expect(parseGuestNameFromHash('#share=ROOM')).toBeNull();
    expect(parseGuestNameFromHash('#share=ROOM&name=%20')).toBeNull();
  });

  it('drops the guest name when leaving and from links made afterwards', () => {
    window.location.hash = '#share=ROOM&name=Agent&other=1';
    expect(buildShareUrl('NEXT')).toMatch(/#share=NEXT$/);
    clearShareCodeFromHash();
    expect(window.location.hash).toBe('#other=1');
  });
});
