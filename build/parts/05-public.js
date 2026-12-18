/* ===== PUBLIC PAGES. Facts: docs/00-brief.md. Editable values come from C (content) and are always escaped. ===== */
const pre = v => { const t = T(v); return t.trim() ? `<p class="pre">${esc(t)}</p>` : ''; };
/* Preserve machine-readable dates without inventing dates for incomplete records. */
const validCalendarDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
/* a notice dated within the last 14 days gets a "New" chip */
const isNewNotice = n => { if (!validCalendarDate(n.date)) return false; const a = new Date(n.date + 'T00:00:00'), b = new Date(today() + 'T00:00:00'), d = Math.round((b - a) / 864e5); return d >= 0 && d <= 14; };
const newChip = n => isNewNotice(n) ? `<span class="chip new">${L('નવી', 'New')}</span>` : '';
const entryDate = (value, cls) => {
  if (!value) return '';
  const valid = validCalendarDate(value), label = valid ? fmtDate(value) : String(value);
  return valid ? `<time class="${cls} small muted" datetime="${esc(value)}">${esc(label)}</time>` : `<span class="${cls} small muted">${esc(label)}</span>`;
};
const noticeCard = n => {
  const title = tx(n.title) || L('સૂચના', 'Notice'), status = (n.pinned ? `<span class="chip warn notice-pin">${icon('bell')} ${L('મહત્વની', 'Pinned')}</span>` : '') + newChip(n), url = safeUrl(n.link);
  return `<article class="card public-entry public-notice"><header>${n.date || status ? `<div class="row public-entry-status">${entryDate(n.date, 'public-entry-date')}${status}</div>` : ''}<h2>${title}</h2></header>${pre(n.body)}${url ? `<p class="mb0">${link(url, L('વધુ માહિતી', 'More information'))}</p>` : ''}</article>`;
};
/* Consistent public page headings with useful onward links. */
const publicPageHeading = (title, detail = '', actions = []) => `<header class="public-page-heading"><h1>${title}</h1>${detail ? `<p class="muted">${detail}</p>` : ''}${actions.length ? `<nav class="row public-page-actions" aria-label="${L('સંબંધિત પાનાં', 'Related pages')}">${actions.map(([route, label], i) => `<a class="btn${i === 0 ? ' pri' : ''}" href="#/${route}">${label}<span aria-hidden="true">→</span></a>`).join('')}</nav>` : ''}</header>`;
/* one-tap Call / WhatsApp / Email buttons, built ONLY from the phone and email the editor saved in Contact */
const phoneDigits = () => String(C.contact.phone || '').replace(/[^\d+]/g, '');
const waNumber = () => { const d = phoneDigits().replace(/^\+/, '').replace(/^00/, ''); if (/^[6-9]\d{9}$/.test(d)) return '91' + d; if (/^91[6-9]\d{9}$/.test(d)) return d; return ''; };
const emailOk = () => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(String(C.contact.email || '').trim());
const callBtn = () => phoneDigits().length >= 5 ? `<a class="btn call" href="${esc('tel:' + phoneDigits())}">${icon('phone')} ${L('કૉલ કરો', 'Call')}</a>` : '';
const waBtn = () => waNumber() ? `<a class="btn wa" href="${esc('https://wa.me/' + waNumber())}" target="_blank" rel="noopener noreferrer">${icon('ext')} WhatsApp</a>` : '';
const contactBtns = () => { const b = callBtn() + waBtn() + (emailOk() ? `<a class="btn" href="${esc('mailto:' + C.contact.email.trim())}">${icon('mail')} ${L('ઇમેઇલ', 'Email')}</a>` : ''); return b ? `<div class="cbtns">${b}</div>` : ''; };
const contactRows = () => {
  const c = C.contact, rows = [];
  if (T(c.address).trim()) rows.push(`<p>${icon('map')} <span class="pre">${tx(c.address)}</span></p>`);
  if (String(c.phone).trim()) { const d = String(c.phone).replace(/[^\d+]/g, ''); rows.push(`<p>${icon('phone')} ${d.length >= 5 ? link('tel:' + d, c.phone) : esc(c.phone)}</p>`); }
  if (String(c.email).trim()) rows.push(`<p>${icon('mail')} ${/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(c.email.trim()) ? link('mailto:' + c.email.trim(), c.email.trim()) : esc(c.email)}</p>`);
  if (T(c.hours).trim()) rows.push(`<p>${icon('clock')} <span class="pre">${tx(c.hours)}</span></p>`);
  if (safeUrl(c.mapUrl)) rows.push(`<p>${icon('ext')} ${link(c.mapUrl, L('નકશામાં જુઓ', 'View on map'))}</p>`);
  return rows.join('');
};
const OFF_LINK = () => `<a href="${OFFICIAL}" target="_blank" rel="noopener noreferrer">${L('સત્તાવાર વેબસાઇટ', 'Official website')}</a>`;
/* The home page is a visitor-first overview. Its articles come only from the
   existing public content model; the illustrations remain explicitly symbolic. */
