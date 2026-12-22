/* Hawke & Co Physiotherapy: 3D anatomy viewer.
   Model: Écorché (BodyParts3D + Z-Anatomy), CC BY-SA 4.0. See assets/model/ATTRIBUTION.md */
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { MeshoptDecoder } from '../vendor/three/meshopt_decoder.module.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';

const rx = list => new RegExp(list, 'i');

/* Which structures each area lights up, what is lifted out of the way, and where the camera goes.
   view: [target y, distance, angle in degrees (0 front, 180 back), height offset, target x] */
export const VIEWS = {
  head: { on: rx('splenius capitis|semispinalis capitis|obliquus capitis|rectus capitis|descending part of .* trapezius|sternocleidomastoid|temporalis|levator scapulae|masseter'),
    pin: [0.075, 1.61, 0.02], view: [1.56, 0.86, 142, 0.06, 0] },
  shoulder: { on: rx('deltoid|supraspinatus|infraspinatus|teres minor|teres major|subscapularis'), lift: rx('trapezius'),
    pin: [0.185, 1.4, 0.02], view: [1.35, 0.95, 208, 0.1, -0.06] },
  arm: { on: rx('flexor carpi|flexor digitorum superficialis|flexor digitorum profundus|flexor pollicis|palmaris|pronator|flexor retinaculum|pollicis|digiti minimi of .* hand|interossei of .* hand|lumbricals of .* hand|brachioradialis|extensor carpi|extensor digitorum$|extensor digiti'),
    pin: [-0.25, 0.98, 0.05], view: [0.99, 1.0, -26, 0.05, -0.2] },
  back: { on: rx('iliocostalis lumborum|iliocostalis thoracis|longissimus thoracis|multifidus lumborum|spinalis thoracis|quadratus lumborum|lumbar vertebra|sacrum'),
    lift: rx('latissimus|thoracolumbar|trapezius|serratus posterior|rhomboid'),
    pin: [0, 1.08, -0.1], view: [1.12, 1.12, 196, 0.08, 0] },
  thigh: { on: rx('semitendinosus|semimembranosus|biceps femoris'),
    pin: [0.09, 0.66, -0.08], view: [0.68, 1.12, 162, 0.04, 0] },
  leg: { on: rx('gastrocnemius|soleus|calcaneal tendon|tibialis|fibularis|extensor hallucis longus|extensor digitorum longus|flexor hallucis longus'),
    pin: [-0.1, 0.32, 0.03], view: [0.3, 1.0, 222, 0.06, 0] },
  postop: { xray: true, view: [0.83, 3.42, 28, 0.05, 0] },
  persistent: { whole: true, view: [0.83, 3.42, -24, 0.05, 0] },
  /* closer areas, used when someone writes the exact spot */
  quad: { on: rx('rectus femoris|vastus|sartorius'), view: [0.7, 1.12, 24, 0.04, 0] },
  neck: { on: rx('sternocleidomastoid|scalenus|levator scapulae|splenius|semispinalis c|multifidus cervicis|descending part of .*trapezius|cervical vertebra|^atlas|^axis'), view: [1.47, 0.86, 150, 0.08, 0] },
  upperback: { on: rx('trapezius|rhomboid|iliocostalis thoracis|longissimus thoracis|semispinalis thoracis'), view: [1.3, 1.06, 190, 0.08, 0] },
  hip: { on: rx('gluteus|piriformis|tensor fasciae|iliotibial|psoas|iliacus|pectineus|adductor (longus|brevis|magnus)|gracilis'), view: [0.88, 1.12, 142, 0.05, 0] },
  knee: { on: rx('patella|popliteus|^(left |right )?(femur|tibia)$'), lift: rx('vastus|rectus femoris|sartorius|gracilis|iliotibial'), view: [0.47, 0.82, 26, 0.05, 0] },
  lower: { on: rx('gastrocnemius|soleus|calcaneal tendon|tibialis|fibularis|extensor hallucis longus|extensor digitorum longus'), view: [0.3, 1.0, 222, 0.06, 0] },
  foot: { on: rx('of (left |right )?foot|hallucis|calcaneal tendon|calcaneus|talus|navicular|cuboid|cuneiform|metatarsal|toe|flexor digitorum brevis'), view: [0.1, 0.72, 40, 0.28, 0] }
};
const HOME = [0.83, 3.75, 14, 0.05, 0];

