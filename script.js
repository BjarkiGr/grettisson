// =========================================================
// GOTHAM homepage — renders the project grid from PROJECTS.
// The data lives in projects-data.js: adding a project there
// is all it takes to get a card, filters and counts.
// Plain script (no modules) so the page also works from file://.
// =========================================================
(() => {
  'use strict';

  const grid = document.getElementById('project-grid');
  const searchInput = document.getElementById('project-search');
  const tagFilters = document.getElementById('tag-filters');
  const statusFilters = document.getElementById('status-filters');
  const resultCount = document.getElementById('result-count');

  if (!grid || typeof PROJECTS === 'undefined') return;

  const STATUS_LABEL = { live: 'Live', wip: 'In development', planned: 'Planned' };
  const STATUS_ORDER = ['live', 'wip', 'planned'];
  const state = { query: '', tag: 'all', status: 'all' };

  const escapeHtml = (value) => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const matches = (project) => {
    if (state.tag !== 'all' && !project.tags.includes(state.tag)) return false;
    if (state.status !== 'all' && project.status !== state.status) return false;
    if (state.query) {
      const haystack = `${project.title} ${project.blurb} ${project.details || ''} ${project.tags.join(' ')}`.toLowerCase();
      if (!haystack.includes(state.query)) return false;
    }
    return true;
  };

  const cardHtml = (project) => {
    const tags = project.tags.map((t) => `<span class="tag">#${escapeHtml(t)}</span>`).join('');
    const expander = project.details ? `
      <button class="card-expand" type="button" aria-expanded="false" aria-controls="details-${escapeHtml(project.id)}">more</button>
      <div class="card-details" id="details-${escapeHtml(project.id)}">
        <div>
          <p>${escapeHtml(project.details)}</p>
          <a class="open-link" href="${escapeHtml(project.url)}">open project →</a>
        </div>
      </div>` : '';

    return `
      <article class="project-card${project.featured ? ' featured' : ''}">
        <div class="card-head">
          <span class="project-icon" aria-hidden="true">${escapeHtml(project.icon)}</span>
          <div class="card-titles">
            <h2><a href="${escapeHtml(project.url)}">${escapeHtml(project.title)}</a></h2>
            <span class="badge badge-${escapeHtml(project.status)}">${escapeHtml(STATUS_LABEL[project.status] || project.status)}</span>
          </div>
        </div>
        <p class="blurb">${escapeHtml(project.blurb)}</p>
        <div class="tag-row">${tags}</div>
        ${expander}
      </article>`;
  };

  const render = () => {
    const visible = PROJECTS.filter(matches)
      .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    grid.innerHTML = visible.length
      ? visible.map(cardHtml).join('')
      : '<p class="empty-state">No projects match — clear the filters.</p>';
    resultCount.textContent = `${visible.length} / ${PROJECTS.length} projects`;
  };

  const buildChips = (container, entries, stateKey) => {
    container.innerHTML = entries.map((entry) => `
      <button class="chip" type="button" data-${stateKey}="${escapeHtml(entry.value)}" aria-pressed="${state[stateKey] === entry.value}">${escapeHtml(entry.label)}</button>`).join('');
  };

  const syncChips = (container, stateKey) => {
    container.querySelectorAll('.chip').forEach((chip) => {
      chip.setAttribute('aria-pressed', String(chip.dataset[stateKey] === state[stateKey]));
    });
  };

  const onFilterClick = (container, stateKey) => {
    container.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      state[stateKey] = chip.dataset[stateKey];
      syncChips(container, stateKey);
      render();
    });
  };

  // Build the filter chips from whatever the registry actually contains.
  const tagSet = [];
  const statusSet = [];
  PROJECTS.forEach((p) => {
    p.tags.forEach((t) => { if (!tagSet.includes(t)) tagSet.push(t); });
    if (!statusSet.includes(p.status)) statusSet.push(p.status);
  });
  tagSet.sort();
  const statusList = STATUS_ORDER.filter((s) => statusSet.includes(s));

  buildChips(tagFilters, [{ value: 'all', label: 'all' }, ...tagSet.map((t) => ({ value: t, label: `#${t}` }))], 'tag');
  buildChips(statusFilters, [{ value: 'all', label: 'all' }, ...statusList.map((s) => ({ value: s, label: STATUS_LABEL[s] || s }))], 'status');

  onFilterClick(tagFilters, 'tag');
  onFilterClick(statusFilters, 'status');

  searchInput.addEventListener('input', () => {
    state.query = searchInput.value.trim().toLowerCase();
    render();
  });

  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('.card-expand');
    if (!btn) return;
    const card = btn.closest('.project-card');
    const open = card.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'less' : 'more';
  });

  render();
})();