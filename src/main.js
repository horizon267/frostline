import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import './style.css';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Renderer / scene ----------
const canvas = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const SKY_LIGHT = new THREE.Color('#dbe9f2');
const SKY_DEEP = new THREE.Color('#050a14');
const SKY_END = new THREE.Color('#0d2236');
scene.background = SKY_LIGHT.clone();
scene.fog = new THREE.FogExp2(SKY_LIGHT.clone(), 0.032);

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 200);

const hemi = new THREE.HemisphereLight('#ffffff', '#6f8aa0', 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 1.6);
sun.position.set(6, 10, 4);
scene.add(sun);

// ---------- Noise (small value-noise fbm) ----------
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) {
  let t = 0, amp = 0.5, f = 1;
  for (let i = 0; i < 5; i++) { t += amp * noise(x * f, y * f); f *= 2; amp *= 0.5; }
  return t;
}

// ---------- Crystal ----------
const crystal = new THREE.Group();
crystal.position.set(0, 1.9, 0);
scene.add(crystal);

let shellGeo = mergeVertices(new THREE.IcosahedronGeometry(1.5, 1));
{
  const p = shellGeo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(0.85 + hash(i, 7) * 0.3);
    v.y *= 1.35;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  shellGeo = shellGeo.toNonIndexed();
  shellGeo.computeVertexNormals();
}
const shell = new THREE.Mesh(shellGeo, new THREE.MeshPhysicalMaterial({
  color: '#cfeaf8', transmission: 1, thickness: 1.4, roughness: 0.06, ior: 1.31,
  attenuationColor: new THREE.Color('#9fd2ec'), attenuationDistance: 3,
  iridescence: 0.5, iridescenceIOR: 1.3, envMapIntensity: 1.6, flatShading: true,
}));
crystal.add(shell);
const edges = new THREE.LineSegments(
  new THREE.EdgesGeometry(shellGeo, 1),
  new THREE.LineBasicMaterial({ color: '#4d7690', transparent: true, opacity: 0.6 })
);
crystal.add(edges);

const EDGE_LIGHT = new THREE.Color('#4d7690'), EDGE_DEEP = new THREE.Color('#ffffff');
const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fd4ff') });
const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 4), coreMat);
crystal.add(core);
const coreLight = new THREE.PointLight('#7fd4ff', 4, 12, 1.6);
crystal.add(coreLight);

// ---------- Shards ----------
const SHARDS = 90;
const shardMesh = new THREE.InstancedMesh(
  new THREE.OctahedronGeometry(1, 0),
  new THREE.MeshPhysicalMaterial({
    color: '#d6ecf7', transmission: 0.85, thickness: 0.6, roughness: 0.12, ior: 1.31,
    envMapIntensity: 1.4, flatShading: true,
  }),
  SHARDS
);
scene.add(shardMesh);
const shards = [];
for (let i = 0; i < SHARDS; i++) {
  const a = hash(i, 1) * Math.PI * 2, r = i % 3 ? 3 + hash(i, 2) * 4.5 : 16 + hash(i, 2) * 14;
  const s = 0.12 + hash(i, 3) * 0.55;
  shards.push({
    pos: new THREE.Vector3(Math.cos(a) * r, 0.2 + hash(i, 4) * 5.5, Math.sin(a) * r),
    scale: new THREE.Vector3(s * 0.6, s * (1.6 + hash(i, 5) * 2), s * 0.6),
    rot: new THREE.Euler(hash(i, 6) * 3, hash(i, 8) * 3, hash(i, 9) * 3),
    spin: (hash(i, 10) - 0.5) * 0.6,
    bob: hash(i, 11) * Math.PI * 2,
  });
}
const tmp = new THREE.Object3D();
function updateShards(t) {
  shards.forEach((s, i) => {
    tmp.position.copy(s.pos);
    tmp.position.y += Math.sin(t * 0.6 + s.bob) * 0.15;
    tmp.rotation.set(s.rot.x + t * s.spin, s.rot.y + t * s.spin * 0.7, s.rot.z);
    tmp.scale.copy(s.scale);
    tmp.updateMatrix();
    shardMesh.setMatrixAt(i, tmp.matrix);
  });
  shardMesh.instanceMatrix.needsUpdate = true;
}

// ---------- Terrain ----------
const terrainGeo = new THREE.PlaneGeometry(140, 140, 180, 180);
terrainGeo.rotateX(-Math.PI / 2);
{
  const p = terrainGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const d = Math.hypot(x, z);
    const basin = THREE.MathUtils.smoothstep(d, 4, 30);
    const h = fbm(x * 0.06 + 10, z * 0.06 + 10) * 9 * basin + fbm(x * 0.4, z * 0.4) * 0.35 - 0.4;
    p.setY(i, h);
  }
  terrainGeo.computeVertexNormals();
}
const TERRAIN_LIGHT = new THREE.Color('#c9d9e4'), TERRAIN_DEEP = new THREE.Color('#1a2a3a');
const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({
  color: '#c9d9e4', roughness: 0.95, metalness: 0, flatShading: true,
}));
scene.add(terrain);

