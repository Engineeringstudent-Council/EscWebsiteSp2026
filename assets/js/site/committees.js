// Committee cards on execs.html ("Our Team").
//
// Each card in "Our Committees" links to its members in the board below
// (href="#roster-finance" points at a visually hidden heading at the start of
// that committee's roster). This script adds:
//   - a member preview on every card: small avatars and first names, read
//     from the roster itself so the two can never disagree;
//   - on click, a smooth scroll to those members, focus on their heading,
//     and a spotlight that briefly dims the rest of the board.
// Without JavaScript the links still jump to the right place, and CSS
// (:target) highlights the group.

const PLACEHOLDER = /esc_newton/;
const SPOTLIGHT_MS = 2600;

/** "Josemit Hernandez" -> "JH"; at most two letters. */
export function initials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '';
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return `${first}${last}`.toUpperCase();
}

/** First names joined for reading: "Anqi", "Anqi and Nicole", "A, B, and C". */
export function joinNames(names) {
  const first = names.map((n) => String(n).trim().split(/\s+/)[0]).filter(Boolean);
  if (first.length <= 1) return first.join('');
  if (first.length === 2) return `${first[0]} and ${first[1]}`;
  return `${first.slice(0, -1).join(', ')}, and ${first.at(-1)}`;
}

/** Officers of one roster section: name, role, and a real photo if any. */
export function readRoster(section) {
  return [...section.querySelectorAll('.officer')].map((officer) => {
    const img = officer.querySelector('.profile img');
    const src = img?.getAttribute('src') ?? '';
    return {
      name: officer.querySelector('.name')?.textContent.trim() ?? '',
      role: officer.querySelector('.position')?.textContent.trim() ?? '',
      photo: src && !PLACEHOLDER.test(src) ? src : null,
      element: officer,
    };
  });
}

function avatar(doc, member) {
  const span = doc.createElement('span');
  span.className = 'committee-avatar';
  if (member.photo) {
    const img = doc.createElement('img');
    img.src = member.photo;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    span.append(img);
  } else {
    span.classList.add('committee-avatar--initials');
    span.textContent = initials(member.name);
  }
  return span;
}

/** Add the member preview to one committee card. Returns the members found. */
export function decorateCard(card, doc = document) {
  const link = card.querySelector('.committee-link');
  const id = link?.getAttribute('href')?.slice(1);
  const heading = id && doc.getElementById(id);
  const section = heading?.closest('.committee-roster');
  if (!link || !section) return [];
  const members = readRoster(section);
  if (!members.length) return [];

  const preview = doc.createElement('p');
  preview.className = 'committee-members';
  // The names are already in the link's description below, so the
  // avatars are decoration.
  const stack = doc.createElement('span');
  stack.className = 'committee-avatars';
  stack.setAttribute('aria-hidden', 'true');
  for (const member of members) stack.append(avatar(doc, member));
  const names = doc.createElement('span');
  names.className = 'committee-names';
  names.id = `${id}-names`;
  names.textContent = joinNames(members.map((m) => m.name));
  const go = doc.createElement('span');
  go.className = 'committee-go';
  go.setAttribute('aria-hidden', 'true');
  go.textContent = 'Meet them';
  preview.append(stack, names, go);
  card.append(preview);
  link.setAttribute('aria-describedby', names.id);
  card.classList.add('is-interactive');
  return members;
}

function prefersReducedMotion(win) {
  return win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Scroll to a committee's members, focus their heading, and spotlight them. */
export function spotlight(id, doc = document, win = window) {
  const heading = doc.getElementById(id);
  const section = heading?.closest('.committee-roster');
  const grid = section?.closest('#grid');
  if (!heading || !section || !grid) return false;
  const members = readRoster(section);

  heading.focus({ preventScroll: true });
  const target = members[0]?.element ?? heading;
  target.scrollIntoView({
    behavior: prefersReducedMotion(win) ? 'auto' : 'smooth',
    block: 'center',
  });

  for (const el of grid.querySelectorAll('.officer.is-spotlit')) el.classList.remove('is-spotlit');
  for (const m of members) m.element.classList.add('is-spotlit');
  grid.classList.add('is-spotlighting');
  win.clearTimeout(spotlight.timer);
  spotlight.timer = win.setTimeout(() => grid.classList.remove('is-spotlighting'), SPOTLIGHT_MS);
  return true;
}

export function init(doc = document, win = window) {
  const cards = [...doc.querySelectorAll('#committee-overview .committee-item')];
  for (const card of cards) {
    if (!decorateCard(card, doc).length) continue;
    const link = card.querySelector('.committee-link');
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const id = link.getAttribute('href').slice(1);
      if (!spotlight(id, doc, win)) return;
      event.preventDefault();
      win.history.replaceState(win.history.state, '', `#${id}`);
    });
  }
  // Arriving with #roster-... in the URL (a shared link) spotlights too.
  const hash = decodeURIComponent(win.location.hash.slice(1));
  if (hash.startsWith('roster-')) win.requestAnimationFrame(() => spotlight(hash, doc, win));
}

if (typeof document !== 'undefined' && document.getElementById('committee-overview')) init();
