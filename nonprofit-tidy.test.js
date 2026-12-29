// Broken links and a site's own furniture, out of what a member reads (Dec 28 2026; nonprofit-tidy.js). Every case is a
// real one from a live listing. Runs without a browser:  node nonprofit-tidy.test.js [portal file]
const fs = require('fs'), vm = require('vm');
const {tidyLinks, siteLeftover, dropRepeats} = require('./nonprofit-tidy.js');
const html = fs.readFileSync(process.argv[2] || __dirname + '/nonprofit-portal.html', 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const is = (got, want, m) => { ok(got === want, m); if (got !== want) console.log('   got  ' + JSON.stringify(got) + '\n   want ' + JSON.stringify(want)); };

// Links.
is(tidyLinks('How do I submit my application? Click to open Click to close](https://www.rocklandtrust.com/giving#section6acc5)').trim(),
   'How do I submit my application?', 'the end of a link that began above goes, its words stay');
is(tidyLinks('Do you support archery teams? more ](https://www.midwayusafoundation.org/faqs/#collapse33)').trim(), 'Do you support archery teams?', '"more" goes with it');
is(tidyLinks('[Cohort 6  \n](https://hfwcny.org/6.pdf)[Cohort 7](https://hfwcny.org/7.pdf)'), 'Cohort 6  \n[Cohort 7](https://hfwcny.org/7.pdf)', 'a link over two lines, beside a whole one');
is(tidyLinks('job training and more. Apply Now [\n![Arrow](https://b.com/a.png)](https://b.com/apply)').trim(), 'job training and more. Apply Now', 'a "[" left at the end of a line goes');
is(tidyLinks('Grants [Section 2] are open.'), 'Grants [Section 2] are open.', 'brackets that are not a link stay');
is(tidyLinks('happy to help at [woodruffbob@comcast.net](javascript:;).'), 'happy to help at woodruffbob@comcast.net.', 'a dead link leaves its words');
is(tidyLinks('Next [ Save & Continue Later](javascript:void\\(0\\);)'), 'Next  Save & Continue Later', 'an address with brackets of its own');
is(tidyLinks('call [508-338-4665](tel:5083384665)'), 'call 508-338-4665', 'a phone link leaves the number');
is(tidyLinks('* [](https://floridarisingtogether.org/)\n* [](https://www.empoweraz.org/ "English")').replace(/[\s*]/g, ''), '', 'a link with no words goes');
is(tidyLinks('leaders\n* ![A vibrant mural depicts two people.](https://www.barrfoundation.org/a.jpg) Dance'), 'leaders\n*  Dance', 'a picture goes');
is(tidyLinks('grants\n* ![A mural on a brick building](https://www.barrfoundation.org/wp-content/uploa'), 'grants\n* ', 'a picture the text ended inside goes');
is(tidyLinks('See our[ FAQ ](https://x.org/faq)or call, or click here[ ](https://x.org/s)to sign up'),
   'See our [FAQ](https://x.org/faq) or call, or click here to sign up', 'the space beside a link stays');
is(tidyLinks('the evaluation [here](https://b.org/Evaluation%20\\(3\\).pdf).'), 'the evaluation [here](https://b.org/Evaluation%20%283%29.pdf).', 'an address with brackets still opens');
is(tidyLinks('please email[[email protected]](https://www.nefa.org/cdn-cgi/l/email-protection#4c3c).'), 'please email (the address is on its page).', 'a hidden email address says where it is');
is(tidyLinks('team at [[email protected]](https://c.org/cdn-cgi/l/email-protection).'), 'team at (the address is on its page).', 'with one space before it');
is(tidyLinks('review the [Guidelines(opens in a new tab)](https://x.org/g) first'), 'review the [Guidelines](https://x.org/g) first', '"opens in a new tab" goes');
is(tidyLinks('[\n](https://a.org/)\n[B](https://b.org/)').split('\n').length, 3, 'no line is joined to the next');
is(tidyLinks('We open in new windows of time.'), 'We open in new windows of time.', 'an ordinary sentence is left alone');

// A site's furniture, and what only looks like it.
for (const l of ['© 2026 Winning Home, Inc.', 'Copyright © 2011 - 2023 Names Family Foundation All Rights Reserved', '* Facebook', 'Facebook-f   Twitter   Instagram   Linkedin',
  '*  Share this page on LinkedIn LinkedIn', 'Share this article', '* Share:', 'Accept Reject Non-Essential Cookies', '* 3rd Party Cookies', 'Cookie settingsACCEPT',
  'You can accept or decline the use of your cookies.', 'By continuing to browse our site, you agree to our use of Cookies, Privacy Policy and Terms of Service. I Agree',
  'Skip to main content Skip to footer', 'Back to Top Back to Top', 'Visitors count = 297993', 'Scroll to top Scroll to top', '* CAPTCHA', '0 of 110 max characters',
  'This site is protected by reCAPTCHA and the Google Privacy Policy and Terms of Service apply.', 'Map DataMap data ©2026 Google, INEGI', '* [Print](javascript:void\\(0\\))'])
  ok(siteLeftover(l), 'out: ' + l.slice(0, 60));
for (const l of ['617-557-9777 · gperugini@hembar.com · © 2026', 'We welcome you to share one or two additional documents in support of your application.',
  'The Chrystine M. Sullivan Memorial Foundation was created in 1999 as a 501 ©(3) public charity by her family and friends.', 'Cookies and refreshments are served at the info session.',
  'Girl Scouts of Central and Western Massachusetts: $5,000 for the cookie program', 'Facebook grants for community groups', 'Print two copies of the form', 'Privacy policy grants for libraries',
  'VisionSpring   Fistula Foundation', 'Map data on food access is required with the application.', 'Do not include voluntary cost share on the budget form.'])
  ok(!siteLeftover(l), 'stays: ' + l.slice(0, 60));

// Through the portal's own section cleaner.
const grab = re => { const m = html.match(re); return m ? m[0] : ''; };
const fn = n => grab(new RegExp('function ' + n + '\\([\\s\\S]*?\\n\\}'));
const src = [fn('escHtml').split('\n')[0], grab(/const STATE_CODES = .*/), grab(/const STATE_NAMES = \[[\s\S]*?\];/), grab(/function mostlyCaps.*/),
  fn('filingCase'), grab(/const NOT_PLACES = [\s\S]*?\]\);/), grab(/const REGIONS = .*/), 'let NAME_WORDS = [];',
  grab(/const SITE_JUNK_RE = .*/), fn('plainMarks'), grab(/const H = .*/), grab(/const ONLY_LINK = .*/), fn('cleanSectionHtml')].join('\n');