/* Fibre direction for the broad, flat muscles, where the longest axis is not the fibre axis (left side). */
const FIBRES = [
  [/external oblique/i, [-0.5, -1, 0.25]], [/latissimus/i, [1, 0.75, 0]], [/gluteus maximus/i, [1, -0.8, 0.2]],
  [/serratus anterior/i, [-0.3, -0.5, 1]], [/transverse part of .* trapezius/i, [1, 0.05, 0]],
  [/ascending part of .* trapezius/i, [0.6, 1, 0]], [/descending part of .* trapezius/i, [0.6, -1, 0.1]],
  [/sternocostal part/i, [1, 0.35, -0.2]], [/abdominal part of .* pectoralis/i, [0.8, 0.8, -0.2]], [/clavicular part of .* pectoralis/i, [1, -0.45, -0.2]],
  [/deltoid/i, [0.25, -1, 0]], [/gluteus medius/i, [0.25, -1, 0]], [/rectus abdominis|linea alba/i, [0, 1, 0]],
  [/infraspinatus|teres m/i, [1, 0.45, 0]], [/soleus|gastrocnemius|calcaneal/i, [0, 1, 0]], [/frontalis/i, [0, 1, 0]], [/temporalis/i, [0, 1, -0.3]]
];

const niceName = n => n.replace(/ \(2\)$/, '').replace(/^Set of /i, '')
  .replace(/\b(left|right) /gi, '').replace(/ of (left|right) /gi, ' of ').replace(/^./, c => c.toUpperCase());

export function mountAnatomy({ stage, onPick, onName, onReady, onFail, onProgress, getInset, reduceMotion }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { onFail(e); return null; }
  const coarse = matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const canvas = renderer.domElement;
  canvas.className = 'anat__canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Rotatable 3D model of the muscles and bones of the body');
  stage.prepend(canvas);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.32;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 20);
  // Lights travel with the camera, so the side being looked at is always clearly lit.
  const rig = new THREE.Group(); scene.add(rig);
  const light = (c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); rig.add(l, l.target); };
  light(0xfff3e6, 3.1, -1.6, 1.7, 2.2);
  light(0xffffff, 0.75, 2.4, 0.4, 1.4);
  light(0xffffff, 2.3, 1.7, 1.4, -2.2);
  light(0xffffff, 1.5, -2.2, 0.8, -1.8);

  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minPolarAngle = Math.PI * 0.28; controls.maxPolarAngle = Math.PI * 0.66; controls.rotateSpeed = 0.75;
  canvas.style.touchAction = 'pan-y'; // vertical swipes still scroll the page

  const uni = { uFocus: { value: 0 }, uPulse: { value: 0 }, uAmp: { value: 1 } };
  const mats = {};
  const makeMat = (kind, on, lift = 0) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'bone' ? 0.62 : 0.46, metalness: 0, side: THREE.DoubleSide, polygonOffset: !!lift, polygonOffsetFactor: 0, polygonOffsetUnits: -lift });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFib;\nvarying vec3 vFib;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFib = aFib;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uFocus, uPulse, uAmp; varying vec3 vFib;
