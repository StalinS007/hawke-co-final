/* Hawke & Co Physiotherapy: 3D anatomy viewer.
   Model: Écorché (BodyParts3D + Z-Anatomy), CC BY-SA 4.0. See assets/model/ATTRIBUTION.md */
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { MeshoptDecoder } from '../vendor/three/meshopt_decoder.module.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';

const rx = list => new RegExp(list, 'i');

/* What each area lights up, layer by layer, and where the camera goes.
   on: muscles (both muscle layers), keep: outer muscles that stay in the deep view, bones: so a tap on a bone finds its area
   band: [from, to] height in metres, so only the part that matters lights up; spots: joints, as [x, y, z, radius]
   face: the side the area sits on, so it glows through the body when seen from the other side
   near, view: [target y, distance, angle in degrees (0 front, 180 back), height offset, target x]; view is the wide-layout framing of whole-body areas */
const KNEES = [[0.08, 0.45, 0, 0.15], [-0.08, 0.45, 0, 0.15]];
/* common overload spots, both sides: shoulder, elbow, hip, knee, shin, Achilles */
const OVERLOAD = [[0.17, 1.37, -0.01, 0.11], [0.215, 1.12, 0, 0.085], [0.115, 0.89, -0.035, 0.13], [0.08, 0.45, 0.01, 0.1], [0.075, 0.27, 0.03, 0.07], [0.07, 0.1, -0.04, 0.085]].flatMap(([x, y, z, r]) => [[x, y, z, r], [-x, y, z, r]]);
const JOINTS = [[0.17, 1.37, -0.01, 0.13], [-0.17, 1.37, -0.01, 0.13], [0.11, 0.87, 0, 0.13], [-0.11, 0.87, 0, 0.13], [0.08, 0.45, 0, 0.13], [-0.08, 0.45, 0, 0.13]];
export const VIEWS = {
  head: { on: rx('frontalis|temporalis|splenius|semispinalis c|obliquus capitis|rectus capitis|longissimus capitis|descending part of .*trapezius|sternocleidomastoid|levator scapulae|masseter'),
    keep: rx('temporalis|frontalis'), bones: rx('occipital|parietal|temporal bone|frontal bone|sphenoid|^atlas|^axis|disk of axis|cervical vertebra'), band: [1.485, 2], near: [1.54, 0.98, 72, 0.12, 0] },
  shoulder: { on: rx('deltoid|supraspinatus|infraspinatus|teres minor|teres major|subscapularis'), keep: rx('infraspinatus|teres'),
    bones: rx('scapula|clavicle|humerus'), band: [1.2, 2], near: [1.34, 1.12, 128, 0.12, 0.03] },
  arm: { on: rx('flexor carpi|flexor digitorum superficialis|flexor digitorum profundus|flexor pollicis|palmaris|pronator|supinator|extensor indicis|flexor retinaculum|pollicis|digiti minimi of .*hand|interossei of .*hand|lumbricals of .*hand|brachioradialis|extensor carpi|extensor digitorum$|extensor digiti'),
    bones: rx('radius|ulna|scaphoid|lunate|pisiform|hamate|capitate|trapezium|trapezoid|metacarpal|finger|thumb'), near: [0.94, 1.15, -48, 0.1, -0.08] },
  back: { on: rx('iliocostalis|longissimus thoracis|multifidus|spinalis thoracis|quadratus lumborum|rotatores|thoracolumbar|latissimus'),
    bones: rx('lumbar vertebra|sacrum|twelfth thoracic'), band: [0.9, 1.17], spots: [[0, 1.05, -0.08, 0.17]], face: 180, near: [1.06, 1.25, 146, 0.12, 0] },
  thigh: { on: rx('semitendinosus|semimembranosus|biceps femoris'), keep: rx('semimembranosus|long head of .*biceps femoris'), bones: rx('femur'), face: 180, near: [0.67, 1.3, 134, 0.08, 0] },
  leg: { all: true, spots: OVERLOAD, whole: true, near: [0.86, 3.0, 48, 0.04, 0], view: [0.78, 3.5, 48, 0.06, 0] },
  postop: { all: true, spots: JOINTS, whole: true, near: [0.86, 3.0, 34, 0.04, 0], view: [0.86, 3.1, 34, 0.06, 0] },
  persistent: { all: true, amp: 0.6, whole: true, near: [0.86, 3.0, -34, 0.04, 0], view: [0.86, 3.1, -34, 0.06, 0] },
  /* closer areas, used when someone writes the exact spot */
  quad: { on: rx('rectus femoris|vastus|sartorius'), bones: rx('femur|patella'), face: 0, near: [0.67, 1.3, 42, 0.08, 0] },
  neck: { on: rx('sternocleidomastoid|scalenus|levator scapulae|splenius|semispinalis c|multifidus cervicis|iliocostalis cervicis|longissimus c|hyoid|descending part of .*trapezius'),
    bones: rx('cervical vertebra|^atlas|^axis|disk of axis'), near: [1.43, 1.1, 112, 0.14, 0] },
  upperback: { on: rx('trapezius|rhomboid|iliocostalis thoracis|longissimus thoracis|semispinalis thoracis|multifidus thoracis|rotatores|serratus posterior superior'),
    bones: rx('thoracic vertebra|scapula'), band: [1.17, 1.46], face: 180, near: [1.29, 1.25, 148, 0.12, 0] },
  hip: { on: rx('gluteus|piriformis|gemellus|obturator|quadratus femoris|tensor fasciae|iliotibial|psoas|iliacus|pectineus|adductor (longus|brevis|magnus)|gracilis'),
    bones: rx('hip bone|sacrum|femur'), band: [0.7, 1.06], near: [0.89, 1.3, 112, 0.1, 0] },
  knee: { all: true, spots: KNEES, near: [0.46, 1.1, 38, 0.08, 0] },
  lower: { on: rx('gastrocnemius|soleus|calcaneal tendon|tibialis|fibularis|extensor hallucis longus|extensor digitorum longus|flexor hallucis longus|flexor digitorum longus|plantaris'),
    keep: rx('soleus|calcaneal'), bones: rx('tibia|fibula'), band: [0.07, 0.6], near: [0.33, 1.3, 122, 0.1, 0] },
  foot: { all: true, band: [-1, 0.115], near: [0.13, 0.95, 46, 0.3, 0] }
};
const HOME = [0.83, 3.75, 24, 0.05, 0], HOME_SMALL = [0.86, 3.05, 24, 0.04, 0];
/* One area: close in on it. Whole-body areas: the full figure, filling the frame. Phones and tablets sit closer than the wide layout. */
const small = () => innerWidth <= 1040;
const home = () => (small() ? HOME_SMALL : HOME);
const viewOf = id => { const v = VIEWS[id]; if (small()) return v.near; if (v.whole) return v.view; const n = v.near.slice(); n[1] *= 1.25; n[0] -= 0.03; return n; };

