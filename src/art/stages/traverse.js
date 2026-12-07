// Traversal prototype renderer (A-05). Side view, monochrome noir (art bible v2): the world is black silhouette
// against layered grey fog; the only bright thing is the light of the exit. Original art: a small cloaked
// figure drawn from simple shapes.

import { grey, NOIR } from '../palette.js';
import { createNoise2D, fbm } from '../../engine/noise.js';
import { createRng } from '../../engine/rng.js';

const GROUND_Y = 0.74;        // screen height fraction where y=0 sits
const noise = createNoise2D(createRng(0x7a5));
let camX = null;

export function drawStage(ctx, state, view, time) {
  const { w, h, dpr } = view;
  const { level, hero, block } = state;
  const scale = cameraScale(w, h, level.viewW);   // pixels per metre (portrait zooms in, see cameraScale)
  const visW = w / scale;                          // metres visible across
  const targetCam = Math.max(0, Math.min(level.w - visW, hero.x - visW * 0.4));
  camX = camX === null ? targetCam : camX + (targetCam - camX) * 0.08; // smooth follow
  const sx = (x) => (x - camX) * scale;
  const sy = (y) => h * GROUND_Y - y * scale;

  // ---- Sky: layered fog, lighter toward the horizon ----------------------------------
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, grey(0.08));
  sky.addColorStop(0.62, grey(0.31));   // A-12: horizon fog lifted so the silhouette reads (Instinct, #14)
  sky.addColorStop(1, grey(0.1));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Exit glow bleeds into the fog, growing as you approach and flooding on arrival
  const ex = level.exit;
  const exCx = sx(ex.x + ex.w / 2);
  const exCy = sy(ex.y + ex.h * 0.5);
  const near = Math.max(0, 1 - Math.abs(hero.x - ex.x) / 18);
  const glowR = scale * (4 + 6 * near + 30 * (state.resolve || 0));
  const glow = ctx.createRadialGradient(exCx, exCy, 0, exCx, exCy, glowR);
  glow.addColorStop(0, grey(NOIR.divine, 0.55 + 0.4 * (state.resolve || 0)));
  glow.addColorStop(1, grey(NOIR.divine, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // ---- Parallax hills (two layers of silhouette) ---------------------------------------
  hills(ctx, w, h, camX * scale * 0.25, 0.5, grey(0.2), scale, 0.02, 3.2);
  hills(ctx, w, h, camX * scale * 0.5, 0.6, grey(0.14), scale, 0.035, 2.2);

  // A-12: a faint halo of fog light behind the figure (drawn before the ground, so it never lights the floor), so the silhouette separates from the dark hills
  const hcx = sx(hero.x + hero.w / 2), hcy = sy(hero.y + hero.h * 0.55);
  const halo = ctx.createRadialGradient(hcx, hcy, 0, hcx, hcy, scale * 1.4);
  halo.addColorStop(0, grey(0.5, 0.22));
  halo.addColorStop(1, grey(0.5, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(hcx - scale * 1.5, hcy - scale * 1.5, scale * 3, scale * 3);
  // ---- Solid world ----------------------------------------------------------------
  ctx.fillStyle = grey(0.025);
  for (const s of level.solids) ctx.fillRect(sx(s.x), sy(s.y + s.h), s.w * scale, s.h * scale);
  // A faint rim of light along walkable tops
  ctx.fillStyle = grey(0.32, 0.5);
  for (const s of level.solids) if (s.w > 2) ctx.fillRect(sx(s.x), sy(s.y + s.h), s.w * scale, Math.max(1, dpr));

  // ---- The exit: a slit of pure light ---------------------------------------------------
  ctx.fillStyle = grey(NOIR.divine, 0.9);
  ctx.fillRect(sx(ex.x + ex.w * 0.35), sy(ex.y + ex.h), ex.w * 0.3 * scale, ex.h * scale);

  // ---- The stone block ----------------------------------------------------------------
  const bx = sx(block.x);
  const by = sy(block.y + block.h);
  ctx.fillStyle = grey(0.06);
  ctx.fillRect(bx, by, block.w * scale, block.h * scale);
  ctx.strokeStyle = grey(0.28, 0.6);
  ctx.lineWidth = Math.max(1, dpr);
  ctx.strokeRect(bx + 0.5, by + 0.5, block.w * scale - 1, block.h * scale - 1);
  ctx.beginPath(); // a carved crack
  ctx.moveTo(bx + block.w * scale * 0.3, by);
  ctx.lineTo(bx + block.w * scale * 0.45, by + block.h * scale * 0.5);
  ctx.lineTo(bx + block.w * scale * 0.35, by + block.h * scale);
  ctx.stroke();

  // ---- The hero: a small cloaked figure ---------------------------------------------
  drawHero(ctx, hero, sx(hero.x), sy(hero.y), scale, time, near);

  // ---- Foreground fog band ---------------------------------------------------------------
  const fog = ctx.createLinearGradient(0, h * 0.78, 0, h);
  fog.addColorStop(0, grey(0.02, 0));
  fog.addColorStop(1, grey(0.02, 0.9));
  ctx.fillStyle = fog;
  ctx.fillRect(0, h * 0.78, w, h * 0.22);

  // Arrival: everything whitens
  if (state.resolve > 0) {
    ctx.fillStyle = grey(NOIR.divine, Math.min(0.85, state.resolve * 0.9));
    ctx.fillRect(0, 0, w, h);
  }
}

// A-13 · Character: the shadow of a young boy. Owner-confirmed directly to the Brain on 2026-12-07 (D-16):
// "make him a real human shadow of a child, a boy". Builds on the A-11 profile silhouette with child proportions:
// a large round head (≈ 1/5.4 of the height; an adult is ≈ 1/7.5), a small face (button nose, round cheek, soft chin),
// short tousled hair, a short thin neck, a short torso with a small belly and straight back, slender shorter limbs,
// and a T-shirt sleeve, shorts and sneakers that read in silhouette. Kid-like bounce in the walk.
// Physics box, collision, input, events and audio are unchanged.
const NEAR = 0.012;  // near-side limbs and body (silhouette black)
const FAR = 0.085;   // far-side limbs: one step lighter so they separate from the body

export function drawHero(ctx, hero, x, y, scale, time, lightNear) {
  const H = hero.h * scale;
  const W = hero.w * scale;
  const air = !hero.grounded;
  const pushing = !!hero.pushing && !air;
  const moving = Math.abs(hero.vx || 0) > 0.05 && !air;
  const p = hero.walk || 0;
  const breathe = moving || air ? 0 : Math.sin(time * 2.4) * 0.007 * H;
  const bob = moving ? -Math.abs(Math.sin(p)) * 0.028 * H + 0.014 * H : 0; // children bounce more
  const lean = pushing ? 0.28 : moving ? 0.05 : 0;
  const hip = { x: 0, y: 0.47 * H + breathe * 0.5 + bob };
  const cl = Math.cos(lean), sl = Math.sin(lean);
  // Torso-local point (units of H, relative to the hip, x forward, y up) -> rotated by the lean -> pixels
  const T = (lx, ly) => ({ x: hip.x + (lx * cl + ly * sl) * H, y: hip.y + (-lx * sl + ly * cl) * H + (ly > 0.15 ? breathe : 0) });

  // ---- Limb angles (from straight down; positive = forward) ----
  let legA, legB, armA, armB;
  if (air) {
    const rising = (hero.vy || 0) > 0;
    legA = [0.8, -1.3];  legB = [0.3, -0.95];
    armA = rising ? [2.6, 0.3] : [1.6, 0.4];
    armB = rising ? [2.3, 0.35] : [-1.3, -0.3];
  } else if (pushing) {
    const s = Math.sin(p);
    legA = [-0.22 + s * 0.38, -0.15 - Math.max(0, -Math.cos(p)) * 0.55];
    legB = [-0.22 - s * 0.38, -0.15 - Math.max(0, Math.cos(p)) * 0.55];
    armA = [-0.05, 1.55];  armB = [0.05, 1.45];   // elbows tucked, palms flat on the stone
  } else if (moving) {
    const s = Math.sin(p);
    legA = [s * 0.52, -Math.max(0, Math.cos(p)) * 0.85 - 0.06 - Math.max(0, -s) * 0.2];
    legB = [-s * 0.52, -Math.max(0, -Math.cos(p)) * 0.85 - 0.06 - Math.max(0, s) * 0.2];
    armA = [-s * 0.5, 0.35 + Math.max(0, s) * 0.3];  armB = [s * 0.5, 0.35 + Math.max(0, -s) * 0.3];
  } else {
    legA = [0.08, -0.04];  legB = [-0.1, 0.03];
    armA = [0.08 + breathe * 0.01, 0.15];  armB = [-0.1, 0.1];
  }

  ctx.save();
  ctx.translate(x + W / 2, y);
  ctx.scale(hero.facing < 0 ? -1 : 1, -1);   // y up, facing +x

  const shoulder = T(0.0, 0.255);
  const hipNear = { x: hip.x + 0.005 * H, y: hip.y };
  const hipFar = { x: hip.x - 0.009 * H, y: hip.y };

  // Far side (lighter), behind the body
  childLeg(ctx, hipFar, legB, H, FAR);
  childArm(ctx, shoulder, armB, H, FAR);

  // ---- Torso: short, small belly, straight back, T-shirt hem over the shorts ----
  ctx.fillStyle = grey(NEAR);
  smoothClosed(ctx, [
    T(0.03, 0.29), T(0.054, 0.245), T(0.062, 0.18), T(0.066, 0.12), T(0.064, 0.06), T(0.07, 0.02),   // front: chest, belly, shirt hem
    T(0.05, -0.01), T(0.035, -0.04), T(-0.005, -0.05), T(-0.045, -0.03),                            // shorts seat
    T(-0.062, 0.015), T(-0.05, 0.07), T(-0.047, 0.13), T(-0.052, 0.2), T(-0.055, 0.245),             // back
    T(-0.03, 0.285), T(-0.008, 0.298),
  ]);
  ctx.fill();

  // ---- Neck: short and thin ----
  seg(ctx, T(0.0, 0.262), T(0.006, 0.335), 0.062 * H, 0.056 * H);   // short and child-thick, a solid column into the head

  // ---- Head: big round cranium, small child's face in profile ----
  const hx = 0.012, hy = 0.388;   // head sits low on a short neck
  const Hd = (dx, dy) => T(hx + dx, hy + dy);
  smoothClosed(ctx, [
    Hd(-0.078, 0.0), Hd(-0.074, 0.046), Hd(-0.048, 0.082), Hd(0.0, 0.094), Hd(0.046, 0.083),
    Hd(0.074, 0.048), Hd(0.082, 0.018),            // forehead and brow
    Hd(0.092, -0.004),                             // small button nose
    Hd(0.083, -0.014), Hd(0.085, -0.026),          // under the nose, lips
    Hd(0.078, -0.044), Hd(0.062, -0.06),           // round cheek, soft chin
    Hd(0.032, -0.07), Hd(0.004, -0.072),           // under the chin to the neck
    Hd(-0.04, -0.062), Hd(-0.068, -0.036),         // nape
  ]);
  ctx.fill();
  // Short tousled hair: small tufts hugging the crown and back of the head, plus a little fringe
  for (let i = 0; i <= 12; i++) {
    const ang = 0.35 + (i / 12) * 2.55;                    // from the forehead (front, up) over the crown to the nape
    const rr = 0.088 + (i % 2 ? 0.006 : 0.0);              // alternate heights give a tousled edge
    const c = Hd(Math.cos(ang) * rr, Math.sin(ang) * rr * 1.02);
    ctx.beginPath();
    ctx.arc(c.x, c.y, (i % 3 === 0 ? 0.017 : 0.013) * H, 0, Math.PI * 2);
    ctx.fill();
  }
  const fringe = [Hd(0.066, 0.068), Hd(0.094, 0.05), Hd(0.074, 0.038)];
  ctx.beginPath();
  ctx.moveTo(fringe[0].x, fringe[0].y);
  ctx.lineTo(fringe[1].x, fringe[1].y);
  ctx.lineTo(fringe[2].x, fringe[2].y);
  ctx.closePath();
  ctx.fill();

  // Near side on top
  childLeg(ctx, hipNear, legA, H, NEAR);
  childArm(ctx, shoulder, armA, H, NEAR);

  // Rim light along the back of the hair and shoulder: separates the figure from dark ground, brighter near light
  ctx.strokeStyle = grey(NOIR.lit, 0.14 + 0.35 * lightNear);
  ctx.lineWidth = Math.max(1, 0.01 * H);
  ctx.lineCap = 'round';
  ctx.beginPath();
  const rim = [Hd(-0.055, 0.088), Hd(-0.09, 0.045), Hd(-0.092, 0.0), Hd(-0.07, -0.04)];
  ctx.moveTo(rim[0].x, rim[0].y);
  for (const q of rim.slice(1)) ctx.lineTo(q.x, q.y);
  ctx.moveTo(T(-0.03, 0.285).x, T(-0.03, 0.285).y);
  ctx.lineTo(T(-0.055, 0.245).x, T(-0.055, 0.245).y);
  ctx.stroke();
  ctx.restore();
  void time;
}

/** A child's leg in profile: shorts over the thigh, slender knee and calf, ankle, and a rounded sneaker. */
function childLeg(ctx, root, [a1, a2], H, shade) {
  const thigh = 0.23 * H, shin = 0.225 * H;
  const knee = { x: root.x + Math.sin(a1) * thigh, y: root.y - Math.cos(a1) * thigh };
  const a = a1 + a2;
  const ankle = { x: knee.x + Math.sin(a) * shin, y: knee.y - Math.cos(a) * shin };
  const calf = { x: knee.x + Math.sin(a) * shin * 0.33 - Math.cos(a) * 0.005 * H, y: knee.y - Math.cos(a) * shin * 0.33 - Math.sin(a) * 0.005 * H };
  ctx.fillStyle = grey(shade);
  seg(ctx, root, knee, 0.085 * H, 0.052 * H);
  seg(ctx, knee, calf, 0.052 * H, 0.057 * H);
  seg(ctx, calf, ankle, 0.057 * H, 0.032 * H);
  // Shorts: a slightly wider leg over the top half of the thigh, with a flat hem
  const hem = { x: root.x + Math.sin(a1) * thigh * 0.55, y: root.y - Math.cos(a1) * thigh * 0.55 };
  seg(ctx, root, hem, 0.105 * H, 0.098 * H);
  // Sneaker: rounded toe, thicker sole; tips onto the toe when the leg trails
  const tip = Math.max(0, -a) * 0.6;
  const fx = Math.cos(tip);
  const heel = { x: ankle.x - 0.03 * H * fx, y: ankle.y - 0.02 * H };
  const toe = { x: ankle.x + 0.09 * H * fx, y: ankle.y - 0.026 * H - 0.09 * H * Math.sin(tip) * 0.35 };
  ctx.beginPath();
  ctx.moveTo(heel.x, heel.y + 0.035 * H);
  ctx.lineTo(heel.x - 0.006 * H, heel.y);
  ctx.lineTo(toe.x, toe.y);
  ctx.quadraticCurveTo(toe.x + 0.016 * H, toe.y + 0.014 * H, toe.x - 0.006 * H, toe.y + 0.028 * H);
  ctx.lineTo(ankle.x + 0.012 * H, ankle.y + 0.012 * H);
  ctx.closePath();
  ctx.fill();
}

/** A child's arm in profile: a T-shirt sleeve, slender arm and forearm, a small hand. */
function childArm(ctx, root, [a1, a2], H, shade) {
  const upper = 0.15 * H, fore = 0.135 * H;
  const elbow = { x: root.x + Math.sin(a1) * upper, y: root.y - Math.cos(a1) * upper };
  const a = a1 + a2;
  const wrist = { x: elbow.x + Math.sin(a) * fore, y: elbow.y - Math.cos(a) * fore };
  ctx.fillStyle = grey(shade);
  seg(ctx, root, elbow, 0.05 * H, 0.038 * H);
  seg(ctx, elbow, wrist, 0.038 * H, 0.028 * H);
  // T-shirt sleeve over the top half of the upper arm
  const sleeve = { x: root.x + Math.sin(a1) * upper * 0.5, y: root.y - Math.cos(a1) * upper * 0.5 };
  ctx.beginPath();
  ctx.arc(root.x, root.y - 0.006 * H, 0.036 * H, 0, Math.PI * 2);
  ctx.fill();
  seg(ctx, root, sleeve, 0.068 * H, 0.064 * H);
  // Small hand
  const hand = { x: wrist.x + Math.sin(a) * 0.042 * H, y: wrist.y - Math.cos(a) * 0.042 * H };
  seg(ctx, wrist, hand, 0.032 * H, 0.024 * H);
}

/** A filled tapered segment with round ends (widths are full widths). */
function seg(ctx, a, b, wa, wb) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * wa / 2, a.y + ny * wa / 2);
  ctx.lineTo(b.x + nx * wb / 2, b.y + ny * wb / 2);
  ctx.lineTo(b.x - nx * wb / 2, b.y - ny * wb / 2);
  ctx.lineTo(a.x - nx * wa / 2, a.y - ny * wa / 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(a.x, a.y, wa / 2, 0, Math.PI * 2);
  ctx.arc(b.x, b.y, wb / 2, 0, Math.PI * 2);
  ctx.fill();
}

/** Smooth closed outline through points (quadratic curves via midpoints). */
function smoothClosed(ctx, pts) {
  const n = pts.length;
  const mid = (i) => ({ x: (pts[i].x + pts[(i + 1) % n].x) / 2, y: (pts[i].y + pts[(i + 1) % n].y) / 2 });
  ctx.beginPath();
  const m0 = mid(n - 1);
  ctx.moveTo(m0.x, m0.y);
  for (let i = 0; i < n; i++) {
    const m = mid(i);
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, m.x, m.y);
  }
  ctx.closePath();
}

// Camera zoom (A-09): landscape shows level.viewW metres across, as before. Narrow or portrait screens would shrink
// the figure to ~28 px (Instinct, #14), so the zoom also guarantees that at most MIN_VIEW_H metres are visible vertically.
// Rendering only: physics, events and audio are untouched.
export const MIN_VIEW_H = 11;
export function cameraScale(w, h, viewW) {
  return Math.max(w / viewW, h / MIN_VIEW_H);
}

export function hills(ctx, w, h, offset, baseFrac, fill, scale, freq, amp) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, h);
  const step = Math.max(4, Math.floor(w / 120));
  for (let px = 0; px <= w + step; px += step) {
    const n = fbm(noise, (px + offset) * freq / scale * 4, baseFrac * 10, 3);
    ctx.lineTo(px, h * baseFrac + h * 0.25 - n * amp * scale);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}
