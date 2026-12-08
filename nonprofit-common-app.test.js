// A funder that takes the Philanthropy MA Common Grant Application says so on its listing (Dec 8 2026, Will: "Should add
// the carries common application tag"). Run: node nonprofit-common-app.test.js
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/nonprofit-portal.html', 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const grab = name => { const i = html.indexOf(`function ${name}(`); let d = 0, j = html.indexOf('{', i);
  for (; j < html.length; j++) { if (html[j] === '{') d++; else if (html[j] === '}' && !--d) break; } return html.slice(i, j + 1); };
const escHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
eval(grab('line') + grab('commonAppLine'));
const req = commonAppLine({ label: 'Requires The Common Application', required: true, quote: 'All proposals must be submitted using the July, 2023 revised Common Grant Application Form', url: 'https://example.org/grant-process', form_url: 'https://philanthropyma.org/applications' });
ok(req.includes('<h4>Requires The Common Application</h4>'), 'the label is the line\'s title');
ok(req.includes('All proposals must be submitted') && req.includes('https://example.org/grant-process'), 'its own words and its page');
ok(req.includes('Use the Common Grant Application for this funder') && req.includes('philanthropyma.org/applications'), 'where the form is');
const acc = commonAppLine({ label: 'Takes The Common Application', required: false, quote: '', url: '' });
ok(acc.includes('You can apply with the Common Grant Application') && !acc.includes('In its own words'), 'accepted, with no quote shown when none');
ok(commonAppLine(null) === '' && commonAppLine({}) === '', 'nothing when untagged');
ok(/if \(L\.common_app\) put\('overview', commonAppLine\(L\.common_app\)\);/.test(html), 'the listing view shows it');
process.exit(fails ? 1 : 0);
