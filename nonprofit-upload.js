// Upload Application (Dec 17 2026, Will: "yes, update the mockup and build it, no mistakes"): one button for any application an
// organization has, a blank form, one it started or one it already sent. The server (nonprofit/np_application_upload.py) reads
// each file and lifts its answers word for word; nothing is saved until the person has looked here and pressed Save.
//
// Rules:
//   - Files are read one at a time, in order; one that fails says why and can be tried again, and the others go on.
//   - A file read but not saved waits on the server: it is here after a reload, on any computer.
//   - Who it is for is always the person's choice. FundBug lists what it may be; it never picks for them.
//   - Only the row that changed is drawn again, so words being corrected in another are never lost.
const UP = {rows: [], past: null, n: 0, running: false, left: null};       // rows: {key, name, file, state, id, data, message, brief, touched, done}
const UP_MAX = 10 * 1024 * 1024;
const UP_RESULTS = [['', 'Choose One'], ['awarded', 'Awarded'], ['declined', 'Declined'], ['waiting', 'Still Waiting'], ['unknown', 'Not Sure']];
const upEl = id => document.getElementById(id);
const upS = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const upRow = key => UP.rows.find(r => r.key === key);
const upWords = t => (String(t || '').trim().match(/\S+/g) || []).length;
function upDay(iso) { if (!iso) return ''; const d = new Date(iso + 'T12:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('en-US', {month: 'long', year: 'numeric'}); }

// ── Choosing and reading files ─────────────────────────────────────────
function upPick(input) {
  const files = [...(input.files || [])];
  input.value = '';                                        // so the same file can be chosen again after a failure
  const rows = files.map(f => {
    const row = {key: 'u' + (++UP.n), name: f.name, file: f, state: 'waiting'};
    if (f.size > UP_MAX) { row.state = 'failed'; row.message = 'That file is over 10 MB.'; row.final = true; }
    return row;
  });
  UP.rows.unshift(...rows);                                // the newest at the top, in the order chosen
  upDrawList();
  upRun();
}
async function upRun() {
  if (UP.running) return;
  UP.running = true;
  try {
    let row;
    while ((row = UP.rows.find(r => r.state === 'waiting'))) {
      row.state = 'reading'; upDrawRow(row);
      try {
        const fd = new FormData(); fd.append('file', row.file);
        let r;
        try { r = await fetch(API_BASE + '/api/nonprofit/applications/uploads', {method: 'POST', headers: {'Authorization': 'Bearer ' + (load(TOKEN_KEY) || '')}, body: fd}); }
        catch (_) { throw Object.assign(new Error(FB_OFFLINE), {again: true}); }
        let data = {}; try { data = await r.json(); } catch (_) {}
        if (!r.ok) throw Object.assign(new Error(fbErrorText(r.status, data.detail)), {again: r.status >= 500});
        const twin = UP.rows.find(x => x !== row && x.id === data.id);                        // the same file, already waiting here
        if (twin) { UP.rows = UP.rows.filter(x => x !== row); upDrawList(); fbNote('That file is already here: ' + twin.name); continue; }
        Object.assign(row, {state: 'ready', id: data.id, data, file: null});
      } catch (e) { row.state = 'failed'; row.message = e.message; row.final = !e.again; }
      upDrawRow(row);
    }
  } finally { UP.running = false; }
  const ready = UP.rows.filter(r => r.state === 'ready');
  if (ready.length && !UP.rows.some(r => r.open)) upOpen(ready[0].key);
}
function upAgain(key) { const r = upRow(key); if (!r) return; r.state = 'waiting'; r.message = ''; upDrawRow(r); upRun(); }

// What is waiting to be checked, and past applications, from the server.
async function upLoad() {
  let got;
  try { got = await apiFetch('/api/nonprofit/applications/uploads'); }
  catch (e) { UP.past = null; upDrawPast('Could not load your past applications: ' + e.message); return; }
  got.pending.forEach(p => { if (!UP.rows.some(r => r.id === p.id)) UP.rows.push({key: 'u' + (++UP.n), name: p.file_name, state: 'ready', id: p.id, brief: p}); });
  const here = new Set(got.pending.map(p => p.id));
  UP.rows = UP.rows.filter(r => !(r.state === 'ready' && r.id && !here.has(r.id) && !r.open));       // saved or discarded somewhere else
  UP.past = got.past; UP.left = got.reads_left;
  upDrawList(); upDrawPast();
}

// ── The list ───────────────────────────────────────────────────────────
function upDrawList() {
  const box = upEl('upList'); if (!box) return;
  const have = new Map([...box.children].map(c => [c.id, c]));
  UP.rows.forEach(r => {
    let c = have.get('upr-' + r.key);
    if (!c) { c = document.createElement('div'); c.id = 'upr-' + r.key; c.className = 'up-row'; box.appendChild(c); upDrawRow(r); }
    have.delete('upr-' + r.key);
  });
  have.forEach(c => c.remove());
  UP.rows.forEach(r => box.appendChild(upEl('upr-' + r.key)));                                // in order, without drawing any again
}
function upSays(r) {
  if (r.state === 'waiting') return 'Waiting its turn';
  if (r.state === 'reading') return 'Reading it. This takes up to a minute.';
  if (r.state === 'failed') return r.message;
  if (r.state === 'saved') return r.done;
  const q = r.data ? r.data.questions.length : (r.brief || {}).questions || 0, a = r.data ? r.data.questions.filter(x => x.answer).length : (r.brief || {}).answers || 0;
  return `Found ${upS(q, 'question')}` + (a ? ` and ${upS(a, 'answer')}. Check them, then save.` : '. Nothing is filled in yet.');
}
function upDrawRow(r) {
  const c = upEl('upr-' + r.key); if (!c) return;
  const k = r.key, b = (fn, t, cls) => `<button type="button" class="dr-btn small${cls || ''}" onclick="${fn}('${k}')">${t}</button>`;
  const acts = r.state === 'ready' ? (r.open ? b('upClose', 'Close', ' ghost') : b('upOpen', 'Check And Save')) + b('upDiscard', 'Discard', ' danger')
    : r.state === 'failed' ? (r.final ? '' : b('upAgain', 'Try Again')) + b('upForget', 'Remove', ' danger')
    : r.state === 'saved' ? (r.goto ? b('upGo', 'Open The Application') : '') + b('upForget', 'Done', ' ghost') : '';
  c.className = 'up-row' + (r.state === 'failed' ? ' bad' : '');
  c.innerHTML = `<div class="up-line"><div class="up-name"><b>${drEsc(r.name)}</b><span role="status">${drEsc(upSays(r))}</span></div><div class="up-acts">${acts}</div></div><div class="up-check" id="upc-${k}" hidden></div>`;
}
function upForget(key) { UP.rows = UP.rows.filter(r => r.key !== key); upDrawList(); }
function upGo(key) { const r = upRow(key); if (r && r.goto) openPrep(r.goto); }
async function upDiscard(key) {
  const r = upRow(key); if (!r) return;
  if (!(await fbConfirm('FundBug forgets what it read from this file. Nothing has been saved from it.', {title: 'Discard This Upload?', yes: 'Discard It', danger: true}))) return;
  try { await apiFetch('/api/nonprofit/applications/uploads/' + r.id, 'DELETE'); upForget(key); } catch (e) { fbProblem(e.message); }
}

// ── Checking one ───────────────────────────────────────────────────────
async function upOpen(key) {
  const r = upRow(key); if (!r || r.state !== 'ready') return;
  if (!r.data) { try { r.data = await apiFetch('/api/nonprofit/applications/uploads/' + r.id); } catch (e) { fbProblem(e.message); return; } }
  r.open = true; upDrawRow(r);
  const box = upEl('upc-' + key); box.hidden = false;
  box.innerHTML = upForm(r);
  box.addEventListener('input', () => { r.touched = true; });
  upMode(key, r.data.kind === 'finished' ? 'sent' : 'working');
  box.querySelectorAll('textarea').forEach(upFit);
  upEl('upr-' + key).scrollIntoView({block: 'start', behavior: 'smooth'});
}
async function upClose(key) {
  const r = upRow(key); if (!r) return;
  if (r.touched && !(await fbConfirm('Your corrections here are not saved. The file itself stays in this list.', {title: 'Close Without Saving?', yes: 'Close It', no: 'Keep Checking'}))) return;
  r.open = r.touched = false; upDrawRow(r);
}
function upFit(el) { el.style.height = 'auto'; el.style.height = (el.scrollHeight + 2) + 'px'; const w = el.parentElement.querySelector('.up-wc'); if (w) w.textContent = upS(upWords(el.value), 'word'); }
function upForm(r) {
  const d = r.data, k = r.key, blank = d.kind === 'blank', maybe = d.maybe || [], name = d.funder || d.program || '';
  const full = d.funder && d.program && !d.program.toLowerCase().includes(d.funder.toLowerCase()) ? `${d.funder}, ${d.program}` : d.program || d.funder || '';
  const kinds = {funder: 'Funder', opportunity: 'Opportunity', own: 'Added by you'};
  return `${d.notice ? `<p class="up-note">${drEsc(d.notice)}</p>` : ''}
    <fieldset class="up-where"${blank ? ' hidden' : ''}><legend>Where Does It Stand?</legend>
      <label><input type="radio" name="w-${k}" value="working" onchange="upMode('${k}','working')"><span><b>Still Working On It</b>It becomes an application in your Tracker, with these answers in place.</span></label>
      <label><input type="radio" name="w-${k}" value="sent" onchange="upMode('${k}','sent')"><span><b>Already Sent</b>Its answers are kept to use again. It does not go in your Tracker.</span></label></fieldset>
    <fieldset class="up-who" data-for="working"><legend>Who Is It For?</legend>
      ${d.maybe === null ? '<p class="up-note">FundBug could not look for a match just now. You can type the name.</p>' : ''}
      ${maybe.map((m, i) => `<label><input type="radio" name="f-${k}" value="${i}"><span><b>${drEsc(m.title)}</b>${drEsc((kinds[m.kind] || '') + (m.saved ? ', in your Tracker' : ', in your Library'))}</span></label>`).join('')}
      <label><input type="radio" name="f-${k}" value="other" ${maybe.length ? '' : 'checked'}><span><b>${maybe.length ? 'Another Funder Or Program' : 'Its Name'}</b></span></label>
      <input class="up-title" aria-label="The funder or program's name" value="${drEsc(full.slice(0, 150))}" maxlength="150" onfocus="upOther('${k}')" oninput="upLook('${k}')">
      <div class="up-hits" aria-live="polite"></div></fieldset>
    <div class="up-sent row" data-for="sent" hidden>
      <div><label for="us-t-${k}">Who Was It For?</label><input id="us-t-${k}" class="up-sent-title" value="${drEsc(name)}" maxlength="150"></div>
      <div><label for="us-d-${k}">Date Sent (If You Know It)</label><input id="us-d-${k}" class="up-sent-date" type="date" max="${new Date().toISOString().slice(0, 10)}">${d.sent_on ? `<span class="up-hint">The file says ${drEsc(d.sent_on)}</span>` : ''}</div>
      <div><label for="us-r-${k}">How Did It Turn Out?</label><select id="us-r-${k}" class="up-sent-result" onchange="upMode('${k}','sent')">${UP_RESULTS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>
      <div class="up-amt" hidden><label for="us-a-${k}">Amount Awarded (Optional)</label><input id="us-a-${k}" class="up-sent-amount" inputmode="numeric" placeholder="$"></div></div>
    <h3>${blank ? 'Questions To Answer' : 'Questions And Your Answers'}</h3>
    <p class="up-copy">${blank ? 'Untick anything you do not have to write.' : 'Your answers are copied word for word from the file. Fix anything that is cut short or in the wrong place, and untick what you do not want.'}</p>
    <div class="up-qs">${d.questions.map((q, i) => `<div class="up-q${q.answer ? '' : ' none'}" data-i="${i}"><label class="up-tick"><input type="checkbox" checked onchange="upCount('${k}')" aria-label="Keep ${drEsc(q.label || 'this question')}"><span><b>${drEsc(q.label || 'Question ' + (i + 1))}</b>${drEsc(q.question)}${q.word_limit ? ` (${q.word_limit} words)` : ''}</span></label>
      ${blank ? '' : `<textarea class="up-a" rows="2" aria-label="Your answer to ${drEsc(q.label || 'question ' + (i + 1))}" placeholder="No answer found in the file" oninput="upFit(this);upCount('${k}')">${drEsc(q.answer)}</textarea><span class="up-wc"></span>`}</div>`).join('')}</div>
    <p class="up-left" data-for="sent" hidden></p><div class="err" role="alert"></div>
    <div class="dr-foot"><button type="button" class="dr-btn up-save" onclick="upSave('${k}')">Save</button><button type="button" class="dr-btn ghost" onclick="upClose('${k}')">Not Now</button></div>`;
}
function upMode(key, mode) {
  const r = upRow(key), box = upEl('upc-' + key); if (!r || !box) return;
  r.mode = mode;
  box.querySelectorAll('[data-for]').forEach(x => { x.hidden = x.dataset.for !== mode; });
  const w = box.querySelector(`input[name="w-${key}"][value="${mode}"]`); if (w) w.checked = true;
  const amt = box.querySelector('.up-amt'); if (amt) amt.hidden = box.querySelector('.up-sent-result').value !== 'awarded';
  upCount(key);
}
function upOther(key) { const o = upEl('upc-' + key).querySelector(`input[name="f-${key}"][value="other"]`); if (o) o.checked = true; }
// A name typed for another funder: the Library's own, to pick instead of adding a second copy of it.
function upLook(key) {
  const r = upRow(key), box = upEl('upc-' + key), q = box.querySelector('.up-title').value.trim(), hits = box.querySelector('.up-hits');
  clearTimeout(r.look); r.pick = null;
  if (q.length < 3) { hits.innerHTML = ''; return; }
  r.look = setTimeout(async () => {
    let got; try { got = await apiFetch('/api/nonprofit/funders/find?q=' + encodeURIComponent(q)); } catch (_) { hits.innerHTML = ''; return; }
    if (box.querySelector('.up-title').value.trim() !== q) return;                          // an answer to what they typed before
    r.hits = (got.funders || []).filter(f => f.group_id).slice(0, 4);
    hits.innerHTML = r.hits.length ? '<span>In your Library:</span>' + r.hits.map((f, i) => `<button type="button" class="dr-chip" onclick="upTake('${key}',${i})">${drEsc(f.name)}</button>`).join('') : '';
  }, 350);
}
function upTake(key, i) {
  const r = upRow(key), box = upEl('upc-' + key), f = r.hits[i];
  upOther(key); r.pick = {group_id: f.group_id, title: f.name};
  box.querySelector('.up-title').value = f.name;
  box.querySelector('.up-hits').innerHTML = `<span>From your Library: <b>${drEsc(f.name)}</b></span>`;
}
// The questions ticked, as they read now. Already Sent keeps only those with an answer.
function upKept(r) {
  const box = upEl('upc-' + r.key);
  return [...box.querySelectorAll('.up-q')].filter(x => x.querySelector('.up-tick input').checked).map(x => {
    const q = r.data.questions[+x.dataset.i], a = x.querySelector('.up-a');
    return {label: q.label, question: q.question, word_limit: q.word_limit, answer: a ? a.value.trim() : ''};
  }).filter(q => r.mode !== 'sent' || q.answer);
}
function upCount(key) {
  const r = upRow(key), box = upEl('upc-' + key), kept = upKept(r), answers = kept.filter(q => q.answer).length;
  box.querySelector('.up-save').textContent = r.mode === 'sent' ? `Save ${upS(answers, 'Answer')}` : `Save ${upS(kept.length, 'Question')}${answers ? ` And ${upS(answers, 'Answer')}` : ''}`;
  const none = [...box.querySelectorAll('.up-q')].filter(x => x.querySelector('.up-tick input').checked && !((x.querySelector('.up-a') || {}).value || '').trim()).length;
  box.querySelector('.up-left').textContent = r.mode === 'sent' && none ? `${upS(none, 'question has', 'questions have')} no answer and will not be saved.` : '';
}
async function upSave(key) {
  const r = upRow(key), box = upEl('upc-' + key), err = box.querySelector('.err'), v = s => box.querySelector(s).value.trim();
  const bad = t => { err.textContent = t; err.scrollIntoView({block: 'nearest'}); };
  err.textContent = '';
  const body = {where: r.mode, questions: upKept(r)};
  if (!body.questions.length) return bad(r.mode === 'sent' ? 'There is no answer ticked to save.' : 'Tick at least one question.');
  if (r.mode === 'sent') {
    if (!v('.up-sent-title')) return bad('Say who it was for.');
    if (!v('.up-sent-result')) return bad('Say how it turned out. “Not Sure” is fine.');
    Object.assign(body, {title: v('.up-sent-title'), sent_on: v('.up-sent-date'), result: v('.up-sent-result'), amount: v('.up-sent-amount')});
  } else {
    const on = box.querySelector(`input[name="f-${key}"]:checked`);
    if (!on) return bad('Choose who it is for.');
    const m = on.value === 'other' ? r.pick : r.data.maybe[+on.value];
    if (m) Object.assign(body, m.program_id ? {program_id: m.program_id} : {group_id: m.group_id});
    else if (v('.up-title')) body.title = v('.up-title');
    else return bad('Type the name of the funder or program.');
  }
  const btns = [...box.querySelectorAll('button')], save = box.querySelector('.up-save'), was = save.textContent;
  btns.forEach(b => { b.disabled = true; }); save.textContent = 'Saving…';
  let out;
  try { out = await apiFetch('/api/nonprofit/applications/uploads/' + r.id + '/save', 'POST', body); }
  catch (e) { btns.forEach(b => { b.disabled = false; }); save.textContent = was; return bad(e.message); }
  Object.assign(r, {state: 'saved', open: false, touched: false, data: null});
  if (out.where === 'sent') r.done = `Saved ${upS(out.saved, 'answer')} from ${out.title}. FundBug offers them when a new application asks something similar.`;
  else {
    r.goto = out.program_id; if (typeof TRACKER !== 'undefined') TRACKER = null;
    const bits = [out.added && `${upS(out.added, 'question')} added`, out.filled && `${upS(out.filled, 'empty answer')} filled in`, out.kept && `${upS(out.kept, 'question was', 'questions were')} already there and left as they were`].filter(Boolean);
    r.done = `${out.title}: ${bits.join(', ')}.`;
  }
  upDrawRow(r);
  upLoad();
}

// ── Past Applications ──────────────────────────────────────────────────
function upDrawPast(problem) {
  const box = upEl('upPast'); if (!box) return;
  if (problem) { box.innerHTML = `<div class="card dr-empty"><p>${drEsc(problem)}</p></div>`; return; }
  if (!UP.past || !UP.past.length) { box.innerHTML = '<div class="card dr-empty"><h3>No Past Applications Yet</h3><p>Upload ones you have already sent. FundBug keeps your answers, word for word, and offers the closest one when a new application asks something similar.</p></div>'; return; }
  const open = new Set([...box.querySelectorAll('details[open]')].map(d => d.dataset.id));
  box.innerHTML = `<p class="summary">${upS(UP.past.length, 'application')}, ${upS(UP.past.reduce((n, p) => n + p.questions, 0), 'answer')} to draw on.</p>` + UP.past.map(p => `<details class="card up-past" data-id="${drEsc(p.id)}" ontoggle="upPastOpen(this)"><summary><span><b>${drEsc(p.title)}</b>${drEsc([upDay(p.sent_on), upS(p.questions, 'answer')].filter(Boolean).join(', '))}</span>
      ${p.result !== 'unknown' ? `<span class="dr-badge ${p.result === 'awarded' ? 'yours' : 'empty'}">${{awarded: 'Awarded' + (p.amount ? ' $' + Number(p.amount).toLocaleString('en-US') : ''), declined: 'Declined', waiting: 'Still Waiting'}[p.result]}</span>` : ''}</summary><div class="up-past-in">Loading…</div></details>`).join('');
  box.querySelectorAll('details').forEach(d => { if (open.has(d.dataset.id)) d.open = true; });
}
async function upPastOpen(d) {
  if (!d.open || d.dataset.got) return;
  const id = d.dataset.id, box = d.querySelector('.up-past-in');
  let p; try { p = await apiFetch('/api/nonprofit/applications/uploads/' + id); } catch (e) { box.textContent = e.message; return; }
  d.dataset.got = '1';
  box.innerHTML = `<div class="row"><div><label>Who It Was For</label><input class="p-t" value="${drEsc(p.title || '')}" maxlength="150"></div><div><label>Date Sent</label><input class="p-d" type="date" value="${drEsc(p.sent_on || '')}" max="${new Date().toISOString().slice(0, 10)}"></div>
      <div><label>How It Turned Out</label><select class="p-r" onchange="this.closest('.row').querySelector('.p-aw').hidden = this.value !== 'awarded'">${UP_RESULTS.slice(1).map(([v, t]) => `<option value="${v}" ${v === p.result ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="p-aw" ${p.result === 'awarded' ? '' : 'hidden'}><label>Amount Awarded</label><input class="p-a" inputmode="numeric" value="${p.amount || ''}"></div></div>
    <div class="dr-foot"><button type="button" class="dr-btn small" onclick="upPastSave('${drEsc(id)}', this)">Save These Details</button><button type="button" class="dr-btn danger small" onclick="upPastRemove('${drEsc(id)}')">Remove This Application</button></div>
    ${p.answers.map(a => `<div class="up-pa"><b>${drEsc(a.label)}</b><span class="up-pq">${drEsc(a.question_text)}</span><div class="up-pt">${drEsc(a.answer_text)}</div><button type="button" class="dr-btn ghost small">Copy</button></div>`).join('')}`;
  box.querySelectorAll('.up-pa').forEach((x, i) => { const b = x.querySelector('button'); b.onclick = () => drCopy(p.answers[i].answer_text, b, fbProblem); });
}
async function upPastSave(id, btn) {
  const box = btn.closest('.up-past-in'), v = s => box.querySelector(s).value.trim();
  btn.disabled = true;
  try { await apiFetch('/api/nonprofit/applications/uploads/' + id, 'PATCH', {title: v('.p-t'), sent_on: v('.p-d'), result: v('.p-r'), amount: v('.p-a')}); fbNote('Saved.'); await upLoad(); }
  catch (e) { btn.disabled = false; fbProblem(e.message); }
}
async function upPastRemove(id) {
  const p = (UP.past || []).find(x => x.id === id);
  if (!(await fbConfirm(`The ${upS(p ? p.questions : 0, 'answer')} saved from it will be deleted and cannot be brought back. Applications you already used them in are not changed.`, {title: 'Remove This Past Application?', yes: 'Remove It', danger: true}))) return;
  try { await apiFetch('/api/nonprofit/applications/uploads/' + id, 'DELETE'); await upLoad(); } catch (e) { fbProblem(e.message); }
}
// A file not read yet, or corrections not saved, would be lost: the browser asks first.
window.addEventListener('beforeunload', e => { if (UP.rows.some(r => r.touched || r.state === 'waiting' || r.state === 'reading')) { e.preventDefault(); e.returnValue = ''; } });
