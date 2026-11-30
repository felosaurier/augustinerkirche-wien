/* ============================================================
   Augustinerkirche Wien — admin-zugaenge.js
   Zugaenge zur Verwaltung pflegen (admin/zugaenge.html), Quelle
   ist admin/zugaenge.json. Zugang anlegen, Namen oder Passwort
   aendern, Zugang entfernen. Passwoerter werden nur als PBKDF2-
   Pruefsumme gespeichert (siehe js/admin/admin.js). Eine Redaktion bekommt
   Rechte: welche Bereiche und welche einzelnen Runden sie bearbeiten darf.
   Benoetigt js/gemeinsam/hochaemter-data.js und js/admin/admin.js.
   ============================================================ */
(function () {
  'use strict';

  const A = window.Admin;
  const { HD, $, esc, icon } = A;

  let accounts = [];
  let runden = [];      /* {id, titel} aus data/runden.json fuer die Auswahl der Rechte */
  let editIndex = -1;   /* -1 = neuer Zugang */
  let snap = '';
  let shownRole = 'redaktion';   /* zuletzt bestaetigte Rolle im Fenster */
  let devOk = false;             /* Entwickler-Code in diesem Fenster eingegeben */

  const me = () => (A.session() || {}).benutzer;
  const ROLES = { entwickler: 'Entwickler', admin: 'Admin', redaktion: 'Redaktion' };
  const role = () => (document.querySelector('input[name="rolle"]:checked') || {}).value || 'redaktion';
  /* Admins zaehlen samt Entwicklern (die duerfen alles, was ein Admin darf) */
  const admins = (list) => list.filter((a) => A.adminRole(a));
  /* Einen Entwickler-Zugang aendert oder entfernt nur ein Entwickler */
  const locked = (acc) => !!acc && A.roleOf(acc) === 'entwickler' && !A.isDev();
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  function initials(name) {
    const parts = String(name || '?').trim().split(/\s+/);
    return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }
  const deDate = (iso) => (HD.isoDate(iso) ? iso.split('-').reverse().join('.') : '');

  /* ---------- Rechte ---------- */
  async function loadRunden() {
    try {
      runden = ((await A.readJSON('data/runden.json')).runden || []).map((r) => ({ id: r.id, titel: r.titel }));
    } catch {
      runden = [];
    }
  }
  /* Ausgewaehlte Rechte eines Zugangs; Redaktion ohne Angabe darf (noch) alles */
  function rightsSel(acc) {
    const sel = { bereiche: new Set(), runden: new Set() };
    if (!acc || A.adminRole(acc)) return sel;
    if (!acc.rechte) {
      A.AREAS.forEach((a) => sel.bereiche.add(a.key));
      sel.bereiche.add(A.RUNDEN_KEY);
      return sel;
    }
    (acc.rechte.bereiche || []).forEach((k) => sel.bereiche.add(k));
    (acc.rechte.runden || []).forEach((k) => sel.runden.add(k));
    return sel;
  }
  function rightsHTML(sel) {
    let n = 0;
    /* entry: Eintrag der Seitenleiste, unter dem die Seite als Reiter steht */
    const box = (name, value, label, checked, group = '', entry = '') =>
      `<label class="adm-check"><input type="checkbox" name="${name}" value="${esc(value)}"${group ? ` data-gruppe="${esc(group)}"` : ''}${n++ === 0 ? ' id="zg-recht-first"' : ''}${checked ? ' checked' : ''}/>` +
        (entry ? `<span class="zg-rg-lbl">${esc(label)}<small>in „${esc(entry)}“</small></span>` : esc(label)) + '</label>';
    /* Gruppen in der Reihenfolge der Seitenleiste (so stehen sie in A.AREAS) */
    const groups = [...new Set(A.AREAS.map((a) => a.group))];
    const allRunden = sel.bereiche.has(A.RUNDEN_KEY);
    /* Je Gruppe ein Kaestchen fuer alle Bereiche darin (Kirchenmusik ganz statt jeden einzeln) */
    return groups.map((g) => {
      const areas = A.AREAS.filter((a) => a.group === g);
      const on = areas.filter((a) => sel.bereiche.has(a.key)).length;
      return '<div class="zg-rg">' +
        `<label class="adm-check zg-rg-all"><input type="checkbox" data-alle="${esc(g)}"${on === areas.length ? ' checked' : ''}/>` +
          `<span class="zg-rg-title">${esc(g)}</span><span class="zg-rg-sub">ganzer Bereich</span></label>` +
        `<div class="zg-rg-grid">${areas.map((a) => box('recht', a.key, a.label, sel.bereiche.has(a.key), g, a.entry)).join('')}</div></div>`;
    }).join('') +
      '<div class="zg-rg"><h3 class="zg-rg-title">Runden</h3>' +
        box('recht', A.RUNDEN_KEY, 'Alle Runden', allRunden) +
        '<p class="adm-hint zg-rg-hint">Auch neue Runden anlegen, löschen und die Reihenfolge ändern.</p>' +
        '<fieldset class="zg-runden"' + (allRunden ? ' disabled' : '') + '><legend>Oder nur diese Runden bearbeiten</legend>' +
          (runden.length
            ? '<div class="zg-rg-grid">' + runden.map((r) => box('runde', r.id, r.titel, sel.runden.has(r.id))).join('') + '</div>'
            : '<p class="adm-muted">Die Runden konnten nicht geladen werden.</p>') +
        '</fieldset>' +
      '</div>';
  }
  function collectRights() {
    const checked = (name) => Array.from(document.querySelectorAll(`#zg-rights input[name="${name}"]:checked`), (i) => i.value);
    const bereiche = checked('recht');
    const out = { bereiche, runden: bereiche.includes(A.RUNDEN_KEY) ? [] : checked('runde') };
    if ($('zg-freigabe').checked) out.freigabe = true;
    return out;
  }
  function syncRights() {
    /* Gruppen-Kaestchen: an, wenn alle darin an sind; halb, wenn nur manche */
    for (const g of document.querySelectorAll('#zg-rights input[data-alle]')) {
      const items = [...document.querySelectorAll('#zg-rights input[name="recht"][data-gruppe]')].filter((i) => i.dataset.gruppe === g.dataset.alle);
      const on = items.filter((i) => i.checked).length;
      g.checked = on === items.length && on > 0;
      g.indeterminate = on > 0 && on < items.length;
    }
    const all = document.querySelector('#zg-rights input[value="runden"]');
    const set = document.querySelector('#zg-rights .zg-runden');
    if (all && set) set.disabled = all.checked;
    $('zg-rights-fs').hidden = role() !== 'redaktion';
  }
  function setAllRights(on) {
    document.querySelectorAll('#zg-rights input[type="checkbox"]').forEach((i) => { i.checked = on; });
    syncRights();
  }
  /* Kurzfassung fuer die Liste: was darf dieser Zugang bearbeiten? */
  function rightsSummary(acc) {
    if (A.roleOf(acc) === 'entwickler') return 'Darf alles, Zugänge verwalten und Mitteilungen an die Verwaltung schreiben';
    if (A.roleOf(acc) === 'admin') return 'Darf alles und Zugänge verwalten';
    const sel = rightsSel(acc);
    if (!acc.rechte) return 'Darf alles bearbeiten';
    const labels = A.AREAS.filter((a) => sel.bereiche.has(a.key)).map((a) => a.label.replace(/ \(.*\)$/, ''));
    if (sel.bereiche.has(A.RUNDEN_KEY)) labels.push('alle Runden');
    else if (sel.runden.size) {
      const names = runden.filter((r) => sel.runden.has(r.id)).map((r) => r.titel);
      labels.push(names.length === 1 ? `Runde ${names[0]}` : names.length && names.length <= 3 ? `Runden ${names.join(', ')}` : plural(sel.runden.size, 'Runde', 'Runden'));
    }
    const approval = acc.rechte.freigabe ? ' · Neuigkeiten nur als Entwurf (Freigabe durch Admin)' : '';
    return (labels.length ? `Darf bearbeiten: ${labels.join(', ')}` : 'Darf noch nichts bearbeiten') + approval;
  }

  async function load() {
    try {
      accounts = A.parseAccounts(await A.readText(A.ACCOUNTS));
    } catch (e) {
      A.markUnreadable(A.ACCOUNTS);   /* sonst koennte ein neuer Zugang die Datei mit allen anderen ueberschreiben */
      $('zg-list').innerHTML = `<div class="adm-alert">${icon('alert')}<div>Die Zugänge konnten nicht geladen werden (${esc(e.message)}). Es wird nichts gespeichert, bevor das behoben ist.</div></div>`;
      return;
    }
    await loadRunden();
    render();
  }

  function render() {
    const self = me();
    $('zg-list').innerHTML = `<h2 class="adm-group-title">${plural(accounts.length, 'Zugang', 'Zugänge')}</h2>` +
      '<ul class="adm-rows">' + accounts.map((a, i) =>
        `<li class="adm-row" data-key="${esc(a.benutzer)}">` +
          `<button type="button" class="adm-row-open adm-acc" data-act="edit" data-i="${i}">` +
            `<span class="adm-avatar" aria-hidden="true">${esc(initials(a.name))}</span>` +
            '<span class="adm-row-body">' +
              `<span class="adm-row-title">${esc(a.name)}${a.benutzer === self ? ' <span class="adm-badge">Du</span>' : ''}` +
                ` <span class="adm-badge${A.adminRole(a) ? ' on' : ''}">${ROLES[A.roleOf(a)]}</span></span>` +
              `<span class="adm-row-meta">Benutzername <code>${esc(a.benutzer)}</code>${a.angelegt ? ` · angelegt am ${esc(deDate(a.angelegt))}` : ''}</span>` +
              `<span class="adm-row-meta">${esc(rightsSummary(a))}</span>` +
            '</span><span></span>' +
          '</button>' +
          '<div class="adm-row-actions">' +
            (locked(a)
              ? `<span class="adm-muted">${icon('lock')} Nur ein Entwickler kann diesen Zugang ändern</span>`
              : `<button type="button" class="adm-act" data-act="edit" data-i="${i}" aria-label="Name oder Passwort ändern: ${esc(a.name)}">${icon('key')}Passwort ändern</button>` +
                `<button type="button" class="adm-act danger" data-act="del" data-i="${i}" aria-label="Zugang entfernen: ${esc(a.name)}">${icon('trash')}Entfernen</button>`) +
          '</div></li>'
      ).join('') + '</ul>';
  }

  function flash(key) {
    const row = document.querySelector(`.adm-row[data-key="${CSS.escape(key)}"]`);
    if (!row) return;
    row.classList.remove('flash');
    void row.offsetWidth;
    row.classList.add('flash');
    row.querySelector('.adm-row-open').focus({ preventScroll: true });
  }

  /* ---------- Fenster ---------- */
  function hidePasswords() {
    for (const id of ['f-pw', 'f-pw2']) $(id).type = 'password';
    const t = document.querySelector('#zg-form .adm-pw-toggle');
    t.setAttribute('aria-pressed', 'false');
    t.setAttribute('aria-label', 'Passwort anzeigen');
    t.innerHTML = icon('eye');
  }
  const updateMeter = () => { $('f-pw-meter').dataset.level = String(A.pwLevel($('f-pw').value)); };

  function openEditor(i) {
    const acc = i >= 0 ? accounts[i] : null;
    if (locked(acc)) {
      A.toast('Diesen Zugang kann nur ein Entwickler ändern.', 'err');
      return;
    }
    editIndex = i;
    const form = $('zg-form');
    form.reset();
    A.clearErrors(form);
    hidePasswords();
    $('f-name').value = acc ? acc.name : '';
    $('f-user').value = acc ? acc.benutzer : '';
    document.querySelector(`input[name="rolle"][value="${acc ? A.roleOf(acc) : 'redaktion'}"]`).checked = true;
    /* Der letzte Admin kann nicht zur Redaktion werden */
    const lastAdmin = acc && A.adminRole(acc) && admins(accounts).length === 1;
    shownRole = acc ? A.roleOf(acc) : 'redaktion';
    devOk = false;
    document.querySelector('input[name="rolle"][value="redaktion"]').disabled = lastAdmin;
    $('zg-rights').innerHTML = rightsHTML(rightsSel(acc));
    $('zg-freigabe').checked = !!(acc && acc.rechte && acc.rechte.freigabe);
    syncRights();
    $('zg-role-hint').textContent = lastAdmin ? 'Das ist der einzige Admin. Lege zuerst einen weiteren Admin an, bevor du diese Rolle änderst.' : '';
    $('f-user').readOnly = !!acc;
    delete $('f-user').dataset.touched;
    $('f-user-req').hidden = !!acc;
    $('f-user-hint').innerHTML = acc ? 'Der Benutzername bleibt gleich.' : 'Kleinbuchstaben, ohne Leerzeichen, z. B. <code>maria</code>.';
    $('zg-pw-legend').textContent = acc ? 'Neues Passwort' : 'Passwort';
    $('f-pw-label').textContent = acc ? 'Neues Passwort' : 'Passwort';
    $('f-pw-hint').textContent = acc ? `Leer lassen, um das bisherige Passwort zu behalten. Sonst mindestens ${A.MIN_PW} Zeichen.` : `Mindestens ${A.MIN_PW} Zeichen, am besten ein Satz oder der Vorschlag.`;
    updateMeter();
    $('zg-dlg-tag').textContent = acc ? (acc.benutzer === me() ? 'Dein Zugang' : 'Zugang bearbeiten') : 'Neuer Zugang';
    $('zg-dlg-title').textContent = acc ? acc.name : 'Zugang anlegen';
    $('zg-delete').hidden = !acc;
    A.openDialog($('zg-dlg'), { isDirty: () => A.snapshot(form) !== snap });
    snap = A.snapshot(form);
  }

  async function save(ev) {
    ev.preventDefault();
    const form = $('zg-form');
    const old = editIndex >= 0 ? accounts[editIndex] : null;
    const name = $('f-name').value.replace(/\s+/g, ' ').trim();
    const user = A.normUser($('f-user').value);
    const pw = $('f-pw').value;
    const errors = [];
    if (!name) errors.push([$('f-name'), 'Bitte den Namen eintragen.']);
    if (!old) {
      if (!/^[a-z0-9._-]{2,30}$/.test(user)) errors.push([$('f-user'), 'Benutzername: 2 bis 30 Zeichen, nur Kleinbuchstaben, Ziffern, Punkt oder Bindestrich.']);
      else if (accounts.some((a) => a.benutzer === user)) errors.push([$('f-user'), `Den Benutzernamen „${user}“ gibt es schon.`]);
    }
    if (role() === 'entwickler' && !(old && A.roleOf(old) === 'entwickler') && !devOk) {
      errors.push([$('zg-role-first'), 'Für die Rolle Entwickler bitte zuerst den Entwickler-Code eingeben (Rolle noch einmal antippen).']);
    }
    const rechte = role() === 'redaktion' ? collectRights() : null;
    if (rechte && !rechte.bereiche.length && !rechte.runden.length) {
      errors.push([$('zg-recht-first'), 'Bitte mindestens einen Bereich oder eine Runde auswählen, sonst kann die Person nichts bearbeiten.']);
    }
    if (!old || pw) {
      const pwBad = A.pwProblem(pw, old ? old.benutzer : user);
      if (pwBad) errors.push([$('f-pw'), pwBad]);
      if ($('f-pw2').value !== pw) errors.push([$('f-pw2'), 'Die beiden Passwörter stimmen nicht überein.']);
    }
    if (errors.length) {
      A.showErrors(form, errors);
      return;
    }
    if (!A.cryptoReady()) {
      A.toast('Dafür braucht es eine sichere Verbindung (https oder localhost).', 'err');
      return;
    }

    const btn = $('zg-save');
    btn.disabled = true;
    try {
      const next = accounts.slice();
      let acc;
      if (!old) {
        acc = await A.makeAccount({ benutzer: user, name, passwort: pw, rolle: role(), rechte });
        next.push(acc);
      } else {
        if (pw) {
          acc = { ...(await A.makeAccount({ benutzer: old.benutzer, name, passwort: pw, rolle: role(), rechte })), angelegt: old.angelegt };
        } else {
          acc = { ...old, name, rolle: role() };
          if (rechte) acc.rechte = rechte;
          else delete acc.rechte;
        }
        next[editIndex] = acc;
      }
      const direct = await A.saveFile(A.ACCOUNTS, A.accountsJSON(next));
      accounts = next;
      /* Eigener Zugang: Sitzung auf den neuen Stand bringen, sonst gilt sie als ungueltig */
      if (acc.benutzer === me() && direct) {
        A.startSession(acc);
        const nameEl = document.querySelector('.adm-user-name');
        if (nameEl) nameEl.textContent = acc.name;
        const avatar = document.querySelector('.adm-top .adm-avatar');
        if (avatar) avatar.textContent = initials(acc.name);
      }
      $('zg-dlg').close();
      render();
      flash(acc.benutzer);
      const what = !old ? `Zugang „${acc.benutzer}“ angelegt (${ROLES[A.roleOf(acc)]})` : pw ? `Passwort für „${acc.benutzer}“ geändert` : `Zugang „${acc.benutzer}“ geändert`;
      /* Eigene Rolle zur Redaktion geaendert: Zugaenge sind dann nicht mehr erlaubt */
      if (acc.benutzer === me() && direct && !A.adminRole(acc)) setTimeout(() => location.replace('uebersicht.html'), 1500);
      A.toast(direct ? `${what}.` : `${what}. Bitte unten die Datei herunterladen.`);
      A.log(what);
    } catch (err) {
      A.toast(`Speichern nicht möglich: ${err.message}`, 'err');
    } finally {
      btn.disabled = false;
    }
  }

  async function remove(i) {
    const acc = accounts[i];
    if (accounts.length === 1) {
      A.toast('Der letzte Zugang kann nicht entfernt werden, sonst könnte sich niemand mehr anmelden.', 'err');
      return false;
    }
    if (locked(acc)) {
      A.toast('Diesen Zugang kann nur ein Entwickler entfernen.', 'err');
      return false;
    }
    if (A.adminRole(acc) && admins(accounts).length === 1) {
      A.toast('Das ist der einzige Admin. Lege zuerst einen weiteren Admin an.', 'err');
      return false;
    }
    const self = acc.benutzer === me();
    const ok = await A.confirmBox({
      title: 'Zugang entfernen?',
      html: `<strong>${esc(acc.name)}</strong> (<code>${esc(acc.benutzer)}</code>) kann sich danach nicht mehr anmelden.` +
        (self ? '<br><br><strong>Das ist dein eigener Zugang.</strong> Du wirst danach abgemeldet.' : ''),
      ok: 'Entfernen', danger: true
    });
    if (!ok) return false;
    try {
      const next = accounts.filter((a) => a !== acc);
      const direct = await A.saveFile(A.ACCOUNTS, A.accountsJSON(next));
      accounts = next;
      render();
      A.toast(direct ? `Zugang „${acc.benutzer}“ entfernt.` : 'Entfernt. Bitte unten die Datei herunterladen.');
      A.log(`Zugang „${acc.benutzer}“ entfernt`);
      if (self && direct) setTimeout(() => A.logout('abgemeldet'), 1500);
      return true;
    } catch (err) {
      A.toast(`Entfernen nicht möglich: ${err.message}`, 'err');
      return false;
    }
  }

  /* ---------- Entwickler-Code ----------
     Die Rolle Entwickler laesst sich nur mit dem Entwickler-Code vergeben:
     beim Antippen der Rolle kommt ein Fenster, das ihn abfragt. */
  async function askDevCode() {
    if (!A.cryptoReady()) {
      A.toast('Dafür braucht es eine sichere Verbindung (https oder localhost).', 'err');
      return false;
    }
    const code = await A.passwordBox({
      title: 'Entwickler-Code',
      html: 'Die Rolle <strong>Entwickler</strong> lässt sich nur mit dem Entwickler-Code vergeben.',
      label: 'Code', ok: 'Freischalten', numeric: true,
      verify: async (v) => (await A.checkDevCode(v) ? '' : 'Der Code stimmt nicht.')
    });
    return !!code;
  }
  async function onRoleChange() {
    const r = role();
    const acc = editIndex >= 0 ? accounts[editIndex] : null;
    if (r === 'entwickler' && !devOk && !(acc && A.roleOf(acc) === 'entwickler')) {
      if (await askDevCode()) {
        devOk = true;
      } else {
        const back = document.querySelector(`input[name="rolle"][value="${shownRole}"]`);
        back.checked = true;
        syncRights();
        back.focus();
        return;
      }
    }
    shownRole = r;
  }

  /* ---------- Start ---------- */
  A.start(async () => {
    $('zg-new').addEventListener('click', () => openEditor(-1));
    $('zg-form').addEventListener('submit', save);
    $('zg-form').addEventListener('change', (ev) => {
      if (ev.target.dataset.alle) {
        for (const i of document.querySelectorAll('#zg-rights input[name="recht"][data-gruppe]')) {
          if (i.dataset.gruppe === ev.target.dataset.alle) i.checked = ev.target.checked;
        }
      }
      if (ev.target.name === 'rolle' || ev.target.name === 'recht' || ev.target.dataset.alle) syncRights();
      if (ev.target.name === 'rolle') onRoleChange();
    });
    $('zg-rights-all').addEventListener('click', () => setAllRights(true));
    $('zg-rights-none').addEventListener('click', () => setAllRights(false));
    $('f-pw').addEventListener('input', updateMeter);
    $('zg-suggest').addEventListener('click', () => {
      const pw = A.suggestPassword();
      for (const id of ['f-pw', 'f-pw2']) {
        $(id).value = pw;
        $(id).type = 'text';
        A.setError($(id), '');
      }
      const t = document.querySelector('#zg-form .adm-pw-toggle');
      t.setAttribute('aria-pressed', 'true');
      t.setAttribute('aria-label', 'Passwort verbergen');
      t.innerHTML = icon('eyeOff');
      updateMeter();
      A.toast('Passwort eingesetzt. Bitte der Person sicher weitergeben.');
    });
    /* Benutzername aus dem Vornamen vorschlagen, bis er selbst geaendert wird */
    $('f-name').addEventListener('input', () => {
      const u = $('f-user');
      if (u.readOnly || u.dataset.touched) return;
      u.value = HD.slug($('f-name').value.trim().split(/\s+/)[0] || '', 30).replace(/-/g, '');
    });
    $('f-user').addEventListener('input', (ev) => { ev.target.dataset.touched = '1'; });
    $('zg-delete').addEventListener('click', async () => {
      if (editIndex >= 0 && await remove(editIndex)) $('zg-dlg').close();
    });
    $('zg-list').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-act]');
      if (!b) return;
      const i = Number(b.dataset.i);
      if (b.dataset.act === 'edit') openEditor(i);
      if (b.dataset.act === 'del') remove(i);
    });
    A.guard(() => $('zg-dlg').open && A.snapshot($('zg-form')) !== snap);
    A.folder.on((state) => { if (state === 'ok') load(); });

    await load();
    if (new URLSearchParams(location.search).has('neu')) {
      openEditor(-1);
      history.replaceState(null, '', location.pathname);
    }
  });
})();
