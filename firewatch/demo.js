"use strict";

const byId = (id) => document.getElementById(id);
const scene = byId("scene");
const view = scene.getContext("2d");
const radar = byId("radar").getContext("2d");
const zones = [
  { id: "A", name: "West wall", x: -4.6, z: 11, survey: 54, close: 62 },
  { id: "B", name: "Center floor", x: 0.6, z: 14.4, survey: 78, close: 91 },
  { id: "C", name: "East wall", x: 4.8, z: 9.6, survey: 63, close: 71 }
];
const home = { x: 0, z: 1.5, yaw: 0 };
const drone = { ...home };
const completed = new Set();
let selected = null;
let mission = null;
let width = 0;
let height = 0;
let focal = 0;
let lastFrame = null;
let drag = null;
let hand = null;

function zoneButton(zone, marker) {
  const button = document.createElement("button");
  button.textContent = marker ? zone.id : `Zone ${zone.id}`;
  button.setAttribute("aria-label", `Select zone ${zone.id}, ${zone.name}`);
  if (marker) button.className = "marker";
  button.addEventListener("click", () => selectZone(zone));
  byId(marker ? "markers" : "zones").append(button);
  return button;
}

for (const zone of zones) {
  zone.marker = zoneButton(zone, true);
  zone.button = zoneButton(zone, false);
}

function log(message) {
  byId("log").textContent = message;
}

function selectZone(zone) {
  if (!zone || mission) return;
  selected = zone;
  log(`Zone ${zone.id} selected. Confirm to start the simulated inspection.`);
  sync();
}

function range(zone) {
  return Math.hypot(zone.x - drone.x, zone.z - drone.z);
}

function sync() {
  const inspected = selected && completed.has(selected);
  byId("title").textContent = selected ? `Zone ${selected.id} · ${selected.name}` : "Choose a heat zone";
  byId("report").textContent = mission ? "Simulated flight to the observation point."
    : inspected ? "A simulated close reading is available."
    : selected ? "Sample heat indication. Ready for a closer reading."
    : "Click a marker or use your hand to select it.";
  byId("survey").textContent = selected ? `${selected.survey} °C` : "—";
  byId("reading").textContent = inspected ? `${selected.close} °C` : "—";
  byId("distance").textContent = selected ? `${range(selected).toFixed(1)} m` : "—";
  byId("dispatch").disabled = !selected || Boolean(mission);
  byId("flight").textContent = mission ? "INSPECTING" : "HOLDING";
  for (const zone of zones) {
    for (const button of [zone.button, zone.marker]) {
      button.disabled = Boolean(mission);
      button.setAttribute("aria-pressed", String(zone === selected));
    }
  }
}

byId("dispatch").addEventListener("click", () => {
  if (!selected || mission) return;
  const distance = range(selected);
  const yaw = Math.atan2(selected.x - drone.x, selected.z - drone.z);
  const travel = Math.max(0, distance - 2.4);
  mission = {
    zone: selected,
    start: { ...drone },
    end: { x: drone.x + travel * Math.sin(yaw), z: drone.z + travel * Math.cos(yaw) },
    turn: Math.atan2(Math.sin(yaw - drone.yaw), Math.cos(yaw - drone.yaw)),
    duration: Math.max(1.1, travel / 2.6),
    elapsed: 0
  };
  log(`Inspecting zone ${selected.id} in simulation…`);
  sync();
});

byId("reset").addEventListener("click", () => {
  Object.assign(drone, home);
  completed.clear();
  mission = null;
  selected = null;
  log("Simulation ready. Three sample heat zones are visible.");
  sync();
});

function advance(dt) {
  if (!mission) return;
  const flight = mission;
  flight.elapsed += dt;
  const progress = Math.min(flight.elapsed / flight.duration, 1);
  const turn = Math.min(flight.elapsed / 0.7, 1);
  drone.yaw = flight.start.yaw + flight.turn * turn;
  drone.x = flight.start.x + (flight.end.x - flight.start.x) * progress;
  drone.z = flight.start.z + (flight.end.z - flight.start.z) * progress;
  byId("distance").textContent = `${range(flight.zone).toFixed(1)} m`;
  if (progress === 1) {
    completed.add(flight.zone);
    mission = null;
    log(`Zone ${flight.zone.id} inspected. Simulated close reading: ${flight.zone.close} °C.`);
    sync();
  }
}

