// The homepage is the nonprofit page (Dec 30 2026, Will: "i want the webspage to default to the nonprofit side"). The
// small business page is /business, business pages link there, and an old partner link to fundbug.net?src=... still
// opens the business page with its credit.  Run: node home-is-nonprofit.test.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const rd = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

const rules = rd('_redirects').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split(/\s+/).join(' '));
ok(rules.includes('/ /nonprofits 200'), 'the homepage address shows the nonprofit page');
ok(!fs.existsSync(path.join(__dirname, 'index.html')), 'no second homepage file sits beside that rule');

const np = rd('nonprofits.html'), biz = rd('business.html');
ok(/<a href="\/business">Small Businesses<\/a><span aria-current="page">Nonprofits/.test(np), 'the nonprofit page switches to /business');
ok(/aria-current="page">Small Businesses<\/span><a href="\/">Nonprofits/.test(biz), 'the business page switches to the homepage');

const head = np.slice(np.indexOf('<script>') + 8, np.indexOf('</script>'));
const land = (pathname, search) => {
  const loc = { pathname, search, hash: '', to: null, replace(u) { loc.to = u; } };
  vm.runInNewContext(head, { URLSearchParams, window: { location: loc } });
  return loc.to;
};
ok(land('/', '') === null, 'a plain visit stays on the nonprofit page');
ok(land('/', '?fbclid=x') === null, 'a link shared on Facebook stays on the nonprofit page');
ok(land('/', '?src=sbdc-berkshire') === '/business?src=sbdc-berkshire', 'an old partner link opens the business page, credit kept');
ok(land('/', '?ref=COLLEEN1') === '/business?ref=COLLEEN1', 'an old referral link opens the business page, credit kept');
ok(land('/nonprofits', '?src=mcn') === null, 'a nonprofit partner link is left alone');

// Pages for businesses only: their way home is the business page.
const list = d => fs.readdirSync(path.join(__dirname, d)).filter(f => f.endsWith('.html')).map(f => `${d}/${f}`);
const business = ['business.html', 'signup.html', 'portal.html', 'survey.html', 'giveaway.html', 'feedback.html', 'unsubscribe.html',
  'stats.html', 'grants-guide.html', 'corporate-grants-guide.html', 'certifications-guide.html', 'dead-programs.html',
  'berkshire-funding-map.html', ...list('funding'), ...list('programs')];
const home = /<a[^>]*href="(?:https:\/\/fundbug\.net)?\/?(?:#[^"]+)?"(?![^>]*onclick="show)[^>]*>/g;
const stray = business.map(f => [f, (rd(f).match(home) || []).filter(a => !/href="#/.test(a) && !(f === 'business.html' && /<a href="\/">/.test(a)))]).filter(x => x[1].length);
ok(!stray.length, `business pages link to /business, not the homepage${stray.length ? ': ' + JSON.stringify(stray).slice(0, 300) : ''}`);

// Pages for everyone follow the homepage: a nonprofit reading About is not sent to business prices.
for (const f of ['about.html', 'contact.html', 'terms.html', 'privacy.html']) {
  const nav = rd(f).slice(rd(f).indexOf('<nav>'), rd(f).indexOf('</nav>'));
  ok(/href="\/nonprofits#pricing"/.test(nav) && /href="\/nonprofit-signup"/.test(nav) && /href="\/business"/.test(nav) && !/href="\/signup"/.test(nav), `${f}: nonprofit prices and signup, with a way to the business side`);
}
// Every link inside the site to a section names one that exists on that page.
for (const m of new Set(['about.html', 'contact.html', 'terms.html', 'privacy.html', ...business].flatMap(f => rd(f).match(/href="\/(?:nonprofits|business)#[\w-]+"/g) || []))) {
  const [, page, id] = m.match(/\/(\w+)#([\w-]+)/);
  ok(rd(page + '.html').includes(`id="${id}"`), `${page}#${id} exists`);
}
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
