import { NAV } from './catalog.js';
import { VERSION_LABEL } from './version.js';

export function mountChrome(currentId) {
  const host = document.querySelector('[data-bat-chrome]');
  if (!host) return;

  const links = NAV.map((item) => {
    const current = item.id === currentId ? ' aria-current="page"' : '';
    return `<a href="${item.href}"${current}>${item.title}</a>`;
  }).join('');

  host.innerHTML = `
    <div class="bat-bar">
      <a class="bat-brand" href="/projects/batcomputer/">BATCOMPUTER</a>
      <a class="bat-version" data-bat-version href="/projects/batcomputer/history/" title="BATCOMPUTER version history">${VERSION_LABEL}</a>
      <span class="bat-org">Wayne Enterprises · Advanced Systems Division</span>
      <a class="bat-quick" href="/projects/batcomputer/guide/">Guide</a>
      <a class="bat-quick" href="/projects/batcomputer/components/">Components</a>
      <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="bat-nav">Labs</button>
      <a class="bat-home" href="/">grettisson.is</a>
    </div>
    <nav id="bat-nav" class="bat-nav" hidden>${links}</nav>
  `;

  const toggle = host.querySelector('.nav-toggle');
  const nav = host.querySelector('#bat-nav');
  toggle.addEventListener('click', () => {
    const open = nav.hasAttribute('hidden');
    nav.toggleAttribute('hidden', !open);
    toggle.setAttribute('aria-expanded', String(open));
  });
}