function aim(delta) {
  if (!mission) drone.yaw += delta;
}

byId("left").addEventListener("click", () => aim(-0.15));
byId("right").addEventListener("click", () => aim(0.15));
window.addEventListener("keydown", (event) => {
  if (!["ArrowLeft", "ArrowRight"].includes(event.key) || event.target instanceof HTMLSelectElement) return;
  event.preventDefault();
  aim(event.key === "ArrowLeft" ? -0.075 : 0.075);
});
scene.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  drag = event.clientX;
  scene.setPointerCapture(event.pointerId);
});
scene.addEventListener("pointermove", (event) => {
  if (drag === null) return;
  aim((drag - event.clientX) * 0.006);
  drag = event.clientX;
});
scene.addEventListener("lostpointercapture", () => { drag = null; });

function cameraPoint(x, y, z) {
  const dx = x - drone.x;
  const dz = z - drone.z;
  const sin = Math.sin(drone.yaw);
  const cos = Math.cos(drone.yaw);
  return [dx * cos - dz * sin, y - 1.85, dx * sin + dz * cos];
}

function project([x, y, z]) {
  return [width * 0.5 + x * focal / z, height * 0.43 - y * focal / z];
}

function drawPath(points, color, fill = false) {
  const near = 0.22;
  const local = points.map((point) => cameraPoint(...point));
  const clipped = [];
  for (let i = 0; i < local.length; i++) {
    const point = local[i];
    const next = local[(i + 1) % local.length];
    if (point[2] >= near) clipped.push(point);
    if (!fill && i === local.length - 1) break;
    if ((point[2] < near) !== (next[2] < near)) {
      const t = (near - point[2]) / (next[2] - point[2]);
      clipped.push([point[0] + t * (next[0] - point[0]), point[1] + t * (next[1] - point[1]), near]);
    }
  }
  if (clipped.length < 2) return;
  view.beginPath();
  for (let i = 0; i < clipped.length; i++) {
    const [x, y] = project(clipped[i]);
    if (i === 0) view.moveTo(x, y);
    else view.lineTo(x, y);
  }
  if (fill) {
    view.closePath();
    view.fillStyle = color;
    view.fill();
  } else {
    view.strokeStyle = color;
    view.stroke();
  }
}

function resize() {
  width = scene.clientWidth;
  height = scene.clientHeight;
  const scale = Math.min(devicePixelRatio || 1, 2);
  const pixelWidth = Math.round(width * scale);
  const pixelHeight = Math.round(height * scale);
  if (scene.width !== pixelWidth || scene.height !== pixelHeight) {
    scene.width = pixelWidth;
    scene.height = pixelHeight;
    view.setTransform(scale, 0, 0, scale, 0, 0);
  }
  focal = Math.min(width * 0.66, height * 1.12);
}

function drawRoom() {
  view.fillStyle = "#092044";
  view.fillRect(0, 0, width, height);
  const wall = (x, color) => drawPath([[x, 0, 0], [x, 0, 18], [x, 5, 18], [x, 5, 0]], color, true);
  wall(-7, "#122f62");
  wall(7, "#183568");
  drawPath([[-7, 0, 18], [7, 0, 18], [7, 5, 18], [-7, 5, 18]], "#1b3b70", true);
  drawPath([[-7, 0, 0], [7, 0, 0], [7, 5, 0], [-7, 5, 0]], "#122c58", true);
  drawPath([[-7, 5, 0], [7, 5, 0], [7, 5, 18], [-7, 5, 18]], "#0e2852", true);
  drawPath([[-7, 0, 0], [7, 0, 0], [7, 0, 18], [-7, 0, 18]], "#13315a", true);
  for (let x = -7; x <= 7; x++) {
    drawPath([[x, 0, 0], [x, 0, 18]], x % 2 === 0 ? "#326ba0" : "#204d79");
    drawPath([[x, 0, 18], [x, 5, 18]], "#2a5489");
  }
  for (let z = 0; z <= 18; z++) {
    drawPath([[-7, 0, z], [7, 0, z]], z % 2 === 0 ? "#326ba0" : "#204d79");
    if (z % 2 === 0) {
      for (const x of [-7, 7]) drawPath([[x, 0, z], [x, 5, z]], "#2d5486");
    }
  }
  for (const x of [-7, 7]) drawPath([[x, 5, 0], [x, 5, 18]], "#497fb4");
  drawPath([[-7, 5, 18], [7, 5, 18]], "#497fb4");
}

