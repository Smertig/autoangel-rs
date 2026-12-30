import { describe, expect, it } from 'vitest';
import { formatLocation, parseLocation } from '../location';

describe('map location', () => {
  const view = { eye: [1, 2, -3], target: [4.5, 0, 6] } as { eye: [number, number, number]; target: [number, number, number] };

  it('is written in the coordinates of the game and read back', () => {
    const hash = formatLocation({ map: 'a61', view, id: 0 }, '');
    expect(hash).toBe('#map=a61&eye=1,2,3&target=4.5,0,-6&id=0');
    expect(parseLocation(hash)).toEqual({ map: 'a61', view, id: 0 });
  });

  it('keeps the share code', () => {
    const hash = formatLocation({ map: 'a61' }, '#share=ABCDEFGHJ&map=world');
    expect(hash).toBe('#share=ABCDEFGHJ&map=a61');
    expect(formatLocation(null, hash)).toBe('#share=ABCDEFGHJ');
  });

  it('ignores a broken view and id', () => {
    expect(parseLocation('#map=A61&eye=1,2&target=a,b,c&id=-1')).toEqual({ map: 'a61' });
    expect(parseLocation('#share=ABCDEFGHJ')).toBeNull();
  });
});
