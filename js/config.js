// config.js — every number that shapes Sunset Street Cup: pitch, teams, match length.
// One clear job: constants only, no logic, so tuning never touches the engine.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const PITCH = { x: 80, y: 110, w: 1120, h: 500 };
export const GOAL_MOUTH = 150;
export const GOAL_DEPTH = 26;
export const CROSSBAR_Z = 30;
export const MATCH_SECONDS = 120;
export const KICKOFF_GRACE_SECONDS = 2.5;
export const IDLE_AUTO_SECONDS = 0.5;
export const AUTO_PASS_EVERY_SECONDS = 1.4;
export const GK_SAVE_RADIUS = 20;
export const GK_INTERCEPT_RANGE = 380;
export const GK_AIM_ERROR = 70;
export const MIN_PLAYER_GAP = 24;
export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 7;
export const BASE_SPEED = 2.7;
export const SPRINT_MULT = 1.55;
// Pressing speed edge: a player closing down the ball carrier moves 12%
// faster than a carrier dribbling. Without it, a presser chasing from
// behind at exactly the carrier's speed never closes the gap, so a
// breakaway is unstoppable and the match becomes a shooting gallery.
// The edge applies to pressers on both teams (see players.js).
export const PRESS_SPEED = 1.12;
export const STAMINA_DRAIN = 0.9;
export const STAMINA_REGEN = 0.35;
export const STAMINA_FLOOR = 20;
export const PASS_SPEED = 9.5;
export const SHOT_SPEED = 14;
export const FLOW_SHOT_BONUS = 0.25;
export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Foxes',
    short: 'EMB',
    shirt: '#e8491d',
    trim: '#ffd166',
    socks: '#7a1f0d',
    attackDir: 1,
    goalX: PITCH.x,
  },
  away: {
    key: 'away',
    name: 'Azure Tide',
    short: 'AZU',
    shirt: '#2563eb',
    trim: '#7dd3fc',
    socks: '#172554',
    attackDir: -1,
    goalX: PITCH.x + PITCH.w,
  },
};
export const FORMATIONS = {
  GK: { fx: 0.03, fy: 0.5 },
  DF: { fx: 0.24, fy: 0.28 },
  DF2: { fx: 0.24, fy: 0.72 },
  MF: { fx: 0.48, fy: 0.5 },
  FW: { fx: 0.68, fy: 0.5 },
};
export const PLAYER_NAMES = {
  home: ['Ash', 'Bram', 'Cleo', 'Dax', 'Ember'],
  away: ['Marin', 'Nia', 'Orin', 'Sable', 'Tide'],
};
