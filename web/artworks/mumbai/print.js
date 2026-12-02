// Use the collection's glyph thresholds and WebGL character pass. A cached
// pixel atlas gives file previews and browsers without WebGL the same print.
window.createMarinePrint = function (canvas, columns, rows) {
  const gw = 6,
    gh = 10,
    glyphs = '.:r*os#@';
  const atlas = document.createElement('canvas');
  atlas.width = gw;
  atlas.height = gh * glyphs.length;
  const ink = atlas.getContext('2d');
  ink.font = 'bold 10px monospace';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.fillStyle = '#000';
  ink.fillRect(0, 0, atlas.width, atlas.height);
  ink.fillStyle = '#fff';
  for (let j = 0; j < glyphs.length; j++) ink.fillText(glyphs[j], gw / 2, j * gh + gh / 2);
  const mask = document.createElement('canvas');
  mask.width = 1;
  mask.height = 1;
  const gpu = CharacterGPU.create({ continuousInk: true });
  if (gpu) gpu.setAtlases(atlas, atlas);
  const printWidth = columns * gw,
    printHeight = rows * gh;
  const cpuCanvas = document.createElement('canvas');
  let cpu;
  // Filter the character grid at the actual display size. Direct CSS downscaling
  // can turn closely spaced strokes into broad stripes on a small screen.
  function present(source) {
    const width = Math.min(
      printWidth,
      Math.max(
        1,
        Math.round(
          (SceneView.mode() === 'cover'
            ? Math.max(canvas.clientWidth, (canvas.clientHeight * printWidth) / printHeight)
            : Math.min(canvas.clientWidth, (canvas.clientHeight * printWidth) / printHeight)) *
            devicePixelRatio,
        ),
      ),
    );
    const height = Math.max(1, Math.round((width * printHeight) / printWidth));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    target.imageSmoothingQuality = 'high';
    target.drawImage(source, 0, 0, width, height);
  }
  const target = canvas.getContext('2d', { alpha: false });
  const shade = Array.from({ length: 256 }, (_, v) =>
    Uint8Array.from({ length: 256 }, (_, alpha) =>
      Math.min(255, Math.round(v * 0.83 + (alpha / 255) * (v * 0.36 + 24))),
    ),
  );
  let pixels,
    words,
    previous,
    tiles,
    usingCPU = false;
  return function print(scene) {
    const screen = gpu?.render(scene, mask, columns, rows, printWidth, printHeight);
    if (screen) {
      present(screen);
      usingCPU = false;
      return;
    }
    if (!pixels) {
      cpuCanvas.width = printWidth;
      cpuCanvas.height = printHeight;
      cpu = cpuCanvas.getContext('2d', { alpha: false });
      pixels = cpu.createImageData(printWidth, printHeight);
      words = new Uint32Array(pixels.data.buffer);
      tiles = ink.getImageData(0, 0, atlas.width, atlas.height).data;
      previous = new Uint32Array(columns * rows);
    }
    if (!usingCPU) previous.fill(0xffffffff);
    usingCPU = true;
    const sample = scene.getContext('2d').getImageData(0, 0, columns, rows).data;
    for (let n = 0; n < previous.length; n++) {
      const i = n * 4,
        x = n % columns,
        y = Math.floor(n / columns);
      const r = sample[i],
        g = sample[i + 1],
        b = sample[i + 2],
        color = (r << 16) | (g << 8) | b;
      if (previous[n] === color) continue;
      previous[n] = color;
      const glyph = CharacterGrid.code(r, g, b, x, y) & 7;
      let src = glyph * gh * gw,
        dest = y * gh * printWidth + x * gw;
      for (let j = 0; j < gh; j++, src += gw, dest += printWidth) {
        for (let k = 0; k < gw; k++) {
          const a = tiles[(src + k) * 4];
          words[dest + k] = (255 << 24) | (shade[b][a] << 16) | (shade[g][a] << 8) | shade[r][a];
        }
      }
    }
    cpu.putImageData(pixels, 0, 0);
    present(cpuCanvas);
  };
};
