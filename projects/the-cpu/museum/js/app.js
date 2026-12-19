import { SECTIONS } from '../../shared/js/catalog.js';
import { mountChrome } from '../../shared/js/chrome.js';

mountChrome('museum');

const host = document.getElementById('sections');
host.innerHTML = SECTIONS.map((section) => `
  <section>
    <p class="kicker">${section.title}</p>
    <div class="cards">
      ${section.items.map((item) => `
        <a class="card" href="${item.href}">
          <span class="tag">${item.status === 'live' ? 'Open' : 'Coming soon'}</span>
          <h3>${item.title}</h3>
          <p>${item.blurb}</p>
        </a>
      `).join('')}
    </div>
  </section>
`).join('');
