// Generates the SteamTools website wallpaper: soft violet light beams falling from the top.
//   node src/assets/bg/make-wallpaper.cjs <site dir> <width> <height> <out.webp>
//   node src/assets/bg/make-wallpaper.cjs <site dir> grain <out.png>
// The wallpaper is smooth and saved lossless (smooth gradients stay small and never block);
// the film grain is a separate small tile repeated over it in CSS (.bg-wall::after), so it
// is drawn at screen resolution and never compressed.
const sharp = require(process.argv[2] + '/node_modules/sharp');

if (process.argv[3] === 'grain') {
  const out = process.argv[4];
  const N = 128;
  const data = Buffer.alloc(N * N * 2);
  for (let i = 0; i < N * N; i++) {
    const v = Math.random();
    data[i * 2] = v > 0.5 ? 255 : 0; // light or dark speck
    data[i * 2 + 1] = Math.round(Math.abs(v - 0.5) * 2 * 255); // its strength
  }
  sharp(data, { raw: { width: N, height: N, channels: 2 } }).png({ compressionLevel: 9 }).toFile(out)
    .then(() => console.log(out, (require('fs').statSync(out).size / 1024).toFixed(0) + ' KB'));
  return;
}

const [W, H, out] = [Number(process.argv[3]), Number(process.argv[4]), process.argv[5]];
const portrait = H > W;
const s = W / 1600;
// Parallel beams, all leaning the same way like light through a high window.
// [x at the top (0..1), width at 1600 wide, opacity]
const beams = portrait
  ? [[0.02, 210, 0.55], [0.38, 120, 0.4], [0.7, 170, 0.5], [1.02, 110, 0.35]]
  : [[0.05, 190, 0.5], [0.17, 90, 0.34], [0.33, 230, 0.46], [0.5, 70, 0.26], [0.62, 160, 0.42], [0.78, 90, 0.3], [0.9, 210, 0.48]];
const ANGLE = portrait ? 14 : 24; // degrees from vertical, leaning right as they fall
const len = H * 1.3;
const beamSvg = beams.map(([x, w, o]) => {
  const cx = x * W, bw = w * s;
  return `<g transform="rotate(${-ANGLE} ${cx} 0)" filter="url(#b)" opacity="${o}">
    <rect x="${cx - bw / 2}" y="${-400 * s}" width="${bw}" height="${len + 400 * s}" fill="url(#beam)"/>
  </g>`;
}).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="base" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#24203a"/>
    <stop offset="0.35" stop-color="#1a1729"/>
    <stop offset="0.75" stop-color="#111017"/>
    <stop offset="1" stop-color="#0b0b0e"/>
  </linearGradient>
  <linearGradient id="beam" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${len}">
    <stop offset="0" stop-color="#c3bbf4" stop-opacity="0.85"/>
    <stop offset="0.3" stop-color="#968cdc" stop-opacity="0.5"/>
    <stop offset="0.65" stop-color="#6a60ad" stop-opacity="0.12"/>
    <stop offset="1" stop-color="#4a4380" stop-opacity="0"/>
  </linearGradient>
  <filter id="b" x="-60%" y="-30%" width="220%" height="160%"><feGaussianBlur stdDeviation="${34 * s}"/></filter>
</defs>
<rect width="100%" height="100%" fill="url(#base)"/>
${beamSvg}
</svg>`;
sharp(Buffer.from(svg)).removeAlpha().webp({ lossless: true, effort: 6 }).toFile(out)
  .then(() => console.log(out, (require('fs').statSync(out).size / 1024).toFixed(0) + ' KB'));
