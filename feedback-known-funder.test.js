// The digest's Hide page (Dec 22 2026, Will: Hide and the Exclusion List, "shouldnt they be the same?"): a nonprofit's
// listing offers We Already Know This Funder first, which adds the funder and hides nothing; a business account, or an
// answer that does not come, sees the page as it was.  Run: node feedback-known-funder.test.js
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(__dirname + '/feedback.html', 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const wait = () => new Promise(r => setTimeout(r, 5));

async function page(answer, addOk = true) {
  const els = {}, calls = [];
  const make = tag => { const e = {tag, kids: [], style: {}, listeners: {}, textContent: '', value: '', checked: false, classList: {add() {}},
    appendChild(k) { e.kids.push(k); }, insertBefore(k) { e.kids.unshift(k); }, get firstChild() { return e.kids[0]; },
    addEventListener(n, f) { e.listeners[n] = f; }}; return e; };
  const el = id => els[id] || (els[id] = make('div'));
  const radios = () => el('reasons').kids.map(l => l.kids[0]);
  const ctx = {window: {location: {search: '?confirm=1&signal=down&program=Lee%20Bank%20Foundation&s=S1&p=lee_1&t=tok'}}, URLSearchParams, console, decodeURIComponent,
    document: {getElementById: el, createElement: make, createTextNode: t => ({text: t}), querySelector: () => radios().find(r => r.checked) || null},
    fetch: async (url, o) => { calls.push([(o && o.method) || 'GET', url.replace(/^https:\/\/[^/]+/, ''), o && o.body && JSON.parse(o.body)]);
      if (url.includes('/exclusions/digest?')) { if (answer === 'down') throw new Error('offline'); return {ok: true, json: async () => answer}; }
      return {ok: addOk, json: async () => (addOk ? {ok: true} : {detail: 'That didn\'t save. Nothing was changed.'})}; }};
  vm.createContext(ctx); vm.runInContext(script, ctx); await wait();
  return {el, calls, radios, pick: v => { radios().forEach(r => { r.checked = r.value === v; }); (el('reasons').listeners.change || (() => {}))(); },
    confirm: async () => { await el('confirmBtn').listeners.click.call(el('confirmBtn')); await wait(); }};
}

(async () => {
  const known = 'We Already Know This Funder';
  let p = await page({nonprofit: true, funder: 'Lee Bank Foundation'});
  ok(p.radios()[0].value === known && p.radios().length === 7 && p.el('headline').textContent === 'Hide this listing?', 'a nonprofit sees it as the first reason');
  p.pick(known);
  ok(p.el('confirmBtn').textContent === 'Add To My Exclusion List' && p.el('subtext').textContent.includes('stays in your Library'), 'picking it says what will happen');
  p.pick('Not Eligible');
  ok(p.el('confirmBtn').textContent === 'Remove It From My Digests' && p.el('subtext').textContent.includes("won't show you this program again"), 'another reason says it hides');
  p.pick(known); await p.confirm();
  const posts = p.calls.filter(c => c[0] === 'POST');
  ok(posts.length === 1 && posts[0][1] === '/api/nonprofit/exclusions/digest' && posts[0][2].program_id === 'lee_1' && posts[0][2].token === 'tok', 'it adds the funder and records no thumbs-down');
  ok(p.el('headline').textContent === 'On Your Exclusion List', 'and says so');

  p = await page({nonprofit: true, funder: 'Lee Bank Foundation'}, false); p.pick(known); await p.confirm();
  ok(p.el('confirmErr').textContent.includes("didn't save") && p.el('headline').textContent !== 'On Your Exclusion List' && !p.el('confirmBtn').disabled, 'a failure is never shown as added');
  p = await page({nonprofit: true, funder: 'Lee Bank Foundation'}); p.pick('Not Our Focus'); await p.confirm();
  ok(p.calls.filter(c => c[0] === 'POST').map(c => c[1]).join() === '/api/feedback/confirm', 'any other reason hides the listing as before');
  for (const [a, m] of [[{nonprofit: false, funder: ''}, 'a business account'], ['down', 'no answer'], [{nonprofit: true, funder: ''}, 'no funder on file']]) {
    p = await page(a);
    ok(p.radios().length === 6 && !p.radios().some(r => r.value === known), m + ': the six reasons as before');
    if (!a.nonprofit) ok(p.el('headline').textContent === 'Not a fit for you?', m + ': the headline as before');
  }
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
