/* TEPD PAT — لوحة المدير */
(function () {
  'use strict';
  var P = window.PAT, $ = P.$, esc = P.esc;
  var PKEY = 'pat.admin', pin = sessionStorage.getItem(PKEY);
  var base = location.href.replace(/admin\.html.*$/, '');

  if (pin) load(); else $('#loginCard').classList.remove('hidden');
  $('#loginForm').onsubmit = function (e) { e.preventDefault(); pin = P.digits(e.target.elements.pin.value).trim(); if (pin) load(); };
  $('#btnOut').onclick = function () { sessionStorage.removeItem(PKEY); location.reload(); };
  $('#btnReload').onclick = function () { load(); if (teSel.value) loadTeachers(); };

  function load() {
    P.busy(true, 'جارٍ تحميل الدفعات…');
    P.post({ action: 'adminSummary', pin: pin }).then(function (r) {
      P.busy(false);
      if (!r.ok) {
        sessionStorage.removeItem(PKEY);
        $('#dash').classList.add('hidden'); $('#loginCard').classList.remove('hidden');
        var e = $('#loginErr'); e.textContent = r.message; e.classList.remove('hidden'); return;
      }
      sessionStorage.setItem(PKEY, pin);
      $('#loginCard').classList.add('hidden'); $('#dash').classList.remove('hidden');
      removed = r.removed || [];
      render(r.cohorts); fillCohorts(); renderRemoved();
    });
  }

  // ---------------------------------------------- مدرسو الدفعة المختارة
  var cohorts = [], removed = [], teSel = $('#teCohort');
  /** قائمتا اختيار الدفعة بالأسماء الحالية، مع إبقاء المختار */
  function fillCohorts() {
    var opts = cohorts.map(function (c) { return '<option value="' + esc(c.code) + '">' + esc(c.name) + '</option>'; }).join('');
    [[teSel, '<option value="">اختر الدفعة…</option>'], [$('#leaderPinForm').elements.cohort, '']].forEach(function (x) {
      var had = x[0].value;
      x[0].innerHTML = x[1] + opts;
      if (cohorts.some(function (c) { return c.code === had; })) x[0].value = had;
    });
    if (!teSel.value) loadTeachers(); // لم تُختر دفعة، أو حُذفت المختارة
  }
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
        '<td><button class="btn ghost small" data-excel="' + c.code + '" aria-label="تنزيل Excel ' + esc(c.name) + '">Excel</button></td>' +
        '<td class="acts"><button class="btn light small" data-replace="' + c.code + '">تبديل القائد</button> <button class="btn danger small" data-drop="' + c.code + '" aria-label="حذف ' + esc(c.name) + '">حذف</button></td></tr>';
    }).join('');
  }
  function stat(n, l) { return '<div class="stat"><b>' + esc(n) + '</b><span>' + esc(l) + '</span></div>'; }

  $('#cBody').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.copy) { navigator.clipboard.writeText(b.dataset.copy).then(function () { P.toast('تم نسخ الرابط', 'ok'); }); return; }
    if (b.dataset.replace) return replaceLeader(byCode(b.dataset.replace));
    if (b.dataset.drop) return dropLeader(byCode(b.dataset.drop));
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
      var c = byCode(b.dataset.excel);
      fetchCohort(c.code).then(function (r) {
        if (!r) return;
        P.downloadWorkbook(c.name + ' - PAT', P.cohortSheets(r));
      });
    }
  });

  // ---------------------------------------------- القادة: تبديل وإضافة وحذف وإرجاع
  function byCode(code) { return cohorts.filter(function (c) { return c.code === code; })[0]; }
  function links(code) { return { te: base + '?c=' + code, leader: base + 'leader.html?c=' + code }; }
  function send(body, msg, showError, done) {
    P.busy(true, msg);
    P.post(Object.assign(body, { pin: pin }), { tries: 2 }).then(function (r) {
      P.busy(false);
      if (!r.ok) return showError(r.message, r.field);
      done(r);
    });
  }
  function leaderFields(pinHint) {
    return '<div class="grid">' + P.dialogField('name', 'اسم القائد', 'maxlength="60"', true, 'تظهر الدفعة في كل الصفحات باسم «دفعة» ثم هذا الاسم.') +
      P.dialogField('newPin', 'رمز القائد (4 أرقام)', 'class="ltr" inputmode="numeric" maxlength="4"', true, pinHint) + '</div>';
  }
  /** يتحقق من الاسم والرمز، ويعيد القيمتين أو null */
  function leaderValues(f, showError) {
    var v = { name: f.elements.name.value.replace(/\s+/g, ' ').trim(), newPin: P.digits(f.elements.newPin.value).trim() };
    if (v.name.replace(/^دفعة /, '').length < 3) { showError('اكتب اسم القائد.', 'name'); return null; }
    if (!/^\d{4}$/.test(v.newPin)) { showError('الرمز 4 أرقام.', 'newPin'); return null; }
    return v;
  }

  function replaceLeader(c) {
    P.dialog('تبديل قائد ' + c.name, '<p>يبقى مدرسو الدفعة ونماذجها ورابطاها كما هي، ويتوقف رمز القائد السابق.</p>' + leaderFields('أبلغ القائد الجديد به مع رابط لوحته.'), 'تبديل', '', function (f, showError, close) {
      var v = leaderValues(f, showError); if (!v) return;
      send(Object.assign({ action: 'adminReplaceLeader', cohort: c.code }, v), 'جارٍ التبديل…', showError, function (r) {
        close(); handOver('تم تبديل القائد', r.cohort, v.newPin); load();
      });
    });
  }

  $('#btnAddLeader').onclick = function () {
    P.dialog('إضافة قائد', '<p>تُنشأ له دفعة جديدة فارغة بملفها ورابطيها.</p>' + leaderFields('أبلغ القائد به مع رابط لوحته.'), 'إضافة', '', function (f, showError, close) {
      var v = leaderValues(f, showError); if (!v) return;
      send(Object.assign({ action: 'adminAddLeader' }, v), 'جارٍ إنشاء الدفعة، قد يأخذ ذلك نصف دقيقة…', showError, function (r) {
        close(); handOver('أُضيفت ' + r.cohort.name, r.cohort, v.newPin); load();
      });
    });
  };

  /** ما يحتاجه القائد: رابطاه ورمزه، مع نسخ رسالة جاهزة له */
  function handOver(title, c, newPin) {
    var l = links(c.code);
    var text = c.name + '\nلوحة القائد: ' + l.leader + '\nرمز الدخول: ' + newPin + '\nرابط مدرسي الدفعة: ' + l.te;
    P.dialog(title, '<p>أرسل هذه البيانات للقائد. الرمز لا يظهر مرة أخرى بعد إغلاق النافذة.</p><pre class="handover">' + esc(text) + '</pre>', 'نسخ', '', function (f, showError) {
      navigator.clipboard.writeText(text).then(function () { P.toast('تم نسخ البيانات', 'ok'); }).catch(function () {
        getSelection().selectAllChildren(P.$('.handover', f)); showError('تعذّر النسخ التلقائي. النص محدد الآن، انسخه يدوياً.');
      });
    }, 'إغلاق');
  }

  function dropLeader(c) {
    var n = c.totals.submissions;
    P.dialog('حذف ' + c.name + '؟', '<p>المدرسون: ' + c.teachersCount + '. النماذج المحفوظة: ' + n + '.</p><p>يتوقف دخول القائد ومدرسي الدفعة، وتختفي الدفعة من هذه اللوحة ومن Excel كل الدفعات.</p><p>لا يُحذف أي نموذج، ويمكنك إرجاع الدفعة كما كانت من قائمة «القادة المحذوفون».</p>', 'حذف القائد', 'danger', function (f, showError, close) {
      send({ action: 'adminRemoveLeader', cohort: c.code }, 'جارٍ الحذف…', showError, function () { close(); P.toast('حُذفت ' + c.name, 'ok'); load(); });
    });
  }

  function purgeLeader(c) {
    P.dialog('حذف ' + c.name + ' نهائياً؟', '<p>لا توجد نماذج محفوظة في هذه الدفعة.' + (c.teachersCount ? ' يُحذف معها تسجيل مدرسيها، وعددهم ' + c.teachersCount + '.' : '') +
      '</p><p>يتوقف رابطاها ورمز قائدها، ولا يمكن إرجاعها من هذه اللوحة. ينتقل ملفها إلى مهملات Google Drive.</p>', 'حذف نهائي', 'danger', function (f, showError, close) {
      send({ action: 'adminPurgeLeader', cohort: c.code }, 'جارٍ الحذف…', showError, function (r) {
        close(); load();
        if (r.trashed) P.toast('حُذفت ' + c.name + ' نهائياً', 'ok');
        else P.toast('حُذفت ' + c.name + ' نهائياً، لكن ملفها بقي في Drive. احذفه من هناك يدوياً.', 'err', 10000);
      });
    });
  }
  function count(n) { return n == null ? '—' : n; }

  function renderRemoved() {
    var box = $('#goneLeaders'), open = !!$('details[open]', box);
    box.innerHTML = removed.length ? '<details class="gone"' + (open ? ' open' : '') + '><summary>القادة المحذوفون (' + removed.length + ')</summary><div class="tablewrap"><table class="list"><thead><tr><th>الدفعة</th><th>المدرسون</th><th>النماذج</th><th>تاريخ الحذف</th><th></th></tr></thead><tbody>' +
      removed.map(function (c) {
        return '<tr><td>' + esc(c.name) + '</td><td>' + count(c.teachersCount) + '</td><td>' + count(c.submissions) + '</td><td class="hint ltr">' + P.shortTime(c.removedAt) + '</td><td class="acts"><button type="button" class="btn light small" data-back="' + esc(c.code) + '" aria-label="إرجاع ' + esc(c.name) + '">إرجاع</button>' +
          (c.submissions === 0 ? ' <button type="button" class="btn danger small" data-purge="' + esc(c.code) + '" aria-label="حذف ' + esc(c.name) + ' نهائياً">حذف نهائي</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div></details>' : '';
  }
  $('#goneLeaders').addEventListener('click', function (e) {
    var b = e.target.closest('[data-back], [data-purge]'); if (!b) return;
    var c = removed.filter(function (x) { return x.code === (b.dataset.back || b.dataset.purge); })[0]; if (!c) return;
    if (b.dataset.purge) return purgeLeader(c);
    send({ action: 'adminRestoreLeader', cohort: c.code }, 'جارٍ الإرجاع…', function (m) { P.toast(m, 'err', 8000); }, function () {
      P.toast('عادت ' + c.name + ' برمز قائدها السابق ورابطيها.', 'ok', 7000); load();
    });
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
    var results = [], i = 0, list = cohorts.slice();
    (function next() {
      if (i >= list.length) return build();
      var c = list[i++];
      fetchCohort(c.code, c.name + ' (' + i + '/' + list.length + ')').then(function (r) { if (!r) return; results.push({ c: c, r: r }); next(); });
    })();
    function build() {
      var summary = [], all = [], perCohort = [];
      results.forEach(function (x) {
        var recs = x.r.rows.map(function (row) { return P.rowToRecord(x.r.fields, row); });
        var studs = {}; recs.forEach(function (q) { studs[q.teEmail + '|' + q.ministerialNo] = 1; });
        var o = { 'الدفعة': x.c.name, 'مدرسون مسجلون': x.r.teachers.filter(function (te) { return !te.removedAt; }).length, 'معلمون طلبة': Object.keys(studs).length, 'نماذج': recs.length };
        P.ASSESSMENTS.forEach(function (a) { o[a.title] = P.countOf(recs, a); });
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
