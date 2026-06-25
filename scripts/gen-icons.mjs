import sharp from 'sharp';

// Forgetting-curve icon: one clean concave decay curve with review dots on a purple field.
function svg({ size = 1024, pad = 0 } = {}) {
  const inner = size - pad * 2;
  const x0 = pad + inner * 0.16, x1 = pad + inner * 0.84;
  const top = pad + inner * 0.30, base = pad + inner * 0.70;
  const cx1 = x0 + inner * 0.32, cx2 = x0 + inner * 0.30; // control points → concave decay
  const d = `M ${x0} ${top} C ${cx1} ${top}, ${cx2} ${base}, ${x1} ${base}`;
  const P = (t) => {
    const mt = 1 - t;
    const bx = mt*mt*mt*x0 + 3*mt*mt*t*cx1 + 3*mt*t*t*cx2 + t*t*t*x1;
    const by = mt*mt*mt*top + 3*mt*mt*t*top + 3*mt*t*t*base + t*t*t*base;
    return [bx, by];
  };
  const dots = [0, 0.45, 0.74, 1].map(t => {
    const [cx, cy] = P(t);
    return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${size*0.029}" fill="#FFFFFF"/>`;
  }).join('');
  const r = pad ? inner * 0.5 : size * 0.225; // full circle when padded (maskable), squircle otherwise
  const baseY = pad + inner * 0.80;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#6B52E6"/>
        <stop offset="1" stop-color="#4B36C2"/>
      </linearGradient>
    </defs>
    <rect x="${pad}" y="${pad}" width="${inner}" height="${inner}" rx="${r}" fill="url(#g)"/>
    <line x1="${x0}" y1="${baseY}" x2="${x1}" y2="${baseY}" stroke="#FFFFFF" stroke-opacity="0.30" stroke-width="${size*0.011}" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="${size * 0.058}" stroke-linecap="round" stroke-linejoin="round"/>
    ${dots}
  </svg>`;
}

const out = [
  { file: 'icon-192.png', size: 192, pad: 0 },
  { file: 'icon-512.png', size: 512, pad: 0 },
  { file: 'icon-maskable-512.png', size: 512, pad: 56 },
  { file: 'apple-touch-icon.png', size: 180, pad: 0, bg: '#4B36C2' },
];

for (const o of out) {
  let img = sharp(Buffer.from(svg({ size: o.size, pad: o.pad })));
  if (o.bg) img = img.flatten({ background: o.bg });
  await img.png().toFile('public/' + o.file);
  console.log('wrote public/' + o.file);
}