// ---------- Snow ----------
const SNOW = reduceMotion ? 800 : 3500;
const snowPos = new Float32Array(SNOW * 3);
for (let i = 0; i < SNOW; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 50;
  snowPos[i * 3 + 1] = Math.random() * 22;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 50;
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const dot = document.createElement('canvas');
dot.width = dot.height = 32;
{
  const g = dot.getContext('2d'), grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
}
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({
  size: 0.06, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, opacity: 0.9,
}));
scene.add(snow);

// ---------- Post-processing ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.45, 0.97);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- Camera path (scroll-driven) ----------
const camPath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 2.4, 11),
  new THREE.Vector3(9, 3.8, 6),
  new THREE.Vector3(-6, 1.0, 3.5),
  new THREE.Vector3(1.6, 2.4, 4.0),
  new THREE.Vector3(0, 18, 0.5),
]);
const lookPath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-2.6, 2.4, 0),
  new THREE.Vector3(0, 1.9, 0),
  new THREE.Vector3(0, 2.4, 0),
  new THREE.Vector3(0, 1.9, 0),
  new THREE.Vector3(0, 0, 0),
]);

let target = 0, progress = 0;
const mouse = new THREE.Vector2(), mouseS = new THREE.Vector2();
function readScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  target = max > 0 ? scrollY / max : 0;
}
addEventListener('scroll', readScroll, { passive: true });
addEventListener('pointermove', (e) => {
  mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  readScroll();
});
readScroll();
progress = target;

// ---------- HUD ----------
const countEl = document.querySelector('.progress .count');
const barEl = document.querySelector('.progress .bar i');
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => e.target.classList.toggle('in', e.isIntersecting));
}, { threshold: 0.3 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// ---------- Loop ----------
const clock = new THREE.Clock();
const look = new THREE.Vector3();
const bg = new THREE.Color();
let first = true;

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  progress += (target - progress) * (1 - Math.exp(-dt * 4));
  const p = THREE.MathUtils.clamp(progress, 0, 1);

  // camera
  mouseS.lerp(mouse, 1 - Math.exp(-dt * 3));
  camPath.getPoint(p, camera.position);
  lookPath.getPoint(p, look);
  camera.position.x += mouseS.x * 0.5;
  camera.position.y -= mouseS.y * 0.3;
  camera.lookAt(look);

  // mood: light -> deep -> night blue
  const deep = THREE.MathUtils.smoothstep(p, 0.3, 0.7);
  const end = THREE.MathUtils.smoothstep(p, 0.82, 1);
  bg.copy(SKY_LIGHT).lerp(SKY_DEEP, deep).lerp(SKY_END, end);
  scene.background.copy(bg);
  scene.fog.color.copy(bg);
  scene.fog.density = 0.032 - end * 0.02;
  renderer.toneMappingExposure = 0.95 - deep * 0.25;
  hemi.intensity = 0.9 - deep * 0.75 + end * 0.15;
  sun.intensity = 1.6 - deep * 1.4 + end * 0.3;
  terrain.material.color.copy(TERRAIN_LIGHT).lerp(TERRAIN_DEEP, deep);
  snow.material.opacity = 0.85 - deep * 0.45;
  document.body.classList.toggle('dark', deep > 0.5);

  // crystal
  crystal.rotation.y = t * 0.12 + p * Math.PI * 1.5;
  crystal.position.y = 1.9 + Math.sin(t * 0.8) * 0.08;
  const glow = 1.1 + deep * 1.2 + Math.sin(t * 2) * 0.2 * deep;
  edges.material.color.copy(EDGE_LIGHT).lerp(EDGE_DEEP, deep);
  edges.material.opacity = 0.6 - deep * 0.3;
  coreMat.color.setRGB(0.55 * glow, 0.95 * glow, 1.25 * glow);
  coreLight.intensity = 3 + deep * 6;
  core.scale.setScalar(1 + Math.sin(t * 2) * 0.04);
  bloom.strength = 0.4 + deep * 0.4;

  updateShards(reduceMotion ? 0 : t);

  // snow
  if (!reduceMotion) {
    const a = snowGeo.attributes.position;
    for (let i = 0; i < SNOW; i++) {
      let y = a.getY(i) - dt * (0.6 + (i % 7) * 0.08);
      if (y < -0.5) y = 22;
      a.setY(i, y);
      a.setX(i, a.getX(i) + Math.sin(t * 0.5 + i) * dt * 0.15);
    }
    a.needsUpdate = true;
  }

  // HUD
  barEl.style.transform = `scaleY(${p})`;
  countEl.textContent = String(Math.min(4, Math.round(p * 4))).padStart(2, '0');

  composer.render();
  if (first) {
    first = false;
    setTimeout(() => document.querySelector('#loader').classList.add('done'), 400);
    setTimeout(() => document.querySelectorAll('.hero .reveal').forEach((el) => el.classList.add('in')), 700);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
