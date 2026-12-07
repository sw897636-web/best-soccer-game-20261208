// pitch.js — draws the Sunset Street Cup pitch: stripes, lines, boxes, goals.
// One clear job: the static ground the match is played on. No players, no ball.
import { PITCH, GOAL_MOUTH, GOAL_DEPTH } from './config.js';
export function drawPitch(ctx, time) {
  const { x, y, w, h } = PITCH;
  ctx.fillStyle = '#1d7a3a';
  ctx.fillRect(x, y, w, h);
  for (let i = 0; i < 8; i++) {
    if (i % 2 === 1) {
      ctx.fillStyle = '#228843';
      ctx.fillRect(x + (w / 8) * i, y, w / 8, h);
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  const boxW = 150;
  const boxH = 260;
  const sixW = 70;
  const sixH = 150;
  ctx.strokeRect(x, y + (h - boxH) / 2, boxW, boxH);
  ctx.strokeRect(x + w - boxW, y + (h - boxH) / 2, boxW, boxH);
  ctx.strokeRect(x, y + (h - sixH) / 2, sixW, sixH);
  ctx.strokeRect(x + w - sixW, y + (h - sixH) / 2, sixW, sixH);
  ctx.beginPath();
  ctx.arc(x + boxW, y + h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + w - boxW, y + h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + boxW, y + h / 2, 62, -Math.PI / 3, Math.PI / 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w - boxW, y + h / 2, 62, Math.PI - Math.PI / 3, Math.PI + Math.PI / 3);
  ctx.stroke();
  drawGoal(ctx, x, y + h / 2, -1, time);
  drawGoal(ctx, x + w, y + h / 2, 1, time);
}
function drawGoal(ctx, goalX, centerY, side, time) {
  const top = centerY - GOAL_MOUTH / 2;
  const depth = GOAL_DEPTH;
  const gx = side < 0 ? goalX - depth : goalX;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(gx, top, depth, GOAL_MOUTH);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(gx, top, depth, GOAL_MOUTH);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const ny = top + (GOAL_MOUTH / 5) * i;
    ctx.beginPath();
    ctx.moveTo(gx, ny);
    ctx.lineTo(gx + depth, ny);
    ctx.stroke();
  }
  for (let i = 1; i < 3; i++) {
    const nx = gx + (depth / 3) * i;
    ctx.beginPath();
    ctx.moveTo(nx, top);
    ctx.lineTo(nx, top + GOAL_MOUTH);
    ctx.stroke();
  }
  const pulse = 0.5 + 0.5 * Math.sin(time / 500);
  ctx.fillStyle = side < 0 ? `rgba(232,73,29,${0.5 + pulse * 0.4})` : `rgba(37,99,235,${0.5 + pulse * 0.4})`;
  ctx.beginPath();
  ctx.arc(goalX, top, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(goalX, top + GOAL_MOUTH, 5, 0, Math.PI * 2);
  ctx.fill();
}
export function pitchBounds() {
  return PITCH;
}
export function goalMouthCenter(side) {
  if (side < 0) return { x: PITCH.x, y: PITCH.y + PITCH.h / 2 };
  return { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 };
}
