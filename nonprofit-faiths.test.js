// Faith Communities (Nov 30 2026, Will: the top US religions and an Other choice, in place of the taxonomy's religion
// terms scattered through More Choices). Runs without a browser:  node nonprofit-faiths.test.js
const fs = require('fs');
const vm = require('vm');
const js = fs.readFileSync(__dirname + '/nonprofit-choices.js', 'utf8');
const helpers = js.slice(js.indexOf('// ── CHOICE HELPERS START'), js.indexOf('// ── CHOICE HELPERS END'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ctx = {}; vm.createContext(ctx);
vm.runInContext(helpers + '\n;globalThis.__t = {FAITHS, withFaiths, narrowGroups};', ctx);
const {FAITHS, withFaiths, narrowGroups} = ctx.__t;
// What /api/nonprofit/terms offers: tiers 1 and 2 only (no Baptists), with the taxonomy's labels.
const terms = [
  {code: 'PA010000', label: 'Children and youth', tier: 1, parent: 'PA000000'},
  {code: 'PF010000', label: 'Christians', tier: 1, parent: 'PF000000'}, {code: 'PF010200', label: 'Catholics', tier: 2, parent: 'PF010000'},
  {code: 'PF010600', label: 'Christian Scientists', tier: 2, parent: 'PF010000'}, {code: 'PF070000', label: 'Confucists', tier: 1, parent: 'PF000000'},
  {code: 'PF080000', label: 'Shintos', tier: 1, parent: 'PF000000'}, {code: 'PF020000', label: 'Jewish people', tier: 1, parent: 'PF000000'},
  {code: 'PG010000', label: 'Veterans', tier: 1, parent: 'PG000000'}];
const all = withFaiths(terms);
ok(FAITHS.length === 21 && FAITHS[FAITHS.length - 1].label === 'Another Faith', 'twenty traditions and Another Faith');
ok(new Set(FAITHS.map(f => f.code)).size === FAITHS.length, 'each on its own code');
ok(all.find(t => t.code === 'PF010101').label === 'Baptist' && all.find(t => t.code === 'PF020000').label === 'Jewish', 'a denomination the terms list lacks is added, labels in plain words');
ok(all.find(t => t.code === 'PF070000') !== undefined, 'Confucists stay findable by search');
const groups = narrowGroups('populations', all);
const faith = groups.find(g => g.label === 'Faith Communities');
ok(faith && faith.kids.map(k => k.label).join('|') === FAITHS.map(f => f.label).join('|'), 'one Faith Communities group, in the list order');
ok(!groups.filter(g => g !== faith).some(g => g.kids.some(k => /^PF/.test(k.code)) || /^PF/.test(g.code || '')), 'no religion term in any other group');
ok(!faith.kids.some(k => /Confuc|Shinto|Scientist/.test(k.label)), 'Confucists, Shintos and Christian Scientists are not listed');
ok(narrowGroups('funding_purposes', [{code: 'UA000000', label: 'General support', tier: 1}]).every(g => g.label !== 'Faith Communities'), 'only Who You Serve has it');
process.exit(fails ? 1 : 0);
