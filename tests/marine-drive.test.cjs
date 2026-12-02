const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const folder = 'web/artworks/mumbai/';
const source = (name) => fs.readFileSync(folder + name, 'utf8');

test('the two artworks expose the same viewer controls and use the same stylesheet', () => {
  const nyc = fs.readFileSync('web/artworks/nyc/index.html', 'utf8');
  const controls = (html) => Array.from(html.matchAll(/<(?:button|input) id="([^"]+)"/g), (m) => m[1]);
  assert.deepEqual(controls(source('index.html')), controls(nyc));
  assert.match(source('index.html'), /href="\.\.\/nyc\/style\.css"/);
  assert.doesNotMatch(source('index.html'), /stadium-pin|data-study=/);
});
test('boulevard demand changes with the hour, direction and weekday', () => {
  class Path2D {
    moveTo() {}
    lineTo() {}
    closePath() {}
  }
  const ctx = vm.createContext({ Path2D });
  ctx.window = ctx;
  for (const file of ['bay.js', 'architecture.js', 'street.js']) vm.runInContext(source(file), ctx);
  const cars = (m, weekend = false) => ctx.MarineStreet.vehicles(50, m, weekend);
  assert(cars(540).length > cars(180).length * 5);
  assert(cars(1110).length > cars(840).length);
  assert(cars(540).length > cars(540, true).length);
  assert(cars(540).some((c) => c.bus) && cars(540).some((c) => c.taxi));
  assert(cars(540).filter((c) => c.direction > 0).length > cars(540).filter((c) => c.direction < 0).length);
  assert.notDeepEqual(cars(1110), ctx.MarineStreet.vehicles(52, 1110, false));
});
