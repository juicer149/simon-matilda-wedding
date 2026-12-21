const duration = 840;

export function createBloom() {
  const flower = document.createElement('span');
  flower.className = 'sprig';
  flower.setAttribute('aria-hidden', 'true');
  flower.append(document.createElement('b'));
  for (let i = 0; i < 7; i++) {
    const petal = document.createElement('em');
    petal.style.setProperty('--turn', i * 360 / 7 + 'deg');
    flower.append(petal);
  }
  return flower;
}

// Sample the painted endpoints once. Scrubbing the same frames in both
// directions keeps the petal order intact even after a second click.
function bloomTracks(flower) {
  const parts = [...flower.children];
  function sample(open) {
    flower.classList.toggle('bloomed', open);
    return parts.map(part => {
      const { opacity, transform, filter } = getComputedStyle(part);
      return { opacity, transform, filter };
    });
  }
  const closed = sample(false);
  const opened = sample(true);
  return parts.map((part, i) => {
    const track = part.animate([closed[i], opened[i]], {
      delay: Math.max(0, i - 1) * 31,
      duration: 650,
      easing: 'cubic-bezier(.45,0,.2,1)',
      fill: 'both'
    });
    track.pause();
    return track;
  });
}

export function createDisclosureGroup({ paint } = {}) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const rows = [];
  let active;
  let frameId;

  function update(row, open) {
    row.button.setAttribute('aria-expanded', String(open));
    row.panel.inert = !open;
    row.panel.setAttribute('aria-hidden', String(!open));
    row.item.classList.toggle('open', open);
    row.flower?.classList.toggle('bloomed', open);
  }

  function toggle(next, entering = false) {
    cancelAnimationFrame(frameId);
    const previous = active;
    active = next === active ? null : next;
    if (previous) update(previous, false);
    if (active) update(active, true);

    const moving = rows.filter(row => row.progress !== Number(row === active) || row.animating);
    const start = performance.now();
    const steps = moving.map(row => {
      const from = row.progress;
      const to = Number(row === active);
      if (row.flower && !motion.matches && !row.tracks) {
        row.tracks = bloomTracks(row.flower);
        row.flower.classList.toggle('bloomed', Boolean(to));
      }
      return { row, from, to, height: row.content.getBoundingClientRect().height };
    });
    const length = duration * Math.max(0, ...steps.map(s => Math.abs(s.to - s.from)));

    function draw(now) {
      const t = motion.matches || !length ? 1 : Math.max(0, Math.min(1, (now - start) / length));
      let total = 0;
      for (const step of steps) {
        const p = t === 1 ? step.to : step.from + (step.to - step.from) * t;
        step.row.progress = p;
        step.space = p * p * (3 - 2 * p);
        total += step.space;
      }
      // Share the reserved space when several panels are still closing.
      for (const { row, height, space } of steps) {
        const p = row.progress;
        row.animating = t < 1;
        row.panel.style.height = t === 1 || entering ? '' : height * space / Math.max(1, total) + 'px';
        row.content.style.opacity = t === 1 ? '' : Math.max(0, Math.min(1, (p - .2) / .68));
        paint?.(row.content, p, t === 1);
        row.tracks?.forEach(track => { track.currentTime = p * duration; });
      }
      if (t < 1) frameId = requestAnimationFrame(draw);
    }
    draw(start);
  }

  return function register({ item, button, panel, content, flower, id, open = false }) {
    panel.id = id;
    panel.classList.add('disclosure-panel');
    button.type = 'button';
    button.setAttribute('aria-controls', id);
    const row = { item, button, panel, content, flower, progress: Number(open && !active) };
    rows.push(row);
    if (row.progress) active = row;
    update(row, active === row);
    button.addEventListener('click', () => toggle(row));
    // Reveal in place once the page is visible, without shifting later rows.
    return () => { if (!active) toggle(row, true); };
  };
}
