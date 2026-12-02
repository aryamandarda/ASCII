// Screen-space survey of Back Bay. Shore coordinates are shared by the concrete,
// the boulevard and its moving occupants, so the lanes stay on the curve.
window.MarineCity = (() => {
  const B = BackBay,
    { hash, clamp, mix, blend, rgb } = B;
  const dye = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
  const plaster = ['edd1a0', '72b7aa', 'd78268', 'e6b863', '78afc6', 'ad87a1', 'f0ddba', 'a2b887'].map(dye);
  const windowLight = ['#ffd598', '#ffae63', '#ffedb9', '#addde0', '#e6ba8f', '#bad1ab'];
  const scaleAt = (y) => 0.035 + 1.08 * Math.pow(clamp((y - 214) / 390, 0, 1.35), 0.93);
  function streetX(y, offset = 0) {
    return B.interpolate(B.wall, y, 1) + offset * scaleAt(y);
  }
  function poly(g, points, color) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
    g.closePath();
    g.fill();
  }
  function line(g, points, color, width = 1) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
    g.stroke();
  }
  function ellipse(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    g.fill();
  }
  function strip(g, a, b, color, y0 = 218, y1 = 660) {
    const p = [],
      q = [];
    for (let y = y0; y < y1; y += 3) {
      p.push([streetX(y, a), y]);
      q.push([streetX(y, b), y]);
    }
    p.push([streetX(y1, a), y1]);
    q.push([streetX(y1, b), y1]);
    poly(g, p.concat(q.reverse()), color);
  }
  function material(base, light, exposure = 1) {
    const night = light.dark * 0.73 + light.lights * 0.27;
    return rgb(
      base.map(
        (v, i) =>
          v * exposure * (1 - night * 0.65) * (light.wet ? 0.78 : 1) +
          [1, 4, 9][i] +
          light.warm * [24, 8, -6][i],
      ),
    );
  }
  function skyline(g, L, minute) {
    const dark = L.colors[4],
      haze = L.colors[1],
      glass = [
        [89, 134, 147],
        [162, 145, 137],
        [156, 173, 165],
        [125, 123, 146],
      ];
    // Three staggered rows: the silhouette of Malabar Hill, the apartment towers,
    // then the closer, busy line of workshops and roofs at the far water's edge.
    for (let layer = 0; layer < 3; layer++) {
      const far = layer === 0;
      let x = -9,
        i = 0;
      while (x < 1010) {
        const id = i + layer * 317,
          w = 3 + hash(id, 18) * (far ? 10 : 14);
        const shore = 211 + Math.pow(Math.max(0, x) / 1000, 2.3) * 32;
        const base = shore - 8 + layer * 3;
        const ridge =
          10 * Math.exp(-(((x - 78) / 90) ** 2)) +
          19 * Math.exp(-(((x - 282) / 88) ** 2)) +
          15 * Math.exp(-(((x - 547) / 105) ** 2));
        const h = 4 + hash(id, 24) * (far ? 32 : layer === 1 ? 21 : 9) + (far ? ridge : 0);
        const y = base - h;
        const color = blend(glass[id % glass.length], haze, far ? 0.32 : 0.09);
        const face = material(color, L, far ? 0.87 : 0.86);
        g.fillStyle = face;
        g.fillRect(x, y, w, h + 2);
        g.fillStyle = rgb(blend(dark, color, 0.2 + (1 - L.lights) * 0.27));
        g.fillRect(x + w * 0.72, y + 1, w * 0.3, h);
        if (id % 4 === 0) {
          g.fillStyle = face;
          g.fillRect(x + w * 0.16, y - 2, w * 0.55, 3);
        }
        if (id % 11 === 0)
          line(
            g,
            [
              [x + w * 0.48, y],
              [x + w * 0.48, y - 4 - h * 0.08],
            ],
            face,
            0.8,
          );
        const rows = Math.floor(h / 3.5),
          cols = Math.max(2, Math.floor(w / 2.6));
        for (let r = 1; r < rows; r++)
          for (let c = 0; c < cols; c++) {
            const v = hash(id * 23 + c, r),
              lit = v < (0.1 + 0.65 * L.lights) * (0.6 + 0.4 * hash(id, 113));
            g.fillStyle = lit
              ? windowLight[Math.floor(hash(id + c, r + 54) * 6)]
              : rgb(blend(dark, color, far ? 0.4 : 0.24));
            g.globalAlpha = lit ? 0.5 + 0.41 * L.lights : 0.48;
            g.fillRect(
              x + 0.6 + (c * (w - 1)) / cols,
              y + r * 3.5,
              Math.min(1.55, (w / cols) * 0.62),
              far ? 1 : 1.35,
            );
          }
        g.globalAlpha = 1;
        x += w * (0.73 + 0.32 * hash(id, 26));
        i++;
      }
    }
    // Distinct profiles across Back Bay: stepped crowns, narrow residential
    // shafts, twin wings and vertical service cores rise through the haze.
    for (const [id, x, y, w, h, shape] of [
      [1, 40, 209, 8, 29, 1],
      [2, 80, 209, 7, 34, 2],
      [3, 128, 208, 13, 24, 0],
      [4, 219, 214, 12, 39, 1],
      [5, 267, 215, 15, 48, 1],
      [6, 294, 215, 9, 35, 0],
      [7, 344, 218, 7, 56, 2],
      [8, 444, 222, 11, 40, 1],
      [9, 496, 224, 13, 54, 0],
      [10, 540, 226, 10, 50, 2],
      [11, 572, 226, 9, 39, 1],
      [12, 890, 239, 17, 47, 0],
      [13, 969, 239, 11, 51, 2],
    ]) {
      const face = material(blend([145, 159, 167], plaster[id % 8], 0.25), L, 0.91);
      const shade = material([92, 115, 130], L, 0.84);
      g.fillStyle = face;
      g.fillRect(x, y - h, w, h);
      g.fillStyle = shade;
      g.fillRect(x + w * 0.66, y - h + 1, w * 0.34, h - 1);
      if (shape === 1) {
        g.fillStyle = face;
        g.fillRect(x + w * 0.2, y - h - 3, w * 0.57, 4);
      }
      if (shape === 2)
        poly(
          g,
          [
            [x, y - h + 3],
            [x + w * 0.6, y - h - 4],
            [x + w, y - h + 3],
          ],
          face,
        );
      for (let j = 1; j < h / 3; j++)
        for (let k = 0; k < 3; k++) {
          g.fillStyle = hash(id * 9 + k, j) < L.lights * 0.57 ? windowLight[(j + k) % 6] : shade;
          g.fillRect(x + 1 + k * w * 0.27, y - h + j * 3, 1.35, 1.05);
        }
      if (shape !== 1)
        line(
          g,
          [
            [x + w * 0.59, y - h + 1],
            [x + w * 0.59, y - 2],
          ],
          face,
          0.85,
        );
    }
    const shore = B.coast.slice(0, 14);
    line(g, shore, rgb(blend(dark, haze, 0.39)), 2.3);
    for (let i = 0; i < 187; i++) {
      const x = i * 3.55,
        y = 212 + Math.max(0, x - 110) ** 2 * 0.000071;
      if (x > 592) break;
      g.fillStyle = windowLight[i % 5];
      g.globalAlpha = 0.25 + 0.7 * L.lights;
      g.fillRect(x, y - 1, 1.6, 0.98);
    }
    g.globalAlpha = 1;
  }
  function stadium(g, L, x, y, w, h, match, id) {
    const stone = material([194, 181, 153], L),
      grass = match ? '#71ad75' : material([62, 127, 78], L);
    ellipse(g, x, y + 2, w, h + 3, material([116, 135, 143], L));
    ellipse(g, x, y, w, h, stone);
    ellipse(g, x, y, w * 0.9, h * 0.8, material([85, 111, 126], L));
    ellipse(g, x, y + 1, w * 0.76, h * 0.59, grass);
    g.save();
    g.beginPath();
    g.ellipse(x, y + 1, w * 0.74, h * 0.58, 0, 0, 2 * Math.PI);
    g.clip();
    g.globalAlpha = 0.17;
    g.fillStyle = match ? '#eff8af' : '#c7d885';
    for (let i = -4; i < 5; i += 2) g.fillRect(x + i * w * 0.2, y - h, w * 0.2, h * 2);
    g.globalAlpha = 1;
    g.fillStyle = match ? '#e4cf99' : '#aaa67d';
    g.fillRect(x - w * 0.09, y + 0.4, w * 0.18, Math.max(1, h * 0.16));
    g.restore();
    for (let i = 0; i < 118; i++) {
      const angle = hash(i, 22) * Math.PI * 2,
        radius = 0.8 + hash(i, 48) * 0.14;
      g.fillStyle = match ? windowLight[i % 6] : material(plaster[i % 8], L, 0.75);
      g.fillRect(x + Math.cos(angle) * w * radius, y + Math.sin(angle) * h * radius, 1.1 + id * 0.15, 0.9);
    }
    if (id === 2) {
      for (let r = 0.85; r < 1; r += 0.045) {
        g.strokeStyle = material([131, 150, 156], L);
        g.lineWidth = 1.4;
        g.beginPath();
        g.ellipse(x, y, w * r, h * r, 0.0, 2.6, 5.99);
        g.stroke();
      }
      g.strokeStyle = material([198, 177, 163], L);
      g.lineWidth = 5;
      g.beginPath();
      g.ellipse(x, y - 1, w * 0.94, h * 0.94, 0, 3.48, 5.37);
      g.stroke();
      for (let i = 0; i < 12; i++) {
        const a = 3.5 + i * 0.16;
        line(
          g,
          [
            [x + Math.cos(a) * w * 0.9, y + Math.sin(a) * h * 0.9],
            [x + Math.cos(a) * w * 0.99, y + Math.sin(a) * h * 0.99],
          ],
          material([117, 130, 125], L),
          1,
        );
      }
    }
    if (id === 1)
      for (const [dx, dy] of [
        [-0.85, 0.1],
        [-0.47, -0.85],
        [0.51, -0.81],
        [0.88, 0.25],
      ]) {
        const xx = x + w * dx,
          yy = y + h * dy,
          head = yy - 13;
        line(
          g,
          [
            [xx, yy],
            [xx - 1.5, head],
          ],
          material([182, 193, 181], L),
          1.2,
        );
        g.fillStyle = match ? '#ffffdd' : material([142, 158, 157], L);
        g.fillRect(xx - 4.4, head - 1.2, 6.3, 1.9);
      }
  }
  // Four corners of a seafront block: near and far on the street, then inland.
  // A floor plan projects into both visible façades. Roof additions sit on the
  // same plane, and balconies follow the front around the sea-facing corner.
  function block(g, L, near, far, offset, depth, height, seed, style, t) {
    const u = scaleAt(near),
      x = streetX(near, offset),
      v = streetX(far, offset) - x,
      dy = far - near;
    const dx = depth * u,
      slant = dx * (0.09 + 0.055 * hash(seed, 8));
    const point = (a, b, z) => [x + a * v + b * dx, near + a * dy + b * slant - z];
    const face = (coords, color) =>
      poly(
        g,
        coords.map((a) => point(...a)),
        color,
      );
    const wall = plaster[seed % 8],
      front = material(wall, L, 0.95),
      side = material(wall, L, 0.67);
    const trim = material(blend(wall, [255, 242, 197], 0.58), L, 1.07),
      shadow = material(blend(wall, [38, 49, 67], 0.64), L, 0.83);
    const roofBase = [
      [193, 181, 151],
      [156, 170, 157],
      [188, 160, 144],
      [179, 179, 160],
    ][seed % 4];
    const roof = material(blend(roofBase, wall, 0.22), L, 0.96);
    face(
      [
        [0, 0, 0],
        [1, 0, 0],
        [1, 0, height],
        [0, 0, height],
      ],
      front,
    );
    face(
      [
        [0, 0, 0],
        [0, 1, 0],
        [0, 1, height],
        [0, 0, height],
      ],
      side,
    );
    const floors = Math.max(3, Math.min(10, Math.round(height / (4.6 * u + 1.25)))),
      step = height / floors;
    const round = style === 1 || style === 3;
    if (round) {
      const r = 5.5 * u;
      g.fillStyle = front;
      g.fillRect(x - r, near - height, r * 2, height);
      for (let f = 0; f < floors; f++) {
        const y = near - f * step;
        ellipse(g, x, y, r * 1.18, r * 0.35, shadow);
        ellipse(g, x, y - 1.1 * u, r * 1.2, r * 0.32, trim);
      }
      ellipse(g, x, near - height, r * 1.26, r * 0.4, roof);
    }
    const nFront = style === 2 ? 8 : 6,
      nSide = Math.max(3, Math.round(depth / 14));
    function facade(along, n) {
      for (let floor = 0; floor < floors; floor++) {
        const z = floor * step;
        for (let j = 0; j < n; j++) {
          const index = seed * 73 + j + (along ? 0 : 14),
            lo = (j + 0.13) / n,
            hi = (j + 0.85) / n;
          const routine = 0.65 + 0.35 * Math.sin(t / 80 + hash(index, floor + 82) * 6.28);
          const lit = hash(index, floor) < L.lights * (0.39 + 0.44 * hash(index, 30)) * routine + 0.035;
          const color = lit
            ? windowLight[Math.floor(hash(index, 61 + floor) * 6)]
            : material(blend([31, 57, 72], wall, 0.1 + 0.17 * hash(index, floor + 91)), L, 0.8);
          const Z = z + step * 0.2,
            H = z + step * 0.79;
          if (along)
            face(
              [
                [lo, -0.008, Z],
                [hi, -0.008, Z],
                [hi, -0.008, H],
                [lo, -0.008, H],
              ],
              color,
            );
          else
            face(
              [
                [-0.01, lo, Z],
                [-0.01, hi, Z],
                [-0.01, hi, H],
                [-0.01, lo, H],
              ],
              color,
            );
          if (u > 0.65 && (j + floor) % 4 === 0) {
            const p = along ? point(lo, 0, Z - 1) : point(0, lo, Z - 1);
            g.fillStyle = material([178, 180, 166], L);
            g.fillRect(p[0], p[1], 2.6 * u, 1.6 * u);
          }
        }
        if (style !== 2 || floor % 2 === 0) {
          const b = style === 1 ? -0.08 : -0.035;
          line(
            g,
            [point(0.98, b, z + 0.1), point(-0.015, b, z + 0.1), point(-0.015, 0.95, z + 0.1)],
            shadow,
            Math.max(0.65, 2.7 * u),
          );
          line(
            g,
            [point(0.98, b, z + u), point(-0.015, b, z + u), point(-0.015, 0.95, z + u)],
            trim,
            Math.max(0.6, 1.45 * u),
          );
        }
      }
    }
    facade(true, nFront);
    facade(false, nSide);
    face(
      [
        [0, 0, height],
        [1, 0, height],
        [1, 1, height],
        [0, 1, height],
      ],
      roof,
    );
    line(
      g,
      [
        point(1, 0.99, height),
        point(1, 0, height),
        point(0, 0, height),
        point(0, 1, height),
        point(1, 1, height),
      ],
      trim,
      Math.max(0.9, 2.4 * u),
    );
    if (style === 1 || style === 3) {
      // Streamline Moderne vertical stair fin and its parallel ribs.
      for (let j = 0; j < 3; j++) {
        const a = 0.3 + j * 0.049;
        line(
          g,
          [point(a, -0.055, 0), point(a, -0.055, height + u * (8 - j * 1.9))],
          trim,
          Math.max(0.8, 2.3 * u),
        );
      }
    }
    face(
      [
        [0.28, 0.27, height],
        [0.69, 0.27, height],
        [0.69, 0.27, height + 5 * u],
        [0.28, 0.27, height + 5 * u],
      ],
      side,
    );
    face(
      [
        [0.28, 0.27, height + 5 * u],
        [0.69, 0.27, height + 5 * u],
        [0.69, 0.72, height + 5 * u],
        [0.28, 0.72, height + 5 * u],
      ],
      material(blend(roofBase, plaster[(seed + 2) % 8], 0.23), L, 0.91),
    );
    for (let j = 0; j < (style === 2 ? 2 : 1); j++) {
      const [rx, ry] = point(0.75, 0.3 + j * 0.32, height + 2 * u);
      g.fillStyle = material([62, 66, 65], L);
      g.fillRect(rx, ry - 3.8 * u, 5 * u, 4.3 * u);
      ellipse(g, rx + 2.5 * u, ry - 3.8 * u, 2.5 * u, 1.1 * u, material([113, 122, 110], L));
    }
    if (u > 0.24) {
      // Clotheslines, lift headhouses, ribbed awnings and roof tanks break up
      // the large foreground terraces at the angle of the actual roof plane.
      for (let j = 0; j < 9; j++) {
        const a = 0.08 + hash(j, seed + 1) * 0.78,
          b = 0.1 + hash(seed, j + 9) * 0.78;
        const p = point(a, b, height + 0.3);
        g.fillStyle = material(j % 4 === 0 ? [81, 113, 82] : [147, 146, 129], L, 0.85);
        g.fillRect(p[0], p[1] - 1.4 * u, 2.4 * u + u * hash(seed, j), 1.7 * u);
      }
      line(
        g,
        [
          point(0.08, 0.06, height + 2 * u),
          point(0.92, 0.06, height + 2 * u),
          point(0.92, 0.96, height + 2 * u),
        ],
        shadow,
        0.7 + u * 0.75,
      );
      for (let j = 0; j < 4; j++) {
        const a = 0.065 + j * 0.055,
          b = 0.64,
          pp = point(a, b, height + 2.2 * u);
        g.fillStyle = material(plaster[(j + seed) % 8], L, 1.15);
        g.fillRect(pp[0], pp[1], 2.4 * u, 2.1 * u);
      }
      for (let j = 0; j < 4; j++)
        line(
          g,
          [point(0.33 + j * 0.08, 0.3, height + 5.3 * u), point(0.33 + j * 0.08, 0.7, height + 5.3 * u)],
          shadow,
          Math.max(0.6, u * 0.9),
        );
    }
    if (style === 3) {
      const p = point(0.82, 0.67, height);
      line(g, [p, [p[0], p[1] - 11 * u]], shadow, 1);
    }
  }
  function tree(g, L, x, y, s, seed) {
    if (s <= 0) return;
    line(
      g,
      [
        [x, y],
        [x + s * 0.22, y - s * 1.6],
      ],
      material([91, 78, 60], L),
      Math.max(1, s * 0.24),
    );
    const colors = [
      [59, 104, 91],
      [72, 116, 86],
      [91, 128, 83],
      [38, 81, 80],
    ];
    for (let i = 0; i < 7; i++)
      ellipse(
        g,
        x + (hash(seed, i) - 0.5) * s * 1.4,
        y - s * (1.1 + 0.8 * hash(i, seed + 1)),
        s * (0.43 + 0.25 * hash(i, seed)),
        s * 0.55,
        material(colors[i % 4], L),
      );
  }
  function inland(g, L) {
    // Foreshortened city blocks fill the land behind the ribbon of sea-facing
    // apartments. Project these in depth order, leaving lots for the grounds.
    let id = 0;
    for (let base = 232; base < 720; ) {
      const u = scaleAt(base),
        pitch = 5 + u * 28;
      let x = streetX(base, 143) - 4;
      while (x < 1050) {
        const seed = id++,
          w = (22 + hash(seed, 60) * 48) * u + 3;
        const y = base + hash(seed, 92) * pitch * 0.31,
          deep = pitch * (0.56 + 0.29 * hash(seed, 41));
        const h = (26 + 55 * hash(seed, 21)) * u + 1,
          dx = deep * (0.64 + 0.6 * hash(seed, 59));
        const sideDrop = w * (hash(seed, 48) * 0.16 + 0.035),
          room = plaster[seed % 8];
        const inGround =
          (Math.abs(x + w * 0.5 - 767) < 58 && Math.abs(y - 240) < 9) ||
          ((x + w * 0.5 - 961) / 112) ** 2 + ((y - 376) / 36) ** 2 < 1;
        if (!inGround) {
          const roof = material(
            blend(
              [
                [174, 164, 145],
                [147, 158, 154],
                [176, 157, 144],
                [193, 181, 153],
              ][seed % 4],
              room,
              0.24,
            ),
            L,
            0.97,
          );
          const A = [x, y],
            F = [x + dx, y - deep],
            R = [x + w, y + sideDrop],
            up = (p) => [p[0], p[1] - h];
          const D = [F[0] + w, F[1] + sideDrop];
          poly(g, [A, F, up(F), up(A)], material(room, L, 0.95));
          poly(g, [A, R, up(R), up(A)], material(room, L, 0.72));
          const levels = Math.max(2, Math.round(h / (4.8 * u + 1.7))),
            cols = Math.max(2, Math.floor(w / (5 * u + 1.2)));
          for (let floor = 0; floor < levels; floor++) {
            const z = ((floor + 0.63) * h) / levels;
            for (let j = 0; j < cols; j++) {
              const f = (j + 0.23) / cols,
                lit = hash(seed * 13 + j, floor) < 0.04 + L.lights * 0.58;
              g.fillStyle = lit ? windowLight[(seed + j + floor) % 6] : material([58, 82, 91], L);
              g.fillRect(
                x + w * f,
                y + sideDrop * f - z,
                Math.max(0.8, (0.53 * w) / cols),
                Math.max(0.75, (h / levels) * 0.42),
              );
            }
            if (seed % 3 !== 0)
              line(
                g,
                [
                  [F[0], F[1] - z + 1],
                  [x, y - z + 1],
                  [R[0], R[1] - z + 1],
                ],
                material(room, L, 0.96),
                Math.max(0.5, u * 0.88),
              );
          }
          poly(g, [up(A), up(F), up(D), up(R)], roof);
          line(
            g,
            [up(F), up(A), up(R)],
            material(blend(room, [243, 224, 192], 0.5), L),
            Math.max(0.65, 1.55 * u),
          );
          const cx = x + dx * 0.48 + w * 0.35,
            cy = y - deep * 0.5 + sideDrop * 0.23 - h;
          g.fillStyle = material(plaster[(seed + 3) % 8], L, 0.73);
          g.fillRect(cx, cy - 3.6 * u, w * 0.31, 3.6 * u + 0.8);
          g.fillStyle = material([129, 125, 117], L);
          g.fillRect(cx, cy - 4 * u, w * 0.31, 1.4 * u);
          const tx = cx + w * 0.37;
          g.fillStyle = material([70, 73, 71], L);
          g.fillRect(tx, cy - 2 * u, 3.1 * u, 3 * u);
          if (seed % 3 === 0) tree(g, L, x + w, y + sideDrop, 1.4 + 4.7 * u, seed);
        }
        x += w + 1.3 + u * (2 + hash(seed, 40) * 5);
      }
      base += pitch * 1.13;
    }
  }
  function land(g, L, time, match) {
    const horizon = B.coast.slice(0, 11);
    poly(
      g,
      [[0, 202], ...horizon, [980, 262], [1005, 224], [1005, 196], [0, 196]],
      material([128, 141, 132], L),
    );
    skyline(g, L, time);
    const edge = B.coast.slice(6);
    poly(g, [[480, 229], ...edge, [1020, 690], [1020, 236], [654, 231]], material([101, 120, 110], L));
    // Far side of the cricket ground and the line of inland apartment towers.
    for (let i = 0; i < 90; i++) {
      const y = 220 + hash(i, 77) * 53,
        x = streetX(y, 140) + hash(i, 9) * 420;
      const h = 5 + hash(i, 6) * 19,
        w = h * (0.24 + 0.52 * hash(i, 4));
      g.fillStyle = material(plaster[i % 8], L, 0.72);
      g.fillRect(x, y - h, w, h);
      g.fillStyle = material([53, 82, 95], L);
      g.fillRect(x + w * 0.72, y - h, w * 0.28, h);
      for (let j = 1; j < h / 3.7; j++) {
        g.fillStyle = hash(i, j) < L.lights * 0.7 ? windowLight[(i + j) % 6] : material([82, 101, 102], L);
        g.fillRect(x + 1, y - h + j * 3.7, w * 0.6, 1);
      }
    }
    inland(g, L);
    stadium(g, L, 767, 240, 55, 8, match, 1);
    for (let y = 272, i = 0; y < 676; i++) {
      const a = y;
      y += 10 + scaleAt(y) * (26 + hash(i, 41) * 15);
      block(g, L, y, a + 2, 254, 91, scaleAt(y) * (36 + hash(i, 32) * 31), i + 83, i % 4, time);
    }
    stadium(g, L, 962, 374, 100, 30, false, 2);
    // The round Ambassador rooftop and the cream, stepped towers are landmarks
    // inland of the seaward row. Keep these in front of the distant roofline.
    const ax = 883,
      ay = 307;
    g.fillStyle = material([203, 189, 161], L);
    g.fillRect(ax - 17, ay - 37, 31, 43);
    for (let k = 0; k < 6; k++)
      line(
        g,
        [
          [ax - 18, ay - 34 + k * 6],
          [ax + 15, ay - 34 + k * 6],
        ],
        material([76, 100, 107], L),
        2,
      );
    ellipse(g, ax, ay - 40, 19, 5, material([220, 207, 169], L));
    ellipse(g, ax, ay - 42, 17.5, 3, material([102, 130, 134], L));
    strip(g, 0, 33, material([210, 184, 150], L));
    strip(g, 33, 132, material([65, 77, 82], L));
    strip(g, 34, 36, material([220, 208, 177], L));
    strip(g, 81, 84, material([142, 139, 113], L));
    strip(g, 129, 132, material([214, 201, 169], L));
    for (let i = 0; i < 190; i++) {
      const y = 221 + Math.pow(i / 185, 1.9) * 423,
        s = scaleAt(y);
      if (i % 2 === 0)
        for (const lane of [50, 66, 99, 115])
          line(
            g,
            [
              [streetX(y, lane), y],
              [streetX(y + s * 2.6, lane), y + s * 2.6],
            ],
            material([176, 170, 141], L),
            Math.max(0.5, s * 0.83),
          );
    }
    for (let i = 0; i < 1500; i++) {
      const y = 229 + hash(i, 24) * 420,
        rock = scaleAt(y),
        a = B.interpolate(B.coast, y, 1),
        b = streetX(y, 0);
      const x = mix(a, b, hash(i, 28)),
        r = rock * (1 + hash(i, 29) * 2.9);
      g.fillStyle = material(
        [
          [81, 86, 88],
          [114, 112, 107],
          [151, 145, 129],
          [92, 105, 107],
        ][i % 4],
        L,
      );
      g.beginPath();
      g.moveTo(x - r, y);
      g.lineTo(x - r * 0.1, y - r);
      g.lineTo(x + r * 0.68, y - r * 0.35);
      g.lineTo(x + r, y + r * 0.64);
      g.lineTo(x, y + r * 0.33);
      g.fill();
    }
    strip(g, -1.7, 1.2, material([216, 201, 171], L));
    const ends = [252, 259, 267, 277, 288, 303, 319, 339, 362, 390, 423, 461, 504, 554, 615, 688];
    const seeds = [4, 3, 9, 6, 2, 12, 13, 8, 7, 1, 3, 12, 2, 9, 6];
    for (let i = 1; i < ends.length; i++) {
      const y = ends[i],
        far = ends[i - 1],
        u = scaleAt(y);
      block(
        g,
        L,
        y,
        far + Math.max(1, 8 * u),
        145 + (i % 3) * 2,
        89 + (i % 4) * 8,
        (44 + (i % 5) * 5) * u + 3,
        seeds[i - 1],
        i % 4,
        time,
      );
      for (let j = 0; j < 3; j++) {
        const yy = mix(far, y, (j + 0.22) / 3);
        tree(g, L, streetX(yy, 134), yy, scaleAt(yy) * 4.8, i * 7 + j);
      }
    }
  }
  return { land, scaleAt, streetX, poly, line, ellipse, strip, material };
})();
