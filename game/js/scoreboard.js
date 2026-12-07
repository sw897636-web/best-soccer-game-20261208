// scoreboard.js — the HUD: score, clock, flow meter, stamina and messages.
// One clear job: everything the screen tells the player, drawn over the pitch.
import { TEAMS, VIEW_W, VIEW_H, MATCH_SECONDS } from './config.js';
export function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
export function drawScoreboard(ctx, match) {
  const w = 560;
  const x = (VIEW_W - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(10,20,14,0.88)';
  roundRect(ctx, x, y, w, 58, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, 58, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.beginPath();
  ctx.arc(x + 26, y + 20, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS.home.name, x + 44, y + 20);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.beginPath();
  ctx.arc(x + 26, y + 44, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(TEAMS.away.name, x + 44, y + 44);
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.score.home}  -  ${match.score.away}`, x + w / 2 + 30, y + 30);
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = match.secondsLeft <= 10 ? '#f87171' : '#ffd166';
  ctx.fillText(formatClock(match.secondsLeft), x + w - 52, y + 30);
  ctx.font = 'bold 11px sans-serif';
  ctx.fillStyle = '#9ca3af';
  ctx.textAlign = 'right';
  ctx.fillText('SUNSET STREET CUP', x + w - 14, y + 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#d1d5db';
  ctx.font = '13px sans-serif';
  const flowLabel = match.flow >= 3 ? `FLOW x${match.flow} — shots boosted!` : `Flow x${match.flow} — link 3 passes to boost shots`;
  ctx.fillText(flowLabel, 16, 26);
  if (match.controlled) {
    const p = match.controlled;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`${p.name}  #${p.number}  stamina`, 16, 46);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(16, 54, 150, 8);
    ctx.fillStyle = p.stamina > 40 ? '#4ade80' : p.stamina > 20 ? '#facc15' : '#ef4444';
    ctx.fillRect(16, 54, 150 * (p.stamina / 100), 8);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#d1d5db';
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD move · Shift sprint · J pass · K shoot · Click: pass / shoot · P pause · M mute', VIEW_W - 16, VIEW_H - 12);
  void MATCH_SECONDS;
}
export function drawBanner(ctx, text, sub, progress) {
  const w = 520;
  const h = 110;
  const x = (VIEW_W - w) / 2;
  const y = 210;
  const alpha = progress < 0.15 ? progress / 0.15 : progress > 0.8 ? (1 - progress) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = 'rgba(10,20,14,0.92)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW_W / 2, y + 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px sans-serif';
  ctx.fillText(sub, VIEW_W / 2, y + 84);
  ctx.restore();
}
export function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(8,18,12,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const bob = Math.sin(time / 600) * 6;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('SUNSET STREET CUP', VIEW_W / 2, 190 + bob);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px sans-serif';
  ctx.fillText('Ember Foxes  vs  Azure Tide  —  5-a-side, 2:00, winner takes the street', VIEW_W / 2, 258);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#d1d5db';
  ctx.fillText('Move with WASD or arrows. Hold Shift to sprint — sprinting drains stamina.', VIEW_W / 2, 320);
  ctx.fillText('J passes to a team-mate, K shoots, or click the pitch to pass or shoot there.', VIEW_W / 2, 348);
  ctx.fillText('Link 3 passes to build FLOW and boost your shots. First to the final whistle wins.', VIEW_W / 2, 376);
  const pulse = 0.6 + 0.4 * Math.sin(time / 300);
  ctx.fillStyle = `rgba(255,209,102,${pulse})`;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW_W / 2, 452);
  ctx.fillStyle = '#9ca3af';
  ctx.font = '15px sans-serif';
  ctx.fillText('A complete match: pitch, two goals, two teams, scoreboard and clock — 2:00, then full time.', VIEW_W / 2, 510);
}
export function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(8,18,12,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText('FULL TIME', VIEW_W / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(`${TEAMS.home.name} ${match.score.home} - ${match.score.away} ${TEAMS.away.name}`, VIEW_W / 2, 290);
  let verdict = "It's a draw — the street stays split.";
  if (match.score.home > match.score.away) verdict = 'Ember Foxes take the street!';
  if (match.score.away > match.score.home) verdict = 'Azure Tide take the street!';
  ctx.font = '24px sans-serif';
  ctx.fillStyle = '#d1d5db';
  ctx.fillText(verdict, VIEW_W / 2, 350);
  ctx.font = '18px sans-serif';
  ctx.fillText(`Passes completed: ${match.passes}   Shots: ${match.shots}   Goals: ${match.score.home + match.score.away}`, VIEW_W / 2, 396);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press R to play again', VIEW_W / 2, 460);
}
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,18,12,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#d1d5db';
  ctx.fillText('Press P to resume', VIEW_W / 2, VIEW_H / 2 + 32);
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
