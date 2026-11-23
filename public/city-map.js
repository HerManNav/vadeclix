// An original schematic of Barcelona. Coordinates are in scene units, not geographic degrees.
const tile = [[-5.2, -3.7], [5.2, -3.7], [5.55, -3.35], [5.55, 3.35], [5.2, 3.7], [-5.2, 3.7], [-5.55, 3.35], [-5.55, -3.35]];
const coast = [[-5.55, 2.45], [-4.3, 2.42], [-3.4, 2.25], [-2.8, 2.12], [-2.4, 1.83], [-1.4, 1.62], [-.8, 1.76], [-.5, 2.02], [-.15, 2.06], [.18, 2.26], [.56, 2.15], [1.08, 1.74], [2.2, 1.43], [3.2, 1.29], [4.5, 1.04], [5.55, .78]];
const land = [...tile.slice(0, 3), ...coast.toReversed(), tile.at(-1)];
const harbor = [
  [[-4.95, 2.35], [-3.17, 2.12], [-2.87, 2.58], [-3.25, 2.69], [-3.07, 2.96], [-5.06, 3.1]],
  [[-2.35, 1.68], [-2.07, 1.72], [-1.56, 2.42], [-1.58, 2.74], [-1.89, 2.67]],
  [[-1.2, 1.55], [-.95, 1.61], [-.63, 2.29], [-.5, 2.48], [-.81, 2.63]],
  [[-.85, 2.98], [.05, 2.95], [.68, 2.6], [.78, 2.69], [.08, 3.13], [-.79, 3.18]],
];
const hills = [
  { center: [-3.7, -3.22], radii: [1.48, .52] },
  { center: [-1.65, -3.16], radii: [1.3, .56] },
  { center: [.08, -2.92], radii: [1.15, .62] },
  { center: [-3.72, 1.33], radii: [1.14, .68] },
];
const parks = [[-3.7, 1.32, .89], [1.9, 1.02, .42], [-.2, -2.21, .42]];
const landmark = [.96, -.64];
const roofs = ['#7857ac', '#8b67c3', '#aa84e2', '#65458e', '#9675ca', '#583d81', '#ba94ed'];

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function rectangle(x, y, width, height) {
  return [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];
}

function diagonalY(x) { return -.67 - .24 * x; }

function makeCity() {
  const random = randomSource(62591);
  const blocks = [];
  const buildings = [];
  const trees = [];
  const block = .49;
  const cut = .075;

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 16; col++) {
      const x = -4.97 + col * .62;
      const y = -2.45 + row * .56;
      const cx = x + block / 2;
      const cy = y + block / 2;
      const shore = cx < -.45 ? 1.52 : 1.61 - .155 * cx;
      if (y + block > shore || Math.abs(cy - diagonalY(cx)) < .32) continue;
      if (Math.abs(cx - landmark[0]) < .46 && Math.abs(cy - landmark[1]) < .39) continue;
      if (parks.some(([px, py, radius]) => Math.hypot(cx - px, cy - py) < radius)) continue;

      blocks.push([[x + cut, y], [x + block - cut, y], [x + block, y + cut], [x + block, y + block - cut], [x + block - cut, y + block], [x + cut, y + block], [x, y + block - cut], [x, y + cut]]);
      for (const [dx, dy, w, h] of [[.09, .06, .26, .105], [.33, .16, .105, .19], [.14, .33, .25, .105], [.054, .17, .11, .145]]) {
        if (random() < .13) continue;
        const height = .085 + random() ** 2 * .35;
        buildings.push({ x: x + dx, y: y + dy, w, h, height, color: roofs[Math.floor(random() * roofs.length)] });
      }
    }
  }

  for (const [cx, cy, spread, count] of [[-.91, .97, .72, 92], [2.6, .76, .48, 26], [-2.5, .81, .7, 40]]) {
    for (let i = 0; i < count; i++) {
      const x = cx + (random() - .5) * spread * 2;
      const y = cy + (random() - .5) * spread;
      if (y > 1.48 || parks.some(([px, py, radius]) => Math.hypot(x - px, y - py) < radius)) continue;
      const size = .055 + random() * .11;
      buildings.push({ x, y, w: size, h: size * 1.13, height: .05 + random() * .19, color: roofs[Math.floor(random() * roofs.length)] });
    }
  }

  for (const [cx, cy, radius] of parks) {
    for (let i = 0; i < 36; i++) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * radius;
      trees.push([cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance * .62, .7 + random() * 1.45]);
    }
  }

  buildings.push({ x: 2.99, y: -.03, w: .19, h: .25, height: .54, color: '#c4a1ff' });
  return { blocks, buildings, trees };
}

const city = makeCity();

