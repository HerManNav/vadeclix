// An original schematic of Barcelona. Coordinates are in scene units, not geographic degrees.
const tile = [[-5.2, -3.7], [5.2, -3.7], [5.55, -3.35], [5.55, 3.35], [5.2, 3.7], [-5.2, 3.7], [-5.55, 3.35], [-5.55, -3.35]];
const coast = [[-5.55, 2.45], [-4.3, 2.42], [-3.4, 2.25], [-2.8, 2.12], [-2.4, 1.83], [-1.4, 1.62], [-.8, 1.76], [-.5, 2.02], [-.15, 2.06], [.18, 2.26], [.56, 2.15], [1.08, 1.74], [2.2, 1.43], [3.2, 1.29], [4.5, 1.04], [5.55, .78]];
const land = [...tile.slice(0, 3), ...coast.toReversed(), tile.at(-1)];
const harbor = [
  [[-4.95, 2.35], [-3.17, 2.12], [-2.87, 2.58], [-3.25, 2.69], [-3.07, 2.96], [-5.06, 3.1]],
  [[-2.35, 1.68], [-2.07, 1.72], [-1.56, 2.42], [-1.58, 2.74], [-1.89, 2.67]],
  [[-1.2, 1.55], [-.95, 1.61], [-.63, 2.29], [-.5, 2.48], [-.81, 2.63]],
  [[-.85, 2.98], [.05, 2.95], [.68, 2.6], [.78, 2.69], [.08, 3.13], [-.79, 3.18]],
  [[.43, 2.16], [.57, 2.12], [.83, 2.55], [.72, 2.75], [.62, 2.65], [.69, 2.52]],
];
const hills = [
  { center: [-3.7, -3.22], radii: [1.48, .52] },
  { center: [-1.65, -3.16], radii: [1.3, .56] },
  { center: [.08, -2.92], radii: [1.15, .62] },
  { center: [-3.72, 1.33], radii: [1.14, .68] },
];
const parks = [[-3.7, 1.32, .89], [1.9, 1.02, .42], [-.2, -2.21, .42]];
// Align these landmarks to the Eixample's northeast and seaward axes.
// Arc lies southwest of Sagrada along the grid. Glòries is inland and northeast of the Olympic Port.
const sagrada = [.96, -.64];
const glories = [2.55, .08];
const hotelArts = [.94, 1.49];
const mapfre = [1.41, 1.36];
const venetianTowers = [[-4.28, .19], [-3.86, .19]];
const olympicTower = [-3.52, 1.36];
const collserola = [-2.03, -3.17];
const arc = [-.17, .42];
const colom = [-1.64, 1.55];
const hotelW = [.07, 2.91];
const landmarkSites = [
  [...sagrada, .62], [...glories, .44], [...hotelArts, .25], [...mapfre, .25],
  ...venetianTowers.map((point) => [...point, .25]), [...arc, .37], [...colom, .22],
];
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

function nearLandmark(x, y) {
  return landmarkSites.some(([lx, ly, radius]) => Math.hypot(x - lx, y - ly) < radius);
}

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
      if (nearLandmark(cx, cy)) continue;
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
      if (y > 1.48 || nearLandmark(x, y) || parks.some(([px, py, radius]) => Math.hypot(x - px, y - py) < radius)) continue;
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

  return { blocks, buildings, trees };
}

const city = makeCity();
const restingYaw = -.32;

