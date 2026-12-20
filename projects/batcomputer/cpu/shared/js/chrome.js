import { SECTIONS, labById } from './catalog.js';
import { VERSION_LABEL } from '../../../js/version.js';

export function mountChrome(currentId) {
  const host = document.querySelector('[data-museum-chrome]');
  if (!host) return;
  const current = labById(currentId);
  const groups = SECTIONS.map((section) => {
    const links = section.items.map((item) => {
      const currentAttr = item.id === currentId ? ' aria-current="page"' : '';
      return `<a href="${item.href}"${currentAttr}>${item.title}</a>`;
    }).join('');
    return `<div class="nav-group"><p>${section.title}</p>${links}</div>`;
  }).join('');

  host.innerHTML = `
    <div class="museum-bar">
      <a class="museum-brand" href="/projects/batcomputer/">BATCOMPUTER</a>
      <a class="museum-version" data-bat-version href="/projects/batcomputer/history/" title="BATCOMPUTER version history">${VERSION_LABEL}</a>
      <a class="museum-brand" href="/projects/batcomputer/cpu/museum/">The CPU Museum</a>
      <span class="museum-here">${current ? current.title : 'Explore'}</span>
      <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="museum-nav">Labs</button>
      <a class="museum-home" href="/">grettisson.is</a>
    </div>
    <nav id="museum-nav" class="museum-nav" hidden>${groups}</nav>
  `;

  const toggle = host.querySelector('.nav-toggle');
  const nav = host.querySelector('#museum-nav');
  toggle.addEventListener('click', () => {
    const open = nav.hasAttribute('hidden');
    nav.toggleAttribute('hidden', !open);
    toggle.setAttribute('aria-expanded', String(open));
  });
}