function drawMap(ctx, yaw) {
  const sine = Math.sin(yaw);
  const cosine = Math.cos(yaw);
  const scale = 50.5;
  const project = ([x, y], height = 0) => [365 + (x * cosine - y * sine) * scale, 266 + (x * sine + y * cosine) * scale * .66 - height * scale * .88];

  function polygon(points, fill, stroke, lineWidth = 1) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }

  function line(points, color, width = 1, height = 0) {
    ctx.beginPath();
    ctx.moveTo(...project(points[0], height));
    for (const point of points.slice(1)) ctx.lineTo(...project(point, height));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function slab(points, top, height, wallA, wallB, edge, bottom = 0) {
    const faces = points.map((point, index) => {
      const next = points[(index + 1) % points.length];
      return { index, points: [project(point, height), project(next, height), project(next, bottom), project(point, bottom)] };
    });
    for (const { index, points: face } of faces) {
      if (face[1][0] < face[0][0]) polygon(face, index % 2 ? wallA : wallB, edge, .4);
    }
    polygon(points.map((point) => project(point, height)), top, edge, .8);
  }

  ctx.clearRect(0, 0, 720, 520);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.save();
  ctx.shadowColor = '#ad6fffb0';
  ctx.shadowBlur = 40;
  polygon(tile.map((point) => project(point, -.54)), '#402168');
  ctx.restore();
  slab(tile, '#25203e', 0, '#31204c', '#4a3069', '#8d60bb', -.46);
  const water = ctx.createLinearGradient(110, 342, 640, 310);
  water.addColorStop(0, '#292243');
  water.addColorStop(.55, '#39305a');
  water.addColorStop(1, '#24203c');
  polygon(tile.map((point) => project(point)), water, '#ba8ee8', 1.15);

  ctx.save();
  ctx.clip();
  ctx.setLineDash([2, 5]);
  for (let y = 1.05; y < 3.8; y += .245) line([[-5.55, y], [5.55, y]], '#b39cde55', .65);
  ctx.setLineDash([]);
  polygon(land.map((point) => project(point, .023)), '#513972', '#ad80d8', 1.04);
  for (const pier of harbor) polygon(pier.map((point) => project(point, .028)), '#725092', '#c29de4', .75);
  line(coast, '#d2aaf9', 1.35, .04);

  for (const { center: [cx, cy], radii: [rx, ry] } of hills) {
    for (let layer = 0; layer < 5; layer++) {
      const shrink = 1 - layer * .146;
      const contour = Array.from({ length: 38 }, (_, index) => {
        const angle = index / 38 * Math.PI * 2;
        const noise = 1 + .086 * Math.sin(angle * 3 + cx) + .06 * Math.cos(angle * 5 + cy);
        return project([cx + Math.cos(angle) * rx * shrink * noise, cy + Math.sin(angle) * ry * shrink * noise], .028 + layer * .04);
      });
      polygon(contour, `hsl(269 31% ${25 + layer * 3}%)`, '#ad83d273', .7);
    }
  }

  for (const block of city.blocks) polygon(block.map((point) => project(point, .03)), '#6c4b94', '#b991d993', .62);
  line([[-5.12, diagonalY(-5.12)], [5.23, diagonalY(5.23)]], '#d5aaff9a', 1.55, .039);
  line([[-2.85, 1.91], [-2, 1.48], [-.85, 1.33], [.28, 1.74], [1.54, 1.39], [5.4, .65]], '#d5aaff82', .8, .039);

  for (const [x, y, size] of city.trees) {
    ctx.beginPath();
    ctx.arc(...project([x, y], .12), size, 0, 2 * Math.PI);
    ctx.fillStyle = '#bba1e6a0';
    ctx.fill();
  }

  const sorted = city.buildings.slice().sort((a, b) => (a.x - b.x) * sine + (a.y - b.y) * cosine);
  for (const { x, y, w, h, height, color } of sorted) {
    slab(rectangle(x, y, w, h), color, height, '#553577', '#67438b', '#c39ce582', .038);
  }
  ctx.restore();

  const [lx, ly] = landmark;
  slab(rectangle(lx - .28, ly - .25, .56, .5), '#bc94f0', .24, '#674292', '#885db6', '#e1caff', .03);
  for (const [dx, dy, h] of [[-.18, -.17, .78], [.13, -.17, .83], [0, -.045, 1.13], [-.18, .12, .67], [.15, .13, .69]]) {
    slab(rectangle(lx + dx - .036, ly + dy - .035, .075, .075), '#f2dfff', h, '#8859c3', '#bc8ded', '#f2dfff', .24);
    line([[lx + dx, ly + dy], [lx + dx + .001, ly + dy]], '#f7e7ff', 2.5, h + .02);
  }

  const [px, py] = project(landmark, 1.46);
  ctx.save();
  ctx.shadowColor = '#d6a6ff';
  ctx.shadowBlur = 15;
  ctx.beginPath();
  ctx.arc(px, py, 5.7, 0, Math.PI * 2);
  ctx.strokeStyle = '#e7c8ff';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, py, 2.1, 0, Math.PI * 2);
  ctx.fillStyle = '#f6e3ff';
  ctx.fill();
  ctx.restore();
}

export function paintCity(canvas, yaw = -.32, density = 1) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  canvas.width = Math.round(720 * density);
  canvas.height = Math.round(520 * density);
  ctx.setTransform(density, 0, 0, density, 0, 0);
  drawMap(ctx, yaw);
  return true;
}

export function animateCity(canvas, motion) {
  const density = Math.min(window.devicePixelRatio || 1, 1.5);
  const restingYaw = -.32;
  if (!paintCity(canvas, restingYaw, density)) return;
  canvas.dataset.rendered = 'true';
  const ctx = canvas.getContext('2d');
  const duration = 4700;
  let started;
  let lastPaint = -Infinity;
  let frame;
  const visibility = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) stop();
  });

  function stop() {
    visibility.disconnect();
    cancelAnimationFrame(frame);
    drawMap(ctx, restingYaw);
  }

  function rotate(time) {
    started ??= time;
    const progress = Math.min((time - started) / duration, 1);
    if (progress === 1 || document.hidden || motion.matches) {
      stop();
      return;
    }
    if (time - lastPaint >= 40) {
      const eased = progress * progress * (3 - 2 * progress);
      drawMap(ctx, restingYaw + .355 * Math.sin(eased * Math.PI));
      lastPaint = time;
    }
    frame = requestAnimationFrame(rotate);
  }

  if (motion.matches || document.hidden) stop();
  else {
    visibility.observe(canvas);
    frame = requestAnimationFrame(rotate);
  }
}
