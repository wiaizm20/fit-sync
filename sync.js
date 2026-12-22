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

// Returns {cal, steps}. Throws an Error with a sentence for the person when the text can't be used.
function parse(text, now = new Date()) {
  if (!/FITSYNC/.test(text || '')) throw Error('That is not from the Fit Sync shortcut. Run the shortcut first, then paste.');
  const after = label => (text.match(new RegExp(`^\\s*${label}:(.*(?:\\n(?!\\s*(?:calories|steps|date):).*)*)`, 'im')) || [, ''])[1].trim();
  const at = toDate(after('date'));
  if (at && dayKey(at) !== dayKey(now)) throw Error('Those numbers are from another day. Tap Sync again.');
  const cal = toNumber(after('calories')), steps = toNumber(after('steps'));
  if (cal === null) throw Error('The shortcut found no calories. Check its first two steps.');
  if (steps === null) throw Error('The shortcut found no steps. Check its third and fourth steps.');
  return { cal: /kj/i.test(after('calories')) ? cal / 4.184 : cal, steps };
}

if (typeof module !== 'undefined') module.exports = { TEMPLATE, parse, dayKey };
