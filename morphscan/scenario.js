// A small, authored benchmark. Coverage priors and power coefficients are illustrative.
export const dock = [-3.8, .38, 2.65];
export const personPoint = [-1.28, 1.77, -1.50];

export const targets = [
  {
    id: 'pipe', name: 'Pipe joint', point: [-2.65, 1.85, -2.55],
    copy: 'The first pass saw part of the joint. Capture a less obstructed view.',
    initial: 42,
    options: [
      { name: 'Roll and tilt left', mode: 'ground', adaptive: true, stance: 'tilt', via: [[-3.56,.38,.3]], end: [-3.46,.63,-1.26], eye: [-3.5,.87,-1.28], coverage: 93 },
      { name: 'Fly to a side view', mode: 'air', stance: 'flight', via: [[-3.8,1.7,2.65],[-4.1,1.7,.02]], end: [-4.05,1.75,-1.05], eye: [-4.05,1.84,-1.05], coverage: 95 },
      { name: 'Roll to a front view', mode: 'ground', stance: 'neutral', via: [[-2.02,.38,.8]], end: [-1.73,.38,-.89], eye: [-1.73,.58,-.89], coverage: 69 }
    ]
  },
  {
    id: 'duct', name: 'Overhead duct', point: [1.97, 2.94, -2.31],
    copy: 'The overhead seam needs a close-up from near its height.',
    initial: 31,
    options: [
      { name: 'Fly to an elevated view', mode: 'air', stance: 'flight', via: [[-3.8,2.1,2.65],[.76,2.2,1.59]], end: [1.45,2.46,-.78], eye: [1.45,2.55,-.78], coverage: 97 },
      { name: 'Roll beneath the duct', mode: 'ground', stance: 'neutral', via: [[.72,.38,2.5]], end: [1.35,.38,-.65], eye: [1.35,.57,-.65], coverage: 58 }
    ]
  },
  {
    id: 'valve', name: 'Low valve', point: [3.34, .74, .63],
    copy: 'A low camera angle is needed to see beneath the crossbar.',
    initial: 36,
    options: [
      { name: 'Roll and lower the body', mode: 'ground', adaptive: true, stance: 'low', via: [[.8,.38,2.6],[2.9,.38,2.32]], end: [3.12,.28,1.71], eye: [3.12,.42,1.71], coverage: 94 },
      { name: 'Roll to a standard view', mode: 'ground', stance: 'neutral', via: [[.8,.38,2.6],[2.9,.38,2.32]], end: [3.12,.38,1.71], eye: [3.12,.6,1.71], coverage: 72 },
      { name: 'Fly to an oblique view', mode: 'air', stance: 'flight', via: [[-3.8,1.65,2.65],[1.3,1.68,2.48]], end: [3.05,1.41,2.23], eye: [3.05,1.5,2.23], coverage: 66 }
    ]
  }
];

const distance = (a, b) => Math.hypot(...a.map((value, axis) => value - b[axis]));

export function planScan(target, geometry) {
  const options = target.options.filter((option) => geometry === 'adaptive' || !option.adaptive);
  const plans = options.map((option) => {
    const route = [dock, ...option.via, option.end];
    const flight = option.mode === 'air';
    const length = route.slice(1).reduce((sum, point, index) => sum + distance(point, route[index]), 0);
    const seconds = Math.round(length / (flight ? 1.2 : .75) + (flight ? 7 : 4) + (option.adaptive ? 1 : 0));
    const energy = (seconds * (flight ? 24 : 7) + (option.adaptive ? 9 : 0)) / 3600;
    const score = option.coverage - seconds * .45 - energy * 32;
    return { ...option, route, seconds, energy, score };
  });
  return plans.sort((first, second) => second.score - first.score)[0];
}
