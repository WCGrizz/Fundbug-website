// Upload Application (Dec 17 2026). Run: node nonprofit-upload.test.js
const fs = require('fs'), vm = require('vm');
const rd = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const js = rd('nonprofit-upload.js'), html = rd('nonprofit-portal.html'), dr = rd('nonprofit-drafting.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
function page(answer) {
  const els = {}, sent = [], notes = [];
  const mk = id => ({id, className: '', innerHTML: '', hidden: false, children: [], appendChild(c) { this.children = this.children.filter(x => x !== c); this.children.push(c); els[c.id] = c; }, remove() { const l = els.upList; l.children = l.children.filter(x => x !== this); delete els[this.id]; },
    addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, scrollIntoView() {}, style: {}});
  els.upList = mk('upList'); els.upPast = mk('upPast');
  const ctx = {console, Map, Set, Error, JSON, Number, Date, setTimeout: () => 0, clearTimeout() {}, window: {addEventListener: (e, f) => { ctx.on = f; }}, document: {getElementById: i => els[i] || null, createElement: () => mk('')}, drEsc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'),
    FormData: class { append(k, v) { this[k] = v; } }, API_BASE: '', TOKEN_KEY: 't', load: () => 'x', FB_OFFLINE: 'offline', fbErrorText: (s, d) => d || 'error ' + s, fbNote: t => notes.push(t), fbProblem: t => notes.push('!' + t), fbConfirm: async () => true, openPrep() {},
    fetch: async (u, o) => { sent.push(o.body.file.name); const [status, body] = answer(o.body.file.name, sent.length); if (status === 0) throw new Error('x'); return {ok: status < 400, status, json: async () => body}; }, apiFetch: async () => ({pending: [], past: [], reads_left: 9})};
  vm.createContext(ctx); vm.runInContext(js + '\n;globalThis.__u = {UP, upPick, upRun, upAgain, upSays, upForm, upLoad, upDrawPast}; upOpen = async () => {};', ctx);
  return {u: ctx.__u, els, sent, notes, ctx};
}
const data = (id, over) => ({id, kind: 'finished', funder: 'Cabot Trust', program: 'Arts', sent_on: 'March 1', notice: '', questions: [{label: 'Need', question: 'Why?', word_limit: 100, answer: '<b>Rents</b>'}, {label: 'Plan', question: 'How?', word_limit: null, answer: ''}], maybe: [{group_id: 'g', program_id: null, title: 'Cabot', kind: 'funder', saved: false}], ...over});
const F = (...n) => ({files: n.map(name => ({name, size: name === 'big.pdf' ? 11e6 : 10})), value: 'x'});
(async () => {
  let p = page((n, i) => n === 'bad.docx' ? [400, {detail: 'It may be damaged.'}] : n === 'busy.docx' && i < 4 ? [502, {}] : [200, data(n)]);
  p.u.upPick(F('a.docx', 'bad.docx', 'busy.docx', 'big.pdf', 'b.docx')); await new Promise(r => setImmediate(() => setImmediate(() => setImmediate(r))));
  for (let i = 0; i < 20; i++) await null;
  await new Promise(r => setImmediate(r));
  const st = () => p.u.UP.rows.map(r => r.state + (r.final ? '!' : ''));
  ok(p.sent.join() === 'a.docx,bad.docx,busy.docx,b.docx', 'read one at a time in the order chosen, and a file that fails does not stop the others');
  ok(st().join() === 'ready,failed!,failed,failed!,ready', 'a damaged or too large file cannot be tried again; a server fault can');
  ok(/Try Again/.test(p.els['upr-' + p.u.UP.rows[2].key].innerHTML) && !/Try Again/.test(p.els['upr-' + p.u.UP.rows[1].key].innerHTML) && /damaged/.test(p.els['upr-' + p.u.UP.rows[1].key].innerHTML), 'and each says why');
  p.u.upAgain(p.u.UP.rows[2].key); for (let i = 0; i < 20; i++) await null; await new Promise(r => setImmediate(r));
  ok(st()[2] === 'ready', 'trying again reads it');
  const e = {preventDefault() { this.asked = true; }}; p.ctx.on(e); ok(!e.asked, 'leaving asks nothing when every file is read');
  p.u.UP.rows[0].touched = true; p.ctx.on(e); ok(e.asked, 'and asks when a correction would be lost');

  const form = p.u.upForm({key: 'k', data: data('x')});
  ok(!/value="0"[^>]*checked/.test(form) && !/value="other"[^>]*checked/.test(form) && !/name="w-k"[^>]*checked/.test(form), 'who it is for is never picked for the person when there is a choice');
  ok(form.includes('&#60;b&#62;Rents') && !form.includes('<b>Rents</b>'), 'an answer is shown as text, never run as a page');
  ok((form.match(/<textarea/g) || []).length === 2 && /No answer found in the file/.test(form) && /The file says March 1/.test(form), 'a question with no answer says so; the date is the file\'s to copy, not assumed');
  const blank = p.u.upForm({key: 'k', data: data('x', {kind: 'blank', maybe: null})});
  ok(!/<textarea/.test(blank) && /class="up-where" hidden/.test(blank) && /could not look for a match/.test(blank), 'a blank form asks no "already sent"; a failed look-up is said');
  ok(/You can type the name/.test(blank) && /value="other" checked/.test(blank), 'and its name can be typed');
  p.u.UP.past = []; p.u.upDrawPast(); ok(/No Past Applications Yet/.test(p.els.upPast.innerHTML), 'none yet');
  p.u.upDrawPast('Could not load'); ok(/Could not load/.test(p.els.upPast.innerHTML) && !/No Past/.test(p.els.upPast.innerHTML), 'a failed load is never "none"');

  ok(/\.up-check \[hidden\]\{display:none!important\}/.test(html), 'a part that does not apply is really hidden');
  ok(/id="upFile"[^>]*multiple[^>]*accept="[^"]*\.docx/.test(html) && /id="upList"/.test(html) && /id="drPanePast"/.test(html) && /path: 'answers\/past'/.test(html), 'the button, the list and Past Applications are on the page');
  ok(/nonprofit-upload\.js\?v=[\s\S]*nonprofit-drafting\.js\?v=/.test(html) && /upLoad\(\);/.test(dr), 'loaded, and what is waiting is shown each time');
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
