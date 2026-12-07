import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/orbit.js';
import { createFuselageGeometry } from './airframe.js?v=rounded-frame';

export const ballRadius = .2;
export const maxSplayDegrees = 30;
const hingeHeight = -.04;
const tuckedReach = .035;
const extensionTravel = .29;
const wheelReach = (extension) => tuckedReach + extensionTravel * extension;
export const ballCenter = (extension, splay = 0) => hingeHeight - wheelReach(extension) * Math.cos(splay);

export function createStage(host, { background, position, target, distance, fov = 36 }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  scene.add(new THREE.HemisphereLight(0xd1eaff, 0x43516b, 2.25));
  for (const [color, intensity, coordinates] of [
    [0xf5fbff, 3.7, [2, 5, 4]],
    [0x63d8ff, 2.8, [-4, 3, -4]]
  ]) {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(...coordinates);
    scene.add(light);
  }

  const camera = new THREE.PerspectiveCamera(fov, 1, .05, 70);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.set(...target);
  const viewOffset = new THREE.Vector3(...position).sub(orbit.target);
  orbit.minDistance = distance[0];
  orbit.maxDistance = distance[1];
  orbit.maxPolarAngle = Math.PI * .51;
  orbit.enablePan = false;

  let entered = true;
  let lastAspect = 0;
  const render = () => {
    if (entered) renderer.render(scene, camera);
  };
  orbit.addEventListener('change', render);

  function resize() {
    if (!host.clientWidth || !host.clientHeight) return;
    camera.aspect = host.clientWidth / host.clientHeight;
    if (!lastAspect || (lastAspect < 1.25) !== (camera.aspect < 1.25)) {
      const factor = Math.max(1, 1.25 / camera.aspect);
      camera.position.copy(viewOffset).multiplyScalar(factor).add(orbit.target);
    }
    lastAspect = camera.aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    orbit.update();
    render();
  }

  resize();
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(([entry]) => {
    entered = entry.isIntersecting;
    render();
  }).observe(host);

  return {
    scene, render,
    trackX(x) {
      camera.position.x += x - orbit.target.x;
      orbit.target.x = x;
    }
  };
}

