/* ===== PUBLIC PAGES. Facts: docs/00-brief.md. Editable values come from C (content) and are always escaped. ===== */
const pre = v => { const t = T(v); return t.trim() ? `<p class="pre">${esc(t)}</p>` : ''; };
/* a notice dated within the last 14 days gets a "New" chip */
const isNewNotice = n => { if (!/^\d{4}-\d{2}-\d{2}$/.test(n.date || '')) return false; const a = new Date(n.date + 'T00:00:00'), b = new Date(today() + 'T00:00:00'), d = Math.round((b - a) / 864e5); return d >= 0 && d <= 14; };
const newChip = n => isNewNotice(n) ? `<span class="chip new">${L('નવી', 'New')}</span>` : '';
const noticeCard = n => { const d = fmtDate(n.date), l = safeUrl(n.link); return card((n.pinned ? `<span class="chip warn notice-pin">${icon('bell')} ${L('મહત્વની', 'Pinned')}</span>` : '') + newChip(n) + tx(n.title), `${d ? `<p class="small muted">${esc(d)}</p>` : ''}${pre(n.body)}${l ? `<p class="mb0">${link(l, L('વધુ માહિતી', 'More information'))}</p>` : ''}`); };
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
const homeDate = value => {
  const label = fmtDate(value); if (!label) return '';
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(value));
  return valid ? `<time class="home-entry-date small muted" datetime="${esc(value)}">${esc(label)}</time>` : `<span class="home-entry-date small muted">${esc(label)}</span>`;
};
const homeNotice = n => `<article class="home-notice"><header class="home-entry-heading"><h3>${tx(n.title) || L('સૂચના', 'Notice')}</h3>${n.pinned ? `<span class="chip warn notice-pin">${icon('bell')} ${L('મહત્વની', 'Pinned')}</span>` : ''}${newChip(n)}</header>${homeDate(n.date)}${pre(n.body)}${safeUrl(n.link) ? `<p class="mb0">${link(n.link, L('વધુ માહિતી', 'More information'))}</p>` : ''}</article>`;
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
      <div class="home-event-list">${sortedEvents().slice(0, 3).map(homeEvent).join('') || `<p class="empty mb0">${CONTENT_STATE === 'ok' ? L('હજી કોઈ કાર્યક્રમ જાહેર થયો નથી.', 'No events have been posted yet.') : L('માહિતી ઉપલબ્ધ થતાં અહીં કાર્યક્રમો દેખાશે.', 'Events will appear here when information is available.')}</p>`}</div>
    </section>
  </div>
  ${T(C.about.intro).trim() ? `<section class="card home-about" aria-labelledby="home-about-title"><div class="home-section-head"><h2 id="home-about-title">${L('કૉલેજ વિશે', 'About the college')}</h2>${homeMore('about', L('વધુ વાંચો', 'Read more'))}</div>${pre(C.about.intro)}</section>` : ''}
  <section class="card tint home-contact" aria-labelledby="home-contact-title"><div class="home-section-head"><h2 id="home-contact-title">${L('સંપર્ક', 'Contact')}</h2>${homeMore('contact', L('સંપર્ક વિગતો', 'Contact details'))}</div>
    <div class="home-contact-content">${contactRows() ? `${contactRows()}${contactBtns()}` : `<p class="mb0">${L('વિગતો ટૂંક સમયમાં ઉમેરાશે; સત્તાવાર વેબસાઇટ જુઓ', 'details will be added soon; see the official website')} — ${OFF_LINK()}</p>`}</div>
  </section>
</div>`;
V.about = () => h1(L('કૉલેજ પરિચય', 'About the college')) +
  (T(C.about.intro).trim() ? card(L('પરિચય', 'Introduction'), pre(C.about.intro)) : '') +
  card(L('આચાર્યનો સંદેશ', 'Message from the Principal'), T(C.about.principalMsg).trim() ? pre(C.about.principalMsg) : SOON()) +
  `<div class="g2">${card(L('અમારો વારસો', 'Our heritage'), `<ul class="tl">${[[1908, 'આર. ડી. એજ્યુકેશન ટ્રસ્ટની સ્થાપના — સ્વ. શ્રી રાણાશીભાઈ દેવાપુજ (મોટી ખાખર)', 'R. D. Education Trust founded by Late Mr. Ranashibhai Devapuj of Moti Khakhar'], ['1930/31', 'આર.ડી. બોયઝ અને ગર્લ્સ હાઈસ્કૂલ', 'R.D. Boys and Girls High School'], [1967, 'સી.કે.એમ. ગર્લ્સ હાઈસ્કૂલ', 'C.K.M. Girls High School'], [1970, 'શેઠિયા બી.એડ. કૉલેજની સ્થાપના', 'The B.Ed college founded'], [1976, 'શેઠ એલ.એન. પી.ટી.સી. કૉલેજ', 'Sheth L.N. P.T.C. College'], [1988, 'પોતાની ઇમારતનું નિર્માણ', 'Own college building built'], [1990, 'ગુજરાત સરકાર તરફથી શ્રેષ્ઠતા માટે ₹૫૦,૦૦૦નો પુરસ્કાર', 'Gujarat Government awarded ₹50,000 for excellence']].map(([y, g, e]) => `<li class="done"><b>${y}</b> — ${L(g, e)}</li>`).join('')}</ul><p class="fine">${L('સ્ત્રોત: sdsbedcollege.org (પરિચય પાનું)', 'Source: sdsbedcollege.org (about page)')}</p>`)}