const homeDate = value => entryDate(value, 'home-entry-date');
const homeNotice = n => `<article class="home-notice"><header class="home-entry-heading"><h3>${tx(n.title) || L('સૂચના', 'Notice')}</h3>${n.pinned ? `<span class="chip warn notice-pin">${icon('bell')} ${L('મહત્વની', 'Pinned')}</span>` : ''}${newChip(n)}</header>${homeDate(n.date)}${pre(n.body)}${safeUrl(n.link) ? `<p class="mb0">${link(n.link, L('વધુ માહિતી', 'More information'))}</p>` : ''}</article>`;
// Entries with absent or malformed calendar dates come after dated events.
const publicEvents = () => {
  const events = sortedEvents();
  return events.filter(e => validCalendarDate(e.date)).concat(events.filter(e => !validCalendarDate(e.date)));
};
const homeEvent = e => `<article class="home-event">${homeDate(e.date)}<h3>${tx(e.title) || L('કાર્યક્રમ', 'Event')}</h3></article>`;
const homeMore = (route, label) => `<a class="home-more" href="#/${route}">${label}<span aria-hidden="true">→</span></a>`;
const homeLink = (route, ic, title, detail) => `<a class="home-link" href="#/${route}"><span class="home-link-icon">${icon(ic)}</span><span class="home-link-copy"><strong>${title}</strong><span>${detail}</span></span><span class="home-link-arrow" aria-hidden="true">→</span></a>`;
V[''] = () => `<div class="home-page">
  <section class="hero home-hero" aria-labelledby="home-title">
    <div class="home-hero-copy"><span class="chip home-testing">${L('પરીક્ષણ આવૃત્તિ', 'Testing version')}</span>
      <h1 class="mt" id="home-title">${L('શ્રી એસ. ડી. શેઠિયા બી.એડ. કૉલેજ', 'Shree S. D. Shethia College of Education')}</h1>
      <p class="lead">${L('“ભાવિ શિક્ષકોને સશક્ત બનાવવા” — કચ્છના મુન્દ્રામાં ૧૯૭૦થી શિક્ષક-તાલીમ.', '“Empower Prospective Teachers” — teacher education in Mundra, Kachchh since 1970.')}</p>
      <p class="small home-hero-facts">${L('અનુદાનિત (ગ્રાન્ટ-ઇન-એઇડ) બી.એડ. કૉલેજ · બે વર્ષ (૪ સેમેસ્ટર) · સંલગ્ન: KSKV કચ્છ યુનિવર્સિટી, ભુજ', 'Grant-in-aid B.Ed college · two years (4 semesters) · Affiliated to KSKV Kachchh University, Bhuj')}</p>
      <div class="row home-actions"><a class="btn saf" href="#/admission">${L('પ્રવેશ માહિતી', 'Admission info')} <span aria-hidden="true">→</span></a><a class="btn ghost" href="#/contact">${L('સંપર્ક', 'Contact')}</a>${callBtn().replace('btn call', 'btn ghost')}</div>
    </div>
    <div class="art home-art deco">${heroArt()}<p class="small home-art-caption mb0">${L('સાંકેતિક ચિત્ર — કૉલેજનો વાસ્તવિક ફોટો નથી', 'Illustration — not a campus photograph')}</p></div>
  </section>
  <div class="g4 home-stats" role="group" aria-label="${L('કૉલેજ એક નજરે', 'College at a glance')}">${kpi('1970', L('સ્થાપના', 'Established'))}${kpi('2 ' + L('વર્ષ', 'yrs'), L('B.Ed · ૪ સેમેસ્ટર', 'B.Ed · 4 semesters'))}${kpi(esc(C.programme.intake), L('પ્રવેશ ક્ષમતા', 'Intake seats'))}${kpi(L('ગ્રાન્ટ-ઇન-એઇડ', 'Grant-in-aid'), L('અનુદાનિત કૉલેજ', 'Government-aided college'))}</div>
  <section class="home-explore" aria-labelledby="home-explore-title">
    <h2 id="home-explore-title">${L('કૉલેજ વિશે જાણો', 'Explore the college')}</h2>
    <div class="home-links">
      ${homeLink('courses', 'book', L('બી.એડ. અભ્યાસક્રમ', 'B.Ed programme'), L('પદ્ધતિ વિષયો, ફી અને નોંધો', 'Method subjects, fees and notes'))}
      ${homeLink('faculty', 'users', L('અધ્યાપકો', 'Faculty'), L('અધ્યાપકો અને તેમની લાયકાત', 'Faculty and their qualifications'))}
      ${homeLink('facilities', 'home', L('સુવિધાઓ', 'Facilities'), L('ગ્રંથાલય, પ્રયોગશાળા અને હૉલ', 'Library, laboratory and hall'))}
      ${homeLink('results', 'star', L('પરિણામ', 'Results'), L('વર્ષવાર પરિણામની વિગતો', 'Result details by year'))}
    </div>
  </section>
  <div class="home-updates">
    <section class="card home-notices" aria-labelledby="home-notices-title">
      <div class="home-section-head"><h2 id="home-notices-title">${L('તાજી સૂચનાઓ', 'Latest notices')}</h2>${homeMore('notices', L('બધી સૂચનાઓ', 'All notices'))}</div>
      <div class="home-notice-list">${sortedNotices().slice(0, 3).map(homeNotice).join('') || SOON()}</div>
    </section>
    <section class="card home-events" aria-labelledby="home-events-title">
      <div class="home-section-head"><h2 id="home-events-title">${L('કાર્યક્રમો', 'Events')}</h2>${homeMore('events', L('બધા કાર્યક્રમો', 'All events'))}</div>
      <div class="home-event-list">${publicEvents().slice(0, 3).map(homeEvent).join('') || `<p class="empty mb0">${CONTENT_STATE === 'ok' ? L('હજી કોઈ કાર્યક્રમ જાહેર થયો નથી.', 'No events have been posted yet.') : L('માહિતી ઉપલબ્ધ થતાં અહીં કાર્યક્રમો દેખાશે.', 'Events will appear here when information is available.')}</p>`}</div>
    </section>
  </div>
  ${T(C.about.intro).trim() ? `<section class="card home-about" aria-labelledby="home-about-title"><div class="home-section-head"><h2 id="home-about-title">${L('કૉલેજ વિશે', 'About the college')}</h2>${homeMore('about', L('વધુ વાંચો', 'Read more'))}</div>${pre(C.about.intro)}</section>` : ''}
  <section class="card tint home-contact" aria-labelledby="home-contact-title"><div class="home-section-head"><h2 id="home-contact-title">${L('સંપર્ક', 'Contact')}</h2>${homeMore('contact', L('સંપર્ક વિગતો', 'Contact details'))}</div>
    <div class="home-contact-content">${contactRows() ? `${contactRows()}${contactBtns()}` : `<p class="mb0">${L('વિગતો ટૂંક સમયમાં ઉમેરાશે; સત્તાવાર વેબસાઇટ જુઓ', 'details will be added soon; see the official website')} — ${OFF_LINK()}</p>`}</div>
  </section>
</div>`;
V.about = () => publicPageHeading(L('કૉલેજ પરિચય', 'About the college'), '', [['courses', L('બી.એડ. અભ્યાસક્રમ', 'B.Ed programme')], ['contact', L('સંપર્ક વિગતો', 'Contact details')]]) +
  (T(C.about.intro).trim() ? card(L('પરિચય', 'Introduction'), pre(C.about.intro)) : '') +
  card(L('આચાર્યનો સંદેશ', 'Message from the Principal'), T(C.about.principalMsg).trim() ? pre(C.about.principalMsg) : SOON()) +
  `<div class="g2">${card(L('અમારો વારસો', 'Our heritage'), `<ul class="tl">${[[1908, 'આર. ડી. એજ્યુકેશન ટ્રસ્ટની સ્થાપના — સ્વ. શ્રી રાણાશીભાઈ દેવાપુજ (મોટી ખાખર)', 'R. D. Education Trust founded by Late Mr. Ranashibhai Devapuj of Moti Khakhar'], ['1930/31', 'આર.ડી. બોયઝ અને ગર્લ્સ હાઈસ્કૂલ', 'R.D. Boys and Girls High School'], [1967, 'સી.કે.એમ. ગર્લ્સ હાઈસ્કૂલ', 'C.K.M. Girls High School'], [1970, 'શેઠિયા બી.એડ. કૉલેજની સ્થાપના', 'The B.Ed college founded'], [1976, 'શેઠ એલ.એન. પી.ટી.સી. કૉલેજ', 'Sheth L.N. P.T.C. College'], [1988, 'પોતાની ઇમારતનું નિર્માણ', 'Own college building built'], [1990, 'ગુજરાત સરકાર તરફથી શ્રેષ્ઠતા માટે ₹૫૦,૦૦૦નો પુરસ્કાર', 'Gujarat Government awarded ₹50,000 for excellence']].map(([y, g, e]) => `<li class="done"><b>${y}</b> — ${L(g, e)}</li>`).join('')}</ul><p class="fine">${L('સ્ત્રોત: sdsbedcollege.org (પરિચય પાનું)', 'Source: sdsbedcollege.org (about page)')}</p>`)}
${card(L('દૃષ્ટિ · ધ્યેય · મૂલ્યો', 'Vision · Mission · Values'), `<p><b>${L('દૃષ્ટિ', 'Vision')}:</b> ${L('“ભાવિ શિક્ષકોને સશક્ત બનાવવા”', '“Empower Prospective Teachers”')}</p><p><b>${L('ધ્યેય', 'Mission')}:</b> ${L('“વર્ગખંડમાં વધુ અસરકારક શિક્ષણ માટે ટેકનોલોજી અપનાવવી અને ભાવિ શિક્ષકોને ભારતીય શાળા શિક્ષણના બદલાતા પરિદૃશ્ય તરફ દોરવા.”', '“Imbibe the technology for more effective classroom teaching and lead the prospective teachers to changing scenario of Indian School Education.”')}</p><p><b>${L('મૂલ્યો', 'Values')}:</b> ${L('“પ્રતિબદ્ધ, નિષ્ઠાવાન, ટેકનોલોજી-લક્ષી, નવીન, પારદર્શક, નૈતિક, લોકશાહી મૂલ્યોવાળા, વ્યાવસાયિક શિક્ષકો.”', '“committed, sincere, technology-oriented, innovative, transparent, ethical, democratic, professional teachers.”')}</p><p class="fine">${L('ઉપરોક્ત અવતરણો કૉલેજની સત્તાવાર વેબસાઇટના અંગ્રેજી લખાણનો ગુજરાતી અનુવાદ છે (sdsbedcollege.org).', 'Quotations above are from the college’s official website (sdsbedcollege.org).')}</p>`)}</div>
${card(L('ક્યાં છે', 'Where we are'), `<p class="pre">${icon('map')} ${tx(C.contact.address)}</p><p class="mb0"><a href="#/contact">${L('સંપર્ક વિગતો', 'Contact details')}</a></p>`)}
${card(L('માન્યતા', 'Recognition'), `<p class="mb0">${L('માન્યતા અને એક્રેડિટેશનની વિગતો માટે સત્તાવાર વેબસાઇટ જુઓ', 'For recognition and accreditation details see the official website')} — ${OFF_LINK()}</p>`)}`;
const METHODS = { A: [['ગુજરાતી', 'Gujarati'], ['સંસ્કૃત', 'Sanskrit'], ['હિન્દી', 'Hindi'], ['સામાજિક વિજ્ઞાન', 'Social Science']], B: [['અંગ્રેજી', 'English'], ['વિજ્ઞાન અને ટેકનોલોજી', 'Science & Technology'], ['ગણિત', 'Mathematics']] };
const mlist = g => METHODS[g].map(([a, b]) => L(a, b)).join(', ');
V.courses = () => publicPageHeading(L('બી.એડ. અભ્યાસક્રમ', 'B.Ed programme'), L('પૂર્ણ સમયનો શિક્ષક-તાલીમ અભ્યાસક્રમ', 'Full-time teacher education programme'), [['admission', L('પ્રવેશ અને પાત્રતા', 'Admission and eligibility')], ['faculty', L('અધ્યાપકો', 'Faculty')]]) +
  card(L('એક નજરે', 'At a glance'), `<div class="g3">${kpi('2', L('વર્ષ', 'Years'))}${kpi('4', L('સેમેસ્ટર', 'Semesters'))}${kpi(esc(C.programme.intake), L('પ્રવેશ ક્ષમતા (બેઠકો)', 'Intake seats'))}</div><ul><li>${L('સંલગ્ન: ક્રાંતિગુરુ શ્યામજી કૃષ્ણ વર્મા કચ્છ યુનિવર્સિટી (KSKV), ભુજ', 'Affiliated to Krantiguru Shyamji Krishna Verma Kachchh University (KSKV), Bhuj')}</li><li>${L('પ્રવેશ ગુજરાત સરકારની કેન્દ્રીય પ્રવેશ પ્રક્રિયા દ્વારા', 'Admission through the Government of Gujarat central admission process')}</li><li>${L('અનુદાનિત (ગ્રાન્ટ-ઇન-એઇડ) કૉલેજ', 'Grant-in-aid college')}</li></ul>`) +
  `<div class="g2">${card(L('પદ્ધતિ (શાળા) વિષયો', 'Method (school) subjects'), `<p><b>${L('જૂથ A', 'Group A')}:</b> ${mlist('A')}</p><p><b>${L('જૂથ B', 'Group B')}:</b> ${mlist('B')}</p><p class="small muted mb0">${L('તાલીમાર્થી પોતાના પદ્ધતિ વિષયો પસંદ કરે છે.', 'Trainees choose their methods.')}</p>`)}
  ${card(L('ફી અને નોંધો', 'Fees and notes'), (T(C.programme.fees).trim() ? `<h3>${L('ફી', 'Fees')}</h3>${pre(C.programme.fees)}` : '') + (T(C.programme.notes).trim() ? `<h3>${L('નોંધો', 'Notes')}</h3>${pre(C.programme.notes)}` : '') || SOON())}</div>`;
