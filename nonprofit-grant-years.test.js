// The grant list's year choice, its source line and a community foundation's note (Dec 23 2026, Will: "What if people
// could select the year they want to look at?"; "a citation showing the latest year we have on file and that it's from
// their 990"). Runs without a browser:  node nonprofit-grant-years.test.js
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(__dirname + '/nonprofit-portal.html', 'utf8');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const grab = re => { const m = html.match(re); if (!m) throw new Error('not found: ' + re); return m[0]; };
const els = {}, el = id => els[id] || (els[id] = {id, style: {}, dataset: {}, value: '', innerHTML: '', textContent: '', addEventListener() {}});
const asked = [];
let answer = {};
const ctx = {MODE: 'account', LISTING: {onFile: true}, document: {getElementById: el}, encodeURIComponent, Number, setTimeout, clearTimeout,
             apiFetch: async url => { asked.push(url); return typeof answer === 'function' ? answer(url) : answer; }, alertLine() {},
             currentProfile: () => ({}), yoursLine: () => ''};
vm.createContext(ctx);
vm.runInContext([grab(/function escHtml\([\s\S]*?\n\}/), grab(/function money\(n\).*/), 'const titleCase = s => s, sentenceCase = s => s, grantPurpose = s => s;',
                 grab(/let GP = [\s\S]*?\nfunction yearOptions[\s\S]*?\n\}/), grab(/async function loadGrantees\([\s\S]*?\n\}/),
                 'globalThis.t = {loadGrantees, grantSource, yearOptions, COMMUNITY_TOTALS, year: () => GP.year};'].join('\n'), ctx);
const base = {scopes: [{scope: 'county', label: 'Berkshire County', count: 2}], scope: 'county', q: '', more: false, total: 2, yours: null,
              rows: [{recipient_name: 'Community Busk Inc', tax_year: 2025, city: 'Great Barrington', amount: 8500, purpose: ''}]};
(async () => {
  answer = {...base, years: [2025, 2024, 2023], year: 0, source: {latest: 2025, form: '990', community: true}};
  await ctx.t.loadGrantees('btcf', 'county', '', 0);
  ok(!asked[0].includes('year='), 'a funder opens on every year');
  ok(/All Years<\/option><option value="2025">2025<\/option><option value="2024">/.test(els.gpYear.innerHTML), 'the years on file, newest first');
  ok(els.gpSource.textContent === 'Source: its IRS Form 990. The latest year on file is 2025.', 'the source line names the form and the latest year');
  ok(els.gpNote.style.display === '' && els.gpNote.textContent === 'Each total can include grants people applied for, donor-advised funds and other funds.', "a community foundation's totals are explained");
  els.gpYear.value = '2024'; els.gpSearch.value = 'busk';
  answer = {...answer, year: 2024};
  els.gpYear.onchange(); await new Promise(r => setTimeout(r, 0));
  ok(asked[1].includes('&year=2024') && asked[1].includes('q=busk') && asked[1].includes('offset=0'), 'a chosen year is asked for, the search kept, from the first page');
  ok(els.gpYear.innerHTML.includes('<option value="2024" selected>'), 'and stays chosen');
  await ctx.t.loadGrantees('btcf', 'all', '', 50);
  ok(asked[2].includes('&year=2024'), 'Show More and the place buttons keep the year');
  answer = {...base, years: [2025], year: 0, source: {latest: 2025, form: '990-PF', community: false}};
  await ctx.t.loadGrantees('leebank', 'county', '', 0);
  ok(!asked[3].includes('year=') && ctx.t.year() === 0, 'another funder opens on every year again');
  ok(els.gpYearWrap.style.display === 'none' && els.gpNote.style.display === 'none', 'one year on file: no choice; a private foundation: no note');
  ok(els.gpSource.textContent.includes('990-PF'), 'a private foundation files the 990-PF');
  answer = base;                                                             // the page before the backend is deployed
  await ctx.t.loadGrantees('old', 'county', '', 0);
  ok(els.gpSource.textContent === '' && els.gpYearWrap.style.display === 'none' && els.gpRows.innerHTML.includes('Community Busk'), 'an answer without years still shows the grants');
  // The slower answer for a year left behind never draws over the newer one.
  let free; const slow = new Promise(r => { free = r; });
  answer = url => url.includes('year=2024') ? slow.then(() => ({...base, years: [2025, 2024], year: 2024, rows: [{...base.rows[0], recipient_name: 'STALE'}]})) : {...base, years: [2025, 2024], year: 2025, rows: [{...base.rows[0], recipient_name: 'FRESH'}]};
  els.gpYear.value = '2024'; els.gpYear.onchange(); els.gpYear.value = '2025'; els.gpYear.onchange();
  await new Promise(r => setTimeout(r, 0)); free(); await new Promise(r => setTimeout(r, 0));
  ok(els.gpRows.innerHTML.includes('FRESH') && !els.gpRows.innerHTML.includes('STALE'), 'a year left behind never draws over the one chosen');
  process.exit(fails ? 1 : 0);
})();