function createMapRenderer(ctx) {
  // The camera rocks over a short arc. Keep overlapping lots layered as in the
  // resting illustration, even when their ground anchors cross in projection.
  const depthX = Math.sin(restingYaw);
  const depthY = Math.cos(restingYaw);
  let sine, cosine;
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
      const width = face[0][0] - face[1][0];
      // A wall seen edge-on should lose its outline along with its fill.
      if (width > 0) polygon(face, index % 2 ? wallA : wallB, edge, .4 * Math.min(1, width));
    }
    polygon(points.map((point) => project(point, height)), top, edge, .8);
  }

  function taperedTower([x, y], rx, ry, profile, colors, edge, sides = 12) {
    const rings = profile.map(([height, factor]) => Array.from({ length: sides }, (_, i) => {
      const angle = i / sides * Math.PI * 2;
      return project([x + rx * factor * Math.cos(angle), y + ry * factor * Math.sin(angle)], height);
    }));
    for (let band = 1; band < rings.length; band++) {
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const low = rings[band - 1];
        const high = rings[band];
        const dx = high[i][0] - low[i][0];
        const dy = high[i][1] - low[i][1];
        // Use the sloping face itself to find its visible width at the silhouette.
        const area = (low[j][0] - low[i][0]) * dy - (low[j][1] - low[i][1]) * dx;
        if (area <= 0) continue;
        const width = area / Math.hypot(dx, dy);
        // The light is fixed in city coordinates. Each facet keeps its original color.
        const angle = (i + .5) / sides * Math.PI * 2;
        const shade = Math.round((1 + Math.cos(angle + .13)) * .5 * (colors.length - 1));
        polygon([low[i], low[j], high[j], high[i]], colors[shade], edge, .4 * Math.min(1, width));
      }
    }
    polygon(rings.at(-1), colors.at(-1), edge, .55);
  }

  const spires = [
    [-.24, -.24, 1.04, .07], [-.105, -.29, 1.15, .077], [.15, -.29, 1.15, .077], [.27, -.23, 1.01, .07],
    [-.13, -.12, 1.23, .089], [.14, -.11, 1.23, .089], [-.10, .12, 1.19, .087], [.15, .13, 1.19, .087],
    [0, .015, 1.59, .135], [-.24, .24, .88, .072], [-.087, .29, 1.01, .076], [.12, .29, 1.01, .076], [.26, .23, .88, .072],
  ].sort(([ax, ay], [bx, by]) => (ax - bx) * depthX + (ay - by) * depthY);

  function basilica() {
    const [x, y] = sagrada;
    slab(rectangle(x - .42, y - .4, .84, .8), '#956fb8', .08, '#63467f', '#7c559c', '#b68dd5', .024);
    slab(rectangle(x - .23, y - .34, .46, .68), '#dbbbeb', .31, '#745194', '#a477bf', '#e7caff', .08);
    slab(rectangle(x - .36, y - .13, .72, .28), '#cda8e2', .35, '#845aa5', '#a679c2', '#edd7fb', .08);
    const ridge = [project([x, y - .34], .48), project([x, y + .34], .48)];
    polygon([project([x - .23, y - .34], .31), ...ridge, project([x - .23, y + .34], .31)], '#a578bf', '#eacbf5', .7);
    polygon([ridge[0], project([x + .23, y - .34], .31), project([x + .23, y + .34], .31), ridge[1]], '#d4b1e8', '#efd8fa', .7);

    for (const [dx, dy, h, radius] of spires) {
      const center = [x + dx, y + dy];
      taperedTower(center, radius, radius * .88, [[.32, 1.15], [h * .65, .92], [h * .9, .57], [h, .24]], ['#8c63a6', '#c497d9', '#f0d6f9'], '#eedafa90', 8);
      const [tipX, tipY] = project(center, h);
      ctx.fillStyle = '#f4defe';
      ctx.fillRect(tipX - 1.05, tipY - 1.9, 2.1, 3);
      if (h > 1.5) {
        ctx.fillRect(tipX - 1, tipY - 8, 2, 8);
        ctx.fillRect(tipX - 4, tipY - 6, 8, 1.8);
      }
    }
  }

  function gloriesTower() {
    const [x, y] = glories;
    slab(rectangle(x - .31, y - .25, .62, .5), '#7658ab', .09, '#503676', '#654590', '#a484cc', .025);
    const profile = [[.075, .98], [.18, 1], [.29, 1], [.4, 1], [.51, 1], [.62, .996], [.73, .99], [.84, .97], [.95, .9], [1.055, .77], [1.14, .57], [1.20, .34], [1.223, .06]];
    taperedTower(glories, .235, .192, profile, ['#5140a1', '#7760c4', '#a086e2', '#d4b9fa'], '#d9c5f675', 18);
  }

  function raisedLine(points, color, width) {
    ctx.beginPath();
    ctx.moveTo(...project(points[0], points[0][2]));
    for (const point of points.slice(1)) ctx.lineTo(...project(point, point[2]));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function portTower([x, y], braced) {
    const width = .26;
    const depth = .23;
    const height = 1.24;
    const front = y + depth / 2;
    const left = x - width / 2;
    const right = x + width / 2;
    slab(rectangle(x - .19, y - .16, .38, .32), '#9173bc', .1, '#51366f', '#6e5090', '#c39bde', .023);
    slab(rectangle(left, y - depth / 2, width, depth), '#cfb6e9', height, braced ? '#8b70b6' : '#695091', '#a182c8', '#e3c9fa', .1);
    for (let level = .22; level < height; level += .105) line([[left, front], [right, front]], '#e2cdf383', .5, level);
    raisedLine([[x, front, .1], [x, front, height]], '#e9d7fc88', .65);
    if (braced) {
      for (let base = .16; base < 1.1; base += .285) {
        raisedLine([[left, front, base], [right, front, base + .28]], '#f0e0fc', .77);
        raisedLine([[right, front, base], [left, front, base + .28]], '#f0e0fc', .77);
      }
    }
  }

  function venetianTower([x, y]) {
    slab(rectangle(x - .13, y - .12, .26, .24), '#b788b9', .085, '#664578', '#95648f', '#cb9bcc', .025);
    slab(rectangle(x - .089, y - .089, .178, .178), '#cb9dbf', .49, '#744f78', '#ac799e', '#dcb0d1', .085);
    const crown = rectangle(x - .108, y - .108, .216, .216);
    slab(crown, '#d5b3d8', .58, '#785381', '#ad87b6', '#e7c8e7', .49);
    const top = project([x, y], .73);
    for (const [first, second] of [[1, 2], [2, 3]]) {
      polygon([project(crown[first], .58), project(crown[second], .58), top], first === 1 ? '#8d6e9f' : '#bb96cb', '#e1bce6', .6);
    }
    raisedLine([[x, y + .109, .512], [x, y + .109, .563]], '#573967', 1.25);
  }

  function olympicMast() {
    const [x, y] = olympicTower;
    const needle = [x - .2, y];
    taperedTower([x + .13, y], .34, .23, [[.17, 1], [.23, 1], [.27, .82]], ['#8f72aa', '#bc9dcf', '#e3cfef'], '#ead6f6');

    // The curved leg rises from one side of the plinth to the horizontal antenna ring.
    const leg = [[.28, .25], [.29, .47], [.23, .69], [.13, .89], [-.02, 1.076], [-.085, 1.11], [.023, 1.13], [.19, .96], [.32, .75], [.4, .54], [.44, .25]];
    const back = leg.map(([dx, z]) => project([x + dx, y - .07], z));
    const front = leg.map(([dx, z]) => project([x + dx, y + .07], z));
    polygon(back, '#9578ad');
    for (let i = 1; i < leg.length; i++) polygon([back[i - 1], back[i], front[i], front[i - 1]], '#bca1cc');
    polygon(front, '#f1e4fa', '#e3cdea', .65);

    polygon([
      project([needle[0] - .022, y], .87), project([needle[0] + .022, y], .87),
      project([needle[0] + .017, y], 1.29), project(needle, 1.62), project([needle[0] - .017, y], 1.29),
    ], '#f5eafa', '#edddf5', .6);
    const ring = Array.from({ length: 25 }, (_, index) => {
      const angle = index / 24 * Math.PI * 2;
      return [needle[0] + Math.cos(angle) * .262, y + Math.sin(angle) * .209, 1.079 + Math.cos(angle) * .036];
    });
    raisedLine([[x - .43, y, 1.048], [...needle, .89], [x + .05, y, 1.11]], '#bc9ed3', 1.05);
    raisedLine(ring, '#f5eafa', 2.9);
  }

  function collserolaMast() {
    const [x, y] = collserola;
    for (const [dx, dy] of [[-.43, .16], [.36, .23], [.12, -.34]]) {
      raisedLine([[x + dx, y + dy, .15], [x, y, 1.25]], '#d7b5ea86', .68);
    }
    raisedLine([[x, y, .18], [x, y, 1.63]], '#e3c9f1', 1.52);
    taperedTower(collserola, .113, .09, [[.66, .46], [.77, 1], [.91, 1], [1.01, .53]], ['#8661a1', '#be9bd4', '#eedcfa'], '#e5c9f6bb', 10);
    line([[x - .104, y + .015], [x + .104, y + .015]], '#f2dbfc', .72, .86);
  }

  function triumphalArch() {
    const [x, y] = arc;
    const width = .255;
    const depth = .075;
    const arch = Array.from({ length: 9 }, (_, i) => {
      const angle = i / 8 * Math.PI;
      return [Math.cos(angle) * .119, .226 + Math.sin(angle) * .118];
    });
    const face = [[-width, .042], [-width, .49], [width, .49], [width, .042], [.119, .042], ...arch, [-.119, .042]];
    const projectedFace = (side) => face.map(([dx, height]) => project([x + dx, y + side], height));
    slab(rectangle(x - .31, y - .16, .62, .32), '#956ba6', .035, '#614274', '#806398', '#bd95d2', .022);
    polygon(projectedFace(-depth), '#694573', '#b082ac', .75);
    polygon([project([x + width, y - depth], .49), project([x + width, y + depth], .49), project([x + width, y + depth], .042), project([x + width, y - depth], .042)], '#916387', '#bf8cab', .56);
    polygon(projectedFace(depth), '#bb87ab', '#dbc0d8', .72);
    slab(rectangle(x - .271, y - .09, .542, .18), '#dfb5d1', .523, '#8d5e86', '#b781ab', '#ecd1e7', .465);
    raisedLine(arch.map(([dx, height]) => [x + dx, y + depth + .006, height + .027]), '#f2d1e3', .67);
  }

  function colomMonument() {
    const [x, y] = colom;
    slab(rectangle(x - .13, y - .12, .26, .24), '#b68cc8', .095, '#694777', '#90649f', '#d0a8df', .026);
    taperedTower(colom, .066, .059, [[.095, 1.18], [.17, .92], [.21, .65], [.54, .6], [.57, .95], [.61, .85]], ['#7f6399', '#b695cb', '#e7c8ee'], '#e4c7f5c9', 10);
    raisedLine([[x, y, .608], [x, y, .733]], '#ecdbf7', 2);
    raisedLine([[x, y, .701], [x + .047, y + .047, .711]], '#f0e2f9', 1);
    raisedLine([[x, y, .755], [x + .001, y, .755]], '#f3e5fb', 2.05);
  }

  function sailHotel() {
    const [x, y] = hotelW;
    const depth = .092;
    const sail = [[-.29, .10], [-.34, .27], [-.31, .43], [-.225, .57], [-.112, .70], [.03, .81], [.16, .855], [.185, .79], [.185, .10]];
    const back = sail.map(([dx, height]) => project([x + dx, y - depth], height));
    const front = sail.map(([dx, height]) => project([x + dx, y + depth], height));
    slab(rectangle(x - .39, y - .14, .67, .33), '#977dc1', .10, '#614877', '#806598', '#c7aae4', .025);
    polygon(back, '#846bbd', '#cfb9ef', .69);
    for (let i = 0; i < sail.length - 1; i++) polygon([back[i], back[i + 1], front[i + 1], front[i]], '#a98dd2', '#dcc5f4', .48);
    polygon(front, '#71569e', '#d9c0f4', .82);
    for (const [index, [dx, height]] of sail.slice(1, 7).entries()) {
      line([[x + dx + .035, y + depth], [x + .173 - index * .001, y + depth]], '#e2ccf692', .61, height - .025);
    }
  }

  const landmarks = [
    [sagrada, basilica], [glories, gloriesTower], [hotelArts, () => portTower(hotelArts, true)], [mapfre, () => portTower(mapfre, false)],
    ...venetianTowers.map((point) => [point, () => venetianTower(point)]),
    [olympicTower, olympicMast], [collserola, collserolaMast], [arc, triumphalArch], [colom, colomMonument], [hotelW, sailHotel],
  ];
  const buildings = [...city.buildings, ...landmarks.map(([[x, y], draw]) => ({ x, y, draw }))];
  buildings.sort((a, b) => (a.x - b.x) * depthX + (a.y - b.y) * depthY);

  return function drawMap(yaw) {
    sine = Math.sin(yaw);
    cosine = Math.cos(yaw);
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
    ctx.restore();

    for (const { x, y, w, h, height, color, draw } of buildings) {
      if (draw) draw();
      else slab(rectangle(x, y, w, h), color, height, '#553577', '#67438b', '#c39ce582', .038);
    }
  };
}

