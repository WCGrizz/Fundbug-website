// Source links (Dec 7 2026, Will: "sure"): a partner's link to the home page (fundbug.net?src=sbdc-berkshire) keeps its
// source on every signup link, as ?ref= already did, so the signup is credited to the partner. Runs the page's own
// script against stand-in links.  Run: node home-source-links.test.js
const fs = require('fs');
const vm = require('vm');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const html = fs.readFileSync(__dirname + '/business.html', 'utf8');
const start = html.indexOf('/* ── Referral links (Sept 29 2026)');
const code = html.slice(start, html.indexOf('</script>', start));

function run(search) {
  const links = ['/signup?plan=monthly', '/signup', '/portal'].map(h => ({
    h, getAttribute() { return this.h; }, setAttribute(_, v) { this.h = v; } }));
  const store = {};
  const ctx = {
    URL, URLSearchParams, JSON, Date, Object,
    window: { location: { search, origin: 'https://fundbug.net' } },
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    document: { querySelectorAll: sel => sel === 'a[href^="/signup"]' ? links.filter(l => l.h.startsWith('/signup')) : [] },
  };
  vm.runInNewContext(code, ctx);
  return links.map(l => l.h);
}

let out = run('?src=sbdc-berkshire');
ok(out[0] === '/signup?plan=monthly&src=sbdc-berkshire' && out[1] === '/signup?src=sbdc-berkshire', 'a source on the home page reaches every signup link');
ok(out[2] === '/portal', 'other links are left alone');
out = run('?ref=COLLEEN1&src=sbdc-berkshire');
ok(out[1] === '/signup?ref=COLLEEN1&src=sbdc-berkshire', 'a referral code and a source travel together');
out = run('?utm_source=newsletter&utm_campaign=dec');
ok(out[1] === '/signup?utm_source=newsletter&utm_campaign=dec', 'utm source and campaign are carried too');
out = run('?src=<script>');
ok(out[1] === '/signup', 'a source with odd characters is dropped');
out = run('');
ok(out[0] === '/signup?plan=monthly' && out[1] === '/signup', 'no source, no change');
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
