// MeetingROI — local-first meeting rating app
// All data lives in localStorage. Nothing is sent anywhere.

const STORE_KEY = 'meetingroi.v1';
const SETTINGS_KEY = 'meetingroi.settings.v1';

const defaultSettings = { hourlyRate: 75, name: '' };

function loadData() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; }
  catch { return []; }
}
function saveData(data) { localStorage.setItem(STORE_KEY, JSON.stringify(data)); }
function loadSettings() {
  try { return { ...defaultSettings, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}) }; }
  catch { return { ...defaultSettings }; }
}
function saveSettings(s) { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); }

let data = loadData();
let settings = loadSettings();
let currentRange = 7;
const formState = { needed: null, alternative: null, energy: null };

// ---------- CHIP GROUPS ----------
document.querySelectorAll('.chip-group').forEach(group => {
  const name = group.dataset.name;
  group.addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    group.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    formState[name] = btn.dataset.val;
  });
});

// ---------- FORM SUBMIT ----------
const form = document.getElementById('rate-form');
const formMsg = document.getElementById('form-msg');

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = document.getElementById('f-title').value.trim();
  const organizer = document.getElementById('f-organizer').value.trim();
  const duration = parseInt(document.getElementById('f-duration').value, 10);
  const attendees = parseInt(document.getElementById('f-attendees').value, 10);
  const type = document.getElementById('f-type').value;
  const notes = document.getElementById('f-notes').value.trim();

  if (!formState.needed || !formState.alternative || !formState.energy) {
    formMsg.textContent = 'Please answer all three questions.';
    formMsg.style.color = 'var(--accent)';
    return;
  }

  const rating = {
    id: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
    createdAt: Date.now(),
    title, organizer, duration, attendees, type, notes,
    needed: formState.needed,
    alternative: formState.alternative,
    energy: parseInt(formState.energy, 10),
  };
  data.unshift(rating);
  saveData(data);

  formMsg.textContent = '✓ Saved. Dashboard updated.';
  formMsg.style.color = 'var(--success)';
  form.reset();
  document.querySelectorAll('.chip.active').forEach(c => c.classList.remove('active'));
  formState.needed = formState.alternative = formState.energy = null;
  render();
  setTimeout(() => formMsg.textContent = '', 3000);
});

// ---------- DEMO DATA ----------
document.getElementById('seed-demo').addEventListener('click', () => {
  if (data.length > 0 && !confirm('This will add demo data to your existing ratings. Continue?')) return;
  const demo = generateDemoData();
  data = demo.concat(data);
  saveData(data);
  render();
  formMsg.textContent = '✓ Demo data loaded.';
  formMsg.style.color = 'var(--success)';
  setTimeout(() => formMsg.textContent = '', 3000);
});

function generateDemoData() {
  const organizers = ['Sarah (VP Product)', 'Mark (CEO)', 'Priya (Eng Lead)', 'Dan (Marketing)', 'Alex (Sales)', 'Jamie (HR)'];
  const titles = ['Weekly sync', 'Quarterly planning', 'Roadmap review', 'Status update', 'All-hands', 'Strategy offsite',
    'Budget review', 'Design crit', 'Sprint planning', 'Retrospective', '1:1 check-in', 'Client kickoff'];
  const types = ['Standup', 'Sync / status', 'Decision-making', 'Brainstorm', '1:1', 'All-hands'];
  const out = [];
  const now = Date.now();
  for (let i = 0; i < 24; i++) {
    const daysAgo = Math.floor(Math.random() * 28);
    const r = Math.random();
    const needed = r < 0.35 ? 'no' : r < 0.65 ? 'maybe' : 'yes';
    const altRoll = Math.random();
    const alternative = needed === 'no'
      ? (altRoll < 0.5 ? 'async' : altRoll < 0.8 ? 'skipped' : 'shorter')
      : (altRoll < 0.4 ? 'good' : altRoll < 0.75 ? 'shorter' : 'async');
    out.push({
      id: `demo-${i}`,
      createdAt: now - daysAgo * 86400000 - Math.random() * 86400000,
      title: titles[i % titles.length],
      organizer: organizers[Math.floor(Math.random() * organizers.length)],
      duration: [15, 30, 30, 45, 60, 60, 90][Math.floor(Math.random() * 7)],
      attendees: 2 + Math.floor(Math.random() * 15),
      type: types[Math.floor(Math.random() * types.length)],
      notes: '',
      needed,
      alternative,
      energy: 1 + Math.floor(Math.random() * 5),
    });
  }
  return out;
}

// ---------- RANGE TABS ----------
document.querySelectorAll('.range-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.range-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    currentRange = tab.dataset.range === 'all' ? 'all' : parseInt(tab.dataset.range, 10);
    render();
  });
});

