import { createRoom } from './scene.js?v=rounded-frame';
import { dock, personPoint } from './scenario.js?v=person-focus';

const findings = [
  {
    id: 'obstacle', color: 0xf5d887, symbol: 'O', name: 'Obstacle near entry',
    point: [-2.04, .62, 1.04], view: [-2.85, .38, 1.65], coverage: .37,
    copy: 'A blockage interrupts the direct route into the room. Its outline is approximate.',
    location: 'Entry aisle · Floor-level obstruction',
    sensor: 'Simulated depth return · Route obstruction'
  },
  {
    id: 'person', color: 0x86efbc, symbol: 'P', name: 'Possible person in open aisle',
    point: personPoint, view: [-1.78, .78, -.38], coverage: .58,
    copy: 'The survey acquired a clear view of a human-shaped figure. The map shows its estimated position as a possible person for the operator to confirm.',
    location: 'Open aisle near pipe rack · Estimated position',
    sensor: 'Simulated RGB and thermal cue · Unconfirmed'
  },
  {
    id: 'heat', color: 0xffad78, symbol: 'H', name: 'Heat source by valve bay',
    point: [3.34, 1.03, .63], view: [2.82, .52, 2.04], coverage: .88,
    copy: 'A warm region and a smoke-like cue appear near the equipment bay. An operator would review the imagery and thermal reading to confirm the source.',
    location: 'Valve bay · Just above the floor',
    sensor: 'Simulated thermal reading · Heat anomaly'
  }
];

const get = (id) => document.getElementById(id);
const run = get('survey-run');
const status = get('survey-status');
const top = get('survey-top-view');
const resetView = get('survey-reset-view');
const focusPerson = get('survey-focus-person');
const viewport = get('response-viewport');
const buttons = new Map();
const pins = [];
let room;
let timers = [];
let route = [];
let detectedCount = 0;

function select(finding) {
  for (const [key, entries] of buttons) {
    for (const button of entries) button.setAttribute('aria-pressed', String(key === finding.id));
  }
  get('finding-title').textContent = finding.name;
  get('finding-copy').textContent = finding.copy;
  get('finding-location').textContent = finding.location;
  get('finding-sensor').textContent = finding.sensor;
  get('finding-detail').hidden = false;
  if (finding.id === 'person' && room) {
    top.setAttribute('aria-pressed', 'false');
    room.focusPerson();
  }
}

for (const finding of findings) {
  const marker = document.createElement('button');
  marker.type = 'button';
  marker.className = 'pin finding-marker ' + finding.id;
  marker.textContent = finding.symbol;
  marker.hidden = true;
  marker.setAttribute('aria-label', finding.name + ' on the map');
  marker.addEventListener('click', () => select(finding));
  viewport.append(marker);
  pins.push({ target: finding, button: marker });

  const entry = document.createElement('button');
  entry.type = 'button';
  const dot = document.createElement('i');
  dot.className = 'finding-dot ' + finding.id;
  dot.setAttribute('aria-hidden', 'true');
  entry.append(dot, finding.name);
  entry.addEventListener('click', () => select(finding));
  get('findings').append(entry);
  buttons.set(finding.id, [marker, entry]);
}

try {
  room = createRoom(viewport, pins, { survey: true });
} catch (error) {
  console.warn('3D survey renderer unavailable:', error.message);
  viewport.querySelector('canvas')?.remove();
  get('response-fallback').hidden = false;
  top.disabled = true;
  resetView.disabled = true;
  focusPerson.disabled = true;
}

top.addEventListener('click', () => {
  const selected = top.getAttribute('aria-pressed') !== 'true';
  top.setAttribute('aria-pressed', String(selected));
  room?.setView(selected);
});

resetView.addEventListener('click', () => {
  top.setAttribute('aria-pressed', 'false');
  room?.setView();
});

focusPerson.addEventListener('click', () => {
  top.setAttribute('aria-pressed', 'false');
  room?.focusPerson();
});

room?.onOrbit(() => top.setAttribute('aria-pressed', 'false'));

function reset() {
  for (const timer of timers) clearTimeout(timer);
  timers = [];
  detectedCount = 0;
  for (const finding of findings) {
    room?.showFinding(finding, false);
    for (const button of buttons.get(finding.id)) {
      button.hidden = true;
      button.setAttribute('aria-pressed', 'false');
    }
  }
  route = [dock];
  room?.path(route);
  room?.pose();
  room?.setCoverage(0);
  get('finding-detail').hidden = true;
  run.disabled = false;
  run.textContent = 'Run survey';
  status.textContent = 'The training figure is in the open aisle. Run a survey to see if the drone detects it.';
}

function show(finding, index) {
  const prior = route.at(-1);
  const next = finding.view;
  if (finding.id === 'heat') route.push([.36,.46,1.88]);
  route.push(next);
  room?.path(route);
  room?.pose(next, next[1] > .6 ? 'flight' : 'neutral', 1, Math.atan2(prior[0] - next[0], prior[2] - next[2]));
  room?.setCoverage(finding.coverage);
  const detected = finding.id !== 'person' || !room || room.detectPerson(next);
  if (detected) {
    room?.showFinding(finding, true);
    const [, entry] = buttons.get(finding.id);
    entry.hidden = false;
    detectedCount++;
    if (index === 0) select(finding);
  }
  if (index === findings.length - 1) {
    status.textContent = 'Survey complete. ' + detectedCount + ' findings are ready for review.';
    run.textContent = 'Run again';
    run.disabled = false;
  } else {
    status.textContent = detected ? finding.name + ' added to the map.' : 'The drone had no clear view of the area.';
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