/* Fibre direction for the broad, flat muscles, where the longest axis is not the fibre axis (left side). */
const FIBRES = [
  [/external oblique/i, [-0.5, -1, 0.25]], [/latissimus/i, [1, 0.75, 0]], [/gluteus maximus/i, [1, -0.8, 0.2]],
  [/serratus anterior/i, [-0.3, -0.5, 1]], [/transverse part of .* trapezius/i, [1, 0.05, 0]],
  [/ascending part of .* trapezius/i, [0.6, 1, 0]], [/descending part of .* trapezius/i, [0.6, -1, 0.1]],
  [/sternocostal part/i, [1, 0.35, -0.2]], [/abdominal part of .* pectoralis/i, [0.8, 0.8, -0.2]], [/clavicular part of .* pectoralis/i, [1, -0.45, -0.2]],
  [/deltoid/i, [0.25, -1, 0]], [/gluteus medius/i, [0.25, -1, 0]], [/rectus abdominis|linea alba/i, [0, 1, 0]],
  [/infraspinatus|teres m/i, [1, 0.45, 0]], [/soleus|gastrocnemius|calcaneal/i, [0, 1, 0]], [/frontalis/i, [0, 1, 0]], [/temporalis/i, [0, 1, -0.3]]
];

const FIB = 82; // cm covered by the packed fibre coordinates, either side of a muscle's middle
const niceName = n => n.replace(/ \(2\)$/, '').replace(/^Set of /i, '')
  .replace(/\b(left|right) /gi, '').replace(/ of (left|right) /gi, ' of ').replace(/^./, c => c.toUpperCase());

