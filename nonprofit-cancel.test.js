// Cancel Subscription on the nonprofit portal's Subscription page (Dec 22 2026, Will: "Yes"): the first trial member
// could not find where to cancel. Run: node nonprofit-cancel.test.js
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(__dirname + '/nonprofit-portal.html', 'utf8');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fn = name => html.match(new RegExp('(?:async )?function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}'))[0];
const one = name => html.match(new RegExp('\\nfunction ' + name + '\\([^)]*\\) \\{.*\\}\\n'))[0];
const block = html.slice(html.indexOf('// CANCEL START'), html.indexOf('// CANCEL END'));

const trial = {plan: 'trial', status: 'trialing', local_status: 'trial', trial_ends_at: '2027-01-05T20:49:37+00:00', next_billing_date: '2027-01-05T20:49:37+00:00', cancel_at: null};
const paid = {plan: 'annual', status: 'active', local_status: 'active', trial_ends_at: '2026-01-05T20:49:37+00:00', next_billing_date: '2027-06-10T16:00:00+00:00', cancel_at: null};

function page(sub, answer, fail) {
  const calls = [], asked = [], said = [], box = {innerHTML: ''}, btn = {disabled: false, textContent: 'Cancel Subscription'};
  const ctx = {document: {getElementById: id => id === 'subBox' ? box : id === 'subCancel' ? btn : null}, console,
    escHtml: s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'),
    fbConfirm: async (t, o) => { asked.push([t, o]); return answer; }, fbSaved: t => said.push('saved: ' + t), fbProblem: t => said.push('problem: ' + t),
    apiFetch: async (p, m, b) => { calls.push([p, m, b]); if (m === 'POST' && fail) throw new Error('Something went wrong.'); return m === 'POST' ? {} : sub; }};
  vm.createContext(ctx);
  vm.runInContext(one('niceDate') + fn('subPlanLine') + fn('loadSubscription') + '\n' + block + ';globalThis.__t = {canCancel, cancelLine, cancelPlan, keepPlan, loadSubscription};', ctx);
  return {t: ctx.__t, calls, asked, said, box, btn};
}

(async () => {
  let p = page(trial, true);
  await p.t.loadSubscription();
  ok(/id="subCancel"[^>]*>Cancel Subscription</.test(p.box.innerHTML), 'a trial account sees Cancel Subscription');
  ok(p.box.innerHTML.includes('You keep everything until January 5, 2027, and your card is never charged.'), 'and what it means, with the date');
  ok(p.box.innerHTML.includes('Manage Billing'), 'Manage Billing stays');
  await p.t.cancelPlan();
  ok(p.asked.length === 1 && p.asked[0][1].no === 'Keep My Plan' && p.asked[0][1].yes === 'Cancel Subscription', "FundBug's own question first");
  ok(p.calls.some(c => c[0] === '/api/portal/subscription/cancel' && c[1] === 'POST'), 'then it is cancelled');
  ok(p.said[0] === 'saved: Your subscription is cancelled.' && p.calls[p.calls.length - 1][0] === '/api/portal/subscription', 'said so, and the page is read again');

  p = page(trial, false);
  await p.t.loadSubscription(); await p.t.cancelPlan();
  ok(!p.calls.some(c => c[1] === 'POST') && !p.said.length, 'Keep My Plan changes nothing');

  p = page(trial, true, true);
  await p.t.loadSubscription(); await p.t.cancelPlan();
  ok(p.said.length === 1 && p.said[0].startsWith('problem: Your subscription was not cancelled.') && !p.btn.disabled, 'a failure is never shown as cancelled, and can be tried again');

  p = page(paid, true); await p.t.loadSubscription();
  ok(p.box.innerHTML.includes('You keep everything until June 10, 2027, and you are not charged again.'), "a paying account keeps its paid period, not its old trial's date");
  p = page({...trial, cancel_at: '2027-01-05T20:49:37+00:00', local_status: 'cancel_pending'}, true); await p.t.loadSubscription();
  ok(!p.box.innerHTML.includes('subCancel') && p.box.innerHTML.includes("<b>Ends:</b> January 5, 2027. You won't be charged again."), 'once cancelled: the end date, no second button');
  ok(!p.box.innerHTML.includes('Next Payment') && p.box.innerHTML.includes('Keep My Plan'), 'no next payment is named, and Keep My Plan is there');
  await p.t.keepPlan();
  ok(p.calls.some(c => c[0] === '/api/portal/subscription/resume' && c[1] === 'POST') && p.said[0] === 'saved: Your plan continues.', 'one click keeps the plan, as the email promises');
  p = page({...trial, cancel_at: '2027-01-05T20:49:37+00:00'}, true, true); await p.t.loadSubscription(); await p.t.keepPlan();
  ok(p.said.length === 1 && p.said[0].startsWith('problem: Your plan is still set to end.'), 'a failed resume says the plan still ends');
  p = page({plan: 'comp', status: 'active'}, true); await p.t.loadSubscription();
  ok(!p.box.innerHTML.includes('subCancel') && !p.box.innerHTML.includes('Manage Billing'), 'a complimentary account has nothing to cancel');
  ok(!/confirm\(/.test(block.replace(/fbConfirm\(/g, '')) && !/alert\(/.test(block), "never the browser's own box");
  console.log(fails ? `\n${fails} FAILED` : '\nAll passed'); process.exit(fails ? 1 : 0);
})();
