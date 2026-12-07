// players.js — the two teams: movement, stamina, switching, AI pressing and support.
// One clear job: every footballer on the pitch. The ball and the match ask it what happens.
import {
  PITCH, PLAYER_RADIUS, BASE_SPEED, SPRINT_MULT, STAMINA_DRAIN, STAMINA_REGEN,
  STAMINA_FLOOR, TEAMS, FORMATIONS, PLAYER_NAMES, SHOT_SPEED, FLOW_SHOT_BONUS,
  GOAL_MOUTH, GK_SAVE_RADIUS, GK_INTERCEPT_RANGE, MIN_PLAYER_GAP, IDLE_AUTO_SECONDS,
  PRESS_SPEED,
} from './config.js';
export function createTeams() {
  const players = [];
  function makePlayer(teamKey, role, index) {
    const team = TEAMS[teamKey];
    const spot = FORMATIONS[role];
    const dir = team.attackDir;
    const homeX = PITCH.x + PITCH.w * (dir > 0 ? spot.fx : 1 - spot.fx);
    const homeY = PITCH.y + PITCH.h * spot.fy;
    return {
      team: teamKey,
      role,
      name: PLAYER_NAMES[teamKey][index],
      number: index + 1,
      x: homeX,
      y: homeY,
      homeX,
      homeY,
      vx: 0,
      vy: 0,
      faceX: dir,
      faceY: 0,
      stamina: 100,
      sprinting: false,
      controlled: false,
      tackleCooldown: 0,
      aiPause: 0,
      aiPass: false,
      aiShoot: false,
      aiClear: false,
      aiPassTarget: null,
      // Goalkeeper distribution: how long this keeper has held the ball,
      // and the hold limit for this catch (set when the catch happens).
      gkHoldT: 0,
      gkHoldAt: 1,
      gkHoldAtLocked: false,
    };
  }
  const roles = ['GK', 'DF', 'DF2', 'MF', 'FW'];
  roles.forEach((role, i) => players.push(makePlayer('home', role, i)));
  roles.forEach((role, i) => players.push(makePlayer('away', role, i)));
  return players;
}
export function resetPositions(players, kickoffTeam) {
  for (const p of players) {
    const team = TEAMS[p.team];
    const spot = FORMATIONS[p.role];
    const dir = team.attackDir;
    p.x = PITCH.x + PITCH.w * (dir > 0 ? spot.fx : 1 - spot.fx);
    p.y = PITCH.y + PITCH.h * spot.fy;
    p.vx = 0;
    p.vy = 0;
    p.faceX = dir;
    p.faceY = 0;
    p.stamina = 100;
    p.tackleCooldown = 0;
  }
  const fw = players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  const mf = players.find((p) => p.team === kickoffTeam && p.role === 'MF');
  if (fw && mf) {
    fw.x = PITCH.x + PITCH.w / 2 - 26 * TEAMS[kickoffTeam].attackDir;
    fw.y = PITCH.y + PITCH.h / 2;
    mf.x = PITCH.x + PITCH.w / 2 + 26 * TEAMS[kickoffTeam].attackDir;
    mf.y = PITCH.y + PITCH.h / 2;
  }
}
export function nearestToBall(players, ball, teamKey, exclude) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (teamKey && p.team !== teamKey) continue;
    if (exclude && p === exclude) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
