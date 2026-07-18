import { dominantColor } from './ambient.service';

const px = (...rgba: number[][]) => new Uint8ClampedArray(rgba.flat());

describe('dominantColor', () => {
  it('returns null when every pixel is transparent, near-black or near-white', () => {
    expect(dominantColor(px([0, 0, 0, 255], [255, 255, 255, 255], [10, 10, 10, 255], [200, 50, 50, 0]))).toBeNull();
  });

  it('prefers the saturated colour over grey pixels', () => {
    const out = dominantColor(px([120, 120, 120, 255], [120, 120, 120, 255], [220, 40, 40, 255]))!;
    const [r, g] = out.match(/\d+/g)!.map(Number);
    expect(r).toBeGreaterThan(g + 40);
  });

  it('brightens dark covers so the glow stays visible', () => {
    const out = dominantColor(px([40, 60, 30, 255]))!;
    const peak = Math.max(...out.match(/\d+/g)!.map(Number));
    expect(peak).toBeGreaterThanOrEqual(168);
  });
});