float hh(vec2 p){ p = fract(p*vec2(123.34, 345.45)); p += dot(p, p+34.345); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ float z=floor(p.z), f=fract(p.z); f=f*f*(3.-2.*f); return mix(vn(p.xy+z*17.17), vn(p.xy+(z+1.)*17.17), f); }
float layer(vec3 q, float fr, float al){ vec3 p = vec3(q.yz*fr, q.x*al); float w = max(length(fwidth(p.xy)), 1e-4); return (vn3(p)-.5)*(1.-smoothstep(.35,1.1,w)); }
float relief(vec3 q){ return ${kind === 'bone' ? 'layer(q,1.6,1.6)*.5 + layer(q,5.,5.)*.35' : 'layer(q,3.2,.12)*.9 + layer(q,8.,.3)*.75 + layer(q,19.,.7)*.5'}; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
vec3 nf = normalize(cross(dFdx(vFib), dFdy(vFib)));
float rel = relief(vFib)${kind === 'bone' ? '' : '*(1.-smoothstep(.45,.85,abs(nf.x)))'};
float pale = smoothstep(.12,.42, diffuseColor.g);
diffuseColor.rgb *= 1. + rel*${kind === 'bone' ? '.16' : 'mix(.62,.2,pale)'};
${kind === 'bone' ? 'diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.18))*vec3(.9,.87,.8);' : 'diffuseColor.rgb = mix(diffuseColor.rgb*vec3(1.12,.74,.72), diffuseColor.rgb, pale);'}
float g = dot(diffuseColor.rgb, vec3(.35,.5,.15));
vec3 plaster = clamp(vec3(.80,.785,.765) + (g-.34)*vec3(.62,.6,.58), 0., 1.);
diffuseColor.rgb = mix(diffuseColor.rgb, plaster, mix(${kind === 'bone' ? '.2' : '.34'}, .97, uFocus));
${on ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62,.0,.003)*(.55+g*1.1), uFocus*uAmp*(.66+.34*uPulse));' : ''}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${on ? 'totalEmissiveRadiance += vec3(.34,.0,.0)*uFocus*uAmp*uPulse;' : ''}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float hgt = rel*${kind === 'bone' ? '.0007' : 'mix(.0016,.0006,pale)'};
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  vec3 grad = sign(det)*(dFdx(hgt)*r1 + dFdy(hgt)*r2);
  normal = normalize(abs(det)*normal - grad); }`);
    };
    m.customProgramCacheKey = () => kind + on;
    return m;
  };
  for (const k of ['bone', 'muscle']) { mats[k] = makeMat(k, false); mats[k + 'On'] = makeMat(k, true); }
  // The rectus sits just under a pale sheath; draw it in front, as anatomy charts do.
  const rectus = makeMat('muscle', false, 1900), alba = makeMat('bone', false, 2300);
  // x-ray: outer muscles become a faint shell so the skeleton reads through
  const ghost = new THREE.MeshBasicMaterial({ color: 0x9a2a22, transparent: true, opacity: 0.045, depthWrite: false, side: THREE.FrontSide });

  const parts = []; const pickables = [];
  let layer = 'muscles', region = null, hint = null, alive = false, dirty = true, visible = false;
  let idle = !reduceMotion, tween = null, focusTo = 0, since = 0, sway = 1, w = 1, h = 1, zoom = 1, free = 1;
  const tmp = new THREE.Vector3(), tgt = new THREE.Vector3();

  const camFrom = v => {
    const a = THREE.MathUtils.degToRad(v[2]); const fit = Math.max(1, 0.62 / free) * zoom;
    const d = v[1] * fit; const t = new THREE.Vector3(v[4], v[0], 0);
    return { t, p: new THREE.Vector3(t.x + Math.sin(a) * d, t.y + v[3] * d * 0.6, Math.cos(a) * d) };
  };
  const polar = (p, t) => { const s = new THREE.Spherical().setFromVector3(tmp.copy(p).sub(t)); return s; };
  const flyTo = (v, ms = 1100) => {
    const { t, p } = camFrom(v); const a = polar(camera.position, controls.target), b = polar(p, t);
    let dθ = b.theta - a.theta; dθ = ((dθ + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    tween = { t0: performance.now(), ms: reduceMotion ? 1 : ms, a, b, dθ, f: controls.target.clone(), t }; dirty = true;
  };

  const paint = () => {
    const v = VIEWS[region || hint] || null; const xray = v && v.xray;
    for (const q of parts) {
      const bone = q.layer === 'skeleton'; const on = !!(v && (v.whole ? !bone : v.on && v.on.test(q.name)));
      let show = true, mat = bone ? (on ? mats.boneOn : mats.bone) : (on ? mats.muscleOn : mats.muscle);
      if (/rectus abdominis/i.test(q.name)) { if (!on) mat = rectus; } else if (q.name === 'Linea alba') mat = alba;
      if (layer === 'skeleton' || xray) { if (!bone) { mat = ghost; show = q.layer === 'superficial muscles'; } }
      else if (layer === 'deep') { if (q.layer === 'superficial muscles' && !on) show = false; }
      if (v && v.lift && v.lift.test(q.name)) show = false;
      q.mesh.visible = show; q.mesh.material = mat; q.pick = show && mat !== ghost;
    }
    focusTo = v ? (region ? 1 : 0.75) : 0; uni.uAmp.value = v && v.whole ? 0.6 : 1; dirty = true;
  };

  const pins = new Map();
  const setPins = els => els.forEach(el => pins.set(el.dataset.pin, el));
  const placePins = () => {
    for (const [id, el] of pins) {
      const a = VIEWS[id].pin; if (!a) continue;
      tmp.set(...a); const facing = camera.position.clone().sub(controls.target).setY(0).normalize().dot(new THREE.Vector3(a[0] * 1.2, 0, a[2]).normalize());
      tmp.project(camera); const x = (tmp.x * 0.5 + 0.5) * w, y = (-tmp.y * 0.5 + 0.5) * h;
      const off = x < 6 || x > w - 6 || y < 6 || y > h - 6;
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      el.classList.toggle('is-far', facing < -0.35); el.classList.toggle('is-off', off);
      el.classList.toggle('is-left', x < w / 2);
    }
  };

  const frame = now => {
    if (!alive || !visible) return;
    requestAnimationFrame(frame);
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const { a, b } = tween; controls.target.lerpVectors(tween.f, tween.t, e);
      camera.position.setFromSpherical(new THREE.Spherical(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + tween.dθ * e)).add(controls.target);
      if (k >= 1) tween = null; dirty = true;
    }
    if (Math.abs(uni.uFocus.value - focusTo) > 0.004) { uni.uFocus.value += (focusTo - uni.uFocus.value) * (reduceMotion ? 1 : 0.1); dirty = true; } else if (uni.uFocus.value !== focusTo) { uni.uFocus.value = focusTo; dirty = true; }
    // the chosen area pulses red about once every second and a half; a steady red if the visitor prefers less motion
    if (region && !reduceMotion) { uni.uPulse.value = 0.5 - 0.5 * Math.cos((now - since) / 1500 * Math.PI * 2); ghost.opacity = 0.045 + 0.09 * uni.uPulse.value; dirty = true; }
    else if (uni.uPulse.value !== (region ? 0.7 : 0.25)) { uni.uPulse.value = region ? 0.7 : 0.25; ghost.opacity = 0.05; dirty = true; }
    // at rest the body only sways, so it never pulls attention from the choices
    const az = controls.getAzimuthalAngle(); if (az > 0.5) sway = 1; else if (az < -0.32) sway = -1;
    controls.autoRotate = idle && !tween && !region && !hint; controls.autoRotateSpeed = 0.45 * sway;
    if (controls.update() || controls.autoRotate) dirty = true;
    if (!dirty) return;
    dirty = false; rig.position.copy(controls.target); rig.quaternion.setFromEuler(new THREE.Euler(0, Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z), 0));
    const dz = camera.position.distanceToSquared(controls.target); rectus.polygonOffsetUnits = -12000 / dz; alba.polygonOffsetUnits = -15000 / dz;
    renderer.render(scene, camera); placePins();
  };
  const wake = () => { if (alive && visible) { dirty = true; requestAnimationFrame(frame); } };

  const size = () => {
    const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return; w = r.width; h = r.height;
    renderer.setSize(w, h, false); const inset = getInset ? getInset() : 0; free = (w - inset) / h; camera.aspect = w / h;
    if (inset) camera.setViewOffset(w, h, inset / 2, 0, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix();
    const { t, p } = camFrom(region ? VIEWS[region].view : HOME); tween = null; controls.target.copy(t); camera.position.copy(p); dirty = true;
  };
  new ResizeObserver(size).observe(stage);
  new IntersectionObserver(([en]) => { const was = visible; visible = en.isIntersecting; if (visible && !was) wake(); }, { rootMargin: '80px' }).observe(stage);

  /* picking */
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null, hoverT = 0;
  const hit = e => {
    const r = canvas.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(mouse, camera); const res = ray.intersectObjects(parts.filter(q => q.pick).map(q => q.mesh), false)[0];
    return res ? { part: res.object.userData.part, y: res.point.y, z: res.point.z, x: res.point.x } : null;
  };
  const regionOf = ({ part, y, x, z }) => {
    for (const id of ['head', 'shoulder', 'back', 'thigh', 'leg', 'arm']) if (VIEWS[id].on.test(part.name)) return id;
    if (Math.abs(x) > 0.2 && y < 1.25) return 'arm';
    if (y > 1.47) return 'head';
    if (y > 1.22 && (Math.abs(x) > 0.11 || z < 0)) return 'shoulder';
    if (y > 0.92 && z < 0.01) return 'back';
    if (y < 0.47) return 'leg';
    if (y < 0.86) return 'thigh';
    return null;
  };
  controls.addEventListener('start', () => { idle = false; tween = null; wake(); });
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = hit(e); if (r) { onName(niceName(r.part.name), r.part.layer); onPick(regionOf(r), niceName(r.part.name)); }
  });
  if (!coarse) canvas.addEventListener('pointermove', e => {
    if (e.buttons || performance.now() - hoverT < 60) return; hoverT = performance.now();
    const r = hit(e); canvas.style.cursor = r ? 'pointer' : 'grab'; onName(r ? niceName(r.part.name) : null, r && r.part.layer);
  });
  canvas.addEventListener('pointerleave', () => onName(null));

  const bake = (geo, part) => {
    // Fibre coordinates (cm): along the muscle, and two across it. They drive the fine striation in the shader.
    const pos = geo.attributes.position, n = pos.count, s = 1; let m = new THREE.Vector3();
    const P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { tmp.fromBufferAttribute(pos, i).applyMatrix4(part.mesh.matrixWorld); P.set([tmp.x, tmp.y, tmp.z], i * 3); m.add(tmp); } m.divideScalar(n);
    let ax = null; const right = /\bright\b/i.test(part.name); const f = FIBRES.find(f => f[0].test(part.name));
    if (f) ax = new THREE.Vector3(...f[1]).multiply(new THREE.Vector3(right ? -1 : 1, 1, 1)).normalize();
    else {
      const c = [0, 0, 0, 0, 0, 0], st = Math.max(1, Math.floor(n / 400));
      for (let i = 0; i < n; i += st) { const x = P[i * 3] - m.x, y = P[i * 3 + 1] - m.y, z = P[i * 3 + 2] - m.z; c[0] += x * x; c[1] += x * y; c[2] += x * z; c[3] += y * y; c[4] += y * z; c[5] += z * z; }
      ax = new THREE.Vector3(0.31, 0.87, 0.23); for (let k = 0; k < 24; k++) ax.set(c[0] * ax.x + c[1] * ax.y + c[2] * ax.z, c[1] * ax.x + c[3] * ax.y + c[4] * ax.z, c[2] * ax.x + c[4] * ax.y + c[5] * ax.z).normalize();
    }
    const u = new THREE.Vector3(Math.abs(ax.x) > 0.8 ? 0 : 1, Math.abs(ax.x) > 0.8 ? 1 : 0, 0).cross(ax).normalize(), v = new THREE.Vector3().crossVectors(ax, u);
    const F = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const x = P[i * 3] - m.x, y = P[i * 3 + 1] - m.y, z = P[i * 3 + 2] - m.z; F[i * 3] = (x * ax.x + y * ax.y + z * ax.z) * 100 * s; F[i * 3 + 1] = (x * u.x + y * u.y + z * u.z) * 100; F[i * 3 + 2] = (x * v.x + y * v.y + z * v.z) * 100; }
    geo.setAttribute('aFib', new THREE.BufferAttribute(F, 3));
  };

  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('assets/model/ecorche.meshopt.glb', g => {
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => {
      if (!o.isMesh) return; const d = o.userData.name ? o.userData : o.parent.userData;
      if (/rectus abdominis|linea alba/i.test(d.name)) { o.position.z += 40; o.updateMatrixWorld(true); }
      const part = { mesh: o, name: d.name || o.name, layer: d.layer, pick: true }; o.userData.part = part;
      bake(o.geometry, part); parts.push(part); o.matrixAutoUpdate = false;
    });
    scene.add(g.scene); paint(); size(); alive = true; onReady(parts.length); wake();
  }, e => onProgress && onProgress(e.loaded / (e.total || 6004016)), onFail);

  return {
    setPins, select(id) { region = id && VIEWS[id] ? id : null; hint = null; since = performance.now(); idle = false; zoom = 1; paint(); flyTo(region ? VIEWS[region].view : HOME); wake(); },
    // hovering a choice tints that area and turns the body to face it, without zooming
    hint(id) { if (region || hint === (id || null)) return; hint = id && VIEWS[id] ? id : null; paint(); if (hint) { const v = HOME.slice(); v[2] = VIEWS[hint].view[2]; flyTo(v, 900); } else { idle = true; flyTo(HOME, 900); } wake(); },
    setLayer(l) { layer = l; paint(); wake(); },
    turn(dir) { idle = false; const v = (region ? VIEWS[region].view : HOME).slice(); v[2] = dir === 'back' ? 180 : 0; v[4] = region === 'arm' ? v[4] : 0; flyTo(v); wake(); },
    reset() { region = null; hint = null; idle = !reduceMotion; zoom = 1; paint(); flyTo(HOME); wake(); },
    debug: { parts, camera, controls, renderer, wake, scene, uni }
  };
}
