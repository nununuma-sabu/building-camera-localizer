const canvas = document.querySelector("#viewerCanvas");
const ctx = canvas.getContext("2d");

const fileInput = document.querySelector("#fileInput");
const projectionMode = document.querySelector("#projectionMode");
const zoomInput = document.querySelector("#zoomInput");
const yawInput = document.querySelector("#yawInput");
const pitchInput = document.querySelector("#pitchInput");
const resetView = document.querySelector("#resetView");
const emptyState = document.querySelector("#emptyState");
const imageCount = document.querySelector("#imageCount");
const pointCount = document.querySelector("#pointCount");
const boundsText = document.querySelector("#boundsText");

let model = { images: [], points3D: [] };
let bounds = null;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * scale));
  canvas.height = Math.max(1, Math.floor(rect.height * scale));
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  draw();
}

function radians(degrees) {
  return (degrees * Math.PI) / 180;
}

function rotatePoint([x, y, z]) {
  const mode = projectionMode.value;
  if (mode === "top") return [x, z, y];
  if (mode === "front") return [x, y, z];
  if (mode === "side") return [z, y, x];

  const yaw = radians(Number(yawInput.value));
  const pitch = radians(Number(pitchInput.value));
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;
  const y2 = y * cosP - z1 * sinP;
  const z2 = y * sinP + z1 * cosP;
  return [x1, y2, z2];
}

function collectPositions(payload) {
  const positions = [];
  for (const point of payload.points3D || []) positions.push(point.xyz);
  for (const image of payload.images || []) positions.push(image.camera_center);
  return positions;
}

function computeBounds(payload) {
  const positions = collectPositions(payload);
  if (positions.length === 0) return null;

  const min = [...positions[0]];
  const max = [...positions[0]];
  for (const position of positions) {
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], position[axis]);
      max[axis] = Math.max(max[axis], position[axis]);
    }
  }

  const center = min.map((value, axis) => (value + max[axis]) / 2);
  const size = Math.max(...max.map((value, axis) => value - min[axis]), 1);
  return { min, max, center, size };
}

function project(position) {
  const rect = canvas.getBoundingClientRect();
  const centered = position.map((value, axis) => value - bounds.center[axis]);
  const [x, y, depth] = rotatePoint(centered);
  const baseScale = (Math.min(rect.width, rect.height) * 0.72) / bounds.size;
  const zoom = Number(zoomInput.value);
  const perspective = projectionMode.value === "perspective" ? 1 / (1 + Math.max(-0.85, depth / (bounds.size * 3))) : 1;
  return {
    x: rect.width / 2 + x * baseScale * zoom * perspective,
    y: rect.height / 2 - y * baseScale * zoom * perspective,
    depth,
    scale: perspective,
  };
}

function drawGrid() {
  const rect = canvas.getBoundingClientRect();
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 1;
  const gap = 48;
  for (let x = 0; x < rect.width; x += gap) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, rect.height);
    ctx.stroke();
  }
  for (let y = 0; y < rect.height; y += gap) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(rect.width, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPoints() {
  const points = [...(model.points3D || [])]
    .map((point) => ({ point, screen: project(point.xyz) }))
    .sort((a, b) => b.screen.depth - a.screen.depth);

  for (const { point, screen } of points) {
    const [r, g, b] = point.rgb || [120, 170, 220];
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, Math.max(1.4, 2.3 * screen.scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCameraMarker(image) {
  const center = project(image.camera_center);
  const markerSize = Math.max(7, 12 * center.scale);

  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.fillStyle = "#ffcc66";
  ctx.strokeStyle = "#111214";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -markerSize);
  ctx.lineTo(markerSize * 0.82, markerSize * 0.7);
  ctx.lineTo(-markerSize * 0.82, markerSize * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCameras() {
  const images = [...(model.images || [])]
    .map((image) => ({ image, screen: project(image.camera_center) }))
    .sort((a, b) => b.screen.depth - a.screen.depth);

  for (const { image } of images) drawCameraMarker(image);
}

function draw() {
  const rect = canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, rect.width, rect.height);
  ctx.fillStyle = "#111214";
  ctx.fillRect(0, 0, rect.width, rect.height);
  drawGrid();

  if (!bounds) return;
  drawPoints();
  drawCameras();
}

function formatBounds(nextBounds) {
  if (!nextBounds) return "-";
  return nextBounds.size.toFixed(2);
}

function loadModel(payload) {
  model = {
    images: payload.images || [],
    points3D: payload.points3D || [],
  };
  bounds = computeBounds(model);
  imageCount.textContent = String(model.images.length);
  pointCount.textContent = String(model.points3D.length);
  boundsText.textContent = formatBounds(bounds);
  emptyState.classList.toggle("hidden", Boolean(bounds));
  draw();
}

fileInput.addEventListener("change", async (event) => {
  const [file] = event.target.files;
  if (!file) return;
  const text = await file.text();
  loadModel(JSON.parse(text));
});

for (const input of [projectionMode, zoomInput, yawInput, pitchInput]) {
  input.addEventListener("input", draw);
}

resetView.addEventListener("click", () => {
  projectionMode.value = "perspective";
  zoomInput.value = "1";
  yawInput.value = "35";
  pitchInput.value = "-18";
  draw();
});

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
