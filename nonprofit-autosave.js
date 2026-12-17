// Answers save as they are typed (Dec 17 2026, Will: "Build the three quick fixes, no mistakes"), in Saved Answers and on an
// application. Loaded before nonprofit-drafting.js, which marks an answer changed (drMarkDirty, prMarkDirty) and calls here.
//
// Rules:
//   - A pause of AUTO_WAIT, leaving the tab or the page, or any button that reloads the answers sends what changed.
//   - Only the server's yes counts as saved. Until then the answer stays marked changed, its words stay in the box, and the
//     line under it says what happened. Offline or a server fault: tried again until it works. Refused (too long, changed by
//     someone else): said once, and not sent again until the person types or presses Save.
//   - One send at a time for an answer, so an older one never lands after a newer one.
//   - No send while the answers are being reloaded (drAutoHold): a redraw puts back only what is still unsaved.
//   - FundBug's draft stays a draft until the person presses Save (fundbug_answer_saves.py, where the rest of the rules live).
const AUTO_WAIT = 1500, AUTO_RETRY = 10000;
const AUTO_KINDS = {
  slots: {card: 'prc-', dirty: () => prDirty, rows: () => (prData && prData.slots) || [], id: r => r.id, path: id => prBase() + '/slots/' + encodeURIComponent(id)},
  answers: {card: 'drc-', dirty: () => drDirty, rows: () => (drData && drData.answers) || [], id: r => r.question_type, path: id => '/api/portal/drafts/library/' + encodeURIComponent(id)},
};
const AUTO = {slots: new Map(), answers: new Map()};                 // id: {timer, sending, saved, refused, why}
let AUTO_HELD = 0;

function autoRec(kind, id) { const m = AUTO[kind]; id = String(id); if (!m.has(id)) m.set(id, {}); return m.get(id); }
function autoRow(kind, id) { const k = AUTO_KINDS[kind]; return k.rows().find(r => String(k.id(r)) === String(id)); }
function autoFields(kind, id) {
  const c = document.getElementById(AUTO_KINDS[kind].card + id); if (!c) return null;
  const v = s => c.querySelector(s).value.trim();
  return {label: v('.dr-label'), question_text: v('.dr-q'), answer_text: v('.dr-a')};
}
function autoSay(kind, id, text, bad) {
  const c = document.getElementById(AUTO_KINDS[kind].card + id), m = c && c.querySelector('.dr-foot .dr-meta'); if (!m) return;
  m.textContent = text; m.classList.toggle('bad', !!bad);
}
const autoLater = (a, b) => (!a ? b : !b ? a : new Date(a) > new Date(b) ? a : b) || null;

// The person typed: send after a pause.
function drAutoTyped(kind, id) {
  const rec = autoRec(kind, id);
  // A redraw puts unsaved words back in their box and marks them changed too (drPutEdits). That is not the person typing: an
  // answer someone else changed stays refused, or the redraw's newer time would let it write over theirs.
  if (!AUTO_HELD) rec.refused = false;
  if (!rec.refused) autoIn(kind, id, AUTO_WAIT);
  else autoSay(kind, id, 'Not saved. ' + rec.why, true);
}
function autoIn(kind, id, ms) {
  const rec = autoRec(kind, id);
  clearTimeout(rec.timer);
  rec.timer = setTimeout(() => { rec.timer = null; drAutoSend(kind, id); }, ms);
}
// Sends what changed in one answer. Resolves when nothing is on its way; it never throws.
async function drAutoSend(kind, id, leaving) {
  id = String(id);
  const k = AUTO_KINDS[kind], rec = autoRec(kind, id);
  clearTimeout(rec.timer); rec.timer = null;
  while (rec.sending) await rec.sending;
  if (!k.dirty().has(id) || rec.refused) return;
  if (AUTO_HELD && !leaving) { autoIn(kind, id, 400); return; }
  const now = autoFields(kind, id), row = autoRow(kind, id);
  if (!now || !row) return;
  const body = {auto: true};
  ['label', 'question_text', 'answer_text'].forEach(f => {
    if (now[f] !== String(row[f] || '').trim() && (now[f] || f === 'answer_text')) body[f] = now[f];      // an emptied name or question is never sent
  });
  if (Object.keys(body).length === 1) {
    if (now.label && now.question_text) autoDone(kind, id);
    else autoSay(kind, id, now.label ? 'The question cannot be empty.' : 'Give the question a name.', true);
    return;
  }
  const base = autoLater(row.updated_at, rec.saved);
  if (base) body.base = base;
  autoSay(kind, id, 'Saving…');
  rec.sending = apiFetch(k.path(id), 'PATCH', body, leaving ? {keepalive: true} : undefined).then(r => {
    rec.saved = autoLater(r && r.updated_at, rec.saved);
    const at = autoRow(kind, id);
    if (at) { ['label', 'question_text', 'answer_text'].forEach(f => { if (f in body) at[f] = body[f]; }); at.updated_at = rec.saved || at.updated_at; }
    const still = autoFields(kind, id);
    if (still && JSON.stringify(still) !== JSON.stringify(now)) autoIn(kind, id, AUTO_WAIT);          // typed on while it was sent
    else if (now.label && now.question_text) autoDone(kind, id);
    else autoSay(kind, id, now.label ? 'The question cannot be empty.' : 'Give the question a name.', true);
  }).catch(e => {
    const refused = [400, 401, 403, 404, 409, 422].includes(e.status);
    rec.refused = refused; rec.why = e.message;
    autoSay(kind, id, 'Not saved. ' + (refused ? e.message : e.status === 0 ? 'You are offline. FundBug will keep trying.' : 'FundBug will try again in a moment.'), true);
    if (!refused) autoIn(kind, id, AUTO_RETRY);
  }).finally(() => { rec.sending = null; });
  await rec.sending;
}
function autoDone(kind, id) {
  AUTO_KINDS[kind].dirty().delete(id);
  const c = document.getElementById(AUTO_KINDS[kind].card + id); if (c) c.classList.remove('dirty');
  autoSay(kind, id, 'Saved ' + new Date().toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'}));
  if (kind === 'slots' && typeof prShowProgress === 'function') prShowProgress();
}
// Everything typed so far, sent now. False when something could not be saved (it stays in its box, marked changed).
async function drAutoFlush(kind) {
  await Promise.all([...AUTO_KINDS[kind].dirty()].map(id => drAutoSend(kind, id)));
  return !AUTO_KINDS[kind].dirty().size;
}
// A save the person asked for: nothing is on its way while it is sent. Its answer's time is kept for the next automatic one.
async function drAutoSettle(kind, id) {
  const rec = autoRec(kind, id);
  clearTimeout(rec.timer); rec.timer = null; rec.refused = false;
  while (rec.sending) await rec.sending;
}
function drAutoSaved(kind, id, reply) { const rec = autoRec(kind, id); rec.saved = autoLater(reply && reply.updated_at, rec.saved); }
// Runs a reload of the answers with automatic saving held, so a save cannot land between what is read and what is drawn.
async function drAutoHold(work) { AUTO_HELD++; try { return await work(); } finally { AUTO_HELD--; } }
function drAutoRedraw(draw) { AUTO_HELD++; try { draw(); } finally { AUTO_HELD--; } }

function autoLeaving() { ['slots', 'answers'].forEach(kind => AUTO_KINDS[kind].dirty().forEach(id => drAutoSend(kind, id, true))); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') autoLeaving(); });
window.addEventListener('pagehide', autoLeaving);
