import { mountChrome } from './chrome.js';
import { VERSION_HISTORY, VERSION_LABEL } from './version.js';

mountChrome('history');
document.querySelectorAll('[data-bat-version]').forEach((node) => {
  node.textContent = VERSION_LABEL;
});

const root = document.getElementById('history-list');
root.innerHTML = VERSION_HISTORY.map((entry, index) => `
  <article class="panel history-entry" id="v${entry.version.replaceAll('.', '-')}">
    <p class="kicker">${entry.date}${index === 0 ? ' · current' : ''}</p>
    <h2>v${entry.version} · ${entry.title}</h2>
    <p class="history-request">${entry.request}</p>
    <ul>
      ${entry.changes.map((item) => `<li>${item}</li>`).join('')}
    </ul>
  </article>
`).join('');