function prepareCity(canvas, density) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  canvas.width = Math.round(720 * density);
  canvas.height = Math.round(520 * density);
  ctx.setTransform(density, 0, 0, density, 0, 0);
  return createMapRenderer(ctx);
}

export function paintCity(canvas, yaw = restingYaw, density = 1) {
  const draw = prepareCity(canvas, density);
  if (!draw) return false;
  draw(yaw);
  return true;
}

export function animateCity(canvas, motion) {
  // Supersample fine roof outlines on standard-density displays too.
  const draw = prepareCity(canvas, 1.5);
  if (!draw) return;
  draw(restingYaw);
  canvas.dataset.rendered = 'true';
  const entrance = 4700;
  const loop = 16_000;
  let elapsed = 0;
  let lastFrame;
  let lastPaint = -Infinity;
  let frame;
  let visible = false;
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });

  function sync() {
    if (visible && !document.hidden && !motion.matches) {
      canvas.dataset.rendered = 'true';
      frame ??= requestAnimationFrame(rotate);
    } else {
      cancelAnimationFrame(frame);
      frame = undefined;
      lastFrame = undefined;
      if (motion.matches) delete canvas.dataset.rendered;
    }
  }

  function rotate(time) {
    elapsed += time - (lastFrame ?? time);
    lastFrame = time;
    if (time - lastPaint >= 40) {
      const progress = Math.min(elapsed / entrance, 1);
      const eased = progress * progress * (3 - 2 * progress);
      const drift = elapsed < entrance ? .355 * Math.sin(eased * Math.PI) : .16 * (1 - Math.cos((elapsed - entrance) / loop * Math.PI * 2));
      draw(restingYaw + drift);
      lastPaint = time;
    }
    frame = requestAnimationFrame(rotate);
  }

  visibility.observe(canvas);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  sync();
}
