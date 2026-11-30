/* ============================================================
   Augustinerkirche Wien — aspersdorf-kalender.js
   Kalender der Pfarre Aspersdorf (pages/aspersdorf.html → Wochenkalender):
   genau wie der Kalender der Augustinerkirche (pages/kalender.html, kalender.js und woche.js),
   umschaltbar zwischen Wochenüberblick (Sonntag bis Sonntag, mit Filter nach Wochentag)
   und Monat (Monatsblatt mit Punkten, Filter nach Gruppe, Termine nach Tagen).
   Gleiche Darstellung der Tage (KalenderDaten.dayHTML): Tag, Kirchenjahr, Uhrzeit,
   Bezeichnung, Hinweis; ausgefallene Gottesdienste durchgestrichen. Heilige und Gedenktage
   aus dem Heiligenkalender. Termine aus js/gemeinsam/aspersdorf-daten.js
   (data/aspersdorf-gottesdienste.json).
   Woche: vier zurueck, ein Jahr voraus; Monat: zwei zurueck, zwoelf voraus.
   ============================================================ */
(function () {
  'use strict';

  const HD = window.HochamtData;
  const KD = window.KalenderDaten;
  const AD = window.AspersdorfDaten;
  const root = document.getElementById('asp-kal');
  if (!HD || !KD || !AD || !root) return;

  const { MONTHS, pad } = HD;
  const { GROUPS, groupName } = KD;
  const base = root.dataset.base || '';
  const DAY_KEYS = ['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];   /* Sonntag bis Sonntag */
  const addDays = (dt, n) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n);
  const isoOf = AD.isoOf;
  const today0 = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  /* Woche von Sonntag bis Sonntag, benannt nach dem Montag dazwischen; am Sonntag beginnt die neue */
  const isoMonday = (dt) => addDays(dt, -((dt.getDay() + 6) % 7));
  const mondayOf = (dt) => isoMonday(dt.getDay() === 0 ? addDays(dt, 1) : dt);
  const firstOf = (dt) => new Date(dt.getFullYear(), dt.getMonth(), 1);
  const monthKey = (m) => `${m.getFullYear()}-${pad(m.getMonth() + 1)}`;

  let data = null;
  let heilige = null;
  let view = location.hash === '#monat' ? 'monat' : 'woche';
  let monday = mondayOf(today0());
  let month = firstOf(today0());
  let day = 'alle';               /* Woche: Filter nach Wochentag */
  const filter = new Set();       /* Monat: leer = alle Gruppen */
  let showPast = false;           /* Monat: vergangene Tage aufgeklappt? */

  const wk = root.querySelector('#asp-woche');
  const cal = root.querySelector('#asp-cal');

  function weekNo(mon) {
    const thu = addDays(mon, 3);
    return 1 + Math.round((thu - isoMonday(new Date(thu.getFullYear(), 0, 4))) / 604800000);
  }
  function weekText(mon) {
    const a = addDays(mon, -1);
    const b = addDays(mon, 6);
    return a.getMonth() === b.getMonth()
      ? `${a.getDate()}.–${b.getDate()}. ${MONTHS[b.getMonth()]} ${b.getFullYear()}`
      : `${a.getDate()}. ${MONTHS[a.getMonth()]} – ${b.getDate()}. ${MONTHS[b.getMonth()]} ${b.getFullYear()}`;
  }

  const dayOpts = (extra) => Object.assign({ base, heiligen: heilige || { tage: {} } }, extra);

  /* ---------- Woche ---------- */
  function renderWeek() {
    const t = today0();
    const todayIso = isoOf(t);
    const thisMon = mondayOf(t);
    const from = isoOf(addDays(monday, -1));
    const to = isoOf(addDays(monday, 6));
    const diff = Math.round((monday - thisMon) / 604800000);
    const rel = { 0: 'Diese Woche', 1: 'Nächste Woche', '-1': 'Letzte Woche' }[diff] || '';
    wk.querySelector('.wk-range').innerHTML = `KW ${weekNo(monday)} · ${weekText(monday)}${rel ? `<span class="wk-rel">${rel}</span>` : ''}`;
    for (const b of wk.querySelectorAll('[data-wk="heute"]')) b.hidden = diff === 0;
    for (const b of wk.querySelectorAll('[data-wk="prev"]')) b.disabled = diff <= -4;
    for (const b of wk.querySelectorAll('[data-wk="next"]')) b.disabled = diff >= 52;
    const its = AD.items(data, from, to).filter((it) => !it.nurMonat && !it.cancelled);
    const days = DAY_KEYS.map((key, i) => ({ key, iso: isoOf(addDays(monday, i - 1)) }))
      .filter((d) => day === 'alle' || d.key === day);
    wk.querySelector('.wk-list').innerHTML = days.map(({ key, iso }) =>
      KD.dayHTML(iso, its.filter((it) => it.date === iso), todayIso,
        dayOpts({ extraClass: `wk-day d-${key}`, id: `asp-${iso}` }))).join('');
    const n = its.length;
    wk.querySelector('.wk-count').innerHTML = `${n === 1 ? 'Ein Termin' : n ? `${n} Termine` : 'Keine Termine'}<span class="wk-count-lang"> in dieser Woche</span>` +
      (its.some((it) => it.cancelled) ? ', durchgestrichene entfallen' : '');
    for (const b of wk.querySelectorAll('.week-filter-btn')) {
      b.classList.toggle('active', b.dataset.filter === day);
      b.setAttribute('aria-pressed', String(b.dataset.filter === day));
    }
  }

  /* ---------- Monat ---------- */
  /* was entfaellt, sehen Besucher nicht (die Verwaltung zeigt es durchgestrichen) */
  const monthItems = () => AD.items(data, `${monthKey(month)}-01`, isoOf(new Date(month.getFullYear(), month.getMonth() + 1, 0))).filter((it) => !it.cancelled);
  const visible = (its) => its.filter((it) => !filter.size || filter.has(it.group));

  function monthGrid(its) {
    const first = month;
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7;         /* Montag zuerst */
    const today = isoOf(today0());
    const byDay = new Map();
    for (const it of visible(its)) {
      if (!groupName.has(it.group)) continue;
      if (!byDay.has(it.date)) byDay.set(it.date, new Map());
      const g = byDay.get(it.date);
      g.set(it.group, g.get(it.group) || !it.cancelled);
    }
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span class="cal-cell empty" aria-hidden="true"></span>';
    for (let d = 1; d <= days; d++) {
      const iso = `${monthKey(month)}-${pad(d)}`;
      const groups = byDay.get(iso);
      const cls = `cal-cell${iso === today ? ' today' : ''}${iso < today ? ' past' : ''}`;
      if (!groups) {
        cells += `<span class="${cls}"><span class="cal-num">${d}</span></span>`;
        continue;
      }
      const dots = GROUPS.filter(([g]) => groups.has(g)).map(([g]) => `<i class="cal-dot g-${g}${groups.get(g) ? '' : ' off'}"></i>`).join('');
      const names = [...groups].map(([g, on]) => groupName.get(g) + (on ? '' : ' (entfällt)')).join(', ');
      cells += `<button type="button" class="${cls} has" data-day="${iso}" aria-label="${HD.fmtLang(new Date(month.getFullYear(), month.getMonth(), d))}: ${names}">` +
        `<span class="cal-num">${d}</span><span class="cal-dots" aria-hidden="true">${dots}</span></button>`;
    }
    const kurz = [1, 2, 3, 4, 5, 6, 0].map((i) => HD.WEEKDAYS_SHORT[i]);
    return `<div class="cal-week" aria-hidden="true">${kurz.map((k) => `<span>${k}</span>`).join('')}</div>` +
      `<div class="cal-grid">${cells}</div>`;
  }

  function monthFilters(its) {
    const counts = new Map(GROUPS.map(([g]) => [g, 0]));
    for (const it of its) if (counts.has(it.group)) counts.set(it.group, counts.get(it.group) + 1);
    const btn = (g, label, n) =>
      `<button type="button" class="cal-filter${g ? ` g-${g}` : ''}" data-group="${g}" aria-pressed="${g ? filter.has(g) : !filter.size}">` +
        `${g ? `<i class="cal-dot g-${g}"></i>` : ''}${label}<span class="n">${n}</span></button>`;
    return btn('', 'Alle', its.length) +
      GROUPS.filter(([g]) => counts.get(g) || filter.has(g)).map(([g, label]) => btn(g, label, counts.get(g))).join('');
  }

  function monthList(its) {
    const today = isoOf(today0());
    const shown = visible(its);
    /* Auch ohne Gottesdienst steht der Sonntag mit seiner Bezeichnung da (z. B. wenn die Messe am Vorabend ist) */
    const sonntage = [];
    if (!filter.size) {
      for (let d = new Date(month); d.getMonth() === month.getMonth(); d = addDays(d, 1)) if (d.getDay() === 0) sonntage.push(isoOf(d));
    }
    const all = [...new Set([...shown.map((it) => it.date), ...sonntage])].sort();
    if (!all.length) {
      return `<p class="cal-empty">${its.length
        ? `Im ${MONTHS[month.getMonth()]} ${month.getFullYear()} gibt es keine ${[...filter].map((g) => groupName.get(g)).join(' oder ')}.`
        : `Für ${MONTHS[month.getMonth()]} ${month.getFullYear()} sind noch keine Termine eingetragen.`}</p>`;
    }
    /* Laufender Monat: die Liste beginnt heute, Vergangenes auf Wunsch */
    const upcoming = all.filter((iso) => iso >= today);
    const list = showPast || !upcoming.length ? all : upcoming;
    const hidden = all.length - list.length;
    const nHidden = shown.filter((it) => !list.includes(it.date)).length;
    const more = hidden
      ? `<button type="button" class="cal-earlier" data-cal="frueher">${nHidden === 1 ? `Einen früheren Termin im ${MONTHS[month.getMonth()]} anzeigen` : `${nHidden || hidden} frühere Termine im ${MONTHS[month.getMonth()]} anzeigen`}</button>`
      : '';
    const todayIso = today;
    return more + list.map((iso) => KD.dayHTML(iso, shown.filter((it) => it.date === iso), todayIso,
      dayOpts({ id: `asp-tag-${iso}` }))).join('');
  }

  function renderMonth() {
    const t = today0();
    const its = monthItems();
    const diff = (month.getFullYear() - t.getFullYear()) * 12 + month.getMonth() - t.getMonth();
    cal.querySelector('.cal-title-m').textContent = `${MONTHS[month.getMonth()]} ${month.getFullYear()}`;
    cal.querySelector('.cal-month').innerHTML = monthGrid(its);
    cal.querySelector('.cal-filters').innerHTML = monthFilters(its);
    cal.querySelector('.cal-list').innerHTML = monthList(its);
    cal.querySelector('[data-cal="heute"]').hidden = diff === 0;
    cal.querySelector('[data-cal="prev"]').disabled = diff <= -2;
    cal.querySelector('[data-cal="next"]').disabled = diff >= 12;
  }

  function render() {
    wk.hidden = view !== 'woche';
    cal.hidden = view !== 'monat';
    if (view === 'woche') renderWeek();
    else renderMonth();
    for (const b of root.querySelectorAll('.cal-view')) {
      if (b.dataset.view === view) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    }
  }

  function scrollToDay(iso) {
    let el = document.getElementById(`asp-tag-${iso}`);
    if (!el && !showPast) {
      showPast = true;
      cal.querySelector('.cal-list').innerHTML = monthList(monthItems());
      el = document.getElementById(`asp-tag-${iso}`);
    }
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }

  root.addEventListener('click', (ev) => {
    const v = ev.target.closest('.cal-view, [data-view-switch]');
    if (v) {
      view = v.dataset.view || v.dataset.viewSwitch;
      if (view === 'monat') { month = firstOf(addDays(monday, 3)); showPast = false; }
      render();
      return;
    }
    const w = ev.target.closest('[data-wk]');
    if (w && !w.disabled) {
      const step = w.dataset.wk;
      monday = step === 'heute' ? mondayOf(today0()) : addDays(monday, step === 'prev' ? -7 : 7);
      render();
      const foot = w.closest('.wk-foot');
      const sel = `${foot ? '.wk-foot ' : ''}[data-wk="${step === 'heute' ? 'next' : step}"]`;
      const el = wk.querySelector(sel);
      if (el && !el.disabled) el.focus({ preventScroll: true });
      if (foot) wk.querySelector('.wk-head').scrollIntoView({ block: 'start' });
      return;
    }
    const f = ev.target.closest('.week-filter-btn');
    if (f) {
      day = f.dataset.filter;
      render();
      return;
    }
    const c = ev.target.closest('[data-cal]');
    if (c && !c.disabled) {
      const what = c.dataset.cal;
      if (what === 'frueher') {
        showPast = true;
        cal.querySelector('.cal-list').innerHTML = monthList(monthItems());
      } else {
        month = what === 'heute' ? firstOf(today0()) : new Date(month.getFullYear(), month.getMonth() + (what === 'prev' ? -1 : 1), 1);
        showPast = false;
        render();
      }
      return;
    }
    const g = ev.target.closest('.cal-filter');
    if (g) {
      const grp = g.dataset.group;
      if (!grp) filter.clear();
      else if (filter.has(grp)) filter.delete(grp);
      else filter.add(grp);
      render();
      const el = cal.querySelector(`.cal-filter[data-group="${grp}"]`);
      if (el) el.focus({ preventScroll: true });
      return;
    }
    const d = ev.target.closest('.cal-cell[data-day]');
    if (d) scrollToDay(d.dataset.day);
  });

  window.addEventListener('hashchange', () => {
    view = location.hash === '#monat' ? 'monat' : 'woche';
    if (data) render();
  });

  (async () => {
    data = await AD.load(base);
    heilige = await KD.ladeHeilige(base);
    if (!data || !(AD.regelOf(data).length || AD.termineOf(data).length)) return;
    root.hidden = false;
    render();
    KD.watchPast(root, render);
  })();
})();
