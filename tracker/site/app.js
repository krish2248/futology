// FUTOLOGY tracker front-end: renders data/tracker.json (written daily by the pipeline).
const CLUB_COLOURS = {
  Dortmund: ['#fde100', '#0b0d12'], 'Bayern Munich': ['#dc052d', '#fff'], Leverkusen: ['#e32221', '#fff'], 'RB Leipzig': ['#dd0741', '#fff'],
  Stuttgart: ['#e32219', '#fff'], Freiburg: ['#e2001a', '#fff'], 'Ein Frankfurt': ['#e1000f', '#fff'], Wolfsburg: ['#65b32e', '#0b0d12'],
  "M'gladbach": ['#ffffff', '#0b0d12'], Hoffenheim: ['#1961b5', '#fff'], 'Werder Bremen': ['#1d9053', '#fff'], 'Union Berlin': ['#eb1923', '#fff'],
  Arsenal: ['#ef0107', '#fff'], Liverpool: ['#c8102e', '#fff'], 'Man City': ['#6cabdd', '#0b0d12'], 'Man United': ['#da291c', '#fff'],
  Chelsea: ['#034694', '#fff'], Tottenham: ['#ffffff', '#132257'], Newcastle: ['#ffffff', '#0b0d12'], 'Aston Villa': ['#95bfe5', '#670e36'],
};
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pct = (x) => `${Math.round(x * 100)}%`;
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

let data;
let league = store.get('futology:league', 'D1');
let follow = store.get('futology:follow', '');

function applyClubTheme() {
  const c = CLUB_COLOURS[follow];
  document.documentElement.style.setProperty('--club', c ? c[0] : 'var(--accent)');
  document.documentElement.style.setProperty('--club-2', c ? c[1] : '#0b0d12');
}

function metric(label, v, win) {
  return `<div class="metric ${win ? 'win' : ''}"><b>${v == null ? '–' : v.toFixed(3)}</b><span>${label}</span></div>`;
}

function renderAccuracy() {
  const bt = data.backtest;
  const live = data.live.summary;
  const std = bt.seasonToDate;
  const best = Math.min(bt.model.logLoss, bt.bookmaker.logLoss, bt.baseline.logLoss);
  const season = (s) => `20${s.slice(0, 2)}/${s.slice(2)}`;
  let html = '';
  if (live.n > 0) {
    html += `<p><b>Live record</b> — ${live.n} predictions logged before kickoff and since settled:</p><div class="metrics">${metric('model log-loss', live.modelLogLoss, live.modelLogLoss <= (live.bookLogLoss ?? 9))}${metric('bookmaker log-loss', live.bookLogLoss, live.bookLogLoss < live.modelLogLoss)}${metric('model Brier', live.modelBrier)}</div>${weeklyChart()}`;
  } else {
    html += `<p class="verdict">The live record starts with the next fixture list: predictions are logged before kickoff and scored after the match. Nothing is backfilled.</p>`;
  }
  html += `<p><b>Backtest</b> on ${bt.testSeasons.map(season).join(' and ')} (${bt.nTest.toLocaleString()} matches the model never saw; trained on ${bt.trainSeasons.map(season).join(', ')}):</p>
    <div class="metrics">${metric('model log-loss', bt.model.logLoss, bt.model.logLoss === best)}${metric('bookmakers', bt.bookmaker.logLoss, bt.bookmaker.logLoss === best)}${metric('naive baseline', bt.baseline.logLoss, bt.baseline.logLoss === best)}</div>
    <p class="verdict">The model beats the naive baseline (${bt.baseline.logLoss.toFixed(3)} → ${bt.model.logLoss.toFixed(3)}) but not the bookmakers' closing odds (${bt.bookmaker.logLoss.toFixed(3)}). It picks the right outcome ${pct(bt.model.accuracy)} of the time vs ${pct(bt.bookmaker.accuracy)} for the bookmakers' favourite.</p>`;
  if (std) html += `<p class="muted">This season so far (${std.n} matches, model frozen in summer): model ${std.model.logLoss.toFixed(3)}, bookmakers ${std.bookmaker.logLoss.toFixed(3)}, baseline ${std.baseline.logLoss.toFixed(3)}.</p>`;
  $('#accuracy .body').innerHTML = html;
}

