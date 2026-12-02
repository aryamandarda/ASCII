window.MarineStreet = (() => {
  const B = BackBay,
    C = MarineCity,
    { hash, clamp, mix, rgb, blend } = B;
  const wrap = (n) => n - Math.floor(n);
  const trafficProfile = [
    [0, 0.21],
    [3, 0.075],
    [5, 0.12],
    [7, 0.45],
    [8.5, 0.95],
    [10, 0.97],
    [12, 0.58],
    [15, 0.51],
    [17, 0.83],
    [18.5, 1],
    [20.5, 0.84],
    [22, 0.5],
    [24, 0.21],
  ];
  function trafficAt(hour) {
    const i = trafficProfile.findIndex((p, i) => i && p[0] >= hour);
    const [a, b] = trafficProfile.slice(i - 1, i + 1);
    return mix(a[1], b[1], (hour - a[0]) / (b[0] - a[0]));
  }
  const fleet = [
    [76, 152, 162],
    [216, 210, 184],
    [216, 147, 96],
    [132, 152, 166],
    [220, 197, 145],
    [134, 125, 156],
  ];
  function vehicles(seconds, minutes, weekend) {
    const hour = minutes / 60,
      load = trafficAt(hour) * (weekend && hour < 12 ? 0.68 : 1),
      cars = [];
    for (let lane = 0; lane < 6; lane++) {
      const direction = lane < 3 ? -1 : 1;
      const inward = lane >= 3;
      const bias =
        hour >= 7 && hour < 11 ? (inward ? 1 : 0.79) : hour >= 17 && hour < 21 ? (inward ? 0.83 : 1) : 1;
      const speed = (1.08 - 0.38 * load) * (1 + (lane % 3) * 0.11);
      for (let slot = 0; slot < 26; slot++) {
        const id = lane * 26 + slot;
        if (hash(id, 18) > load * bias) continue;
        const p = wrap(
          (slot + hash(id, 88) * 0.7) / 26 + direction * seconds * 0.0125 * speed + lane * 0.125,
        );
        const y = 224 + 448 * p ** 2.22,
          scale = C.scaleAt(y);
        const bus = (lane === 0 || lane === 5) && slot % 8 === 2;
        const offset = [42, 57, 72, 92, 107, 121][lane];
        cars.push({
          id,
          direction,
          x: C.streetX(y, offset),
          y,
          scale,
          bus,
          offset,
          taxi: !bus && id % 3 === 0,
        });
      }
    }
    return cars.sort((a, b) => a.y - b.y);
  }
  function lampGlow(g, x, y, r, color, alpha) {
    const p = g.createRadialGradient(x, y, 0, x, y, r);
    p.addColorStop(0, 'rgba(' + color + ',' + alpha + ')');
    p.addColorStop(0.28, 'rgba(' + color + ',' + alpha * 0.45 + ')');
    p.addColorStop(1, 'rgba(' + color + ',0)');
    g.fillStyle = p;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function car(g, c, L) {
    const { x, y, offset, direction, scale: s, id, bus, taxi } = c;
    if (y > 640) return;
    const tangent = C.streetX(y + 2, offset) - C.streetX(y - 2, offset),
      norm = Math.hypot(tangent, 4);
    const ux = (tangent / norm) * direction,
      uy = (4 / norm) * direction,
      vx = -uy,
      vy = ux;
    const len = (bus ? 21 : 9) * s + 1,
      wid = (bus ? 7.8 : 5.1) * s + 0.45,
      h = (bus ? 5.3 : 2.1) * s;
    const at = (a, b, z = 0) => [
      x + ux * a * len + vx * b * wid,
      y + uy * a * len + vy * b * wid * 0.73 - z * h,
    ];
    const face = (pts, col) =>
      C.poly(
        g,
        pts.map((p) => at(...p)),
        col,
      );
    if (L.lights > 0.25) {
      g.save();
      g.globalAlpha = L.lights * (L.wet ? 0.58 : 0.28);
      face(
        [
          [0.42, -0.37, 0],
          [1.65, -0.85, 0],
          [1.65, 0.83, 0],
          [0.42, 0.37, 0],
        ],
        '#ffce86',
      );
      g.restore();
    }
    const body = bus ? [195, 55, 48] : taxi ? [38, 48, 54] : fleet[id % 6];
    face(
      [
        [-0.5, -0.5, 0],
        [0.52, -0.5, 0],
        [0.52, 0.5, 0],
        [-0.5, 0.5, 0],
      ],
      C.material(body, L),
    );
    face(
      [
        [-0.5, -0.5, 0.8],
        [0.5, -0.5, 0.8],
        [0.5, 0.5, 0.8],
        [-0.5, 0.5, 0.8],
      ],
      C.material(bus ? [213, 69, 53] : body, L, 1.15),
    );
    face(
      [
        [-0.4, -0.43, 0.93],
        [0.36, -0.43, 0.93],
        [0.36, 0.43, 0.93],
        [-0.4, 0.43, 0.93],
      ],
      bus ? '#cf9277' : taxi ? '#efc155' : C.material(body, L, 1.35),
    );
    face(
      [
        [0.16, -0.41, 1],
        [0.37, -0.41, 0.8],
        [0.37, 0.41, 0.8],
        [0.16, 0.41, 1],
      ],
      '#709797',
    );
    if (bus)
      for (let i = 0; i < 6; i++) {
        const a = -0.4 + i * 0.119;
        face(
          [
            [a, -0.51, 0.2],
            [a + 0.071, -0.51, 0.2],
            [a + 0.071, -0.51, 0.76],
            [a, -0.51, 0.76],
          ],
          L.lights > 0.5 ? '#ffdf9b' : '#6ca1ac',
        );
      }
    if (L.lights > 0.12)
      for (const b of [-0.32, 0.32]) {
        const [hx, hy] = at(0.5, b, 0.3),
          [tx, ty] = at(-0.5, b, 0.35);
        g.fillStyle = '#fff1ba';
        g.fillRect(hx, hy, 0.75 + 1.6 * s, 0.7 + s);
        g.fillStyle = '#ff674e';
        g.fillRect(tx, ty, 0.6 + 1.4 * s, 0.64 + s);
        if (s > 0.7 && L.lights > 0.5) lampGlow(g, hx, hy, 3.3 * s, '255,201,111', 0.49);
      }
  }
  const lamps = [];
  for (let y = 222; y < 664; ) {
    const s = C.scaleAt(y);
    lamps.push({ x: C.streetX(y, 3), y, s });
    y += 0.9 + Math.pow(s, 1.45) * 36;
  }
  function necklace(g, L) {
    // Across the opposite bank the streetlights collapse into individual beads.
    for (let i = 0; i < 130; i++) {
      const x = i * 4.2,
        y = 211 + Math.pow(Math.max(0, x - 80) / 510, 2.8) * 34;
      if (x > 477) break;
      if (L.lights > 0.1) {
        g.fillStyle = i % 6 ? '#ffd389' : '#fff0b5';
        g.globalAlpha = L.lights;
        g.fillRect(x, y - 1.5, 1.6, 1);
      }
    }
    g.globalAlpha = 1;
    for (const { x, y, s } of lamps) {
      const h = 1 + 18 * s;
      C.line(
        g,
        [
          [x, y],
          [x + 0.25 * s, y - h],
          [x + 3 * s, y - h - 1.1 * s],
        ],
        C.material([108, 119, 125], L),
        0.65 + 1.1 * s,
      );
      if (L.lights > 0.06) {
        if (s > 0.14) {
          g.save();
          g.translate(x + 2 * s, y);
          g.scale(1, 0.42);
          lampGlow(g, 0, 0, 9.5 * s, '255,169,67', L.lights * 0.54);
          g.restore();
        }
        const xx = x + 3 * s,
          yy = y - h - s;
        lampGlow(g, xx, yy, 3.2 + 14 * s, '255,148,45', 0.98 * L.lights);
        g.fillStyle = '#ffefc0';
        g.fillRect(xx - s - 0.45, yy - 0.5 - s * 0.3, 1.35 + 3.5 * s, 1.15 + 1.4 * s);
      }
    }
  }
  function walkers(g, L, t, minute) {
    const hour = minute / 60;
    const crowd =
      0.14 + 0.56 * Math.exp(-(((hour - 18.8) / 3.4) ** 2)) + 0.28 * Math.exp(-(((hour - 7.0) / 2.1) ** 2));
    const clothes = ['#be6875', '#e9c689', '#59787f', '#9fcac2', '#cb9d75', '#7e6996'];
    for (let i = 0; i < 170; i++) {
      if (hash(i, 15) > crowd * (L.wet ? 0.44 : 1)) continue;
      const p = wrap(hash(i, 54) + t * (i % 2 ? 0.0023 : -0.0019));
      const y = 242 + 402 * p ** 1.8,
        s = C.scaleAt(y),
        x = C.streetX(y, 7 + hash(i, 19) * 21),
        step = Math.sin(t * 6 + i) * s;
      const torso = clothes[i % 6];
      C.line(
        g,
        [
          [x, y - 1.8 * s],
          [x + step * 0.7, y],
          [x + step, y + 0.5 * s],
        ],
        '#35363d',
        0.8 + s * 0.62,
      );
      C.line(
        g,
        [
          [x, y - 1.8 * s],
          [x - step * 0.8, y],
        ],
        '#41404b',
        0.8 + s * 0.62,
      );
      g.fillStyle = torso;
      g.fillRect(x - 1.04 * s, y - 5.3 * s, 2.2 * s, 3.7 * s);
      C.ellipse(g, x, y - 5.9 * s, 1.06 * s, 1.18 * s, '#bd8d6d');
      if (L.wet && i % 3 !== 0) C.ellipse(g, x, y - 6 * s, 3.2 * s, 1.7 * s, clothes[(i + 3) % 6]);
    }
  }
  return { vehicles, car, necklace, walkers, lampGlow, lamps, trafficAt };
})();
