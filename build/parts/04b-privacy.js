/* ===== PRIVACY: access matrix, can(), masking, audit, consent ===== */
/* F full · O own · M masked · R masked + audited reveal · A aggregates only · - none */
const ACCESS = {
  phone: { student: 'O', faculty: 'M', mentor: 'M', principal: 'R', office: 'R' }, cat: { student: 'O', principal: 'F', office: 'F', trustee: 'A' },
  marks: { student: 'O', faculty: 'F', principal: 'F', trustee: 'A' }, fees: { student: 'O', principal: 'A', office: 'F', trustee: 'A' },
  att: { student: 'O', faculty: 'F', principal: 'F', trustee: 'A', office: 'A' }, enq: { visitor: 'O', office: 'F', principal: 'F', trustee: 'A' },
  audit: { principal: 'F' }, enrol: { student: 'O', office: 'F', principal: 'F', faculty: 'M' }, schol: { office: 'F', principal: 'A', trustee: 'A' }
};
const level = (role, f) => (ACCESS[f] && ACCESS[f][role]) || '-';
function can(role, f, rec) {
  const l = level(role, f); if (l === '-') return false; if (l === 'A') return rec == null; if (l === 'O') return rec == null ? true : (rec.studentId || rec.id) === ME[role];
  return true;
}
const canMe = (f, rec) => can(SES.role, f, rec);
const maskPhone = p => '×××××-×' + toAscii(p).replace(/\D/g, '').slice(-4);
let rvSeq = 0;
function phoneHtml(phone, sid) {
  const l = level(SES.role, 'phone'); if (l === '-' || !phone) return '—';
  if (l === 'O') return sid === ME.student ? esc(phone) : maskPhone(phone);
  if (l === 'F') return esc(phone);
  if (l === 'R') { const id = 'rv' + (++rvSeq); return `<span id="${id}">${maskPhone(phone)}</span> <button class="linkbtn xs" data-act="reveal" data-p="${esc(phone)}" data-sid="${esc(sid || '')}" data-target="${id}">${L('બતાવો', 'Reveal')}</button>`; }
  return maskPhone(phone);
}
ACT.reveal = el => { const t = $('#' + el.dataset.target); if (!t) return; audit('reveal', 'phone', el.dataset.sid, L('ફોન નંબર બતાવ્યો', 'Phone revealed')); save(); t.textContent = el.dataset.p; el.hidden = true; toast(L('પૂરો નંબર ૩૦ સેકન્ડ દેખાશે — ઑડિટમાં નોંધાયું', 'Full number shown for 30 s — logged in audit')); setTimeout(() => { if (t.isConnected) { t.textContent = maskPhone(el.dataset.p); el.hidden = false; } }, 30000); };
function audit(action, entity, recordId, note) {
  S.counters.aud++; S.audit.unshift({ id: 'A' + S.counters.aud, at: nowISO(), role: SES.role, userId: ME[SES.role], action, entity: entity || '', recordId: recordId || '', note: note || '' });
  if (S.audit.length > 400) S.audit.length = 400;
}
function notify(to, gu, en) { S.counters.ntf++; S.notifs.unshift({ id: 'NT' + S.counters.ntf, to, gu, en, at: nowISO(), read: false }); if (S.notifs.length > 100) S.notifs.length = 100; }
const myNotifs = () => S.notifs.filter(n => n.to === SES.role || n.to === ME[SES.role]);
/* consent (trainee-controlled) */
const consentOf = sid => (S.consent[sid] = S.consent[sid] || { mentor: false, gallery: false, video: false });
CHG.consent = el => { const c = consentOf(ME.student); c[el.dataset.k] = el.checked; audit('consent', 'trainee', ME.student, el.dataset.k + '=' + el.checked); save(); toast(L('સંમતિ સાચવી', 'Consent saved'), 'ok'); };
const stu = id => S.students.find(s => s.id === id);
const fac = id => S.faculty.find(s => s.id === id) || S.mentors.find(s => s.id === id);
const sch = id => S.schools.find(s => s.id === id);
const mySchool = () => (S.mentors.find(m => m.id === ME.mentor) || {}).school;
