(() => {
  const el = (id) => document.getElementById(id),
    art = el('art'),
    ambient = el('ambient').getContext('2d');
  const B = BackBay,
    minuteMs = 60000,
    dayMs = 86400000,
    ist = 330 * minuteMs;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dateAt = (epoch) => new Date(epoch + ist).toISOString().slice(0, 10);
  const midnight = (date) => Date.parse(date + 'T00:00:00+05:30');
  const minutesAt = (epoch) => ((((epoch + ist) % dayMs) + dayMs) % dayMs) / minuteMs;
  const dateFormat = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timeFormat = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
  });
  let solarDate = '',
    sun;
  function events(date) {
    if (date !== solarDate) {
      const e = SunCalc.getTimes(new Date(midnight(date) + 720 * minuteMs), 18.932, 72.823);
      solarDate = date;
      sun = { rise: minutesAt(+e.sunrise), set: minutesAt(+e.sunset) };
    }
    return sun;
  }
  const today = dateAt(Date.now());
  // Open at the first lights on today's promenade; the date and transport work in IST.
  let epoch = midnight(today) + (events(today).set + 10) * minuteMs;
  let speed = 1,
    direction = 1,
    playing = !reduced.matches,
    immersed = false,
    hiddenControls = false;
  let weatherMode = 'natural',
    sky = 'coral',
    overrideMatch = null,
    surge = null,
    delivery = null,
    balls = 0,
    boundary = false;
  let last = null,
    shownMinute = null,
    raf = 0,
    frame = 0,
    lastAmbient = 0;
  const columns = innerWidth < 600 ? 450 : 720,
    rows = Math.round(((columns * B.height) / B.width) * 0.6);
  const city = createMarineScene(columns, rows),
    print = createMarinePrint(art, columns, rows);
  const palette = {
    gold: [255, 198, 108],
    coral: [252, 142, 110],
    rose: [246, 165, 191],
    violet: [193, 147, 214],
  };
  function conditions() {
    const date = dateAt(epoch),
      m = minutesAt(epoch),
      { rise, set } = events(date),
      d = new Date(epoch + ist),
      month = d.getUTCMonth() + 1;
    const localDay = Math.floor((epoch + ist) / dayMs),
      wetSeason = month >= 6 && month <= 9;
    const weatherRoll = B.noise(localDay * 0.72, m / 490);
    const weather =
      weatherMode === 'natural'
        ? wetSeason && weatherRoll > 0.47
          ? 'monsoon'
          : weatherRoll > 0.77
            ? 'overcast'
            : weatherRoll > 0.55
              ? 'passing'
              : 'clear'
        : weatherMode;
    const cloud = { clear: 0.18, passing: 0.48, overcast: 0.85, rain: 0.91, monsoon: 0.98 }[weather];
    // Remap the artistic palette knots onto this date's actual sunrise and sunset.
    const knots = [
      [0, 0],
      [rise, 380],
      [(rise + set) / 2, 760],
      [set, 1114],
      [1440, 1440],
    ];
    const i = knots.findIndex((v, i) => i && m <= v[0]);
    const a = knots[i - 1],
      b = knots[i],
      solarMinute = B.mix(a[1], b[1], (m - a[0]) / (b[0] - a[0]));
    const L = B.lightAt(solarMinute, weather === 'rain' ? 'monsoon' : weather);
    L.warm = Math.max(0, 1 - Math.min(Math.abs(m - set), Math.abs(m - rise)) / 77) * (1 - 0.68 * cloud);
    L.dark = B.clamp(Math.max((rise - m) / 70, (m - set) / 75));
    L.colors[1] = B.blend(L.colors[1], palette[sky], L.warm * (sky === 'coral' ? 0.16 : 0.73));
    if (weather === 'overcast' || weather === 'passing')
      L.colors = L.colors.map((v, j) =>
        B.blend(
          v,
          [112, 133, 145].map((n) => n * (1 - 0.7 * L.dark)),
          cloud * (j < 2 ? 0.51 : 0.21),
        ),
      );
    const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6;
    const matchEvening = weekend || (month >= 3 && month <= 5 && localDay % 3 === 0);
    const match = (overrideMatch === date || matchEvening) && m >= set - 7 && m < 23 * 60;
    return {
      localDay,
      minutes: m,
      totalMinutes: epoch / minuteMs,
      seconds: epoch / minuteMs,
      weather,
      sky,
      light: L,
      cloud,
      seaWind: weather === 'monsoon' ? 2.15 : weather === 'rain' ? 1.55 : 1,
      weekend,
      match,
      surge,
      delivery,
      boundary,
    };
  }
  function updateTime() {
    const stamp = Math.floor(epoch / minuteMs);
    if (stamp === shownMinute) return;
    shownMinute = stamp;
    const m = minutesAt(epoch);
    el('dateValue').textContent = dateFormat.format(epoch);
    el('date').value = dateAt(epoch);
    el('timeValue').textContent = timeFormat.format(epoch);
    el('time').value = Math.floor(m);
    el('time').setAttribute('aria-valuetext', timeFormat.format(epoch) + ' IST');
    el('time').style.setProperty('--progress', (m / 1440) * 100 + '%');
  }
  function draw() {
    const state = conditions(),
      result = city.draw(state);
    print(result.scene);
    if (!lastAmbient || performance.now() - lastAmbient > 220 || !playing) {
      ambient.drawImage(art, 0, 0, 120, 80);
      lastAmbient = performance.now();
    }
    Object.assign(art.dataset, {
      frame: ++frame,
      vehicles: result.vehicles,
      match: state.match,
      weather: state.weather,
      date: dateAt(epoch),
      hour: (state.minutes / 60).toFixed(2),
      epoch: Math.round(epoch),
      speed,
      direction,
      skyPalette: sky,
    });
    updateTime();
    el('loading').hidden = true;
    el('immerse').disabled = false;
  }
  function invalidate() {
    draw();
  }
  function tick(now) {
    raf = 0;
    if (document.hidden || !playing) return;
    if (last === null) last = now;
    const delta = (now - last) / 1000;
    if (delta >= 1 / 24) {
      epoch += Math.min(delta, 1) * minuteMs * speed * direction;
      last = now;
      draw();
    }
    raf = requestAnimationFrame(tick);
  }
  function wake() {
    last = null;
    if (playing && !document.hidden && !raf) raf = requestAnimationFrame(tick);
  }
  function togglePlay() {
    playing = !playing;
    transport();
    draw();
    if (playing) wake();
    else {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }
  function transport() {
    const label = playing ? 'Pause animation' : 'Play animation';
    el('play').setAttribute('aria-label', label);
    el('play').title = label;
    el('pauseIcon').hidden = !playing;
    el('playIcon').hidden = playing;
    el('reverse').setAttribute('aria-pressed', String(direction < 0));
    document
      .querySelectorAll('[data-speed]')
      .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.speed === speed)));
  }
  function popover(id, on) {
    el(id + 'Options').hidden = !on;
    el(id).setAttribute('aria-expanded', String(on));
  }
  function showControls(show) {
    hiddenControls = !show;
    el('controls').hidden = !show;
    el('leave').hidden = !immersed;
    const t = el('controlsToggle');
    t.setAttribute('aria-expanded', String(show));
    t.textContent = show ? 'Hide controls' : 'Show controls';
    t.setAttribute('aria-label', t.textContent);
    t.title = t.textContent + ' (H)';
    if (!show) {
      popover('weather', false);
      popover('sky', false);
      t.focus({ preventScroll: true });
    }
  }
  function enter() {
    immersed = true;
    el('controlsToggle').hidden = false;
    showControls(true);
    el('immerse').setAttribute('tabindex', '-1');
    el('immerse').setAttribute('aria-hidden', 'true');
    document.body.classList.add('immersed');
    el('leave').focus({ preventScroll: true });
    SceneView.enter(invalidate, showControls);
  }
  function leave() {
    immersed = false;
    SceneView.leave();
    el('controlsToggle').hidden = true;
    document.body.classList.remove('immersed');
    el('controls').hidden = true;
    el('leave').hidden = true;
    el('immerse').removeAttribute('tabindex');
    el('immerse').removeAttribute('aria-hidden');
    el('immerse').focus({ preventScroll: true });
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(document)).catch(() => {});
    }
  }
  el('immerse').onclick = enter;
  el('leave').onclick = leave;
  el('controlsToggle').onclick = () => showControls(hiddenControls);
  el('play').onclick = togglePlay;
  el('reverse').onclick = () => {
    direction *= -1;
    transport();
    draw();
  };
  document.querySelectorAll('[data-speed]').forEach(
    (b) =>
      (b.onclick = () => {
        speed = +b.dataset.speed;
        transport();
        draw();
      }),
  );
  el('time').oninput = () => {
    epoch = midnight(dateAt(epoch)) + +el('time').value * minuteMs;
    last = null;
    draw();
  };
  el('date').onchange = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(el('date').value)) return;
    epoch = midnight(el('date').value) + minutesAt(epoch) * minuteMs;
    last = null;
    draw();
  };
  for (const id of ['sky', 'weather']) {
    const other = id === 'sky' ? 'weather' : 'sky';
    el(id).onclick = () => {
      const open = el(id + 'Options').hidden;
      popover(other, false);
      popover(id, open);
    };
    document.querySelectorAll('[data-' + id + ']').forEach(
      (b) =>
        (b.onclick = () => {
          if (id === 'weather') {
            weatherMode = b.dataset.weather;
            el(id).title = 'Weather: ' + b.textContent;
          } else {
            sky = b.dataset.sky;
            try {
              localStorage.setItem('marine-drive-sky', sky);
            } catch {}
          }
          document
            .querySelectorAll('[data-' + id + ']')
            .forEach((v) => v.setAttribute('aria-pressed', String(v === b)));
          popover(id, false);
          el(id).focus({ preventScroll: true });
          draw();
        }),
    );
  }
  try {
    const saved = localStorage.getItem('marine-drive-sky');
    if (Object.hasOwn(palette, saved)) {
      sky = saved;
      document
        .querySelectorAll('[data-sky]')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sky === sky)));
    }
  } catch {}
  function interact(kind, x, y) {
    if (kind === 'match') {
      const date = dateAt(epoch),
        { set } = events(date);
      if (minutesAt(epoch) < set || minutesAt(epoch) >= 23 * 60)
        epoch = midnight(date) + (set + 70) * minuteMs;
      overrideMatch = date;
      balls = (balls % 6) + 1;
      delivery = epoch / minuteMs;
      boundary = balls === 3 || balls === 6;
      el('matchResult').textContent =
        'Wankhede. Ball ' +
        balls +
        ' of six. ' +
        ['Single.', 'Dot ball.', 'Four!', 'Two runs.', 'Dot ball.', 'Six!'][balls - 1];
    } else if (kind === 'swell') {
      surge = epoch / minuteMs;
    } else if (!city.ripple(x, y, epoch / minuteMs)) return;
    if (!playing) epoch += minuteMs * 1.1;
    last = null;
    draw();
  }
  let down = null;
  el('surface').addEventListener('pointerdown', (e) => {
    down = [e.clientX, e.clientY];
  });
  el('surface').addEventListener('pointerup', (e) => {
    if (!immersed || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) {
      down = null;
      return;
    }
    down = null;
    const box = art.getBoundingClientRect(),
      layout = SceneView.layout(box.width, box.height, SceneView.mode() === 'cover', B.width, B.height);
    const pos = (art.style.objectPosition || '50% 50%').split(' ').map(parseFloat);
    const x = ((e.clientX - box.left - ((box.width - layout.width) * pos[0]) / 100) * 1000) / layout.width;
    const y =
      B.top +
      ((e.clientY - box.top - ((box.height - layout.height) * pos[1]) / 100) * B.height) / layout.height;
    if (x < 0 || x > 1000 || y < B.top || y > B.top + B.height) return;
    if (Math.abs(x - 767) < 58 && Math.abs(y - 240) < 14) interact('match');
    else if (y > 259 && Math.abs(B.interpolate(B.coast, y, 1) - x) < 20 * MarineCity.scaleAt(y) + 3)
      interact('swell');
    else if (B.isWater(x, y)) interact('ripple', x, y);
  });
  document.addEventListener('keydown', (e) => {
    if (!immersed) return;
    if (e.key === 'Escape') {
      leave();
      return;
    }
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    const key = e.key.toLowerCase();
    if (key === 'h') {
      e.preventDefault();
      showControls(hiddenControls);
    } else if (e.code === 'Space' && document.activeElement.tagName !== 'BUTTON') {
      e.preventDefault();
      togglePlay();
    } else if (key === 'm') interact('match');
    else if (key === 's') interact('swell');
    else if (key === 'r') interact('ripple', 350, 381);
  });
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (!document.hidden) {
      draw();
      wake();
    }
  });
  reduced.addEventListener('change', (e) => {
    if (e.matches && playing) togglePlay();
  });
  new ResizeObserver(() => {
    lastAmbient = 0;
    draw();
  }).observe(el('surface'));
  transport();
  draw();
  wake();
})();