export function createDrone() {
  const root = new THREE.Group();
  const parts = Object.fromEntries(['chassis', 'modules', 'camera', 'rotors'].map((name) => [name, new THREE.Group()]));
  Object.values(parts).forEach((part) => root.add(part));

  const material = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const shell = material(0x7e9bb0, .44, .36);
  const fuselagePaint = material(0x637e90, .4, .38);
  const steel = material(0x7996a9, .57, .46);
  const black = material(0x202c39, .26, .67);
  const rubber = material(0x354653, .02, .95);
  const tread = material(0x121c27, .01, .91);
  const led = new THREE.MeshBasicMaterial({ color: 0x75dcfc });
  const lens = material(0x426c9d, .53, .23);

  function mesh(parent, geometry, original, x, y, z) {
    const object = new THREE.Mesh(geometry, original.clone());
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }
  function box(parent, w, h, d, mat, x, y, z) {
    return mesh(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  }
  function cylinder(parent, radius, height, mat, x, y, z) {
    return mesh(parent, new THREE.CylinderGeometry(radius, radius, height, 28), mat, x, y, z);
  }
  function hoop(parent, radius, thickness, mat, x, y, z) {
    const ring = mesh(parent, new THREE.TorusGeometry(radius, thickness, 8, 32), mat, x, y, z);
    ring.rotation.x = -Math.PI / 2;
    return ring;
  }

  const fuselage = createFuselageGeometry();
  mesh(parts.chassis, fuselage, fuselagePaint, 0, 0, 0);
  mesh(parts.chassis, fuselage, black, 0, -.05, -.035).scale.set(.88, .67, .85);
  box(parts.chassis, .145, .018, .02, led, 0, .06, .777);

  const joints = [[-.43, .32], [.43, .32], [0, -.36]];
  const forwardRoll = new THREE.Vector3(1, 0, 0);
  const down = new THREE.Vector3(0, -1, 0);
  const axle = new THREE.Vector3();
  const spreadRoll = new THREE.Quaternion();
  const wheelModules = joints.map(([x, z]) => {
    const radial = new THREE.Vector3(x, 0, z).normalize();
    const hingeAxis = new THREE.Vector3(radial.z, 0, -radial.x);
    box(parts.chassis, .19, .065, .16, black, x * .85, hingeHeight, z);
    hoop(parts.chassis, .19, .016, black, x, hingeHeight - .01, z);
    const pivot = new THREE.Group();
    pivot.position.set(x, hingeHeight, z);
    parts.modules.add(pivot);
    const hinge = cylinder(parts.modules, .072, .145, shell, x, hingeHeight, z);
    hinge.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), hingeAxis);
    cylinder(pivot, .059, .17, steel, 0, -.008, 0);
    const slide = cylinder(pivot, .035, .26, steel, 0, -.08, 0);
    const yoke = box(pivot, .235, .046, .12, shell, 0, 0, 0);
    const ball = new THREE.Group();
    ball.position.set(x, 0, z);
    parts.modules.add(ball);
    const outer = mesh(ball, new THREE.SphereGeometry(ballRadius, 30, 20), rubber, 0, 0, 0);
    const grooves = [-.118, -.057, 0, .057, .118].map((y) => {
      const radius = Math.sqrt(ballRadius ** 2 - y ** 2);
      const ring = hoop(ball, radius, .0065, tread, 0, y, 0);
      const axis = new THREE.Vector3(.93, .36, 0).normalize();
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
      ring.position.copy(axis).multiplyScalar(y);
      return ring;
    });
    return { pivot, radial, hingeAxis, slide, yoke, ball, outer, grooves };
  });

  const props = [];
  for (const x of [-.88, .88]) {
    for (const z of [-.61, .61]) {
      const shoulder = new THREE.Vector3(x * .26, .025, z * .4);
      const motor = new THREE.Vector3(x, .09, z);
      const direction = motor.clone().sub(shoulder);
      const middle = shoulder.clone().lerp(motor, .5);
      const arm = mesh(parts.rotors, new THREE.CylinderGeometry(.038, .062, direction.length(), 18), black, ...middle);
      arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      hoop(parts.rotors, .277, .017, shell, x, .122, z);
      cylinder(parts.rotors, .08, .062, black, x, .1, z);
      const rotor = new THREE.Group();
      rotor.position.set(x, .146, z);
      parts.rotors.add(rotor);
      for (const side of [-1, 1]) {
        const blade = box(rotor, .192, .014, .038, steel, side * .122, 0, 0);
        blade.rotation.y = .21;
      }
      props.push(rotor);
    }
  }

  cylinder(parts.camera, .17, .042, black, 0, .173, 0);
  const pan = new THREE.Group();
  pan.position.set(0, .198, 0);
  parts.camera.add(pan);
  box(pan, .37, .108, .227, black, 0, .054, 0);
  box(pan, .39, .037, .23, shell, 0, .12, 0);
  for (const x of [-.11, 0, .11]) {
    const optic = cylinder(pan, x === 0 ? .024 : .035, .027, lens, x, .062, .116);
    optic.rotation.x = Math.PI / 2;
  }
  box(pan, .054, .014, .009, led, 0, .103, .119);

  const ray = new THREE.Group();
  ray.position.set(0, .063, .13);
  const scanMaterial = new THREE.LineBasicMaterial({ color: 0x63d9fb, transparent: true, opacity: .75 });
  ray.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(.40, 0, 1.26),
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(-.40, 0, 1.26),
    new THREE.Vector3(-.40, 0, 1.26), new THREE.Vector3(.40, 0, 1.26)
  ]), scanMaterial));
  pan.add(ray);
  ray.visible = false;

  function setGeometry(extension, wheelAngle = 0, splay = 0) {
    const reach = wheelReach(extension);
    const outward = Math.sin(splay);
    const downward = -Math.cos(splay);
    for (const module of wheelModules) {
      axle.set(module.radial.x * outward, downward, module.radial.z * outward);
      module.pivot.quaternion.setFromUnitVectors(down, axle);
      module.ball.position.copy(module.pivot.position).addScaledVector(axle, reach);
      module.ball.quaternion.setFromAxisAngle(forwardRoll, wheelAngle);
      module.ball.quaternion.premultiply(spreadRoll.setFromAxisAngle(module.hingeAxis, reach * outward / ballRadius));
      module.yoke.position.y = .15 - reach;
      module.slide.position.y = (.145 - reach) / 2;
      module.slide.scale.y = .42 + extension * .72;
    }
  }

  function setTread(grippy) {
    for (const { grooves, outer } of wheelModules) {
      for (const groove of grooves) groove.visible = grippy;
      outer.material.roughness = grippy ? .95 : .28;
      outer.material.color.setHex(grippy ? 0x354653 : 0x647583);
    }
  }

  return {
    root,
    setGeometry,
    setTread,
    aim(angle, visible = false) {
      pan.rotation.y = angle;
      ray.visible = visible;
    },
    spin(angle) {
      props.forEach((rotor, index) => { rotor.rotation.y = (index % 2 === 0 ? 1 : -1) * angle; });
    },
    explode(amount) {
      parts.modules.position.y = -.43 * amount;
      parts.camera.position.y = .42 * amount;
      parts.rotors.position.y = .16 * amount;
      parts.rotors.scale.set(1 + .25 * amount, 1, 1 + .25 * amount);
    },
    highlight(selected) {
      for (const [name, group] of Object.entries(parts)) {
        group.traverse((object) => {
          if (!object.isMesh || !object.material.emissive) return;
          object.material.emissive.setHex(name === selected ? 0x2a9cc1 : 0x000000);
          object.material.emissiveIntensity = .3;
        });
      }
    }
  };
}

export function addTestField(scene) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(48, 48),
    new THREE.MeshBasicMaterial({ color: 0x0a0e14 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const grid = new THREE.GridHelper(24, 24, 0x33485c, 0x202b39);
  grid.position.y = .006;
  scene.add(grid);

  const gateColor = new THREE.MeshStandardMaterial({ color: 0x807057, roughness: .75 });
  const safety = new THREE.MeshBasicMaterial({ color: 0xffca76 });
  const gate = (x, y, z, w, h, d, material = gateColor) => {
    const shape = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    shape.position.set(x, y, z);
    scene.add(shape);
    return shape;
  };
  const width = .135;
  const edge = .72;
  const x = .42;
  for (const z of [-1.48, 1.48]) {
    gate(x, edge / 2, z, width, edge, width);
    gate(x, .03, z, .37, .06, .37);
  }
  gate(x, edge + .065, 0, .18, .13, 3.08);
  gate(x - .093, edge + .065, 0, .009, .035, 3.02, safety);

  const mark = new THREE.Mesh(
    new THREE.RingGeometry(.53, .555, 36),
    new THREE.MeshBasicMaterial({ color: 0x80cbe1, side: THREE.DoubleSide })
  );
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(-2.62, .012, 0);
  scene.add(mark);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(.69, 32),
    new THREE.MeshBasicMaterial({ color: 0x020407, transparent: true, opacity: .5, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.y = .67;
  scene.add(shadow);

  return (x, z, height) => {
    shadow.position.set(x, .015, z);
    shadow.material.opacity = Math.max(.12, .56 - height * .22);
  };
}
