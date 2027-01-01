// The yearly Blue & Gold certification cycle (data/clubs.json "cycle"):
// pure helpers shared by scripts/build-clubs.mjs, which writes the timeline
// into blueandgold.html, and assets/js/site/clubs.js, which marks it against
// the visitor's date so the page stays right between yearly updates.

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "2026-2027" -> "2026–27". */
export function formatYear(year) {
  const [start, end] = String(year).split('-');
  return `${start}–${end.slice(2)}`;
}

/** "2026-05-10" -> "May 10, 2026"; "2026-07" -> "July 2026". */
export function formatWhen(when) {
  const [y, m, d] = String(when).split('-').map(Number);
  return d ? `${MONTHS[m - 1]} ${d}, ${y}` : `${MONTHS[m - 1]} ${y}`;
}

/** Today in Berkeley as YYYY-MM-DD, whatever the visitor's time zone. */
export function todayInBerkeley(now = new Date()) {
  return now.toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
}

/**
 * True once a timeline step is over. A full date is over the day after it;
 * a month ("2026-07") is over once that month has ended.
 */
export function isPast(when, today) {
  return when.length === 7 ? when < today.slice(0, 7) : when < today;
}

/** The application's dates from the timeline: { opens, due } as YYYY-MM-DD. */
export function applicationDates(cycle) {
  const find = (kind) => cycle.timeline.find((step) => step.kind === kind)?.when;
  return { opens: find('opens'), due: find('due') };
}

/**
 * Where the application stands on `today`: 'upcoming', 'open', or 'closed'.
 * It stays open through the whole due date.
 */
export function applicationStatus(cycle, today) {
  const { opens, due } = applicationDates(cycle);
  if (today < opens) return 'upcoming';
  if (today <= due) return 'open';
  return 'closed';
}
