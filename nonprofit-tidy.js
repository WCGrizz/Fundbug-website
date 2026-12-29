// What a funder's web page leaves in its text that a member should never see (Dec 28 2026, Will: "yes to all, push the
// display fixes"). A read of the 21,687 sections members can open found, on 143 listings, pieces of broken link code
// ("How do I submit my application?](https://...)", "[](https://...)", "[info@...](javascript:;)"), and on about 70 the
// site's own furniture (copyright lines, cookie choices, "Share this page on Facebook"). Only what is shown changes; the
// stored words stay as they are. nonprofit-portal.html's cleanSectionHtml calls tidyLinks on the whole text, then
// siteLeftover on each line. Loaded before the portal's own script.
(function (root) {
  // A link's address: anything up to its closing bracket, which may hold escaped or paired brackets of its own
  // ("javascript:void\(0\);", "Foo_(bar)") and a title in quotes.
  const TO = '\\((?:\\\\.|[^()\\\\\\n]|\\([^()\\n]*\\))*\\)';
  const WORDS = '((?:[^\\[\\]\\n]|\\[[^\\[\\]\\n]*\\])*)';
  const IMAGE = new RegExp('!\\[' + WORDS + '\\]' + TO, 'g');
  const IMAGE_CUT = /!\[[^\]\n]*\]\([^)\n]*$|!\[[^\]\n]*$/gm;              // the page's text ended inside a picture
  const EMPTY = new RegExp('\\[[ \\t]*\\]' + TO, 'g');                        // a link around a picture or an icon: no words
  const LINK = new RegExp('\\[' + WORDS + '\\](' + TO + ')', 'g');
  const LINK_CUT = /\[([^\[\]\n]+)\]\([^()\n]*$/gm;                        // the text ended inside an address
  const CLOSE = new RegExp('[ \\t]*\\](' + TO + ')', 'g');                 // the end of a link that began on a line above
  const NEW_WINDOW = /[ \t]*(?:\([ \t]*(?:this )?(?:link )?opens? in (?:a )?new (?:tab|window)[ \t]*\)|(?:this )?(?:link )?opens in (?:a )?new (?:tab|window))/gi;

  function tidyLinks(text) {
    let t = String(text || '').replace(NEW_WINDOW, '');
    // A picture inside a link goes first, so the link it leaves empty goes too.
    t = t.replace(IMAGE, '').replace(IMAGE_CUT, '').replace(EMPTY, m => (/^\[\s/.test(m) ? ' ' : ''));   // "click here[ ](...)to sign up"
    t = t.replace(LINK, (whole, words, to) => {
      const said = words.replace(/\s+/g, ' ').trim();
      if (!said) return '';
      if (/^\[email\s*protected\]$/i.test(said)) return ' (the address is on its page)';     // hidden from readers like ours
      // Only a web address can be opened; "javascript:;", "tel:", "mailto:" and "#top" leave their words.
      const address = to.slice(1, -1).trim().replace(/\s+"[^"]*"$/, '').replace(/\\/g, '');          // no title, no escapes
      const web = /^https?:\/\/\S+$/.test(address) && address.replace(/\(/g, '%28').replace(/\)/g, '%29');
      const lead = /^\s/.test(words) ? ' ' : '', tail = /\s$/.test(words) ? ' ' : '';   // "our[ FAQ ](...)or"
      return (web ? `${lead}[${said.replace(/[\[\]]/g, '')}](${web})` : lead + said) + tail;
    });
    t = t.replace(LINK_CUT, '$1');
    // What is left of a link whose words began on an earlier line: its end goes, and the "[" that opened it.
    const whole = [];
    t = t.replace(LINK, m => { whole.push(m); return `\u0002${whole.length - 1}\u0002`; });
    if (new RegExp(CLOSE.source).test(t)) t = t.replace(/([?!.])[ \t]+more(?=[ \t]*\]\()/g, '$1').replace(CLOSE, '\u0003');
    if (t.includes('\u0003')) t = t.replace(/\[([^\[\]\u0003]*)\u0003/g, '$1').replace(/\u0003/g, '');
    t = t.replace(/\u0002(\d+)\u0002/g, (m, n) => whole[+n]);
    return t.replace(/([\s“"]) \(the address is/g, '$1(the address is').replace(/click to open click to close/gi, '').replace(/^[ \t]*[\[\]|][ \t]*$/gm, '')
      .replace(/[ \t]*\[[ \t]*$/gm, '');                                    // "Apply Now [", a link whose picture is gone
  }

  const bare = l => String(l || '').replace(/^[\s*•\-–—|]+/, '').replace(/[\s|]+$/, '');
  const SOCIAL = /^(?:(?:share|follow us|share (?:this|via|on)|tweet|facebook(?:-f)?|twitter|x|linkedin|instagram|youtube|pinterest|threads|bluesky|whatsapp)[\s:,|]*)+$/i;
  // Every rule reads a whole line, and the short ones only a short line, so a sentence that happens to hold one of these
  // words ("we welcome you to share one or two documents", "cookies baked by our volunteers") stays.
  const LEFTOVER = [
    [/^share(?: this)?(?: (?:page|article|post|story|selection))?(?: (?:on|via|by) [\w -]+)?[:.]?$/i, 60],
    [SOCIAL, 90],
    [/(?:©|\(c\)|&copy;)\s*(?:copyright\s*)?(?:19|20)\d\d|copyright\s*(?:©|\(c\)|&copy;)|^©|all rights reserved/i, 170],
    [/\bcookie settings|\bagree to .{0,30}\bcookies\b|\bcookies?\b.{0,60}\b(?:accept|reject|decline|enabled?|disabled?|necessary|settings?|compliance|consent|analytics|browser|website)\b|\b(?:accept|reject|decline|enable|disable|(?:non-)?essential|necessary|(?:3rd|third)[- ]party|functional|marketing|these|this website uses|the use of(?: your)?)\b.{0,50}\bcookies?\b/i, 400],
    [/^(?:manage consent|privacy overview|enabled? disabled?|privacy policy|google (?:fonts|recaptcha|tag manager)|visitors count\s*=\s*\d+)$/i, 60],
    [/^(?:(?:skip to (?:main )?(?:content|footer|navigation)|back to top|enable accessibility.*|open the accessibility menu)\s*)+$/i, 600],
    [/^(?:scroll to top\s*)+$|^map ?data(?:map data)?\s*©.{0,40}$/i, 80],
    [/^captcha$|protected by recaptcha|^\d+ of \d+ max characters$/i, 160],
    [/^(?:next\s+)?(?:save (?:&|and) continue(?: later)?|print|log ?in|sitemap)$/i, 40],
  ];
  // A copyright line that also gives a phone number, an email or a street address is not only furniture ("617-557-9777 ·
  // gperugini@hembar.com · © 2026").
  const REACHES = /@[\w-]+\.\w|\b\d{3}[).\s-]+\d{3}[.\s-]\d{4}\b|\b[A-Z]{2}\s+\d{5}\b/;
  function siteLeftover(line) {
    if (REACHES.test(line)) return false;
    const l = bare(String(line || '').replace(LINK, '$1').replace(/\*{2,}/g, ''));
    return !!l && LEFTOVER.some(([re, most]) => l.length <= most && re.test(l));
  }

  // A passage whose words all sit inside a longer one of the same listing (Dec 29 2026, Will: "yes to all"): out when the
  // longer one has the same label, or when the short one is in the folded "More From Its Pages". A short passage under its
  // own label stays when its words are only in another label's longer text, or a folded one, which is harder to find. So
  // does one with a link the longer text does not have. The longer one takes the short one's place when that came first.
  const LINKED = /https?:\/\/[^\s)"\]]+/g;
  function dropRepeats(secs, words) {
    const all = secs.map(sec => ({sec, w: ' ' + words(sec.text) + ' ', folded: /more from its pages/i.test(sec.group || '')}));
    const gone = new Set();
    all.forEach((a, i) => {
      if (a.w.length < 122) return;
      const links = String(a.sec.text || '').match(LINKED) || [];
      const j = all.findIndex((b, n) => n !== i && !gone.has(n) && b.w.length > a.w.length && b.w.includes(a.w)
        && (b.sec.label === a.sec.label && b.folded === a.folded || a.folded) && links.every(u => String(b.sec.text || '').includes(u)));
      if (j < 0) return;
      gone.add(i);
      if (i < j && all[j].folded === a.folded) all[j].at = Math.min(all[j].at === undefined ? j : all[j].at, i);
    });
    return all.map((a, i) => ({...a, i, at: a.at === undefined ? i : a.at})).filter(a => !gone.has(a.i))
      .sort((a, b) => a.at - b.at || a.i - b.i).map(a => a.sec);
  }

  const api = {tidyLinks, siteLeftover, dropRepeats};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  Object.assign(root, api);
})(typeof window !== 'undefined' ? window : globalThis);
