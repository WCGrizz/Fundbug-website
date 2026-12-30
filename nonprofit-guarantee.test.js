// FundBug Pays For Itself (Will, Dec 15 2026): the page, the terms and the Tracker line say the same thing.
// Runs without a browser:  node nonprofit-guarantee.test.js
const fs = require('fs'), vm = require('vm');
const rd = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const html = rd('nonprofit-portal.html'), page = rd('nonprofits.html'), terms = rd('terms.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const a = html.indexOf('function guaranteeHtml'), b = html.indexOf('// The stage filter (Nov 27 2026');
const ctx = {money: n => '$' + Number(n).toLocaleString('en-US'), MONTH_NAMES: ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December']};
vm.createContext(ctx); vm.runInContext(html.slice(a, b) + '\n;globalThis.__g = guaranteeHtml;', ctx);
const g = x => ctx.__g({state: 'in_year', ends: '2027-03-03', awards_by: '2027-06-01', claim_by: '2027-07-31', applications: 2, needed: 5,
  awarded: 1500, paid: 135, no_amount: 0, ...x});
ok(ctx.__g(null) === '', 'nothing before the first payment, or when it cannot be read');
ok(g().includes('2 of 5 applications sent, $1,500 won from funders in your digests, $135 paid so far. Your first year ends March 3, 2027.'), 'the year so far');
ok(g({applications: 8}).includes('5 of 5 applications'), 'never more than five of five');
ok(g({state: 'can_claim', awarded: 0}).includes('until July 31, 2027') && g({state: 'can_claim'}).includes('mailto:will@fundbug.net'), 'a claim says how and until when');
ok(g({state: 'waiting'}).includes('decided by June 1, 2027 still count'), 'a pending decision says until when');
ok(['too_few', 'not_full_year', 'paid_for_itself', 'closed'].every(s => g({state: s}) === ''), 'a finished year shows no line');
ok(g({no_amount: 1}).includes('Add the amount to your award'), 'an award with no amount is asked for');
ok(/drawTracker\(\);\n  loadGuarantee\(\);/.test(html) && /if \(!el \|\| MODE !== 'account'\) return;/.test(html), 'read after the Tracker is drawn, for a signed-in account only');
ok(/<p id="guarantee"/.test(terms) && (page.match(/\/terms#guarantee/g) || []).length === 2, 'the page links to the terms section');
ok(/at least five/.test(page) && /at least five applications/.test(terms) && /within 90 days after/.test(terms) && /up to 90 days after/.test(page), 'five applications and 90 days in both');
ok(/was never in one of your digests does not count against your refund/.test(terms) && /funders in your FundBug digests/.test(page), 'only a funder a digest sent counts as a win, in both');
ok(/under the guarantee below/.test(terms) && /not a promise that you will be funded/.test(terms), 'the terms no longer contradict it');
const su = rd('nonprofit-signup.html'), plan = su.slice(su.indexOf('id="planCard"'), su.indexOf('<h2>Almost Done</h2>'));
const line = (plan.match(/<p class="lead" id="paysLine">.*?<\/p>/) || [''])[0];
ok(/at least five/.test(line) && /first paid year/.test(line) && /from funders in your digests/.test(line) && /href="\/terms#guarantee" target="_blank"/.test(line),
  'the signup page says it beside the card with its conditions, inside the plan card a free-access code hides');
ok(!/Pays For Itself/.test(rd('signup.html')), 'not on the business signup');
ok(!/Pays For Itself/.test(rd('business.html')), 'nonprofits only: not on the business page');
process.exit(fails ? 1 : 0);