${card(L('દૃષ્ટિ · ધ્યેય · મૂલ્યો', 'Vision · Mission · Values'), `<p><b>${L('દૃષ્ટિ', 'Vision')}:</b> ${L('“ભાવિ શિક્ષકોને સશક્ત બનાવવા”', '“Empower Prospective Teachers”')}</p><p><b>${L('ધ્યેય', 'Mission')}:</b> ${L('“વર્ગખંડમાં વધુ અસરકારક શિક્ષણ માટે ટેકનોલોજી અપનાવવી અને ભાવિ શિક્ષકોને ભારતીય શાળા શિક્ષણના બદલાતા પરિદૃશ્ય તરફ દોરવા.”', '“Imbibe the technology for more effective classroom teaching and lead the prospective teachers to changing scenario of Indian School Education.”')}</p><p><b>${L('મૂલ્યો', 'Values')}:</b> ${L('“પ્રતિબદ્ધ, નિષ્ઠાવાન, ટેકનોલોજી-લક્ષી, નવીન, પારદર્શક, નૈતિક, લોકશાહી મૂલ્યોવાળા, વ્યાવસાયિક શિક્ષકો.”', '“committed, sincere, technology-oriented, innovative, transparent, ethical, democratic, professional teachers.”')}</p><p class="fine">${L('ઉપરોક્ત અવતરણો કૉલેજની સત્તાવાર વેબસાઇટના અંગ્રેજી લખાણનો ગુજરાતી અનુવાદ છે (sdsbedcollege.org).', 'Quotations above are from the college’s official website (sdsbedcollege.org).')}</p>`)}</div>
${card(L('ક્યાં છે', 'Where we are'), `<p class="pre">${icon('map')} ${tx(C.contact.address)}</p><p class="mb0"><a href="#/contact">${L('સંપર્ક વિગતો', 'Contact details')}</a></p>`)}
${card(L('માન્યતા', 'Recognition'), `<p class="mb0">${L('માન્યતા અને એક્રેડિટેશનની વિગતો માટે સત્તાવાર વેબસાઇટ જુઓ', 'For recognition and accreditation details see the official website')} — ${OFF_LINK()}</p>`)}`;
const METHODS = { A: [['ગુજરાતી', 'Gujarati'], ['સંસ્કૃત', 'Sanskrit'], ['હિન્દી', 'Hindi'], ['સામાજિક વિજ્ઞાન', 'Social Science']], B: [['અંગ્રેજી', 'English'], ['વિજ્ઞાન અને ટેકનોલોજી', 'Science & Technology'], ['ગણિત', 'Mathematics']] };
const mlist = g => METHODS[g].map(([a, b]) => L(a, b)).join(', ');
V.courses = () => h1(L('બી.એડ. અભ્યાસક્રમ', 'B.Ed programme')) + card(L('એક નજરે', 'At a glance'), `<ul><li>${L('બે વર્ષ (ચાર સેમેસ્ટર), પૂર્ણ સમય', 'Two years (four semesters), full time')}</li><li>${L('સંલગ્ન: ક્રાંતિગુરુ શ્યામજી કૃષ્ણ વર્મા કચ્છ યુનિવર્સિટી (KSKV), ભુજ', 'Affiliated to Krantiguru Shyamji Krishna Verma Kachchh University (KSKV), Bhuj')}</li><li>${L('પ્રવેશ ગુજરાત સરકારની કેન્દ્રીય પ્રવેશ પ્રક્રિયા દ્વારા', 'Admission through the Government of Gujarat central admission process')}</li><li>${L('અનુદાનિત (ગ્રાન્ટ-ઇન-એઇડ) કૉલેજ', 'Grant-in-aid college')}</li><li>${L('પ્રવેશ ક્ષમતા', 'Intake')}: <b>${esc(C.programme.intake)}</b> ${L('બેઠકો', 'seats')}</li></ul>`) +
  `<div class="g2">${card(L('પદ્ધતિ (શાળા) વિષયો', 'Method (school) subjects'), `<p><b>${L('જૂથ A', 'Group A')}:</b> ${mlist('A')}</p><p><b>${L('જૂથ B', 'Group B')}:</b> ${mlist('B')}</p><p class="small muted mb0">${L('તાલીમાર્થી પોતાના પદ્ધતિ વિષયો પસંદ કરે છે.', 'Trainees choose their methods.')}</p>`)}
  ${card(L('ફી અને નોંધો', 'Fees and notes'), (T(C.programme.fees).trim() ? `<h3>${L('ફી', 'Fees')}</h3>${pre(C.programme.fees)}` : '') + (T(C.programme.notes).trim() ? `<h3>${L('નોંધો', 'Notes')}</h3>${pre(C.programme.notes)}` : '') || SOON())}</div>`;
const ELIG_NOTE = () => L('(ચકાસો) — આ ફક્ત સામાન્ય માર્ગદર્શન છે; અંતિમ નિયમો પ્રવેશ સમિતિ/કચ્છ યુનિવર્સિટીના પ્રકાશન મુજબ.', '(verify) — general guidance only; final rules are as published by the admission committee / Kachchh University.');
V.admission = () => h1(L('પ્રવેશ માહિતી', 'Admission information')) +
  card(L('પ્રવેશ પ્રક્રિયા', 'Admission process'), `<p>${L('પ્રવેશ ગુજરાત સરકારની કેન્દ્રીય પ્રવેશ પ્રક્રિયા દ્વારા થાય છે. ચોક્કસ તારીખો, ફી અને પ્રક્રિયા માટે સત્તાવાર જાહેરાતો અને કૉલેજ ઓફિસનો સંપર્ક કરો.', 'Admission is through the Government of Gujarat central admission process. For exact dates, fees and procedure, see the official notifications and contact the college office.')}</p><p class="mb0"><a href="#/contact">${L('સંપર્ક', 'Contact')}</a> · ${OFF_LINK()}</p>`) +
  card(L('પાત્રતા તપાસક', 'Eligibility checker'), `<form data-form="elig" novalidate class="g2"><div>${fld('eq', L('લાયકાત', 'Qualification'), sel('eq', [['hum', L('બૅચલર/માસ્ટર — વિજ્ઞાન, સમાજ વિજ્ઞાન કે માનવવિદ્યા', 'Bachelor’s/Master’s — Science, Social Sciences or Humanities')], ['be', L('બી.ઈ./બી.ટેક. — વિજ્ઞાન/ગણિત વિશેષતા સાથે', 'BE/BTech — with Science or Maths specialisation')], ['oth', L('અન્ય', 'Other')]], 'hum'))}</div><div>${fld('ep', L('ટકા (%)', 'Percentage (%)'), '<input id="ep" name="ep" inputmode="decimal" placeholder="52">')}</div><div>${fld('ec', L('શ્રેણી', 'Category'), sel('ec', [['gen', L('સામાન્ય / અન્ય', 'General / other')], ['scst', L('અનુ.જાતિ / અનુ.જનજાતિ', 'SC / ST')]], 'gen'))}</div><div style="align-self:end"><button class="btn pri" type="submit">${L('તપાસો', 'Check')}</button></div></form><div id="eres" aria-live="polite" class="mt"></div><p class="fine">${ELIG_NOTE()}</p><p class="fine">${L('નિયમો: બૅચલર/માસ્ટરમાં ઓછામાં ઓછા ૫૦% (વિજ્ઞાન/સમાજ વિજ્ઞાન/માનવવિદ્યા) અથવા બી.ઈ./બી.ટેક. (વિજ્ઞાન/ગણિત) માં ૫૫%; અનુ.જાતિ/અનુ.જનજાતિ માટે ૫% છૂટ.', 'Rules used: at least 50% in a Bachelor’s and/or Master’s (Science / Social Sciences / Humanities) or 55% in BE/BTech (Science/Maths); 5% relaxation for SC/ST.')}</p>`);
FORMS.elig = (f, d) => {
  const p = parseFloat(toAscii(d.ep || '').replace(',', '.')); const r = $('#eres'); const e = $('#ep');
  if (isNaN(p) || p < 0 || p > 100) { e.setAttribute('aria-invalid', 'true'); r.innerHTML = `<div class="ferr">${L('૦–૧૦૦ વચ્ચેનો ટકા લખો.', 'Enter a percentage from 0 to 100.')}</div>`; return; } e.removeAttribute('aria-invalid');
  if (d.eq === 'oth') { r.innerHTML = `<div class="card warn mb0">${L('આ લાયકાત સામાન્ય નિયમોમાં નથી — પ્રવેશ સમિતિ/સત્તાવાર સાઇટ સાથે ખાતરી કરો.', 'This qualification is not in the general rules — confirm with the admission authority / official site.')}</div>`; return; }
  const need = (d.eq === 'be' ? 55 : 50) - (d.ec === 'scst' ? 5 : 0); const ok = p >= need;
  r.innerHTML = `<div class="card ${ok ? 'ok' : 'bad'} mb0"><b>${ok ? L('પ્રાથમિક રીતે પાત્ર', 'Likely eligible') : L('પાત્રતા ઓછી', 'Below the minimum')}</b> — ${L('જરૂરી ઓછામાં ઓછા', 'minimum required')} ${need}% · ${L('તમારા', 'yours')} ${p}%</div>`;
  r.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};
const AVATAR = '<svg viewBox="0 0 60 60" width="56" height="56" aria-hidden="true"><circle cx="30" cy="30" r="29" fill="#e8f1f1" stroke="#e58e26"/><circle cx="30" cy="23" r="9" fill="#0e5a62"/><path d="M12 52q18-26 36 0z" fill="#0e5a62"/></svg>';
V.faculty = () => h1(L('અધ્યાપકો', 'Faculty')) + (C.faculty.length ? `<div class="g2">${C.faculty.map(f => `<div class="card"><div class="fac">${AVATAR}<div><h3 style="margin:0">${tx(f.name)}</h3>${T(f.role).trim() ? `<p class="small muted mb0">${tx(f.role)}</p>` : ''}</div></div><div class="mt">${[[L('લાયકાત', 'Qualification'), f.qual], [L('વિષયો', 'Subjects'), f.subjects], [L('અનુભવ', 'Experience'), f.exp]].filter(r => T(r[1]).trim()).map(r => `<p class="small mb0"><b>${r[0]}:</b> <span class="pre">${tx(r[1])}</span></p>`).join('')}${pre(f.bio)}</div></div>`).join('')}</div>` : SOON());
V.facilities = () => h1(L('સુવિધાઓ', 'Facilities')) + `<div class="g3">${[['lib', 'ગ્રંથાલય', 'Library', '#e8f1f1'], ['lab', 'પ્રયોગશાળા', 'Laboratory', '#fdf1dc'], ['sem', 'સેમિનાર, વર્કશોપ અને કૉન્ફરન્સ હૉલ', 'Seminar, workshop and conference hall', '#e9edf8']].map(([k, g, e, bg]) => `<div class="tile">${sceneArt(k, bg)}<p><b>${L(g, e)}</b></p></div>`).join('')}</div><p class="small muted mt">${L('સુવિધાઓ સત્તાવાર વેબસાઇટ મુજબ; ચિત્રો સાંકેતિક છે, વાસ્તવિક ફોટા નથી.', 'Facilities as listed on the official site; illustrations are symbolic, not real photos.')}</p>`;
V.notices = () => h1(L('સૂચનાઓ', 'Notices')) + (C.notices.length ? sortedNotices().map(noticeCard).join('') : SOON());
V.events = () => h1(L('કાર્યક્રમો', 'Events')) + (C.events.length ? sortedEvents().map(e => card(tx(e.title), `${fmtDate(e.date) ? `<p class="small muted">${esc(fmtDate(e.date))}</p>` : ''}${pre(e.body) || ''}`)).join('') : SOON());
V.results = () => h1(L('પરિણામ', 'Results')) + (C.results.length ? C.results.map(r => card(esc(r.year), pre(r.text) || '')).join('') : SOON());
V.links = () => h1(L('ઉપયોગી કડીઓ', 'Useful links')) + `<p>${L('સત્તાવાર વેબસાઇટ', 'Official website')}: <a href="${OFFICIAL}" target="_blank" rel="noopener noreferrer">${OFFICIAL}</a></p>` + (C.links.length ? `<ul>${C.links.map(l => `<li>${link(l.url, T(l.label) || l.url)}</li>`).join('')}</ul>` : SOON());
V.contact = () => h1(L('સંપર્ક', 'Contact')) +
  card(L('કૉલેજનું સરનામું અને સંપર્ક', 'Address and contact'), contactBtns() + contactRows() + (String(C.contact.phone).trim() || String(C.contact.email).trim() ? '' : `<p class="small muted mb0">${L('ફોન અને ઇમેઇલ ટૂંક સમયમાં ઉમેરાશે; સત્તાવાર વેબસાઇટ જુઓ', 'Phone and email will be added soon; see the official website')} — ${OFF_LINK()}</p>`)) +
  `<div class="g2">${card(L('પૂછપરછ', 'Enquiries'), `<p class="mb0">${L('પ્રવેશ અને અન્ય પૂછપરછ માટે કૉલેજ ઓફિસનો સંપર્ક કરો.', 'For admission and other enquiries, please contact the college office.')}</p>`)}
  ${card(L('ફરિયાદ', 'Grievances'), `<p class="mb0">${L('કોઈ ફરિયાદ કે સૂચન માટે કૉલેજ ઓફિસનો સંપર્ક કરો.', 'For any grievance or suggestion, please contact the college office.')}</p>`)}</div>`;
