// A Library search always shows what it finds (Dec 23 2026, Will: "when i search in the top bar 'Find a funder' i find it,
// but not when i do library, all funders, and type it there"). Run: node nonprofit-library-search.test.js
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(__dirname + '/nonprofit-portal.html', 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fn = n => { const m = html.match(new RegExp(`\\nfunction ${n}\\([^\\n]*(?:\\}(?=\\n)|\\n[\\s\\S]*?\\n\\}(?=\\n))`)); if (!m) throw new Error('no ' + n); return m[0]; };
const els = {}; const el = id => els[id] = els[id] || { value: '', checked: false, style: {}, innerHTML: '', textContent: '' };
const ctx = { document: { getElementById: el }, console };
vm.createContext(ctx);
vm.runInContext(['let shownCount = 25; const MODE = "account"; let RESULT = null; const matchCard = m => `[${m.id}]`;',
  'const escHtml = x => String(x); const MONTH_NAMES = [];', ...['librarySearch', 'filtered', 'librarySummary', 'emptyLibrary', 'outsideFits', 'comingAgain', 'againLine', 'comingAgainHtml', 'drawMatches'].map(fn),
  'globalThis.run = (items, q, fits) => { RESULT = {shown: items, counts: {listings: items.length, shown: 1, left_out: 0}}; document.getElementById("mSearch").value = q; document.getElementById("mFits").checked = fits; drawMatches(); return document.getElementById("mList").innerHTML; };'].join('\n'), ctx);
const F = (id, title, x) => ({ id, title, kind: 'funder', reviewed: true, fits: true, provided_by: '', ...x });
const items = [F('good', 'Greylock Foundation'), F('cb', 'Charlesbank Homes', { not_for_you: true }), F('nc', 'Oregon Trust', { fits: false }),
  F('beck', 'Beckman Scholars Program', { fits: false, coming_again: {}, provided_by: 'Arnold Foundation' })];
let h = ctx.run(items, 'Charlesbank Homes', false);
ok(h.includes('[cb]') && /<details class="nfy" open>/.test(h), 'All Funders: a match under Probably Not For You is found, with that list open');
ok(!h.includes('Nothing fits') && h.includes('1 match for your search, under Probably Not For You below.'), 'and the page never says nothing fits');
ok(!h.includes('[beck]') && !h.includes('Coming Up Again'), 'Coming Up Again leaves out what the search does not name');
ok(els.mSummary.textContent.includes('1 more is under Probably Not For You.'), 'the count line reads right for one');
h = ctx.run(items, 'homes charlesbank', true); ok(h.includes('[cb]'), 'the words are found in any order, as Find A Funder does');
h = ctx.run(items, 'beckman', true); ok(h.includes('[beck]') && h.includes('Coming Up Again (1)') && !h.includes('Nothing fits') && !h.includes('All Funders'), 'one coming round again is found there');
h = ctx.run(items, 'oregon', true); ok(!h.includes('[nc]') && h.includes('1 match for your search is outside what fits') && h.includes("go('library/all')") && !h.includes('Nothing fits'), 'Fits You: a match outside it says so, with the way there');
h = ctx.run(items, 'oregon', false); ok(h.includes('[nc]') && !h.includes('outside what fits'), 'All Funders shows it');
h = ctx.run(items, 'zzz', true); ok(h.includes('Nothing fits these filters.'), 'nothing found still says so');
h = ctx.run(items, '', true); ok(h.includes('[good]') && /<details class="nfy">/.test(h) && h.includes('Coming Up Again (1)') && !h.includes('outside what fits'), 'with no search the page is as it was');
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
