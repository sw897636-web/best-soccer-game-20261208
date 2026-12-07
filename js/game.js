// game.js — the match itself: kickoff, goals, restarts, the clock, full time.
// One clear job: the state machine. It asks players, ball and crowd to do their jobs.
import { PITCH, GOAL_MOUTH, MATCH_SECONDS, TEAMS, KICKOFF_GRACE_SECONDS, IDLE_AUTO_SECONDS, AUTO_PASS_EVERY_SECONDS } from './config.js';
import { createTeams, resetPositions, pickControlled, updatePlayers, tryTrap, tryTackles, bestPassTarget, shootTarget, shotPower, nearestToBall } from './players.js';
import { createBall } from './ball.js';
import { createCrowd, crowdCheer, updateCrowd, spawnConfetti, updateConfetti } from './crowd.js';
import { createAudio } from './audio.js';
export function createMatch() {
  const players = createTeams();
  const ballApi = createBall();
  const ball = ballApi.ball;
  const crowd = createCrowd();
  const audio = createAudio();
  const particles = [];
  const match = {
    state: 'title',
    score: { home: 0, away: 0 },
    secondsLeft: MATCH_SECONDS,
    flow: 0,
    passes: 0,
    shots: 0,
    lastPass: null,
    banner: null,
    bannerT: 0,
    graceT: 0,
    shieldT: 0,
    controlled: null,
    switchT: 0,
    kickoffTeam: 'home',
    paused: false,
    muted: false,
    autoActT: 0,
    lastTick: 0,
  };
  function nowMs() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }
  function noteSwitch() {
    match.switchT = nowMs();
  }
  function startMatch() {
    match.state = 'playing';
    match.score.home = 0;
    match.score.away = 0;
    match.secondsLeft = MATCH_SECONDS;
    match.flow = 0;
    match.passes = 0;
    match.shots = 0;
    match.banner = null;
    match.paused = false;
    match.graceT = KICKOFF_GRACE_SECONDS;
    match.autoActT = 0;
    match.kickoffTeam = 'home';
    resetPositions(players, 'home');
    ballApi.resetToCenter();
    const fw = players.find((p) => p.team === 'home' && p.role === 'FW');
    if (fw) ballApi.attachTo(fw);
    match.controlled = pickControlled(players, ball);
    noteSwitch();
    audio.ensure();
    audio.whistleSound(1);
  }
  function doKickoff(teamKey) {
    match.kickoffTeam = teamKey;
    match.graceT = KICKOFF_GRACE_SECONDS;
    match.autoActT = 0;
    resetPositions(players, teamKey);
    ballApi.resetToCenter();
    const fw = players.find((p) => p.team === teamKey && p.role === 'FW');
    if (fw) ballApi.attachTo(fw);
    match.controlled = pickControlled(players, ball);
    noteSwitch();
  }
  function celebrateGoal(scoringTeam) {
    const scorer = TEAMS[scoringTeam].name;
    match.banner = { text: 'GOAL!', sub: `${scorer} score — ${match.score.home} : ${match.score.away}` };
    match.bannerT = 0;
    crowdCheer(crowd);
    spawnConfetti(particles, PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
    audio.cheerSound();
    audio.whistleSound(1);
  }
  function goalKick(side) {
    // A ball over the crossbar is a goal kick for the defending team: their
    // goalkeeper takes it, never a goal and never a corner.
    const defending = side === 'left' ? 'home' : 'away';
    const gx = side === 'left' ? PITCH.x + 60 : PITCH.x + PITCH.w - 60;
    ballApi.place(gx, PITCH.y + PITCH.h / 2, defending);
    const gk = players.find((p) => p.team === defending && p.role === 'GK');
    if (gk) ballApi.attachTo(gk);
    match.flow = 0;
    match.controlled = pickControlled(players, ball);
    noteSwitch();
  }
  function restartAfterOut(info) {
    const conceding = ball.lastTouch === 'home' ? 'away' : 'home';
    const giving = ball.lastTouch || 'home';
    if (info.kind === 'sideLine') {
      const x = Math.max(PITCH.x + 10, Math.min(PITCH.x + PITCH.w - 10, ball.x));
      const y = info.side === 'top' ? PITCH.y + 12 : PITCH.y + PITCH.h - 12;
      ballApi.place(x, y, conceding);
      const taker = nearestToBall(players, ball, conceding);
      if (taker) ballApi.attachTo(taker);
      match.flow = 0;
    } else {
      const attacking = giving;
      const defending = attacking === 'home' ? 'away' : 'home';
      const nearGoal = (info.side === 'left' && attacking === 'away') || (info.side === 'right' && attacking === 'home');
      if (nearGoal) {
        const cx = info.side === 'left' ? PITCH.x + 30 : PITCH.x + PITCH.w - 30;
        const cy = info.side === 'left' ? PITCH.y + 30 : PITCH.y + PITCH.h - 30;
        ballApi.place(cx, cy, attacking);
        const taker = nearestToBall(players, ball, attacking);
        if (taker) ballApi.attachTo(taker);
      } else {
        const gx = info.side === 'left' ? PITCH.x + 60 : PITCH.x + PITCH.w - 60;
        ballApi.place(gx, PITCH.y + PITCH.h / 2, defending);
        const gk = players.find((p) => p.team === defending && p.role === 'GK');
        if (gk) ballApi.attachTo(gk);
      }
      match.flow = 0;
    }
    match.controlled = pickControlled(players, ball);
  }
  function playerPass(p, aimX, aimY) {
    const target = bestPassTarget(players, p, aimX, aimY);
    match.lastPass = target ? target.name : 'none';
    if (!target) return false;
    ballApi.passTo(target, p);
    audio.passSound();
    return true;
  }
  function playerShoot(p, tx, ty) {
    let target = tx !== undefined ? { x: tx, y: ty } : shootTarget(p);
    // Shots are never laser-guided: every shot gets a random deviation, and
    // one in five sprays wide of the mouth entirely.
    const wild = Math.random() < 0.2;
    const spread = wild ? 90 : 42;
    target = {
      x: target.x,
      y: target.y + (Math.random() - 0.5) * spread,
    };
    if (wild && Math.random() < 0.5) {
      target.y += (target.y > PITCH.y + PITCH.h / 2 ? 1 : -1) * 34;
    }
    const power = shotPower(match.flow);
    ballApi.kick(target.x, target.y, power, 5.5 + Math.random() * 2, p);
    match.shots += 1;
    audio.kickSound(1);
  }
  function handleInput(input) {
    if (match.state === 'title') {
      if (input.consumePress('start') || input.consumeClick()) {
        startMatch();
        input.clearStale();
      }
      return;
    }
    if (match.state === 'fulltime') {
      // A tap anywhere restarts — touch players were stuck here. The click
      // is consumed by the restart itself, so no stale shot fires afterwards.
      if (input.consumePress('restart') || input.consumePress('start') || input.consumeClick()) {
        startMatch();
        input.clearStale();
      } else {
        input.consumeClick();
      }
      return;
    }
    if (input.consumePress('pause')) {
      match.paused = !match.paused;
      return;
    }
    if (input.consumePress('mute')) {
      match.muted = audio.toggleMute();
      return;
    }
    if (match.paused) return;
    if (input.consumePress('switch')) {
      const alt = nearestToBall(players, ball, 'home');
      if (alt && alt !== match.controlled) {
        match.controlled = alt;
        noteSwitch();
      }
    }
    const c = match.controlled;
    if (c && ball.carrier === c) {
      if (input.consumePress('pass')) {
        playerPass(c);
      } else if (input.consumePress('shoot')) {
        playerShoot(c);
      }
      const click = input.consumeClick();
      if (click) {
        const mate = bestPassTarget(players, c, click.x, click.y);
        const nearMate = mate && Math.hypot(mate.x - click.x, mate.y - click.y) < 70;
        if (nearMate) playerPass(c, click.x, click.y);
        else playerShoot(c, click.x, click.y);
      }
    } else {
      // Not carrying the ball: a tap is a run order, not a shot.
      const click = input.consumeClick();
      if (click) input.setTouchTarget(click.x, click.y);
      input.consumePress('pass');
      input.consumePress('shoot');
    }
  }
  function togglePause() {
    if (match.state !== 'playing') return match.paused;
    match.paused = !match.paused;
    return match.paused;
  }
  function toggleMute() {
    match.muted = audio.toggleMute();
    return match.muted;
  }
  function update(input, dt, frameScale) {
    const f = frameScale || dt * 60 || 1;
    handleInput(input);
    updateCrowd(crowd, dt);
    updateConfetti(particles, f);
    if (match.state !== 'playing' || match.paused) return;
    match.secondsLeft -= dt;
    if (match.secondsLeft <= 0) {
      match.secondsLeft = 0;
      match.state = 'fulltime';
      match.banner = null;
      audio.whistleSound(3);
      return;
    }
    if (match.banner) {
      match.bannerT += dt;
      if (match.bannerT > 2.4) match.banner = null;
    }
    if (match.graceT > 0) match.graceT -= dt;
    if (match.shieldT > 0) match.shieldT -= dt;
    const hasBallHome = ball.carrier && ball.carrier.team === 'home';
    // Idle auto-play: a player who gives no input for half a second does not
    // stand still and get robbed. The carrier dribbles upfield on their own
    // and, when pressed, passes back instead of losing it at kickoff.
    const idle = input.idleMs ? input.idleMs() > IDLE_AUTO_SECONDS * 1000 : false;
    const homeCarrier = ball.carrier && ball.carrier.team === 'home' ? ball.carrier : null;
    if (idle && homeCarrier) {
      match.autoActT += dt;
      const dir = TEAMS.home.attackDir;
      const goalX = PITCH.x + PITCH.w;
      const goalY = PITCH.y + PITCH.h / 2;
      const distGoal = Math.hypot(goalX - homeCarrier.x, goalY - homeCarrier.y);
      const presser = nearestToBall(players, ball, 'away');
      const pressure = presser ? Math.hypot(presser.x - homeCarrier.x, presser.y - homeCarrier.y) : 999;
      if (pressure < 42 && match.autoActT > AUTO_PASS_EVERY_SECONDS) {
        match.autoActT = 0;
        playerPass(homeCarrier, homeCarrier.x - dir * 220, homeCarrier.y);
      } else if (distGoal < 230) {
        playerShoot(homeCarrier);
      } else {
        input.setAutoVector(dir, (goalY - homeCarrier.y) / Math.max(60, distGoal));
      }
    } else {
      match.autoActT = 0;
      if (input.setAutoVector) input.setAutoVector(null);
    }
    updatePlayers(players, ball, input, match.controlled, hasBallHome, dt, f);
    const carrier = ball.carrier;
    if (carrier && carrier.team === 'away') {
      if (carrier.aiShoot) {
        carrier.aiShoot = false;
        playerShoot(carrier);
      } else if (carrier.aiPass) {
        carrier.aiPass = false;
        playerPass(carrier);
      }
    }
    ballApi.update(f);
    if (!ball.carrier) {
      const trapper = tryTrap(players, ball);
      if (trapper) {
        const wasPass = ball.passTarget === trapper;
        ballApi.attachTo(trapper);
        if (wasPass && trapper.team === ball.lastTouch) {
          match.flow = Math.min(5, match.flow + 1);
          match.passes += 1;
        }
      }
    }
    const tackler = match.graceT > 0 || match.shieldT > 0 ? null : tryTackles(players, ball);
    if (tackler && ball.carrier) {
      const oldCarrier = ball.carrier;
      ballApi.attachTo(tackler);
      tackler.aiPause = 20;
      oldCarrier.tackleCooldown = 60;
      tackler.tackleCooldown = 30;
      match.shieldT = 1.0;
      if (oldCarrier.team !== tackler.team) match.flow = 0;
    }
    // The goal line is judged on the crossing frame only: a ball over the
    // crossbar as it crosses is a goal kick, a low one is a goal — never a
    // goal once a high ball drops. (A ball the keeper already caught plays on.)
    if (ball.crossed && !ball.carrier) {
      if (ball.crossed.high) {
        goalKick(ball.crossed.side);
        return;
      }
      const crossGoalTeam = ball.crossed.side === 'left' ? 'away' : 'home';
      match.score[crossGoalTeam] += 1;
      celebrateGoal(crossGoalTeam);
      doKickoff(crossGoalTeam === 'home' ? 'away' : 'home');
      return;
    }
    const goalTeam = ballApi.checkGoal();
    if (goalTeam) {
      match.score[goalTeam] += 1;
      celebrateGoal(goalTeam);
      doKickoff(goalTeam === 'home' ? 'away' : 'home');
      return;
    }
    const out = ballApi.checkOut();
    if (out) restartAfterOut(out);
    const nextControlled = pickControlled(players, ball);
    if (nextControlled !== match.controlled) {
      match.controlled = nextControlled;
      noteSwitch();
    } else {
      match.controlled = nextControlled;
    }
  }
  function debugGoal(team) {
    match.score[team] += 1;
    celebrateGoal(team);
    doKickoff(team === 'home' ? 'away' : 'home');
  }
  return {
    match, players, ball, ballApi, crowd, particles, audio,
    startMatch, doKickoff, update, debugGoal, togglePause, toggleMute,
    setClock(s) { match.secondsLeft = s; },
  };
}
