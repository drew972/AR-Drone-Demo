import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/orbit.js';
import { dock, personPoint } from './scenario.js?v=person-focus';
import { createFuselageGeometry } from './airframe.js?v=rounded-frame';

const cyan = 0x70dfff;
const amber = 0xffcf77;
const green = 0x7df0bb;

export function createRoom(host, pins, { survey = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = survey ? 1.14 : 1.03;
  renderer.shadowMap.enabled = !survey;
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(survey ? 0x0a192c : 0x282d32);
  scene.add(new THREE.HemisphereLight(survey ? 0xb5dcff : 0xf5f3e9, survey ? 0x263658 : 0x655f54, survey ? 2.3 : 1.55));
  const light = new THREE.DirectionalLight(survey ? 0xc5eaff : 0xfff3df, survey ? 2.7 : 2.3);
  light.position.set(-1, 8, 6);
  if (!survey) {
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    Object.assign(light.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, far: 24 });
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.normalBias = .022;
    light.shadow.bias = -.0004;
  }
  scene.add(light);
  const fill = new THREE.DirectionalLight(survey ? 0x57b7ed : 0xcfdeec, survey ? 1.4 : 1.0);
  fill.position.set(6, 3, -5);
  scene.add(fill);

  const camera = new THREE.PerspectiveCamera(38, 1, .05, 100);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enableDamping = true;
  orbit.minDistance = 4.5;
  orbit.maxDistance = 35;
  orbit.maxPolarAngle = Math.PI * .49;
  orbit.enablePan = false;
  const center = new THREE.Vector3(0, .62, 0);
  const initialCamera = new THREE.Vector3(9.25, 8.7, 12.3);
  const viewSize = new THREE.Vector2();
  const projection = new THREE.Vector3();
  const markers = new Map();

  function setView(top = false) {
    orbit.target.copy(center);
    camera.position.copy(top ? new THREE.Vector3(0, 15.7, .0001) : initialCamera);
    camera.position.sub(center).multiplyScalar(Math.max(1, 1.19 / camera.aspect)).add(center);
    orbit.update();
  }

  function focusPerson() {
    orbit.target.set(personPoint[0], .99, personPoint[2]);
    const framing = Math.max(1, .8 / camera.aspect);
    camera.position.set(2.85, 1.11, 3.85).multiplyScalar(framing).add(orbit.target);
    orbit.update();
  }

  function resize() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    const wasPortrait = camera.aspect < 1.19;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (wasPortrait !== (camera.aspect < 1.19)) setView();
  }

  const mat = (color, metalness = .15, roughness = .75) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const floor = mat(survey ? 0x142a40 : 0x727673);
  const wall = mat(survey ? 0x1d3853 : 0xc1beb1);
  const trim = mat(survey ? 0x294a67 : 0x6d7475);
  const cabinet = mat(survey ? 0x345a77 : 0x637b6a);
  const steel = mat(survey ? 0x657f9a : 0xa0a7a5, .35);
  const pipe = mat(survey ? 0x51849e : 0x9a4435, .32);
  const branchPipe = survey ? pipe : mat(0x457586, .22);
  const dark = mat(survey ? 0x0e1b29 : 0x20262b);
  const accent = mat(0x2aa9d1, .45);
  const wheel = mat(0x111f2b, .1);
  const vent = mat(survey ? 0x445e79 : 0x8f999b, .55);
  const brass = mat(survey ? 0xba7a37 : 0xc18e40, .45);
  const robotPaint = mat(0x3f678a, .45, .34);

  function shape(geometry, material, x, y, z, parent = scene) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = !survey && material.isMeshStandardMaterial;
    mesh.receiveShadow = mesh.castShadow;
    parent.add(mesh);
    return mesh;
  }
  function box(x, y, z, w, h, d, material, parent) {
    return shape(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);
  }
  function tube(start, end, radius, material, parent) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const middle = a.clone().lerp(b, .5);
    const node = shape(new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 18), material, ...middle, parent);
    node.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return node;
  }

  box(0,-.16,0,10.3,.3,7.65, floor);
  const outer = new THREE.GridHelper(36, 36, survey ? 0x265272 : 0x42494f, survey ? 0x1b3955 : 0x373d43);
  outer.position.y = -.34;
  scene.add(outer);
  if (survey) {
    const grid = new THREE.GridHelper(10, 20, 0x315674, 0x26475e);
    grid.scale.z = .74;
    grid.position.y = .008;
    scene.add(grid);
  }

  box(0,1.47,-3.66,10.24,2.94,.14,wall);
  box(-5.06,1.47,-.24,.14,2.94,6.68,wall);
  for (let x = -4.8; x < 5; x += 1.22) box(x,1.46,-3.57,.035,2.91,.05,trim);
  for (let z = -3.2; z < 3.2; z += 1.2) box(-4.96,1.46,z,.05,2.91,.035,trim);
  box(0,.2,-3.51,10,.25,.14,trim);
  box(-4.93,.2,-.28,.14,.25,6.68,trim);
  box(0,2.97,-3.61,10.23,.09,.2,trim);
  box(-5.05,2.97,-.28,.2,.09,6.68,trim);

  // Pipe rack, panel banks, duct and a low valve behind a crossbar.
  for (const z of [-2.7,-1.65,-.65]) {
    box(-4.78,1.26,z,.2,2.08,.78,cabinet);
    box(-4.65,1.54,z,.09,.5,.61,trim);
    box(-4.58,1.28,z+.2,.045,.24,.027,steel);
  }
  for (const x of [-4.15,-2.64,-1.15]) {
    tube([x,.14,-2.9],[x,2.55,-2.9],.11,pipe);
    for (const y of [.45,1.85,2.42]) tube([x,y-.05,-2.9],[x,y+.05,-2.9],.146,steel);
  }
  for (const y of [1.85,2.45]) {
    tube([-4.15,y,-2.9],[-1.02,y,-2.9],.1,pipe);
    tube([-2.95,y,-2.9],[-2.41,y,-2.9],.14,steel);
  }
  tube([-1.87,.2,-2.45],[-1.87,2.21,-2.45],.14,trim);
  box(-2.7,.6,-2.29,1.62,1.2,.75,cabinet);
  box(-2.7,1.24,-2.29,1.72,.095,.78,steel);
  for (let offset = -6; offset <= 6; offset++) box(-2.7+offset*.105,.56,-1.9,.033,.54,.043,trim);

  box(1.67,2.92,-2.53,4.43,.46,.9,vent);
  box(3.74,2.92,-1.59,.51,.46,1.76,vent);
  for (const x of [-.41,.79,1.97,3.15]) box(x,2.92,-2.53,.075,.53,.99,steel);
  for (const x of [.35,3.35]) box(x,3.19,-2.54,.08,.24,.08,steel);

  for (const x of [2.65,4.05]) {
    box(x,.65,.62,.09,1.3,.8,trim);
    box(x,.07,.61,.3,.12,1.05,steel);
  }
  box(3.35,1.11,1.07,1.48,.15,.16,steel);
  tube([2.65,.66,.63],[4.05,.66,.63],.15,branchPipe);
  tube([3.34,.67,.63],[3.34,.89,.63],.13,brass);
  const handwheel = shape(new THREE.TorusGeometry(.23,.044,10,20), brass,3.34,.9,.63);
  handwheel.rotation.x = Math.PI / 2;
  tube([3.12,.9,.63],[3.56,.9,.63],.022,brass);

  for (const [x,z] of [[2.65,-1.83],[3.68,-1.81]]) {
    box(x,.55,z,.73,1.1,.95,cabinet);
    box(x,.83,z+.48,.52,.19,.036,dark);
    box(x+.135,.83,z+.51,.14,.035,.024,accent);
  }

  if (survey) {
    const cloud = [];
    for (const mesh of scene.children.filter((object) => object.isMesh)) {
      if (!(mesh.geometry instanceof THREE.BoxGeometry)) continue;
      const { width, height, depth } = mesh.geometry.parameters;
      if (Math.max(width, height, depth) < .65) continue;
      for (let i = 0; i < 40; i++) {
        const a = ((i * 37 % 41) / 40 - .5);
        const b = ((i * 23 % 43) / 42 - .5);
        cloud.push(mesh.position.x + a * width, mesh.position.y + b * height, mesh.position.z + depth / 2 + .012);
        cloud.push(mesh.position.x + a * width, mesh.position.y + height / 2 + .012, mesh.position.z + b * depth);
      }
    }
    const points = new THREE.BufferGeometry();
    points.setAttribute('position', new THREE.Float32BufferAttribute(cloud, 3));
    scene.add(new THREE.Points(points, new THREE.PointsMaterial({ color: 0x78b6d7, size: .027, transparent: true, opacity: .56 })));
  }

  const roomSurfaces = survey ? scene.children.filter((object) => object.isMesh) : [];
  const robot = new THREE.Group();
  const body = new THREE.Group();
  robot.add(body);
  scene.add(robot);
  const fuselage = shape(createFuselageGeometry(), robotPaint, 0, 0, 0, body);
  fuselage.scale.set(.66, .62, .41);
  fuselage.rotation.y = Math.PI;
  shape(new THREE.CylinderGeometry(.074,.074,.027,16),dark,0,.11,0,body);
  box(0,.144,-.008,.167,.052,.098,dark,body);
  for (const x of [-.05,.05]) shape(new THREE.SphereGeometry(.017,10,8),accent,x,.147,-.058,body);
  box(0,.033,-.319,.064,.01,.013,accent,body);
  for (const x of [-.33,.33]) {
    for (const z of [-.23,.23]) {
      tube([x*.26,.016,z*.38],[x,.063,z],.025,dark,body);
      const rotor = shape(new THREE.TorusGeometry(.105,.012,9,22),steel,x,.07,z,body);
      rotor.rotation.x = Math.PI / 2;
      box(x,.073,z,.17,.009,.018,steel,body).rotation.y = .25;
    }
  }
  const modules = [[-.20,-.145],[.20,-.145],[0,.17]].map(([x,z]) => {
    const link = box(x,-.15,z,.064,.18,.061,steel,robot);
    const ball = shape(new THREE.SphereGeometry(.088,16,12),wheel,x,-.28,z,robot);
    const ring = shape(new THREE.TorusGeometry(.087,.008,6,16),accent,x,-.28,z,robot);
    return { x, link, ball, ring };
  });

  const overlays = new THREE.Group();
  scene.add(overlays);
  for (const { target } of pins) {
    const marker = shape(new THREE.TorusGeometry(.22,.017,7,24),new THREE.MeshBasicMaterial({ color: target.color ?? amber, depthTest: false }),...target.point,overlays);
    marker.rotation.x = Math.PI / 2;
    marker.visible = !survey;
    markers.set(target.id, marker);
  }
  const personTarget = survey && pins.find(({ target }) => target.id === 'person')?.target;
  const person = new THREE.Group();
  const sensorRay = new THREE.Raycaster();
  const [personX, , personZ] = personPoint;
  person.position.set(personX, 0, personZ);
  person.rotation.y = .54;
  person.scale.set(1.11, 1.17, 1.10);
  (survey ? overlays : scene).add(person);

  const personColor = 0x91b3b6;
  const jacket = mat(survey ? personColor : 0xe08449, .08, .86);
  const limbs = mat(survey ? 0x5e94a1 : 0x4e5d70, .05, .86);
  const head = mat(survey ? 0xb6e0d4 : 0xb78e77, .02, .73);
  const torso = shape(new THREE.CapsuleGeometry(.14, .26, 6, 12), jacket, 0, 1.12, 0, person);
  torso.scale.set(1.26, 1, .77);
  shape(new THREE.SphereGeometry(.113, 16, 12), head, 0, 1.54, .016, person);
  tube([0, 1.35, 0], [0, 1.48, .01], .053, head, person);
  box(0, .88, 0, .26, .145, .18, limbs, person);
  for (const side of [-1, 1]) {
    tube([side*.16, 1.26, 0], [side*.245, 1.03, .035], .055, jacket, person);
    tube([side*.245, 1.03, .035], [side*.21, .82, .096], .043, limbs, person);
    shape(new THREE.SphereGeometry(.045, 12, 8), head, side*.21, .81, .096, person);
    tube([side*.09, .9, 0], [side*.125, .52, .052], .07, limbs, person);
    tube([side*.125, .52, .052], [side*.135, .125, -.01], .056, limbs, person);
    box(side*.135, .07, .04, .116, .11, .23, dark, person);
  }
  const footprint = personTarget
    ? shape(new THREE.RingGeometry(.32, .36, 32), new THREE.MeshBasicMaterial({
      color: personTarget.color, transparent: true, opacity: .72, side: THREE.DoubleSide
    }), 0, .023, 0, person)
    : null;
  if (footprint) {
    footprint.rotation.x = -Math.PI / 2;
    footprint.visible = false;
  }
  const coverage = survey ? shape(new THREE.PlaneGeometry(1, 7.4), new THREE.MeshBasicMaterial({
    color: 0x4ac1e4, transparent: true, opacity: .21, depthWrite: false
  }), -5, .018, 0, overlays) : null;
  if (coverage) {
    coverage.rotation.x = -Math.PI / 2;
    coverage.visible = false;
  }
  const routeLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: cyan, dashSize: .17, gapSize: .095, transparent: true, opacity: .88 }));
  overlays.add(routeLine);
  const dockMark = shape(new THREE.RingGeometry(.29,.322,36),new THREE.MeshBasicMaterial({color:cyan, side:THREE.DoubleSide}),dock[0],.019,dock[2],overlays);
  dockMark.rotation.x = -Math.PI/2;

  function pose(point = dock, stance = 'neutral', amount = 1, yaw = 0) {
    robot.position.set(...point);
    robot.rotation.y = yaw;
    body.rotation.z = stance === 'tilt' ? .22 * amount : 0;
    for (const { x, link, ball, ring } of modules) {
      const groundOffset = point[1] - dock[1];
      const wheelY = -.281 - (stance === 'flight' ? 0 : groundOffset);
      ball.position.y = wheelY;
      ring.position.y = wheelY;
      const attachment = body.rotation.z * x;
      link.position.y = (wheelY + attachment) / 2;
      link.scale.y = Math.abs(attachment - wheelY) / .18;
    }
  }

  function path(route) {
    routeLine.geometry.dispose();
    routeLine.geometry = new THREE.BufferGeometry().setFromPoints(route.map((point) => new THREE.Vector3(...point)));
    routeLine.computeLineDistances();
  }

  function capture(plan, target) {
    const camera = new THREE.PerspectiveCamera(41, 1.6, .06, 25);
    camera.position.set(...plan.eye);
    camera.lookAt(...target.point);
    const oldSize = renderer.getSize(new THREE.Vector2());
    const oldRatio = renderer.getPixelRatio();
    const oldOverlays = overlays.visible;
    robot.visible = false;
    overlays.visible = false;
    renderer.setPixelRatio(1);
    renderer.setSize(480, 300, false);
    try {
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/webp', .82);
    } finally {
      renderer.setPixelRatio(oldRatio);
      renderer.setSize(oldSize.x, oldSize.y, false);
      overlays.visible = oldOverlays;
      robot.visible = true;
    }
  }

  pose();
  resize();
  setView();
  let inView = true;
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }).observe(host);
  new ResizeObserver(resize).observe(host);
  renderer.setAnimationLoop(() => {
    if (!inView) return;
    orbit.update();
    renderer.render(scene, camera);
    renderer.getSize(viewSize);
    for (const { button, target } of pins) {
      projection.set(...target.point).project(camera);
      const x = (projection.x + 1) * .5 * viewSize.x;
      const y = (1 - projection.y) * .5 * viewSize.y;
      button.style.left = x + 'px';
      button.style.top = (y - 14) + 'px';
      button.hidden = !markers.get(target.id).visible || projection.z > 1 || x < 12 || x > viewSize.x - 12 || y < 24 || y > viewSize.y;
    }
  });

  return {
    setView, focusPerson, pose, path, capture,
    mark(target, complete) { markers.get(target.id).material.color.setHex(complete ? green : amber); },
    showFinding(target, visible) {
      markers.get(target.id).visible = visible;
      if (target === personTarget) {
        jacket.color.setHex(visible ? target.color : personColor);
        jacket.emissive.setHex(visible ? 0x154832 : 0x000000);
        footprint.visible = visible;
      }
    },
    detectPerson(from) {
      if (!personTarget) return false;
      const eye = new THREE.Vector3(from[0], from[1] + .15, from[2]);
      const line = person.position.clone().setY(1.17).sub(eye);
      const distance = line.length();
      if (distance > 2.5 || distance < .05) return false;
      scene.updateMatrixWorld(true);
      sensorRay.set(eye, line.normalize());
      sensorRay.far = distance - .05;
      return sensorRay.intersectObjects(roomSurfaces, false).length === 0;
    },
    setCoverage(fraction) {
      if (!coverage) return;
      const width = 10 * fraction;
      coverage.visible = width > 0;
      coverage.scale.x = width;
      coverage.position.x = -5 + width / 2;
    },
    onOrbit(callback) { orbit.addEventListener('start', callback); }
  };
}
