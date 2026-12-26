import { parseCSV, indexCompanies, searchCompanies } from './search.js';

const byId = id => document.getElementById(id);
const search = byId('search'), state = byId('state'), status = byId('status'), sort = byId('sort');
const list = byId('result-list');
const PAGE_SIZE = 12;
let companies = [], page = 1, lastResults = [], timer;
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function detail(label, value, className = '') {
  const group = element('div');
  group.append(element('dt', '', label), element('dd', className, value || 'Not available'));
  return group;
}
function card({ company, match }) {
  const article = element('article', 'company-card');
  const head = element('div', 'card-head');
  const name = element('h3', 'company-name', company.name);
  const badge = element('span', 'status ' + company.status.toLowerCase().replace(/[^a-z0-9]+/g, '-'), company.status);
  head.append(name, badge);
  article.append(head);
  if (company.old_name) article.append(element('p', 'old-name', 'Previously: ' + company.old_name));
  if (match) article.append(element('p', 'match-note', 'Matched by ' + match.toLowerCase()));
  const details = element('dl', 'card-details');
  let date = 'Not available';
  const parsed = new Date(company.incorporated + 'T00:00:00Z');
  if (!Number.isNaN(parsed.getTime())) date = dateFormat.format(parsed);
  const capital = company.paid_up_capital_inr && Number.isFinite(Number(company.paid_up_capital_inr))
    ? currency.format(Number(company.paid_up_capital_inr)) : 'Not available';
  details.append(detail('Company number', company.company_number, 'number-value'),
    detail('State', company.state), detail('Incorporated', date), detail('Paid-up capital', capital));
  article.append(details);
  return article;
}
function populate(select, values) {
  for (const value of [...new Set(values)].sort((a, b) => a.localeCompare(b))) {
    if (value) select.add(new Option(value, value));
  }
}
function saveURL() {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries({ q: search.value.trim(), state: state.value, status: status.value, sort: sort.value === 'relevance' ? '' : sort.value })) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  history.replaceState(null, '', url);
}
function renderPage() {
  const total = lastResults.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  page = Math.max(1, Math.min(page, pages));
  const start = (page - 1) * PAGE_SIZE;
  list.replaceChildren(...lastResults.slice(start, start + PAGE_SIZE).map(card));
  byId('result-count').textContent = total
    ? `Showing ${start + 1}–${Math.min(start + PAGE_SIZE, total)} of ${total.toLocaleString('en-IN')} companies`
    : '0 companies found';
  byId('empty').hidden = total !== 0;
  byId('pagination').hidden = pages <= 1;
  byId('page-label').textContent = `Page ${page} of ${pages}`;
  byId('previous').disabled = page === 1;
  byId('next').disabled = page === pages;
}
function update() {
  clearTimeout(timer);
  if (!companies.length) return;
  page = 1;
  lastResults = searchCompanies(companies, { query: search.value, state: state.value, status: status.value, sort: sort.value });
  byId('clear-search').hidden = !search.value;
  byId('shortcut').hidden = !!search.value;
  byId('reset-filters').disabled = !(state.value || status.value);
  renderPage();
  saveURL();
}
function clearAll() {
  search.value = ''; state.value = ''; status.value = '';
  update(); search.focus();
}
async function load() {
  byId('error').hidden = true;
  byId('result-count').textContent = 'Loading company register…';
  try {
    const response = await fetch(new URL('../companies.csv', import.meta.url));
    if (!response.ok) throw new Error('Could not load CSV');
    const data = parseCSV(await response.text());
    if (!data.length) throw new Error('Empty register');
    companies = indexCompanies(data);
    populate(state, data.map(c => c.state));
    populate(status, data.map(c => c.status));
    const params = new URLSearchParams(location.search);
    search.value = (params.get('q') || '').slice(0, 200);
    if ([...state.options].some(o => o.value === params.get('state'))) state.value = params.get('state');
    if ([...status.options].some(o => o.value === params.get('status'))) status.value = params.get('status');
    if (['relevance', 'name', 'newest', 'oldest'].includes(params.get('sort'))) sort.value = params.get('sort');
    update();
  } catch (error) {
    console.error(error);
    byId('result-count').textContent = 'Register unavailable';
    byId('error').hidden = false;
  }
}
byId('search-form').addEventListener('submit', event => { event.preventDefault(); clearTimeout(timer); update(); });
search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 100); });
byId('clear-search').addEventListener('click', () => { search.value = ''; update(); search.focus(); });
for (const select of [state, status, sort]) select.addEventListener('change', update);
byId('reset-filters').addEventListener('click', () => { state.value = ''; status.value = ''; update(); });
byId('clear-all').addEventListener('click', clearAll);
document.querySelectorAll('[data-example]').forEach(button => button.addEventListener('click', () => {
  state.value = ''; status.value = '';
  search.value = button.dataset.example; update(); search.focus();
}));
byId('number-example').addEventListener('click', () => {
  if (companies.length) {
    state.value = ''; status.value = '';
    search.value = companies[0].company_number; update(); search.focus();
  }
});
for (const [id, direction] of [['previous', -1], ['next', 1]]) {
  byId(id).addEventListener('click', () => {
    page += direction; renderPage();
    byId('results-title').scrollIntoView({ block: 'start', behavior: 'instant' });
  });
}
document.addEventListener('keydown', event => {
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) &&
      !document.activeElement?.isContentEditable) {
    event.preventDefault(); search.focus();
  }
});
byId('retry').addEventListener('click', load);
load();