const ELIG_NOTE = () => L('(ચકાસો) — આ ફક્ત સામાન્ય માર્ગદર્શન છે; અંતિમ નિયમો પ્રવેશ સમિતિ/કચ્છ યુનિવર્સિટીના પ્રકાશન મુજબ.', '(verify) — general guidance only; final rules are as published by the admission committee / Kachchh University.');
V.admission = () => publicPageHeading(L('પ્રવેશ માહિતી', 'Admission information'), '', [['courses', L('અભ્યાસક્રમ અને વિષયો', 'Programme and subjects')], ['notices', L('સૂચનાઓ', 'Notices')], ['contact', L('સંપર્ક', 'Contact')]]) +
  card(L('પ્રવેશ પ્રક્રિયા', 'Admission process'), `<p>${L('પ્રવેશ ગુજરાત સરકારની કેન્દ્રીય પ્રવેશ પ્રક્રિયા દ્વારા થાય છે. ચોક્કસ તારીખો, ફી અને પ્રક્રિયા માટે સત્તાવાર જાહેરાતો અને કૉલેજ ઓફિસનો સંપર્ક કરો.', 'Admission is through the Government of Gujarat central admission process. For exact dates, fees and procedure, see the official notifications and contact the college office.')}</p><p class="mb0"><a href="#/contact">${L('સંપર્ક', 'Contact')}</a> · ${OFF_LINK()}</p>`) +
  card(L('પાત્રતા તપાસક', 'Eligibility checker'), `<form data-form="elig" novalidate class="g2"><div>${fld('eq', L('લાયકાત', 'Qualification'), sel('eq', [['hum', L('બૅચલર/માસ્ટર — વિજ્ઞાન, સમાજ વિજ્ઞાન કે માનવવિદ્યા', 'Bachelor’s/Master’s — Science, Social Sciences or Humanities')], ['be', L('બી.ઈ./બી.ટેક. — વિજ્ઞાન/ગણિત વિશેષતા સાથે', 'BE/BTech — with Science or Maths specialisation')], ['oth', L('અન્ય', 'Other')]], 'hum'))}</div><div>${fld('ep', L('ટકા (%)', 'Percentage (%)'), `<input id="ep" name="ep" inputmode="decimal" placeholder="52" aria-describedby="elig-hint eres"><p id="elig-hint" class="small muted mb0 mt">${L('૦ થી ૧૦૦ વચ્ચેનો ટકા લખો.', 'Enter a number from 0 to 100.')}</p>`)}</div><div>${fld('ec', L('શ્રેણી', 'Category'), sel('ec', [['gen', L('સામાન્ય / અન્ય', 'General / other')], ['scst', L('અનુ.જાતિ / અનુ.જનજાતિ', 'SC / ST')]], 'gen'))}</div><div style="align-self:end"><button class="btn pri" type="submit">${L('તપાસો', 'Check')}</button></div></form><div id="eres" role="status" aria-live="polite" aria-atomic="true" class="mt"></div><p class="fine">${ELIG_NOTE()}</p><p class="fine">${L('નિયમો: બૅચલર/માસ્ટરમાં ઓછામાં ઓછા ૫૦% (વિજ્ઞાન/સમાજ વિજ્ઞાન/માનવવિદ્યા) અથવા બી.ઈ./બી.ટેક. (વિજ્ઞાન/ગણિત) માં ૫૫%; અનુ.જાતિ/અનુ.જનજાતિ માટે ૫% છૂટ.', 'Rules used: at least 50% in a Bachelor’s and/or Master’s (Science / Social Sciences / Humanities) or 55% in BE/BTech (Science/Maths); 5% relaxation for SC/ST.')}</p>`);
