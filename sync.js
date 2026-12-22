// Reads the text that the iPhone Shortcut copies: active calories and steps from the watch, with one total for each day.
// "calories" and "calorie days" are two lists in the same order, one item to a line, and so are "steps" and "step days".

const TEMPLATE = 'FITSYNC\ncalories: \ncalorie days: \nsteps: \nstep days: \ndate: ';
const LABELS = 'calories|calorie days|steps|step days|date';
const PAST_DAYS = 7;
const pad = n => String(n).padStart(2, '0');
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Today first, then the seven days before it.
function recentDays(now = new Date()) {
  return Array.from({ length: PAST_DAYS + 1 }, (_, i) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)));
}

function toNumber(s) {
  const m = s.match(/\d[\d,]*\.?\d*/);
  return m ? parseFloat(m[0].replace(/,/g, '')) : null;
}

// Shortcuts writes dates like "Dec 22, 2026 at 3:05 PM", with odd spaces before PM.
function toDate(s) {
  const d = new Date(s.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+at\s+/i, ' ').trim());
  return isNaN(d) ? null : d;
}

// Returns {day: value}. A list that doesn't line up with its days is refused, so a number never lands on the wrong day.
function pair(values, days, name) {
  if (values.length !== days.length) throw Error(`The ${name} and their days don't line up (${values.length} and ${days.length}). In the Text step, check that both come from the same Find Health Samples step.`);
  const out = {};
  values.forEach((v, i) => {
    const n = toNumber(v), d = toDate(days[i]);
    if (n === null || !d) throw Error(`One of the ${name} lines could not be read. In the Text step, check that ${name} is set to Value and its days to Start Date.`);
    if (dayKey(d) in out) throw Error(`The ${name} came in pieces, not one total a day. Set Group by to Day in that Find Health Samples step.`);
    out[dayKey(d)] = n;
  });
  return out;
}

// Returns {day: {cal, steps}} for the recent days that have data. Either value is null if the watch had none that day.
// Throws an Error with a sentence for the person when the text can't be used.
function parse(text, now = new Date()) {
  text = (text || '').replace(/\r\n?|\u2028/g, '\n');
  if (!/FITSYNC/.test(text)) throw Error('That is not from the Fit Sync shortcut. Run the shortcut first, then paste.');
  if (!/^\s*calorie days:/im.test(text)) throw Error('This is from the older shortcut. Change it to the 7 day version, then sync again.');
  const list = label => (text.match(new RegExp(`^\\s*${label}:(.*(?:\\n(?!\\s*(?:${LABELS}):).*)*)`, 'im')) || [, ''])[1]
    .split('\n').map(s => s.trim()).filter(Boolean);
  const at = toDate(list('date').join(' '));
  if (at && dayKey(at) !== dayKey(now)) throw Error('That was copied on another day. Tap Sync again.');
  const cal = pair(list('calories'), list('calorie days'), 'calories'), steps = pair(list('steps'), list('step days'), 'steps');
  // No one burns 15,000 in a day, so a total that big means small calories, 1,000 to a food calorie.
  const unit = /kj/i.test(list('calories').join()) ? 1 / 4.184 : Object.values(cal).some(v => v > 15000) ? 1 / 1000 : 1;
  const out = {};
  // The shortcut asks for 8 days. The oldest one is cut off partway, so only the full days after it are kept.
  for (const k of recentDays(now)) if (cal[k] || steps[k]) out[k] = { cal: k in cal ? cal[k] * unit : null, steps: steps[k] ?? null };
  if (!Object.keys(out).length) throw Error(at
    ? 'The shortcut ran, but it found no watch data for the last 7 days. Open the Health app, search for Active Energy, and check that it shows numbers from your watch.'
    : 'This is the blank text, not your numbers, so the shortcut did not finish. Run it in the Shortcuts app and look for an error or a Health permission question.');
  return out;
}

if (typeof module !== 'undefined') module.exports = { TEMPLATE, parse, dayKey, recentDays };
