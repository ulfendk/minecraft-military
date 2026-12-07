// Pack icon: a fighter jet climbing over a tank on a hill, under a dusky olive sky, with a
// parachute drifting down. Drawn at 32x32 and scaled up.
import { PNG } from 'pngjs';
import { hex, mix } from './texture.mjs';

export function packIcon(scale = 8) {
  const N = 32;
  const px = Array.from({ length: N }, () => new Array(N));
  const sky = [hex('#5a7488'), hex('#9fb6c2'), hex('#e6d6a8')];
  for (let y = 0; y < N; y++) {
    const t = y / 24;
    const c = t < 0.6 ? mix(sky[0], sky[1], t / 0.6) : mix(sky[1], sky[2], Math.min(1, (t - 0.6) / 0.4));
    for (let x = 0; x < N; x++) px[y][x] = c;
  }
  const put = (x, y, c) => { if (x >= 0 && x < N && y >= 0 && y < N) px[y][x] = hex(c); };
  const fill = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c); };

  // Hill with a camouflage-green field.
  for (let x = 0; x < N; x++) {
    const h = 25 + Math.round(Math.sin(x / 6) * 1.2);
    for (let y = h; y < N; y++) put(x, y, y === h ? '#7a8a44' : (x * 3 + y * 5) % 7 < 2 ? '#3f4a24' : '#5a6332');
  }

  // Tank, facing right, gun raised.
  fill(5, 22, 18, 23, '#4f5a30'); // hull
  fill(4, 24, 19, 25, '#2a2a26'); // tracks
  for (let x = 5; x <= 18; x += 3) put(x, 25, '#5a5e54');
  fill(8, 19, 14, 21, '#5a6332'); // turret
  put(10, 20, '#3f4a24'); put(12, 19, '#3f4a24');
  for (let i = 0; i < 8; i++) put(15 + i, 20, '#3a3e34'); // barrel

  // Fighter jet flying right, high up, with a contrail behind it.
  fill(17, 8, 28, 9, '#8a9298'); // fuselage
  fill(18, 10, 27, 10, '#6e767c'); // belly
  put(29, 9, '#8a9298'); put(30, 9, '#c8ccd0'); // nose
  fill(25, 7, 27, 7, '#e8b84a'); // canopy
  fill(17, 5, 18, 7, '#8a9298'); put(19, 6, '#8a9298'); put(19, 7, '#8a9298'); // fin
  fill(20, 11, 24, 11, '#6e767c'); fill(21, 12, 23, 12, '#6e767c'); // wing
  put(16, 9, '#ff9a2a'); put(15, 9, '#ffd06a');
  for (let x = 2; x < 15; x++) if (x % 3) put(x, 9, '#f4f6f6');
  // A parachute over on the left.
  fill(3, 13, 9, 14, '#5a6332'); fill(4, 12, 8, 12, '#6a7040'); put(3, 14, '#4a5228'); put(9, 14, '#4a5228');
  put(4, 15, '#cfc6ad'); put(5, 16, '#cfc6ad'); put(8, 15, '#cfc6ad'); put(7, 16, '#cfc6ad');
  put(6, 17, '#3f4a24'); put(6, 18, '#3f4a24');

  const png = new PNG({ width: N * scale, height: N * scale });
  for (let y = 0; y < N * scale; y++) for (let x = 0; x < N * scale; x++) {
    png.data.set(px[Math.floor(y / scale)][Math.floor(x / scale)], (y * N * scale + x) * 4);
  }
  return PNG.sync.write(png);
}
