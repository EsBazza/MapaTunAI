import { describe, expect, it } from 'vitest';
import { streetViewUrl } from './street-view';

describe('streetViewUrl', () => {
  it('opens a panorama at the point, rounded to 6 decimals (~10 cm)', () => {
    expect(streetViewUrl(14.976789123, 121.004091)).toBe(
      'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=14.976789%2C121.004091',
    );
  });
});
