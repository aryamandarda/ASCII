window.createMarineScene = function (image, columns, rows) {
  const B = BackBay;
  const { mix, blend, clamp, rgb, hash, noise, smooth } = B;
  function surface() {
    const c = document.createElement('canvas');
    c.width = columns;
    c.height = rows;
    return c;
  }
  const base = surface(),
    scene = surface();
  const bg = base.getContext('2d', { willReadFrequently: true }),
    ctx = scene.getContext('2d');
  bg.drawImage(image, 0, 0, columns, rows);
  const photo = bg.getImageData(0, 0, columns, rows).data,
    frame = bg.createImageData(columns, rows);
  const count = columns * rows,
    kind = new Uint8Array(count),
    tone = new Float32Array(count);
  const clouds = new Float32Array(count),
    depth = new Float32Array(count),
    tint = new Float32Array(count);
  const windows = [],
    ripples = [],
    foreshore = [],
    horizon = 212;
  for (let n = 0; n < count; n++) {
    const col = n % columns,
      row = Math.floor(n / columns);
    const x = ((col + 0.5) * B.width) / columns,
      y = B.top + ((row + 0.5) * B.height) / rows;
    const i = n * 4,
      luma = 0.3 * photo[i] + 0.59 * photo[i + 1] + 0.11 * photo[i + 2];
    depth[n] = clamp((y - horizon) / (564 - horizon));
    if (photo[i + 3] < 125) {
      kind[n] = 0;
      // Long stratus bands catch the light close to the horizon.
      clouds[n] = noise(x / 190, y / 32) * 0.5 + noise(x / 76, y / 11) * 0.31 + noise(x / 24, y / 4) * 0.19;
      tone[n] = clamp((y - B.top) / (horizon - B.top));
    } else if (B.isWater(x, y)) {
      kind[n] = 1;
      tone[n] = clamp((luma - 45) / 120);
      tint[n] = noise(x / 150, y / 19);
    } else {
      kind[n] = 2;
      tone[n] = clamp((luma - 28) / (174 - depth[n] * 20));
      tint[n] = clamp((photo[i] - photo[i + 2] + 12) / 70);
      const building = y < 213 || x > B.interpolate(B.wall, Math.max(y, 213), 1) + 13 + depth[n] * 100;
      if (building && hash(col, row) > 0.948 && luma > 56 && y > 171) {
        windows.push({
          x,
          y,
          size: mix(0.65, 2.2, depth[n]),
          warm: hash(row, col),
          threshold: hash(row + 9, col + 2),
        });
      }
    }
    // Near-camera tetrapods occupy a narrow strip between low and high water.
    if (y > 266) {
      const offset = x - B.interpolate(B.coast, y, 1);
      if (Math.abs(offset) < depth[n] * 21) foreshore.push({ n, offset, stone: hash(col, row) });
    }
    frame.data[i + 3] = 255;
  }
  let previous = '',
    light;
  function reprint(state) {
    const m = Math.floor(state.minutes);
    const key = m + '-' + state.weather;
    if (key === previous) return;
    previous = key;
    light = B.lightAt(m, state.weather);
    const [sky, horizonColor, water, glints, shadow, middle, bright] = light.colors;
    const nearHorizon = blend(glints, horizonColor, light.wet ? 0.13 : 0.48);
    const cityRamp = Array.from({ length: 256 }, (_, i) => {
      const t = i / 255;
      return t < 0.53 ? blend(shadow, middle, (t / 0.53) ** 1.25) : blend(middle, bright, (t - 0.53) / 0.47);
    });
    for (let n = 0; n < count; n++) {
      const i = n * 4,
        t = tone[n],
        d = depth[n];
      if (kind[n] === 0) {
        const cloud = clouds[n],
          density = smooth((cloud - (light.wet ? 0.28 : 0.46)) * 3.2);
        for (let c = 0; c < 3; c++) {
          const clear = mix(sky[c], horizonColor[c], t ** 0.87);
          frame.data[i + c] = mix(clear, sky[c] * (light.wet ? 0.73 : 0.88), density * (0.44 + 0.3 * t));
        }
      } else if (kind[n] === 1) {
        const weight = clamp(0.2 + t * 0.56 - d * 0.13 + (tint[n] - 0.5) * 0.14);
        for (let c = 0; c < 3; c++)
          frame.data[i + c] = mix(water[c], mix(nearHorizon[c], glints[c], smooth(d * 2.5)), weight);
      } else {
        const color = cityRamp[Math.round(t * 255)],
          warm = tint[n] - 0.5;
        for (let c = 0; c < 3; c++) {
          const haze = (state.weather === 'haze' ? 0.21 : 0.055) * (1 - d);
          frame.data[i + c] = mix(
            color[c] + warm * (c === 0 ? 13 : c === 2 ? -10 : 1),
            horizonColor[c],
            haze,
          );
        }
      }
    }
    const tide = B.tideAt(state.minutes).height;
    for (const { n, offset, stone } of foreshore) {
      const d = depth[n],
        edge = (tide - 0.48) * d * 36,
        i = n * 4;
      if (offset > 0 && offset < edge) {
        for (let c = 0; c < 3; c++) frame.data[i + c] = mix(water[c], glints[c], 0.17 + stone * 0.25);
      } else if (offset <= 0 && offset >= edge) {
        for (let c = 0; c < 3; c++) frame.data[i + c] = mix(shadow[c], middle[c], 0.14 + 0.52 * stone);
      }
    }
    bg.putImageData(frame, 0, 0);
  }
  const lamps = [];
  let remaining = 0;
  for (let j = 1; j < B.wall.length; j++) {
    const a = B.wall[j - 1],
      b = B.wall[j],
      length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (remaining < length) {
      const k = remaining / length,
        x = mix(a[0], b[0], k),
        y = mix(a[1], b[1], k);
      const d = clamp((y - 211) / 353);
      lamps.push({ x, y, d });
      remaining += 4.1 + Math.max(0, x - 210) * 0.008 + 32 * d ** 0.85;
    }
    remaining -= length;
  }
  function strokeLine(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  const waves = Array.from({ length: 1850 }, (_, i) => {
    const x = hash(i, 1) * 1000,
      y = 212 + 352 * hash(i, 2),
      d = (y - 212) / 352;
    return {
      x,
      y,
      d,
      phase: hash(i, 3) * 6.28,
      length: (0.8 + d * 6) * (0.35 + hash(i, 4)),
      speed: 0.35 + hash(i, 5) * 0.8,
    };
  }).filter((p) => B.isWater(p.x, p.y));
  function paintSea(state, seconds, tide) {
    ctx.save();
    ctx.clip(B.seaPath);
    const wet = light.wet,
      amp = wet ? 1.8 : 1;
    ctx.strokeStyle = rgb(blend(light.colors[3], light.colors[1], 0.26));
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const p of waves) {
      const phase = p.phase + seconds * p.speed,
        v = Math.sin(phase);
      if (v < 0.15) continue;
      const x = p.x + Math.cos(phase) * p.d * 2,
        y = p.y + v * p.d * amp;
      ctx.moveTo(x, y);
      ctx.lineTo(x + p.length * (0.3 + v) * amp, y - 0.55 * p.d);
    }
    ctx.globalAlpha = wet ? 0.57 : 0.49;
    ctx.stroke();
    // Advancing parallel breakers follow the local shore instead of crossing the city.
    const surge = state.surge < 0 ? 0 : Math.max(0, 1 - (seconds - state.surge) / 7);
    for (let j = 0; j < 3; j++) {
      const phase = (seconds * (wet ? 0.23 : 0.15) + j / 3 + 0.1) % 1;
      ctx.strokeStyle = rgb(blend(light.colors[3], [206, 226, 216], 0.33 + surge * 0.22));
      ctx.globalAlpha = (wet ? 0.99 : 0.48) * Math.sin(phase * Math.PI);
      ctx.lineWidth = (wet ? 3 : 1.2) + surge * 5;
      ctx.beginPath();
      for (let k = 9; k < B.coast.length; k++) {
        const p = B.coast[k],
          d = clamp((p[1] - 219) / 345);
        const distance = (1 - phase) * (7 + 20 * d) * (1 + (wet ? 1.5 : 0) + surge * 2);
        const x = p[0] - distance + (tide.height - 0.5) * d * 8 + Math.sin(k * 2.7 + seconds) * d * 2.3;
        const y = p[1] + distance * 0.22;
        if (k === 9) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (const p of ripples) {
      const age = seconds - p.born;
      if (age < 0 || age > 5) continue;
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#ead8b0';
      for (let j = 0; j < 3; j++) {
        const r = age * 12 - j * 5;
        if (r <= 0) continue;
        ctx.globalAlpha = 0.8 * (1 - age / 5);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r, r * 0.28, 0, 0, 2 * Math.PI);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function glow(x, y, r, color, strength) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + color + ',' + strength + ')');
    g.addColorStop(1, 'rgba(' + color + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function paintSpray(state) {
    const age = state.seconds - state.surge;
    if (!light.wet && (state.surge < 0 || age > 7)) return;
    ctx.save();
    for (let i = 0; i < 29; i++) {
      const along = i / 28,
        y = 277 + along * 285;
      const x = B.interpolate(B.coast, y, 1),
        d = (y - 212) / 352;
      const travel = age - (1 - along) * 4.6;
      const natural = (state.seconds * 0.72 + hash(i, 116) * 14) % 7;
      const impact =
        state.surge >= 0 && travel >= 0 && travel < 1.5 ? travel : light.wet && natural < 1 ? natural : 2;
      if (impact >= 1.5) continue;
      const intensity = Math.sin((impact / 1.5) * Math.PI);
      ctx.fillStyle = rgb(blend(light.colors[3], [233, 241, 232], 0.72));
      for (let j = 0; j < 13; j++) {
        const fan = hash(i, j) * 2 - 1;
        const lift = (3 + d * 16) * (1 - fan * fan) * intensity;
        ctx.globalAlpha = intensity * (0.42 + 0.3 * hash(j, i + 6));
        ctx.fillRect(
          x + fan * d * (4 + impact * 7) + impact * d * 7,
          y - lift * hash(j, 80) + fan * 1.4,
          1 + d * 2.4,
          1 + d * 1.4,
        );
      }
    }
    ctx.restore();
  }
  function rippleShift(x, y, seconds) {
    let shift = 0;
    for (const p of ripples) {
      const age = seconds - p.born;
      if (age < 0 || age > 5 || Math.abs(x - p.x) > 70 || Math.abs(y - p.y) > 23) continue;
      const phase = Math.hypot(x - p.x, (y - p.y) / 0.28) - age * 12;
      if (phase < 2 && phase > -15) shift += Math.sin(phase * 1.2) * (1 - age / 5) * 5;
    }
    return shift;
  }
  function paintLamps(seconds) {
    if (light.lights < 0.025) return;
    ctx.save();
    for (let i = 0; i < lamps.length; i++) {
      const { x, y, d } = lamps[i],
        on = smooth((light.lights * 0.99 - hash(i, 42) * 0.27) * 2.2);
      if (on <= 0) continue;
      const h = 1 + d * 14,
        r = 1.45 + d * 2.2;
      ctx.globalAlpha = on;
      if (d > 0.03) {
        ctx.strokeStyle = '#413c4d';
        ctx.lineWidth = 0.8 + d;
        strokeLine(x, y, x, y - h);
        glow(x, y - h, r * 3.9, '255,136,48', 0.66);
      }
      ctx.fillStyle = i % 7 === 0 ? '#fff9d7' : '#ffe9a4';
      ctx.fillRect(x - r / 2, y - h - r / 2, r * 1.4, r * 1.1);
    }
    ctx.clip(B.seaPath);
    for (let i = 0; i < lamps.length; i++) {
      const { x, y, d } = lamps[i];
      const near = y > 229,
        edgeX = near ? B.interpolate(B.coast, y, 1) : x;
      const reach = (5 + 58 * d) * (1 + hash(i, 66) * 0.55);
      for (let k = 0; k < 16; k++) {
        const f = k / 16,
          phase = seconds * 1.6 + i * 2.7 + k * 1.3;
        ctx.globalAlpha = light.lights * (1 - f) * (0.66 + 0.23 * Math.sin(phase));
        ctx.fillStyle = k % 4 === 1 ? '#ffe9a9' : '#ffad70';
        const sx = edgeX - 1 - (near ? (12 + 76 * d) * f : 0) + Math.sin(phase) * f * (1 + 5 * d);
        const sy = y + 2 + reach * f * (near ? 0.48 : 1);
        ctx.fillRect(sx + rippleShift(sx, sy, seconds), sy, 2 + d * 4 + f * (3 + d * 3), 1.05 + d * 1.5);
      }
    }
    ctx.restore();
  }
  function cityLights(seconds) {
    ctx.save();
    for (const w of windows) {
      if (w.threshold > light.lights * 0.84) continue;
      ctx.fillStyle = w.warm > 0.16 ? '#ffbb80' : '#c5d8cc';
      ctx.globalAlpha = 0.42 + 0.4 * w.warm;
      ctx.fillRect(w.x, w.y, w.size * 1.2, w.size * 0.84);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 50; i++) {
      const direction = i % 2 ? 1 : -1;
      const position = (hash(i, 32) + seconds * 0.004 * direction + 1000) % 1;
      const [x, y] = B.coastPoint(position),
        d = clamp((y - 211) / 353);
      const offset = (direction > 0 ? 56 : 74) * d + 2 + (y > 249 ? 3 : 0);
      ctx.fillStyle =
        light.lights > 0.3 ? (direction > 0 ? '#ff7963' : '#fff1b2') : i % 4 ? '#c8d4cd' : '#e3b046';
      ctx.fillRect(x + offset, y + offset * 0.12, 1 + d * 4, 1 + d * 2);
    }
    ctx.restore();
  }
  function stadium(state, seconds) {
    if (!state.match) return;
    const strength = clamp(light.lights + 0.12),
      age = seconds - state.delivery;
    const cheer = state.delivery >= 0 && age >= 0 && age < 4 ? Math.sin((age / 4) * Math.PI) : 0;
    ctx.save();
    ctx.globalAlpha = strength;
    // The low oval roof in the middle distance is Wankhede. The nearer, larger
    // ground at the right edge of the photograph is Brabourne.
    ctx.save();
    ctx.translate(766, 240);
    ctx.scale(1, 0.42);
    glow(0, -2, 73, '187,224,198', 0.5 + cheer * 0.22);
    ctx.restore();
    ctx.strokeStyle = '#b7c7b6';
    ctx.lineWidth = 1.1;
    [
      [708, 238, 11],
      [741, 237, 16],
      [788, 238, 15],
      [828, 240, 11],
    ].forEach(([x, y, h]) => {
      strokeLine(x, y, x, y - h);
      glow(x, y - h, 8 + cheer * 4, '223,247,209', 0.9);
      ctx.fillStyle = '#f6ffe6';
      ctx.fillRect(x - 2.4, y - h - 1, 4.8, 2);
    });
    ctx.strokeStyle = 'rgba(206,234,193,.8)';
    ctx.beginPath();
    ctx.ellipse(767, 239, 53, 3.5, 0, 0, Math.PI);
    ctx.stroke();
    if (cheer) {
      ctx.fillStyle = '#fff6c7';
      for (let i = 0; i < 44; i++)
        if (hash(i, 4) < cheer) ctx.fillRect(718 + hash(i, 22) * 95, 237 + hash(i, 23) * 5, 1.8, 1.2);
    }
    ctx.restore();
  }
  function draw(state) {
    reprint(state);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(columns / B.width, 0, 0, rows / B.height, 0, (-B.top * rows) / B.height);
    const seconds = state.seconds;
    paintSea(state, seconds, B.tideAt(state.minutes));
    cityLights(seconds);
    paintLamps(seconds);
    paintSpray(state);
    stadium(state, seconds);
    if (light.wet) {
      ctx.strokeStyle = 'rgba(200,215,216,.42)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i < 300; i++) {
        const y = B.top + ((hash(i, 76) * B.height + seconds * (110 + hash(i, 75) * 65)) % B.height);
        const x = ((hash(i, 79) * 1100 + (y - B.top) * 0.24) % 1050) - 25;
        ctx.moveTo(x, y);
        ctx.lineTo(x + 2.3, y + 6.4);
      }
      ctx.stroke();
    }
    return scene;
  }
  function ripple(x, y, seconds) {
    if (!B.isWater(x, y)) return false;
    if (ripples.length >= 8) ripples.shift();
    ripples.push({ x, y, born: seconds });
    return true;
  }
  return {
    draw,
    ripple,
    clearRipples: () => {
      ripples.length = 0;
    },
  };
};
