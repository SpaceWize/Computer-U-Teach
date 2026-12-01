// The front-page laptop: a brick laptop, modelled like one built from a set, that assembles itself from
// the inside out and then switches on to read "TECH REPAIRS HERE".
//
// Like a real set model: a thin light grey body of plates and bricks, finished with smooth tiles on top,
// dark key tiles (a few in red, yellow and blue), a raised trackpad tile, two hinges, ports on the sides,
// and a slim lid with a light grey frame round a screen made of dark tiles.
//
// Order of the build, inside to outside: the bottom plates, the parts that live inside (motherboard,
// processor, memory, battery), the walls, the top deck, the keys, the back of the lid, its frame and
// screen tiles, two USB sticks beside it, and last the screen lights up.
//
//   const laptop = startLaptop(container, { reduced });   // null if the browser has no WebGL
//   laptop.stop();
import * as THREE from 'three';

const C = {
  bottom: '#a7abb1', body: '#c9ccd1', deck: '#d5d8dc', trim: '#b9bdc3', hinge: '#8a9099',
  keyPlate: '#3a3f47', key: '#2b2f38', keyRed: '#e3262e', keyYellow: '#ffd23f', keyBlue: '#2c6fd1', pad: '#e2e5e8',
  screen: '#273149', port: '#202329', board: '#1f9d4a', silver: '#c9ced6', chip: '#1b1d22', battery: '#2c6fd1',
  usb: '#e3262e', usbTip: '#9aa1ab'
};
/* When each layer starts and how long its pieces take to arrive, in seconds. */
const LAYER = {
  bottom: [0, 0.7], parts: [0.6, 1.0], walls: [1.6, 1.1], deck: [2.6, 0.8], keys: [3.3, 1.0],
  lid: [4.3, 0.8], frame: [5.0, 1.0], extras: [5.9, 0.4]
};
const BRICK_TIME = 0.5, DROP = 14;
const SCREEN_ON = 6.4, TEXT_IN = 6.7, TEXT_TIME = 0.6, END = TEXT_IN + TEXT_TIME;
const STUD_H = 0.34;                                   // a little under a plate, so studs hide inside the tiles above

