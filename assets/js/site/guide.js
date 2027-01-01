// Shared behaviour for guide pages (assets/css/guide.css): the "On this
// page" rail marks the section you are reading with aria-current. Pages opt
// in with <nav data-gd-rail> and call setupRail() from their own module.

export function setupRail(root = document) {
  const links = [...root.querySelectorAll('[data-gd-rail] a[href^="#"]')];
  if (!links.length) return;
  const pairs = links
    .map((link) => [document.getElementById(link.getAttribute('href').slice(1)), link])
    .filter(([section]) => section);
  let current = null;
  let queued = false;

  // The current section is the last one whose top has passed a reading line
  // 30% down the viewport. Cheap enough to run once per frame on scroll.
  const update = () => {
    queued = false;
    const line = window.innerHeight * 0.3;
    let active = null;
    for (const [section, link] of pairs) {
      if (section.getBoundingClientRect().top <= line) active = link;
      else break;
    }
    if (active === current) return;
    current?.removeAttribute('aria-current');
    active?.setAttribute('aria-current', 'location');
    current = active;
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  update();
}
