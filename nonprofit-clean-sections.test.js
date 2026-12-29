// A website section made readable (Nov 30 2026, the portal review: markdown marks, tables, cookie banners and form
// messages on funder pages). Runs without a browser:  node nonprofit-clean-sections.test.js [portal file]
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(process.argv[2] || __dirname + '/nonprofit-portal.html', 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const grab = re => { const m = html.match(re); return m ? m[0] : ''; };
const fn = n => grab(new RegExp('function ' + n + '\\([\\s\\S]*?\\n\\}'));
const src = [fn('escHtml').split('\n')[0], grab(/const STATE_CODES = .*/), grab(/const STATE_NAMES = \[[\s\S]*?\];/), grab(/function mostlyCaps.*/),
  fn('filingCase'), grab(/const NOT_PLACES = [\s\S]*?\]\);/), grab(/const REGIONS = .*/), 'let NAME_WORDS = [];',
  grab(/const SITE_JUNK_RE = .*/), fn('plainMarks'), grab(/const H = .*/), grab(/const ONLY_LINK = .*/), fn('cleanSectionHtml')].join('\n');
const ctx = {...require('./nonprofit-tidy.js')}; vm.createContext(ctx); vm.runInContext(src + '\n;globalThis.f = cleanSectionHtml;', ctx);
const clean = t => ctx.f(t);
const plain = t => clean(t).replace(/<[^>]+>/g, '');
const long = 'The foundation makes grants to organizations working in education and the arts across the region.';
// Marks out, words kept.
ok(plain('**Please note:**_Our two funds that provide grants to artists use a separate application portal._') ===
   'Please note: Our two funds that provide grants to artists use a separate application portal.', 'bold and italic marks');
ok(!/\*|_/.test(plain('We recognize there are innumerable causes worthy of support**. However, The Foundation**** _does not_ provide _unsolicited_ grants in these areas**:')), 'stray marks');
ok(clean(long + '\n### How To Apply\n' + long).includes('<strong>How To Apply</strong>'), 'a heading stays, in bold');
ok(clean(long + '\n#### [Life Sciences](https://www.templeton.org/life-sciences)\n' + long).includes('<strong><a href="https://www.templeton.org/life-sciences"'), 'a heading that is a link stays');
// Tables as bullet lines.
const tab = plain(long + '\n| inquiries:  | info@example.org  |\n| --- | --- |\n|  African Alliance of Rhode Island Providence, RI  |  General Support  |  $10,000  |');
ok(tab.includes('• inquiries: info@example.org'), 'a label and its value read together');
ok(tab.includes('• African Alliance of Rhode Island Providence, RI · General Support · $10,000') && !tab.includes('---') && !tab.includes('|'), 'a table row');
ok(clean(long + '\n[ Skip to Next Table ](https://islandfdn.org/x#t) |  [Acadia Center](http://acadiacenter.org/ "External project link")')
   .includes('• <a href="http://acadiacenter.org/"'), 'a link with a title, after Skip to Next Table');
// A site's furniture out.
for (const junk of ['We use cookies to analyze our traffic. Please decide if you are willing to accept cookies from our website.',
                    'By clicking “Accept All Cookies”, you agree to the storing of cookies on your device.',
                    'Oops! Something went wrong while submitting the form.', 'Thank you! Your submission has been received!',
                    'To contact a member of our staff, please use the form below: Your Name (required)', 'Go to slide 1'])
  ok(!plain(long + '\n' + junk + '\n' + long).includes(junk.slice(0, 20)), 'out: ' + junk.slice(0, 40));
ok(plain(long + '\nWe review requests in the spring. Cookies and refreshments are served at the info session.').includes('Cookies and refreshments'), 'the word cookies alone stays');
process.exit(fails ? 1 : 0);