function weeklyChart() {
  const w = data.live.weekly;
  if (w.length < 2) return '';
  const W = 460, H = 160, P = 30;
  const ys = w.flatMap((r) => [r.modelBrier, r.bookBrier].filter((x) => x != null));
  const lo = Math.min(...ys) * 0.95, hi = Math.max(...ys) * 1.05;
  const X = (i) => P + (i / (w.length - 1)) * (W - 2 * P);
  const Y = (v) => H - P - ((v - lo) / (hi - lo)) * (H - 2 * P);
  const line = (k) => w.map((r, i) => (r[k] == null ? '' : `${i ? 'L' : 'M'}${X(i)} ${Y(r[k])}`)).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weekly Brier score, model vs bookmakers"><path class="line" d="${line('modelBrier')}"/><path class="line2" d="${line('bookBrier')}"/><text x="${P}" y="14">Brier per week — solid: model, dashed: bookmakers</text></svg>`;
}

function renderUpcoming() {
  const up = data.upcoming.filter((e) => e.league === league);
  if (!up.length) {
    $('#upcoming .body').innerHTML = `<p class="muted">No upcoming ${esc(data.leagues[league].name)} fixtures published yet. The fixture list usually appears on Tuesday or Wednesday; predictions are added automatically the next morning.</p>`;
    return;
  }
  $('#upcoming .body').innerHTML = up
    .slice(0, 12)
    .map((e) => {
      const [h, d, a] = e.p;
      const when = new Date(e.date).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      return `<div class="pred"><div class="teams"><span>${esc(e.home)}</span><span class="muted">${when}</span><span>${esc(e.away)}</span></div>
        <div class="probs" aria-label="Model: home ${pct(h)}, draw ${pct(d)}, away ${pct(a)}"><span class="h" style="width:${h * 100}%">${pct(h)}</span><span class="d" style="width:${d * 100}%">${pct(d)}</span><span class="a" style="width:${a * 100}%">${pct(a)}</span></div>
        ${e.book ? `<div class="probs book" title="Bookmakers: ${e.book.map(pct).join(' / ')}"><span class="h" style="width:${e.book[0] * 100}%"></span><span class="d" style="width:${e.book[1] * 100}%"></span><span class="a" style="width:${e.book[2] * 100}%"></span></div>` : ''}</div>`;
    })
    .join('') + '<p class="muted">Thick bar: model. Thin bar: bookmakers (overround removed). Logged before kickoff.</p>';
}

function renderTable() {
  const L = data.leagues[league];
  $('#table h2').textContent = `${L.name} ${L.season}`;
  $('#table .body').innerHTML = `<table><thead><tr><th>#</th><th>Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th><th>Form</th></tr></thead><tbody>${L.table
    .map((t) => `<tr class="${t.team === follow ? 'mine' : ''}"><td>${t.pos}</td><td>${esc(t.team)}</td><td>${t.p}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td><td>${t.gf}</td><td>${t.ga}</td><td>${t.gd > 0 ? '+' : ''}${t.gd}</td><td><b>${t.pts}</b></td><td><span class="form">${t.form.map((f) => `<i class="${f}">${f}</i>`).join('')}</span></td></tr>`)
    .join('')}</tbody></table>`;
  $('#results .body').innerHTML = `<div class="results"><ul>${L.results.slice(0, 14).map((r) => `<li><span class="muted">${r.date.slice(5)}</span><span class="h">${esc(r.home)}</span><span class="s">${r.score}</span><span>${esc(r.away)}</span></li>`).join('')}</ul></div>`;
}

