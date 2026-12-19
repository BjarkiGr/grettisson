import { COMPONENTS, LABS } from './catalog.js';
import { mountChrome } from './chrome.js';

const page = document.body.dataset.page;
mountChrome(page);

if (page === 'architecture') {
  const host = document.getElementById('arch-labs');
  host.innerHTML = LABS.map((lab) => `
    <a class="card" href="${lab.href}">
      <span class="tag">${lab.status === 'live' ? 'Live exhibit' : lab.status === 'overview' ? 'Overview' : `Milestone ${lab.milestone}`}</span>
      <h3>${lab.title}</h3>
      <p>${lab.summary}</p>
    </a>
  `).join('');
}

if (page === 'hardware') {
  const host = document.getElementById('hardware-list');
  host.innerHTML = COMPONENTS.map((component) => `
    <article class="panel">
      <p class="kicker">${component.wayne}</p>
      <h2>${component.name}</h2>
      <p>${component.purpose}</p>
      <p class="muted">${component.engineering}</p>
      <p><strong>State:</strong> Installed · inspect live state after POWER ON</p>
      <p><a href="${component.href}">Open component visual</a>${component.exhibit ? ` · <a href="${component.exhibit}">${component.exhibitLabel}</a>` : ''}</p>
    </article>
  `).join('');
}
