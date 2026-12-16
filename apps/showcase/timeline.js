'use strict';

const $ = selector => document.querySelector(selector);
const legacy = 'https://github.com/SRock44/newt0n';
const current = 'https://github.com/SRock44/Newton2';
const references = {
  '634a99e': [legacy + '/commit/634a99e', '634a99e'],
  '6576ae0': [legacy + '/commit/6576ae0', '6576ae0'],
  figures: [legacy + '/blob/dev/docs/report-figures.md', 'Report figures'],
  systems: [legacy + '/blob/dev/docs/system-diagrams.md', 'System diagrams'],
  router: [current + '/blob/main/services/api/app/agents/router.py', 'Router'],
  tutor: [current + '/blob/main/services/api/app/agents/tutor.py', 'Tutor'],
  pr12: [legacy + '/pull/12', 'PR #12'],
  'v0.1.0': [current + '/releases/tag/desktop-v0.1.0', 'Release v0.1.0'],
  'v0.2.7': [current + '/releases/tag/desktop-v0.2.7', 'Release v0.2.7']
};

// Only local, authored content is interpolated into the page.
function links(ids, repo = current) {
  return ids.map(id => {
    const [url, label] = references[id] || [repo + '/commit/' + id, id];
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
  }).join(' ');
}

function renderEvents(term, items, semester, repo) {
  const container = $('#' + term + ' .events');
  container.innerHTML = items.map(item => {
    const iso = '2026-' + item.date;
    const date = new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return `<details data-category="${item.category}">
      <summary>
        <time datetime="${iso}">${date}</time>
        <span class="tag">${item.category}</span>
        <strong>${item.title}</strong>
        <span class="summary">${item.summary}</span>
      </summary>
      <div class="detail">
        <p class="label">Semester ${semester} · ${term} 2026</p>
        <dl>
          ${item.before ? '<dt>Before</dt><dd>' + item.before + '</dd>' : ''}
          <dt>Why</dt><dd>${item.why}</dd>
          <dt>Impact</dt><dd>${item.impact}</dd>
          <dt>Technology</dt><dd>${item.tech}</dd>
        </dl>
        <div class="sources">GitHub ${links(item.sources, repo)}</div>
      </div>
    </details>`;
  }).join('');
}
renderEvents('spring', spring, 1, legacy);
renderEvents('fall', fall, 2, current);

document.querySelectorAll('[data-links]').forEach(group => {
  group.innerHTML = links(group.dataset.links.split(' '));
});

// One active node per comparison, including across the two infrastructure columns.
function choice(parent, label, onSelect) {
  const button = document.createElement('button');
  button.textContent = label;
  button.setAttribute('aria-pressed', 'false');
  parent.append(button);
  button.addEventListener('click', event => {
    const previous = button.closest('article').querySelector('[aria-pressed=true]');
    if (previous) previous.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    onSelect(event.isTrusted);
  });
  return button;
}

// Keep explanations beside their controls when the columns stack on mobile.
const stacked = matchMedia('(max-width: 820px)');
function positionExplanation(feature, row) {
  const anchor = stacked.matches ? row : feature.querySelector('.stacks, .tree');
  anchor.after(feature.querySelector('.explanation'));
}
stacked.addEventListener('change', () => {
  for (const feature of document.querySelectorAll('#agents, #stack')) {
    positionExplanation(feature, feature.querySelector('[aria-pressed=true]').closest('.layer'));
  }
});

function diagram(tree, layers) {
  const feature = tree.closest('article');
  const output = feature.querySelector('.explanation');
  layers.forEach((layer, index) => {
    const row = document.createElement('div');
    row.className = 'layer';
    if (layers === agents && index === 2) {
      row.innerHTML = '<span>DocumentAgent helpers</span>';
    }
    tree.append(row);
    for (const [name, description] of Object.entries(layer)) {
      choice(row, name, interactive => {
        positionExplanation(feature, row);
        output.innerHTML = `<strong>${name}</strong> ${description}`;
        if (interactive) output.scrollIntoView({block: 'nearest'});
      });
    }
  });
}

diagram($('#agents .tree'), agents);
const [before, after] = document.querySelectorAll('#stack .tree');
diagram(before, managed);
diagram(after, hosted);
$('#agents button').click();
after.querySelector('button').click();

for (const [name, [start, end, sources]] of Object.entries(comparisons)) {
  choice($('#topics'), name, interactive => {
    $('.comparison').innerHTML = `
      <div><h4>Inherited · 2025</h4>${start}</div>
      <div><h4>Senior project · 2026</h4>${end}</div>
      <div class="sources">${links(sources.split(' '))}</div>`;
    if (interactive) $('.comparison').scrollIntoView({block: 'nearest'});
  });
}
$('#topics button').click();

const terms = document.querySelectorAll('#terms button');
const category = $('#category');
function filter(term, value) {
  category.value = value;
  terms.forEach(button => button.setAttribute('aria-pressed', button.dataset.term === term));
  let count = 0;
  for (const section of document.querySelectorAll('.semester')) {
    let matches = 0;
    for (const card of section.querySelectorAll('details')) {
      card.hidden = (term !== 'all' && term !== section.id) || (value && value !== card.dataset.category);
      if (!card.hidden) matches++;
    }
    section.hidden = !matches;
    count += matches;
  }
  $('#count').textContent = count + (count === 1 ? ' milestone' : ' milestones');
  $('#empty').hidden = count > 0;
  $('#architecture').hidden = term !== 'all' || !!value;
  document.querySelectorAll('.case, .closing').forEach(note => { note.hidden = !!value; });
  progress();
}

function applyFilters(term, value) {
  filter(term, value);
  if (location.hash) history.replaceState(null, '', location.href.split('#')[0]);
  $('.semester:not([hidden]), #empty:not([hidden])').scrollIntoView({behavior: 'instant'});
}

terms.forEach(button => button.addEventListener('click', () => applyFilters(button.dataset.term, button.dataset.term === 'all' ? '' : category.value)));
category.addEventListener('change', () => applyFilters($('#terms [aria-pressed=true]').dataset.term, category.value));
$('#empty button').addEventListener('click', () => {
  applyFilters('all', '');
  terms[0].focus();
});

// Chapter links always lead to the complete chapter, even from a filtered view.
function openChapter() {
  if (['#spring', '#fall', '#architecture', '#stack'].includes(location.hash)) {
    filter('all', '');
    $(location.hash).scrollIntoView();
  }
}
document.querySelectorAll('a[href^="#"]:not([href="#top"])').forEach(link => {
  link.addEventListener('click', () => filter('all', ''));
});
window.addEventListener('hashchange', openChapter);

const meter = $('progress');
function progress() {
  const distance = document.documentElement.scrollHeight - innerHeight;
  meter.value = distance > 0 ? scrollY / distance : 1;
}
document.addEventListener('scroll', progress, {passive: true});
new ResizeObserver(progress).observe(document.body);
filter('all', '');
openChapter();

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function updateOrbit() {
  $('.hero img').src = reducedMotion.matches ? './orbit.svg' : './orbit.svg?motion=1#animated';
}
updateOrbit();
reducedMotion.addEventListener('change', updateOrbit);

if (!reducedMotion.matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('arrived');
        observer.unobserve(entry.target);
      }
    }
  });
  document.querySelectorAll('details, .feature, .case').forEach(element => observer.observe(element));
}
