// Answers save as they are typed (Dec 17 2026): nothing typed is lost, nothing of anyone else's is written over.
// Run: node nonprofit-autosave.test.js
const fs = require('fs'), vm = require('vm');
const rd = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const js = rd('nonprofit-autosave.js'), dr = rd('nonprofit-drafting.js'), html = rd('nonprofit-portal.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

// A page with two answers on an application, a clock that moves only when told, and a server that answers when told.
function page(reply) {
  const cards = {}, timers = [], calls = [], on = {};
  const card = (id, label, q, a) => {
    const f = {'.dr-label': {value: label}, '.dr-q': {value: q}, '.dr-a': {value: a}, '.dr-foot .dr-meta': {textContent: '', bad: false, classList: {toggle: (_c, v) => { f['.dr-foot .dr-meta'].bad = v; }}}};
    cards['prc-' + id] = {f, cls: new Set(), classList: {remove: c => cards['prc-' + id].cls.delete(c), add: c => cards['prc-' + id].cls.add(c)}, querySelector: s => f[s]};
  };
  card('a', 'Need', 'Why?', 'Old'); card('b', 'Goals', 'What?', '');
  const ctx = {console, Date, JSON, Map, Set, Promise, encodeURIComponent, prDirty: new Set(), drDirty: new Set(), drData: null,
    prData: {slots: [{id: 'a', label: 'Need', question_text: 'Why?', answer_text: 'Old', updated_at: '2026-12-17T10:00:00Z'},
                     {id: 'b', label: 'Goals', question_text: 'What?', answer_text: '', updated_at: '2026-12-17T10:00:00Z'}]},
    prBase: () => '/p', setTimeout: (f, ms) => { const t = {f, ms, on: true}; timers.push(t); return t; }, clearTimeout: t => { if (t) t.on = false; },
    document: {getElementById: i => cards[i] || null, addEventListener: (e, f) => { on[e] = f; }, visibilityState: 'visible'}, window: {addEventListener: (e, f) => { on[e] = f; }},
    apiFetch: (path, method, body, extra) => { const c = {path, method, body: {...body}, extra}; calls.push(c); return new Promise((y, n) => { c.yes = v => y(v); c.no = e => n(e); const r = reply && reply(c, calls.length); if (r) r.status === undefined ? y(r) : n(r); }); }};
  vm.createContext(ctx);
  vm.runInContext(js + '\n;globalThis.__x = {drAutoTyped, drAutoSend, drAutoFlush, drAutoSettle, drAutoSaved, drAutoHold, drAutoRedraw};', ctx);
  const x = ctx.__x, live = () => timers.filter(t => t.on);
  const p = {ctx, x, calls, on, live, meta: id => cards['prc-' + id].f['.dr-foot .dr-meta'], settle: () => new Promise(r => setImmediate(r)),
    type: (id, text, sel) => { cards['prc-' + id].f[sel || '.dr-a'].value = text; ctx.prDirty.add(id); x.drAutoTyped('slots', id); },
    tick: async () => { const now = live(); now.forEach(t => { t.on = false; t.f(); }); await p.settle(); await p.settle(); }};
  return p;
}
const err = (status, message) => ({status, message});

(async () => {
  let p = page(c => ({ok: true, updated_at: '2026-12-17T10:05:00Z'}));
  p.type('a', 'New w'); p.type('a', 'New words');
  ok(p.calls.length === 0 && p.live().length === 1 && p.live()[0].ms === 1500, 'typing waits for a pause, and one pause is one send');
  await p.tick();
  ok(p.calls.length === 1 && JSON.stringify(p.calls[0].body) === JSON.stringify({auto: true, answer_text: 'New words', base: '2026-12-17T10:00:00Z'}) && p.calls[0].path === '/p/slots/a',
     'only what changed is sent, marked automatic, with when the answer was last changed');
  ok(!p.ctx.prDirty.size && /^Saved \d/.test(p.meta('a').textContent) && p.ctx.prData.slots[0].answer_text === 'New words', 'saved only after the server says so, and the card says when');
  p.type('a', 'More'); await p.tick();
  ok(p.calls[1].body.base === '2026-12-17T10:05:00Z', "its own last save is the next one's starting point");

  p = page();                                                                   // a slow server
  p.type('a', 'One'); await p.tick(); p.type('a', 'One two'); await p.tick();
  ok(p.calls.length === 1 && p.ctx.prDirty.has('a'), 'a second send waits for the first');
  p.calls[0].yes({updated_at: '2026-12-17T10:06:00Z'}); await p.settle(); await p.settle(); await p.settle();
  ok(p.calls.length === 2 && p.calls[1].body.answer_text === 'One two' && p.calls[1].body.base === '2026-12-17T10:06:00Z' && p.ctx.prDirty.has('a'), 'then sends what was typed meanwhile');
  p.calls[1].yes({updated_at: '2026-12-17T10:07:00Z'}); await p.settle(); await p.settle();
  ok(!p.ctx.prDirty.size, 'and only then is it saved');

  p = page((c, n) => n < 3 ? err(0, 'x') : {updated_at: '2026-12-17T10:08:00Z'});
  p.type('a', 'Offline'); await p.tick();
  ok(p.ctx.prDirty.has('a') && /offline/.test(p.meta('a').textContent) && p.meta('a').bad && p.live().length === 1, 'offline: still marked changed, said so, and tried again');
  await p.tick(); await p.tick();
  ok(!p.ctx.prDirty.size && !p.meta('a').bad, 'until it is saved');

  p = page(() => err(409, 'This answer was changed somewhere else.'));
  p.type('a', 'Mine'); await p.tick(); await p.tick();
  ok(p.calls.length === 1 && p.ctx.prDirty.has('a') && /changed somewhere else/.test(p.meta('a').textContent), "someone else's change: said once, not sent again");
  p.ctx.prData.slots[0].updated_at = '2026-12-17T11:00:00Z';                    // the page is drawn again, with their newer time
  p.x.drAutoRedraw(() => { p.ctx.prDirty.add('a'); p.x.drAutoTyped('slots', 'a'); }); await p.tick();
  ok(p.calls.length === 1 && /Not saved/.test(p.meta('a').textContent), 'a redraw does not let it write over theirs');
  ok((await p.x.drAutoFlush('slots')) === false, 'and whoever asks is told it is not saved');

  p = page(() => ({updated_at: '2026-12-17T10:09:00Z'}));
  let release; const held = p.x.drAutoHold(() => new Promise(r => { release = r; }));
  p.type('a', 'During a reload'); await p.tick();
  ok(p.calls.length === 0 && p.live().length === 1, 'nothing is sent while the answers are being reloaded');
  release(); await held; await p.tick();
  ok(p.calls.length === 1 && !p.ctx.prDirty.size, 'it goes as soon as they are');

  p = page(() => ({updated_at: '2026-12-17T10:10:00Z'}));
  p.type('a', '', '.dr-label'); p.type('a', 'Kept'); await p.tick();
  ok(JSON.stringify(Object.keys(p.calls[0].body)) === '["auto","answer_text","base"]' && p.ctx.prDirty.has('a') && /name/.test(p.meta('a').textContent), 'an emptied name is not sent, the answer is, and it says what is missing');

  p = page(); p.type('a', 'Closing'); p.type('b', 'Both'); p.ctx.document.visibilityState = 'hidden'; p.on.visibilitychange(); await p.settle();
  ok(p.calls.length === 2 && p.calls.every(c => c.extra && c.extra.keepalive), 'leaving the page sends every changed answer at once, so closing it does not stop them');

  p = page(); p.type('a', 'Auto'); await p.tick(); let done = false; p.x.drAutoSettle('slots', 'a').then(() => { done = true; }); await p.settle();
  ok(!done, 'pressing Save waits for the automatic one on its way'); p.calls[0].yes({updated_at: 'x'}); await p.settle(); await p.settle(); ok(done, 'then goes');

  ok(/nonprofit-autosave\.js\?v=[\s\S]*nonprofit-drafting\.js\?v=/.test(html), 'loaded before the page that uses it');
  ok(/function drMarkDirty\(qt\) \{ drDirty\.add\(qt\); drAutoTyped\('answers', qt\);/.test(dr) && /function prMarkDirty\(sid\) \{ prDirty\.add\(sid\); drAutoTyped\('slots', sid\);/.test(dr), 'both answer screens save as typed');
  ok(!/drDirty\.clear\(\)/.test(dr) && (dr.match(/prDirty\.clear\(\)/g) || []).length === 2 && /if \(!again\) \{ prDirty\.clear\(\)/.test(dr), 'saving one answer no longer drops unsaved words in the others');
  ok(/accept="[^"]*\.docx/.test(html) && /prBase\(\) \+ '\/word'/.test(dr) && !/-answers\.txt/.test(dr), 'Word files in, and a Word file out');
  const dl = dr.slice(dr.indexOf('async function downloadApplication'), dr.indexOf('// Reading an application'));
  ok(dl.indexOf("drAutoFlush('slots')") > 0 && dl.indexOf("drAutoFlush('slots')") < dl.indexOf("'/word'"), 'the download saves what is typed first, and stops if it cannot');
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
