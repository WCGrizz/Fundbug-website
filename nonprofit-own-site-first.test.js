// How To Apply and Contact put the funder's own website first and name its tax filing, with the filing's year (Dec 3
// 2026, Will: "yes"); the filing's way to apply and deadlines show only when its site says nothing of either ("4. yes"). Beacon Bank's December 1 digest and its portal page told a nonprofit to mail a written
// application to Lorelei Kiely at a Berkshire Bank address by December 15, from its 2024 filing; its site takes online
// applications all year and will not answer written requests.  Run: node nonprofit-own-site-first.test.js
const fs = require('fs');
const vm = require('vm');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const html = fs.readFileSync(__dirname + '/nonprofit-portal.html', 'utf8');
const grab = n => { const m = html.match(new RegExp('\\nfunction ' + n + '\\([\\s\\S]*?\\n\\}')); if (!m) throw new Error('missing ' + n); return m[0]; };
const consts = ['STATE_CODES', 'STATE_NAMES', 'FILING_EMPTY_RE', 'A_DATE_RE', 'FILING_NONE_RE', 'FILING_SILENT_RE', 'NAME_WORDS', 'NOT_PLACES', 'REGIONS', 'SMALL_WORDS']
  .map(n => (html.match(new RegExp('\\nconst ' + n + ' = [\\s\\S]*?;\\n')) || [''])[0]).join('');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(consts + ['filingSaid', 'deadlineSaid', 'mostlyCaps', 'titleCase', 'filingCase', 'addressCase', 'applySaid', 'funderContacts']
  .map(n => { try { return grab(n); } catch (e) { return ''; } }).join('\n') + ';globalThis.T = {applySaid, funderContacts};', ctx);
const filing = {applications_year: '2024',
  applications: [{form_and_materials: 'WRITTEN APPLICATION INCLUDING IRS DETERMINATION LETTER', deadlines: '15TH OF DECEMBER, MARCH, JUNE AND SEPTEMBER.',
                  send_to: 'LORELEI KIELY EXECUTIVE DIRECTOR', restrictions: 'ONLY TAX EXEMPT ORGANIZATIONS'}],
  contact: {year: '2024', contacts: [{source: 'application', label: 'Send applications to', name: 'Lorelei Kiely Executive Director',
            address: '24 North Street PO Box 1308 Pittsfield, MA 01202', phone: '(413) 447-1722', email: 'lkiely@berkshirebank.com'}]}};
const site = {...filing, how_to_apply: 'Apply online through our YourCause portal. Questions: Foundation@beaconbank.com.',
  website_contacts: [{text: 'Questions about the application process can be sent Foundation@beaconbank.com.', source_url: 'https://www.beaconbank.com/grants'}]};

const s = ctx.T.applySaid(site).said;
ok(s[0][0] === 'Its website says' && /YourCause/.test(s[0][1]), 'its own website comes first');
ok(!s.some(([l]) => /tax filing|^Its filing says/.test(l)) && !s.some(([, t]) => /IRS DETERMINATION|15TH OF DECEMBER/i.test(t)),
   'with its own site\'s way to apply, the filing\'s instructions and deadlines are not shown (Dec 3 2026, Will: "4. yes")');
ok(s.some(([l]) => /^Restrictions/.test(l)), 'the filing\'s restrictions still show');
const datesOnly = ctx.T.applySaid({...filing, key_dates: 'Applications are reviewed on a rolling basis.'}).said;
ok(datesOnly[0][0] === 'Dates on its website' && !datesOnly.some(([l]) => /tax filing|^Its filing says/.test(l)),
   'its own site\'s dates alone also leave the filing\'s out');
const f = ctx.T.applySaid(filing).said;
ok(f[0][0] === 'Its filing says' && /IRS DETERMINATION/.test(f[0][1]), 'with nothing from its site, the filing\'s instructions show, as its filing\'s');

const c = ctx.T.funderContacts(site);
ok(c[0] === 'foundation@beaconbank.com', 'its website\'s contact comes first');
const filed = c.find(x => /lkiely@berkshirebank\.com/.test(x));
ok(filed && filed.startsWith('From its 2024 tax filing: '), 'the filing\'s contact says it is from the 2024 tax filing');
ok(c.indexOf(filed) > c.indexOf('foundation@beaconbank.com'), 'and comes after its website\'s');
ok(ctx.T.funderContacts(filing)[0].startsWith('From its 2024 tax filing: '), 'a filing contact alone is still labelled');
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('all passed');
