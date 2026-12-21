// Backs Groups Like Yours on Fits You cards (Dec 21 2026, Will: "county plus neighbors, but it should be clear the org is
// in a different county somehow"; yes to a filter). The line is np_peers.line's, drawn by peersLine.
// Runs without a browser:  node nonprofit-peers.test.js
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync(__dirname + '/nonprofit-portal.html', 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const piece = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const src = [piece('function escHtml(s)', '\n'), piece('const KEEP_CAPS', 'const sentenceCase'),
             piece('function peerName(t) {', '// A Library card, short')].join('\n');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(src + '\n;globalThis.__t = {peersLine, peerName};', ctx);
const {peersLine, peerName} = ctx.__t;
const home = {name: 'MAHAIWE PERFORMING ARTS CENTER', dollars: 300000, county: null};
const away = {name: 'COMMUNITY MUSIC SCHOOL OF SPRINGFIELD INC', dollars: 196375, county: 'Hampden County'};
const line = peersLine({names: [home, away], more: 6, years: '2021 to 2024'});
ok(line.includes('<b>Backs Groups Like Yours:</b>'), 'the line has its label');
ok(line.includes('Mahaiwe Performing Arts Center ($300,000)'), 'a grantee in the organization\'s county: no county named');
ok(line.includes('Community Music School of Springfield (Hampden County, $196,375)'), 'a grantee in a neighboring county names that county');
ok(line.includes('and 6 more, 2021 to 2024'), 'the rest counted, the years said');
ok(peersLine({names: [home], more: 0, years: '2024'}).includes('Center ($300,000), 2024<'), 'one name, one year');
ok(peersLine({names: [home, away], more: 0, years: '2024'}).includes('($300,000) and Community'), 'two names joined by and');
const fy = peersLine({funded_you: true});
ok(fy.includes('may have funded you before') && !fy.includes('Like Yours'), 'a funder that may have funded the organization says so instead');
ok(peersLine(null) === '' && peersLine(undefined) === '', 'no line: nothing drawn');
ok(peerName("BERKSHIRE CHILDREN'S CHORUS") === "Berkshire Children's Chorus" && peerName('The Performance Project') === 'The Performance Project',
   'names in capitals made readable; names already cased left alone');
ok(peersLine({names: [{name: '<b>X</b>', dollars: 1, county: '<i>'}], more: 0, years: '2024'}).includes('&lt;b&gt;'), 'names escaped');
// The card and the filter.
ok(/\$\{peersLine\(m\.peers\)\}/.test(html), 'Library cards draw the line');
ok(html.includes('<option value="yes">Backs Groups Like Yours</option>') && /id="mPeers" class="acct-only" onchange="drawMatches\(\)"/.test(html),
   'the Library has a Backs Groups Like Yours filter (accounts only)');
ok(/\(!peersOnly \|\| m\.peers\)/.test(html), 'the filter keeps only cards with a line');
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
