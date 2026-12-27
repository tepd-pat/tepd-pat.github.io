/* TEPD PAT — لوحة المدير */
(function () {
  'use strict';
  var P = window.PAT, $ = P.$, esc = P.esc;
  var PKEY = 'pat.admin', pin = sessionStorage.getItem(PKEY);
  var base = location.href.replace(/admin\.html.*$/, '');

  $('#leaderPinForm').elements.cohort.innerHTML = P.COHORTS.map(function (c) { return '<option value="' + c.code + '">' + esc(c.name) + '</option>'; }).join('');

  if (pin) load(); else $('#loginCard').classList.remove('hidden');
  $('#loginForm').onsubmit = function (e) { e.preventDefault(); pin = P.digits(e.target.elements.pin.value).trim(); if (pin) load(); };
  $('#btnOut').onclick = function () { sessionStorage.removeItem(PKEY); location.reload(); };
  $('#btnReload').onclick = function () { load(); if (teSel.value) loadTeachers(); };

  function load() {
    P.busy(true, 'جارٍ تحميل الدفعات الست…');
    P.post({ action: 'adminSummary', pin: pin }).then(function (r) {
      P.busy(false);
      if (!r.ok) {
        sessionStorage.removeItem(PKEY);
        $('#dash').classList.add('hidden'); $('#loginCard').classList.remove('hidden');
        var e = $('#loginErr'); e.textContent = r.message; e.classList.remove('hidden'); return;
      }
      sessionStorage.setItem(PKEY, pin);
      $('#loginCard').classList.add('hidden'); $('#dash').classList.remove('hidden');
      render(r.cohorts);
    });
  }

  // ---------------------------------------------- مدرسو الدفعة المختارة
  var cohorts = [], teSel = $('#teCohort');
  teSel.innerHTML = '<option value="">اختر الدفعة…</option>' + $('#leaderPinForm').elements.cohort.innerHTML;
  var manage = P.manageTeachers({
    auth: function () { return { cohort: teSel.value, pin: pin, as: 'admin' }; },
    addButton: $('#btnAdd'), body: $('#teBody'), removed: $('#removed'), changed: loadTeachers
  });
  teSel.onchange = loadTeachers;
  function teMessage(m) { $('#teBody').innerHTML = '<tr><td colspan="8" class="empty">' + esc(m) + '</td></tr>'; $('#removed').innerHTML = ''; }
  function loadTeachers() {
    var code = teSel.value;
    $('#btnAdd').disabled = !code;
    if (!code) return teMessage('اختر الدفعة لعرض مدرسيها.');
    P.busy(true, 'جارٍ جلب مدرسي الدفعة…');
    P.post({ action: 'listTeachers', as: 'admin', pin: pin, cohort: code }).then(function (r) {
      P.busy(false);
      if (!r.ok) { teMessage(r.message); return P.toast(r.message, 'err'); }
      manage.show(r);
      $('#teBody').innerHTML = r.teachers.length ? r.teachers.map(function (te, i) {
        return '<tr' + (te.studentsCount ? '' : ' class="zero"') + '><td class="c-n">' + (i + 1) + '</td><td><span class="chip">' + esc(te.section) + '</span></td><td>' + esc(te.name) + '</td><td class="ltr hint c-mail">' + esc(te.email) + '</td><td><b>' + te.studentsCount + '</b></td><td class="c-n">' + te.total + '</td><td class="hint ltr">' + P.shortTime(te.lastSeen) + '</td><td class="acts">' + manage.deleteButton(te) + '</td></tr>';
      }).join('') : '<tr><td colspan="8" class="empty">لا يوجد مدرسون في هذه الدفعة بعد.</td></tr>';
      // الأعداد في جدول الدفعات أعلاه، دون إعادة تحميل الدفعات الست
      cohorts.forEach(function (c) { if (c.code === code) { c.teachersCount = r.teachers.length; c.totals = r.totals; c.conflicts = r.conflicts.length; } });
      render(cohorts);
    });
  }

  function render(list) {
    cohorts = list;
    var tt = list.reduce(function (a, c) { a.t += c.teachersCount; a.s += c.totals.students; a.n += c.totals.submissions; return a; }, { t: 0, s: 0, n: 0 });
    $('#stats').innerHTML = stat(tt.t, 'مدرس معلمين مسجّل') + stat(tt.s, 'معلماً طالباً') + stat(tt.n, 'نموذجاً محفوظاً');
    $('#cBody').innerHTML = list.map(function (c) {
      return '<tr><td><b>' + esc(c.name) + '</b></td><td>' + c.teachersCount + '</td><td>' + c.totals.students + '</td><td>' + c.totals.submissions + '</td><td>' + (c.conflicts || '—') + '</td>' +
        '<td><button class="btn small ' + (c.open ? 'ghost' : 'light') + '" data-toggle="' + c.code + '" data-open="' + c.open + '">' + (c.open ? 'مفتوحة ✓' : 'مغلقة ✗') + '</button></td>' +
        '<td style="white-space:nowrap"><button class="btn light small" data-copy="' + base + '?c=' + c.code + '">رابط المدرسين</button> <button class="btn light small" data-copy="' + base + 'leader.html?c=' + c.code + '">رابط القائد</button></td>' +
        '<td><button class="btn ghost small" data-excel="' + c.code + '">تنزيل Excel</button></td></tr>';
    }).join('');
  }
  function stat(n, l) { return '<div class="stat"><b>' + esc(n) + '</b><span>' + esc(l) + '</span></div>'; }

  $('#cBody').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.copy) { navigator.clipboard.writeText(b.dataset.copy).then(function () { P.toast('تم نسخ الرابط', 'ok'); }); return; }
    if (b.dataset.toggle) {
      var open = b.dataset.open !== 'true';
      P.busy(true);
      P.post({ action: 'adminSetOpen', pin: pin, cohort: b.dataset.toggle, open: open }).then(function (r) {
        P.busy(false); if (!r.ok) return P.toast(r.message, 'err');
        P.toast(open ? 'فُتحت التعبئة' : 'أُغلقت التعبئة', 'ok'); load();
      });
      return;
    }
    if (b.dataset.excel) {
      var c = P.COHORTS.filter(function (x) { return x.code === b.dataset.excel; })[0];
      fetchCohort(c.code).then(function (r) {
        if (!r) return;
        P.downloadWorkbook(c.name + ' - PAT', P.cohortSheets(r));
      });
    }
  });

  function fetchCohort(code, label) {
    P.busy(true, 'جارٍ جلب ' + (label || 'بيانات الدفعة') + '…');
    return P.post({ action: 'adminExport', pin: pin, cohort: code }).then(function (r) {
      P.busy(false);
      if (!r.ok) { P.toast(r.message, 'err'); return null; }
      return r;
    });
  }

  // فوق هذا العدد لا تُكرَّر النماذج في ورقة لكل دفعة: الملف يكبر عن ذاكرة المتصفح
  var MAX_REPEATED_ROWS = 20000;
  /** ملف واحد لكل الدفعات: ملخص + كل النماذج + ورقة لكل دفعة */
  $('#btnAll').onclick = function () {
    var results = [], i = 0;
    (function next() {
      if (i >= P.COHORTS.length) return build();
      var c = P.COHORTS[i++];
      fetchCohort(c.code, c.name + ' (' + i + '/6)').then(function (r) { if (!r) return; results.push({ c: c, r: r }); next(); });
    })();
    function build() {
      var summary = [], all = [], perCohort = [];
      results.forEach(function (x) {
        var recs = x.r.rows.map(function (row) { return P.rowToRecord(x.r.fields, row); });
        var studs = {}; recs.forEach(function (q) { studs[q.teEmail + '|' + q.ministerialNo] = 1; });
        var o = { 'الدفعة': x.c.name, 'مدرسون مسجلون': x.r.teachers.filter(function (te) { return !te.removedAt; }).length, 'معلمون طلبة': Object.keys(studs).length, 'نماذج': recs.length };
        P.LISTS.stages.forEach(function (s) { P.LISTS.versions.forEach(function (v) {
          o[s + ' — ' + v] = recs.filter(function (q) { return q.stage === s && q.version === v; }).length;
        }); });
        summary.push(o);
        var rows = recs.sort(function (a, b) { return a.section.localeCompare(b.section, 'en', { numeric: true }) || a.studentName.localeCompare(b.studentName, 'ar'); })
          .map(function (q) { return Object.assign({ 'الدفعة': x.c.name }, P.excelRow(q)); });
        all = all.concat(rows);
        perCohort.push({ name: x.c.name, rows: rows, note: 'لا توجد نماذج' });
      });
      if (all.length > MAX_REPEATED_ROWS) perCohort = [];
      P.downloadWorkbook('PAT - كل الدفعات - ' + P.todayIso(), [{ name: 'ملخص الدفعات', rows: summary }, { name: 'كل النماذج', rows: all, note: 'لا توجد نماذج' }].concat(perCohort));
      P.toast('تم تنزيل Excel كل الدفعات (' + all.length + ' نموذجاً)', 'ok');
    }
  };

  $('#leaderPinForm').onsubmit = function (e) {
    e.preventDefault();
    var f = e.target, np = P.digits(f.elements.newPin.value).trim();
    if (!/^\d{4}$/.test(np)) return P.toast('الرمز 4 أرقام.', 'err');
    P.busy(true);
    P.post({ action: 'adminSetLeaderPin', pin: pin, cohort: f.elements.cohort.value, newPin: np }).then(function (r) {
      P.busy(false); if (!r.ok) return P.toast(r.message, 'err');
      P.toast('تم تعيين رمز القائد ✓', 'ok'); f.reset();
    });
  };
})();
