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
const hillContours = hills.flatMap(({ center: [cx, cy], radii: [rx, ry] }) => Array.from({ length: 5 }, (_, layer) => {
  const shrink = 1 - layer * .146;
  const points = Array.from({ length: 38 }, (_, index) => {
    const angle = index / 38 * Math.PI * 2;
    const noise = 1 + .086 * Math.sin(angle * 3 + cx) + .06 * Math.cos(angle * 5 + cy);
    return [cx + Math.cos(angle) * rx * shrink * noise, cy + Math.sin(angle) * ry * shrink * noise];
  });
  return { points, height: .028 + layer * .04, color: `hsl(269 31% ${25 + layer * 3}%)` };
}));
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
const fontMagica = [-4.07, .76];
const campNou = [-4.78, -1.48];
const parkGuell = [.30, -2.40];
const tresXemeneies = [5.02, .50];
// Half-extents of the new grounds. Clear them after laying out the seeded
// neighborhoods so a monument only displaces its immediate neighbors.
const grounds = [
  [fontMagica, .44, .33], [campNou, .71, .64],
  [parkGuell, .59, .54], [tresXemeneies, .51, .28],
];
const landmarkSites = [
  [...sagrada, .62], [...glories, .44], [...hotelArts, .25], [...mapfre, .25],
  ...venetianTowers.map((point) => [...point, .25]), [...arc, .37], [...colom, .22],
];
// Matte materials shared by the street blocks and landmarks, from shaded wall to roof.
const stone = { shadow: '#705183', face: '#a180b4', roof: '#c4a5d9' };
const lilac = { shadow: '#5d477b', face: '#896aa8', roof: '#a88bc9' };
const slate = { shadow: '#55467d', face: '#8071ab', roof: '#ad9dd2' };
const streetMaterials = [lilac, slate, stone, lilac];
const seam = '#cbb7dd70';
const trim = '#d7c4e7';

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function rectangle(x, y, width, height) {
  return [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];
}

const circle = Array.from({ length: 24 }, (_, i) => {
  const angle = i * Math.PI * 2 / 24;
  return [Math.cos(angle), Math.sin(angle)];
});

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
        buildings.push({ x: x + dx, y: y + dy, w, h, height, material: streetMaterials[Math.floor(random() * streetMaterials.length)] });
      }
    }
  }

  for (const [cx, cy, spread, count] of [[-.91, .97, .72, 92], [2.6, .76, .48, 26], [-2.5, .81, .7, 40]]) {
    for (let i = 0; i < count; i++) {
      const x = cx + (random() - .5) * spread * 2;
      const y = cy + (random() - .5) * spread;
      if (y > 1.48 || nearLandmark(x, y) || parks.some(([px, py, radius]) => Math.hypot(x - px, y - py) < radius)) continue;
      const size = .055 + random() * .11;
      buildings.push({ x, y, w: size, h: size * 1.13, height: .05 + random() * .19, material: streetMaterials[Math.floor(random() * streetMaterials.length)] });
    }
  }

  for (const [cx, cy, radius] of parks) {
    for (let i = 0; i < 36; i++) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * radius;
      trees.push([cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance * .62, .7 + random() * 1.45]);
    }
  }

  function overlapsGrounds(x, y, w, h) {
    return grounds.some(([[cx, cy], rx, ry]) =>
      x < cx + rx && x + w > cx - rx && y < cy + ry && y + h > cy - ry);
  }

  const neighbors = buildings.filter(({ x, y, w, h }) => !overlapsGrounds(x, y, w, h));
  for (const building of neighbors) {
    const { x, y, w, h, height } = building;
    building.footprint = rectangle(x, y, w, h);
    // A single recessed attic stays legible on the wider Eixample roofs.
    if (w >= .24 && height > .19) building.attic = rectangle(x + .035, y + .018, w - .085, h - .036);
  }
  return {
    buildings: neighbors,
    blocks: blocks.filter((points) => !overlapsGrounds(points[0][0] - cut, points[0][1], block, block)),
    trees: trees.filter(([x, y]) => !overlapsGrounds(x, y, 0, 0)),
  };
}

const restingYaw = -.32;
let city;

