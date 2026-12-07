// ball.js — the ball: physics, dribbling, passes, shots that rise, trapping.
// One clear job: everything the ball does. Players ask it to move; it decides how.
import { BALL_RADIUS, PITCH, GOAL_MOUTH, CROSSBAR_Z } from './config.js';
export function createBall() {
  const ball = {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    carrier: null,
    lastTouch: null,
    passTarget: null,
    isShot: false,
    // Per-shot keeper error: the goalkeeper guesses where the shot arrives
    // and is sometimes wrong, so on-target shots can still beat them.
    gkError: 0,
    trail: [],
    prevX: PITCH.x + PITCH.w / 2,
    // Set on the frame the ball crosses a goal line between the posts:
    // { side: 'left'|'right', high: boolean } — judged on that frame only.
    crossed: null,
  };
  function resetToCenter() {
    ball.x = PITCH.x + PITCH.w / 2;
    ball.y = PITCH.y + PITCH.h / 2;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    ball.carrier = null;
    ball.passTarget = null;
    ball.isShot = false;
    ball.trail.length = 0;
    ball.crossed = null;
    ball.prevX = ball.x;
  }
  function place(x, y, teamKey) {
    ball.x = x;
    ball.y = y;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    ball.carrier = null;
    ball.passTarget = null;
    ball.isShot = false;
    ball.lastTouch = teamKey || null;
    ball.crossed = null;
    ball.prevX = ball.x;
  }
  function kick(tx, ty, power, lift, kicker) {
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / dist) * power;
    ball.vy = (dy / dist) * power;
    ball.vz = lift || 0;
    ball.carrier = null;
    ball.passTarget = null;
    ball.isShot = power >= 12;
    if (ball.isShot) ball.gkError = (Math.random() - 0.5) * 70;
    if (kicker) ball.lastTouch = kicker.team;
  }
  function passTo(target, kicker) {
    const dx = target.x - ball.x;
    const dy = target.y - ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    const lead = 0.35;
    const aimX = target.x + (target.vx || 0) * lead * (dist / 9.5);
    const aimY = target.y + (target.vy || 0) * lead * (dist / 9.5);
    const ax = aimX - ball.x;
    const ay = aimY - ball.y;
    const ad = Math.hypot(ax, ay) || 1;
    ball.vx = (ax / ad) * 9.5;
    ball.vy = (ay / ad) * 9.5;
    ball.vz = 0;
    ball.carrier = null;
    ball.passTarget = target;
    ball.isShot = false;
    if (kicker) ball.lastTouch = kicker.team;
  }
  function attachTo(player) {
    ball.carrier = player;
    ball.lastTouch = player.team;
    ball.passTarget = null;
    ball.isShot = false;
  }
  function update(frameScale) {
    const f = frameScale || 1;
    ball.crossed = null;
    if (ball.carrier) {
      const p = ball.carrier;
      const fx = p.faceX;
      const fy = p.faceY;
      // Slightly ahead of the carrier's foot so the ball never sits inside them.
      ball.x = p.x + fx * 18;
      ball.y = p.y + fy * 18;
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.prevX = ball.x;
      return;
    }
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > 10) ball.trail.shift();
    ball.prevX = ball.x;
    ball.x += ball.vx * f;
    ball.y += ball.vy * f;
    ball.z += ball.vz * f;
    if (ball.z > 0) ball.vz -= 0.45 * f;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
    const friction = ball.z > 0 ? 0.995 : 0.982;
    const decay = Math.pow(friction, f);
    ball.vx *= decay;
    ball.vy *= decay;
    if (Math.hypot(ball.vx, ball.vy) < 0.12) {
      ball.vx = 0;
      ball.vy = 0;
    }
    // Judge the goal line on the crossing frame only: a ball that is over the
    // crossbar as it crosses is a goal kick, never a goal once it drops.
    const cy = PITCH.y + PITCH.h / 2;
    if (Math.abs(ball.y - cy) < GOAL_MOUTH / 2) {
      if (ball.prevX >= PITCH.x && ball.x < PITCH.x) {
        ball.crossed = { side: 'left', high: ball.z >= CROSSBAR_Z };
      } else if (ball.prevX <= PITCH.x + PITCH.w && ball.x > PITCH.x + PITCH.w) {
        ball.crossed = { side: 'right', high: ball.z >= CROSSBAR_Z };
      }
    }
  }
  function checkGoal() {
    const cy = PITCH.y + PITCH.h / 2;
    if (ball.z >= CROSSBAR_Z) return null;
    if (ball.x <= PITCH.x - 4 && Math.abs(ball.y - cy) < GOAL_MOUTH / 2) return 'away';
    if (ball.x >= PITCH.x + PITCH.w + 4 && Math.abs(ball.y - cy) < GOAL_MOUTH / 2) return 'home';
    return null;
  }
  function checkOut() {
    const cy = PITCH.y + PITCH.h / 2;
    if (ball.x < PITCH.x - 4) {
      if (Math.abs(ball.y - cy) < GOAL_MOUTH / 2) return null;
      return { kind: 'goalLine', side: 'left' };
    }
    if (ball.x > PITCH.x + PITCH.w + 4) {
      if (Math.abs(ball.y - cy) < GOAL_MOUTH / 2) return null;
      return { kind: 'goalLine', side: 'right' };
    }
    if (ball.y < PITCH.y - 4) return { kind: 'sideLine', side: 'top' };
    if (ball.y > PITCH.y + PITCH.h + 4) return { kind: 'sideLine', side: 'bottom' };
    return null;
  }
  function draw(ctx) {
    for (let i = 0; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed < 6) break;
      ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ball.trail.length) * 0.12})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - t.z, BALL_RADIUS * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    const scale = 1 + ball.z / 90;
    const shadowR = Math.max(3, BALL_RADIUS * (1 - ball.z / 120));
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 3, shadowR, shadowR * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    const bx = ball.x;
    const by = ball.y - ball.z;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, BALL_RADIUS * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(bx, by, 2.6 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx - 4.5 * scale, by - 3 * scale, 1.6, 0, Math.PI * 2);
    ctx.arc(bx + 4.5 * scale, by + 2.5 * scale, 1.6, 0, Math.PI * 2);
    ctx.arc(bx + 3.5 * scale, by - 4 * scale, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  return { ball, resetToCenter, place, kick, passTo, attachTo, update, checkGoal, checkOut, draw };
}
