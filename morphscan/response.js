const findings = [
  {
    key: 'obstacle', symbol: 'O', name: 'Obstacle near entry', x: 31, y: 66,
    copy: 'A blockage interrupts the direct route into the room. Its outline is approximate.',
    sensor: 'Simulated depth return · Route obstruction'
  },
  {
    key: 'person', symbol: 'P', name: 'Possible person by pipe rack', x: 42, y: 38,
    copy: 'A person-shaped return and a warm signature overlap. Treat this as a location to investigate and confirm.',
    sensor: 'Simulated RGB and thermal cue · Unconfirmed'
  },
  {
    key: 'heat', symbol: 'H', name: 'Heat source by valve bay', x: 79, y: 48,
    copy: 'A warm region and a smoke-like cue appear near the equipment bay. Review the image and thermal reading before treating it as a confirmed fire.',
    sensor: 'Simulated thermal reading · Heat anomaly'
  }
];

const get = (id) => document.getElementById(id);
const run = get('survey-run');
const status = get('survey-status');
const coverage = get('survey-coverage');
const drone = get('survey-drone');
const buttons = new Map();
let timers = [];

function select(finding) {
  for (const [key, entries] of buttons) {
    for (const button of entries) button.setAttribute('aria-pressed', String(key === finding.key));
  }
  get('finding-title').textContent = finding.name;
  get('finding-copy').textContent = finding.copy;
  get('finding-sensor').textContent = finding.sensor;
  get('finding-detail').hidden = false;
}

for (const finding of findings) {
  const marker = document.createElement('button');
  marker.type = 'button';
  marker.className = 'finding-marker ' + finding.key;
  marker.style.left = finding.x + '%';
  marker.style.top = finding.y + '%';
  marker.textContent = finding.symbol;
  marker.setAttribute('aria-label', finding.name + ' on the map');
  marker.addEventListener('click', () => select(finding));
  get('finding-markers').append(marker);

  const entry = document.createElement('button');
  entry.type = 'button';
  const dot = document.createElement('i');
  dot.className = 'finding-dot ' + finding.key;
  dot.setAttribute('aria-hidden', 'true');
  entry.append(dot, finding.name);
  entry.addEventListener('click', () => select(finding));
  get('findings').append(entry);
  buttons.set(finding.key, [marker, entry]);
}

function move(x, y, mapped) {
  drone.style.left = x + '%';
  drone.style.top = y + '%';
  coverage.style.width = mapped + '%';
}

function reset() {
  for (const timer of timers) clearTimeout(timer);
  timers = [];
  for (const entries of buttons.values()) {
    for (const button of entries) {
      button.hidden = true;
      button.setAttribute('aria-pressed', 'false');
    }
  }
  get('finding-detail').hidden = true;
  run.disabled = false;
  run.textContent = 'Run survey';
  status.textContent = 'Ready to survey. Unscanned areas are unknown.';
  move(15, 80, 0);
}

function show(finding, index) {
  for (const button of buttons.get(finding.key)) button.hidden = false;
  move(finding.x - 8, Math.min(80, finding.y + 12), [38, 58, 88][index]);
  if (index === 0) select(finding);
  if (index === findings.length - 1) {
    status.textContent = 'Survey complete. Three findings are ready for review.';
    run.textContent = 'Run again';
    run.disabled = false;
  } else {
    status.textContent = finding.name + ' added to the map.';
  }
}

run.addEventListener('click', () => {
  reset();
  run.disabled = true;
  status.textContent = 'Simulated survey in progress…';
  const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 75 : 670;
  findings.forEach((finding, index) => {
    timers.push(setTimeout(() => show(finding, index), delay * (index + 1)));
  });
});
get('survey-reset').addEventListener('click', reset);
reset();
