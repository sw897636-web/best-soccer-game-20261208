// players.js — the two teams: movement, stamina, switching, AI pressing and support.
// One clear job: every footballer on the pitch. The ball and the match ask it what happens.
import {
  PITCH, PLAYER_RADIUS, BASE_SPEED, SPRINT_MULT, STAMINA_DRAIN, STAMINA_REGEN,
  STAMINA_FLOOR, TEAMS, FORMATIONS, PLAYER_NAMES, SHOT_SPEED, FLOW_SHOT_BONUS,
  GOAL_MOUTH,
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
export function nearestToBall(players, ball, teamKey) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (teamKey && p.team !== teamKey) continue;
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
function movePlayer(p, dx, dy, sprint) {
  let speed = BASE_SPEED;
  p.sprinting = false;
  if (sprint && p.stamina > STAMINA_FLOOR) {
    speed *= SPRINT_MULT;
    p.sprinting = true;
    p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN);
  } else {
    p.stamina = Math.min(100, p.stamina + STAMINA_REGEN);
  }
  if (p.stamina < STAMINA_FLOOR) speed *= 0.85;
  const len = Math.hypot(dx, dy);
  if (len > 0.01) {
    p.vx = (dx / len) * speed;
    p.vy = (dy / len) * speed;
    p.faceX = dx / len;
    p.faceY = dy / len;
  } else {
    p.vx *= 0.7;
    p.vy *= 0.7;
  }
  p.x += p.vx;
  p.y += p.vy;
  clampToPitch(p);
}
function steerToward(p, tx, ty, speedScale, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= 0.7;
    p.vy *= 0.7;
    return;
  }
  movePlayer(p, dx / d, dy / d, sprint);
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
export function updatePlayers(players, ball, input, controlled, hasBallHome, dt) {
  for (const p of players) {
    if (p.tackleCooldown > 0) p.tackleCooldown -= 1;
    if (p.aiPause > 0) p.aiPause -= 1;
  }
  const carrier = ball.carrier;
  for (const p of players) {
    if (p === controlled) continue;
    if (p.role === 'GK') {
      const spot = goalkeeperSpot(p, ball);
      const ballNear = Math.abs(ball.x - TEAMS[p.team].goalX) < 190 && Math.abs(ball.y - p.y) < 110;
      if (!ball.carrier && ballNear && ball.z < 10) steerToward(p, ball.x, ball.y, 1, false);
      else steerToward(p, spot.x, spot.y, 1, false);
      continue;
    }
    if (!ball.carrier && ball.passTarget === p) {
      steerToward(p, ball.x, ball.y, 1, false);
      continue;
    }
    const myTeamHasBall = carrier && carrier.team === p.team;
    if (!carrier) {
      const closest = nearestToBall(players, ball, p.team);
      if (closest === p) {
        steerToward(p, ball.x, ball.y, 1, true);
      } else {
        const spot = supportSpot(p, ball, false);
        steerToward(p, spot.x, spot.y, 1, false);
      }
      continue;
    }
    if (myTeamHasBall) {
      if (carrier === p) {
        if (p.team === 'away') aiDribble(p, players, ball);
        continue;
      }
      const spot = supportSpot(p, ball, true);
      const lane = p.role === 'FW' ? 60 : 0;
      steerToward(p, spot.x + TEAMS[p.team].attackDir * lane, spot.y, 1, false);
    } else {
      const closest = nearestToBall(players, ball, p.team);
      if (closest === p) {
        steerToward(p, ball.x, ball.y, 1, true);
      } else {
        const spot = supportSpot(p, ball, false);
        steerToward(p, spot.x, spot.y, 1, false);
      }
    }
  }
  if (controlled) {
    const mv = input.moveVector();
    movePlayer(controlled, mv.x, mv.y, input.isDown('sprint'));
  }
}
function aiDribble(p, players, ball) {
  const team = TEAMS[p.team];
  const goal = { x: team.attackDir > 0 ? PITCH.x + PITCH.w : PITCH.x, y: PITCH.y + PITCH.h / 2 };
  const distGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
  const presser = nearestToBall(players, ball, 'home');
  const pressure = presser ? Math.hypot(presser.x - p.x, presser.y - p.y) : 999;
  if (distGoal < 210) {
    p.aiShoot = true;
    return;
  }
  if (pressure < 34 && Math.random() < 0.06) {
    p.aiPass = true;
    return;
  }
  const open = Math.sin(Date.now() / 900 + p.number) * 40;
  steerToward(p, goal.x, goal.y + open, 1, pressure < 60);
}
export function tryTrap(players, ball) {
  if (ball.carrier || ball.z > 14) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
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
    if (d < 19) {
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
export function drawPlayers(ctx, players, ball, controlled, time) {
  const sorted = [...players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = TEAMS[p.team];
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p === controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 12);
      ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 20);
      ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 20);
      ctx.closePath();
      ctx.fill();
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
