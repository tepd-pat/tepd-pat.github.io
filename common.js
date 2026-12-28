/* TEPD PAT — أدوات مشتركة: الإعدادات، الاتصال بالخادم، PDF، Excel */
(function (global) {
  'use strict';

  var API_URL = 'https://script.google.com/macros/s/AKfycbxfWWgoRdmxUDrU4ubh-6WP73alM4TSDMXv-tDaTfRIxPGVea6zXu0MbX20lKmawCJH/exec';

  // الأسماء الأولى فقط: القائمة الفعلية من الخادم، لأن المدير يبدّل القادة ويضيفهم ويحذفهم من لوحته
  var COHORTS = [
    { code: 'manadi', name: 'دفعة أسامة المنادي' },
    { code: 'najjar', name: 'دفعة محمد النجار' },
    { code: 'shanaa', name: 'دفعة إيناس شناعة' },
    { code: 'huwaitat', name: 'دفعة مي الحويطات' },
    { code: 'abuhardan', name: 'دفعة فراس أبو حردان' },
    { code: 'zaben', name: 'دفعة العنود الزبن' }
  ];

  var LISTS = {
    directorates: ['قصبة عمان','الجامعة','القويسمة','سحاب','ماركا','وادي السير','ناعور','الجيزة','الموقر','مأدبا','ذيبان','الزرقاء 1','الزرقاء 2','الرصيفة','السلط','دير علا','الشونة الجنوبية','عين الباشا','قصبة اربد','بني عبيد','المزار الشمالي','الطيبة والوسطية','بني كنانة','الكورة','الرمثا','الاغوار الشمالية','جرش','عجلون','المفرق','البادية الشمالية الشرقية','البادية الشمالية الغربية','الكرك','الاغوار الجنوبية','القصر','المزار الجنوبي','الطفيلة','بصيرا','معان','البتراء','الشوبك','البادية الجنوبية','العقبة'],
    genders: ['ذكر', 'انثى'],
    schoolTypes: ['مدرسة اكاديمية', 'مدرسة مهنية', 'مدرسة شاملة'],
    tracks: ['المسار العام', 'مسار اللغة العربية', 'مسار الرياضيات', 'مسار العلوم', 'مسار الصفوف الثلاثة الأولى'],
    stages: ['التقييم 1', 'التقييم 2'],
    versions: ['PAT1', 'Final PAT'],
    projects: ['وزارة', 'وزارة/بيتك', 'تطوير']
  };

  // لكل تقييم أداة واحدة
  var ASSESSMENTS = [{ stage: 'التقييم 1', version: 'PAT1' }, { stage: 'التقييم 2', version: 'Final PAT' }].map(function (a) {
    a.title = a.stage + ' — ' + a.version; return a;
  });
  function countOf(list, a) { return list.filter(function (x) { return x.stage === a.stage && x.version === a.version; }).length; }

  // اسم المشروع كما يظهر تحت العنوان في PDF
  var PROJECT_EN = { 'وزارة': 'MOE Project', 'وزارة/بيتك': 'MOE / BETC Project', 'تطوير': 'Tatweer Project' };
  var DEFAULT_PROJECT = 'وزارة';

  var LEVELS = { '1': 'مبتدئ 1', '2': 'متمكن 2', '3': 'خبير 3' };

  var EVIDENCE = [
    'M1 بيداغوجيا التقييمات التكوينية والختامية في التعلم والتعليم',
    'M2 تقييمات مبحث التخصص (البحث الاستقصائي) - تكويني وختامي',
    'M3 الخبرة المدرسية (SEP 1-2) المقالات التأملية - التكوينية والختامية',
    'تقرير تقدم الطلبة',
    'سجل متابعة الطلبة RAG',
    'أداة التقييم المهني',
    'خطة الدعم',
    'تقرير الملاحظة الصفية',
    'ملف الانجاز'
  ];

  var CRITERIA = [
    ['معرفة المحتوى', 'إظهار فهمًا للمفاهيم الأساسية في التخصص (المحتوى) ويمكنه إنشاء خبرات تعليمية ذات صلة ومغزى للطلبة.'],
    ['معرفة المحتوى التربوي', 'اظهار فهمًا وتطبيقًا لمنهجيات وطرق تدريس المحتوى (الموضوع) لإشراك المتعلمين.'],
    ['التخطيط للتعليم', 'التخطيط بشكل فعال باستخدام معرفة المحتوى والمعرفة التربوية والمصادر لتعليم المتعلمين مراعيًا اختلاف حاجاتهم وخلفياتهم.'],
    ['المعرفة بالمنهج', 'إظهار فهمًا لمتطلبات المنهج والقدرة على تطوير المعرفة بالمنهج.'],
    ['التعلم والتعليم', 'استخدام مجموعة متنوعة من الاستراتيجيات والأنشطة ومصادر وخبرات التعلم لتعزيز ودعم إنجازات المتعلمين ورفع مستوى التوقعات.'],
    ['التقييم', 'فهم طرق التقييم التكويني والختامي واستخدامها لدعم تعلم الطلبة وتوجيه التخطيط والتدريس.'],
    ['بيئة التعلم', 'إنشاء وإدارة بيئة التعلم الداعمة التي تشمل جميع الطلبة.'],
    ['التمايز', 'تمايز التعلم وفقًا لنمو المتعلمين واحتياجاتهم وقدراتهم لمساعدتهم على تلبية المعايير العالية.'],
    ['المعلمون كمهنيين محترفين', 'التعاون والتواصل بشكل فعال ومهني وأخلاقي مع أصحاب المصلحة للنهوض بالمهنة وضمان نمو المتعلمين.'],
    ['التطور المهني', 'اظهار الالتزام بالتطوير المهني مدى الحياة وقيادة ذلك بنشاط وتطوير المدرسة والمناهج الدراسية بناءً على ممارسات البحث التربوي.'],
    ['العدالة والشمولية في التعليم', 'توظيف الفهم للتنوع والاختلافات (بين الطلبة بما فيهم المجموعات العشر المعرضة للإقصاء) لبناء بيئة ورحلة تعليمية شاملة وعادلة تمكن كل المتعلمين من تحقيق معايير عالية.']
  ];

  // خانات القوة/التطوير تأتي بعد المعايير 2 و7 و11
  var COMMENT_AFTER = { 2: 1, 7: 2, 11: 3 };
  var COMMENT_RANGE = { 1: 'المعايير 1–2', 2: 'المعايير 3–7', 3: 'المعايير 8–11' };

  // ---------------------------------------------------------- أدوات عامة
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function digits(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0660-\u0669]/g, function (c) { return c.charCodeAt(0) - 0x0660; })
      .replace(/[\u06F0-\u06F9]/g, function (c) { return c.charCodeAt(0) - 0x06F0; });
  }
  function normSection(v) {
    var s = digits(v).replace(/\s+/g, '').toUpperCase().replace(/^جي/, 'G').replace(/^ج/, 'G');
    var m = /^G0*(\d{1,3})$/.exec(s);
    return m && m[1] !== '0' ? 'G' + parseInt(m[1], 10) : null;
  }
  function todayIso() {
    var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }
  function cohortFromUrl() {
    var p = new URLSearchParams(location.search);
    var c = (p.get('c') || p.get('cohort') || '').toLowerCase();
    if (!/^[a-z0-9]{2,20}$/.test(c)) return null;
    var known = COHORTS.filter(function (x) { return x.code === c; })[0], saved = null;
    try { saved = localStorage.getItem('pat.cohort.' + c); } catch (e) {}
    return { code: c, name: saved || (known ? known.name : '') };
  }
  /** اسم الدفعة وحالتها من الخادم: show() عند معرفة الاسم أو تغيّره، وstopped(الرسالة) إن حُذفت الدفعة أو لم توجد، وdone(الرد) */
  function syncCohort(cohort, o) {
    if (cohort.name) o.show();
    post({ action: 'cohort', cohort: cohort.code }, { tries: 2 }).then(function (r) {
      if (r.code === 'NO_COHORT') return o.stopped(r.message);
      if (r.ok) nameCohort(cohort, r.cohort.name, o.show);
      if (o.done) o.done(r);
    });
  }
  function nameCohort(cohort, name, show) {
    try { localStorage.setItem('pat.cohort.' + cohort.code, name); } catch (e) {}
    if (cohort.name === name) return;
    cohort.name = name; show();
  }
  function safeName(s) { return String(s).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim(); }

  // ---------------------------------------------------------- واجهة المستخدم
  var toastTimer;
  function toast(msg, kind, ms) {
    var t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.className = 'toast ' + (kind || 'info'); t.textContent = msg; t.style.display = 'block';
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.style.display = 'none'; }, ms || 4500);
  }
  function busy(on, msg) {
    var b = $('#busy');
    if (!b) { b = document.createElement('div'); b.id = 'busy'; b.className = 'busy'; b.innerHTML = '<div class="spin"></div><div class="msg"></div>'; document.body.appendChild(b); }
    b.querySelector('.msg').textContent = msg || 'جارٍ التنفيذ…';
    b.classList.toggle('on', !!on);
  }
  /** نافذة إدخال رمز (PIN) — ترجع Promise بالرمز أو null */
  function askPin(title, hint, len) {
    return new Promise(function (resolve) {
      var ov = document.createElement('div'); ov.className = 'overlay on';
      ov.innerHTML = '<div class="modal"><h3>' + esc(title) + '</h3><p class="hint">' + esc(hint || '') + '</p>' +
        '<input type="password" inputmode="numeric" autocomplete="off" maxlength="' + (len || 6) + '" class="ltr" style="font-size:22px;letter-spacing:8px;text-align:center">' +
        '<div class="row" style="margin-top:14px"><button class="btn" data-ok>متابعة</button><button class="btn light" data-cancel>إلغاء</button></div></div>';
      document.body.appendChild(ov);
      var inp = ov.querySelector('input'); inp.focus();
      function done(v) { ov.remove(); resolve(v); }
      ov.querySelector('[data-ok]').onclick = function () { done(digits(inp.value).trim() || null); };
      ov.querySelector('[data-cancel]').onclick = function () { done(null); };
      inp.onkeydown = function (e) { if (e.key === 'Enter') done(digits(inp.value).trim() || null); if (e.key === 'Escape') done(null); };
    });
  }

  // ---------------------------------------------------------- الاتصال بالخادم
  var RETRY_CODES = { BUSY: 1, SERVER: 1, NETWORK: 1 };
  /** مهلة تتضاعف مع جزء عشوائي، حتى لا تعود كل الأجهزة في اللحظة نفسها */
  function retryDelay(n) { return Math.min(12000, 1500 * Math.pow(2, n - 1)) * (0.6 + Math.random() * 0.8); }
  function post(body, opts) {
    opts = opts || {};
    var tries = opts.tries || 4;
    var attempt = 0;
    function once() {
      attempt++;
      return fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .catch(function () { return { ok: false, code: 'NETWORK', message: 'تعذّر الاتصال بالخادم. تحقق من الإنترنت.' }; })
        .then(function (res) {
          if (!res.ok && RETRY_CODES[res.code] && attempt < tries) {
            return new Promise(function (r) { setTimeout(r, retryDelay(attempt)); }).then(once);
          }
          return res;
        });
    }
    return once();
  }

  // ---------------------------------------------------------- تحويل الصفوف
  function rowToRecord(fields, row) {
    var o = {}; fields.forEach(function (f, i) { o[f] = row[i] == null ? '' : String(row[i]).trim(); }); return o;
  }
  function evidenceNames(codes) {
    return String(codes || '').split(',').filter(Boolean).map(function (n) { return EVIDENCE[parseInt(n, 10) - 1] || n; });
  }
  function totals(rec) {
    var sum = 0, n = 0;
    for (var i = 1; i <= 11; i++) { var v = parseInt(rec['c' + i], 10); if (v) { sum += v; n++; } }
    return { sum: sum, avg: n ? Math.round((sum / n) * 100) / 100 : '' };
  }

  /** صف Excel مقروء (أعمدة عربية موسّعة) */
  function excelRow(rec) {
    var o = {
      'الرقم الوزاري': rec.ministerialNo,
      'المعلم الطالب': rec.studentName,
      'الجنس': rec.gender,
      'المديرية': rec.directorate,
      'نوع المدرسة': rec.schoolType,
      'اسم المدرسة': rec.schoolName || '',
      'مسار الدبلوم': rec.track,
      'التاريخ': rec.assessDate,
      'مرحلة التقييم': rec.stage,
      'نوع النسخة': rec.version,
      'اسم المشروع': rec.project || DEFAULT_PROJECT,
      'مدرس المعلمين': rec.teName,
      'الشعبة': rec.section,
      'TE Initial': rec.teInitial,
      'QRTA Email': rec.teEmail
    };
    for (var i = 1; i <= 11; i++) {
      o['م' + i + ' ' + CRITERIA[i - 1][0] + ' — التقدير'] = rec['c' + i] ? Number(rec['c' + i]) : '';
      o['م' + i + ' — الأدلة'] = evidenceNames(rec['e' + i]).join('، ');
    }
    var t = totals(rec);
    o['مجموع التقديرات'] = t.sum; o['متوسط التقدير'] = t.avg;
    [1, 2, 3].forEach(function (k) {
      o['نقاط القوة (' + COMMENT_RANGE[k] + ')'] = rec['str' + k];
      o['نقطة التطوير (' + COMMENT_RANGE[k] + ')'] = rec['dev' + k];
    });
    o['آخر تعديل'] = rec.updatedAt; o['رقم النسخة'] = rec.revision;
    return o;
  }

  function sheetFrom(rows, emptyNote) {
    var ws = rows.length ? XLSX.utils.json_to_sheet(rows) : XLSX.utils.aoa_to_sheet([[emptyNote || 'لا توجد بيانات']]);
    if (rows.length) {
      var keys = Object.keys(rows[0]);
      ws['!cols'] = keys.map(function (k) {
        var w = Math.max(k.length, 6);
        rows.slice(0, 200).forEach(function (r) { var l = String(r[k] == null ? '' : r[k]).length; if (l > w) w = l; });
        return { wch: Math.min(w + 2, 60) };
      });
      ws['!autofilter'] = { ref: ws['!ref'] };
    }
    return ws;
  }
  function sheetName(s, used) {
    var n = String(s).replace(/[\\\/\?\*\[\]:]/g, '-').slice(0, 31) || 'ورقة';
    var base = n, i = 2;
    while (used[n]) { n = (base.slice(0, 27) + ' (' + i++ + ')'); }
    used[n] = 1; return n;
  }
  /** sheets: [{name, rows:[obj], note}] */
  function downloadWorkbook(filename, sheets) {
    var wb = XLSX.utils.book_new(); var used = {};
    sheets.forEach(function (s) { XLSX.utils.book_append_sheet(wb, sheetFrom(s.rows, s.note), sheetName(s.name, used)); });
    wb.Workbook = { Views: [{ RTL: true }] };
    var data = XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
    var blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = safeName(filename) + '.xlsx';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  // ---------------------------------------------------------- PDF
  function pdfFileName(rec) {
    return safeName(rec.ministerialNo + '_' + rec.version + '_' + (rec.teInitial || '')) + '.pdf';
  }
  function enDate(d) {
    return d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  }
  function isoToEnDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    return m ? enDate(new Date(+m[1], +m[2] - 1, +m[3])) : esc(iso);
  }
  /** قالب PDF مطابق لنسخة JotForm الرسمية (TEPD PAT Tool - MOE Project) */
  function pdfHtml(rec) {
    function row(k, v, opts) {
      opts = opts || {};
      var val = opts.chips ? '<div class="jp-chips">' + v.map(function (x) { return '<span class="jp-chip">' + esc(x) + '</span>'; }).join('') + '</div>'
        : '<div class="jp-v' + (opts.enV ? ' en' : '') + '"' + (opts.enV ? ' dir="ltr"' : '') + '>' + esc(v) + '</div>';
      return '<div class="jp-row blk' + (opts.chips ? ' c' : '') + '"><div class="jp-k' + (opts.enK ? ' en' : '') + '"' + (opts.enK ? ' dir="ltr"' : '') + '>' + (opts.rawK || esc(k)) + '</div>' + val + '</div>';
    }
    function comments(k) {
      return '<div class="jp-cm blk"><h4>اكتب نقطتي قوة و ومجالا واحدا للتطوير أينما وردت</h4><div>' +
        esc('نقاط القوة\n' + (rec['str' + k] || '') + '\nنقطة تطوير\n' + (rec['dev' + k] || '')) + '</div></div>';
    }
    var h = '<div class="jp"><div class="jp-band"><div class="jp-logo">' + (window.PAT_LOGO || '') + '</div><div class="jp-date" dir="ltr">' + enDate(new Date()) + '</div>' +
      '<div class="jp-title">أداة تقييم الأداء للدبلوم المهني في التعليم</div><div class="jp-sub" dir="ltr">TEPD PAT Tool - ' + esc(PROJECT_EN[rec.project || DEFAULT_PROJECT] || rec.project) + '</div></div><div class="jp-body">';
    h += row('Information', rec.teName, { enK: true });
    h += row('المديرية', [rec.directorate], { chips: true });
    h += row('المشرف/ة الأكاديمي', [rec.teName], { chips: true });
    h += row('QRTA Email', rec.teEmail, { enK: true, enV: true });
    h += row('الرقم الوزاري / الأكاديمي للمعلم الطالب', rec.ministerialNo, { enV: true });
    h += row('المعلم الطالب/ ة', rec.studentName);
    h += row('الجنس', [rec.gender], { chips: true });
    // النوع والاسم في سطر واحد حتى لا يزيد عدد صفحات PDF
    h += rec.schoolName ? row('نوع المدرسة / اسم المدرسة', [rec.schoolType, rec.schoolName], { chips: true })
      : row('نوع المدرسة', [rec.schoolType], { chips: true });
    h += row('مسار الدبلوم', [rec.track], { chips: true });
    h += row('التاريخ', isoToEnDate(rec.assessDate), { enV: true });
    h += row('مرحلة التقييم', [rec.stage], { chips: true });
    for (var i = 1; i <= 11; i++) {
      h += '<div class="blk"><div class="jp-ch">المعيار ' + i + ': ' + esc(CRITERIA[i - 1][0]) + '</div>' +
        '<div class="jp-tbl"><div class="jp-desc">' + esc(CRITERIA[i - 1][1]) + '</div><div class="jp-lvl">' + esc(LEVELS[rec['c' + i]] || '') + '</div></div></div>';
      if (i === 2) h += comments(1);
      if (i === 11) h += comments(3);
      h += row('', evidenceNames(rec['e' + i]), { chips: true, rawK: 'دليل المعيار <span class="num">' + i + '</span>' });
      if (i === 7) h += comments(2);
    }
    return h + '</div></div>';
  }
  function downloadPdf(rec) {
    return window.PATPDF.download(pdfHtml(rec), pdfFileName(rec));
  }

  /** أوراق Excel لدفعة: ملخص + كل النماذج + ورقة لكل مدرس */
  function cohortSheets(r) {
    var recs = r.rows.map(function (row) { return rowToRecord(r.fields, row); });
    var byTe = {};
    recs.forEach(function (x) { (byTe[x.teEmail] = byTe[x.teEmail] || []).push(x); });
    // نماذج حُذف صف مدرسها من الملف يدوياً: لا تسقط من Excel
    var known = {}; r.teachers.forEach(function (te) { known[te.email] = 1; });
    var orphans = Object.keys(byTe).filter(function (e) { return !known[e]; }).map(function (e) {
      var x = byTe[e][0]; return { email: e, name: x.teName, initial: x.teInitial, section: x.section, missing: true };
    });
    var status = function (te) { return te.removedAt ? 'محذوف' : te.missing ? 'غير مسجّل' : 'مسجّل'; };
    var teachers = r.teachers.concat(orphans).sort(function (a, b) { return num(a.section) - num(b.section); });
    var summary = teachers.map(function (te) {
      var list = byTe[te.email] || [];
      var o = { 'الشعبة': te.section, 'مدرس المعلمين': te.name, 'QRTA Email': te.email, 'TE Initial': te.initial, 'الحالة': status(te),
        'عدد المعلمين الطلبة': uniq(list), 'عدد النماذج': list.length };
      ASSESSMENTS.forEach(function (a) { o[a.title] = countOf(list, a); });
      o['تاريخ التسجيل'] = String(te.createdAt || '').replace('T', ' '); o['آخر دخول'] = String(te.lastSeen || '').replace('T', ' ');
      return o;
    });
    var all = teachers.reduce(function (a, te) { return a.concat(sortRecs(byTe[te.email] || [])); }, []);
    var sheets = [{ name: 'الملخص', rows: summary, note: 'لا يوجد مدرسون مسجلون' }, { name: 'كل النماذج', rows: all.map(excelRow), note: 'لا توجد نماذج' }];
    teachers.forEach(function (te) {
      var list = sortRecs(byTe[te.email] || []);
      var st = te.removedAt || te.missing ? status(te) + ' ' : '';
      sheets.push({ name: st + te.section + ' - ' + te.name, rows: list.map(excelRow), note: 'لا توجد نماذج لهذا المدرس بعد' });
    });
    return sheets;
  }
  function uniq(list) { var o = {}; list.forEach(function (x) { o[x.ministerialNo] = 1; }); return Object.keys(o).length; }
  function sortRecs(l) { return l.sort(function (a, b) { return a.studentName.localeCompare(b.studentName, 'ar') || a.stage.localeCompare(b.stage); }); }
  function num(s) { var n = parseInt(String(s).replace(/\D/g, ''), 10); return isNaN(n) ? 9999 : n; }

  global.PAT = {
    API_URL: API_URL, COHORTS: COHORTS, PROJECT_EN: PROJECT_EN, DEFAULT_PROJECT: DEFAULT_PROJECT, LISTS: LISTS, ASSESSMENTS: ASSESSMENTS, countOf: countOf, LEVELS: LEVELS, EVIDENCE: EVIDENCE, CRITERIA: CRITERIA,
    COMMENT_AFTER: COMMENT_AFTER, COMMENT_RANGE: COMMENT_RANGE,
    $: $, $all: $all, esc: esc, digits: digits, normSection: normSection, todayIso: todayIso, cohortFromUrl: cohortFromUrl, syncCohort: syncCohort, nameCohort: nameCohort, safeName: safeName,
    toast: toast, busy: busy, askPin: askPin, post: post,
    rowToRecord: rowToRecord, excelRow: excelRow, downloadWorkbook: downloadWorkbook, evidenceNames: evidenceNames, totals: totals,
    downloadPdf: downloadPdf, pdfHtml: pdfHtml, pdfFileName: pdfFileName, cohortSheets: cohortSheets
  };
})(window);
