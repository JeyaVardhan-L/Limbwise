import * as THREE from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";

const root = document.documentElement;
window.limbwise = true;
const motion = root.classList.contains("motion");
const token = (name) => new THREE.Color(getComputedStyle(root).getPropertyValue(name).trim());
const yellow = token("--yellow"), sand = token("--sand"), ink = token("--ink"), charcoal = token("--charcoal");
const loader = new STLLoader();
const cache = new Map();
const load = (url) => {
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url).then((g) => { g.computeVertexNormals(); g.computeBoundingBox(); return g; }));
  return cache.get(url);
};
const material = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, flatShading: true });
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (v, a, b) => clamp((v - a) / (b - a));
const smooth = (v) => v * v * (3 - 2 * v);
const grey = (k) => charcoal.clone().multiplyScalar(k);

/* ---------- page motion: progress bar, band, horizontal steps, reveals ---------- */
const progressBar = document.querySelector(".progress");
const band = document.querySelector(".band p");
const steps = document.querySelector(".steps");
const track = document.querySelector("[data-track]");
/* 0 when a pinned section starts to stick under the nav, 1 when it lets go */
const through = (el) => {
  const r = el.getBoundingClientRect(), pin = el.firstElementChild.offsetHeight;
  return clamp((innerHeight - pin - r.top) / (r.height - pin));
};
function onScroll() {
  progressBar.style.transform = `scaleX(${scrollY / Math.max(1, root.scrollHeight - innerHeight)})`;
  if (!motion) return;
  const r = band.parentElement.getBoundingClientRect();
  if (r.top < innerHeight && r.bottom > 0) band.style.transform = `translateX(${(r.top - innerHeight) * 0.6}px)`;
  track.style.transform = `translateX(${-through(steps) * Math.max(0, track.scrollWidth - root.clientWidth)}px)`;
}
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", onScroll);
onScroll();
const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add("seen"); seen.unobserve(e.target); }
}), { rootMargin: "0px 0px -5%" });
const reveal = (el, i = 0) => { el.dataset.rise = ""; el.style.setProperty("--i", i); seen.observe(el); };
document.querySelectorAll("[data-rise]").forEach((el) => reveal(el));
document.querySelectorAll(".checks li").forEach(reveal);

/* ---------- the story ---------- */
function lights(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(300, -250, 600);
  scene.add(sun);
}

const colourOfPrint = (p) => p.colour === "accent" ? yellow : p.plastic === "TPU" ? grey(3.6) : p.colour === "black" ? grey(4.4) : sand;

/* Lay every printed piece flat, row by row, like a very large print bed. */
function layout(items, width) {
  const gap = 14;
  let x = 0, y = 0, row = 0;
  const places = items.map((it) => {
    const [w, d] = it.size;
    if (x + w > width) { x = 0; y += row + gap; row = 0; }
    const at = [x + w / 2, y + d / 2];
    x += w + gap;
    row = Math.max(row, d);
    return at;
  });
  const height = y + row;
  return { places: places.map(([px, py]) => [px - width / 2, height / 2 - py]), width, height };
}

