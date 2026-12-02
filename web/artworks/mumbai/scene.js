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
  const city = canvas(1000, 562),
    cg = city.getContext('2d'),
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
      if (y < 208) continue;
      const d = clamp((y - 208) / 409),
        v = Math.log(1 + Math.max(0, y - 204) / 27),
        s = 0.32 + d * 0.68;
      const grain = noise(x / 37, y / 19),
        warp = noise(x / 105, y / 46);
      const phases = [
        v * 24 + x * 0.009 + 1.8 * warp,
        v * 64 - x * 0.014 + 1.8 * grain,
        v * 147 + (x * 0.043) / s + 3 * warp,
        v * 302 - (x * 0.068) / s + 3.2 * grain,
      ];
      sea.push({
        k,
        x,
        y,
        d,
        s,
        grain,
        shore: B.interpolate(B.coast, Math.max(y, 213), 1) - x,
        sin: phases.map(Math.sin),
        cos: phases.map(Math.cos),
      });
    }
  const skyRows = Math.min(rows, Math.ceil(((238 - B.top) * rows) / B.height));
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
          const clear = mix(row[c], horizon[c], glow);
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
      const slope = A * 0.19 + U * 0.24 + V * 0.36 + W * 0.21;
      const gleam = clamp((slope - 0.14) * 1.65),
        frost = clamp((slope - 0.64) * (L.wet ? 7 : 3.2));
      const distance = Math.max(0, p.shore);
      const near = clamp(1 - distance / (14 + p.d * 105)),
        beach = near * near * night;
      const glare = clamp(1 - Math.abs((p.x - 101) / (105 + p.d * 280))) * L.warm;
      const mirror = gleam * (0.16 + 0.45 * glare + 0.18 * p.grain);
      const necklace = beach * clamp((U + V * 0.5 + 0.25) * 0.72) * (0.62 + 0.35 * p.grain);
      for (let c = 0; c < 3; c++) {
        const flat = mix(water[c], glints[c], 0.1 + 0.23 * (1 - p.d) + 0.17 * slope);
        let color = mix(flat, mix(glints[c], horizon[c], glare * 0.83), mirror);
        color = mix(color, [255, 164, 81][c], necklace * 0.72);
        D[p.k + c] = mix(color, [209, 224, 210][c], frost * (L.wet ? 0.58 : 0.25));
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
    g.fillStyle = i ? '#75bcc1' : '#ebbc72';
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
    for (let row = 0; row < 7; row++) {
      g.beginPath();
      let pen = false;
      for (let y = 246; y < 628; y += 3.2) {
        const d = (y - 215) / 406,
          travel = t * (L.wet ? 0.25 : 0.16) + row / 7 + y * 0.0026;
        const phase = travel - Math.floor(travel),
          pulse = surge ? clamp(1 - Math.abs(age - (618 - y) * 0.013) / 1.45) : 0;
        const x =
          B.interpolate(B.coast, y, 1) -
          (1 - phase) * (5 + d * (L.wet ? 84 : 40)) +
          (tide - 0.5) * 10 * d +
          Math.sin(y * 0.065 + t * 0.6) * d * 2;
        const visible =
          Math.sin(y * 0.054 + row * 2.4 + t * 0.8) + 0.65 * Math.sin(y * 0.128 - row) >
          (L.wet ? -0.49 : 0.0);
        if (visible && pen) g.lineTo(x, y);
        else g.moveTo(x, y);
        pen = visible;
        if (pulse > 0.63) {
          g.moveTo(x - 3 * d, y - 1);
          g.lineTo(x + d, y + 2);
        }
      }
      g.strokeStyle = L.wet ? 'rgba(205,228,219,.67)' : 'rgba(179,216,209,.42)';
      g.lineWidth = (L.wet ? 2.2 : 1.2) + (surge ? 1.8 : 0);
      g.stroke();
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
          const xx = edge - 2 - (5 + s * 95) * f + swing * (2 + f * 3) * s,
            yy = y + (4 + 19 * s) * f;
          g.fillStyle = j % 4 ? '#ffa956' : '#ffe8a2';
          g.globalAlpha = L.lights * (1 - f) * (0.54 + 0.34 * Math.sin(i * 2.7 + t - j * 0.38) ** 2);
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
      cg.clearRect(0, 0, 1000, 562);
      cg.translate(0, -B.top);
      C.land(cg, L, st.minutes, st.match);
      plateKey = key;
    }
    g.drawImage(city, 0, B.top);
    breaking(st, L);
    const cars = S.vehicles(t, st.minutes, st.weekend);
    for (const car of cars) S.car(g, car, L);
    S.walkers(g, L, t, st.minutes);
    S.necklace(g, L);
    if (st.match) {
      const age = st.delivery == null ? -1 : t - st.delivery,
        cheer = age >= 0 && age < 4 ? Math.sin((age / 4) * Math.PI) * (st.boundary ? 1 : 0.2) : 0;
      for (const [x, y] of [
        [718, 227],
        [740, 220],
        [794, 220],
        [814, 230],
      ])
        S.lampGlow(g, x, y, 9 + 5 * cheer, '213,255,220', 0.93);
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
