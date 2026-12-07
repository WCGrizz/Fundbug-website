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
process.exit(fails ? 1 : 0);
