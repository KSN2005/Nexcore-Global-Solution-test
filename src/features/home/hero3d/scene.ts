/**
 * NexCore hero 3D scene: the official infinity-growth mark, extruded from the
 * logo's exact outlines, with orbit rings, ₹/$ coins and a field of data points.
 * Framework-free so the website (React) and the hosted preview mount the same code.
 * Matte materials only; no glow. Pauses off-screen; renders one still frame for
 * reduced motion.
 */
import * as THREE from "three";
import MARK from "./mark.json";

const OLIVE = 0x3c4a2a, SAGE = 0xa3ab84, IVORY = 0xf8f5ec;

export type Hero3D = { destroy(): void };

function coinTexture(symbol: string) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#A3AB84"; g.beginPath(); g.arc(64, 64, 64, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#3C4A2A"; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#151B10"; g.font = "bold 72px Inter, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(symbol, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function mountHero3D(container: HTMLElement): Hero3D | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch {
    return null; // no WebGL: the static fallback in the markup stays visible
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  renderer.domElement.setAttribute("aria-hidden", "true");
  container.appendChild(renderer.domElement);
  container.dataset.webgl = "on";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 10, 4000);
  camera.position.set(0, 0, 900);

  scene.add(new THREE.AmbientLight(IVORY, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-300, 420, 600); scene.add(key);
  const fill = new THREE.DirectionalLight(SAGE, 0.9); fill.position.set(500, -200, 300); scene.add(fill);

  const world = new THREE.Group(); scene.add(world);

  // ---- the mark, extruded from the official outlines (local units, y down)
  const mark = new THREE.Group();
  const S = 2.0;
  const faces = { G: new THREE.MeshStandardMaterial({ color: OLIVE, roughness: 0.55, metalness: 0.12 }),
                  N: new THREE.MeshStandardMaterial({ color: SAGE, roughness: 0.6, metalness: 0.08 }) };
  const sides = { G: new THREE.MeshStandardMaterial({ color: 0x46552f, roughness: 0.7 }),
                  N: new THREE.MeshStandardMaterial({ color: 0x858c6a, roughness: 0.7 }) };
  for (const p of MARK as { c: "G" | "N"; z: number; pts: number[][] }[]) {
    const shape = new THREE.Shape(p.pts.map(([x, y]) => new THREE.Vector2(x * S, -y * S)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 26, bevelEnabled: true, bevelThickness: 3, bevelSize: 1.6, bevelSegments: 2, curveSegments: 4 });
    geo.translate(0, 0, -13);
    const m = new THREE.Mesh(geo, [faces[p.c], sides[p.c]]);
    m.position.z = p.z ? 16 : 0; // the arrow sits in front of the loops
    mark.add(m);
  }
  const box = new THREE.Box3().setFromObject(mark); const ctr = box.getCenter(new THREE.Vector3());
  mark.children.forEach((c) => c.position.sub(new THREE.Vector3(ctr.x, ctr.y, 0)));
  world.add(mark);

  // ---- orbit rings
  const ringMat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(330, 1.3, 8, 160), ringMat(SAGE, 0.45));
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(385, 0.9, 8, 160), ringMat(OLIVE, 0.6));
  ring1.rotation.set(1.18, 0.12, 0); ring2.rotation.set(1.32, -0.35, 0.4);
  world.add(ring1, ring2);
  // tick marks around ring2, like an instrument dial
  const ticks = new THREE.Group();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2, long = i % 6 === 0;
    const t = new THREE.Mesh(new THREE.BoxGeometry(long ? 14 : 7, 1.4, 1.4), ringMat(SAGE, long ? 0.6 : 0.3));
    t.position.set(Math.cos(a) * 410, Math.sin(a) * 410, 0); t.rotation.z = a; ticks.add(t);
  }
  ticks.rotation.copy(ring2.rotation); world.add(ticks);

  // ---- ₹ and $ coins on the inner orbit
  const coinGeo = new THREE.CylinderGeometry(22, 22, 5, 40);
  const edge = new THREE.MeshStandardMaterial({ color: OLIVE, roughness: 0.5 });
  const coins: { mesh: THREE.Mesh; a: number; speed: number }[] = [];
  const texR = coinTexture("₹"), texD = coinTexture("$");
  for (let i = 0; i < 8; i++) {
    const face = new THREE.MeshStandardMaterial({ map: i % 2 ? texD : texR, roughness: 0.45, metalness: 0.1 });
    const mesh = new THREE.Mesh(coinGeo, [edge, face, face]);
    mesh.rotation.x = Math.PI / 2;
    const holder = new THREE.Group(); holder.add(mesh); holder.rotation.copy(ring1.rotation);
    world.add(holder);
    coins.push({ mesh, a: (i / 8) * Math.PI * 2, speed: 0.12 + (i % 3) * 0.015 });
  }

  // ---- data points
  const N = 420, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = 260 + Math.random() * 520, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th); pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.6; pos[i * 3 + 2] = r * Math.cos(ph) * 0.5;
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(pg, new THREE.PointsMaterial({ color: SAGE, size: 3, sizeAttenuation: true, transparent: true, opacity: 0.55 }));
  world.add(points);

  // ---- sizing
  const resize = () => {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // keep the whole composition in frame on narrow screens
    camera.position.z = w / h < 1 ? 1350 : w / h < 1.3 ? 1150 : 1040;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(container); resize();

  // ---- pointer parallax
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  const onMove = (e: PointerEvent) => {
    const r = container.getBoundingClientRect();
    target.x = ((e.clientX - r.left) / r.width - 0.5) * 2; target.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
  };
  window.addEventListener("pointermove", onMove, { passive: true });

  // ---- loop
  let visible = true, raf = 0; const t0 = performance.now();
  const frame = (now: number) => {
    const t = reduced ? 2.2 : (now - t0) / 1000;
    const intro = Math.min(1, t / 1.6), ease = 1 - Math.pow(1 - intro, 3);
    cur.x += (target.x - cur.x) * 0.05; cur.y += (target.y - cur.y) * 0.05;
    mark.rotation.y = (1 - ease) * -1.1 + Math.sin(t * 0.35) * 0.42 + cur.x * 0.22;
    mark.rotation.x = -0.1 + Math.sin(t * 0.5) * 0.05 + cur.y * 0.12;
    mark.position.y = 40 + Math.sin(t * 0.8) * 6;
    mark.scale.setScalar(0.86 + 0.14 * ease);
    world.rotation.y = cur.x * 0.06; world.rotation.x = cur.y * 0.04;
    ring1.rotation.z = t * 0.08; ring2.rotation.z = -t * 0.05; ticks.rotation.z = -t * 0.05;
    coins.forEach((c) => {
      const a = c.a + t * c.speed;
      c.mesh.position.set(Math.cos(a) * 330, Math.sin(a) * 330, 0);
      c.mesh.rotation.z = t * 1.2 + c.a;
    });
    points.rotation.y = t * 0.02;
    renderer.render(scene, camera);
    if (!reduced && visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const start = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }, { threshold: 0.01 });
  io.observe(container);
  const onVis = () => { if (!document.hidden && visible) start(); };
  document.addEventListener("visibilitychange", onVis);
  start();

  return {
    destroy() {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
      window.removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", onVis);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((mt) => mt.dispose());
      });
      texR.dispose(); texD.dispose(); renderer.dispose(); renderer.domElement.remove();
      delete container.dataset.webgl;
    },
  };
}