export function pickControlled(players, ball) {
  const carrier = ball.carrier;
  if (carrier && carrier.team === 'home') return carrier;
  return nearestToBall(players, ball, 'home');
}
function clampToPitch(p) {
  p.x = Math.max(PITCH.x - 6, Math.min(PITCH.x + PITCH.w + 6, p.x));
  p.y = Math.max(PITCH.y - 6, Math.min(PITCH.y + PITCH.h + 6, p.y));
}
function movePlayer(p, dx, dy, sprint, f, mult) {
  const scale = f || 1;
  let speed = BASE_SPEED * scale * (mult || 1);
  p.sprinting = false;
  if (sprint && p.stamina > STAMINA_FLOOR) {
    speed *= SPRINT_MULT;
    p.sprinting = true;
    p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * scale);
  } else {
    p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * scale);
  }
  if (p.stamina < STAMINA_FLOOR) speed *= 0.85;
  const len = Math.hypot(dx, dy);
  if (len > 0.01) {
    p.vx = (dx / len) * speed;
    p.vy = (dy / len) * speed;
    p.faceX = dx / len;
    p.faceY = dy / len;
  } else {
    const decay = Math.pow(0.7, scale);
    p.vx *= decay;
    p.vy *= decay;
  }
  p.x += p.vx;
  p.y += p.vy;
  clampToPitch(p);
}
function steerToward(p, tx, ty, speedScale, sprint, f) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    const decay = Math.pow(0.7, f || 1);
    p.vx *= decay;
    p.vy *= decay;
    return;
  }
  movePlayer(p, dx / d, dy / d, sprint, f, speedScale);
}
function goalkeeperSpot(p, ball) {
  const team = TEAMS[p.team];
  const goalX = team.goalX;
  const gx = goalX + (team.attackDir > 0 ? 26 : -26);
  const ty = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.32;
  return { x: gx, y: ty };
}
function supportSpot(p, ball, hasBall) {
  const team = TEAMS[p.team];
  const dir = team.attackDir;
  const shift = hasBall ? 0.14 : -0.06;
  let fx = FORMATIONS[p.role].fx + shift * dir;
  fx = Math.max(0.05, Math.min(0.95, fx));
  const hx = PITCH.x + PITCH.w * (dir > 0 ? fx : 1 - fx);
  const hy = PITCH.y + PITCH.h * FORMATIONS[p.role].fy;
  const pull = 0.25;
  return {
    x: hx + (ball.x - hx) * pull * 0.5,
    y: hy + (ball.y - hy) * pull,
  };
}
export function updatePlayers(players, ball, input, controlled, hasBallHome, dt, frameScale) {
  const f = frameScale || 1;
  for (const p of players) {
    if (p.tackleCooldown > 0) p.tackleCooldown -= f;
    if (p.aiPause > 0) p.aiPause -= f;
  }
  const carrier = ball.carrier;
  for (const p of players) {
    // A goalkeeper with the ball never reaches the dribble/pass/shoot code
    // below (the old GK branch ended in `continue`), so a keeper who caught
    // the ball held it forever while everyone else stood in support spots.
    // The keeper now stands still — no chasing their own ball, so a presser
    // can close in and tackle them like any other carrier — holds the ball
    // for about a second, then distributes: a short pass to the most open
    // defender, or a long kick upfield when nobody is open. The home keeper
    // only distributes on a hold while the player is idle; an active player
    // keeps control of their keeper.
    if (p.role === 'GK') {
      if (ball.carrier !== p) {
        p.gkHoldT = 0;
        p.gkHoldAtLocked = false;
      } else {
        const decay = Math.pow(0.7, f);
        p.vx *= decay;
        p.vy *= decay;
        const idle = p.team !== 'home' || (input.idleMs ? input.idleMs() > 500 : true);
        if (idle) {
          if (p.gkHoldT <= 0 && !p.gkHoldAtLocked) p.gkHoldAt = 0.8 + Math.random() * 0.4;
          p.gkHoldT += dt;
          if (p.gkHoldT >= p.gkHoldAt) {
            p.gkHoldT = 0;
            p.gkHoldAtLocked = false;
            const target = gkPassTarget(players, p);
            if (target) {
              p.aiPass = true;
              p.aiPassTarget = target;
            } else {
              p.aiClear = true;
            }
          }
        } else {
          p.gkHoldT = 0;
        }
        continue;
      }
    }
    if (p === controlled) continue;
    if (p.role === 'GK') {
      const spot = goalkeeperSpot(p, ball);
      // A shot flying at this keeper's goal: dive for where it will arrive —
      // but only once it is close enough to react to, and the keeper guesses
      // the arrival point with an error, so well-placed shots beat them.
      if (ball.isShot && !ball.carrier) {
        const goalX = TEAMS[p.team].goalX;
        const headingHere = (goalX < PITCH.x + PITCH.w / 2 && ball.vx < 0)
          || (goalX > PITCH.x + PITCH.w / 2 && ball.vx > 0);
        const closeEnough = Math.abs(ball.x - goalX) < GK_INTERCEPT_RANGE;
        if (headingHere && closeEnough && Math.abs(ball.vx) > 1) {
          const frames = Math.max(0, (goalX - ball.x) / ball.vx);
          const arriveY = ball.y + ball.vy * Math.min(frames, 40) + (ball.gkError || 0);
          steerToward(p, goalX + (TEAMS[p.team].attackDir > 0 ? 14 : -14), arriveY, 1, true, f);
          continue;
        }
      }
      const ballNear = Math.abs(ball.x - TEAMS[p.team].goalX) < 190 && Math.abs(ball.y - p.y) < 110;
      if (!ball.carrier && ballNear && ball.z < 10) steerToward(p, ball.x, ball.y, 1, false, f);
      else steerToward(p, spot.x, spot.y, 1, false, f);
      continue;
    }
    if (!ball.carrier && ball.passTarget === p) {
      steerToward(p, ball.x, ball.y, 1, false, f);
      continue;
    }
    const myTeamHasBall = carrier && carrier.team === p.team;
    if (!carrier) {
      // While idle, the controlled player presses too (see the idle press
      // below), so the AI chase decision ignores them: otherwise the
      // nearest AI would defer to the controlled player and nobody would
      // press. When the player is active, the old rule stands — the AI
      // defers to the player they control.
      const idle = input.idleMs ? input.idleMs() > 500 : false;
      const skip = idle && p.team === 'home' ? controlled : null;
      const closest = nearestToBall(players, ball, p.team, skip);
      if (closest === p) {
        // Pressing players get a small speed edge over the carrier
        // (PRESS_SPEED): a defender closing down must be able to run a
        // carrier down from behind, or a breakaway is unstoppable and
        // the match turns into a shooting gallery.
        steerToward(p, ball.x, ball.y, PRESS_SPEED, true, f);
      } else {
        const spot = supportSpot(p, ball, false);
        steerToward(p, spot.x, spot.y, 1, false, f);
      }
      continue;
    }
    if (myTeamHasBall) {
      if (carrier === p) {
        if (p.team === 'away') aiDribble(p, players, ball, f);
        continue;
      }
      const spot = supportSpot(p, ball, true);
      const lane = p.role === 'FW' ? 60 : 0;
      steerToward(p, spot.x + TEAMS[p.team].attackDir * lane, spot.y, 1, false, f);
    } else {
      // Second presser while idle: same exclusion as the loose-ball chase
      // above — the controlled player presses on their own, so the nearest
      // AI presses as well instead of deferring to them. A breakaway then
      // faces two pressers, not one chaser from behind at equal speed.
      const idle = input.idleMs ? input.idleMs() > 500 : false;
      const skip = idle && p.team === 'home' ? controlled : null;
      const closest = nearestToBall(players, ball, p.team, skip);
      if (closest === p) {
        // Press the carrier, not the ball: the ball rides 22px ahead of the
        // carrier's feet, and a presser steering at the ball stops on it 22px
        // away — outside the 19px tackle ring — and then just shadows the
        // carrier all the way to the box without ever tackling. Steering at
        // the carrier closes to contact, so tackles land on arrival exactly
        // as they did when the ball rode 18px ahead (inside the ring).
        const tgt = ball.carrier || ball;
        steerToward(p, tgt.x, tgt.y, PRESS_SPEED, true, f);
      } else {
        const spot = supportSpot(p, ball, false);
        steerToward(p, spot.x, spot.y, 1, false, f);
      }
    }
  }
  if (controlled) {
    // Idle press: no input for half a second and not carrying the ball — the
    // controlled player would otherwise stand still while the other team
    // walks to the box, and no AI presses either, because the nearest
    // player to the ball is the controlled one. So an idle controlled
    // player presses the carrier (or chases a loose ball) at a sprint, like
    // any AI presser. The moment the player gives input, control is theirs
    // again; an idle carrier is handled by idle auto-play, not here.
    const idleCtl = input.idleMs ? input.idleMs() > IDLE_AUTO_SECONDS * 1000 : false;
    // Tap-to-run: a touch target steers the controlled player until reached.
    const touch = input.getTouchTarget ? input.getTouchTarget() : null;
    if (idleCtl && ball.carrier !== controlled) {
      const tgt = ball.carrier || ball;
      steerToward(controlled, tgt.x, tgt.y, PRESS_SPEED, true, f);
    } else if (touch && touch.active) {
      const dx = touch.x - controlled.x;
      const dy = touch.y - controlled.y;
      const d = Math.hypot(dx, dy);
      if (d < 14) {
        if (input.clearTouchTarget) input.clearTouchTarget();
        movePlayer(controlled, 0, 0, false, f);
      } else {
        steerToward(controlled, touch.x, touch.y, 1, false, f);
      }
    } else {
      const mv = input.moveVector();
      movePlayer(controlled, mv.x, mv.y, input.isDown('sprint'), f);
    }
  }
  separatePlayers(players, ball);
}
function separatePlayers(players, ball) {
  // Nobody stands inside anyone else: push overlapping players apart.
  // Except the ball carrier against an opponent: a tackle needs contact, so
  // the presser is allowed to close in — otherwise separation would shove
  // the carrier backwards every frame and tackles could never land.
  const carrier = ball ? ball.carrier : null;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      if (carrier && a.team !== b.team && (a === carrier || b === carrier)) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < MIN_PLAYER_GAP && d > 0.01) {
        const push = (MIN_PLAYER_GAP - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        clampToPitch(a);
        clampToPitch(b);
      }
    }
  }
}
function aiDribble(p, players, ball, f) {
  const scale = f || 1;
  const team = TEAMS[p.team];
  const goal = { x: team.attackDir > 0 ? PITCH.x + PITCH.w : PITCH.x, y: PITCH.y + PITCH.h / 2 };
  const distGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
  const presser = nearestToBall(players, ball, 'home');
  const pressure = presser ? Math.hypot(presser.x - p.x, presser.y - p.y) : 999;
  if (distGoal < 210) {
    p.aiShoot = true;
    return;
  }
  if (pressure < 34 && Math.random() < 0.06 * scale) {
    p.aiPass = true;
    return;
  }
  const open = Math.sin(Date.now() / 900 + p.number) * 40;
  steerToward(p, goal.x, goal.y + open, 1, pressure < 60, scale);
}
function gkPassTarget(players, gk) {
  // The most open defender: nearest opponent far away wins, nearer wins ties.
  // A defender is only a safe outlet when genuinely open — the nearest
  // opponent 80px away or more. A defender with a presser 30px away is
  // tackled the instant they trap the keeper's pass, point-blank in front
  // of their own goal, so the keeper kicks long instead.
  let best = null;
  let bestScore = -Infinity;
  let bestOpen = 0;
  const oppTeam = gk.team === 'home' ? 'away' : 'home';
  for (const p of players) {
    if (p.team !== gk.team || p === gk) continue;
    if (p.role !== 'DF' && p.role !== 'DF2') continue;
    const dist = Math.hypot(p.x - gk.x, p.y - gk.y);
    if (dist < 30 || dist > 520) continue;
    const opp = nearestToBall(players, p, oppTeam);
    const open = opp ? Math.hypot(opp.x - p.x, opp.y - p.y) : 999;
    const score = Math.min(open, 120) - dist * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = p;
      bestOpen = open;
    }
  }
  if (best && bestOpen >= 80) return best;
  return null;
}
export function tryTrap(players, ball) {
  if (ball.carrier || ball.z > 14) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    // A goalkeeper smothers a shot: unlike an outfield trap, a shot is
    // caught at full speed when it reaches their gloves.
    if (p.role === 'GK' && ball.isShot && d < GK_SAVE_RADIUS) return p;
    if (d < 20 && (speed < 7.5 || (ball.passTarget === p && d < 26))) {
      return p;
    }
  }
  return null;
}
export function tryTackles(players, ball) {
  const carrier = ball.carrier;
  if (!carrier) return null;
  for (const p of players) {
    if (p.team === carrier.team || p.tackleCooldown > 0) continue;
    const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
    // A presser steers at the ball, which rides 22px ahead of the carrier's
    // feet, and stops on it — so measuring only the distance to the
    // carrier's centre lets a carrier never be tackled: the presser parks
    // on the ball 22px away, outside the 19px ring. In the old build the
    // ball rode 18px ahead, inside the ring, so reaching the ball was a
    // tackle; with the ball at 22px the same tackle needs the ball-contact
    // rule too. A tackle lands when the presser reaches the ball itself.
    const db = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < 19 || db < 16) {
      p.tackleCooldown = 45;
      return p;
    }
  }
  return null;
}
export function bestPassTarget(players, carrier, aimX, aimY) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of players) {
    if (p.team !== carrier.team || p === carrier) continue;
    const dx = p.x - carrier.x;
    const dy = p.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 520) continue;
    let score = -dist * 0.4;
    score += (p.x - carrier.x) * TEAMS[carrier.team].attackDir * 0.35;
    if (aimX !== undefined) {
      const ax = aimX - carrier.x;
      const ay = aimY - carrier.y;
      const ad = Math.hypot(ax, ay) || 1;
      const dot = (dx * ax + dy * ay) / (dist * ad);
      score += dot * 220;
    }
    const nearestOpp = nearestToBall(players, p, carrier.team === 'home' ? 'away' : 'home');
    if (nearestOpp) {
      const od = Math.hypot(nearestOpp.x - p.x, nearestOpp.y - p.y);
      score += Math.min(od, 90) * 0.5;
    }
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}
export function shootTarget(p) {
  const team = TEAMS[p.team];
  const goalX = team.attackDir > 0 ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const pick = Math.random() < 0.5 ? -1 : 1;
  return { x: goalX, y: cy + pick * (GOAL_MOUTH / 2 - 26) };
}
export function shotPower(flow) {
  let power = SHOT_SPEED;
  if (flow >= 3) power *= 1 + FLOW_SHOT_BONUS;
  return power;
}
export function drawPlayers(ctx, players, ball, controlled, time, switchT) {
  const sorted = [...players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = TEAMS[p.team];
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p === controlled) {
      // Foot ring plus the player's name, flashing briefly after a switch,
      // so the controlled player is obvious at a glance.
      const sinceSwitch = switchT ? time - switchT : 9999;
      const flashing = sinceSwitch < 700;
      const pulse = flashing ? 0.55 + 0.45 * Math.sin(time / 70) : 1;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = flashing ? 4 : 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 10, PLAYER_RADIUS + 7, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3;
      ctx.strokeText(p.name, p.x, p.y - PLAYER_RADIUS - 12);
      ctx.fillText(p.name, p.x, p.y - PLAYER_RADIUS - 12);
      ctx.restore();
    }
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    const barW = 26;
    const barY = p.y + PLAYER_RADIUS + 5;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - barW / 2, barY, barW, 4);
    ctx.fillStyle = p.stamina > 40 ? '#4ade80' : p.stamina > 20 ? '#facc15' : '#ef4444';
    ctx.fillRect(p.x - barW / 2, barY, barW * (p.stamina / 100), 4);
    if (p.role === 'GK') {
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText('GK', p.x, p.y - PLAYER_RADIUS - 7);
    }
  }
}