function drawZones(now) {
  for (const zone of zones) {
    const target = cameraPoint(zone.x, 0.94, zone.z);
    const visible = target[2] > 0.28;
    zone.screen = null;
    zone.marker.hidden = true;
    if (!visible) continue;
    const [x, y] = project(target);
    const [, floor] = project(cameraPoint(zone.x, 0, zone.z));
    if (x < 28 || x > width - 28 || y < 20 || y > height - 28) continue;
    zone.screen = { x, y };
    zone.marker.hidden = false;
    zone.marker.style.left = `${x}px`;
    zone.marker.style.top = `${y}px`;
    const pulse = 1 + 0.08 * Math.sin(now / 260 + zone.x);
    const radius = Math.min(140, 2.3 * focal / target[2]) * pulse;
    view.save();
    view.translate(x, floor);
    view.scale(1, 0.38);
    const glow = view.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, "#ffba5cdd");
    glow.addColorStop(0.23, "#ff7744aa");
    glow.addColorStop(1, "#ff481000");
    view.fillStyle = glow;
    view.fillRect(-radius, -radius, radius * 2, radius * 2);
    view.restore();
    view.beginPath();
    view.moveTo(x, y + 13);
    view.lineTo(x, floor);
    view.strokeStyle = "#ffb479";
    view.stroke();
  }
}

function drawRadar() {
  radar.clearRect(0, 0, 136, 104);
  radar.fillStyle = "#09172be8";
  radar.fillRect(0, 0, 136, 104);
  radar.strokeStyle = "#517398";
  radar.strokeRect(0.5, 0.5, 135, 103);
  radar.fillStyle = "#9abada";
  radar.font = "10px monospace";
  radar.fillText("ARENA MAP", 10, 15);
  radar.strokeRect(20.5, 23.5, 95, 72);
  const map = (x, z) => [68 + x * 6.75, 95 - z * 4];
  for (const zone of zones) {
    const [x, y] = map(zone.x, zone.z);
    radar.fillStyle = zone === selected ? "#fff1d8" : "#ff9865";
    radar.fillText(zone.id, x - 3, y + 3);
  }
  const [x, y] = map(drone.x, drone.z);
  radar.save();
  radar.translate(x, y);
  radar.rotate(drone.yaw);
  radar.beginPath();
  radar.moveTo(0, -7);
  radar.lineTo(5, 5);
  radar.lineTo(-5, 5);
  radar.closePath();
  radar.fillStyle = "#8fd4ff";
  radar.fill();
  radar.restore();
}

function targetAt(point) {
  return zones.find((zone) => zone.screen &&
    Math.abs(zone.screen.x - point.x) <= 23 && Math.abs(zone.screen.y - point.y) <= 21);
}

function drawCursor() {
  const cursor = byId("cursor");
  cursor.hidden = !hand;
  const aimed = hand && targetAt(hand);
  for (const zone of zones) zone.marker.toggleAttribute("data-aimed", zone === aimed);
  if (!hand) return;
  cursor.style.left = `${hand.x}px`;
  cursor.style.top = `${hand.y}px`;
  cursor.classList.toggle("fist", hand.fist);
}

function frame(now) {
  if (lastFrame !== null) advance(Math.min((now - lastFrame) / 1000, 0.1));
  lastFrame = now;
  resize();
  drawRoom();
  drawZones(now);
  drawRadar();
  drawCursor();
  requestAnimationFrame(frame);
}

sync();
requestAnimationFrame(frame);

const cameraButton = byId("camera");
const cameras = byId("camera-list");
const video = byId("video");
const cameraStatus = byId("camera-status");
const visionUrl = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21";
const modelUrl = "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";
let stream = null;
let recognizer = null;
let cameraFrame = null;
let cameraRun = 0;

function stopCamera(message = "Camera off") {
  cameraRun++;
  cancelAnimationFrame(cameraFrame);
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  video.srcObject = null;
  hand = null;
  byId("feed").hidden = true;
  cameraButton.textContent = "Enable camera";
  cameraButton.disabled = false;
  cameras.disabled = false;
  cameraStatus.textContent = message;
}