export function mountAnatomy({ stage, onPick, onName, onReady, onFail, onProgress, getInset, reduceMotion }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance' });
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

  const uni = { uFocus: { value: 0 }, uPulse: { value: 0 }, uAmp: { value: 1 }, uBand: { value: new THREE.Vector2(-9, 9) }, uSph: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, uThru: { value: 0 } };
  // Only the part of a muscle or bone that belongs to the area lights up, with a soft edge.
  const ZONE = `uniform vec2 uBand; uniform vec4 uSph[12]; varying vec3 vW;
float zone(){ float m = smoothstep(uBand.x-.03, uBand.x+.03, vW.y)*(1.-smoothstep(uBand.y-.03, uBand.y+.03, vW.y));
  if (uSph[0].w > 0.) { float s = 0.; for (int i=0;i<12;i++) if (uSph[i].w > 0.) s = max(s, 1.-smoothstep(uSph[i].w*.55, uSph[i].w, distance(vW, uSph[i].xyz))); m *= s; }
  return m; }`;
  // One texel per body part: is it showing, is it lit. Changing area or layer only rewrites this, so nothing heavy happens on a tap.
  const flags = new Uint8Array(1024 * 4), state = new THREE.DataTexture(flags, 1024, 1); state.needsUpdate = true; uni.uState = { value: state };
  // The muscle grain is read from this noise tile rather than worked out from scratch for every pixel.
  const N = 256, rnd = new Float32Array(N * N), tile = new Uint16Array(N * N * 2);
  for (let i = 0, k = 1234567; i < rnd.length; i++) { k = (Math.imul(k ^ (k >>> 15), 2246822519) + 3266489917 + i) | 0; let t = Math.imul(k ^ (k >>> 13), 1274126177); t ^= t >>> 16; rnd[i] = (t >>> 0) / 4294967296; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 2; tile[i] = THREE.DataUtils.toHalfFloat(rnd[y * N + x]); tile[i + 1] = THREE.DataUtils.toHalfFloat(rnd[((y + 17) % N) * N + (x + 37) % N]); }
  const noise = new THREE.DataTexture(tile, N, N, THREE.RGFormat, THREE.HalfFloatType); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = noise.minFilter = THREE.LinearFilter; noise.needsUpdate = true; uni.uNoise = { value: noise };
  const makeMat = (kind, lift = 0) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'bone' ? 0.62 : 0.46, metalness: 0, side: THREE.DoubleSide, polygonOffset: !!lift, polygonOffsetFactor: 0, polygonOffsetUnits: -lift });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFib; attribute float aId; uniform sampler2D uState;\nvarying vec3 vFib, vW; flat varying float vOn;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFib = aFib*FIB; vW = (modelMatrix*vec4(transformed, 1.)).xyz;'.replace('FIB', FIB.toFixed(1)))
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 st = texelFetch(uState, ivec2(int(aId+.5), 0), 0); vOn = st.g; if (st.r < .5) gl_Position = vec4(2., 2., 2., 1.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uFocus, uPulse, uAmp; uniform sampler2D uNoise; varying vec3 vFib; flat varying float vOn;
${ZONE}
float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 rg = texture2D(uNoise, (i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.).rg; return mix(rg.x, rg.y, f.z); }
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
float lit = vOn > .5 ? uFocus*uAmp*zone() : 0.;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62,.0,.003)*(.55+g*1.1), lit*(.66+.34*uPulse));`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(.34,.0,.0)*uPulse*lit;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float hgt = rel*${kind === 'bone' ? '.0007' : 'mix(.0016,.0006,pale)'};
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  vec3 grad = sign(det)*(dFdx(hgt)*r1 + dFdy(hgt)*r2);
  normal = normalize(abs(det)*normal - grad); }`);
    };
    m.customProgramCacheKey = () => kind;
    return m;
  };
  // The rectus sits just under a pale sheath; draw it in front, as anatomy charts do.
  const mats = { muscle: makeMat('muscle'), bone: makeMat('bone'), rectus: makeMat('muscle', 1900), alba: makeMat('bone', 2300) };

  // seen from the other side, the area glows through whatever is in front of it (once per pixel, so overlaps stay even)
  const through = new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -40,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix*vec4(position,1.)).xyz; vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; }',
    fragmentShader: `uniform float uThru, uFocus, uPulse; ${ZONE} void main(){ float a = zone(); if (a < .02) discard; gl_FragColor = vec4(.93,.08,.07, a*uThru*uFocus*(.6+.4*uPulse)); }` });

  const parts = [];
  let layer = 'muscles', region = null, hint = null, alive = false, dirty = true, visible = false;
  let idle = !reduceMotion, tween = null, focusTo = 0, since = 0, sway = 1, w = 0, h = 0, zoom = 1, free = 1, cur = home();
  const tmp = new THREE.Vector3(), sph = new THREE.Spherical();

  const camFrom = v => {
    const a = THREE.MathUtils.degToRad(v[2]); const fit = Math.max(1, 0.62 / free) * zoom;
    const d = v[1] * fit; const t = new THREE.Vector3(v[4], v[0], 0);
    return { t, p: new THREE.Vector3(t.x + Math.sin(a) * d, t.y + v[3] * d * 0.6, Math.cos(a) * d) };
  };
  const polar = (p, t) => { const s = new THREE.Spherical().setFromVector3(tmp.copy(p).sub(t)); return s; };
  const flyTo = (v, ms = 1100) => {
    cur = v;
    const { t, p } = camFrom(v); const a = polar(camera.position, controls.target), b = polar(p, t);
    let dθ = b.theta - a.theta; dθ = ((dθ + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    tween = { at: 0, ms: reduceMotion ? 1 : ms, a, b, dθ, f: controls.target.clone(), t }; dirty = true;
  };

  const lit = (q, v) => {
    if (!v) return false; if (v.all) return true;
    return q.layer !== 'skeleton' && v.on.test(q.name);
  };
  const glow = new Map(), skins = {};
  const paint = () => {
    const id = region || hint, v = VIEWS[id] || null, back = [];
    for (const q of parts) {
      const on = lit(q, v), show = !(layer === 'deep' && q.layer === 'superficial muscles' && !(v && v.keep && v.keep.test(q.name)));
      q.pick = show; flags[q.id * 4] = show ? 255 : 0; flags[q.id * 4 + 1] = on ? 255 : 0;
      if (v && v.face !== undefined && on && show && q.skin) back.push(q);
    }
    state.needsUpdate = true;
    // the see-through glow only needs the lit muscles, so it gets its own short list, kept for next time
    const key = back.length ? id + layer : '';
    if (key && !glow.has(key)) {
      const byskin = {}; for (const q of back) (byskin[q.skin] ??= []).push(q);
      glow.set(key, Object.entries(byskin).map(([k, list]) => {
        const src = skins[k].geometry, idx = new Uint32Array(list.reduce((n, q) => n + q.count, 0)); let o = 0;
        for (const q of list) { idx.set(src.index.array.subarray(q.start, q.start + q.count), o); o += q.count; }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', src.attributes.position); g.setIndex(new THREE.BufferAttribute(idx, 1));
        const m = new THREE.Mesh(g, through); m.scale.setScalar(2); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m;
      }));
    }
    glow.forEach((list, k) => list.forEach(m => { m.visible = k === key; }));
    if (v) {
      uni.uBand.value.set(...(v.band || [-9, 9]));
      uni.uSph.value.forEach((u, i) => { const p = v.spots && v.spots[i]; p ? u.set(...p) : u.set(0, 0, 0, 0); });
    }
    focusTo = v ? (region ? 1 : 0.75) : 0; uni.uAmp.value = v && v.amp || 1; dirty = true;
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

  // Slower devices get a slightly softer picture rather than a jerky one.
  const best = Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2); let ratio = best, slow = 0, seen = 0, sum = 0, before = 0, settled = false;
  const pace = gap => {
    if (settled || gap > 120) return; seen++; sum += gap; if (seen < 40) return;
    const avg = sum / seen; seen = 0; sum = 0;
    if (before) { if (avg > before * 0.88) { settled = true; if (slow === 1) ratio = best; } before = 0; if (settled && slow === 1) { renderer.setPixelRatio(ratio); dirty = true; return; } }
    if (!settled && avg > 21 && ratio > 1) { before = avg; slow++; ratio = Math.max(1, ratio * 0.78); renderer.setPixelRatio(ratio); dirty = true; }
  };
  let raf = 0, last = 0, spin = 0.45, still = true;
  const frame = now => {
    raf = 0; if (!alive || !visible) { last = 0; return; }
    raf = requestAnimationFrame(frame);
    const gap = last ? now - last : 16.7, dt = Math.min(gap, 40); last = now; if (!still) pace(gap); still = true;
    if (tween) {
      tween.at += dt; const k = Math.min(1, tween.at / tween.ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const { a, b } = tween; controls.target.lerpVectors(tween.f, tween.t, e);
      camera.position.setFromSpherical(sph.set(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + tween.dθ * e)).add(controls.target);
      if (k >= 1) tween = null; dirty = true;
    }
    if (Math.abs(uni.uFocus.value - focusTo) > 0.004) { uni.uFocus.value += (focusTo - uni.uFocus.value) * (reduceMotion ? 1 : 1 - Math.pow(0.9, dt / 16.7)); dirty = true; } else if (uni.uFocus.value !== focusTo) { uni.uFocus.value = focusTo; dirty = true; }
    // the chosen area pulses red about once every second and a half; a steady red if the visitor prefers less motion
    if (region && !reduceMotion) { uni.uPulse.value = 0.5 - 0.5 * Math.cos((now - since) / 1500 * Math.PI * 2); dirty = true; }
    else if (uni.uPulse.value !== (region ? 0.7 : 0.25)) { uni.uPulse.value = region ? 0.7 : 0.25; dirty = true; }
    // at rest the body only sways, so it never pulls attention from the choices
    const az = controls.getAzimuthalAngle(); if (az > 0.5) sway = 1; else if (az < -0.32) sway = -1;
    controls.autoRotate = idle && !tween && !region && !hint; spin += (0.45 * sway - spin) * (1 - Math.exp(-dt / 500)); controls.autoRotateSpeed = spin; // eases round at each end
    controls.dampingFactor = 1 - Math.pow(0.92, dt / 16.7);
    if (controls.update(dt / 1000) || controls.autoRotate) dirty = true;
    if (!dirty) return;
    dirty = false; still = false; rig.position.copy(controls.target); rig.rotation.set(0, Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z), 0);
    const dz = camera.position.distanceToSquared(controls.target); mats.rectus.polygonOffsetUnits = -12000 / dz; mats.alba.polygonOffsetUnits = -15000 / dz;
    const fv = VIEWS[region || hint];
    if (fv && fv.face !== undefined) { const d = Math.cos(controls.getAzimuthalAngle() - THREE.MathUtils.degToRad(fv.face)); uni.uThru.value = 0.36 * THREE.MathUtils.smoothstep(-d, -0.15, 0.55); } else uni.uThru.value = 0;
    renderer.render(scene, camera); placePins();
  };
  const wake = () => { dirty = true; if (alive && visible && !raf) raf = requestAnimationFrame(frame); }; // never more than one loop

  const size = () => {
    const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return; if (r.width === w && r.height === h) return; const was = h; w = r.width; h = r.height;
    renderer.setSize(w, h, false); const inset = getInset ? getInset() : 0; free = (w - inset) / h; camera.aspect = w / h;
    if (inset) camera.setViewOffset(w, h, inset / 2, 0, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix();
    const { t, p } = camFrom(cur); dirty = true;
    // the frame changed height as a move began: start from the same picture, so the body glides instead of jumping
    if (tween) { const k = h / was; tween.f.y += (was - h) / 2 * (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * tween.a.radius / was); tween.a.radius *= k; tween.t = t; tween.b = polar(p, t); wake(); return; }
    controls.target.copy(t); camera.position.copy(p);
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
    for (const id of ['head', 'shoulder', 'back', 'thigh', 'lower', 'arm']) if ((part.layer === 'skeleton' ? VIEWS[id].bones : VIEWS[id].on).test(part.name)) return id;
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
    const r = hit(e); if (r) { onPick(regionOf(r), niceName(r.part.name)); onName(niceName(r.part.name), r.part.layer); }
  });
  if (!coarse) canvas.addEventListener('pointermove', e => {
    if (e.buttons || tween || performance.now() - hoverT < 100) return; hoverT = performance.now();
    const r = hit(e); canvas.style.cursor = r ? 'pointer' : 'grab'; onName(r ? niceName(r.part.name) : null, r && r.part.layer);
  });
  canvas.addEventListener('pointerleave', () => onName(null));

  const bake = (geo, part, put) => {
    // Fibre coordinates (cm): along the muscle, and two across it. They drive the fine striation in the shader.
    const pos = geo.attributes.position, n = pos.count; let m = new THREE.Vector3();
    const P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { tmp.fromBufferAttribute(pos, i).applyMatrix4(part.mesh.matrixWorld); P.set([tmp.x, tmp.y, tmp.z], i * 3); m.add(tmp); } m.divideScalar(n);
    let ax = null; const right = /\bright\b/i.test(part.name); const f = FIBRES.find(f => f[0].test(part.name));
    if (f) ax = new THREE.Vector3(...f[1]).multiply(new THREE.Vector3(right ? -1 : 1, 1, 1)).normalize();
    else {
      const c = [0, 0, 0, 0, 0, 0], st = Math.max(1, Math.floor(n / 400));
      for (let i = 0; i < n; i += st) { const x = P[i * 3] - m.x, y = P[i * 3 + 1] - m.y, z = P[i * 3 + 2] - m.z; c[0] += x * x; c[1] += x * y; c[2] += x * z; c[3] += y * y; c[4] += y * z; c[5] += z * z; }
      ax = new THREE.Vector3(0.31, 0.87, 0.23); for (let k = 0; k < 24; k++) ax.set(c[0] * ax.x + c[1] * ax.y + c[2] * ax.z, c[1] * ax.x + c[3] * ax.y + c[4] * ax.z, c[2] * ax.x + c[4] * ax.y + c[5] * ax.z).normalize();
    }
    const u = new THREE.Vector3(Math.abs(ax.x) > 0.8 ? 0 : 1, Math.abs(ax.x) > 0.8 ? 1 : 0, 0).cross(ax).normalize(), v = new THREE.Vector3().crossVectors(ax, u);
    for (let i = 0; i < n; i++) { const x = P[i * 3] - m.x, y = P[i * 3 + 1] - m.y, z = P[i * 3 + 2] - m.z; put(i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (x * ax.x + y * ax.y + z * ax.z) * 100, (x * u.x + y * u.y + z * u.z) * 100, (x * v.x + y * v.y + z * v.z) * 100); }
  };

  const breathe = () => new Promise(r => setTimeout(r));
  const pack = async () => {
    const sets = {}, i16 = x => Math.max(-32767, Math.min(32767, Math.round(x * 32767)));
    const rank = { 'superficial muscles': 0, 'deep muscles': 1, skeleton: 2 };
    parts.sort((a, b) => rank[a.layer] - rank[b.layer]); // outermost first, so hidden pixels are skipped early
    parts.forEach((q, i) => {
      q.id = i; const g = q.mesh.geometry, k = q.name === 'Linea alba' ? 'alba' : /rectus abdominis/i.test(q.name) ? 'rectus' : q.layer === 'skeleton' ? 'bone' : 'muscle';
      q.skin = k; const S = sets[k] ??= { verts: 0, idx: 0 }; q.base = S.verts; q.start = S.idx; q.count = g.index.count; S.verts += g.attributes.position.count; S.idx += q.count;
    });
    for (const S of Object.values(sets)) { S.pos = new Int16Array(S.verts * 4); S.fib = new Int16Array(S.verts * 4); S.nor = new Int16Array(S.verts * 4); S.col = new Uint8Array(S.verts * 4); S.index = new Uint32Array(S.idx); }
    const nm = new THREE.Matrix3(); let t = performance.now();
    for (const q of parts) {
      const g = q.mesh.geometry, S = sets[q.skin], { normal, color } = g.attributes, idx = g.index.array; nm.getNormalMatrix(q.mesh.matrixWorld);
      bake(g, q, (i, x, y, z, a, b, c) => {
        const o = (q.base + i) * 4; S.pos[o] = i16(x / 2); S.pos[o + 1] = i16(y / 2); S.pos[o + 2] = i16(z / 2); S.pos[o + 3] = q.id;
        S.fib[o] = i16(a / FIB); S.fib[o + 1] = i16(b / FIB); S.fib[o + 2] = i16(c / FIB);
        tmp.fromBufferAttribute(normal, i).applyNormalMatrix(nm); S.nor[o] = i16(tmp.x); S.nor[o + 1] = i16(tmp.y); S.nor[o + 2] = i16(tmp.z);
      });
      S.col.set(color.array.subarray(0, color.count * 4), q.base * 4);
      for (let i = 0; i < idx.length; i++) S.index[q.start + i] = idx[i] + q.base;
      if (performance.now() - t > 9) { await breathe(); t = performance.now(); }
    }
    for (const [k, S] of Object.entries(sets)) {
      const g = new THREE.BufferGeometry(), pos = new THREE.InterleavedBuffer(S.pos, 4);
      const four = a => new THREE.InterleavedBuffer(a, 4);
      g.setAttribute('position', new THREE.InterleavedBufferAttribute(pos, 3, 0, true)); g.setAttribute('aId', new THREE.InterleavedBufferAttribute(pos, 1, 3, false));
      g.setAttribute('aFib', new THREE.InterleavedBufferAttribute(four(S.fib), 3, 0, true)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(four(S.nor), 3, 0, true));
      g.setAttribute('color', new THREE.BufferAttribute(S.col, 4, true)); g.setIndex(new THREE.BufferAttribute(S.index, 1));
      const m = new THREE.Mesh(g, mats[k]); m.scale.setScalar(2); m.frustumCulled = false; m.renderOrder = { muscle: 1, rectus: 2, alba: 3, bone: 4 }[k]; skins[k] = m; scene.add(m);
    }
  };

  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('assets/model/ecorche.meshopt.glb', async g => {
    try {
      g.scene.updateMatrixWorld(true);
      g.scene.traverse(o => {
        if (!o.isMesh) return; const d = o.userData.name ? o.userData : o.parent.userData;
        if (/rectus abdominis|linea alba/i.test(d.name)) { o.position.z += 40; o.updateMatrixWorld(true); }
        const part = { mesh: o, name: d.name || o.name, layer: d.layer, pick: true }; o.userData.part = part; parts.push(part);
      });
      await pack(); paint(); size();
      // get every shader ready now, so the first tap has nothing to wait for
      const warm = new THREE.Mesh(skins.alba.geometry, through); scene.add(warm); renderer.compile(scene, camera); scene.remove(warm);
      alive = true; onReady(parts.length); wake();
    } catch (e) { onFail(e); }
  }, e => onProgress && onProgress(e.loaded / (e.total || 6004016)), onFail);

  return {
    setPins, select(id) { onName(null); region = id && VIEWS[id] ? id : null; hint = null; since = performance.now(); idle = false; zoom = 1; paint(); flyTo(region ? viewOf(region) : home()); wake(); },
    // hovering a choice tints that area and turns the body to face it, without zooming
    hint(id) { if (region || hint === (id || null)) return; hint = id && VIEWS[id] ? id : null; paint(); if (hint) { const v = home().slice(); v[2] = VIEWS[hint].near[2]; flyTo(v, 900); } else { idle = true; flyTo(home(), 900); } wake(); },
    setLayer(l) { onName(null); layer = l; paint(); wake(); },
    // front, back and whole body keep the chosen area lit, and stay slightly side-on so depth reads
    turn(dir) { onName(null);
      idle = false; const v = (region ? viewOf(region) : home()).slice(), H = home(), side = v[2] < 0 ? -1 : 1;
      if (dir === 'whole') { v[0] = H[0]; v[1] = H[1]; v[3] = H[3]; v[4] = 0; } else v[2] = side * (dir === 'back' ? 150 : 30);
      flyTo(v); wake();
    },
    reset() { onName(null); region = null; hint = null; idle = !reduceMotion; zoom = 1; paint(); flyTo(home()); wake(); },
    debug: { parts, camera, controls, renderer, wake, scene, uni }
  };
}
