// crowd.js — the stands around the pitch: fans who jump, wave and roar on goals.
// One clear job: the crowd's look and its reaction. The match sets its excitement.
import { PITCH, VIEW_W, VIEW_H } from './config.js';
const FAN_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#a78bfa', '#f8fafc', '#fb923c'];
export function createCrowd() {
  const fans = [];
  let seed = 20261208;
  function rand() {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  }
  function addFan(x, y) {
    fans.push({
      x,
      y,
      color: FAN_COLORS[Math.floor(rand() * FAN_COLORS.length)],
      phase: rand() * Math.PI * 2,
      jump: rand(),
      flag: rand() < 0.08,
    });
  }
  for (let x = PITCH.x - 40; x < PITCH.x + PITCH.w + 40; x += 16) {
    addFan(x, PITCH.y - 34);
    addFan(x, PITCH.y - 56);
    addFan(x, PITCH.y + PITCH.h + 34);
    addFan(x, PITCH.y + PITCH.h + 56);
  }
  for (let y = PITCH.y + 10; y < PITCH.y + PITCH.h; y += 16) {
    addFan(PITCH.x - 40, y);
    addFan(PITCH.x + PITCH.w + 40, y);
  }
  return { fans, excitement: 0.25 };
}
export function crowdCheer(crowd) {
  crowd.excitement = 1;
}
export function updateCrowd(crowd, dt) {
  crowd.excitement = Math.max(0.25, crowd.excitement - dt * 0.12);
}
export function drawCrowd(ctx, crowd, time) {
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, VIEW_W, PITCH.y - 78);
  ctx.fillRect(0, PITCH.y + PITCH.h + 78, VIEW_W, VIEW_H - (PITCH.y + PITCH.h + 78));
  ctx.fillRect(0, PITCH.y - 78, PITCH.x - 64, PITCH.h + 156);
  ctx.fillRect(PITCH.x + PITCH.w + 64, PITCH.y - 78, VIEW_W - (PITCH.x + PITCH.w + 64), PITCH.h + 156);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(PITCH.x - 64, PITCH.y - 78, PITCH.w + 128, 6);
  ctx.fillRect(PITCH.x - 64, PITCH.y + PITCH.h + 72, PITCH.w + 128, 6);
  for (const fan of crowd.fans) {
    const bounce = crowd.excitement > 0.6
      ? Math.abs(Math.sin(time / 130 + fan.phase)) * 10 * crowd.excitement * fan.jump
      : Math.abs(Math.sin(time / 700 + fan.phase)) * 1.5;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - bounce, 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (fan.flag && crowd.excitement > 0.6) {
      ctx.fillStyle = fan.color;
      ctx.fillRect(fan.x + 3, fan.y - bounce - 14, 9, 6);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(fan.x + 3, fan.y - bounce - 14, 1.5, 14);
    }
  }
}
export function drawConfetti(ctx, particles) {
  for (const pt of particles) {
    ctx.fillStyle = pt.color;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
}
export function spawnConfetti(particles, x, y) {
  const colors = ['#ffd166', '#e8491d', '#2563eb', '#4ade80', '#f472b6', '#f8fafc'];
  for (let i = 0; i < 90; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 120,
      y: y + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 3,
      vy: 1 + Math.random() * 2.5,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.2,
      color: colors[i % colors.length],
      life: 120 + Math.random() * 60,
    });
  }
}
export function updateConfetti(particles) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.rot += pt.vr;
    pt.life -= 1;
    if (pt.life <= 0 || pt.y > VIEW_H) particles.splice(i, 1);
  }
}
