/*
 * Three.js stage for the E-Falcon model (public/models/efalcon.glb, exported by tools/export_glb.py).
 * Model frame: +X forward, +Y up, +Z = vehicle right. Ground at y = 0. Wheels spin about local Z.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const MODEL_URL = '/models/efalcon.glb';
const TYRE_RADIUS = 0.292;
let modelPromise;

function loadModel(onProgress) {
  if (!modelPromise) {
    const draco = new DRACOLoader().setDecoderPath('/draco/');
    const loader = new GLTFLoader().setDRACOLoader(draco);
    modelPromise = new Promise((resolve, reject) => loader.load(MODEL_URL, resolve, onProgress, reject));
  }
  return modelPromise;
}

export async function createViewer(canvas, opts = {}) {
  const { background = 0x001a40, grid = true, shadows = true, onProgress, maxDpr = 2 } = opts;
  const small = matchMedia('(max-width: 760px)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.6 : maxDpr));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(background, 7, 18);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);

  // Lights: cool key from front-left, blue rim from behind, low fill.
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(3.5, 6, 4);
  key.castShadow = shadows;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 16 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x4fb4e8, 3.2);
  rim.position.set(-4, 2.5, -3.5);
  scene.add(rim);
  const fill = new THREE.HemisphereLight(0xdde3ff, 0x06142c, 0.5);
  scene.add(fill);

  // Ground: shadow catcher plus a fine engineering grid that fades into fog.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.55 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  let gridHelper;
  if (grid) {
    gridHelper = new THREE.GridHelper(40, 80, 0x377d9c, 0x1d4a7d);
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.55;
    gridHelper.position.y = 0.001;
    scene.add(gridHelper);
  }

  // Model
  const gltf = await loadModel(onProgress);
  const car = gltf.scene.clone(true);
  const rig = new THREE.Group(); // moves along the ground
  const pitch = new THREE.Group(); // body pitch about the rear axle region for braking dive
  rig.add(pitch);
  pitch.add(car);
  scene.add(rig);

  const materials = {};
  car.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = shadows;
      o.receiveShadow = false;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      list.forEach((m, i) => {
        if (!materials[m.name]) materials[m.name] = m.clone();
        if (Array.isArray(o.material)) o.material[i] = materials[m.name];
        else o.material = materials[m.name];
      });
    }
  });
  // The exported model carries the old red paint; recolour it to the Synapse blues.
  materials.frame?.color.set('#2477b8');
  materials.accent?.color.set('#73c0cf');
  if (materials.panel) {
    materials.panel.transparent = true;
    materials.panel.depthWrite = true;
  }

  const wheels = ['wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR'].map((n) => car.getObjectByName(n)).filter(Boolean);
  const anchors = {};
  car.traverse((o) => { if (o.name.startsWith('anchor_') || o.name.startsWith('wheel_')) anchors[o.name] = o; });

  const bbox = new THREE.Box3().setFromObject(car);
  const size = bbox.getSize(new THREE.Vector3());

  // Camera state (spherical around a target) + vehicle state. Animate these plain numbers.
  const state = {
    az: 90, el: 4, dist: 6.2, tx: 0, ty: 0.55, tz: 0, fov: 30,
    carX: 0, carYaw: 0, panel: 1, idleSpin: 0, distScale: 1, tyOffset: 0, shift: 0,
  };

  let width = 1, height = 1, running = false, raf = 0, last = performance.now();
  let lastX = 0, vel = 0, acc = 0, pitchAngle = 0;
  const listeners = new Set();
  const tmp = new THREE.Vector3();

  function resize() {
    const r = canvas.getBoundingClientRect();
    width = Math.max(1, r.width); height = Math.max(1, r.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function applyCamera() {
    const az = THREE.MathUtils.degToRad(state.az);
    const el = THREE.MathUtils.degToRad(state.el);
    const d = state.dist * state.distScale;
    const ty = state.ty + state.tyOffset;
    camera.position.set(
      state.tx + d * Math.cos(el) * Math.sin(az),
      ty + d * Math.sin(el),
      state.tz + d * Math.cos(el) * Math.cos(az),
    );
    camera.lookAt(state.tx, ty, state.tz);
    if (camera.fov !== state.fov) camera.fov = state.fov;
    // shift > 0 slides the car left on screen (keeps the optical centre, so no distortion)
    if (state.shift) camera.setViewOffset(width, height, state.shift * width, 0, width, height);
    else if (camera.view) camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000) || 0.016;
    last = now;
    // vehicle travel -> wheel spin, braking dive
    const dx = state.carX - lastX;
    lastX = state.carX;
    const v = dx / dt;
    const a = (v - vel) / dt;
    vel += (v - vel) * Math.min(1, dt * 10);
    acc += (a - acc) * Math.min(1, dt * 6);
    rig.position.x = state.carX;
    rig.rotation.y = THREE.MathUtils.degToRad(state.carYaw);
    const spinDelta = -dx / TYRE_RADIUS - state.idleSpin * dt;
    wheels.forEach((w) => { w.rotation.z += spinDelta; });
    const targetPitch = THREE.MathUtils.clamp(-acc * 0.0035, -0.035, 0.035);
    pitchAngle += (targetPitch - pitchAngle) * Math.min(1, dt * 8);
    pitch.rotation.z = pitchAngle;
    if (materials.panel) {
      materials.panel.opacity = state.panel;
      materials.panel.depthWrite = state.panel > 0.95;
      materials.panel.visible = state.panel > 0.02;
    }
    applyCamera();
    renderer.render(scene, camera);
    listeners.forEach((fn) => fn());
    if (running) raf = requestAnimationFrame(tick);
  }

  function start() { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(tick); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()), { rootMargin: '100px' });
  io.observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  /** Screen position (CSS px, relative to canvas) of a named anchor. */
  function project(name) {
    const o = anchors[name];
    if (!o) return null;
    o.getWorldPosition(tmp);
    tmp.project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * width, y: (-tmp.y * 0.5 + 0.5) * height, behind: tmp.z > 1 };
  }

  return {
    state, scene, camera, renderer, car, materials, anchors, size, wheels,
    project, resize, start, stop,
    renderOnce: () => tick(performance.now()),
    onFrame: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    setGridOpacity: (v) => { if (gridHelper) gridHelper.material.opacity = v; },
  };
}