async function story() {
  const el = document.querySelector("[data-stage]");
  const section = document.querySelector(".story");
  const chapters = [...document.querySelectorAll("[data-chapter]")];
  const eq = document.querySelector(".eq");
  const count = document.querySelector("[data-count]");
  const [walk, prints] = await Promise.all(["walk", "prints"].map((n) => fetch(`assets/data/${n}.json`).then((r) => {
    if (!r.ok) throw new Error(`${n}: ${r.status}`);
    return r.json();
  })));

  const total = walk.parts.length + prints.parts.length;
  const note = document.querySelector("[data-loading]");
  let done = 0;
  const tick = (g) => { note.textContent = `Loading parts ${Math.min(++done, total)}/${total}`; return g; };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  lights(scene);
  const camera = new THREE.PerspectiveCamera(32, 1, 5, 30000);
  camera.up.set(0, 0, 1);

  const floor = new THREE.GridHelper(1600, 32, grey(1.6), grey(1.6));
  scene.fog = new THREE.Fog(ink, 1800, 9000);
  floor.rotation.x = Math.PI / 2;
  scene.add(floor);

  const toneColour = { accent: yellow, light: sand, dark: grey(2.8) };
  const dog = await Promise.all(walk.parts.map(async (p) => {
    const mesh = new THREE.Mesh(await load(p.mesh).then(tick), material(toneColour[p.tone]));
    mesh.scale.setScalar(1);
    return mesh;
  }));
  scene.add(...dog);

  await Promise.all(prints.parts.map((p) => load(p.file).then(tick)));
  const pieces = prints.parts.flatMap((p) => Array.from({ length: p.count }, () => p))
    .sort((a, b) => b.size[1] - a.size[1] || b.size[0] - a.size[0]);
  const pieceMeshes = await Promise.all(pieces.map(async (p, i) => {
    const g = await load(p.file);
    const holder = new THREE.Group();
    const mesh = new THREE.Mesh(g, material(colourOfPrint(p)));
    const b = g.boundingBox;
    mesh.position.set(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2);
    holder.add(mesh);
    const angle = i * 2.39996;
    holder.userData = {
      lift: (b.max.z - b.min.z) / 2,
      from: new THREE.Vector3(Math.cos(angle) * 500, Math.sin(angle) * 500, 250 + (i % 7) * 70),
      spin: [(i % 5) - 2, (i % 3) - 1, (i % 4) - 1.5],
    };
    holder.visible = false;
    return holder;
  }));
  scene.add(...pieceMeshes);
  el.append(renderer.domElement);

  let bed = layout(pieces, 1250), portrait = false;
  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = el;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    portrait = w < h;
    camera.updateProjectionMatrix();
    bed = layout(pieces, portrait ? 620 : 1250);
  }).observe(el);

  eq.replaceChildren(...walk.angles[0].map(() => document.createElement("i")));

  const home = dog.map((_, i) => new THREE.Vector3().fromArray(walk.stand, i * 7));
  const away = [];
  const middle = new THREE.Vector3(0, 0, 150);
  /* direction each piece leaves in when the dog comes apart */
  function explodeDirections() {
    dog.forEach((m, i) => {
      m.position.copy(home[i]);
      m.quaternion.fromArray(walk.stand, i * 7 + 3);
      m.updateMatrixWorld();
      const c = m.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      away[i] = c.sub(middle).multiply(new THREE.Vector3(0.8, 1.5, 1.2)).add(new THREE.Vector3(0, 0, 90));
    });
  }
  explodeDirections();

  const q = new THREE.Quaternion(), pos = new THREE.Vector3();
  let shown = 0, before = 0, onScreen = true, lastCount = -1;
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(section);

  function view(azimuth, elevation, distance, target) {
    const a = azimuth * Math.PI / 180, e = elevation * Math.PI / 180;
    camera.position.set(Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)).multiplyScalar(distance).add(target);
    camera.lookAt(target);
  }

  renderer.setAnimationLoop((time) => {
    if (!onScreen) return;
    const target = motion ? through(section) : 0;
    shown += (target - shown) * (motion ? 1 - Math.exp(-(time - before) / 120) : 1);
    before = time;
    const p = shown;

    const apart = smooth(span(p, 0.18, 0.32)) * (1 - smooth(span(p, 0.42, 0.5)));
    const sheet = smooth(span(p, 0.46, 0.64)) * (1 - smooth(span(p, 0.74, 0.84)));
    const gone = smooth(span(p, 0.46, 0.54)) * (1 - smooth(span(p, 0.76, 0.84)));
    const walking = motion ? (p < 0.16 ? 1 - smooth(span(p, 0.1, 0.16)) : smooth(span(p, 0.84, 0.9))) : 0;
    const frame = Math.floor(time / 1000 * walk.fps) % walk.frames.length;
    const values = walk.frames[frame];

    dog.forEach((m, i) => {
      const o = i * 7;
      m.position.copy(home[i]);
      m.quaternion.fromArray(walk.stand, o + 3);
      if (walking > 0) {
        m.position.lerp(pos.fromArray(values, o), walking);
        m.quaternion.slerp(q.fromArray(values, o + 3), walking);
      }
      m.position.addScaledVector(away[i], apart);
      m.scale.setScalar(Math.max(0.001, 1 - gone));
      m.visible = gone < 0.999;
    });

    let landed = 0;
    pieceMeshes.forEach((h, i) => {
      const t = smooth(clamp(sheet * 1.7 - (i / pieceMeshes.length) * 0.7));
      h.visible = t > 0.001;
      if (t > 0.98) landed++;
      const u = h.userData;
      h.position.set(bed.places[i][0], bed.places[i][1], u.lift).lerp(u.from, 1 - t);
      h.rotation.set(u.spin[0] * (1 - t), u.spin[1] * (1 - t), u.spin[2] * (1 - t));
      h.scale.setScalar(Math.max(0.001, clamp(t * 2)));
    });
    if (landed !== lastCount) {
      lastCount = landed;
      count.textContent = p > 0.62 && p < 0.76 ? pieceMeshes.length : landed;
    }

    floor.position.x = walking > 0.5 ? -((time / 1000 * walk.mm_s) % 100) : 0;

    /* camera: front quarter, orbit while apart, overhead for the bed, side for the walk */
    const tall = portrait ? 1.9 : 1;
    const orbit = -52 + 100 * smooth(span(p, 0.12, 0.46));
    const top = smooth(span(p, 0.44, 0.58)) * (1 - smooth(span(p, 0.74, 0.86)));
    const end = smooth(span(p, 0.8, 0.95));
    const azimuth = THREE.MathUtils.lerp(THREE.MathUtils.lerp(orbit, -90, top), -68, end);
    const elevation = THREE.MathUtils.lerp(16 + 8 * apart, 74, top);
    const near = portrait ? 1050 : 1150;
    const fit = Math.max(bed.width / camera.aspect, bed.height * (portrait ? 1.15 : 1.7)) / (2 * Math.tan(16 * Math.PI / 180)) * 1.12;
    const distance = THREE.MathUtils.lerp(near * (portrait ? 1.8 : tall) * (1 + 0.75 * apart), fit, top);
    const look = new THREE.Vector3(portrait ? 0 : -170 * (1 - apart) * (1 - top), 0, (portrait ? 130 : 175) + 20 * apart).lerp(new THREE.Vector3(0, portrait ? -120 : -150, 0), top);
    view(azimuth, elevation, distance, look);

    const chapter = p < 0.16 ? 0 : p < 0.45 ? 1 : p < 0.78 ? 2 : 3;
    chapters.forEach((c, i) => c.classList.toggle("on", i === chapter));
    document.querySelector(".pin .wordmark").style.opacity = 1 - smooth(span(p, 0.08, 0.2));

    const angles = walking > 0.5 ? walk.angles[frame] : walk.angles[0];
    for (let i = 0; i < eq.children.length; i++) {
      eq.children[i].style.clipPath = `inset(${(4 - Math.ceil(clamp(0.1 + Math.abs(angles[i]) / 40) * 4)) * 25}% 0 0 0)`;
    }
    renderer.render(scene, camera);
    if (!el.classList.contains("ready")) { el.classList.add("ready"); el.querySelector("img").remove(); }
  });
}

