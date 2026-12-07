// Basic National Access in the portal (Dec 7 2026): an organization in a state FundBug has not built sees no Funding
// Landscape (its Funding Map and county figures), Will's short line on Home, and its plan by name and price.
// Run: node nonprofit-basic-plan.test.js
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(__dirname + '/nonprofit-portal.html', 'utf8');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fn = name => html.match(new RegExp('function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}'))[0];

const ctx = {MODE: 'account', ACCOUNT: null, document: {body: {classList: {contains: () => false}}}};
vm.createContext(ctx);
vm.runInContext('var MODE = globalThis.MODE, ACCOUNT = globalThis.ACCOUNT;' + fn('navAllowed') + fn('subPlanLine') +
  ';globalThis.__t = {navAllowed, subPlanLine, set: (m, a) => { MODE = m; ACCOUNT = a; }};', ctx);
const t = ctx.__t;
const land = /\{path: 'library\/landscape'[^\n]*\}/.exec(html)[0];
ok(/built: true/.test(land), 'the Funding Landscape is marked as needing a built state');
const r = {path: 'library/landscape', built: true, section: {}};
t.set('account', {state_built: true});
ok(t.navAllowed(r), 'a Massachusetts account sees the Funding Landscape');
t.set('account', {state_built: false});
ok(!t.navAllowed(r), 'an account in an unbuilt state does not');
ok(t.navAllowed({path: 'library', section: {}}), 'and still sees Fits You');
t.set('preview', {state_built: false});
ok(t.navAllowed(r), "Will's preview is never limited");
t.set('account', null);
ok(t.navAllowed(r), 'before the account loads, nothing is hidden');

ok(t.subPlanLine({plan: 'annual', tier: 'basic', plan_name: 'Basic National Access'}) === 'Basic National Access, annual, $250 a year', 'Basic annual');
ok(t.subPlanLine({plan: 'monthly', tier: 'basic', plan_name: 'Basic National Access'}) === 'Basic National Access, monthly, $25 a month', 'Basic monthly');
ok(t.subPlanLine({plan: 'annual', tier: 'local', plan_name: 'Local Advantage'}) === 'Local Advantage, annual, $450 a year', 'Local Advantage annual');
ok(t.subPlanLine({plan: 'monthly'}) === 'Monthly, $45 a month', 'an older server: the plan as before');
ok(t.subPlanLine({plan: 'trial', tier: 'basic', plan_name: 'Basic National Access'}) === 'Basic National Access, free trial', 'a Basic trial');
ok(t.subPlanLine({plan: 'comp'}) === 'Complimentary', 'a comp account');

ok(html.includes('id="stateComing"') && html.includes('FundBug is a small team adding state and local funders as fast as we can, starting with the states where we have the most members.'),
   "Home carries Will's short line, word for word");
ok(html.includes("document.getElementById('stateComing').hidden = ACCOUNT.state_built !== false;"), 'shown only for an unbuilt state');

// Share FundBug (Dec 7 2026): the account's own link, to copy, email or text, and who has joined through it.
const sa = html.indexOf('// SHARE HELPERS START'), sb = html.indexOf('// SHARE HELPERS END');
ok(sa > 0 && sb > sa, 'the portal marks its share helpers');
const sctx = {};
vm.createContext(sctx);
vm.runInContext(html.slice(sa, sb) + '\n;globalThis.__s = {shareMessage, shareLinks, shareCountLine};', sctx);
const S = sctx.__s;
const URL1 = 'https://fundbug.net/nonprofit-signup?ref=ref_1a2b3c4d';
ok(S.shareMessage(URL1) === "I've been using FundBug to find grants and funders that fit our work. It sends a short list twice a month. " +
   'Sign up through my link and your first month is free: ' + URL1, 'the message, word for word');
const L = S.shareLinks(URL1);
ok(L.email.startsWith('mailto:?subject=') && decodeURIComponent(L.email.split('&body=')[1]) === S.shareMessage(URL1), 'Email It carries the message and the link');
ok(L.text.startsWith('sms:?&body=') && decodeURIComponent(L.text.split('&body=')[1]) === S.shareMessage(URL1), 'Text It too');
ok(S.shareCountLine(0, 0) === 'No one has started paying through your link yet.', 'no one yet');
ok(S.shareCountLine(1, 25) === '1 organization has started paying after joining through your link, and you have earned $25 in free months.', 'one, with the credit');
ok(S.shareCountLine(3, 75).startsWith('3 organizations have'), 'several');
ok(/\{path: 'organization\/share', page: 'share', label: 'Share FundBug', acct: true, load: \(\) => loadShare\(\)\}/.test(html), 'Share FundBug is a page under Organization');
ok(html.includes('id="page-share"') && html.includes("apiFetch('/api/portal/referral')"), 'its page reads the account\'s own link');
ok(html.includes(`onclick="go('organization/share')">Share Your Link</button>`), "Home's state line has a Share Your Link button");
process.exit(fails ? 1 : 0);
