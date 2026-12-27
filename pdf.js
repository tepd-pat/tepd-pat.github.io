/* TEPD PAT — مولّد PDF مطابق لنسخة JotForm الرسمية
   يرسم كل صفحة بمحرّك المتصفح نفسه (SVG foreignObject) فيبقى النص العربي سليماً،
   ثم يضع الصفحات في ملف A4 عبر jsPDF ويضيف أرقام الصفحات. */
(function (global) {
  'use strict';

  var W = 794, H = 1123;          // A4 بدقة 96 نقطة/إنش
  var TOP = 57, LIMIT = 1070;     // هامش أعلى الصفحات اللاحقة، وآخر سطر مسموح
  var SCALE = 2;                  // دقة الرسم

  var CSS = [
    '.jp{width:794px;background:#fff;direction:rtl;font-family:PATAr,Roboto,Arial,sans-serif;color:#1b1e3c;box-sizing:border-box;}',
    '.jp *{box-sizing:border-box;text-align:left;}',
    '.jp-band{background:#f1f5e4;border-bottom:10px solid #9c5b4a;height:189px;position:relative;margin-bottom:21px;}',
    '.jp-logo{position:absolute;right:56px;top:26px;}','.jp-logo img{display:block;height:46px;width:240px;}',
    '.jp-date{position:absolute;right:57px;top:127px;font-size:15.4px;color:#111;}',
    '.jp-title{position:absolute;left:56px;top:93px;font-size:20.2px;font-weight:700;color:#9c5b4a;line-height:1.3;white-space:nowrap;}',
    '.jp-sub{position:absolute;left:56px;top:126px;font-size:15.9px;color:#333;}',
    '.jp-body{padding:0 51px 0 50px;}',
    '.jp-body>div:not(.jp-row){display:flow-root;}',
    '.jp-row{display:flex;flex-direction:row-reverse;justify-content:flex-end;align-items:flex-start;min-height:29px;margin-bottom:8.5px;}',
    '.jp-row.c{margin-bottom:14.5px;}',
    '.jp-k{width:287px;flex:none;font-size:12.5px;font-weight:700;padding-top:5px;line-height:1.4;}',
    '.jp-k.en{font-size:15.4px;padding-top:1px;}',
    '.jp-k .num{font-size:15.4px;}',
    '.jp-v{flex:1;font-size:12px;color:#555a6e;padding-top:5px;line-height:1.5;}',
    '.jp-v.en{font-size:14.4px;padding-top:1px;}',
    '.jp-chips{flex:1;display:flex;flex-direction:row-reverse;justify-content:flex-start;flex-wrap:wrap;gap:10.5px 11.5px;}',
    '.jp-chip{background:#e6e8f2;color:#4a4e63;border-radius:4px;padding:7px 10.5px;font-size:12.5px;line-height:1.4;}',
    '.jp-ch{font-size:12.5px;font-weight:700;margin:2px 0 9px;}',
    '.jp-tbl{display:flex;flex-direction:row-reverse;justify-content:flex-end;border:1px solid #e1e3ee;margin-bottom:14px;}',
    '.jp-desc{width:278px;flex:none;background:#f3f3fd;padding:6px 10px;font-size:10.6px;font-weight:700;line-height:1.42;color:#1b1e3c;border-right:1px solid #e1e3ee;}',
    '.jp-lvl{flex:1;display:flex;align-items:center;justify-content:flex-end;padding:0 8px;font-size:13.5px;color:#555a6e;}',
    '.jp-cm{margin:14px 0 16px;}',
    '.jp-cm h4{font-size:13px;font-weight:700;margin:0 0 4px;}',
    '.jp-cm div{font-size:11px;color:#555a6e;line-height:1.62;white-space:pre-wrap;}'
  ].join('');

  function styleText() { return (global.PAT_PDF_FONT_CSS || '') + CSS; }

  var headStyleAdded = false;
  function ensureHeadStyle() {
    if (headStyleAdded) return;
    var st = document.createElement('style'); st.textContent = styleText(); document.head.appendChild(st);
    headStyleAdded = true;
  }
  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all(['400 14px PATAr', '700 14px PATAr'].map(function (f) {
      return document.fonts.load(f, 'أب Ab').catch(function () {});
    })).then(function () { return document.fonts.ready; });
  }

  /** يقسّم القالب إلى صفحات: لا يُقطع أي جزء بين صفحتين */
  function paginate(host) {
    var jp = host.querySelector('.jp');
    var base = jp.getBoundingClientRect();
    var blocks = [jp.querySelector('.jp-band')].concat(Array.prototype.slice.call(jp.querySelector('.jp-body').children));
    var pages = [[]], y = 0, prevBottom = null;
    blocks.forEach(function (el, i) {
      var r = el.getBoundingClientRect();
      var gap = prevBottom === null ? 0 : r.top - prevBottom;
      var top = i === 0 ? 0 : y + gap;
      if (i > 0 && top + r.height > LIMIT) { pages.push([]); top = TOP; }
      pages[pages.length - 1].push({ el: el, left: r.left - base.left, top: top, width: r.width });
      y = top + r.height; prevBottom = r.bottom;
    });
    return pages;
  }

  function pageSvg(items) {
    var wrap = document.createElement('div');
    var st = document.createElement('style'); st.textContent = styleText(); wrap.appendChild(st);
    var page = document.createElement('div');
    page.className = 'jp';
    page.setAttribute('style', 'position:relative;width:' + W + 'px;height:' + H + 'px;overflow:hidden;');
    items.forEach(function (it) {
      var c = it.el.cloneNode(true);
      c.style.position = 'absolute'; c.style.left = it.left + 'px'; c.style.top = it.top + 'px';
      c.style.width = it.width + 'px'; c.style.margin = '0';
      page.appendChild(c);
    });
    wrap.appendChild(page);
    var xhtml = new XMLSerializer().serializeToString(wrap);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '">' +
      '<foreignObject x="0" y="0" width="' + W + '" height="' + H + '">' + xhtml + '</foreignObject></svg>';
  }

  function svgToJpeg(svg) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var cv = document.createElement('canvas'); cv.width = W * SCALE; cv.height = H * SCALE;
        var ctx = cv.getContext('2d');
        function draw() { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0, cv.width, cv.height); }
        draw();
        // Safari قد يرسم قبل تحميل الخطوط المضمّنة: نعيد الرسم بعد لحظة
        setTimeout(function () { try { draw(); resolve(cv.toDataURL('image/jpeg', 0.93)); } catch (e) { reject(e); } }, 120);
      };
      img.onerror = function () { reject(new Error('svg render failed')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  function build(html) {
    ensureHeadStyle();
    var host = document.createElement('div');
    host.setAttribute('style', 'position:absolute;left:-30000px;top:0;width:' + W + 'px;font-size:15px;line-height:1.6;'); // ثابت حتى لا يتأثر تقسيم الصفحات بتنسيق الموقع
    host.innerHTML = html;
    document.body.appendChild(host);
    return fontsReady().then(function () {
      var pages = paginate(host);
      var svgs = pages.map(pageSvg);
      host.remove();
      return svgs.reduce(function (p, svg) {
        return p.then(function (acc) { return svgToJpeg(svg).then(function (d) { acc.push(d); return acc; }); });
      }, Promise.resolve([]));
    }, function (e) { host.remove(); throw e; });
  }

  function makePdf(images) {
    var JsPDF = (global.jspdf && global.jspdf.jsPDF) || global.jsPDF;
    var pdf = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    images.forEach(function (img, i) {
      if (i) pdf.addPage('a4', 'portrait');
      pdf.addImage(img, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(0, 0, 0);
      pdf.text(String(i + 1), 198.5, 293.5, { align: 'right' });
    });
    return pdf;
  }

  global.PATPDF = {
    /** يبني PDF من HTML القالب ويحفظه باسم filename */
    download: function (html, filename) {
      return build(html).then(function (images) { makePdf(images).save(filename); return images.length; });
    },
    /** للاختبار: يعيد صور الصفحات */
    pages: build,
    CSS: CSS
  };
})(window);
