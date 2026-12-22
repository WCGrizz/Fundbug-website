// activity.js (Will, Dec 15 2026): what a click becomes, and that nothing a member or teammate wrote is ever kept.
// Runs without a browser:  node activity.test.js
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/activity.js', 'utf8');
const rd = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const {words, describe} = require('./activity.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// A stand-in element: tag, words, attributes; priv: it or its parent may show what someone wrote; nav: inside a menu.
const el = (tag, text, at = {}, o = {}) => { const e = {tagName: tag.toUpperCase(), innerText: text, getAttribute: k => at[k] || null,
  matches: s => s.split(',').some(x => x === tag || (x === '[role="tab"]' && at.role === 'tab')),
  closest: s => s.startsWith('button,a') ? e : s === 'nav' ? (o.nav ? e : null) : s.includes('data-private') ? (o.priv ? e : null) : null,
  querySelector: () => null}; return e; };
const P = 'nonprofit_portal';
ok(describe(el('button', 'Save To Tracker', {onclick: "saveListing('x')"}), P).label === 'Save To Tracker', 'a button FundBug wrote keeps its words');
ok(describe(el('a', 'Our secret donor list', {onclick: "homeOpenTracker('x')"}), P).label === 'homeOpenTracker', 'any other click in a portal is the name of the action, never its words');
ok(describe(el('div', 'My private note', {onclick: "event.stopPropagation(); tToggle('x')"}), P).label === 'tToggle', 'an opened row too');
ok(describe(el('button', 'Jane wrote: call them', {onclick: "bellOpen(1)"}, {priv: true}), P).label === 'bellOpen', 'a private part keeps no words');
const g = 'a71251f1-2051-4e8f-92bd-e97caa7e162b', d = describe(el('a', 'Barr Foundation', {onclick: `openListing('${g}')`}), P);
ok(d.kind === 'listing' && d.group_id === g, 'a listing opened is kept as that listing');
ok(describe(el('a', 'Pricing', {href: '/nonprofits?x=1#pricing'}), 'website').label === 'Pricing', 'the website is all FundBug\'s words');
ok(describe(el('a', '', {href: '/snapshot?t=SECRET'}), 'website').label === '/snapshot', 'a private link\'s code is never kept');
ok(describe(el('input', 'x'), P) === null && describe(null, P) === null, 'a click in a text box is nothing');
ok(words('Update “Why we exist”') === 'Update' && words('Write jo@x.org 12345678') === 'Write', 'quoted names, emails and long numbers come out');
ok((src.match(/\.value/g) || []).length === 1 && /if \(!e\.target\.matches\(SEARCH\)\) return;\n\s+const v = e\.target\.value;/.test(src), 'the file reads a box\'s text in one place, behind the search check');
ok(/location\.search|location\.hash/.test(src) === false, 'never the query string or the part after #');
ok(/navigator\.globalPrivacyControl && site\(\) === 'website'\) return;/.test(src), 'a Global Privacy Control browser is not recorded on the website');
// Every search box marked for recording, and nothing else.
const marked = ['nonprofit-portal.html', 'portal.html'].flatMap(f => (rd(f).match(/<(?:input|textarea)[^>]*data-activity="search"[^>]*>?/g) || []));
ok(marked.length === 3 && marked.every(m => /id="(topQ|mSearch|gpSearch)"/.test(m)), 'only the three search boxes are marked');
// Every public page loads the recorder (Dec 22 2026: the 31 generated pages under funding/ and programs/ never did, and
// "every page" was said without a check). Left out: the password page, and Google's verification file.
const walk = d => fs.readdirSync(__dirname + '/' + d, {withFileTypes: true}).flatMap(e => /^(\.|archive$|node_modules$|img$)/.test(e.name) ? []
  : e.isDirectory() ? walk(d + e.name + '/') : e.name.endsWith('.html') ? [d + e.name] : []);
const silent = walk('').filter(f => !/^(reset-password|google[0-9a-f]+)\.html$/.test(f) && !/<script src="\/activity\.js\?v=[\d-]+" defer><\/script>/.test(rd(f)));
ok(!silent.length, 'every public page loads the recorder' + (silent.length ? ': missing on ' + silent.join(', ') : ''));
const at = p => { global.location = {pathname: p}; return require('./activity.js').pageName(); };
ok(at('/programs/breva-thrive-grant-47791b35') === '/programs/breva-thrive-grant-47791b35', 'a program page is recorded by its own address');
ok(at('/nonprofit/listing/a71251f1-2051-4e8f-92bd-e97caa7e162b') === '/nonprofit/listing/:id', 'a member\'s listing still is not');
// An address with no page says so (Dec 22 2026: each one showed the homepage, and Google read 72).
const nf = rd('404.html');
ok(/<meta name="robots" content="noindex">/.test(nf) && !/(?:href|src)="(?!\/|https:)/.test(nf), 'the not-found page stays out of Google and works at any depth');
// Buttons whose words come from data: each one known to be FundBug's words or a public name, or private. A new one fails
// here until someone looks at it.
const KNOWN = [/opts\.(no|yes)/, /m\.(title|kind)/, /f\.name/, /topMoreLine/, /these\.length/, /^label$/, /s\.label/, /escHtml\(d\)?$/, /drIsOutline/, /drEsc\(slot\.label/,
  /label \|\| (t|CATS)/, /f\.title \? 'Edit Title'/];
const PRIV = {'nonprofit-bell.js': /bell/, 'nonprofit-board.js': /bd-dot/};
const odd = [];
for (const f of ['nonprofit-portal.html', 'portal.html', ...fs.readdirSync(__dirname).filter(x => /^(nonprofit|portal)-.*\.js$/.test(x) && !/test/.test(x))])
  for (const m of rd(f).matchAll(/<button\b(?:[^>`]|=>)*?>([\s\S]{0,400}?)<\/button>/g))
    for (const e of m[1].matchAll(/\$\{([^}]*)\}/g))
      if (/[eE]sc|name|title|label|text/.test(e[1]) && !KNOWN.some(k => k.test(e[1])) && !(PRIV[f] && PRIV[f].test(rd(f)))) odd.push(f + ': ' + e[1].slice(0, 80));
ok(!odd.length, 'every button with words from data has been looked at' + (odd.length ? ': ' + odd.join(' | ') : ''));
// On the pages, and not where a password is set.
const pages = fs.readdirSync(__dirname).filter(x => /\.html$/.test(x) && !/^google/.test(x));
const without = pages.filter(f => !/<script src="\/activity\.js/.test(rd(f)));
ok(JSON.stringify(without) === JSON.stringify(['reset-password.html']), 'on every page but the password page: missing from ' + without.join(', '));
ok(/no outside analytics or advertising company/.test(rd('privacy.html')) && /words you type into our search boxes/.test(rd('privacy.html')), 'the privacy policy says so');
process.exit(fails ? 1 : 0);
