// All stage art is drawn on a small integer grid and enlarged without smoothing.
export const colors = ['#71eed5', '#ff946e', '#ffdb78', '#baadff'];
const shades = ['#36acb2', '#e05d5d', '#d59a46', '#8779ce'];
const dark = '#25223f',
  cream = '#fff0c5';

export function drawPlayer(canvas, seat) {
  const ctx = canvas.getContext('2d');
  const block = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const base = colors[seat],
    shade = shades[seat];
  ctx.clearRect(0, 0, 44, 46);
  // Short legs, shoes, jacket and two raised hands.
  block(dark, 12, 36, 8, 7);
  block(dark, 25, 36, 7, 7);
  block(cream, 11, 41, 9, 3);
  block(cream, 25, 41, 10, 3);
  block(shade, 9, 44, 11, 2);
  block(shade, 25, 44, 12, 2);
  block(dark, 12, 27, 21, 12);
  block(shade, 13, 29, 18, 9);
  block(base, 15, 28, 13, 7);
  block(cream, 20, 30, 4, 8);
  block(dark, 6, 26, 7, 9);
  block(base, 7, 27, 5, 6);
  block(cream, 5, 25, 6, 4);
  block(dark, 31, 26, 8, 8);
  block(base, 32, 27, 6, 6);
  block(cream, 35, 24, 5, 5);
  // Distinct silhouettes read even when the stage holds four players.
  if (seat === 0) {
    block(dark, 9, 3, 6, 10);
    block(base, 10, 4, 3, 8);
    block(base, 13, 7, 4, 6);
    block(dark, 27, 3, 6, 10);
    block(base, 29, 4, 3, 8);
    block(base, 26, 7, 4, 6);
  } else if (seat === 1) {
    block(dark, 13, 1, 6, 13);
    block(base, 14, 0, 4, 13);
    block('#ffd2a9', 16, 2, 2, 8);
    block(dark, 24, 2, 6, 12);
    block(base, 25, 1, 4, 12);
    block('#ffd2a9', 26, 3, 2, 7);
  } else if (seat === 2) {
    block(dark, 8, 5, 8, 9);
    block(base, 9, 5, 6, 6);
    block(cream, 10, 7, 3, 4);
    block(dark, 27, 5, 8, 9);
    block(base, 28, 5, 6, 6);
    block(cream, 30, 7, 3, 4);
  } else {
    block(shade, 10, 4, 8, 10);
    block(base, 11, 3, 6, 10);
    block(shade, 25, 4, 8, 10);
    block(base, 26, 3, 6, 10);
    block(cream, 13, 5, 3, 4);
    block(cream, 27, 5, 3, 4);
  }
  block(dark, 10, 10, 24, 17);
  block(dark, 8, 13, 28, 11);
  block(dark, 13, 25, 18, 4);
  block(shade, 10, 12, 24, 12);
  block(base, 12, 10, 20, 15);
  block(base, 10, 14, 25, 9);
  block(shade, 13, 24, 18, 3);
  block(cream, 15, 22, 13, 4);
  // The headphones, offset highlights and scarf give the figures their stage costume.
  block(dark, 9, 10, 4, 10);
  block(dark, 13, 8, 17, 3);
  block(dark, 30, 10, 4, 9);
  block(cream, 14, 8, 14, 1);
  block(dark, 6, 15, 6, 9);
  block(shade, 6, 16, 3, 7);
  block(cream, 7, 16, 2, 4);
  block(dark, 32, 15, 6, 9);
  block(shade, 35, 16, 3, 6);
  block(cream, 35, 16, 2, 3);
  block(dark, 14, 16, 4, 5);
  block(dark, 25, 16, 4, 5);
  block('#ffffff', 14, 16, 1, 2);
  block('#ffffff', 25, 16, 1, 2);
  block('#fa8f91', 12, 21, 4, 2);
  block('#fa8f91', 28, 21, 3, 2);
  block(dark, 20, 21, 4, 2);
  block(dark, 21, 23, 2, 1);
  block(dark, 13, 27, 18, 3);
  block(seat % 2 ? '#88dfeb' : '#ff926e', 15, 27, 15, 2);
  block(seat % 2 ? '#88dfeb' : '#ff926e', 25, 29, 5, 4);
  block(cream, 13, 36, 6, 1);
  block(cream, 25, 36, 5, 1);
}

