/* TEPD PAT — لوحة قائد الدفعة */
(function () {
  'use strict';
  var P = window.PAT, $ = P.$, esc = P.esc;
  var cohort = P.cohortFromUrl();
  if (!cohort) { $('#noCohort').classList.remove('hidden'); return; }
  var PKEY = 'pat.leader.' + cohort.code, pin = sessionStorage.getItem(PKEY);
  function showName() {
    $('#cohortPill').textContent = cohort.name; $('#cohortPill').classList.remove('hidden');
    document.title = 'لوحة ' + cohort.name;
  }
  function showStopped(msg) {
    ['#loginCard', '#dash', '#cohortPill'].forEach(function (x) { $(x).classList.add('hidden'); });
    $('#noCohort').innerHTML = '<h2>الرابط لا يعمل</h2><p>' + esc(msg) + '</p>';
    $('#noCohort').classList.remove('hidden');
  }
  P.syncCohort(cohort, { show: showName, stopped: showStopped });
  var teLink = location.href.replace(/leader\.html.*$/, '') + '?c=' + cohort.code;
  $('#teLink').textContent = teLink;
  $('#btnCopy').onclick = function () {
    var b = this;
    navigator.clipboard.writeText(teLink).then(function () {
      P.toast('تم نسخ الرابط', 'ok');
      b.textContent = 'تم النسخ ✓';
      clearTimeout(b.timer); b.timer = setTimeout(function () { b.textContent = 'نسخ الرابط'; }, 2000);
    }).catch(function () {
      getSelection().selectAllChildren($('#teLink'));
      P.toast('تعذّر النسخ التلقائي. الرابط محدد الآن، انسخه يدوياً.', 'err');
    });
  };

  var manage = P.manageTeachers({
    auth: function () { return { cohort: cohort.code, pin: pin }; },
    addButton: $('#btnAdd'), body: $('#teBody'), removed: $('#removed'), changed: load
  });

  if (pin) load(); else $('#loginCard').classList.remove('hidden');

  $('#loginForm').onsubmit = function (e) {
    e.preventDefault(); pin = P.digits(e.target.elements.pin.value).trim(); if (pin) load();
  };
  $('#btnOut').onclick = function () { sessionStorage.removeItem(PKEY); location.reload(); };
  $('#btnReload').onclick = load;

  function load() {
    P.busy(true, 'جارٍ التحميل…');
    P.post({ action: 'leaderSummary', cohort: cohort.code, pin: pin }).then(function (r) {
      P.busy(false);
      if (!r.ok) {
        sessionStorage.removeItem(PKEY);
        if (r.code === 'NO_COHORT') return showStopped(r.message);
        $('#dash').classList.add('hidden');
        $('#loginCard').classList.remove('hidden');
        var e = $('#loginErr'); e.textContent = r.message; e.classList.remove('hidden'); return;
      }
      sessionStorage.setItem(PKEY, pin);
      $('#loginCard').classList.add('hidden'); $('#dash').classList.remove('hidden');
      render(r);
    });
  }

  function render(r) {
    P.nameCohort(cohort, r.cohort.name, showName);
    var t = r.totals, cols = P.ASSESSMENTS.map(function (a) { return a.title; });
    // نماذج قديمة حُفظت بتقييم مع أداة الآخر، إن وُجدت: تظهر ولا تسقط من الأعداد
    var sv = cols.concat(Object.keys(t.byStageVersion).filter(function (k) { return cols.indexOf(k) < 0; }).sort());
    $('#stats').innerHTML = stat(r.teachers.length, 'مدرس معلمين مسجّل') + stat(t.students, 'معلماً طالباً') + stat(t.submissions, 'نموذجاً محفوظاً') +
      sv.map(function (k) { return stat(t.byStageVersion[k] || 0, k); }).join('') +
      (r.cohort.open ? '' : stat('مغلقة', 'حالة التعبئة'));
    manage.show(r);
    $('#conflicts').innerHTML = r.conflicts.length ? '<div class="alert warn"><b>شعب مسجّلة لأكثر من مدرس:</b><br>' +
      r.conflicts.map(function (c) { return esc(c.section) + ': ' + c.teachers.map(esc).join(' ، '); }).join('<br>') + '</div>' : '';
    $('#svHead').textContent = 'النماذج (' + cols.map(function (c) { return c.replace('التقييم ', 'ت'); }).join(' | ') + ')';
    $('#teBody').innerHTML = r.teachers.length ? r.teachers.map(function (te, i) {
      return '<tr' + (te.studentsCount ? '' : ' class="zero"') + '><td class="c-n">' + (i + 1) + '</td><td><span class="chip">' + esc(te.section) + '</span></td><td>' + esc(te.name) + '</td><td class="ltr hint c-mail">' + esc(te.email) + '</td><td><b>' + te.studentsCount + '</b></td><td class="c-sv">' +
        cols.map(function (c) { return te.counts[c] || 0; }).join(' | ') + '</td><td class="hint ltr">' + P.shortTime(te.lastSeen) + '</td><td class="acts">' + manage.deleteButton(te) + '</td></tr>';
    }).join('') : '<tr><td colspan="8" class="empty">لا يوجد مدرسون بعد. أرسل لهم رابط الدفعة أو أضفهم بنفسك.</td></tr>';
  }
  function stat(n, l) { return '<div class="stat"><b>' + esc(n) + '</b><span>' + esc(l) + '</span></div>'; }

  $('#btnExcel').onclick = function () {
    P.busy(true, 'جارٍ تجهيز Excel الدفعة…');
    P.post({ action: 'leaderExport', cohort: cohort.code, pin: pin }).then(function (r) {
      P.busy(false);
      if (!r.ok) return P.toast(r.message, 'err');
      P.downloadWorkbook(cohort.name + ' - PAT', P.cohortSheets(r));
      P.toast('تم تنزيل Excel الدفعة', 'ok');
    });
  };


  $('#resetForm').onsubmit = function (e) {
    e.preventDefault();
    var f = e.target, newPin = P.digits(f.elements.newPin.value).trim();
    if (!/^\d{4}$/.test(newPin)) return P.toast('الرمز 4 أرقام.', 'err');
    P.busy(true);
    P.post({ action: 'leaderResetPin', cohort: cohort.code, pin: pin, email: f.elements.email.value, newPin: newPin }).then(function (r) {
      P.busy(false);
      if (!r.ok) return P.toast(r.message, 'err');
      P.toast('تم تعيين الرمز الجديد ✓', 'ok'); f.reset();
    });
  };
})();
