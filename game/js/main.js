// main.js — bootstrap and frame loop for Sunset Street Cup.
// One clear job: own the canvas, the clock and the draw order. Rules live elsewhere.
import { VIEW_W, VIEW_H } from './config.js';
import { createInput } from './input.js';
import { createMatch } from './game.js';
import { drawPitch } from './pitch.js';
import { drawPlayers } from './players.js';
import { drawCrowd } from './crowd.js';
import { drawConfetti } from './crowd.js';
import { drawScoreboard, drawBanner, drawTitle, drawFullTime, drawPaused } from './scoreboard.js';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const input = createInput(canvas);
const world = createMatch();
const { match, players, ball, ballApi, crowd, particles } = world;
let lastTime = performance.now();
let statusEl = document.getElementById('status');
function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}
function frame(now) {
  const dtMs = Math.min(100, now - lastTime);
  lastTime = now;
  const dt = dtMs / 1000;
  world.update(input, dt);
  draw(now);
  requestAnimationFrame(frame);
}
function draw(now) {
  drawCrowd(ctx, crowd, now);
  drawPitch(ctx, now);
  if (ballApi) ballApi.draw(ctx);
  drawPlayers(ctx, players, ball, match.controlled, now);
  drawConfetti(ctx, particles);
  drawScoreboard(ctx, match);
  if (match.banner) {
    drawBanner(ctx, match.banner.text, match.banner.sub, match.bannerT / 2.4);
  }
  if (match.state === 'title') drawTitle(ctx, now);
  if (match.state === 'fulltime') drawFullTime(ctx, match);
  if (match.paused && match.state === 'playing') drawPaused(ctx);
  if (match.state === 'playing') {
    setStatus(`${match.score.home} ${match.score.away}, ${Math.ceil(match.secondsLeft)} seconds left`);
  }
}
window.__soccer = {
  get state() { return match.state; },
  get score() { return { home: match.score.home, away: match.score.away }; },
  get secondsLeft() { return match.secondsLeft; },
  get ball() { return { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy, carrier: ball.carrier ? ball.carrier.name : null }; },
  get lastPass() { return match.lastPass; },
  get controlled() { return match.controlled ? match.controlled.name : null; },
  start() { world.startMatch(); },
  goal(team) { world.debugGoal(team || 'home'); },
  setClock(s) { world.setClock(s); },
  kickoff(team) { world.doKickoff(team || 'home'); },
};
requestAnimationFrame(frame);