async function startCamera(deviceId) {
  stopCamera();
  const run = cameraRun;
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraStatus.textContent = "Open the demo on localhost to use a camera.";
    return;
  }

  cameraButton.disabled = true;
  cameras.disabled = true;
  cameraStatus.textContent = "Opening camera…";
  let stage = "camera";
  try {
    const requested = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        ...(deviceId ? { deviceId: { exact: deviceId } } : {})
      },
      audio: false
    });
    if (run !== cameraRun) {
      requested.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = requested;
    const [track] = stream.getVideoTracks();
    track.addEventListener("ended", () => {
      if (run === cameraRun) stopCamera("Camera disconnected. Mouse controls are available.");
    });
    video.srcObject = stream;
    await video.play();
    const devices = await navigator.mediaDevices.enumerateDevices();
    if (run !== cameraRun) return;
    cameras.replaceChildren(...devices.filter((device) => device.kind === "videoinput")
      .map((device, i) => new Option(device.label || `Camera ${i + 1}`, device.deviceId)));
    cameras.value = track.getSettings().deviceId || cameras.options[0]?.value || "";
    byId("feed").hidden = false;
    cameraButton.disabled = false;
    cameraButton.textContent = "Disable camera";

    stage = "model";
    cameraStatus.textContent = "Loading hand model…";
    if (!recognizer) {
      const { FilesetResolver, GestureRecognizer } = await import(`${visionUrl}/vision_bundle.mjs`);
      const files = await FilesetResolver.forVisionTasks(`${visionUrl}/wasm`);
      const model = await GestureRecognizer.createFromOptions(files, {
        baseOptions: { modelAssetPath: modelUrl, delegate: "CPU" },
        runningMode: "VIDEO",
        numHands: 1
      });
      if (run !== cameraRun) {
        model.close();
        return;
      }
      recognizer = model;
    }
    cameras.disabled = false;
    trackHands(run);
  } catch (error) {
    if (run !== cameraRun) return;
    const message = stage === "model" ? "Hand model unavailable. Check internet access and retry."
      : error.name === "NotAllowedError" ? "Camera permission was declined or blocked."
      : "Camera unavailable. Check that it is connected and available to your browser.";
    if (error.name === "NotFoundError" || error.name === "OverconstrainedError") cameras.value = "";
    stopCamera(message);
  }
}

function trackHands(run) {
  let frameTime = -1;
  let lastRecognition = -Infinity;
  let armed = false;
  let fistSince = null;
  let lockedTarget = null;
  let openPosition = null;

  function loop(now) {
    if (run !== cameraRun) return;
    if (video.readyState >= 2 && video.currentTime !== frameTime && now - lastRecognition >= 50) {
      frameTime = video.currentTime;
      lastRecognition = now;
      try {
        const result = recognizer.recognizeForVideo(video, now);
        const landmarks = result.landmarks[0];
        const gesture = result.gestures[0]?.[0];
        const fist = gesture?.categoryName === "Closed_Fist" && gesture.score >= 0.65;
        const palm = gesture?.categoryName === "Open_Palm" && gesture.score >= 0.60;
        if (landmarks) {
          const palmBase = landmarks[9];
          const clamp = (value) => Math.max(0, Math.min(1, value));
          const x = clamp((0.9 - palmBase.x) / 0.8) * width;
          const y = clamp((palmBase.y - 0.12) / 0.76) * height;
          hand = {
            x: hand ? hand.x * 0.55 + x * 0.45 : x,
            y: hand ? hand.y * 0.55 + y * 0.45 : y,
            fist
          };
          if (palm) {
            openPosition = { ...hand };
            armed = !mission;
          }
          if (fist && armed) {
            if (fistSince === null) {
              fistSince = now;
              lockedTarget = targetAt(openPosition);
            }
            if (now - fistSince >= 125) {
              selectZone(lockedTarget);
              armed = false;
            }
          }
          cameraStatus.textContent = fist ? "Closed fist" : palm ? "Open palm detected" : "Show an open palm";
        } else {
          hand = null;
          armed = false;
          cameraStatus.textContent = "Show an open palm";
        }
        if (!fist) {
          fistSince = null;
          lockedTarget = null;
        }
      } catch {
        stopCamera("Hand tracking failed. Enable the camera to retry.");
        return;
      }
    }
    cameraFrame = requestAnimationFrame(loop);
  }
  cameraFrame = requestAnimationFrame(loop);
}

cameraButton.addEventListener("click", () => {
  if (stream) stopCamera();
  else startCamera(cameras.value);
});
cameras.addEventListener("change", () => startCamera(cameras.value));
window.addEventListener("pagehide", () => stopCamera());