function renderClub() {
  const L = data.leagues[league];
  const teams = L.elo.map((e) => e.team);
  const pick = teams.includes(follow) ? follow : teams[0];
  const t = L.elo.find((e) => e.team === pick);
  const W = 700, H = 240, P = 36;
  const hist = t.history;
  const vs = hist.map((h) => h[1]);
  const lo = Math.min(...vs) - 10, hi = Math.max(...vs) + 10;
  const X = (i) => P + (i / Math.max(1, hist.length - 1)) * (W - 2 * P);
  const Y = (v) => H - P - ((v - lo) / (hi - lo)) * (H - 2 * P);
  $('#club .body').innerHTML = `<label class="club-pick">Club <select id="club-sel">${teams.map((x) => `<option ${x === pick ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
    <p><b>${esc(pick)}</b>: Elo ${Math.round(t.elo)} — ranked ${teams.indexOf(pick) + 1} of ${teams.length} by strength.</p>
    <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Elo rating of ${esc(pick)} over the last ${hist.length} matches">
      <g class="grid">${[0, 0.5, 1].map((f) => `<line x1="${P}" x2="${W - P}" y1="${P + f * (H - 2 * P)}" y2="${P + f * (H - 2 * P)}"/><text x="2" y="${P + f * (H - 2 * P) + 4}">${Math.round(hi - f * (hi - lo))}</text>`).join('')}</g>
      <path class="line" d="${hist.map((h, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(h[1])}`).join(' ')}"/>
      <text x="${P}" y="${H - 8}">${hist[0][0]}</text><text x="${W - P}" y="${H - 8}" text-anchor="end">${hist[hist.length - 1][0]}</text>
    </svg>`;
  $('#club-sel').addEventListener('change', (e) => setFollow(e.target.value));
}

function renderCalibration() {
  const r = data.backtest.reliability;
  const W = 260, H = 260, P = 30;
  const X = (v) => P + v * (W - 2 * P);
  const Y = (v) => H - P - v * (H - 2 * P);
  $('#calib .body').innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Reliability diagram for home-win probabilities">
    <line class="diag" x1="${X(0)}" y1="${Y(0)}" x2="${X(1)}" y2="${Y(1)}"/>
    <path class="line" d="${r.map((b, i) => `${i ? 'L' : 'M'}${X(b.predicted)} ${Y(b.observed)}`).join(' ')}"/>
    ${r.map((b) => `<circle cx="${X(b.predicted)}" cy="${Y(b.observed)}" r="${Math.min(7, 2 + Math.sqrt(b.n) / 4)}"><title>predicted ${pct(b.predicted)}, happened ${pct(b.observed)} (n=${b.n})</title></circle>`).join('')}
    <text x="${W / 2}" y="${H - 6}" text-anchor="middle">predicted home-win chance</text><text x="10" y="${H / 2}" transform="rotate(-90 10 ${H / 2})" text-anchor="middle">how often it happened</text></svg>
    <p class="muted">On the dashed line, "60%" means it happens 60% of the time. Points are held-out matches grouped by predicted probability.</p>`;
}

function setFollow(team) {
  follow = team;
  store.set('futology:follow', team);
  $('#follow').value = team;
  applyClubTheme();
  render();
}

function render() {
  document.querySelectorAll('[data-lg]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.lg === league)));
  renderAccuracy();
  renderUpcoming();
  renderTable();
  renderClub();
  renderCalibration();
}

async function boot() {
  data = await (await fetch('data/tracker.json', { cache: 'no-cache' })).json();
  const updated = new Date(data.updated);
  $('#updated').innerHTML = `Data updated ${updated.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })} · model <code>${esc(data.model)}</code>`;
  const all = [...new Set(Object.values(data.leagues).flatMap((l) => l.table.map((t) => t.team)))].sort();
  $('#follow').innerHTML += all.map((t) => `<option>${esc(t)}</option>`).join('');
  $('#follow').value = follow;
  $('#follow').addEventListener('change', (e) => {
    const t = e.target.value;
    const lg = Object.entries(data.leagues).find(([, l]) => l.table.some((r) => r.team === t));
    if (lg) {
      league = lg[0];
      store.set('futology:league', league);
    }
    setFollow(t);
  });
  document.querySelectorAll('[data-lg]').forEach((b) =>
    b.addEventListener('click', () => {
      league = b.dataset.lg;
      store.set('futology:league', league);
      render();
    }),
  );
  applyClubTheme();
  render();
}
boot().catch((e) => {
  document.querySelector('main').insertAdjacentHTML('afterbegin', `<p class="card">Couldn't load the data (${esc(e.message)}). Try again in a minute.</p>`);
});
