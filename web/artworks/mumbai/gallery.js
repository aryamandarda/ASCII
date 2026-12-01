(() => {
  const el = (id) => document.getElementById(id);
  const art = el('art'),
    controls = el('time'),
    weather = el('weather');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const studies = {
    necklace: {
      minute: 1128,
      weather: 'clear',
      action: 'Ripple the bay',
      caption: 'The promenade lights trace the bay. Tap the water to disturb their reflections.',
    },
    monsoon: {
      minute: 920,
      weather: 'monsoon',
      action: 'Send a swell',
      caption: 'A southwest squall pushes white water against the tetrapods. Send a swell along the seawall.',
    },
    match: {
      minute: 1215,
      weather: 'clear',
      action: 'Bowl a ball',
      caption: 'Four floodlights pick out Wankhede behind the seafront apartments. Bowl a six-ball over.',
    },
  };
  const state = {
    study: 'necklace',
    minutes: 1128,
    seconds: 0,
    weather: 'clear',
    playing: !reduced.matches,
    match: false,
    surge: -1,
    delivery: -1,
  };
  const fmt = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const studyButtons = [...document.querySelectorAll('[data-study]')];
  const overs = [
    [1, 0, 4, 2, 0, 6],
    [0, 2, 1, 4, 1, 0],
    [4, 1, 0, 2, 6, 1],
  ];
  let over = 0;
  let balls = 0,
    runs = 0,
    scene,
    print,
    request = 0,
    last = 0,
    dirty = true,
    timeLabel = '';
  function speakScore() {
    el('delivery').hidden = !state.match;
    if (!state.match) return;
    const latest = overs[over][balls - 1];
    const call =
      balls === 0
        ? 'Ready for the first ball'
        : latest === 6
          ? 'Six!'
          : latest === 4
            ? 'Four!'
            : latest === 0
              ? 'Dot ball'
              : latest === 1
                ? 'One run'
                : 'Two runs';
    el('delivery').textContent =
      'Wankhede  ·  ' +
      (balls === 6 ? 'Over complete' : balls + ' / 6 balls') +
      '  ·  ' +
      runs +
      ' runs  ·  ' +
      call;
    const next = balls === 6 ? 'Start a new over' : 'Bowl a ball';
    el('action').firstChild.textContent = next + ' ';
    el('stadium-pin').setAttribute('aria-label', next + ' at Wankhede Stadium');
    el('stadium-pin').title = next + ' at Wankhede';
  }
  function updateUI() {
    const minutes = Math.floor(state.minutes) % 1440;
    const label = fmt(minutes);
    if (label !== timeLabel) {
      timeLabel = label;
      controls.value = minutes;
      el('clock').value = label;
      controls.setAttribute('aria-valuetext', label + ' Indian Standard Time');
      controls.style.setProperty('--progress', (minutes / 1439) * 100 + '%');
      const tide = BackBay.tideAt(state.minutes);
      el('tide').textContent = tide.rising ? 'Rising tide' : 'Falling tide';
    }
    const play = state.playing ? 'Pause' : 'Play';
    el('play-label').textContent = play;
    el('play-icon').textContent = state.playing ? 'Ⅱ' : '▶';
    el('play').setAttribute('aria-label', play + ' animation');
  }
  function paint() {
    if (!scene) return;
    print(scene.draw(state));
    updateUI();
    dirty = false;
  }
  function tick(timestamp) {
    request = 0;
    if (document.hidden || !scene) return;
    if (!last) last = timestamp;
    const dt = (timestamp - last) / 1000;
    if (dt >= 1 / 15 || dirty) {
      if (state.playing) {
        state.seconds += Math.min(dt, 0.25);
        state.minutes += Math.min(dt, 0.25) * 0.24;
      }
      last = timestamp;
      paint();
    }
    if (state.playing) request = requestAnimationFrame(tick);
  }
  function redraw() {
    dirty = true;
    if (!request && scene && !document.hidden) request = requestAnimationFrame(tick);
  }
  function togglePlay() {
    state.playing = !state.playing;
    last = 0;
    updateUI();
    redraw();
  }
  function choose(name) {
    const preset = studies[name];
    state.study = name;
    state.minutes = preset.minute;
    state.weather = preset.weather;
    state.match = name === 'match';
    state.seconds = 0;
    state.surge = -1;
    state.delivery = -1;
    over = 0;
    balls = 0;
    runs = 0;
    scene?.clearRipples();
    last = 0;
    weather.value = state.weather;
    for (const b of studyButtons) b.setAttribute('aria-pressed', String(b.dataset.study === name));
    el('caption').textContent = preset.caption;
    el('action').firstChild.textContent = preset.action + ' ';
    el('stadium-pin').hidden = !state.match;
    speakScore();
    updateUI();
    redraw();
  }
  function action() {
    if (!scene) return;
    // A paused study can be advanced one interaction at a time.
    if (state.study === 'match') {
      if (balls === 6) {
        over = (over + 1) % overs.length;
        balls = 0;
        runs = 0;
        state.delivery = -1;
      } else {
        const result = overs[over][balls++];
        runs += result;
        state.delivery = result >= 4 ? state.seconds : -1;
        if (!state.playing && result >= 4) state.seconds += 1.7;
      }
      speakScore();
    } else if (state.study === 'monsoon') {
      state.surge = state.seconds;
      if (!state.playing) state.seconds += 0.9;
    } else {
      scene.ripple(402, 382, state.seconds);
      if (!state.playing) state.seconds += 1.5;
    }
    redraw();
  }
  studyButtons.forEach((b) => b.addEventListener('click', () => choose(b.dataset.study)));
  el('action').addEventListener('click', action);
  el('stadium-pin').addEventListener('click', action);
  art.addEventListener('click', (event) => {
    if (!scene) return;
    const box = art.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * BackBay.width;
    const y = BackBay.top + ((event.clientY - box.top) / box.height) * BackBay.height;
    if (scene.ripple(x, y, state.seconds)) {
      if (!state.playing) state.seconds += 1.5;
      redraw();
    }
  });
  el('play').addEventListener('click', togglePlay);
  controls.addEventListener('input', () => {
    state.minutes = Math.floor(state.minutes / 1440) * 1440 + Number(controls.value);
    updateUI();
    redraw();
  });
  weather.addEventListener('change', () => {
    state.weather = weather.value;
    redraw();
  });
  function immerse(on) {
    document.body.classList.toggle('immersed', on);
    document.querySelectorAll('.mast,.title-row,.studies').forEach((node) => (node.inert = on));
    el('view-tools').hidden = !on;
    document.body.classList.remove('detail');
    el('detail').setAttribute('aria-pressed', 'false');
    el('detail').textContent = 'Inspect characters';
    el('mount').removeAttribute('tabindex');
    (on ? el('exit') : el('immerse')).focus();
  }
  el('detail').addEventListener('click', () => {
    const detail = document.body.classList.toggle('detail'),
      mount = el('mount');
    el('detail').setAttribute('aria-pressed', String(detail));
    el('detail').textContent = detail ? 'Fit whole print' : 'Inspect characters';
    if (detail) {
      mount.tabIndex = 0;
      mount.scrollTo(
        (mount.scrollWidth - mount.clientWidth) * 0.62,
        (mount.scrollHeight - mount.clientHeight) * 0.5,
      );
      mount.focus({ preventScroll: true });
    } else {
      mount.removeAttribute('tabindex');
      mount.scrollTo(0, 0);
    }
  });
  el('immerse').addEventListener('click', () => immerse(true));
  el('exit').addEventListener('click', () => immerse(false));
  const notes = el('field-notes');
  el('notes').addEventListener('click', () => notes.showModal());
  el('close').addEventListener('click', () => notes.close());
  document.addEventListener('keydown', (event) => {
    if (notes.open) return;
    if (event.key === 'Escape' && document.body.classList.contains('immersed')) immerse(false);
    if (event.code === 'Space' && !event.repeat && (event.target === document.body || event.target === art)) {
      event.preventDefault();
      togglePlay();
    }
  });
  reduced.addEventListener('change', (event) => {
    if (event.matches && state.playing) togglePlay();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(request);
      request = 0;
    } else {
      last = 0;
      redraw();
    }
  });
  choose('necklace');
  const photo = new Image();
  photo.onload = () => {
    const columns = window.innerWidth < 600 ? 320 : 480;
    const rows = Math.round(((columns * BackBay.height) / BackBay.width) * 0.6);
    scene = createMarineScene(photo, columns, rows);
    print = createMarinePrint(art, columns, rows);
    new ResizeObserver(redraw).observe(el('picture'));
    paint();
    el('loading').hidden = true;
    redraw();
  };
  photo.onerror = () => {
    el('loading').textContent = 'The waterfront image could not load. Reload to try again.';
  };
  photo.src = 'back-bay.webp';
})();