function createMapRenderer(ctx) {
  city ??= makeCity();
  let sine, cosine;
  const depth = (x, y) => x * sine + y * cosine;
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
    const roof = points.map((point) => project(point, height));
    const base = points.map((point) => project(point, bottom));
    for (let index = 0; index < roof.length; index++) {
      const next = (index + 1) % roof.length;
      const width = roof[index][0] - roof[next][0];
      // A wall seen edge-on should lose its outline along with its fill.
      if (width > 0) polygon([roof[index], roof[next], base[next], base[index]], index % 2 ? wallA : wallB, edge, .4 * Math.min(1, width));
    }
    polygon(roof, top, edge, .8);
  }

  function buildingSlab(points, material, height, bottom) {
    slab(points, material.roof, height, material.shadow, material.face, seam, bottom);
  }

  function taperedTower([x, y], rx, ry, profile, material, sides = 12) {
    const colors = [material.shadow, material.face, material.roof];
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
        polygon([low[i], low[j], high[j], high[i]], colors[shade], seam, .4 * Math.min(1, width));
      }
    }
    polygon(rings.at(-1), material.roof, seam, .55);
  }

  const spires = [
    [-.24, -.24, 1.04, .07], [-.105, -.29, 1.15, .077], [.15, -.29, 1.15, .077], [.27, -.23, 1.01, .07],
    [-.13, -.12, 1.23, .089], [.14, -.11, 1.23, .089], [-.10, .12, 1.19, .087], [.15, .13, 1.19, .087],
    [0, .015, 1.59, .135], [-.24, .24, .88, .072], [-.087, .29, 1.01, .076], [.12, .29, 1.01, .076], [.26, .23, .88, .072],
  ];

  function basilica() {
    const [x, y] = sagrada;
    buildingSlab(rectangle(x - .42, y - .4, .84, .8), lilac, .08, .024);
    buildingSlab(rectangle(x - .23, y - .34, .46, .68), stone, .31, .08);
    buildingSlab(rectangle(x - .36, y - .13, .72, .28), stone, .35, .08);
    const ridge = [project([x, y - .34], .48), project([x, y + .34], .48)];
    polygon([project([x - .23, y - .34], .31), ...ridge, project([x - .23, y + .34], .31)], stone.face, seam, .7);
    polygon([ridge[0], project([x + .23, y - .34], .31), project([x + .23, y + .34], .31), ridge[1]], stone.roof, seam, .7);

    for (const [dx, dy, h, radius] of spires) {
      const center = [x + dx, y + dy];
      taperedTower(center, radius, radius * .88, [[.32, 1.15], [h * .65, .92], [h * .9, .57], [h, .24]], stone, 8);
      const [tipX, tipY] = project(center, h);
      ctx.fillStyle = trim;
      ctx.fillRect(tipX - 1.05, tipY - 1.9, 2.1, 3);
      if (h > 1.5) {
        ctx.fillRect(tipX - 1, tipY - 8, 2, 8);
        ctx.fillRect(tipX - 4, tipY - 6, 8, 1.8);
      }
    }
  }

  function gloriesTower() {
    const [x, y] = glories;
    buildingSlab(rectangle(x - .31, y - .25, .62, .5), lilac, .09, .025);
    const profile = [[.075, .98], [.20, 1], [.46, 1], [.72, .99], [.91, .93], [1.055, .77], [1.16, .52], [1.223, .08]];
    taperedTower(glories, .235, .192, profile, slate, 14);
  }

  function raisedLine(points, color, width) {
    ctx.beginPath();
    ctx.moveTo(...project(points[0], points[0][2]));
    for (const point of points.slice(1)) ctx.lineTo(...project(point, point[2]));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  // Extrude a clockwise outline in the x/height plane. Draw only outward-facing sides.
  function verticalSlab(x, y, outline, halfDepth, material, strokeWidth) {
    const face = (side) => outline.map(([dx, height]) => project([x + dx, y + side], height));
    const back = face(-halfDepth);
    const front = face(halfDepth);
    for (let i = 0; i < outline.length; i++) {
      const j = (i + 1) % outline.length;
      const [ax, ay] = back[i];
      const [bx, by] = back[j];
      const [fx, fy] = front[i];
      const area = (bx - ax) * (fy - ay) - (by - ay) * (fx - ax);
      if (area > 0) polygon([back[i], back[j], front[j], front[i]], material.roof, seam, .5 * Math.min(1, area));
    }
    polygon(cosine >= 0 ? front : back, cosine >= 0 ? material.face : material.shadow,
      seam, strokeWidth * Math.min(1, 8 * Math.abs(cosine)));
  }

  function frontDetail(draw) {
    if (cosine <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, 8 * cosine);
    draw();
    ctx.restore();
  }

  function portTower([x, y], braced) {
    const width = .26;
    const depth = .23;
    const height = 1.24;
    const front = y + depth / 2;
    const left = x - width / 2;
    const right = x + width / 2;
    buildingSlab(rectangle(x - .19, y - .16, .38, .32), lilac, .1, .023);
    buildingSlab(rectangle(left, y - depth / 2, width, depth), braced ? slate : lilac, height, .1);
    frontDetail(() => {
      for (let level = .32; level < height; level += .23) line([[left, front], [right, front]], seam, .65, level);
      if (braced) {
        for (let base = .15; base < 1; base += .35) {
          raisedLine([[left, front, base], [right, front, base + .35]], trim, .75);
          raisedLine([[right, front, base], [left, front, base + .35]], trim, .75);
        }
      }
    });
  }

  function venetianTower([x, y]) {
    buildingSlab(rectangle(x - .13, y - .12, .26, .24), lilac, .085, .025);
    buildingSlab(rectangle(x - .089, y - .089, .178, .178), stone, .49, .085);
    const crown = rectangle(x - .108, y - .108, .216, .216);
    buildingSlab(crown, stone, .58, .49);
    const top = project([x, y], .73);
    const roof = crown.map((point) => project(point, .58));
    for (let i = 0; i < roof.length; i++) {
      const next = roof[(i + 1) % roof.length];
      const width = roof[i][0] - next[0];
      if (width > 0) polygon([roof[i], next, top], i % 2 ? stone.face : stone.roof, seam, .6 * Math.min(1, width));
    }
    frontDetail(() => raisedLine([[x, y + .109, .512], [x, y + .109, .563]], stone.shadow, 1.25));
  }

  function olympicMast() {
    const [x, y] = olympicTower;
    const needle = [x - .2, y];
    taperedTower([x + .13, y], .34, .23, [[.17, 1], [.23, 1], [.27, .82]], slate);

    // The curved leg rises from one side of the plinth to the horizontal antenna ring.
    const leg = [[.28, .25], [.29, .47], [.23, .69], [.13, .89], [-.02, 1.076], [-.085, 1.11], [.023, 1.13], [.19, .96], [.32, .75], [.4, .54], [.44, .25]];
    verticalSlab(x, y, leg, .07, { shadow: slate.shadow, face: slate.roof, roof: slate.face }, .65);

    polygon([
      project([needle[0] - .022, y], .87), project([needle[0] + .022, y], .87),
      project([needle[0] + .017, y], 1.29), project(needle, 1.62), project([needle[0] - .017, y], 1.29),
    ], trim, seam, .6);
    const ring = Array.from({ length: 25 }, (_, index) => {
      const angle = index / 24 * Math.PI * 2;
      return [needle[0] + Math.cos(angle) * .262, y + Math.sin(angle) * .209, 1.079 + Math.cos(angle) * .036];
    });
    raisedLine([[x - .43, y, 1.048], [...needle, .89], [x + .05, y, 1.11]], slate.roof, 1.05);
    raisedLine(ring, trim, 2.15);
  }

  function collserolaMast() {
    const [x, y] = collserola;
    for (const [dx, dy] of [[-.43, .16], [.36, .23], [.12, -.34]]) {
      raisedLine([[x + dx, y + dy, .15], [x, y, 1.25]], seam, .68);
    }
    raisedLine([[x, y, .18], [x, y, 1.63]], trim, 1.52);
    taperedTower(collserola, .113, .09, [[.66, .46], [.77, 1], [.91, 1], [1.01, .53]], slate, 10);
    line([[x - .104, y + .015], [x + .104, y + .015]], slate.roof, .72, .86);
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
    buildingSlab(rectangle(x - .31, y - .16, .62, .32), lilac, .035, .022);
    verticalSlab(x, y, face, depth, stone, .72);
    buildingSlab(rectangle(x - .271, y - .09, .542, .18), stone, .523, .465);
    frontDetail(() => raisedLine(arch.map(([dx, height]) => [x + dx, y + depth + .006, height + .027]), stone.roof, .67));
  }

  function colomMonument() {
    const [x, y] = colom;
    buildingSlab(rectangle(x - .13, y - .12, .26, .24), stone, .095, .026);
    taperedTower(colom, .066, .059, [[.095, 1.18], [.17, .92], [.21, .65], [.54, .6], [.57, .95], [.61, .85]], lilac, 10);
    raisedLine([[x, y, .608], [x, y, .733]], trim, 2);
    raisedLine([[x, y, .701], [x + .047, y + .047, .711]], trim, 1);
    raisedLine([[x, y, .755], [x + .001, y, .755]], trim, 2.05);
  }

  function sailHotel() {
    const [x, y] = hotelW;
    const depth = .092;
    const sail = [[-.29, .10], [-.34, .27], [-.31, .43], [-.225, .57], [-.112, .70], [.03, .81], [.16, .855], [.185, .79], [.185, .10]];
    buildingSlab(rectangle(x - .39, y - .14, .67, .33), lilac, .10, .025);
    verticalSlab(x, y, sail, depth, slate, .82);
    frontDetail(() => {
      for (const index of [1, 3, 5]) {
        const [dx, height] = sail[index];
        line([[x + dx + .035, y + depth], [x + .17, y + depth]], seam, .65, height - .025);
      }
    });
  }

  function magicFountain() {
    const [x, y] = fontMagica;
    taperedTower(fontMagica, .43, .29, [[.032, .91], [.095, 1]], stone, 24);
    const water = circle.map(([u, v]) => project([x + .38 * u, y + .246 * v], .097));
    polygon(water, slate.face, seam, .6);

    // Model one still fountain display, with a central plume and outward fans.
    for (const [u, v, lift] of [[-.32, -.07, .24], [.32, -.07, .24], [-.17, -.04, .32],
      [-.055, .035, .43], [.065, .04, .41], [.17, -.04, .32], [-.30, .11, .18], [.30, .11, .18]]) {
      ctx.beginPath();
      ctx.moveTo(...project([x + .25 * u, y + .25 * v], .10));
      ctx.quadraticCurveTo(...project([x + u * .68, y + v * .68], .10 + 2 * lift),
        ...project([x + u, y + v], .10));
      ctx.strokeStyle = trim;
      ctx.lineWidth = lift > .4 ? 1.8 : 1.05;
      ctx.stroke();
    }
  }

  function stadium() {
    const [x, y] = campNou;
    // Turn the pitch across the Eixample axes, with its north end inland.
    const pitchPoint = (u, v) => [x + .82 * u + .57 * v, y - .57 * u + .82 * v];
    const ring = (rx, ry) => circle.map(([u, v]) => pitchPoint(u * rx, v * ry));
    buildingSlab(ring(.63, .435), slate, .10, .035);
    slab(ring(.67, .47), lilac.roof, .31, lilac.face, lilac.face, seam, .10);
    const opening = ring(.608, .412).map((point) => project(point, .31));
    polygon(opening, stone.face, seam, .65);
    // The near rim hides anything below it, including the recessed pitch.
    ctx.save();
    ctx.clip();
    polygon(ring(.55, .35).map((point) => project(point, .245)), lilac.face, stone.roof, .85);
    polygon(ring(.46, .28).map((point) => project(point, .19)), slate.face, seam, .7);
    const pitch = rectangle(-.335, -.176, .67, .352).map(([u, v]) => pitchPoint(u, v));
    polygon(pitch.map((point) => project(point, .165)), slate.shadow, trim, .8);
    line([pitchPoint(0, -.176), pitchPoint(0, .176)], trim, .7, .165);
    polygon(ring(.053, .053).map((point) => project(point, .165)), null, trim, .55);
    for (const end of [-1, 1]) {
      line([[.335, -.086], [.25, -.086], [.25, .086], [.335, .086]].map(([u, v]) => pitchPoint(end * u, v)), seam, .65, .165);
    }
    ctx.restore();
  }

  function guellTerrace() {
    const [x, y] = parkGuell;
    taperedTower(parkGuell, .56, .46, [[.032, 1], [.085, .96]], lilac, 24);

    // Nature Square sits on the colonnade, with the stair and gatehouses below.
    const bench = Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      return [x - .46 + .92 * t, y + .035 + .061 * Math.cos(6 * Math.PI * t)];
    });
    buildingSlab(rectangle(x - .40, y - .19, .80, .14), slate, .295, .085);
    for (let i = 0; i < 7; i++) {
      const [cx, cy] = bench[i * 4];
      raisedLine([[cx, cy - .035, .08], [cx, cy - .055, .30]], stone.roof, 2.9);
    }
    const terrace = [[x - .46, y - .23], [x + .46, y - .23], ...bench.toReversed()];
    buildingSlab(terrace, stone, .34, .285);
    line(bench, trim, 1.65, .36);
    for (let i = 0; i < 3; i++) {
      buildingSlab(rectangle(x - .16 + i * .015, y + .09, .32 - i * .03, .32 - i * .075), stone, .105 + i * .045, .082);
    }
    for (const [dx, tall] of [[-.33, true], [.33, false]]) {
      const lodge = [x + dx, y + .30];
      buildingSlab(rectangle(lodge[0] - .102, lodge[1] - .073, .204, .146), stone, .235, .085);
      taperedTower(lodge, .135, .106, [[.23, 1], [.315, .85], [.365, .31]], lilac, 10);
      if (tall) {
        taperedTower(lodge, .052, .045, [[.345, 1], [.48, .74], [.51, 1.05], [.56, .26]], slate, 8);
        raisedLine([[lodge[0], lodge[1], .55], [lodge[0], lodge[1], .635]], trim, 1.15);
        line([[lodge[0] - .031, lodge[1]], [lodge[0] + .031, lodge[1]]], trim, 1.1, .61);
      }
    }
  }

  function threeChimneys() {
    const [x, y] = tresXemeneies;
    buildingSlab(rectangle(x - .47, y - .18, .94, .39), lilac, .075, .028);
    const hall = rectangle(x - .45, y + .11, .90, .14);
    if (cosine < 0) buildingSlab(hall, slate, .225, .075);
    const offsets = depth(1, -.055) < 0 ? [.29, .01, -.31] : [-.31, .01, .29];
    for (const dx of offsets) {
      const shaft = [x + dx, y - .055 * dx];
      // Each stack rises from its own tall boiler house and ends in a metal tip.
      buildingSlab(rectangle(shaft[0] - .115, shaft[1] - .105, .23, .21), slate, .77, .075);
      taperedTower(shaft, .072, .071, [[.77, 1.10], [1.48, .87]], stone, 10);
      taperedTower(shaft, .061, .061, [[1.48, 1], [1.645, 1]], slate, 10);
    }
    if (cosine >= 0) buildingSlab(hall, slate, .225, .075);
  }

  const landmarks = [
    [sagrada, basilica], [glories, gloriesTower], [hotelArts, () => portTower(hotelArts, true)], [mapfre, () => portTower(mapfre, false)],
    ...venetianTowers.map((point) => [point, () => venetianTower(point)]),
    [olympicTower, olympicMast], [collserola, collserolaMast], [arc, triumphalArch], [colom, colomMonument], [hotelW, sailHotel],
    [fontMagica, magicFountain], [campNou, stadium], [parkGuell, guellTerrace], [tresXemeneies, threeChimneys],
  ];
  const buildings = [
    ...city.buildings.map((building) => ({ ...building, x: building.x + building.w / 2, y: building.y + building.h / 2 })),
    ...landmarks.map(([[x, y], draw]) => ({ x, y, draw })),
  ];

  return function drawMap(yaw) {
    sine = Math.sin(yaw);
    cosine = Math.cos(yaw);
    for (const building of buildings) building.depth = depth(building.x, building.y);
    buildings.sort((a, b) => a.depth - b.depth);
    spires.sort(([ax, ay], [bx, by]) => depth(ax - bx, ay - by));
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

    for (const { points, height, color } of hillContours) {
      polygon(points.map((point) => project(point, height)), color, '#ad83d273', .7);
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

    for (const { footprint, attic, material, height, draw } of buildings) {
      if (draw) draw();
      else {
        const cornice = attic ? height - .055 : height;
        buildingSlab(footprint, material, cornice, .038);
        if (attic) buildingSlab(attic, material, height, cornice);
      }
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

function createCityAnimation(canvas, compact) {
  // The original 720px surface already supersamples the narrow layout.
  const draw = prepareCity(canvas, compact ? 1 : 1.5);
  if (!draw) return;
  const entrance = 4700;
  const loop = 16_000;
  const returnDuration = 1350;
  let elapsed = 0;
  let lastFrame;
  let frame;
  let painted = false;
  let running = false;
  let scrolling = false;
  let yaw = restingYaw;
  let grabYaw;
  let dragYaw;
  let returnFrom;

  function paint(angle) {
    if (painted && angle === yaw) return;
    draw(angle);
    yaw = angle;
    if (!painted) {
      painted = true;
      self.postMessage('painted');
    }
  }

  function schedule(delay) {
    if (running) frame ??= setTimeout(render, delay);
  }

  function stopFrame() {
    clearTimeout(frame);
    frame = undefined;
    lastFrame = undefined;
  }

  function frameDelay() {
    if (scrolling) return 120;
    if (returnFrom !== undefined) return 32;
    return compact ? 50 : 40;
  }

  function render() {
    frame = undefined;
    if (grabYaw !== undefined) {
      paint(dragYaw);
      return;
    }

    const time = performance.now();
    elapsed += time - (lastFrame ?? time);
    lastFrame = time;
    if (returnFrom !== undefined) {
      const progress = Math.min(elapsed / returnDuration, 1);
      const eased = progress * progress * (3 - 2 * progress);
      paint(restingYaw + (returnFrom - restingYaw) * (1 - eased));
      if (progress === 1) {
        returnFrom = undefined;
        elapsed = entrance;
      }
    } else {
      const progress = Math.min(elapsed / entrance, 1);
      const eased = progress * progress * (3 - 2 * progress);
      const drift = elapsed < entrance ? .355 * Math.sin(eased * Math.PI) : .16 * (1 - Math.cos((elapsed - entrance) / loop * Math.PI * 2));
      paint(restingYaw + drift);
    }
    schedule(frameDelay());
  }

  return {
    setRunning(value) {
      running = value;
      if (running) schedule(0);
      else stopFrame();
    },
    setScrolling(value) {
      scrolling = value;
      if (!running || frame === undefined || grabYaw !== undefined) return;
      clearTimeout(frame);
      frame = undefined;
      schedule(frameDelay());
    },
    grab() {
      stopFrame();
      grabYaw = dragYaw = yaw;
      returnFrom = undefined;
    },
    drag(offset) {
      if (grabYaw === undefined) return;
      const relativeYaw = grabYaw + offset - restingYaw;
      // Keep the angle within a half turn of rest so release takes the shorter path.
      dragYaw = restingYaw + Math.atan2(Math.sin(relativeYaw), Math.cos(relativeYaw));
      schedule(16);
    },
    release() {
      if (grabYaw === undefined) return;
      grabYaw = undefined;
      stopFrame();
      returnFrom = yaw;
      elapsed = 0;
      schedule(0);
    },
  };
}

// The same module also exports paintCity for the static illustration and its visual tests.
if (typeof document === 'undefined' && typeof self !== 'undefined') {
  let settings;
  let animation;
  self.onmessage = ({ data }) => {
    if (data === 'pause') {
      animation?.setRunning(false);
    } else if (data === 'resume') {
      animation ??= createCityAnimation(settings.surface, settings.compact);
      if (animation) animation.setRunning(true);
      else self.postMessage('unavailable');
    } else if (data === 'grab') {
      animation?.grab();
    } else if (data === 'release') {
      animation?.release();
    } else if (data.type === 'drag') {
      animation?.drag(data.offset);
    } else if (data.type === 'scroll') {
      animation?.setScrolling(data.active);
    } else if (data.type === 'init') {
      settings = data;
      self.postMessage('ready');
    }
  };
}
