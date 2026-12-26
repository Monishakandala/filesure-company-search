// Pure search functions shared by the browser and the test suite.
export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (c === ',' && !quoted) {
      row.push(field); field = '';
    } else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      if (row.some(value => value !== '')) rows.push(row);
      row = []; field = '';
    } else field += c;
  }
  if (quoted) throw new Error('Unclosed CSV quote');
  row.push(field);
  if (row.some(value => value !== '')) rows.push(row);
  const headers = rows.shift()?.map(value => value.trim()) ?? [];
  const required = ['company_number', 'name', 'old_name', 'state', 'incorporated', 'status', 'paid_up_capital_inr'];
  if (!required.every(key => headers.includes(key))) throw new Error('Missing CSV columns');
  return rows.map(values => Object.fromEntries(headers.map((key, i) => [key, (values[i] ?? '').trim()])));
}

export function normalizeName(value) {
  const aliases = { pvt: 'private', pte: 'private', ltd: 'limited', corp: 'corporation', co: 'company' };
  return String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/)
    .map(word => Object.hasOwn(aliases, word) ? aliases[word] : word).join(' ');
}

// Optimal string alignment distance treats an adjacent swap as one typo.
export function editDistance(a, b) {
  let older = null;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      let cost = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (older && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cost = Math.min(cost, older[j - 2] + 1);
      }
      current[j] = cost;
    }
    older = previous; previous = current;
  }
  return previous[b.length];
}

function tokenCost(query, word) {
  if (query === word) return 0;
  if (word.startsWith(query)) return 0.25;
  if (query.length >= 3 && word.includes(query)) return 0.55;
  const tolerance = query.length >= 8 ? 2 : query.length >= 4 ? 1 : 0;
  if (!tolerance || Math.abs(query.length - word.length) > tolerance) return Infinity;
  const distance = editDistance(query, word);
  return distance <= tolerance ? 1 + distance * 0.35 : Infinity;
}

function nameScore(query, name) {
  if (!name) return Infinity;
  if (query === name) return -5;
  if (name.startsWith(query)) return -3;
  if (name.includes(query)) return -2;
  const words = name.split(' ');
  const tokens = query.split(' ');
  if (tokens.length > words.length || tokens.length > 16) return Infinity;
  let score = 0;
  const used = new Set();
  for (const token of tokens) {
    let best = Infinity, bestIndex = -1;
    words.forEach((word, i) => {
      if (used.has(i)) return;
      const cost = tokenCost(token, word);
      if (cost < best) { best = cost; bestIndex = i; }
    });
    if (bestIndex < 0) return Infinity;
    used.add(bestIndex); score += best;
  }
  return score;
}

export function indexCompanies(companies) {
  return companies.map(company => ({
    ...company,
    searchName: normalizeName(company.name),
    searchOld: normalizeName(company.old_name),
    searchNumber: company.company_number.toUpperCase().replace(/[^A-Z0-9]/g, '')
  }));
}

export function searchCompanies(index, { query = '', state = '', status = '', sort = 'relevance' } = {}) {
  const normalized = normalizeName(query);
  const numberQuery = query.trim().toUpperCase().replace(/[\s-]/g, '');
  const matches = [];
  if (query.trim() && !normalized) return [];
  for (const company of index) {
    if (state && company.state !== state) continue;
    if (status && company.status !== status) continue;
    let score = 0, match = '';
    if (normalized) {
      if (numberQuery === company.searchNumber) { score = -10; match = 'Company number'; }
      else if (numberQuery.length >= 4 && company.searchNumber.startsWith(numberQuery)) {
        score = -6; match = 'Company number';
      } else {
        const current = nameScore(normalized, company.searchName);
        const old = nameScore(normalized, company.searchOld);
        score = Math.min(current, old + 0.2);
        if (!Number.isFinite(score)) continue;
        if (old + 0.2 < current) match = 'Previous name';
        else if (current >= 1) match = 'Close spelling match';
      }
    }
    matches.push({ company, score, match });
  }
  const alphabetical = (a, b) => a.company.name.localeCompare(b.company.name, 'en') ||
    a.company.company_number.localeCompare(b.company.company_number);
  matches.sort((a, b) => {
    if (sort === 'name') return alphabetical(a, b);
    if (sort === 'newest' || sort === 'oldest') {
      const dateOrder = a.company.incorporated.localeCompare(b.company.incorporated);
      return (sort === 'newest' ? -dateOrder : dateOrder) || alphabetical(a, b);
    }
    return a.score - b.score || alphabetical(a, b);
  });
  return matches;
}