/* ---------- the print file cards, each with its own picture ---------- */
async function cards() {
  const list = document.querySelector("[data-cards]");
  const { parts } = await fetch("assets/data/prints.json").then((r) => r.json());
  parts.sort((a, b) => Number(!a.name.startsWith("TEST")) - Number(!b.name.startsWith("TEST")) || a.name.localeCompare(b.name));
  const items = parts.map((p) => {
    const li = document.createElement("li");
    li.dataset.plastic = p.plastic;
    li.dataset.first = String(p.name.startsWith("TEST") || p.name === "horn jig");
    const name = p.name.replace("TEST FIRST", "Test:");
    li.innerHTML = `<a href="${p.file}" download><img alt="" width="400" height="300"><h3></h3>
      <span><em>${p.count}&times;</em> ${p.plastic}, ${p.walls} walls, ${p.infill}%</span><span>${p.size.join(" x ")} mm</span></a>`;
    li.querySelector("h3").textContent = name[0].toUpperCase() + name.slice(1);
    list.append(li);
    reveal(li, parts.indexOf(p) % 5);
    return li;
  });
  const filters = document.querySelectorAll("[data-filter]");
  filters.forEach((b) => b.addEventListener("click", () => {
    filters.forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
    const want = b.dataset.filter;
    items.forEach((li) => { li.hidden = !(want === "all" || li.dataset.plastic === want || (want === "first" && li.dataset.first === "true")); });
  }));

  const draw = async () => {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(400, 300, false);
    const camera = new THREE.PerspectiveCamera(30, 4 / 3, 1, 5000);
    camera.up.set(0, 0, 1);
    for (const [i, p] of parts.entries()) {
      const g = await load(p.file);
      const scene = new THREE.Scene();
      lights(scene);
      scene.add(new THREE.Mesh(g, material(colourOfPrint(p))));
      g.computeBoundingSphere();
      const { center, radius } = g.boundingSphere;
      camera.position.set(0.6, -0.65, 0.55).normalize().multiplyScalar(radius * 3.6).add(center);
      camera.lookAt(center);
      renderer.render(scene, camera);
      items[i].querySelector("img").src = renderer.domElement.toDataURL();
      await new Promise(requestAnimationFrame);
    }
    renderer.dispose();
    renderer.forceContextLoss();
  };
  const near = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    near.disconnect();
    draw().catch(console.error);
    onScroll();
  }, { rootMargin: "600px" });
  near.observe(list);
}

story().catch((error) => {
  console.error(error);
  root.classList.remove("motion");
  chaptersFallback();
});
function chaptersFallback() { document.querySelectorAll("[data-chapter]").forEach((c) => c.classList.add("on")); }
cards().catch(console.error);