// ---------- SETTINGS ----------
document.getElementById('set-rate').value = settings.hourlyRate;
document.getElementById('set-name').value = settings.name;
document.getElementById('set-rate').addEventListener('input', (e) => {
  settings.hourlyRate = parseInt(e.target.value, 10) || 0;
  saveSettings(settings); render();
});
document.getElementById('set-name').addEventListener('input', (e) => {
  settings.name = e.target.value; saveSettings(settings); render();
});
document.getElementById('wipe-data').addEventListener('click', () => {
  if (!confirm('Delete ALL meeting ratings? This cannot be undone.')) return;
  data = []; saveData(data); render();
});
document.getElementById('export-csv').addEventListener('click', () => {
  const headers = ['date','title','organizer','duration_min','attendees','type','needed','alternative','energy','notes'];
  const rows = data.map(r => [
    new Date(r.createdAt).toISOString(), r.title, r.organizer, r.duration, r.attendees,
    r.type, r.needed, r.alternative, r.energy, (r.notes || '').replace(/"/g, '""')
  ]);
  const csv = [headers, ...rows].map(row => row.map(v => `"${v}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `meetingroi-${Date.now()}.csv`; a.click();
  URL.revokeObjectURL(url);
});

// ---------- SHARE ----------
document.getElementById('copy-share-text').addEventListener('click', () => {
  const { hours, cost, asyncPct, worst } = getMetrics('all');
  const text = `This week: ${hours.toFixed(1)}h in meetings, $${Math.round(cost)} burned, ${asyncPct}% could've been async.\n\nBiggest time-sink: ${worst || 'N/A'}\n\nTracked with MeetingROI.`;
  navigator.clipboard.writeText(text);
  const btn = document.getElementById('copy-share-text');
  const orig = btn.textContent;
  btn.textContent = '✓ Copied!';
  setTimeout(() => btn.textContent = orig, 2000);
});
document.getElementById('download-share').addEventListener('click', () => {
  const card = document.getElementById('share-card');
  const win = window.open('', '_blank');
  if (!win) { alert('Popup blocked. Please allow popups to download.'); return; }
  win.document.write(`<html><head><title>MeetingROI — Share</title>
    <style>body{margin:0;background:#0b0d12;display:flex;align-items:center;justify-content:center;min-height:100vh;font-family:Inter,sans-serif;padding:20px}</style>
    </head><body>${card.outerHTML}<p style="color:#8a93a6;position:fixed;bottom:20px;font-size:12px">Right-click → Save image, or screenshot</p></body></html>`);
  win.document.close();
});

// ---------- METRICS ----------
function filterByRange(items, range) {
  if (range === 'all') return items;
  const cutoff = Date.now() - range * 86400000;
  return items.filter(r => r.createdAt >= cutoff);
}

function getMetrics(range) {
  const filtered = filterByRange(data, range);
  const count = filtered.length;
  const totalMinutes = filtered.reduce((s, r) => s + r.duration, 0);
  const hours = totalMinutes / 60;
  const attendeeMinutes = filtered.reduce((s, r) => s + r.duration * r.attendees, 0);
  const attendeeHours = attendeeMinutes / 60;

  const wastedMinutes = filtered
    .filter(r => r.needed === 'no')
    .reduce((s, r) => s + r.duration * r.attendees, 0);
  const cost = (wastedMinutes / 60) * settings.hourlyRate;

  const neededCount = filtered.filter(r => r.needed === 'yes').length;
  const neededPct = count ? Math.round((neededCount / count) * 100) : 0;

  const avgEnergy = count ? (filtered.reduce((s, r) => s + r.energy, 0) / count).toFixed(1) : '—';

  const asyncCount = filtered.filter(r => r.alternative === 'async' || r.alternative === 'skipped').length;
  const asyncPct = count ? Math.round((asyncCount / count) * 100) : 0;

  // leaderboard — by wasted-time score
  const orgMap = new Map();
  for (const r of filtered) {
    const key = r.organizer;
    const existing = orgMap.get(key) || { organizer: key, meetings: 0, totalMins: 0, wastedScore: 0, needed: 0, notNeeded: 0 };
    existing.meetings++;
    existing.totalMins += r.duration;
    if (r.needed === 'no') { existing.wastedScore += r.duration * r.attendees; existing.notNeeded++; }
    else if (r.needed === 'maybe') { existing.wastedScore += r.duration * r.attendees * 0.4; }
    else existing.needed++;
    orgMap.set(key, existing);
  }
  const leaderboard = Array.from(orgMap.values())
    .filter(o => o.wastedScore > 0)
    .sort((a, b) => b.wastedScore - a.wastedScore);

  const worst = leaderboard[0]?.organizer || null;

  // breakdown by alternative
  const altCounts = { good: 0, shorter: 0, async: 0, skipped: 0 };
  for (const r of filtered) altCounts[r.alternative] = (altCounts[r.alternative] || 0) + 1;

  return { count, hours, attendeeHours, cost, neededPct, avgEnergy, asyncPct, leaderboard, worst, altCounts };
}

// ---------- RENDER ----------
function render() {
  const m = getMetrics(currentRange);
  const all = getMetrics('all');

  // Hero stats
  document.getElementById('stat-meetings').textContent = all.count;
  const weekMetrics = getMetrics(7);
  document.getElementById('stat-hours').textContent = `${weekMetrics.attendeeHours.toFixed(1)}h`;
  document.getElementById('stat-cost').textContent = `$${Math.round(weekMetrics.cost).toLocaleString()}`;

  // Dashboard
  document.getElementById('m-count').textContent = m.count;
  document.getElementById('m-count-sub').textContent = currentRange === 'all' ? 'all time' : `last ${currentRange} days`;
  document.getElementById('m-hours').textContent = `${m.attendeeHours.toFixed(1)}h`;
  document.getElementById('m-cost').textContent = `$${Math.round(m.cost).toLocaleString()}`;
  document.getElementById('m-needed').textContent = m.count ? `${m.neededPct}%` : '—';
  document.getElementById('m-energy').textContent = m.avgEnergy;
  document.getElementById('m-async').textContent = `${m.asyncPct}%`;

  // Breakdown
  const bd = document.getElementById('breakdown');
  const total = m.altCounts.good + m.altCounts.shorter + m.altCounts.async + m.altCounts.skipped;
  const rows = [
    { label: '👍 Good as-is', val: m.altCounts.good },
    { label: '⏱ Half the length', val: m.altCounts.shorter },
    { label: '📝 Could be async', val: m.altCounts.async },
    { label: '🚫 Could be skipped', val: m.altCounts.skipped },
  ];
  bd.innerHTML = total === 0
    ? '<div class="empty">No data yet. Rate a meeting or load demo data.</div>'
    : rows.map(r => {
        const pct = total ? Math.round((r.val / total) * 100) : 0;
        return `<div class="breakdown-row">
          <div class="breakdown-label">${r.label}</div>
          <div class="breakdown-bar"><div class="breakdown-fill" style="width:${pct}%"></div></div>
          <div class="breakdown-val">${pct}%</div>
        </div>`;
      }).join('');

  // Recent meetings
  const recent = filterByRange(data, currentRange).slice(0, 8);
  const recentList = document.getElementById('recent-list');
  recentList.innerHTML = recent.length === 0
    ? '<div class="empty">No meetings rated yet.</div>'
    : recent.map(r => {
        const dateStr = new Date(r.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        const pillClass = r.needed === 'yes' ? 'pill-yes' : r.needed === 'maybe' ? 'pill-maybe' : 'pill-no';
        const pillText = r.needed === 'yes' ? 'Needed' : r.needed === 'maybe' ? 'Maybe' : 'Not needed';
        return `<div class="recent-item">
          <div>
            <div class="recent-title">${escapeHtml(r.title)}</div>
            <div class="recent-meta">${escapeHtml(r.organizer)} · ${r.duration}m · ${r.attendees} ppl · ${dateStr}</div>
          </div>
          <span class="recent-pill ${pillClass}">${pillText}</span>
        </div>`;
      }).join('');

  // Leaderboard
  const lb = document.getElementById('leaderboard');
  lb.innerHTML = m.leaderboard.length === 0
    ? '<div class="empty">No time-wasters yet. Rate some meetings where you weren\'t needed.</div>'
    : m.leaderboard.slice(0, 10).map((o, i) => {
        const hoursWasted = (o.wastedScore / 60).toFixed(1);
        const dollars = Math.round((o.wastedScore / 60) * settings.hourlyRate);
        return `<div class="lb-row">
          <div class="lb-rank">#${i + 1}</div>
          <div>
            <div class="lb-name">${escapeHtml(o.organizer)}</div>
            <div class="lb-meta">${o.meetings} meeting${o.meetings === 1 ? '' : 's'} · ${o.notNeeded} you weren't needed for</div>
          </div>
          <div style="text-align:right">
            <div class="lb-score">$${dollars.toLocaleString()}</div>
            <div class="lb-hours">${hoursWasted}h attendee-time</div>
          </div>
        </div>`;
      }).join('');

  // Share card
  const weekMs = 7 * 86400000;
  const weekStart = new Date(Date.now() - weekMs);
  document.getElementById('share-week').textContent = `Week of ${weekStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  document.getElementById('s-hours').textContent = `${weekMetrics.attendeeHours.toFixed(1)}h`;
  document.getElementById('s-cost').textContent = `$${Math.round(weekMetrics.cost).toLocaleString()}`;
  document.getElementById('s-async').textContent = `${weekMetrics.asyncPct}%`;

  const worstAnon = weekMetrics.worst ? anonymize(weekMetrics.worst) : '—';
  document.getElementById('s-worst').textContent = worstAnon;

  const headlines = [
    weekMetrics.count === 0 ? 'No meetings rated yet.' :
    weekMetrics.asyncPct >= 50 ? 'Most of my meetings could\'ve been emails.' :
    weekMetrics.cost > 1000 ? 'My calendar cost my company thousands.' :
    weekMetrics.neededPct < 40 ? 'I barely needed to be in any of these.' :
    'My week, quantified.'
  ];
  document.getElementById('share-headline').textContent = headlines[0];
}

function anonymize(name) {
  const m = name.match(/^([A-Za-z])[A-Za-z]*(?:\s.*)?$/);
  if (m) return m[1] + '.';
  return name.slice(0, 1) + '.';
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

render();
