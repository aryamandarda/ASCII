// Coordinates follow the photograph at 1000 px wide, before cropping the upper sky.
window.BackBay = (() => {
  const width = 1000,
    top = 100,
    height = 464;
  const clamp = (n, low = 0, high = 1) => Math.max(low, Math.min(high, n));
  const mix = (a, b, k) => a + (b - a) * k;
  const blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  const rgb = (c) => 'rgb(' + c.map(Math.round).join(',') + ')';
  const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
  const smooth = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
  function hash(x, y) {
    let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801);
    n = Math.imul(n ^ (n >>> 16), 2246822519);
    return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
  }
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = smooth(x - i),
      v = smooth(y - j);
    return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
  }

  // The first coordinates trace the whole distant shore. The second table follows
  // the top of the near seawall, across the tetrapods from the actual waterline.
  const coast = [
    [0, 212],
    [95, 212],
    [180, 213],
    [255, 215],
    [325, 218],
    [400, 224],
    [480, 231],
    [540, 238],
    [578, 246],
    [608, 255],
    [631, 266],
    [646, 278],
    [655, 291],
    [660, 303],
    [659, 320],
    [654, 340],
    [640, 360],
    [621, 385],
    [600, 405],
    [574, 429],
    [546, 450],
    [515, 475],
    [480, 500],
    [445, 526],
    [410, 550],
    [386, 564],
  ];
  const wall = [
    [0, 211],
    [95, 211],
    [180, 212],
    [255, 214],
    [325, 217],
    [400, 222],
    [480, 228],
    [540, 235],
    [579, 242],
    [610, 250],
    [636, 260],
    [655, 273],
    [668, 287],
    [675, 302],
    [675, 320],
    [667, 342],
    [657, 362],
    [641, 386],
    [620, 409],
    [596, 431],
    [570, 453],
    [537, 480],
    [503, 505],
    [469, 530],
    [437, 553],
    [419, 566],
  ];
  function interpolate(points, value, axis) {
    let i = 1;
    while (i < points.length - 1 && points[i][axis] < value) i++;
    const a = points[i - 1],
      b = points[i];
    const k = clamp((value - a[axis]) / (b[axis] - a[axis] || 1));
    return mix(a[1 - axis], b[1 - axis], k);
  }
  function isWater(x, y) {
    if (y < 212 || x < 0) return false;
    return x < interpolate(coast, y, 1);
  }
  const seaPath = new Path2D();
  seaPath.moveTo(0, height + top);
  coast.forEach((p) => seaPath.lineTo(...p));
  seaPath.closePath();

  // Each row holds upper sky, horizon, deep water, water glints and three masonry tones.
  const palettes = [
    [0, '111831 34365a 102439 355174 101826 343549 826b70', 1],
    [310, '191e3d 534669 152b41 514f71 182033 40415a 94747c', 1],
    [380, '686b9c f4b797 355569 b6a5a5 272d3d 79707a dac3a8', 0.36],
    [460, '85bad0 f4d7b1 376976 a7c6c4 253836 9a9281 ebd6ad', 0],
    [760, '66abc5 cbdcce 39757d b1d3cc 273f40 a6a390 f6e4b8', 0],
    [1020, '7998b5 ffd19d 326776 c9b19b 303d4a 9a8276 f9d6a8', 0],
    [1090, '8677a3 ffac72 32556a cba49d 272c41 947878 fad09c', 0.28],
    [1128, '605786 ff976c 293e5d b38a98 161e32 66566b e2a58b', 0.93],
    [1160, '30385c b26c7d 1f3553 8f7490 151c2d 454355 b9938c', 1],
    [1220, '161e3c 483a5b 132b44 4b5674 101829 393849 82686c', 1],
    [1440, '111831 34365a 102439 355174 101826 343549 826b70', 1],
  ].map(([m, s, lights]) => ({ m, colors: s.split(' ').map(hex), lights }));
  const rain = '374d5b a5b5af 344f59 9bb7b1 1d3036 65746e b4b7a6'.split(' ').map(hex);
  function lightAt(minute, weather) {
    const m = ((minute % 1440) + 1440) % 1440;
    const j = palettes.findIndex((p, i) => i && p.m >= m);
    const a = palettes[j - 1],
      b = palettes[j],
      k = smooth((m - a.m) / (b.m - a.m));
    const lights = mix(a.lights, b.lights, k),
      wet = weather === 'monsoon';
    const colors = a.colors.map((v, i) => {
      let c = blend(v, b.colors[i], k);
      if (wet)
        c = blend(
          c,
          rain[i].map((n) => n * (1 - 0.72 * lights)),
          0.86,
        );
      if (weather === 'haze')
        c = blend(
          c,
          [180, 157, 145].map((n) => n * (1 - 0.67 * lights)),
          i === 1 ? 0.52 : 0.18,
        );
      return c;
    });
    return { colors, lights: wet ? Math.max(0.18, lights) : lights, wet };
  }
  function tideAt(minutes) {
    const phase = ((minutes - 166) * Math.PI * 2) / 745;
    return { height: (1 + Math.sin(phase)) / 2, rising: Math.cos(phase) > 0 };
  }
  function coastPoint(t) {
    // Distance grows toward the camera, so lamps and traffic spread apart.
    const u = Math.expm1(t * 3.5) / Math.expm1(3.5);
    const pos = u * (wall.length - 1),
      i = Math.min(wall.length - 2, Math.floor(pos)),
      k = pos - i;
    return [mix(wall[i][0], wall[i + 1][0], k), mix(wall[i][1], wall[i + 1][1], k)];
  }
  return {
    width,
    top,
    height,
    clamp,
    mix,
    blend,
    rgb,
    smooth,
    hash,
    noise,
    isWater,
    seaPath,
    coast,
    wall,
    coastPoint,
    lightAt,
    tideAt,
    interpolate,
  };
})();
