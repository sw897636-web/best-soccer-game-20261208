// main.js — bootstrap and frame loop for Sunset Street Cup.
// One clear job: own the canvas, the clock and the draw order. Rules live elsewhere.
import { VIEW_W, VIEW_H, PITCH } from './config.js';
import { createInput } from './input.js';
import { createMatch } from './game.js';
import { drawPitch } from './pitch.js';
import { drawPlayers, pickControlled } from './players.js';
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
  // A carried ball is drawn after its carrier, so it sits on top of the
  // player instead of hiding behind them; a loose ball is drawn first, so
  // players running onto it read as standing over the ball.
  if (ball.carrier) {
    drawPlayers(ctx, players, ball, match.controlled, now, match.switchT);
    if (ballApi) ballApi.draw(ctx);
  } else {
    if (ballApi) ballApi.draw(ctx);
    drawPlayers(ctx, players, ball, match.controlled, now, match.switchT);
  }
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
  // Test hook: a full snapshot for standstill detection — ball plus every
  // player's rounded position, so a frozen field is visible from outside.
  snapshot() {
    return {
      state: match.state,
      score: { home: match.score.home, away: match.score.away },
      secondsLeft: match.secondsLeft,
      // Tackle protection timers, so a test can tell a shielded keeper
      // from an unshielded one when the ball changes hands.
      shieldT: match.shieldT,
      graceT: match.graceT,
      ball: { x: Math.round(ball.x), y: Math.round(ball.y), carrier: ball.carrier ? ball.carrier.name : null },
      players: players.map((p) => ({ n: p.name, x: Math.round(p.x), y: Math.round(p.y) })),
    };
  },
  // Test hook: the goalkeepers' hold timers, so a distribution (or a
  // tackle) can be told apart from the stall fallback in a test.
  gkState() {
    return players.filter((p) => p.role === 'GK').map((p) => ({
      name: p.name, team: p.team, x: Math.round(p.x), y: Math.round(p.y),
      hasBall: ball.carrier === p, holdT: +(p.gkHoldT || 0).toFixed(2),
      holdAt: p.gkHoldAt, locked: !!p.gkHoldAtLocked,
    }));
  },
  // Test hook (like debugGoal): give the ball to a named player in place,
  // so the keeper-distribution rule can be checked directly. holdSeconds
  // overrides the keeper's normal ~1 second hold (a long hold lets a
  // tackle be checked before the keeper distributes).
  giveBall(team, role, holdSeconds) {
    const p = players.find((q) => q.team === (team || 'away') && q.role === (role || 'GK'));
    if (!p) return null;
    ballApi.attachTo(p);
    p.gkHoldT = 0;
    if (holdSeconds !== undefined && p.role === 'GK') {
      p.gkHoldAt = holdSeconds;
      p.gkHoldAtLocked = true;
    }
    match.controlled = pickControlled(players, ball);
    return p.name;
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