FORMS.elig = (f, d) => {
  // Reject partial numbers such as "50abc"; support Gujarati digits and a
  // decimal dot/comma, without group separators or exponent notation.
  const raw = toAscii(d.ep || '').trim();
  const p = /^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(raw) ? Number(raw.replace(',', '.')) : NaN;
  const r = $('#eres'); const e = $('#ep');
  if (!Number.isFinite(p) || p < 0 || p > 100) { e.setAttribute('aria-invalid', 'true'); r.innerHTML = `<div class="ferr">${L('૦–૧૦૦ વચ્ચેનો ટકા લખો.', 'Enter a percentage from 0 to 100.')}</div>`; return; } e.removeAttribute('aria-invalid');
  if (d.eq === 'oth') { r.innerHTML = `<div class="card warn mb0">${L('આ લાયકાત સામાન્ય નિયમોમાં નથી — પ્રવેશ સમિતિ/સત્તાવાર સાઇટ સાથે ખાતરી કરો.', 'This qualification is not in the general rules — confirm with the admission authority / official site.')}</div>`; return; }
  const need = (d.eq === 'be' ? 55 : 50) - (d.ec === 'scst' ? 5 : 0); const ok = p >= need;
  r.innerHTML = `<div class="card ${ok ? 'ok' : 'bad'} mb0"><b>${ok ? L('પ્રાથમિક રીતે પાત્ર', 'Likely eligible') : L('પાત્રતા ઓછી', 'Below the minimum')}</b> — ${L('જરૂરી ઓછામાં ઓછા', 'minimum required')} ${need}% · ${L('તમારા', 'yours')} ${p}%</div>`;
};
const AVATAR = '<svg viewBox="0 0 60 60" width="56" height="56" aria-hidden="true"><circle cx="30" cy="30" r="29" fill="#e8f1f1" stroke="#e58e26"/><circle cx="30" cy="23" r="9" fill="#0e5a62"/><path d="M12 52q18-26 36 0z" fill="#0e5a62"/></svg>';
V.faculty = () => publicPageHeading(L('અધ્યાપકો', 'Faculty'), '', [['courses', L('બી.એડ. અભ્યાસક્રમ', 'B.Ed programme')]]) + (C.faculty.length ? `<div class="g2">${C.faculty.map(f => `<article class="card"><div class="fac">${AVATAR}<div><h2 style="margin:0">${tx(f.name) || L('અધ્યાપક', 'Faculty member')}</h2>${T(f.role).trim() ? `<p class="small muted mb0">${tx(f.role)}</p>` : ''}</div></div><div class="mt">${[[L('લાયકાત', 'Qualification'), f.qual], [L('વિષયો', 'Subjects'), f.subjects], [L('અનુભવ', 'Experience'), f.exp]].filter(r => T(r[1]).trim()).map(r => `<p class="small mb0"><b>${r[0]}:</b> <span class="pre">${tx(r[1])}</span></p>`).join('')}${pre(f.bio)}</div></article>`).join('')}</div>` : SOON());
V.facilities = () => publicPageHeading(L('સુવિધાઓ', 'Facilities'), '', [['contact', L('સંપર્ક વિગતો', 'Contact details')]]) + `<div class="g3 public-facilities">${[['lib', 'ગ્રંથાલય', 'Library', '#e8f1f1'], ['lab', 'પ્રયોગશાળા', 'Laboratory', '#fdf1dc'], ['sem', 'સેમિનાર, વર્કશોપ અને કૉન્ફરન્સ હૉલ', 'Seminar, workshop and conference hall', '#e9edf8']].map(([k, g, e, bg]) => `<article class="tile"><div class="deco" aria-hidden="true">${sceneArt(k, bg)}</div><h2>${L(g, e)}</h2></article>`).join('')}</div><p class="small muted mt">${L('સુવિધાઓ સત્તાવાર વેબસાઇટ મુજબ; ચિત્રો સાંકેતિક છે, વાસ્તવિક ફોટા નથી.', 'Facilities as listed on the official site; illustrations are symbolic, not real photos.')}</p>`;
V.notices = () => publicPageHeading(L('સૂચનાઓ', 'Notices'), L('મહત્વની સૂચનાઓ પહેલાં, પછી તારીખ મુજબ નવી સૂચનાઓ.', 'Pinned notices first, followed by the latest notices.')) + (C.notices.length ? `<div class="public-entry-list">${sortedNotices().map(noticeCard).join('')}</div>` : SOON());
const eventCard = e => `<article class="card public-entry public-event"><header>${entryDate(e.date, 'public-entry-date')}<h3>${tx(e.title) || L('કાર્યક્રમ', 'Event')}</h3></header>${pre(e.body)}</article>`;
V.events = () => {
  const heading = publicPageHeading(L('કાર્યક્રમો', 'Events'), L('આગામી અને ભૂતકાળના કાર્યક્રમો અલગ દર્શાવ્યા છે.', 'Upcoming and past events are listed separately.'));
  if (!C.events.length) return heading + SOON();
  const events = publicEvents(), now = today(), known = events.filter(e => validCalendarDate(e.date));
  const groups = [
    ['upcoming', L('આગામી કાર્યક્રમો', 'Upcoming events'), known.filter(e => e.date >= now)],
    ['past', L('પહેલાંના કાર્યક્રમો', 'Past events'), known.filter(e => e.date < now)],
    ['undated', L('તારીખ નિશ્ચિત નથી', 'Date not specified'), events.filter(e => !validCalendarDate(e.date))]
  ];
  return heading + groups.map(([period, label, entries]) => entries.length ? `<section class="public-event-group" data-period="${period}" aria-labelledby="events-${period}"><h2 id="events-${period}">${label}</h2><div class="public-entry-list">${entries.map(eventCard).join('')}</div></section>` : '').join('');
};
V.results = () => publicPageHeading(L('પરિણામ', 'Results'), '', [['notices', L('સૂચનાઓ', 'Notices')]]) + (C.results.length ? C.results.map(r => card(esc(r.year), pre(r.text) || '')).join('') : SOON());
V.links = () => publicPageHeading(L('ઉપયોગી કડીઓ', 'Useful links')) + `<p>${L('સત્તાવાર વેબસાઇટ', 'Official website')}: <a href="${OFFICIAL}" target="_blank" rel="noopener noreferrer">${OFFICIAL}</a></p>` + (C.links.length ? `<ul>${C.links.map(l => `<li class="pre">${link(l.url, T(l.label) || l.url)}</li>`).join('')}</ul>` : SOON());
V.contact = () => publicPageHeading(L('સંપર્ક', 'Contact'), '', [['admission', L('પ્રવેશ માહિતી', 'Admission information')]]) +
  card(L('કૉલેજનું સરનામું અને સંપર્ક', 'Address and contact'), contactBtns() + contactRows() + (String(C.contact.phone).trim() || String(C.contact.email).trim() ? '' : `<p class="small muted mb0">${L('ફોન અને ઇમેઇલ ટૂંક સમયમાં ઉમેરાશે; સત્તાવાર વેબસાઇટ જુઓ', 'Phone and email will be added soon; see the official website')} — ${OFF_LINK()}</p>`)) +
  `<div class="g2">${card(L('પૂછપરછ', 'Enquiries'), `<p class="mb0">${L('પ્રવેશ અને અન્ય પૂછપરછ માટે કૉલેજ ઓફિસનો સંપર્ક કરો.', 'For admission and other enquiries, please contact the college office.')}</p>`)}
  ${card(L('ફરિયાદ', 'Grievances'), `<p class="mb0">${L('કોઈ ફરિયાદ કે સૂચન માટે કૉલેજ ઓફિસનો સંપર્ક કરો.', 'For any grievance or suggestion, please contact the college office.')}</p>`)}</div>`;
