/* TEPD PAT — صفحة مدرس المعلمين */
(function () {
  'use strict';
  var P = window.PAT, $ = P.$, $all = P.$all, esc = P.esc;
  var cohort = P.cohortFromUrl();
  var SKEY, DKEY, session = null, students = [], editingKey = null;
  var listSeq = 0; // يتجاهل ردود التحميل القديمة إن وصلت بعد حفظ أو تحديث أحدث

  // ------------------------------------------------------------ البداية
  if (!cohort) {
    $('#noCohort').classList.remove('hidden');
    $('#cohortLinks').innerHTML = '<p class="hint">جارٍ التحميل…</p>';
    P.post({ action: 'cohorts' }, { tries: 2 }).then(function (r) {
      $('#cohortLinks').innerHTML = (r.ok ? r.cohorts : P.COHORTS).map(function (c) {
        return '<p><a href="?c=' + esc(c.code) + '">' + esc(c.name) + '</a></p>';
      }).join('');
    });
    return;
  }
  SKEY = 'pat.session.' + cohort.code;
  DKEY = 'pat.draft.' + cohort.code;

  buildForm();
  try { session = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { session = null; }
  if (session && !/@staff\.qrta\.edu\.jo$/i.test(session.email || '')) { localStorage.removeItem(SKEY); session = null; } // جلسة ببريد قديم غير معتمد
  if (session && session.token) showApp(); else showAuth();

  // اسم الدفعة وحالتها (مفتوحة/مغلقة/محذوفة) — لا تعطّل الصفحة إن فشلت
  P.syncCohort(cohort, {
    show: function () {
      document.title = cohort.name + ' — TEPD PAT';
      $('#cohortPill').textContent = cohort.name;
      $('#cohortPill').classList.remove('hidden');
    },
    stopped: function (msg) {
      ['#authCard', '#app', '#cohortPill'].forEach(function (x) { $(x).classList.add('hidden'); });
      $('#noCohort').innerHTML = '<h2>الرابط لا يعمل</h2><p>' + esc(msg) + '</p>';
      $('#noCohort').classList.remove('hidden');
    },
    done: function (r) { if (r.ok && !r.cohort.open) $('#closedMsg').classList.remove('hidden'); }
  });

  // ------------------------------------------------------------ التسجيل والدخول
  function showAuth() {
    $('#authCard').classList.remove('hidden');
    $('#app').classList.add('hidden');
  }
  $all('#authCard .tabs button').forEach(function (b) {
    b.onclick = function () {
      $all('#authCard .tabs button').forEach(function (x) { x.classList.toggle('on', x === b); });
      $('#regForm').classList.toggle('hidden', b.dataset.tab !== 'reg');
      $('#loginForm').classList.toggle('hidden', b.dataset.tab !== 'login');
      $('#authErr').classList.add('hidden');
    };
  });
  function authError(msg, field, form) {
    var e = $('#authErr'); e.textContent = msg; e.classList.remove('hidden');
    $all('.invalid', form).forEach(function (x) { x.classList.remove('invalid'); });
    if (field && form.elements[field]) { form.elements[field].classList.add('invalid'); form.elements[field].focus(); }
  }

  $('#regForm').onsubmit = function (ev) {
    ev.preventDefault();
    var f = ev.target, v = function (n) { return P.digits(f.elements[n].value).trim(); };
    if (v('name').length < 3) return authError('اكتب اسمك.', 'name', f);
    var sec = P.normSection(v('section'));
    if (!sec) return authError('الشعبة بصيغة G ثم رقم، مثل G12.', 'section', f);
    if (!/^[A-Za-z]{1,5}$/.test(v('initial').replace(/\s/g, ''))) return authError('TE Initial: أحرف إنجليزية فقط، مثل AH.', 'initial', f);
    if (!/^[^@\s]+@staff\.qrta\.edu\.jo$/i.test(v('email').replace(/\s/g, ''))) return authError('أدخل بريد QRTA ينتهي بـ \u200e@staff.qrta.edu.jo', 'email', f);
    if (!/^\d{4}$/.test(v('pin'))) return authError('الرمز 4 أرقام.', 'pin', f);
    if (v('pin') !== v('pin2')) return authError('الرمزان غير متطابقين.', 'pin2', f);
    var body = { action: 'register', cohort: cohort.code, name: v('name'), section: sec, initial: v('initial'), email: v('email'), pin: v('pin') };
    doRegister(body, f);
  };
  function doRegister(body, f) {
    P.busy(true, 'جارٍ التسجيل…');
    P.post(body).then(function (r) {
      P.busy(false);
      if (r.code === 'SECTION_TAKEN') {
        if (confirmBox(r.message + '\nهل أنت متأكد أن هذه شعبتك وتريد المتابعة؟')) { body.force = true; return doRegister(body, f); }
        return authError(r.message, 'section', f);
      }
      if (!r.ok) return authError(r.message, r.field, f);
      startSession(r.profile, r.token, []);
      P.toast('تم التسجيل. أهلاً ' + r.profile.name, 'ok');
    });
  }
  // نافذة تأكيد بسيطة غير حاجبة للمتصفح
  function confirmBox(msg) { return window.confirm(msg); }

  $('#loginForm').onsubmit = function (ev) {
    ev.preventDefault();
    var f = ev.target;
    var email = f.elements.email.value.replace(/\s/g, ''), pin = P.digits(f.elements.pin.value).trim();
    if (!email) return authError('أدخل بريدك.', 'email', f);
    if (!/^\d{4}$/.test(pin)) return authError('الرمز 4 أرقام.', 'pin', f);
    P.busy(true, 'جارٍ الدخول…');
    P.post({ action: 'login', cohort: cohort.code, email: email, pin: pin }).then(function (r) {
      P.busy(false);
      if (!r.ok) return authError(r.message, r.field === 'email' ? 'email' : 'pin', f);
      startSession(r.profile, r.token, r.students);
    });
  };

  function startSession(profile, token, list) {
    session = { email: profile.email, token: token, profile: profile };
    localStorage.setItem(SKEY, JSON.stringify(session));
    students = list || [];
    showApp(true);
  }

  $('#btnLogout').onclick = function () {
    if (!confirmBox('الخروج من هذا الجهاز؟ (بياناتك المحفوظة لا تتأثر)')) return;
    localStorage.removeItem(SKEY); session = null; location.reload();
  };

  function showApp(skipFetch) {
    $('#authCard').classList.add('hidden');
    $('#app').classList.remove('hidden');
    $('#base').classList.add('live'); paintProgress();
    var p = session.profile;
    $('#pName').textContent = p.name; $('#pEmail').textContent = p.email;
    $('#pSection').textContent = 'الشعبة ' + p.section; $('#pInitial').textContent = p.initial;
    restoreDraft();
    if (skipFetch) renderStudents(); else refreshStudents();
  }

  function sessionExpired(r) {
    if (r && (r.code === 'SESSION' || r.code === 'NOT_REGISTERED')) {
      P.toast(r.message, 'err', 8000);
      localStorage.removeItem(SKEY); session = null;
      setTimeout(function () { location.reload(); }, 2500);
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ بناء النموذج
  function fillSelect(sel, list) {
    sel.innerHTML = '<option value="">اختر…</option>' + list.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('');
  }
  function buildForm() {
    var f = $('#patForm');
    fillSelect(f.elements.gender, P.LISTS.genders);
    fillSelect(f.elements.directorate, P.LISTS.directorates);
    fillSelect(f.elements.schoolType, P.LISTS.schoolTypes);
    fillSelect(f.elements.track, P.LISTS.tracks);
    fillSelect(f.elements.project, P.LISTS.projects);
    f.elements.project.value = lastProject();
    f.elements.assessDate.value = P.todayIso();
    var h = '';
    P.CRITERIA.forEach(function (c, idx) {
      var i = idx + 1;
      h += '<div class="crit" id="crit' + i + '"><div class="crit-head"><span class="crit-num">' + i + '</span><span class="crit-title">' + esc(c[0]) + '</span></div>' +
        '<div class="crit-desc">' + esc(c[1]) + '</div>' +
        '<div class="scale" data-block="c' + i + '">' +
        ['1', '2', '3'].map(function (l) { return '<label><input type="radio" name="c' + i + '" value="' + l + '"><span><i class="pts p' + l + '" aria-hidden="true"><b></b><b></b><b></b></i>' + P.LEVELS[l] + '</span></label>'; }).join('') +
        '</div><div class="ev-title">دليل المعيار ' + i + ' <span style="color:var(--err)">*</span></div><div class="ev" data-block="e' + i + '">' +
        P.EVIDENCE.map(function (e, k) { return '<label><input type="checkbox" name="e' + i + '" value="' + (k + 1) + '"><span>' + esc(e) + '</span></label>'; }).join('') +
        '</div></div>';
      var k = P.COMMENT_AFTER[i];
      if (k) {
        h += '<div class="comments"><p>اكتب نقطتي قوة ومجالًا واحدًا للتطوير (' + P.COMMENT_RANGE[k] + ')</p><div class="grid">' +
          '<div><label class="f">نقاط القوة <span class="req">*</span></label><textarea name="str' + k + '" placeholder="اكتب نقطتي قوة..."></textarea></div>' +
          '<div><label class="f">نقطة التطوير <span class="req">*</span></label><textarea name="dev' + k + '" placeholder="اكتب مجالًا للتطوير..."></textarea></div></div></div>';
      }
    });
    $('#criteria').innerHTML = h;
    $('#critNav').innerHTML = P.CRITERIA.map(function (c, k) { return '<button type="button" data-go="' + (k + 1) + '" title="' + esc(c[0]) + '" aria-label="المعيار ' + (k + 1) + ': ' + esc(c[0]) + '">' + (k + 1) + '</button>'; }).join('');
    $('#critNav').onclick = function (e) { var b = e.target.closest('button'); if (b) $('#crit' + b.dataset.go).scrollIntoView({ behavior: 'smooth' }); };
    f.addEventListener('input', onFormChange);
    f.addEventListener('change', onFormChange);
  }

  /** خط التقدّم في البانر: المعيار مكتمل إذا كان له تقدير ودليل واحد على الأقل */
  function paintProgress() {
    var f = $('#patForm'), n = 0;
    for (var i = 1; i <= 11; i++) {
      var ok = !!($('input[name=c' + i + ']:checked', f) && $('input[name=e' + i + ']:checked', f));
      if (ok) n++;
      $('#crit' + i).classList.toggle('ok', ok);
      $('#critNav').children[i - 1].classList.toggle('ok', ok);
    }
    $('#doneN').textContent = n;
    $('#base').style.setProperty('--p', n / 11);
  }

  function lastProject() { try { return localStorage.getItem('pat.project') || ''; } catch (e) { return ''; } }
  function readForm() {
    var f = $('#patForm'), d = {};
    ['ministerialNo', 'studentName', 'gender', 'directorate', 'schoolType', 'schoolName', 'track', 'assessDate', 'project'].forEach(function (n) {
      d[n] = P.digits(f.elements[n].value).trim();
    });
    d.ministerialNo = d.ministerialNo.replace(/\s+/g, '');
    d.studentName = f.elements.studentName.value.replace(/\s+/g, ' ').trim();
    d.schoolName = f.elements.schoolName.value.replace(/\s+/g, ' ').trim();
    var ver = $('input[name=version]:checked', f); d.version = ver ? ver.value : '';
    d.stage = d.version ? byVersion(d.version).stage : '';
    for (var i = 1; i <= 11; i++) {
      var c = $('input[name=c' + i + ']:checked', f); d['c' + i] = c ? c.value : '';
      d['e' + i] = $all('input[name=e' + i + ']:checked', f).map(function (x) { return x.value; });
    }
    [1, 2, 3].forEach(function (k) { d['str' + k] = f.elements['str' + k].value.trim(); d['dev' + k] = f.elements['dev' + k].value.trim(); });
    return d;
  }
  function writeForm(d) {
    var f = $('#patForm');
    ['ministerialNo', 'studentName', 'gender', 'directorate', 'schoolType', 'schoolName', 'track', 'assessDate', 'project'].forEach(function (n) {
      if (d[n] != null) f.elements[n].value = d[n];
    });
    // مسودة أو نموذج من قبل ربط التقييم بأداته: الناقص يُستنتج، والمتعارض يُترك فارغاً ليختار المدرس
    var a = P.ASSESSMENTS.filter(function (x) { return (d.version || d.stage) && (!d.version || x.version === d.version) && (!d.stage || x.stage === d.stage); })[0];
    $all('input[name=version]', f).forEach(function (x) { x.checked = !!a && x.value === a.version; });
    for (var i = 1; i <= 11; i++) {
      $all('input[name=c' + i + ']', f).forEach(function (x) { x.checked = x.value === String(d['c' + i] || ''); });
      var ev = Array.isArray(d['e' + i]) ? d['e' + i] : String(d['e' + i] || '').split(',');
      $all('input[name=e' + i + ']', f).forEach(function (x) { x.checked = ev.indexOf(x.value) >= 0; });
    }
    [1, 2, 3].forEach(function (k) { f.elements['str' + k].value = d['str' + k] || ''; f.elements['dev' + k].value = d['dev' + k] || ''; });
    paintProgress();
  }

  // ------------------------------------------------------------ التحقق
  var LABELS = { ministerialNo: 'الرقم الوزاري', studentName: 'اسم المعلم الطالب', gender: 'الجنس', directorate: 'المديرية', schoolType: 'نوع المدرسة', schoolName: 'اسم المدرسة', track: 'مسار الدبلوم', assessDate: 'التاريخ', version: 'التقييم', project: 'اسم المشروع' };
  function validate(d) {
    if (!/^\d{3,15}$/.test(d.ministerialNo)) return ['ministerialNo', 'الرقم الوزاري أرقام فقط.'];
    if (d.studentName.split(' ').length < 2) return ['studentName', 'اكتب اسم المعلم الطالب كاملاً.'];
    var order = ['gender', 'directorate', 'schoolType', 'schoolName', 'track', 'assessDate', 'project', 'version'];
    for (var j = 0; j < order.length; j++) {
      if (order[j] === 'schoolName' && d.schoolName.length < 3) return ['schoolName', 'اكتب اسم المدرسة.'];
      if (!d[order[j]]) return [order[j], 'اختر ' + LABELS[order[j]] + '.'];
    }
    for (var i = 1; i <= 11; i++) {
      if (!d['c' + i]) return ['c' + i, 'اختر تقدير المعيار ' + i + '.'];
      if (!d['e' + i].length) return ['e' + i, 'اختر دليلاً واحداً على الأقل للمعيار ' + i + '.'];
      var k = P.COMMENT_AFTER[i];
      if (k && !d['str' + k]) return ['str' + k, 'اكتب نقاط القوة (' + P.COMMENT_RANGE[k] + ').'];
      if (k && !d['dev' + k]) return ['dev' + k, 'اكتب نقطة التطوير (' + P.COMMENT_RANGE[k] + ').'];
    }
    return null;
  }
  function markInvalid(field, msg) {
    clearInvalid();
    var f = $('#patForm');
    var el = f.elements[field] && f.elements[field].nodeName ? f.elements[field] : null;
    var target = el || $('[data-block="' + field + '"]', f);
    if (!target) { P.toast(msg, 'err'); return; }
    target.classList.add(el ? 'invalid' : 'block-invalid');
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (el) setTimeout(function () { el.focus({ preventScroll: true }); }, 350);
    P.toast(msg, 'err');
  }
  function clearInvalid() {
    $all('#patForm .invalid').forEach(function (x) { x.classList.remove('invalid'); });
    $all('#patForm .block-invalid').forEach(function (x) { x.classList.remove('block-invalid'); });
  }

  // ------------------------------------------------------------ المسودة
  var draftTimer;
  function onFormChange(e) {
    if (e && e.target) { e.target.classList.remove('invalid'); var b = e.target.closest('.block-invalid'); if (b) b.classList.remove('block-invalid'); }
    paintProgress();
    clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      try { localStorage.setItem(DKEY, JSON.stringify({ data: readForm(), editingKey: editingKey, at: Date.now() })); $('#draftNote').textContent = 'مسودة محفوظة على هذا الجهاز'; } catch (err) {}
    }, 500);
  }
  function restoreDraft() {
    try {
      var dr = JSON.parse(localStorage.getItem(DKEY) || 'null');
      if (dr && dr.data) { writeForm(dr.data); setEditing(dr.editingKey || null, dr.data); $('#draftNote').textContent = 'تمت استعادة مسودتك غير المرسلة'; }
    } catch (e) {}
  }
  function resetForm(keepContext) {
    var f = $('#patForm'), prev = readForm();
    f.reset();
    f.elements.assessDate.value = keepContext ? prev.assessDate : P.todayIso();
    f.elements.project.value = prev.project || lastProject();
    if (keepContext) { $all('input[name=version]', f).forEach(function (x) { x.checked = x.value === prev.version; }); }
    setEditing(null);
    localStorage.removeItem(DKEY);
    $('#draftNote').textContent = '';
    clearInvalid();
    paintProgress();
  }
  // بعد حفظ طالب جديد: تُفرَّغ بياناته الشخصية فقط وتبقى المعايير للطالب التالي
  var PERSONAL = ['ministerialNo', 'studentName', 'gender', 'directorate', 'schoolType', 'schoolName', 'track'];
  function nextStudent() {
    var f = $('#patForm');
    PERSONAL.forEach(function (n) { f.elements[n].value = ''; });
    clearInvalid();
    clearTimeout(draftTimer);
    $('#draftNote').textContent = '';
    // تبقى المعايير بعد إعادة تحميل الصفحة أيضاً
    try { localStorage.setItem(DKEY, JSON.stringify({ data: readForm(), editingKey: null, at: Date.now() })); } catch (e) {}
  }
  function setEditing(key, d) {
    editingKey = key;
    var n = $('#editNote');
    if (key && d) { n.textContent = 'تعديل نموذج محفوظ: ' + d.studentName + ' (' + d.ministerialNo + ') — ' + formTitleOf(d) + '. الحفظ يستبدل هذا النموذج، أما إذا غيّرت التقييم فيُحفظ نموذج جديد ويبقى هذا كما هو.'; n.classList.remove('hidden'); $('#formTitle').textContent = 'تعديل بيانات المعلم الطالب'; }
    else { n.classList.add('hidden'); $('#formTitle').textContent = 'بيانات المعلم الطالب'; }
  }
  $('#btnClear').onclick = function () { if (confirmBox('تفريغ كل حقول النموذج؟')) resetForm(false); };

  // ------------------------------------------------------------ الحفظ
  var sending = false;
  $('#patForm').onsubmit = function (ev) {
    ev.preventDefault();
    if (sending) return;
    var d = readForm();
    var bad = validate(d);
    if (bad) return markInvalid(bad[0], bad[1]);
    var dup = students.filter(function (s) { return s.ministerialNo === d.ministerialNo && s.stage === d.stage && s.version === d.version; })[0];
    if (dup && dup.key !== editingKey && !confirmBox('يوجد نموذج محفوظ لهذا الرقم الوزاري في التقييم نفسه (' + dup.studentName + ').\nالحفظ سيستبدل النموذج السابق. متابعة؟')) return;
    sending = true; $('#btnSubmit').disabled = true;
    P.busy(true, 'جارٍ الحفظ…');
    P.post({ action: 'submit', cohort: cohort.code, email: session.email, token: session.token, data: d }).then(function (r) {
      if (!r.ok) {
        P.busy(false); sending = false; $('#btnSubmit').disabled = false;
        if (sessionExpired(r)) return;
        if (r.field) return markInvalid(r.field, r.message);
        return P.toast(r.message + ' (مسودتك محفوظة على هذا الجهاز)', 'err', 8000);
      }
      try { localStorage.setItem('pat.project', d.project); } catch (e) {}
      upsertStudent(r.record);
      refreshStudents(true);
      P.busy(true, 'جارٍ إنشاء PDF…');
      return P.downloadPdf(r.record, cohort.name).then(function () {
        P.busy(false);
        P.toast((r.replaced ? 'تم تحديث النموذج' : 'تم الحفظ') + ' وتنزيل PDF ✓', 'ok');
      }, function () {
        P.busy(false);
        P.toast('تم الحفظ ✓ لكن تعذّر إنشاء PDF. نزّله من قائمة «طلابي».', 'err', 8000);
      }).then(function () {
        sending = false; $('#btnSubmit').disabled = false;
        if (editingKey) resetForm(true); else nextStudent();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  };

  // ------------------------------------------------------------ قائمة طلابي
  function upsertStudent(rec) {
    listSeq++;
    students = students.filter(function (s) { return s.key !== rec.key; });
    students.unshift({ key: rec.key, ministerialNo: rec.ministerialNo, studentName: rec.studentName, stage: rec.stage, version: rec.version, updatedAt: rec.updatedAt, revision: rec.revision });
    renderStudents();
  }
  // quiet: تحديث تلقائي بعد الحفظ، لا يخفي القائمة الحالية ولا يستبدلها برسالة إن فشل
  function refreshStudents(quiet) {
    var seq = ++listSeq;
    if (!quiet) $('#studentsBody').innerHTML = '<p class="empty">جارٍ التحميل…</p>';
    P.post({ action: 'myStudents', cohort: cohort.code, email: session.email, token: session.token }, quiet ? { tries: 2 } : null).then(function (r) {
      if (seq !== listSeq || (quiet && !r.ok)) return;
      if (!r.ok) { if (sessionExpired(r)) return; $('#studentsBody').innerHTML = '<p class="empty">' + esc(r.message) + '</p>'; return; }
      students = r.students || [];
      if (r.profile) { session.profile = r.profile; localStorage.setItem(SKEY, JSON.stringify(session)); }
      renderStudents();
    });
  }
  $('#btnRefresh').onclick = function () { refreshStudents(); };
  function byVersion(v) { return P.ASSESSMENTS.filter(function (a) { return a.version === v; })[0]; }
  function formTitleOf(s) { return s.stage + ' — ' + s.version; }
  // سجل مستقل لكل تقييم
  function renderStudents() {
    $('#countChip').textContent = students.length;
    $('#studentsBody').innerHTML = P.ASSESSMENTS.map(function (a) {
      var list = students.filter(function (s) { return s.version === a.version; });
      return '<section class="ver" data-version="' + esc(a.version) + '"><h3><bdi>' + esc(a.title) + '</bdi> <span class="chip">' + list.length + '</span></h3>' +
        (list.length ? '<div class="tablewrap"><table class="list"><thead><tr><th>الرقم الوزاري</th><th>المعلم الطالب</th><th>آخر حفظ</th><th></th></tr></thead><tbody>' + list.map(studentRow).join('') + '</tbody></table></div>'
          : '<p class="empty">لا توجد نماذج محفوظة في هذا السجل.</p>') + '</section>';
    }).join('');
  }
  function studentRow(s) {
    var k = esc(s.key), odd = byVersion(s.version).stage !== s.stage; // نموذج قديم بتقييم مع أداة الآخر
    return '<tr><td class="ltr">' + esc(s.ministerialNo) + '</td><td>' + esc(s.studentName) + (odd ? ' <span class="chip">' + esc(s.stage) + '</span>' : '') + '</td><td class="hint">' + esc(String(s.updatedAt).replace('T', ' ').slice(0, 16)) + '</td>' +
      '<td class="acts"><button class="btn ghost small" data-pdf="' + k + '">PDF</button> <button class="btn light small" data-edit="' + k + '">تعديل</button> <button class="btn danger small" data-del="' + k + '">حذف</button></td></tr>';
  }
  function deleteStudent(key) {
    var s = students.filter(function (x) { return x.key === key; })[0]; if (!s) return;
    if (!confirmBox('حذف هذا النموذج؟\n' + s.studentName + ' (' + s.ministerialNo + ')\n' + formTitleOf(s) + '\n\nيُحذف هذا النموذج وحده، وتبقى نماذج الطالب الأخرى كما هي.')) return;
    P.busy(true, 'جارٍ الحذف…');
    P.post({ action: 'deleteSubmission', cohort: cohort.code, email: session.email, token: session.token, key: key }).then(function (r) {
      P.busy(false);
      // NOT_FOUND: حُذف من قبل (من جهاز آخر، أو وصل الطلب مرتين)
      if (!r.ok && r.code !== 'NOT_FOUND') { if (!sessionExpired(r)) P.toast(r.message, 'err', 8000); return; }
      listSeq++;
      students = students.filter(function (x) { return x.key !== key; });
      renderStudents();
      if (editingKey === key) { setEditing(null); onFormChange(); }
      P.toast('تم حذف النموذج ✓', 'ok');
      refreshStudents(true);
    });
  }
  $('#studentsBody').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.del) return deleteStudent(b.dataset.del);
    var key = b.dataset.pdf || b.dataset.edit;
    P.busy(true, 'جارٍ جلب النموذج…');
    P.post({ action: 'getSubmission', cohort: cohort.code, email: session.email, token: session.token, key: key }).then(function (r) {
      if (!r.ok) { P.busy(false); if (!sessionExpired(r)) P.toast(r.message, 'err'); return; }
      if (b.dataset.pdf) {
        P.busy(true, 'جارٍ إنشاء PDF…');
        P.downloadPdf(r.record, cohort.name).then(function () { P.busy(false); }, function () { P.busy(false); P.toast('تعذّر إنشاء PDF.', 'err'); });
      } else {
        P.busy(false);
        writeForm(r.record); setEditing(key, r.record); onFormChange();
        $('#patForm').scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  // ------------------------------------------------------------ Excel الشعبة
  $('#btnExcel').onclick = function () {
    P.askPin('تنزيل Excel شعبتي', 'أدخل رمزك المكوّن من 4 أرقام', 4).then(function (pin) {
      if (!pin) return;
      P.busy(true, 'جارٍ تجهيز ملف Excel…');
      P.post({ action: 'exportSection', cohort: cohort.code, email: session.email, pin: pin }).then(function (r) {
        P.busy(false);
        if (!r.ok) return P.toast(r.message, 'err');
        var recs = r.rows.map(function (row) { return P.rowToRecord(r.fields, row); })
          .sort(function (a, b) { return a.studentName.localeCompare(b.studentName, 'ar'); });
        var name = r.profile.name + ' - ' + r.profile.section;
        P.downloadWorkbook(name, [
          { name: 'كل النماذج', rows: recs.map(P.excelRow), note: 'لا توجد نماذج محفوظة بعد' }
        ].concat(P.ASSESSMENTS.map(function (a) {
          var sub = recs.filter(function (x) { return x.stage === a.stage && x.version === a.version; });
          return { name: a.stage + ' - ' + a.version, rows: sub.map(P.excelRow) };
        }).filter(function (s) { return s.rows.length; })));
        P.toast('تم تنزيل ملف Excel (' + recs.length + ' نموذجاً)', 'ok');
      });
    });
  };
})();
