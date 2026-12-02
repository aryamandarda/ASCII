// The moving sky and water are synthesized at character resolution. The city
// is a separately drawn, transparent plate; no photograph enters the renderer.
window.createMarineScene = function (columns, rows) {
  const B = BackBay,
    C = MarineCity,
    S = MarineStreet,
    { clamp, mix, blend, rgb, hash, noise } = B;
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  const scene = canvas(columns, rows),
    g = scene.getContext('2d', { willReadFrequently: true });
  const city = canvas(B.width, B.height),
    cg = city.getContext('2d'),
    buildings = canvas(B.width, B.height),
    bg = buildings.getContext('2d'),
    field = g.createImageData(columns, rows);
  const grain = new Float32Array(512 * 96),
    sea = [],
    ripples = [];
  for (let y = 0; y < 96; y++)
    for (let x = 0; x < 512; x++) {
      const band = (k, z) => {
        const a = noise(x / k, y / z),
          b = noise((x - 512) / k, y / z);
        return mix(a, b, x / 512);
      };
      grain[y * 512 + x] =
        band(100, 12) * 0.49 + band(52, 9) * 0.3 + band(18, 4) * 0.16 + band(6, 1.8) * 0.05;
    }
  const tau = 2 * Math.PI;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const x = ((i + 0.5) * 1000) / columns,
        y = B.top + ((j + 0.5) * B.height) / rows,
        k = (j * columns + i) * 4;
      field.data[k + 3] = 255;
      if (y < 209 || x > B.interpolate(B.coast, Math.max(213, y), 1) + 4) continue;
      const d = clamp((y - 210) / 355),
        depth = 0.04 + d * 0.96;
      // Criss-crossing capillary waves break up the long swells. Project each
      // octave into the bay and decorrelate the crests in separate wind patches.
      const u = x / (8 + 24 * depth),
        v = Math.log1p((y - 207) / 27) * 16;
      const chop = noise(u * 0.81, v * 0.86),
        fetch = noise(u * 0.24, v * 0.23);
      const phases = [
        v * 3.8 + u * 1.65 + fetch * 7 + chop * 3,
        v * 8.3 - u * 2.3 + chop * 5 + noise(u * 1.8, v) * 2.8,
        v * 14.2 + u * 5.2 + noise(u * 1.63, v * 2.32) * 6,
        v * 20.3 - u * 7.2 + noise(u * 3.1, v * 1.66) * 7.5,
      ];
      sea.push({
        k,
        x,
        y,
        d,
        fetch,
        chop,
        shore: B.interpolate(B.coast, Math.max(y, 213), 1) - x,
        sin: phases.map(Math.sin),
        cos: phases.map(Math.cos),
      });
    }
  const skyRows = Math.min(rows, Math.ceil(((247 - B.top) * rows) / B.height));
  function paintAtmosphere(st, L) {
    const D = field.data,
      time = st.seconds,
      [upper, horizon, water, glints] = L.colors;
    const coverage = st.cloud,
      shift = Math.floor(time * (0.5 + coverage * 0.9));
    for (let j = 0; j < skyRows; j++) {
      const y = B.top + ((j + 0.5) * B.height) / rows,
        a = clamp((y - B.top) / 160),
        gy = Math.min(95, Math.floor(a * 95));
      const row = blend(upper, horizon, a ** 0.9);
      for (let i = 0; i < columns; i++) {
        const x = i / columns,
          k = (j * columns + i) * 4,
          ix = (Math.floor(x * 512) - shift) & 511;
        const f = grain[gy * 512 + ix],
          cloud = clamp((f - 0.63 + coverage * 0.23) * 4.1);
        const rim = clamp(1 - Math.abs(f - (0.67 - coverage * 0.21)) * 19) * L.warm * (1 - coverage * 0.6);
        const glow = clamp(1 - Math.abs(x - 0.12) * 1.5) * L.warm * 0.24;
        for (let c = 0; c < 3; c++) {
          const aerial = clamp((y - 134) / 78) * (0.18 + 0.36 * (1 - x));
          const clear = mix(mix(row[c], horizon[c], glow), horizon[c], aerial);
          const mass = mix(upper[c] * 0.55, horizon[c] * 0.7, a * 0.55);
          D[k + c] = mix(clear, mass, cloud * (0.65 + coverage * 0.31)) + rim * [34, 20, 12][c];
        }
      }
    }
    const velocity = st.seaWind,
      omega = [-0.4, 0.76, -1.08, 1.63].map((f) => f * time * velocity);
    const a = omega.map(Math.cos),
      b = omega.map(Math.sin),
      night = L.lights;
    for (const p of sea) {
      // The same wave slopes modulate cool skylight, warm shore reflections
      // and breaking crests. Wave spacing compresses toward the far shore.
      const A = p.sin[0] * a[0] + p.cos[0] * b[0],
        U = p.sin[1] * a[1] + p.cos[1] * b[1];
      const V = p.sin[2] * a[2] + p.cos[2] * b[2],
        W = p.sin[3] * a[3] + p.cos[3] * b[3];
      const slope = A * 0.21 + U * 0.3 + V * 0.3 + W * 0.19;
      const glare = clamp(1 - Math.abs(p.x - 64) / (142 + p.d * 245)) * L.warm;
      const rough = 0.55 + 0.72 * p.fetch;
      const spark = clamp((slope - 0.58) * 2.3) * rough * (0.2 + 0.8 * glare);
      const shore = clamp(1 - Math.max(0, p.shore) / (8 + p.d * 44));
      const necklace = shore * shore * night * clamp(U * 0.54 + V * 0.35 + 0.16) * (0.2 + 0.53 * p.fetch);
      for (let c = 0; c < 3; c++) {
        const reflected = mix(glints[c], horizon[c], 0.27 + glare * 0.38);
        const value = clamp(
          0.18 +
            0.23 * (1 - p.d) +
            glare * 0.11 +
            rough * slope * (0.073 + 0.06 * p.d) +
            (p.chop - 0.5) * 0.09,
        );
        let col = mix(water[c], reflected, value);
        col = mix(col, reflected, spark * (L.wet ? 0.32 : 0.5));
        D[p.k + c] = mix(col, [234, 165, 104][c], necklace * 0.62);
      }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.putImageData(field, 0, 0);
    g.setTransform(columns / 1000, 0, 0, rows / B.height, 0, (-B.top * rows) / B.height);
  }
  function boat(t, i, L) {
    const p = (((t * (i === 0 ? 0.0052 : 0.0038) + [0.41, 0.7, 0.16][i]) % 1) + 1) % 1;
    const x = -85 + p * (i === 1 ? 695 : 665),
      depth = (1 - p) ** 1.74;
    const y = 216 + (i === 1 ? 154 : i === 2 ? 99 : 355) * depth;
    const s = 0.19 + depth * (i === 0 ? 1.15 : 0.7),
      hull = i === 0 ? '#aa5d3c' : i === 1 ? '#357882' : '#844a42';
    g.save();
    g.translate(x, y);
    g.rotate(-0.19 - (1 - p) * 0.23);
    g.scale(0.57, 0.57);
    // Wakes widen and break into independent crests as they leave the transom.
    for (let k = 1; k < 19; k++)
      for (const side of [-1, 1]) {
        const f = k / 19,
          drift = Math.sin(t * 2.3 + k * 0.9 + i) * f;
        const xx = (-11 - k * 3.2) * s,
          yy = side * (2.1 + k * 0.62 + drift) * s;
        g.globalAlpha = (1 - f) * (0.46 + 0.32 * Math.sin(t * 1.5 - k * 0.45) ** 2);
        C.line(
          g,
          [
            [xx, yy],
            [xx - 3.9 * s, yy + side * 0.5 * s],
          ],
          '#d2e3ce',
          Math.max(0.8, s * 1.85),
        );
      }
    g.globalAlpha = 1;
    g.translate(0, Math.sin(t * 1.6 + i) * s);
    g.rotate(Math.sin(t * 0.95 + i) * 0.035);
    C.ellipse(g, 0, 2.8 * s, 15 * s, 2.6 * s, '#223a49');
    const pts = (arr) => arr.map(([x, y]) => [x * s, y * s]);
    C.poly(
      g,
      pts([
        [-14, -2],
        [-9, 3],
        [7, 3],
        [17, -2],
        [10, -3],
      ]),
      hull,
    );
    C.line(
      g,
      pts([
        [-13, -2],
        [4, 0],
        [16, -3],
      ]),
      '#e9be83',
      Math.max(0.9, 1.6 * s),
    );
    g.fillStyle = C.material(i ? [116, 147, 147] : [170, 147, 119], L);
    g.fillRect(-7 * s, -7 * s, 13 * s, 4.5 * s);
    g.fillStyle = '#345664';
    g.fillRect(-4 * s, -6 * s, 6 * s, 2.5 * s);
    C.line(
      g,
      pts([
        [-9, -7],
        [7, -7],
      ]),
      '#fae2a8',
      1.5 * s,
    );
    C.line(
      g,
      pts([
        [1, -7],
        [2, -14],
      ]),
      '#6e5146',
      1.25 * s,
    );
    C.poly(
      g,
      pts([
        [2, -14],
        [-5, -13 + Math.sin(t * 2) * 0.8],
        [2, -11],
      ]),
      '#e88950',
    );
    if (L.lights > 0.45) S.lampGlow(g, 7 * s, -5 * s, 4 * s, '255,222,143', 0.85);
    g.restore();
  }
  function breaking(st, L) {
    const t = st.seconds,
      age = t - st.surge,
      surge = st.surge != null && age >= 0 && age < 8;
    g.save();
    g.clip(B.seaPath);
    const tide = B.tideAt(st.totalMinutes).height;
    // Each breaker occupies a short, irregular section of shore. Its crest
    // gathers, folds and dissolves on the rocks independently of its neighbors.
    for (let i = 0; i < (L.wet ? 126 : 70); i++) {
      const center = 247 + hash(i, 104) * 329,
        depth = clamp((center - 213) / 350);
      const period = 3.8 + hash(i, 23) * 4.7;
      const cycle = t / period + hash(i, 30),
        phase = cycle - Math.floor(cycle);
      const reach = (3 + depth * (L.wet ? 38 : 19)) * (0.5 + hash(i, 73) * 0.7);
      const focus = surge ? clamp(1 - Math.abs(age - (564 - center) * 0.013) / 1.1) : 0;
      const opacity = Math.sin(phase * Math.PI) ** 1.1 * (0.09 + (L.wet ? 0.54 : 0.27) + focus * 0.32);
      const span = (2 + depth * (L.wet ? 15 : 10)) * (0.45 + hash(i, 86));
      const edgeAt = (y) => B.interpolate(B.coast, y, 1) - (1 - phase) * reach + (tide - 0.5) * depth * 4;
      for (let j = 0; j < 7; j++) {
        const y = center + (j / 6 - 0.5) * span;
        const drift = depth * (Math.sin(j * 0.92 + i + phase * 3.4) * 1.5 + (j - 3) ** 2 * 0.16);
        const x = edgeAt(y) + drift;
        g.strokeStyle = 'rgba(210,223,213,' + opacity * (0.32 + 0.68 * hash(i, j)) + ')';
        g.lineWidth = (0.45 + depth * (L.wet ? 1.9 : 1)) * (0.4 + 0.8 * hash(j, i));
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(edgeAt(y + span / 9) + drift + 0.5 * depth, y + span / 9);
        g.stroke();
      }
    }
    // Individual lanterns cast longer gold paths at grazing angles. Each path
    // breaks across several moving wave faces, with the open water between.
    if (L.lights > 0.12) {
      for (let i = 0; i < S.lamps.length; i++) {
        const { y, s } = S.lamps[i],
          edge = B.interpolate(B.coast, y, 1);
        for (let j = 0; j < 17; j++) {
          const f = (j + 0.7) / 17,
            swing = Math.sin(t * 1.6 - j * 0.86 + i * 3.7);
          const xx = edge - 2 - (5 + s * 54) * f + swing * (2 + f * 3) * s,
            yy = y + (4 + 19 * s) * f;
          g.fillStyle = j % 4 ? '#ffa956' : '#ffe8a2';
          g.globalAlpha = L.lights * (1 - f) * (0.23 + 0.6 * Math.sin(i * 2.7 + t - j * 0.38) ** 4);
          g.fillRect(xx, yy, 1.6 + s * (3.1 + f * 5.5), 0.83 + 1.35 * s);
        }
      }
      g.globalAlpha = 1;
    }
    for (const p of ripples) {
      const age = t - p.born;
      if (age < 0 || age > 6) continue;
      g.strokeStyle = 'rgba(239,220,172,' + 0.78 * (1 - age / 6) + ')';
      g.lineWidth = 1.6;
      for (let j = 0; j < 4; j++) {
        const r = age * 14 - j * 5;
        if (r <= 0) continue;
        g.beginPath();
        g.ellipse(p.x, p.y, r, r * 0.31, 0, 0, tau);
        g.stroke();
      }
    }
    for (let i = 0; i < (L.wet ? 1 : 3); i++) boat(t, i, L);
    g.restore();
    if (L.wet || surge)
      for (let i = 0; i < 46; i++) {
        const y = 262 + i * 7.6,
          x = B.interpolate(B.coast, y, 1),
          d = (y - 212) / 400;
        const clock = surge ? age - (618 - y) * 0.013 : (((t * 0.83 + hash(i, 16) * 9) % 7) + 7) % 7;
        if (clock < 0 || clock > 1.65) continue;
        const crest = Math.sin((clock / 1.65) * Math.PI);
        for (let n = 0; n < 11; n++) {
          const f = hash(i, n),
            fan = hash(n, i + 47) - 0.5;
          g.fillStyle = 'rgba(228,238,220,' + crest * (0.3 + 0.44 * f) + ')';
          g.fillRect(
            x + d * (fan * 15 + clock * 4),
            y - crest * d * (3 + 22 * f) + fan * 4,
            1.3 + d * 2.3,
            1.1 + d * 1.9,
          );
        }
      }
  }
  function birds(st, L) {
    if (L.wet || L.dark > 0.93) return;
    const t = st.seconds;
    for (let i = 0; i < 10; i++) {
      const f = (((t * 0.0108 + hash(Math.floor(i / 5), 35) + i * 0.012) % 1) + 1) % 1;
      const x = -30 + f * 1060,
        y = 121 + Math.sin(f * 7 + i * 0.14) * 19 + hash(i, 37) * 12 + (i > 4 ? 34 : 0);
      const flap = Math.sin(t * 5.4 + i) * 1.8 + 1;
      C.line(
        g,
        [
          [x - 3.4, y - flap],
          [x, y],
          [x + 3.1, y - flap * 0.8],
        ],
        '#4a4658',
        1.1,
      );
    }
  }
  let plateKey = '';
  function draw(st) {
    const L = st.light,
      t = st.seconds;
    paintAtmosphere(st, L);
    birds(st, L);
    const key = [Math.floor(st.totalMinutes / 2), st.weather, st.sky, st.match].join('/');
    if (key !== plateKey) {
      cg.setTransform(1, 0, 0, 1, 0, 0);
      cg.clearRect(0, 0, B.width, B.height);
      bg.setTransform(1, 0, 0, 1, 0, 0);
      bg.clearRect(0, 0, B.width, B.height);
      bg.translate(0, -B.top);
      cg.translate(0, -B.top);
      C.land(cg, L);
      C.foreground(bg, L, st.minutes, st.match);
      plateKey = key;
    }
    g.drawImage(city, 0, B.top);
    breaking(st, L);
    const cars = S.vehicles(st.localDay, st.minutes, st.weekend);
    for (const car of cars) {
      g.globalAlpha = B.smooth((car.y - 223) / 32);
      S.car(g, car, L);
    }
    g.globalAlpha = 1;
    S.walkers(g, L, t, st.minutes);
    S.necklace(g, L);
    g.drawImage(buildings, 0, B.top);
    if (st.match) {
      const age = st.delivery == null ? -1 : t - st.delivery,
        cheer = age >= 0 && age < 4 ? Math.sin((age / 4) * Math.PI) * (st.boundary ? 1 : 0.2) : 0;
      for (const [x, y] of C.floodlights) {
        S.lampGlow(g, x, y, 12 + 3 * cheer, '200,225,196', 0.38);
        S.lampGlow(g, x, y, 4 + 2 * cheer, '234,246,214', 0.85);
        g.fillStyle = '#f4f4d6';
        g.fillRect(x - 2.1, y - 0.65, 4.2, 1.15);
      }
      if (cheer > 0)
        for (let i = 0; i < 38; i++) {
          const a = (i / 38) * tau;
          g.fillStyle = 'rgba(255,239,161,' + cheer + ')';
          g.fillRect(767 + Math.cos(a) * 48, 240 + Math.sin(a) * 5, 1.8, 1.2);
        }
    }
    if (L.wet) {
      g.strokeStyle = st.weather === 'monsoon' ? 'rgba(210,229,229,.46)' : 'rgba(202,218,218,.32)';
      g.lineWidth = 1.1;
      g.beginPath();
      for (let i = 0; i < (st.weather === 'monsoon' ? 480 : 240); i++) {
        const y =
          B.top +
          ((((hash(i, 76) * B.height + t * (135 + hash(i, 75) * 90)) % B.height) + B.height) % B.height);
        const x = ((hash(i, 79) * 1110 + (y - B.top) * 0.27) % 1080) - 40;
        g.moveTo(x, y);
        g.lineTo(x + 2.8, y + 7.7);
      }
      g.stroke();
    }
    return { scene, vehicles: cars.length };
  }
  function ripple(x, y, t) {
    if (!B.isWater(x, y)) return false;
    if (ripples.length >= 8) ripples.shift();
    ripples.push({ x, y, born: t });
    return true;
  }
  return { draw, ripple };
};
