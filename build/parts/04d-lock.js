/* ===== staff idle lock (demo PIN 1234) ===== */
const LOCK = { locked: false, hash: '', last: Date.now(), err: '' };
function touchActive() { LOCK.last = Date.now(); }
function lockScreen() {
  return `<div class="lockov" role="dialog" aria-modal="true" aria-labelledby="lk-h"><div class="lockcard">${monogram(56)}<h1 id="lk-h">${icon('lock')} ${L('સ્ક્રીન લૉક છે', 'Screen locked')}</h1><p class="small muted">${L('ડેમો PIN: ૧૨૩૪', 'Demo PIN: 1234')}</p>
  <form data-form="unlock" novalidate><div class="f"><label for="lk-pin">PIN</label><input id="lk-pin" name="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8"><div id="lk-err" class="ferr" aria-live="assertive">${esc(LOCK.err)}</div></div><button class="btn pri block" type="submit">${L('ખોલો', 'Unlock')}</button></form>
  <button class="btn ghost block mt" data-act="logout">${L('બહાર નીકળો', 'Sign out')}</button></div></div>`;
}
FORMS.unlock = (f, d) => { if (toAscii(d.pin || '').replace(/\D/g, '') !== '1234') { LOCK.err = L('PIN ખોટો છે', 'Wrong PIN'); $('#lk-err').textContent = LOCK.err; $('#lk-pin').value = ''; $('#lk-pin').setAttribute('aria-invalid', 'true'); return; } LOCK.locked = false; LOCK.err = ''; touchActive(); audit('unlock', 'session', ME[SES.role]); save(); if (LOCK.hash) location.hash = LOCK.hash; render(); };
ACT.lockNow = () => { LOCK.locked = true; LOCK.hash = location.hash || '#/'; audit('lock', 'session', ME[SES.role]); save(); render(); };
ACT.logout = () => { LOCK.locked = false; SES.role = 'visitor'; saveSession(); closeDlg(); go(''); render(); };
const renderUnlocked = render;
render = function () {
  if (LOCK.locked && isStaff()) { document.body.dataset.role = SES.role; renderHeader(); $('#side').innerHTML = ''; renderFoot(); $('#main').innerHTML = lockScreen(); if (window.I18N) I18N.sync(); const i = $('#lk-pin'); if (i) setTimeout(() => i.focus(), 0); return; }
  renderUnlocked();
};
const setRoleRaw = ACT.setRole;
ACT.setRole = el => { const to = el.dataset.role; if (isStaff(to) && !isStaff(SES.role) && (Date.now() - (SES.lastStaff || 0) > 5 * 60000) && !(SES.tour && SES.tour.active)) { LOCK.locked = true; LOCK.hash = '#/' + ROLES[to].home; } if (isStaff(to)) SES.lastStaff = Date.now(); setRoleRaw(el); };
function lockBoot() { ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, touchActive, { passive: true, capture: true })); setInterval(() => { if (isStaff() && !LOCK.locked && !(SES.tour && SES.tour.active) && Date.now() - LOCK.last > 5 * 60000) { LOCK.locked = true; LOCK.hash = location.hash; render(); } }, 5000); }
