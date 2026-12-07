// main.js — bootstrap and frame loop for Sunset Street Cup.
// One clear job: own the canvas, the clock and the draw order. Rules live elsewhere.
import { VIEW_W, VIEW_H, PITCH } from './config.js';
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
let lastStatus = '';
function setStatus(text) {
  // Announce only when the message changes, or a screen reader repeats the
  // same line every frame and never says the new one.
  if (!statusEl || text === lastStatus) return;
  lastStatus = text;
  statusEl.textContent = text;
}
const pauseBtn = document.getElementById('btn-pause');
const muteBtn = document.getElementById('btn-mute');
function refreshButtons() {
  if (pauseBtn) pauseBtn.textContent = match.paused ? 'Resume' : 'Pause';
  if (muteBtn) muteBtn.textContent = match.muted ? 'Sound: Off' : 'Sound: On';
}
if (pauseBtn) {
  pauseBtn.addEventListener('click', (e) => {
    world.togglePause();
    refreshButtons();
    e.currentTarget.blur();
  });
}
if (muteBtn) {
  muteBtn.addEventListener('click', (e) => {
    world.toggleMute();
    refreshButtons();
    e.currentTarget.blur();
  });
}
function frame(now) {
  const dtMs = Math.min(100, now - lastTime);
  lastTime = now;
  const dt = dtMs / 1000;
  const frameScale = dt * 60;
  world.update(input, dt, frameScale);
  draw(now);
  requestAnimationFrame(frame);
}
function draw(now) {
  drawCrowd(ctx, crowd, now);
  drawPitch(ctx, now);
  drawPlayers(ctx, players, ball, match.controlled, now, match.switchT);
  if (ballApi) ballApi.draw(ctx);
  drawConfetti(ctx, particles);
  drawScoreboard(ctx, match);
  if (match.banner) {
    drawBanner(ctx, match.banner.text, match.banner.sub, match.bannerT / 2.4);
    setStatus(`${match.banner.text} ${match.banner.sub}`);
  }
  if (match.state === 'title') drawTitle(ctx, now);
  if (match.state === 'fulltime') {
    drawFullTime(ctx, match);
    setStatus(`Full time. ${match.score.home} ${match.score.away}. Press R or tap to play again.`);
  }
  if (match.paused && match.state === 'playing') drawPaused(ctx);
  if (match.state === 'playing' && !match.banner) {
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
  togglePause() { return world.togglePause(); },
  toggleMute() { return world.toggleMute(); },
  get paused() { return match.paused; },
  get muted() { return match.muted; },
  get controlledPos() {
    const c = match.controlled;
    return c ? { name: c.name, x: c.x, y: c.y, vx: c.vx, vy: c.vy } : null;
  },
  get touchState() {
    const t = input.getTouchTarget();
    return { active: t.active, x: t.x, y: t.y, idleMs: input.idleMs() };
  },
  // Test hook (like debugGoal): a high shot crossing the goal line, to check
  // it is ruled a goal kick and never a goal once it drops.
  highShot() {
    const cy = PITCH.y + PITCH.h / 2;
    // Near the post, three frames from the line, rising steeply: it crosses
    // with z above the crossbar while the keeper is too far away to catch it.
    ballApi.place(PITCH.x + PITCH.w - 42, cy + 70, 'home');
    const fw = players.find((p) => p.team === 'home' && p.role === 'FW');
    ballApi.kick(PITCH.x + PITCH.w + 40, cy + 70, 14, 12, fw || null);
  },
};
requestAnimationFrame(frame);
