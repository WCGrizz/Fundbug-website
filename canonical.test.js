// Canonical tags (Dec 14 2026, Will: "yes" to fixing the Search Console duplicate warning): every page listed in
// sitemap.xml carries exactly one <link rel="canonical"> naming its own clean address (no .html, which Cloudflare
// redirects). Search Console flagged /about as "Duplicate without user-selected canonical" because about.html had
// none; contact, privacy, terms and giveaway had none either, and certifications-guide named its .html address.
// Run: node canonical.test.js
const fs = require('fs');
const path = require('path');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const sitemap = fs.readFileSync(path.join(__dirname, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());
ok(locs.length > 0, `sitemap lists pages (${locs.length})`);

for (const loc of locs) {
  const p = loc.replace(/^https:\/\/fundbug\.net\/?/, '');
  const candidates = [p ? `${p}.html` : 'index.html', `${p}/index.html`].map(f => path.join(__dirname, f));
  const file = candidates.find(f => fs.existsSync(f));
  if (!file) { ok(false, `${loc}: no page file found`); continue; }
  const html = fs.readFileSync(file, 'utf8');
  const tags = [...html.matchAll(/<link[^>]*rel="canonical"[^>]*>/g)].map(m => m[0]);
  const href = tags.length === 1 ? (tags[0].match(/href="([^"]*)"/) || [])[1] : null;
  ok(tags.length === 1 && href === loc, `${loc}: one canonical naming itself (found ${tags.length}${href ? ', ' + href : ''})`);
}

if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
console.log('\nall passed');
