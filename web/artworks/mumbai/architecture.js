// Screen-space survey of Back Bay. Shore coordinates are shared by the concrete,
// the boulevard and its moving occupants, so the lanes stay on the curve.
window.MarineCity = (() => {
  const B = BackBay,
    { hash, clamp, mix, blend, rgb } = B;
  const dye = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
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
          v * exposure * (1 - night * 0.77) * (light.wet ? 0.78 : 1) +
          [1, 4, 9][i] +
          light.warm * [24, 8, -6][i],
      ),
    );
  }
  const masonry = Object.fromEntries(
    Object.entries({
      chalk: 'e5d7b8',
      sand: 'd4b892',
      peach: 'cf987b',
      pink: 'c99f96',
      mint: '9ebdb0',
      stone: 'afadab',
      ochre: 'd1ae7f',
    }).map(([key, value]) => [key, dye(value)]),
  );
  const bulbs = ['#f9c38b', '#f5ddad', '#c2d8d9', '#e8a875', '#d7c9a0'];
  function horizon(g, L) {
    const survey = MarineHorizon,
      outline = survey.outline;
    const land = [...outline, [1000, 185], [1000, 670], [220, 670], ...B.coast.slice().reverse()];
    const grad = g.createLinearGradient(0, 166, 0, 412);
    const distanceColor = (tone, amount) =>
      rgb(
        blend(
          tone.map((v) => v * (1 - L.dark * 0.72)),
          L.colors[1],
          amount,
        ),
      );
    grad.addColorStop(0, distanceColor([104, 125, 153], 0.5));
    grad.addColorStop(0.13, distanceColor([104, 119, 141], 0.36));
    grad.addColorStop(0.24, distanceColor([102, 105, 122], 0.27));
    grad.addColorStop(0.43, material([97, 103, 104], L));
    grad.addColorStop(1, material([56, 74, 68], L));
    poly(g, land, grad);
    // Individual tower faces read through the haze, with progressively less
    // contrast on the far bank. The tallest clusters are separated by open sky.
    const towers = [
      [37, 179, 5, 22],
      [53, 177, 5, 23],
      [70, 176, 7, 25],
      [85, 175, 7, 25],
      [100, 182, 6, 18],
      [117, 180, 7, 19],
      [174, 179, 8, 26],
      [214, 176, 8, 28],
      [231, 181, 4, 21],
      [264, 166, 9, 37],
      [280, 175, 6, 31],
      [293, 175, 7, 31],
      [341, 163, 6, 41],
      [373, 181, 7, 22],
      [388, 183, 5, 21],
      [438, 179, 7, 28],
      [450, 180, 8, 28],
      [469, 179, 7, 29],
      [494, 166, 7, 38],
      [520, 181, 7, 23],
      [536, 170, 7, 35],
      [545, 171, 6, 34],
      [560, 176, 8, 30],
      [576, 174, 6, 33],
      [598, 181, 5, 25],
      [621, 185, 7, 23],
      [658, 177, 7, 27],
      [715, 184, 5, 26],
      [745, 188, 5, 27],
      [819, 189, 6, 29],
      [891, 192, 5, 23],
      [968, 187, 6, 30],
    ];
    const contour = new Path2D();
    contour.moveTo(...land[0]);
    for (const p of land.slice(1)) contour.lineTo(...p);
    contour.closePath();
    g.save();
    g.clip(contour);
    for (const [i, [x, y, w, h]] of towers.entries()) {
      const face = distanceColor(i % 3 === 0 ? [127, 139, 151] : [109, 124, 148], 0.29);
      g.fillStyle = face;
      g.fillRect(x, y, w, h);
      g.fillStyle = distanceColor([76, 91, 116], 0.3);
      g.fillRect(x + w * 0.65, y + 1, w * 0.38, h - 1);
      g.fillStyle = distanceColor([170, 160, 157], 0.38);
      g.fillRect(x + w * 0.07, y + 1, w * 0.12, h * 0.93);
      for (let floor = 1; floor < h / 3.2; floor++) {
        const light = hash(i + 61, floor);
        if (light > L.lights * 0.49) continue;
        g.globalAlpha = L.lights * (0.38 + 0.3 * light);
        g.fillStyle = bulbs[(i + floor) % 5];
        g.fillRect(x + 0.5, y + floor * 3.1, 1.15 + light * w * 0.6, 0.83);
      }
      g.globalAlpha = 1;
    }
    g.restore();
    function strokes(data, vertical, color, width) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      for (let i = 0; i < data.length; i += 3) {
        const x = data[i],
          y = data[i + 1],
          end = data[i + 2];
        g.moveTo(x, y);
        g.lineTo(x + (vertical ? 0 : end), y + (vertical ? end : 0));
      }
      g.stroke();
    }
    strokes(survey.shade, true, distanceColor([68, 83, 107], 0.3), 1.45);
    strokes(survey.ledges, false, distanceColor([178, 167, 157], 0.27), 1.45);
    strokes(survey.piers, true, distanceColor([185, 161, 145], 0.3), 1.05);
    strokes(survey.windows, false, distanceColor([62, 73, 83], 0.26), 1);
    if (L.lights > 0.06) {
      for (let i = 0; i < survey.windows.length; i += 3) {
        const x = survey.windows[i],
          y = survey.windows[i + 1];
        const lit = hash(x >> 2, y + 17);
        if (lit > L.lights * (y < 205 ? 0.22 : 0.47)) continue;
        g.globalAlpha = (0.23 + 0.58 * lit) * L.lights;
        g.fillStyle = bulbs[(x + y) % 5];
        g.fillRect(x, y, Math.min(survey.windows[i + 2], 1 + hash(x, y) * 2.7), 0.8);
      }
      g.globalAlpha = 1;
    }
  }
  function road(g, L) {
    strip(g, 0, 33, material([168, 153, 145], L));
    strip(g, 33, 132, material([73, 79, 87], L));
    strip(g, 34, 36, material([220, 208, 177], L));
    strip(g, 81, 84, material([122, 122, 116], L));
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
  }
  // The sun reaches the west edge of each terrace. The right wall, window
  // recesses, parapet return and tank shadows have separate material values.
  function building(g, L, entry, seed, minute) {
    const [tint, storey, floors, kind, roof] = entry;
    const wall = masonry[tint],
      h = storey * floors,
      scale = storey / 10;
    const near = roof[2][1],
      foreground = near > 345;
    const shadow = material(blend(wall, [39, 56, 65], 0.64), L, 0.83);
    const cream = material(blend(wall, [241, 223, 190], 0.48), L, 1.04);
    const roofTone = blend(wall, [176, 161, 143], 0.34);
    const shift = (point, y) => [point[0], point[1] + y];
    const edges = roof
      .map((a, i) => [a, roof[(i + 1) % roof.length]])
      .sort((u, v) => u[0][1] + u[1][1] - v[0][1] - v[1][1]);
    for (const [a, b] of edges) {
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        length = Math.hypot(dx, dy);
      const east = dy / length,
        front = -dx / length;
      if (east < -0.05 && front < -0.05) continue;
      const shade = clamp(0.86 - 0.32 * east + 0.085 * front, 0.49, 1.13);
      const wallInk = blend(wall, [74, 80, 93], 0.08 + 0.21 * Math.max(0, east));
      const faceFill = g.createLinearGradient(a[0], a[1], a[0] + h * 0.24, a[1] + h);
      faceFill.addColorStop(0, material(wallInk, L, shade * 0.82));
      faceFill.addColorStop(0.18, material(wallInk, L, shade * 1.01));
      faceFill.addColorStop(1, material(wallInk, L, shade * 0.74));
      poly(g, [a, b, shift(b, h), shift(a, h)], faceFill);
      const pitch = storey * (seed % 4 === 2 ? 0.85 : 1.16);
      const bays = Math.floor(length / pitch);
      function point(t, z) {
        return [a[0] + dx * t, a[1] + dy * t + z];
      }
      for (let row = 0; row < floors; row++) {
        const z = (row + 0.14) * storey;
        if (kind === 'screen') {
          poly(
            g,
            [point(0, z), point(1, z), point(1, z + storey), point(0, z + storey)],
            material([52, 103, 98], L, 0.65 + (row % 2) * 0.04),
          );
          continue;
        }
        if (['sheds', 'villa', 'terrace', 'awning', 'drum'].includes(kind)) {
          // Deco ribbon windows are a recessed dark gallery. Individual balcony
          // railings and uprights interrupt a continuous opening on the front.
          const ledge = (from, to, top, deep, color) =>
            poly(
              g,
              [point(from, top), point(to, top), point(to, top + deep), point(from, top + deep)],
              color,
            );
          const gallery = material(blend(wall, [31, 48, 65], east > 0.3 ? 0.77 : 0.7), L, shade);
          const bayTint = material(blend(wall, [120, 149, 157], 0.65), L, shade);
          ledge(0, 1, z, storey * 0.68, gallery);
          ledge(0, 1, z, storey * 0.19, material([59, 62, 72], L, shade));
          const groups = Math.max(1, Math.round(length / (storey * (kind === 'sheds' ? 2.6 : 1.65))));
          for (let j = 0; j < groups; j++) {
            const u = j / groups,
              span = 1 / groups;
            if (length > storey * 1.4) {
              ledge(
                u + 0.07 * span,
                u + 0.46 * span,
                z + 0.19 * storey,
                0.31 * storey,
                hash(seed + j, row + 35) < L.lights * 0.46 ? bulbs[(j + row + seed) % 5] : bayTint,
              );
              ledge(
                u + 0.49 * span,
                u + 0.53 * span,
                z + 0.11 * storey,
                0.54 * storey,
                material(wall, L, shade * 0.8),
              );
              ledge(
                u + 0.8 * span,
                u + 0.95 * span,
                z + 0.02 * storey,
                0.68 * storey,
                material(wall, L, shade * (kind === 'villa' ? 1.08 : 0.74)),
              );
              if (kind === 'awning' || kind === 'terrace')
                ledge(u + 0.14 * span, u + 0.7 * span, z + 0.56 * storey, 0.05 * storey, cream);
            }
          }
          ledge(0, 1, z + 0.66 * storey, storey * 0.3, material(wall, L, shade * 1.08));
          line(
            g,
            [point(0, z + 0.68 * storey), point(1, z + 0.68 * storey)],
            cream,
            Math.max(0.5, storey * 0.075),
          );
          continue;
        }
        for (let j = 0; j < bays; j++) {
          const u = (j + 0.15) / bays,
            v = (j + 0.8) / bays;
          const id = seed * 73 + j,
            chance = hash(id, row + 34);
          const lamp = chance < L.lights * (0.43 + 0.21 * Math.cos(minute / 140 + id)) && hash(id, 15) > 0.2;
          const glazing = blend([48, 62, 73], wall, 0.1 + hash(id, row) * 0.19);
          const glass = lamp ? bulbs[(seed + j + row) % 5] : material(glazing, L, 0.8 + shade * 0.16);
          poly(
            g,
            [point(u, z), point(v, z), point(v, z + 0.47 * storey), point(u, z + 0.47 * storey)],
            glass,
          );
          if (foreground && hash(id, row + 11) > 0.61) {
            const p = point(v, z + storey * 0.52);
            g.fillStyle = cream;
            g.fillRect(p[0] - scale, p[1], 2 * scale, 1.15 * scale);
          }
        }
        const ribbon = kind === 'sheds' || kind === 'steps' || kind === 'terrace' || kind === 'drum';
        if (ribbon || row === 0 || kind === 'stack') {
          line(
            g,
            [point(0, z + 0.61 * storey), point(1, z + 0.61 * storey)],
            shadow,
            Math.max(0.5, storey * 0.19),
          );
          line(
            g,
            [point(0, z + 0.73 * storey), point(1, z + 0.73 * storey)],
            material(wall, L, shade * 1.16),
            Math.max(0.6, storey * (ribbon ? 0.21 : 0.1)),
          );
        }
      }
    }
    const roofLight = g.createLinearGradient(roof[0][0], roof[0][1], roof[2][0], roof[2][1]);
    roofLight.addColorStop(0, material(roofTone, L, 1.08));
    roofLight.addColorStop(1, material(roofTone, L, 0.95));
    poly(g, roof, roofLight);
    const [a, b, c] = roof;
    const at = (u, v, z = 0) => [
      a[0] + (b[0] - a[0]) * u + (c[0] - b[0]) * v,
      a[1] + (b[1] - a[1]) * u + (c[1] - b[1]) * v - z * scale,
    ];
    // The inside of a parapet has thickness and throws a narrow shadow.
    if (foreground) {
      line(g, [at(0.045, 0.04), at(0.045, 0.87)], material(roofTone, L, 0.64), scale * 2.7);
      line(g, [at(0.05, 0.07), at(0.92, 0.07)], material(roofTone, L, 0.76), scale * 2.2);
      for (let j = 0; j < 21; j++) {
        const u = 0.12 + hash(seed, j) * 0.76,
          v = 0.12 + hash(seed + 2, j) * 0.66;
        line(
          g,
          [at(u, v), at(u + 0.018 + hash(j, seed) * 0.05, v)],
          material(roofTone, L, 0.86 + hash(j, seed + 9) * 0.18),
          0.7 * scale,
        );
      }
    }
    function terrace(u, v, w, d, h, col) {
      const bottom = [at(u, v), at(u + w, v), at(u + w, v + d), at(u, v + d)];
      const top = bottom.map((p) => shift(p, -h * scale));
      poly(
        g,
        [
          bottom[0],
          bottom[1],
          ...bottom.slice(1).map((p) => [p[0] + h * scale * 0.92, p[1] + h * scale * 0.42]),
          bottom[3],
        ],
        material([103, 101, 108], L, 0.81),
      );
      poly(g, [top[1], top[2], bottom[2], bottom[1]], material(col, L, 0.61));
      poly(g, [top[2], top[3], bottom[3], bottom[2]], material(col, L, 0.84));
      poly(g, top, material(col, L, 1.04));
      line(g, top.slice(1), material(col, L, 1.17), 0.7 * scale);
    }
    line(g, [...roof, roof[0]], cream, Math.max(0.55, 2 * scale));
    line(g, [a, b, c], shadow, Math.max(0.45, 1.55 * scale));
    if (kind === 'drum') {
      poly(
        g,
        roof.map(([x, y]) => [579 + (x - 579) * 0.76, 552 + (y - 552) * 0.8 - 1.8]),
        cream,
      );
      return;
    }
    if (kind === 'screen') {
      line(g, [at(0, 0.1, 1), at(1, 0.1, 1)], material([111, 155, 137], L), 1);
      for (let j = 1; j < 8; j++)
        line(g, [at(j / 8, 1), shift(at(j / 8, 1), h)], material([80, 126, 116], L, 0.75), 0.6);
      return;
    }
    if (kind === 'sheds') {
      terrace(0.1, 0.03, 0.33, 0.12, 3.5, [204, 193, 167]);
      terrace(0.29, 0.37, 0.23, 0.33, 8, [175, 165, 150]);
      terrace(0.45, 0.1, 0.12, 0.3, 9, [185, 160, 146]);
      // Separate ventilated sheds with access aisles between the corrugated roofs.
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          const u = 0.56 + i * 0.113,
            v = 0.16 + j * 0.176;
          terrace(u, v, 0.092, 0.145, 3.7 + ((i + j) % 2), [158 + i * 8, 116 + i * 4, 103 + i * 3]);
          line(
            g,
            [at(u + 0.03, v, 4.7), at(u + 0.03, v + 0.143, 4.7)],
            material([199, 149, 129], L),
            0.64 * scale,
          );
        }
      }
      for (let j = 0; j < 6; j++)
        line(
          g,
          [at(0.29 + j * 0.038, 0.39, 8), at(0.29 + j * 0.038, 0.39, 13 - (j % 3))],
          shadow,
          0.8 * scale,
        );
      line(
        g,
        [at(0.05, 0.89, 1), at(0.12, 0.94, 1), at(0.44, 0.957, 1), at(0.63, 0.954, 1)],
        cream,
        2 * scale,
      );
    } else if (kind === 'awning') {
      terrace(0.14, 0.12, 0.36, 0.28, 6, [172, 142, 119]);
      terrace(0.48, 0.23, 0.52, 0.42, 8, [175, 102, 84]);
      for (let j = 0; j < 7; j++) {
        terrace(0.045 + j * 0.135, 0.75, 0.022, 0.15, 4.5, [202, 177, 154]);
      }
      line(g, [at(0.04, 0.79, 4.4), at(0.94, 0.79, 4.4)], cream, 1.3 * scale);
      for (let j = 0; j < 4; j++) terrace(0.14 + j * 0.088, 0.4, 0.062, 0.15, 4, [157, 147, 136]);
    } else if (kind === 'villa') {
      terrace(0.07, 0.16, 0.25, 0.29, 8, [202, 183, 162]);
      terrace(0.3, 0.4, 0.48, 0.26, 6, [225, 204, 170]);
      terrace(0.67, 0.08, 0.3, 0.28, 9, [207, 190, 169]);
      terrace(0.75, 0.54, 0.2, 0.32, 5, [225, 205, 171]);
    } else {
      const col = blend(wall, [181, 160, 149], 0.38);
      const d = hash(seed, 8);
      terrace(0.06 + d * 0.11, 0.1, 0.29 + d * 0.12, 0.25, 3.8 + d * 4, col);
      if (kind === 'steps' || kind === 'stairs') terrace(0.5, 0.23, 0.31, 0.38, 6 + 3 * d, col);
      else terrace(0.6, 0.53, 0.2, 0.21, 4, col);
      if (kind === 'terrace') terrace(0.26, 0.05, 0.42, 0.31, 10, [194, 183, 160]);
      for (let j = 0; j < (near > 395 ? 4 : 2); j++) {
        const p = at(0.26 + hash(j, seed + 1) * 0.54, 0.34 + hash(seed, j + 7) * 0.44);
        const r = (1.3 + hash(j + 4, seed) * 1.6) * scale;
        const col = kind === 'terrace' ? [102, 137, 135] : [129, 123, 121];
        g.fillStyle = material(col, L, 0.73);
        g.fillRect(p[0] - r, p[1] - r * 1.6, r * 2, r * 1.6);
        ellipse(g, p[0], p[1] - r * 1.6, r, r * 0.42, material(col, L, 1.12));
      }
    }
  }
  function tree(g, L, x, y, r, seed) {
    const foliage = [dye('253e40'), dye('384f45'), dye('51644c'), dye('707653')];
    g.save();
    g.globalAlpha = 0.28 * (1 - L.dark * 0.55);
    ellipse(g, x + r * 0.72, y + r * 0.1, r * 1.32, r * 0.34, '#243238');
    g.restore();
    line(
      g,
      [
        [x, y],
        [x - r * 0.16, y - r * 1.24],
      ],
      material([87, 74, 68], L),
      Math.max(0.55, r * 0.19),
    );
    for (let j = 0; j < 22; j++) {
      const angle = hash(j, seed) * Math.PI * 2,
        rad = Math.sqrt(hash(seed + 3, j)) * 0.8;
      const dx = Math.cos(angle) * rad,
        dy = Math.sin(angle) * rad;
      const k = clamp(Math.floor(1.35 - dx * 1.7 - dy * 0.78 + hash(seed, j) * 0.8), 0, 3);
      ellipse(
        g,
        x + dx * r,
        y - r * 1.25 + dy * r * 0.7,
        r * (0.25 + 0.22 * hash(j, seed + 1)),
        r * (0.22 + 0.17 * hash(j, seed + 4)),
        material(foliage[k], L),
      );
    }
  }
  // In this view the near cricket ground runs out of the frame. Its cantilever
  // occludes the upper rows of seating and a deep shadow falls over left field.
  function brabourne(g, L) {
    const path = (svg, color) => {
      g.fillStyle = material(dye(color), L);
      g.fill(new Path2D(svg));
    };
    path('M823 346 Q829 328 896 327 L1013 326 L1013 434 L942 430 L907 414 L846 394 Z', '455e52');
    const outfield = new Path2D('M878 350 Q930 335 1012 339 L1012 413 Q969 408 932 408 Q904 396 896 384 Z');
    const grass = g.createLinearGradient(895, 340, 1005, 414);
    grass.addColorStop(0, material([83, 106, 77], L));
    grass.addColorStop(1, material([132, 137, 84], L));
    g.fillStyle = grass;
    g.fill(outfield);
    g.save();
    g.clip(outfield);
    g.globalAlpha = 0.1;
    for (let i = 0; i < 8; i++) {
      const x = 887 + i * 18;
      poly(
        g,
        [
          [x, 333],
          [x + 8, 333],
          [x + 27, 418],
          [x + 15, 418],
        ],
        material([160, 157, 110], L),
      );
    }
    g.restore();
    path(
      'M884 346 Q933 335 1010 336 L1010 349 Q955 345 928 369 Q918 382 927 401 L902 393 Q881 376 884 346Z',
      '405446',
    );
    const canopy = new Path2D(
      'M826 352 Q824 337 855 334 Q903 327 1010 329 L1010 337 Q935 335 904 341 Q882 343 885 350 L891 368 L836 373 Z',
    );
    g.save();
    g.clip(canopy);
    const ribTone = g.createLinearGradient(0, 329, 5, 373);
    ribTone.addColorStop(0, material([134, 124, 125], L));
    ribTone.addColorStop(0.65, material([166, 145, 136], L));
    ribTone.addColorStop(1, material([205, 178, 150], L));
    g.fillStyle = ribTone;
    g.fill(canopy);
    for (let j = 0; j < 30; j++) {
      const angle = 2.54 + j * 0.069;
      const dx = Math.cos(angle),
        dy = Math.sin(angle);
      line(
        g,
        [
          [900 + dx * 12, 351 + dy * 7],
          [900 + dx * 111, 351 + dy * 38],
        ],
        material([153, 135, 129], L),
        0.8,
      );
    }
    g.restore();
    line(
      g,
      [
        [835, 373],
        [865, 370],
        [891, 368],
      ],
      material([84, 85, 83], L),
      1.7,
    );
    for (let j = 0; j < 13; j++) {
      const x = 835 + j * 4.2,
        y = 371 - (x - 835) * 0.074;
      line(
        g,
        [
          [x, y],
          [x + 1, y + 4.3],
        ],
        material([109, 114, 111], L),
        0.9,
      );
    }
    path('M836 368 L890 365 Q890 375 903 381 L885 389 L851 389 L831 377Z', 'cec8b4');
    for (let i = 0; i < 7; i++) {
      const x = 835 + 6.6 * i;
      line(
        g,
        [
          [x, 370 - i * 0.43],
          [x + 8, 382 - i * 0.5],
        ],
        material([174, 163, 151], L),
        0.9,
      );
    }
    for (let i = 0; i < 3; i++) {
      const x = 821 + i * 37,
        y = 342 - i * 4;
      line(
        g,
        [
          [x, y],
          [x + 1.3, y - 38],
          [x + 5, y - 48],
        ],
        material([112, 120, 119], L),
        1,
      );
    }
    path('M823 348 L829 343 L828 367 L822 381 L820 378 Z', '68645e');
    for (let i = 0; i < 13; i++)
      tree(g, L, 825 + i * 7.8, 398 + hash(i, 62) * 10, 5 + hash(i, 22) * 8, 120 + i);
  }
  function grounds(g, L, match) {
    const tone = (s) => material(dye(s), L);
    if (match) {
      const halo = g.createRadialGradient(769, 237, 2, 769, 237, 77);
      halo.addColorStop(0, 'rgba(204,222,177,.22)');
      halo.addColorStop(0.6, 'rgba(191,212,181,.08)');
      halo.addColorStop(1, 'rgba(183,212,190,0)');
      g.save();
      g.translate(769, 237);
      g.scale(1, 0.35);
      g.translate(-769, -237);
      g.fillStyle = halo;
      g.fillRect(685, 157, 171, 160);
      g.restore();
    }
    // Wankhede lies past the bend, with its low ring roof seen nearly edge-on.
    poly(
      g,
      [
        [692, 235],
        [709, 232],
        [753, 230],
        [802, 230],
        [840, 234],
        [848, 239],
        [829, 245],
        [724, 244],
      ],
      tone('83878a'),
    );
    poly(
      g,
      [
        [702, 235],
        [739, 232],
        [802, 232],
        [831, 235],
        [821, 238],
        [744, 239],
      ],
      match ? '#87a87d' : tone('596969'),
    );
    line(
      g,
      [
        [701, 237],
        [736, 240],
        [810, 239],
        [839, 235],
      ],
      tone('a6ada6'),
      1.8,
    );
    if (match) {
      for (let j = 0; j < 80; j++) {
        const x = 706 + hash(j, 8) * 123;
        const y = 237.8 + Math.sin(((x - 707) / 124) * Math.PI) * 2.2 + hash(j, 64) * 1.3;
        g.globalAlpha = 0.27 + 0.45 * hash(j, 6);
        g.fillStyle = bulbs[j % 5];
        g.fillRect(x, y, 1.2, 0.65);
      }
      g.globalAlpha = 1;
    }
    for (const [x, y] of floodlights) {
      line(
        g,
        [
          [x - 1.65, y + 13],
          [x - 0.7, y],
          [x + 0.65, y],
          [x + 0.62, y + 13],
        ],
        tone('92969a'),
        0.62,
      );
      if (match) {
        line(
          g,
          [
            [x - 1.2, y + 11],
            [x + 0.4, y + 8],
            [x - 1, y + 5],
            [x + 0.6, y + 2],
          ],
          tone('b1b7ae'),
          0.55,
        );
      }
      line(
        g,
        [
          [x - 2.2, y],
          [x + 2.2, y - 0.5],
        ],
        match ? '#edf7d4' : tone('bcc4bb'),
        1.4,
      );
    }
    // Ambassador's drum is raised above its lighter office facade.
    g.fillStyle = tone('aaa697');
    g.fillRect(881, 265, 30, 22);
    for (let j = 0; j < 4; j++)
      line(
        g,
        [
          [880, 268 + j * 5],
          [910, 269 + j * 5],
        ],
        tone('696e74'),
        2,
      );
    ellipse(g, 896, 263, 17, 4.3, tone('b6a99b'));
    g.fillStyle = tone('777e83');
    g.fillRect(880, 255, 32, 7.3);
    ellipse(g, 896, 255, 16.3, 4.2, tone('c8b6a2'));
    ellipse(g, 896, 254, 13.7, 3, tone('9f9e9a'));
    line(
      g,
      [
        [895, 251],
        [896, 244],
      ],
      tone('9c9285'),
      0.85,
    );
  }
  const floodlights = [
    [703, 226],
    [743, 220],
    [808, 221],
    [839, 229],
  ];
  function foreground(g, L, minute, match) {
    // The service road and planted verge are visible between the promenade
    // lanes and the apartment entrances. Trees break these slivers of asphalt.
    strip(g, 132, 185, material([76, 81, 81], L, 0.92), 251, 600);
    strip(g, 142, 170, material([82, 85, 84], L), 251, 600);
    strip(g, 170, 174, material([144, 134, 118], L, 0.84), 269, 600);
    grounds(g, L, match);
    // Backyards and the two tree-lined lanes between blocks establish their depth.
    for (let i = 0; i < 105; i++) {
      const y = 288 + hash(i, 70) * 303;
      const lo = y < 344 ? 806 : 798 - (y - 344) * 0.16;
      const x = lo + hash(i, 17) * (y < 407 ? 21 : 53);
      tree(g, L, x, y, 3 + (y - 265) * 0.041 * hash(i, 31), i + 620);
    }
    for (let i = 0; i < 42; i++)
      tree(g, L, 920 + hash(i, 7) * 83, 392 + hash(i, 48) * 111, 4 + hash(i, 9) * 7, 286 + i);
    const inlandTrees = [
      [731, 310, 5],
      [736, 328, 7],
      [735, 350, 5],
      [721, 379, 7],
      [704, 409, 7],
      [675, 446, 7],
      [651, 469, 8],
      [617, 503, 10],
      [601, 535, 9],
      [590, 553, 9],
    ];
    for (const [i, [x, y, r]] of inlandTrees.entries()) {
      tree(g, L, x + 4, y, r * 1.18, 547 + i);
      tree(g, L, x + 2, y + 9, r * 0.69, 574 + i);
    }
    for (let i = 0; i < 32; i++) {
      const y = 260 + Math.pow(i / 31, 1.6) * 325,
        k = scaleAt(y);
      tree(g, L, streetX(y, 138 + (i % 4) * 3), y, 2.2 + k * 5.3, 800 + i);
    }
    const groundIndex = MarineBlocks.findIndex(([, , , , roof]) => roof[0][1] >= 338);
    for (const [i, entry] of MarineBlocks.entries()) {
      if (i === groundIndex) brabourne(g, L);
      building(g, L, entry, entry[4][0][0], minute);
    }
    const roadside = [
      [668, 272, 1.4],
      [686, 289, 1.6],
      [692, 305, 2.1],
      [689, 333, 2.5],
      [672, 369, 3.4],
      [649, 396, 3.1],
      [630, 417, 4.7],
      [592, 452, 6.1],
      [529, 503, 7.4],
      [486, 548, 8.4],
      [465, 562, 7.8],
    ];
    for (const [i, [x, y, r]] of roadside.entries()) tree(g, L, x, y, r * 1.32, 470 + i);
  }
  function land(g, L) {
    horizon(g, L);
    road(g, L);
  }
  return { land, foreground, floodlights, scaleAt, streetX, poly, line, ellipse, strip, material };
})();
