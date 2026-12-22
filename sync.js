// Reads the text that the iPhone Shortcut copies: today's active calories and steps from the watch.

const TEMPLATE = 'FITSYNC\ncalories: \nsteps: \ndate: ';
const pad = n => String(n).padStart(2, '0');
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function toNumber(s) {
  const m = s.match(/\d[\d,]*\.?\d*/);
  return m ? parseFloat(m[0].replace(/,/g, '')) : null;
}

// Shortcuts writes dates like "Dec 22, 2026 at 3:05 PM", with odd spaces before PM.
function toDate(s) {
  const d = new Date(s.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+at\s+/i, ' ').trim());
  return isNaN(d) ? null : d;
}

// Returns {cal, steps}, with steps null if there were none. Throws an Error with a sentence for the person when the text can't be used.
function parse(text, now = new Date()) {
  if (!/FITSYNC/.test(text || '')) throw Error('That is not from the Fit Sync shortcut. Run the shortcut first, then paste.');
  const after = label => (text.match(new RegExp(`^\\s*${label}:(.*(?:\\n(?!\\s*(?:calories|steps|date):).*)*)`, 'im')) || [, ''])[1].trim();
  const at = toDate(after('date'));
  if (at && dayKey(at) !== dayKey(now)) throw Error('Those numbers are from another day. Tap Sync again.');
  const cal = toNumber(after('calories')), steps = toNumber(after('steps'));
  if (cal === null && !at) throw Error('This is the blank text, not your numbers, so the shortcut did not finish. Run it in the Shortcuts app and look for an error or a Health permission question.');
  if (cal === null) throw Error('The shortcut ran but found no calories from your watch today. In both Find Health Samples steps, change "Source is" to "Source contains" and type Watch.');
  // No one burns 15,000 in a day, so a total that big is in small calories, 1,000 to a food calorie.
  const unit = /kj/i.test(after('calories')) ? 1 / 4.184 : cal > 15000 ? 1 / 1000 : 1;
  return { cal: cal * unit, steps };
}

if (typeof module !== 'undefined') module.exports = { TEMPLATE, parse, dayKey };
