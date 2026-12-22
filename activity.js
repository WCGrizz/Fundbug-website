// activity.js: how FundBug's website and portals are used (Will, Dec 15 2026: "track every single click ... by user").
// Recorded by FundBug itself (POST /api/activity, fundbug_activity.py), as the privacy policy of December 15 2026 says.
//
// Records: pages and tabs opened, buttons and links clicked, listings opened, toolbar filters chosen, the words typed in
// FundBug's search boxes, and seconds on a page.
// Never records: what is typed anywhere else, a page's query string (it can hold a private link), or words a member or a
// teammate wrote. In the portals a button's own words are kept only where FundBug wrote them; every other click is kept
// as the name of the action (openListing, addSeen). A part of a page marked data-private is never read.
// Clicks wait in the browser and go as one batch, so a click is never a database write of its own. If anything here
// fails, the page carries on as if this file were not there.
(function () {
  'use strict';
  const API = 'https://fundbug-production.up.railway.app/api/activity';
  const EVERY = 10000, MOST = 100;
  const PRIVATE = '[data-private],[class*="bell"],.bd-dot,[contenteditable]';      // may show what someone wrote
  const SEARCH = '[data-activity="search"]';
  const path = () => location.pathname;
  const site = () => /^\/nonprofit(-portal|\/)/.test(path()) ? 'nonprofit_portal' : /^\/portal(\.html|\/|$)/.test(path()) ? 'portal' : 'website';
  const store = (s, k) => { try { return s.getItem(k); } catch (e) { return null; } };

  // Emails, long numbers and anything in quotation marks (a question's name on "Update ...") are taken out.
  function words(t) {
    return String(t || '').replace(/[“"][^”"]*[”"]/g, '').replace(/\S+@\S+/g, '').replace(/\d{5,}/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
  }
  function pageName() {
    // A program page's address ends in part of its number and is public, so it is kept whole (Dec 22 2026).
    const p = /^\/programs\/[\w-]+$/.test(path()) ? path().slice(0, 120)
      : path().replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ':id').replace(/\/[^/]*\d{4,}[^/]*/g, '/:id').slice(0, 120);
    const tab = site() === 'portal' && document.querySelector('.page.active');
    return tab && tab.id ? p + '#' + tab.id.replace(/^page-/, '') : p;
  }
  // One click as an event, or null when there is nothing to say about it.
  function describe(target, where) {
    const el = target && target.closest && target.closest('button,a,summary,[role="tab"],[onclick]');
    if (!el || el.matches('input,textarea,select,label')) return null;
    const act = el.getAttribute('onclick') || '', fn = (/([A-Za-z_$][\w$]*)\s*\(/.exec(act.replace(/event\.\w+\(\);?/g, '')) || [])[1];
    const id = (/openListing\(\s*'([0-9a-f-]{36})'/.exec(act) || [])[1];
    if (id) return {kind: 'listing', label: 'openListing', group_id: id};
    const href = el.tagName === 'A' ? (el.getAttribute('href') || '') : '';
    const to = /^mailto:/i.test(href) ? 'email link' : /^tel:/i.test(href) ? 'phone link' : href.split(/[?#]/)[0].slice(0, 120);
    const ours = where === 'website' || ((el.tagName === 'BUTTON' || el.matches('[role="tab"]') || el.closest('nav')) );
    const said = ours && !el.closest(PRIVATE) && !el.querySelector(PRIVATE) ? words(el.innerText || el.textContent) : '';
    const label = said || fn || to;
    return label ? {kind: 'click', label: label} : null;
  }
  if (typeof module !== 'undefined') { module.exports = {words, describe, pageName}; return; }           // for the page test

  // A browser that asks not to be tracked is left alone on the website (the policy's promise).
  if (navigator.globalPrivacyControl && site() === 'website') return;
  let visitor = store(localStorage, 'fb_vid'), session = store(sessionStorage, 'fb_sid');
  const fresh = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
  try {
    if (!visitor) localStorage.setItem('fb_vid', visitor = fresh());
    if (!session) sessionStorage.setItem('fb_sid', session = fresh());
  } catch (e) { visitor = visitor || fresh(); }

  let queue = [], page = '', since = Date.now();
  function add(e) { if (queue.length < MOST) queue.push(Object.assign({page: page, t: Date.now()}, e)); }
  function send() {
    if (!queue.length) return;
    const now = Date.now(), batch = queue.splice(0, MOST), head = {'Content-Type': 'application/json'};
    const token = store(localStorage, 'fb_token');
    if (token) head.Authorization = 'Bearer ' + token;
    const body = JSON.stringify({site: site(), visitor_id: visitor, session_id: session, internal: !!store(localStorage, 'fb_np_review_secret'),
      events: batch.map(e => ({kind: e.kind, page: e.page, label: e.label, group_id: e.group_id, seconds: e.seconds, ago: Math.round((now - e.t) / 1000)}))});
    try { fetch(API, {method: 'POST', headers: head, body: body, keepalive: true}).catch(() => {}); } catch (e) { /* the page matters more */ }
  }
  function look() {
    const p = pageName();
    if (p === page) return;
    if (page) add({kind: 'leave', seconds: Math.min(7200, Math.round((Date.now() - since) / 1000))});
    page = p; since = Date.now(); add({kind: 'page'});
  }
  const safely = fn => e => { try { fn(e); } catch (x) { /* never in the way */ } };
  look();
  document.addEventListener('click', safely(e => { const d = describe(e.target, site()); if (d) add(d); setTimeout(safely(look), 400); }), true);
  document.addEventListener('change', safely(e => {
    const s = e.target;
    if (s.matches('.toolbar select') && s.selectedOptions[0]) add({kind: 'click', label: 'Filter: ' + words(s.selectedOptions[0].textContent)});
  }), true);
  let typing = null, last = '';
  document.addEventListener('input', safely(e => {
    if (!e.target.matches(SEARCH)) return;
    const v = e.target.value;
    clearTimeout(typing);
    typing = setTimeout(safely(() => { const q = words(v); if (q.length >= 3 && q !== last) { last = q; add({kind: 'search', label: q}); } }), 1500);
  }), true);
  window.addEventListener('popstate', safely(look));
  setInterval(safely(send), EVERY);
  document.addEventListener('visibilitychange', safely(() => {
    if (document.visibilityState === 'hidden') { add({kind: 'leave', seconds: Math.min(7200, Math.round((Date.now() - since) / 1000))}); send(); }
    else since = Date.now();
  }));
})();