const ctx = {tidyLinks, siteLeftover}; vm.createContext(ctx); vm.runInContext(src + '\n;globalThis.f = cleanSectionHtml;', ctx);
const plain = t => ctx.f(t).replace(/<[^>]+>/g, '');
const long = 'The foundation makes grants to organizations working in education and the arts across the region.';
is(plain(long + '\n© 2026 Isabel Foundation.\n* Facebook\n' + long), long + '\n' + long, 'the furniture is out of a section');
is(plain(long + '\nVisionSpring [](https://v.org) [](https://w.org) Fistula Foundation'), long + '\nVisionSpring   Fistula Foundation', 'a line mended down to two names stays');
ok(plain(long + '\n[ Grants.gov application package ](https://www.grants.gov/x)[](https://y.gov)').includes('Grants.gov application package'), 'a line mended down to one link stays');
ok(!plain(long + '\n[Grants](https://x.org/grants)').includes('\nGrants'), 'a line that was only a menu link is still out');
ok(!plain(long + '\n[Our grants to date (opens in a new tab)](https://x.org/grants)').includes('to date'), 'and so is one that opened in a new tab');
is(plain(long + '\n*\n•\n##\n* <\n* [\n2)'), long, 'bullets, a heading mark and a last number with nothing after them are out');
is(plain('1. Write to us first.\n2. Send the form.'), '1. Write to us first.\n2. Send the form.', 'numbers with words stay');
ok(html.indexOf('/nonprofit-tidy.js?v=') > 0 && html.indexOf('/nonprofit-tidy.js?v=') < html.indexOf('function cleanSectionHtml'), 'the page loads it before it is needed');

// A short passage inside a longer one (Dec 29 2026).
const say = t => t.toLowerCase().replace(/\W+/g, ' ').trim();
const shortT = 'Grant requests must be submitted on our current online application form, with your budget and your last two audits, before the first of December each year.';
const longT = 'About applying. ' + shortT + ' Questions go to our office by phone.';
const sec = (label, text, group = 'Application Guidelines') => ({label, text, group}), FOLD = 'More From Its Pages';
const left = (...secs) => dropRepeats(secs, say).map(x => x.label + ':' + (x.text === longT ? 'long' : x.text === shortT ? 'short' : 'other')).join(' ');
is(left(sec('How To Apply', longT), sec('How To Apply', shortT)), 'How To Apply:long', 'a passage inside a longer one with its label is out');
is(left(sec('How To Apply', shortT), sec('How To Apply', 'Call us first.'), sec('How To Apply', longT)), 'How To Apply:long How To Apply:other', 'the longer one takes its place');
is(left(sec('How To Apply', shortT), sec('Eligibility', longT)), 'How To Apply:short Eligibility:long', 'under another label both stay');
is(left(sec('How To Apply', shortT), sec('Other', longT, FOLD)), 'How To Apply:short Other:long', 'an open passage is never hidden for a folded one');
is(left(sec('How To Apply', longT), sec('Other', shortT, FOLD)), 'How To Apply:long', 'a folded one inside an open one is out');
is(left(sec('Other', shortT, FOLD), sec('Past Awards', longT, FOLD)), 'Past Awards:long', 'and inside another folded one');
is(dropRepeats([sec('How To Apply', 'Call us first.'), sec('How To Apply', 'Please write. Call us first.')], say).length, 2, 'a line or two is left alone');
is(dropRepeats([sec('How To Apply', shortT + ' '), sec('How To Apply', shortT)], say).length, 2, 'the same length is not inside (the page drops an exact repeat itself)');
is(dropRepeats([sec('How To Apply', longT), sec('How To Apply', shortT.replace('form', '[form](https://x.org/form)'))], t => say(t.replace(/\]\([^)]*\)/g, ''))).length, 2, 'one with a link the longer text lacks stays');
ok(/of dropRepeats\(\(L\.sections[^\n]*!again\(x\)\), norm\)\)/.test(html), 'the listing page uses it');
process.exit(fails ? 1 : 0);