export function drawScene(canvas, venue = {}) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width,
    h = canvas.height;
  const rect = (color, x, y, a, b) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, a, b);
  };
  const line = (color, x1, y1, x2, y2) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const sunset = ctx.createLinearGradient(0, 0, 0, h);
  sunset.addColorStop(0, venue.sky?.[0] || '#171932');
  sunset.addColorStop(0.72, venue.sky?.[1] || '#39365b');
  sunset.addColorStop(1, '#24213f');
  ctx.fillStyle = sunset;
  ctx.fillRect(0, 0, w, h);
  let seed = venue.seed ?? 42;
  const rand = (max) => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 4294967296) * max;
  };
  for (let i = 0; i < 100; i++)
    rect(i % 6 ? '#6e6c91' : '#c3c1c9', rand(w) | 0, rand(h * 0.58) | 0, 1, i % 13 ? 1 : 2);
  const cx = Math.floor(w * (venue.sky ? .28 + rand(.44) : .5)),
    cy = 66,
    radius = venue.sky ? 24 + Math.floor(rand(15)) : 39;
  for (let y = -radius; y <= radius; y++) {
    if ((y > 12 && (y + radius) % 6 < 2) || (y > 24 && y % 6 < 3)) continue;
    const width = Math.floor(Math.sqrt(radius * radius - y * y));
    rect((venue.sun || ['#ae7e91','#a17493','#805e88'])[y < -17 ? 0 : y < 0 ? 1 : 2], cx - width, cy + y, width * 2, 1);
  }
  if (venue.land === 'ridge') {
    for (let layer=0; layer<2; layer++){
      const phase=rand(6);
      for(let x=0;x<w;x+=2){
        const ridge=Math.floor(67+layer*16+10*Math.sin(x/38+phase)+5*Math.sin(x/16+phase));
        rect(layer?'#38354f':'#625977',x,ridge,2,101-ridge);
      }
    }
  } else if (venue.land === 'harbor') {
    rect('#30505f',0,86,w,16);
    for(let i=0;i<65;i++)rect('#649192',rand(w)|0,87+(rand(14)|0),2+(rand(11)|0),1);
    for(let x=12;x<w;x+=42+(rand(42)|0)){
      const top=57+(rand(16)|0);
      rect('#293344',x,top,3,39);line('#293344',x,top,x+22,top+7);
      rect('#293344',x+17,top+6,1,10);rect('#f6cf90',x,top-1,2,1);
    }
  } else for (let layer = 0; layer < 2; layer++) {
    let x = -2;
    while (x < w) {
      const width = 5 + (rand(11) | 0),
        height = 3 + (rand(layer ? 23 : 34) | 0),
        y = 100 - height;
      rect(layer ? '#1e213c' : '#363653', x, y, width, height + 1);
      if (height > 13) rect(layer ? '#1e213c' : '#363653', x + 2, y - 2, width - 4, 2);
      if (height > 22) rect('#343650', x + 2, y - 6, 1, 5);
      for (let row = y + 3; row < 98; row += 4)
        if (rand(1) > 0.28) rect(layer ? '#615575' : '#74637f', x + 2, row, 2, 1);
      x += width + 1;
    }
  }
  rect('#20233d', 0, 101, w, h - 101);
  for (let x = -w; x < 2 * w; x += 34) line('#474264', cx + (x - cx) * 0.12, 101, x, h);
  for (const y of [101, 104, 109, 117, 129, 146]) rect('#494665', 0, y, w, 1);
  rect('#77708a', 0, 100, w, 1);
}
