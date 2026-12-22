const $ = id => document.getElementById(id), KEY = 'fit-sync-test';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
let state = { goal: null, days: {}, ...read() }, clearing = false;
const num = v => Math.round(v).toLocaleString('en-US');

function say(text) { $('msg').textContent = text; }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { say('This phone would not save the data.'); }
  draw();
}
function row(name, value) {
  const r = document.createElement('div'), l = document.createElement('span'), b = document.createElement('b');
  r.className = 'row'; l.textContent = name; b.textContent = value; r.append(l, b);
  return r;
}
function draw() {
  const d = state.days[dayKey(new Date())], cal = d ? d.cal || 0 : 0, g = state.goal;
  $('burned').textContent = num(cal);
  $('of').textContent = g ? `of ${num(g)} active calories today` : 'active calories today';
  $('bar').style.width = g ? `${Math.min(100, cal / g * 100)}%` : 0;
  $('facts').replaceChildren(
    ...(g ? [row('Left to burn', num(Math.max(0, g - cal)))] : []),
    row('Steps', d && d.steps !== null ? num(d.steps) : 'No data yet'),
    row('Last synced', state.at ? new Date(state.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Not yet'));
  $('history').replaceChildren(...recentDays().slice(1).map(k => {
    const h = state.days[k], name = new Date(`${k}T12:00`).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    return row(name, h ? `${h.cal === null ? 'No' : num(h.cal)} cal, ${h.steps === null ? 'no' : num(h.steps)} steps` : 'No data');
  }));
  $('mode').textContent = matchMedia('(display-mode: standalone)').matches || navigator.standalone
    ? 'Opened from your Home Screen.' : 'Opened in a browser. Add it to your Home Screen first.';
}
// Each sync replaces the days it brings, so syncing again never counts anything twice.
function receive(text) {
  $('raw').textContent = text;
  $('got').hidden = true;
  try {
    const got = parse(text), n = Object.keys(got).length;
    Object.assign(state.days, got);
    state.at = Date.now();
    save();
    say(`Synced ${n} ${n === 1 ? 'day' : 'days'}.${got[dayKey(new Date())] ? '' : ' There is no watch data for today yet.'}`);
    $('paste').hidden = true;
  } catch (e) {
    say(e.message);
    // Show only text from the shortcut, not whatever else was on the clipboard.
    if (/FITSYNC/.test(text)) { $('got').textContent = `Received:\n${text}`; $('got').hidden = false; }
  }
}
$('sync').onclick = () => { $('paste').hidden = false; say('When the shortcut finishes, come back here and tap Paste.'); };
$('paste').onclick = async () => {
  let text;
  try { text = await navigator.clipboard.readText(); } catch { return say('The phone did not allow pasting. Use the box under Setup.'); }
  receive(text);
};
$('box').oninput = e => { if (/FITSYNC/.test(e.target.value)) { receive(e.target.value); e.target.value = ''; } };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(TEMPLATE); say('Copied. Paste it into the Text step of the shortcut.'); }
  catch { $('raw').textContent = TEMPLATE; say('Could not copy. It is shown under Last text received.'); }
};
$('goal').value = state.goal || '';
$('goal').oninput = e => { state.goal = +e.target.value > 0 ? +e.target.value : null; save(); };
$('clear').onclick = () => {
  if (!clearing) { clearing = true; $('clear').textContent = 'Tap again to clear'; setTimeout(() => { clearing = false; $('clear').textContent = 'Clear this test'; }, 4000); return; }
  state = { goal: null, days: {} }; $('goal').value = ''; $('raw').textContent = ''; save(); say('Cleared.');
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
navigator.storage?.persist?.();
draw();
