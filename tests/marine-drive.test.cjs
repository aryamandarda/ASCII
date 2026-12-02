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
function loadStreet() {
  class Path2D {
    moveTo() {}
    lineTo() {}
    closePath() {}
  }
  const ctx = vm.createContext({ Path2D });
  ctx.window = ctx;
  for (const file of ['bay.js', 'architecture.js', 'street.js']) vm.runInContext(source(file), ctx);
  return ctx.MarineStreet;
}

const street = loadStreet();
const weekday = Date.parse('2026-12-01T00:00Z') / 86400000;
function traffic(day, minute) {
  const localDay = day + Math.floor(minute / 1440);
  const localMinute = ((minute % 1440) + 1440) % 1440;
  const dow = (localDay + 4) % 7;
  return street.vehicles(localDay, localMinute, dow === 0 || dow === 6);
}

test('boulevard demand changes with the hour, direction and weekday', () => {
  const cars = (minute, weekend = false) => street.vehicles(weekday, minute, weekend);
  assert(cars(540).length > cars(180).length * 5);
  assert(cars(1110).length > cars(840).length);
  assert(cars(540).length > cars(540, true).length);
  assert(cars(540).some((c) => c.bus) && cars(540).some((c) => c.taxi));
  assert(cars(540).filter((c) => c.direction > 0).length > cars(540).filter((c) => c.direction < 0).length);
});

test('traffic advances continuously through rush hour, midnight and the weekend', () => {
  const step = 1 / 24;
  for (let d = 0; d < 7; d++) {
    // Sample both sides of profile changes and the actual date rollover.
    for (const minute of [
      0, 179.99, 300, 419.99, 509.99, 540, 599.99, 660, 840, 1019.99, 1110, 1259.99, 1320, 1439.99,
    ]) {
      const first = traffic(weekday + d, minute),
        next = traffic(weekday + d, minute + step);
      const byId = new Map(next.map((c) => [c.id, c]));
      for (const car of first) {
        if (car.y < 224 || car.y > 615) continue;
        const after = byId.get(car.id);
        assert(after, 'a vehicle vanished in the middle of the boulevard');
        assert.equal(after.lane, car.lane);
        assert((after.y - car.y) * car.direction > 0, 'a vehicle reversed direction');
        assert(Math.hypot(after.x - car.x, after.y - car.y) < 1.5, 'a vehicle jumped between frames');
      }
      const originalIds = new Set(first.map((c) => c.id));
      for (const car of next)
        if (car.y >= 224 && car.y <= 615) assert(originalIds.has(car.id), 'a vehicle appeared mid-route');
    }
  }
});

function footprint(car) {
  const at = street.vehicleProjection(car);
  return [
    [-0.5, -0.5],
    [0.52, -0.5],
    [0.52, 0.5],
    [-0.5, 0.5],
  ].map(([x, y]) => at(x, y));
}

// Two convex footprints are separated whenever either body has an edge normal
// on which their projections do not overlap. This also covers adjacent lanes.
function separated(a, b) {
  for (const polygon of [a, b]) {
    for (let i = 0; i < polygon.length; i++) {
      const from = polygon[i],
        to = polygon[(i + 1) % polygon.length];
      const nx = from[1] - to[1],
        ny = to[0] - from[0];
      const project = ([x, y]) => x * nx + y * ny;
      const left = a.map(project),
        right = b.map(project);
      if (Math.max(...left) <= Math.min(...right) || Math.max(...right) <= Math.min(...left)) return true;
    }
  }
  return false;
}

test('cars and buses clear one another on the bend and near the camera', () => {
  for (let minute = 0; minute < 1440; minute += 3) {
    const cars = traffic(weekday, minute).filter((c) => c.y >= 265 && c.y <= 565);
    const bodies = cars.map(footprint);
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length && cars[j].y - cars[i].y < 25; j++) {
        assert(separated(bodies[i], bodies[j]), 'vehicle bodies intersect at local minute ' + minute);
      }
    }
  }
});