export function startLaptop(container, { reduced = false } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = 'laptop-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);

  const scene = new THREE.Scene(), root = new THREE.Group();
  scene.add(root);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 600);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b7280, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.45); key.position.set(-25, 55, 45); scene.add(key);
  const fill = new THREE.DirectionalLight(0xe6eeff, 0.55); fill.position.set(40, 20, 25); scene.add(fill);

  /* ---------- the pieces ----------
     A piece is a box sized in studs (a brick is 1.2 tall, a plate or tile 0.4), with a stud on every square
     of its top unless it is a tile. Pieces sit in a frame: the base of the laptop, or its lid, which stands
     open at 110 degrees from a hinge along the back edge. In the lid's frame "up" is the way the screen faces. */
  const bricks = [];
  const base = new THREE.Matrix4();
  const lid = new THREE.Matrix4().makeTranslation(0, 2, -5.6).multiply(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0.342, 0.94), new THREE.Vector3(0, -0.94, 0.342)));
  const NO_TURN = new THREE.Quaternion();
  let layer = 'bottom';
  function add(frame, cx, cy, cz, sx, sy, sz, color, { studs = true, gap = 0.06 } = {}) {
    const b = { frame, layer, color, stud: [],
      local: new THREE.Matrix4().compose(new THREE.Vector3(cx, cy, cz), NO_TURN, new THREE.Vector3(sx - gap, sy, sz - gap)) };
    if (studs) for (let i = 0; i < Math.round(sx); i++) for (let k = 0; k < Math.round(sz); k++)
      b.stud.push(new THREE.Matrix4().compose(new THREE.Vector3(cx - sx / 2 + i + 0.5, cy + sy / 2 + STUD_H / 2, cz - sz / 2 + k + 0.5),
        NO_TURN, new THREE.Vector3(0.6, STUD_H, 0.6)));
    bricks.push(b);
  }
  // Placed by the bottom of the piece rather than its middle.
  const at = (frame, x, bottom, z, sx, sy, sz, color, opts) => add(frame, x, bottom + sy / 2, z, sx, sy, sz, color, opts);
  const tile = { studs: false };
  // Lengths along a run, `step` studs each, starting part way in on alternate rows so joints don't line up.
  function runs(a, b, step, offset) {
    const out = [];
    let s = a;
    if (offset && b - a > step) { const first = Math.min(b, a + Math.ceil(step / 2)); out.push([a, first]); s = first; }
    while (s < b - 1e-6) { const e = Math.min(b, s + step); out.push([s, e]); s = e; }
    return out;
  }
  // A rectangle covered in tiles (or plates), in rows `depth` deep, each row made of pieces `step` long.
  function cover(frame, x0, x1, z0, z1, bottom, h, color, { step = 4, depth = 2, opts = tile } = {}) {
    let row = 0;
    for (let z = z0; z < z1 - 1e-6; z += depth, row++) {
      const ze = Math.min(z1, z + depth);
      for (const [s, e] of runs(x0, x1, step, row % 2)) at(frame, (s + e) / 2, bottom, (z + ze) / 2, e - s, h, ze - z, color, opts);
    }
  }

  /* The body is 17 studs wide and 12 deep: x from -8.5 to 8.5, z from -6 (the hinge side) to 6. */
  // 1. Bottom plates.
  cover(base, -8.5, 8.5, -6, 6, 0, 0.4, C.bottom, { step: 6, depth: 4, opts: {} });

  // 2. The parts inside: motherboard, processor, memory, chips, and the battery.
  layer = 'parts';
  at(base, -2.5, 0.4, -1.5, 9, 0.4, 6, C.board);
  at(base, -3, 0.8, -1.5, 2, 0.4, 2, C.silver);
  at(base, 0.5, 0.8, -2.5, 1, 0.4, 3, C.chip);
  at(base, 1.5, 0.8, -2.5, 1, 0.4, 3, C.chip);
  at(base, -6, 0.8, -3, 1, 0.4, 1, C.chip);
  at(base, -6, 0.8, 0, 1, 0.4, 1, C.chip);
  at(base, 5, 0.4, -1, 4, 0.8, 8, C.battery);

  // 3. The walls round the edge: one brick high, so the body is thin.
  layer = 'walls';
  for (const [s, e] of runs(-8.5, 8.5, 4, 0)) { at(base, (s + e) / 2, 0.4, -5.5, e - s, 1.2, 1, C.body); at(base, (s + e) / 2, 0.4, 5.5, e - s, 1.2, 1, C.body); }
  for (const [s, e] of runs(-5, 5, 4, 1)) { at(base, -8, 0.4, (s + e) / 2, 1, 1.2, e - s, C.body); at(base, 8, 0.4, (s + e) / 2, 1, 1.2, e - s, C.body); }

  // 4. The top deck: smooth tiles all round, with a dark plate where the keyboard goes.
  layer = 'deck';
  at(base, 0, 1.6, -2, 15, 0.4, 6, C.keyPlate, tile);            // keyboard bed: x -7.5..7.5, z -5..1
  cover(base, -8.5, 8.5, -6, -5, 1.6, 0.4, C.deck, { step: 5, depth: 1 });
  cover(base, -8.5, -7.5, -5, 1, 1.6, 0.4, C.deck, { step: 1, depth: 3 });
  cover(base, 7.5, 8.5, -5, 1, 1.6, 0.4, C.deck, { step: 1, depth: 3 });
  cover(base, -8.5, 8.5, 1, 6, 1.6, 0.4, C.deck, { step: 5, depth: 2 });

  // 5. Keys: dark tiles with small gaps, a long space bar, and a few in red, yellow and blue.
  layer = 'keys';
  const ROWS = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
    [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
    [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3],
    [1, 1, 1, 7, 1, 1, 1, 1, 1]
  ];
  const ACCENT = { '0,0': C.keyRed, '1,4': C.keyYellow, '2,9': C.keyBlue, '3,12': C.keyRed, '4,6': C.keyBlue, '5,1': C.keyYellow };
  ROWS.forEach((widths, r) => {
    let x = -7.5;
    widths.forEach((w, k) => {
      at(base, x + w / 2, 2.0, -4.5 + r, w, 0.3, 1, ACCENT[r + ',' + k] || C.key, { studs: false, gap: 0.14 });
      x += w;
    });
  });
  at(base, 0, 2.0, 3.5, 6, 0.14, 3, C.pad, { studs: false, gap: 0.02 });      // trackpad
  for (const x of [-6, 6]) at(base, x, 2.0, -5.5, 2, 0.5, 1, C.hinge, tile);  // hinges
  // Ports along the sides: thin dark slots set into the walls.
  for (const z of [0.8, 2, 3.2]) add(base, 8.52, 1.0, z, 0.05, 0.3, 0.8, C.port, { studs: false, gap: 0 });
  for (const z of [1.4, 2.6]) add(base, -8.52, 1.0, z, 0.05, 0.3, 0.8, C.port, { studs: false, gap: 0 });

  // 6. The back of the lid: plates, built up from the hinge. The lid is 17 wide and 11 tall: x -8.5..8.5, z 0..-11.
  layer = 'lid';
  cover(lid, -8.5, 8.5, -11, 0, -0.8, 0.4, C.trim, { step: 6, depth: 4 });

  // 7. The front of the lid: a light grey frame of tiles, and the screen of dark tiles inside it.
  layer = 'frame';
  cover(lid, -8.5, 8.5, -1, 0, -0.4, 0.4, C.deck, { step: 6, depth: 1 });
  cover(lid, -8.5, 8.5, -11, -10, -0.4, 0.4, C.deck, { step: 6, depth: 1 });
  cover(lid, -8.5, -7.5, -10, -1, -0.4, 0.4, C.deck, { step: 1, depth: 3 });
  cover(lid, 7.5, 8.5, -10, -1, -0.4, 0.4, C.deck, { step: 1, depth: 3 });
  for (let i = 0; i < 15; i++) for (const [z0, z1] of [[-10, -7], [-7, -4], [-4, -1]])
    at(lid, -7 + i, -0.4, (z0 + z1) / 2, 1, 0.4, 3, C.screen, { studs: false, gap: 0.04 });
  add(lid, 0, 0.03, -10.5, 0.5, 0.06, 0.5, C.port, { studs: false, gap: 0 });  // camera

  // 8. Two USB sticks on the desk beside it.
  layer = 'extras';
  at(base, -12, 0, 3, 2, 0.8, 1, C.usb);
  at(base, -10.6, 0.2, 3, 0.8, 0.4, 0.6, C.usbTip, tile);
  at(base, -13, 0, 0.5, 2, 0.8, 1, C.usb);
  at(base, -11.6, 0.2, 0.5, 0.8, 0.4, 0.6, C.usbTip, tile);

  /* Each layer's pieces arrive one after another across the layer's time. */
  const byLayer = {};
  for (const b of bricks) (byLayer[b.layer] ||= []).push(b);
  for (const [name, list] of Object.entries(byLayer)) {
    const [start, length] = LAYER[name];
    list.forEach((b, k) => { b.t0 = start + (k / list.length) * length; });
  }

  /* ---------- the meshes: one for every piece's body, one for every stud ---------- */
  let bodyCount = 0, studCount = 0;
  for (const b of bricks) { b.i = bodyCount++; b.si = b.stud.map(() => studCount++); }
  const material = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0 });
  const boxGeo = new THREE.BoxGeometry(1, 1, 1), studGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
  const bodies = new THREE.InstancedMesh(boxGeo, material, bodyCount);
  const studs = new THREE.InstancedMesh(studGeo, material, Math.max(1, studCount));
  const colour = new THREE.Color();
  for (const b of bricks) {
    colour.set(b.color);
    bodies.setColorAt(b.i, colour);
    for (const k of b.si) studs.setColorAt(k, colour);
  }
  for (const m of [bodies, studs]) { m.instanceColor.needsUpdate = true; m.frustumCulled = false; root.add(m); }

  /* A soft shadow on the desk under the laptop. */
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 128;
  const sg = shadowCanvas.getContext('2d'), shade = sg.createRadialGradient(64, 64, 4, 64, 64, 58);
  shade.addColorStop(0, 'rgba(20,30,45,.32)'); shade.addColorStop(1, 'rgba(20,30,45,0)');
  sg.fillStyle = shade; sg.fillRect(0, 0, 128, 128);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  const shadowGeo = new THREE.PlaneGeometry(30, 19);
  const shadow = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(-1.5, -0.02, 0);
  root.add(shadow);

  /* ---------- the screen: dark tiles at first, then it lights up, still showing the tile joins ---------- */
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 1020; screenCanvas.height = 612;               // the same shape as the screen, 15 by 9
  function drawScreen() {
    const g = screenCanvas.getContext('2d'), W = screenCanvas.width, H = screenCanvas.height;
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#16467e'); sky.addColorStop(1, '#0b2547');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // A light strip along the bottom with four coloured squares, like icons on a taskbar.
    const bar = H / 3 * 0.34;
    g.fillStyle = '#e6e9ec'; g.fillRect(0, H - bar, W, bar);
    ['#e3262e', '#ffd23f', '#2c6fd1', '#1f9d4a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(W / 2 - 2 * 68 + i * 68 + 10, H - bar + 12, bar - 24, bar - 24); });
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff'; g.font = '400 100px "Archivo Black", Impact, sans-serif';
    g.fillText('TECH REPAIRS', W / 2, 185);
    g.fillStyle = '#fff200'; g.font = '400 200px "Archivo Black", Impact, sans-serif';
    g.fillText('HERE', W / 2, 365);
    // The joins between the screen tiles: 15 across, 3 down.
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3;
    for (let i = 1; i < 15; i++) { g.beginPath(); g.moveTo(i * W / 15, 0); g.lineTo(i * W / 15, H); g.stroke(); }
    for (let j = 1; j < 3; j++) { g.beginPath(); g.moveTo(0, j * H / 3); g.lineTo(W, j * H / 3); g.stroke(); }
  }
  drawScreen();
  const screenTexture = new THREE.CanvasTexture(screenCanvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  screenTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (document.fonts) document.fonts.load('100px "Archivo Black"').then(() => { drawScreen(); screenTexture.needsUpdate = true; }).catch(() => {});
  const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const screenGeo = new THREE.PlaneGeometry(15, 9);
  const screenMaterial = new THREE.MeshBasicMaterial({ map: screenTexture, transparent: true, opacity: 0, toneMapped: false });
  const screen = new THREE.Mesh(screenGeo, screenMaterial);
  screen.matrixAutoUpdate = false;
  screen.matrix.multiplyMatrices(lid, new THREE.Matrix4().compose(new THREE.Vector3(0, 0.015, -5.5), flat, new THREE.Vector3(1, 1, 1)));
  screen.visible = false;
  root.add(screen);

  /* ---------- placing everything at a moment in the build ---------- */
  const lift = new THREE.Matrix4(), framed = new THREE.Matrix4(), m = new THREE.Matrix4(), hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const easeOut = p => 1 - Math.pow(1 - p, 3);
  function place(t) {
    for (const b of bricks) {
      const p = Math.min(1, (t - b.t0) / BRICK_TIME);
      if (p <= 0) {
        bodies.setMatrixAt(b.i, hidden);
        for (const k of b.si) studs.setMatrixAt(k, hidden);
        continue;
      }
      lift.makeTranslation(0, DROP * (1 - easeOut(p)), 0);
      framed.multiplyMatrices(lift, b.frame);
      bodies.setMatrixAt(b.i, m.multiplyMatrices(framed, b.local));
      b.stud.forEach((s, q) => studs.setMatrixAt(b.si[q], m.multiplyMatrices(framed, s)));
    }
    bodies.instanceMatrix.needsUpdate = true; studs.instanceMatrix.needsUpdate = true;
    const glow = Math.max(0, Math.min(1, (t - TEXT_IN) / TEXT_TIME));
    screenMaterial.opacity = glow;
    screen.visible = t >= SCREEN_ON && glow > 0;
    shadow.material.opacity = Math.min(1, t / 1.2);
  }

  let raf = 0, started = 0, done = false, onScreen = true;

  /* ---------- camera: from the front and a little to the left, far enough back that it all fits ---------- */
  function fit() {
    const w = container.clientWidth || 600, h = container.clientHeight || 400;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(11 / halfTan, 14.5 / (halfTan * camera.aspect));
    camera.position.set(-d * 0.28, 5 + d * 0.4, -2 + d * 0.92);
    camera.lookAt(-0.8, 5.4, -2);
    camera.updateProjectionMatrix();
  }
  fit();
  const resizer = new ResizeObserver(() => { fit(); if (reduced || done) renderer.render(scene, camera); });
  resizer.observe(container);

  /* ---------- running: build once, then turn gently while it is on screen ---------- */
  function tick(now) {
    raf = 0;
    if (!started) started = now;
    const t = (now - started) / 1000;
    if (!done) { place(t); if (t > END + BRICK_TIME) { place(END + 5); done = true; } }
    root.rotation.y = done ? Math.sin((t - END) * 0.3) * 0.35 : 0;
    renderer.render(scene, camera);
    if (onScreen) raf = requestAnimationFrame(tick);
  }
  const watcher = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (onScreen && !reduced && !raf) raf = requestAnimationFrame(tick);
  });
  if (reduced) { place(END + 5); done = true; renderer.render(scene, camera); }
  else watcher.observe(container);

  return {
    stop() {
      cancelAnimationFrame(raf); watcher.disconnect(); resizer.disconnect();
      boxGeo.dispose(); studGeo.dispose(); screenGeo.dispose(); shadowGeo.dispose(); material.dispose();
      screenTexture.dispose(); screenMaterial.dispose(); shadowTexture.dispose(); shadow.material.dispose();
      renderer.dispose(); canvas.remove();
    }
  };
}
