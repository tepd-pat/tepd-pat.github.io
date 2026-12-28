/* TEPD PAT — إضافة مدرسي المعلمين وحذفهم وإرجاعهم (لوحة القائد ولوحة المدير) */
(function (P) {
  'use strict';
  var $ = P.$, esc = P.esc;

  /** وقت مختصر: 21/12 09:14 */
  P.shortTime = function (v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(String(v || ''));
    return m ? m[3] + '/' + m[2] + ' ' + m[4] : esc(v || '');
  };

  /** نافذة: submit(النموذج، showError، close) عند الضغط على زر المتابعة */
  function dialog(title, html, okLabel, okClass, submit, cancelLabel) {
    var ov = document.createElement('div'), back = document.activeElement; ov.className = 'overlay on';
    ov.innerHTML = '<form class="modal form" role="dialog" aria-modal="true" aria-label="' + esc(title) + '" novalidate><h3>' + esc(title) + '</h3>' + html +
      '<div class="alert err hidden" role="alert"></div><div class="row" style="margin-top:18px"><button class="btn ' + okClass + '">' + esc(okLabel) + '</button><button type="button" class="btn light" data-cancel>' + (cancelLabel || 'إلغاء') + '</button></div></form>';
    document.body.appendChild(ov);
    var f = ov.firstChild, err = $('.alert.err', f);
    function close() { ov.remove(); if (back && back.focus) back.focus(); }
    function showError(msg, field) {
      err.textContent = msg; err.classList.remove('hidden');
      P.$all('.invalid', f).forEach(function (x) { x.classList.remove('invalid'); });
      var el = field && f.elements[field];
      if (el) { el.classList.add('invalid'); el.focus(); } else err.scrollIntoView({ block: 'nearest' });
    }
    $('[data-cancel]', f).onclick = close;
    f.onkeydown = function (e) { if (e.key === 'Escape') close(); };
    f.onsubmit = function (e) {
      e.preventDefault(); err.classList.add('hidden');
      P.$all('.invalid', f).forEach(function (x) { x.classList.remove('invalid'); });
      submit(f, showError, close);
    };
    ($('input', f) || $('[data-cancel]', f)).focus();
  }

  function field(name, label, attrs, full, hint) {
    return '<div' + (full ? ' class="full"' : '') + '><label class="f" for="t_' + name + '">' + label + '</label><input id="t_' + name + '" name="' + name + '" type="text" autocomplete="off" ' + attrs + '>' + (hint ? '<div class="hint">' + hint + '</div>' : '') + '</div>';
  }

  P.dialog = dialog; P.dialogField = field;

  /**
   * o.auth() → { cohort, pin, as }   o.addButton / o.body / o.removed عناصر الصفحة   o.changed() بعد كل تغيير
   */
  P.manageTeachers = function (o) {
    var data = { teachers: [], removed: [] };

    /** طلب واحد؛ إن كانت الشعبة لمدرس آخر يُطلب تأكيد ثم يُعاد مع force */
    function send(body, showError, done) {
      P.busy(true);
      P.post(Object.assign(body, o.auth())).then(function (r) {
        P.busy(false);
        if (r.ok) return done(r);
        if (r.code === 'SECTION_TAKEN' && !body.force) {
          return dialog('الشعبة مسجّلة لمدرس آخر', '<p>' + esc(r.message) + ' هل تريد المتابعة مع ذلك؟</p>', 'متابعة', '', function (f, e, close) {
            close(); body.force = true; send(body, showError, done);
          });
        }
        showError(r.message, r.field);
      });
    }

    o.addButton.onclick = function () {
      dialog('إضافة مدرس', '<div class="grid">' + field('name', 'اسم مدرس المعلمين', 'maxlength="120"', true) +
        field('section', 'الشعبة', 'class="ltr" placeholder="G12"') + field('initial', 'TE Initial', 'class="ltr" maxlength="5" placeholder="AH"') +
        field('email', 'QRTA Email', 'class="ltr" inputmode="email" placeholder="name@staff.qrta.edu.jo"', true) +
        field('newPin', 'رمز أولي من 4 أرقام', 'class="ltr" inputmode="numeric" maxlength="4"', true, 'أبلغ المدرس به. يدخل من رابط الدفعة، ثم «لديّ حساب»، ببريده وهذا الرمز.') + '</div>',
        'إضافة', '', function (f, showError, close) {
          var v = function (n) { return P.digits(f.elements[n].value).trim(); };
          if (v('name').length < 3) return showError('اكتب اسم المدرس.', 'name');
          var section = P.normSection(v('section'));
          if (!section) return showError('الشعبة بصيغة G ثم رقم، مثل G12.', 'section');
          if (!/^[A-Za-z]{1,5}$/.test(v('initial').replace(/\s/g, ''))) return showError('TE Initial: أحرف إنجليزية فقط، مثل AH.', 'initial');
          if (!/^[^@\s]+@staff\.qrta\.edu\.jo$/i.test(v('email').replace(/\s/g, ''))) return showError('أدخل بريد QRTA ينتهي بـ \u200e@staff.qrta.edu.jo', 'email');
          if (!/^\d{4}$/.test(v('newPin'))) return showError('الرمز 4 أرقام.', 'newPin');
          send({ action: 'addTeacher', name: v('name'), section: section, initial: v('initial'), email: v('email'), newPin: v('newPin') }, showError, function (r) {
            close(); P.toast('أُضيف ' + r.profile.name + ' إلى الشعبة ' + r.profile.section, 'ok'); o.changed();
          });
        });
    };

    o.body.addEventListener('click', function (e) {
      var b = e.target.closest('[data-remove]'); if (!b) return;
      var t = data.teachers.filter(function (x) { return x.email === b.dataset.remove; })[0]; if (!t) return;
      dialog('حذف ' + t.name + '؟', '<p>الشعبة ' + esc(t.section) + '. ' + (t.total ? 'عدد النماذج المحفوظة: ' + t.total + '. تبقى محفوظة وتظهر في Excel.' : 'لا توجد نماذج محفوظة لهذا المدرس.') +
        '</p><p>يتوقف دخوله إلى الأداة من كل أجهزته، ويمكنك إرجاعه لاحقاً من قائمة المحذوفين.</p>', 'حذف المدرس', 'danger', function (f, showError, close) {
        send({ action: 'removeTeacher', email: t.email }, showError, function () { close(); P.toast('حُذف ' + t.name, 'ok'); o.changed(); });
      });
    });

    o.removed.addEventListener('click', function (e) {
      var b = e.target.closest('[data-restore]'); if (!b) return;
      var t = data.removed.filter(function (x) { return x.email === b.dataset.restore; })[0]; if (!t) return;
      send({ action: 'restoreTeacher', email: t.email }, function (m) { P.toast(m, 'err'); }, function () {
        P.toast('عاد ' + t.name + '. يدخل ببريده ورمزه السابق.', 'ok', 7000); o.changed();
      });
    });

    o.removed.addEventListener('click', function (e) {
      var b = e.target.closest('[data-purge]'); if (!b) return;
      var t = data.removed.filter(function (x) { return x.email === b.dataset.purge; })[0]; if (!t) return;
      dialog('حذف ' + t.name + ' نهائياً؟', '<p>لا توجد نماذج محفوظة لهذا المدرس. يُمسح تسجيله ولا يمكن إرجاعه، ويستطيع التسجيل من جديد بالبريد نفسه.</p>', 'حذف نهائي', 'danger', function (f, showError, close) {
        send({ action: 'purgeTeacher', email: t.email }, showError, function () { close(); P.toast('حُذف ' + t.name + ' نهائياً', 'ok'); o.changed(); });
      });
    });

    return {
      deleteButton: function (t) { return '<button type="button" class="btn danger small" data-remove="' + esc(t.email) + '" aria-label="حذف ' + esc(t.name) + '">حذف</button>'; },
      show: function (r) {
        var open = !!$('details[open]', o.removed);
        data = { teachers: r.teachers, removed: r.removed || [] };
        o.removed.innerHTML = data.removed.length ? '<details class="gone"' + (open ? ' open' : '') + '><summary>المدرسون المحذوفون (' + data.removed.length + ')</summary><div class="tablewrap"><table class="list"><thead><tr><th>الشعبة</th><th>الاسم</th><th class="c-mail">البريد</th><th>النماذج</th><th>تاريخ الحذف</th><th></th></tr></thead><tbody>' +
          data.removed.map(function (t) {
            return '<tr><td><span class="chip">' + esc(t.section) + '</span></td><td>' + esc(t.name) + '</td><td class="ltr hint c-mail">' + esc(t.email) + '</td><td>' + t.total + '</td><td class="hint ltr">' + P.shortTime(t.removedAt) + '</td><td class="acts"><button type="button" class="btn light small" data-restore="' + esc(t.email) + '" aria-label="إرجاع ' + esc(t.name) + '">إرجاع</button>' +
              (t.total ? '' : ' <button type="button" class="btn danger small" data-purge="' + esc(t.email) + '" aria-label="حذف ' + esc(t.name) + ' نهائياً">حذف نهائي</button>') + '</td></tr>';
          }).join('') + '</tbody></table></div></details>' : '';
      }
    };
  };
})(window.PAT);
