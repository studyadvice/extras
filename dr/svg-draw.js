/**
 * svg-draw.js：散佈圖示圖片產生器。把一個 SVG 圖示複製成多個大小與旋轉角度明顯不同的圖示，
 * 隨機散佈在指定尺寸的畫面上，再同時下載成 PNG 與 SVG。
 *
 *   <svg-draw src="bomb.svg" width="1/6" height="1080" bg="bg-alternative" color="yellow"></svg-draw>
 *   <svg-draw icon="bi-star-fill" width="1/5" height="1080" color="key"></svg-draw>
 *
 * 屬性
 *   src             本地 SVG 檔案路徑；和 icon 同時寫時以 src 為準
 *   icon            Bootstrap Icons 名稱，加不加 bi- 都可以；圖示從網路讀取
 *   icon-base       讀取 Bootstrap Icons 的資料夾網址，預設 jsDelivr 的 bootstrap-icons 1.13.1
 *   width、height   像素，或分數（寬以 1920、高以 1080 計算），預設 320、1080
 *   bg、color       底色與圖示色，色票名稱或任何 CSS 顏色，預設 bg-alternative、yellow
 *   count           圖示數量，範圍或單一數字，預設 6-8
 *   size            大小範圍，相對畫面寬高中較短的一邊，預設 0.18-0.5
 *   spread          整組可佔的高度比例，預設 0.65
 *   gap             圖示之間的最小間距，相對畫面較短的一邊，預設 0.05
 *   pin             固定某個圖示的垂直位置，例如 smallest 65%、largest 30%、2 50%
 *   seed            亂數種子，同一個值每次畫出同一張圖；不寫就隨機，按鈕旁會顯示這次的 seed
 *   preview         預覽高度（px），預設 500，只影響畫面上的預覽
 *   filename        下載檔名開頭，預設 svg-draw，後面接上寬、高與 seed
 */
(function (global) {
  'use strict';

  /* ── 色票：色名轉色碼（base 與 background 同色） ── */
  var PALETTE = {
    base: '#0C0D0C', background: '#0C0D0C', 'bg-alternative': '#2D2D2D', shell: '#C6C7BD', vanilla: '#DBEDD8',
    yellow: '#E3D322', pink: '#FF91D7', red: '#EF6661', green: '#71CD76', blue: '#5DBAE8',
    brave: '#4F8BFF', violet: '#B484E8', gray: '#86877F', key: '#51DBCF', calm: '#A3C4BC',
    quiet: '#8EA4DE', sage: '#96AE76', playful: '#FFA987', urgent: '#FF2E63', energetic: '#B6FF00',
    dreamy: '#C394CD', salmon: '#FFC88A'
  };
  var BI_BASE = 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.1/icons/';
  var BASE_W = 1920, BASE_H = 1080;

  function colorOf(v, def) {
    v = (v || '').trim();
    if (!v) return def;
    if (PALETTE[v]) return PALETTE[v];
    if (/^#[0-9a-f]{3,8}$/i.test(v) || /^[a-z]+$/i.test(v)) return v;
    return def;
  }
  /* 尺寸：純數字是像素；「1/6」這種分數以 1920（寬）或 1080（高）計算 */
  function dimOf(v, base, def) {
    v = (v || '').trim();
    if (!v) return def;
    var m = v.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
    if (m && +m[2] > 0) return Math.max(1, Math.round(base * m[1] / m[2]));
    var n = parseFloat(v);
    return n > 0 ? Math.round(n) : def;
  }
  /* 範圍：「6-8」或單一數字 */
  function rangeOf(v, a, b) {
    v = (v || '').trim();
    if (!v) return [a, b];
    var m = v.match(/^(\d*\.?\d+)\s*[-~～]\s*(\d*\.?\d+)$/);
    if (m) { var x = +m[1], y = +m[2]; return x <= y ? [x, y] : [y, x]; }
    var n = parseFloat(v);
    return isNaN(n) ? [a, b] : [n, n];
  }
  function numOf(v, def) { var n = parseFloat(v); return isNaN(n) ? def : n; }
  function rng(seed) {
    var t = seed >>> 0;
    return function () {
      t = (t + 0x6D2B79F5) >>> 0;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function newSeed() { return Math.floor(Math.random() * 900000) + 100000; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* 解析圖示：取出 viewBox 與內容，移除腳本、事件屬性與描述性節點，並換成指定顏色 */
  function buildIcon(text, fg) {
    var doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    var svg = doc.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) {
      throw new Error('不是有效的 SVG 檔案。');
    }
    var vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (vb.length !== 4 || vb.some(isNaN) || vb[2] <= 0 || vb[3] <= 0) {
      vb = [0, 0, parseFloat(svg.getAttribute('width')) || 24, parseFloat(svg.getAttribute('height')) || 24];
    }
    Array.prototype.forEach.call(svg.querySelectorAll('script,metadata,title,desc,foreignObject'), function (n) {
      n.parentNode.removeChild(n);
    });
    Array.prototype.forEach.call(svg.querySelectorAll('*'), function (n) {
      Array.prototype.slice.call(n.attributes).forEach(function (a) {
        var name = a.name.toLowerCase();
        if (name.indexOf('on') === 0) { n.removeAttribute(a.name); return; }
        if ((name === 'fill' || name === 'stroke') && a.value.trim().toLowerCase() !== 'none') n.setAttribute(a.name, fg);
        if (name === 'style') {
          n.setAttribute('style', a.value.replace(/(fill|stroke)\s*:\s*(?!none)[^;]+/gi, '$1:' + fg));
        }
      });
    });
    var ser = new XMLSerializer(), inner = '';
    Array.prototype.forEach.call(svg.childNodes, function (n) {
      if (n.nodeType === 1) inner += ser.serializeToString(n);
    });
    var rootStroke = svg.getAttribute('stroke');
    var strokeAttr = rootStroke && rootStroke.trim().toLowerCase() !== 'none'
      ? ' stroke="' + fg + '" stroke-width="' + (svg.getAttribute('stroke-width') || '1') + '"' : '';
    var rootFill = (svg.getAttribute('fill') || '').trim().toLowerCase();
    var fillAttr = rootFill === 'none' ? ' fill="none"' : ' fill="' + fg + '"';
    return { vb: vb, inner: inner, wrap: fillAttr + strokeAttr + ' color="' + fg + '"' };
  }

  /* 排版：大小平均拉開、旋轉平均分散，隨機放置且不重疊、不超出畫面；有 pin 時先放指定的那一個 */
  function layout(o) {
    var rand = rng(o.seed);
    for (var attempt = 0; attempt < 300; attempt++) {
      var n = o.count[0] + Math.floor(rand() * (o.count[1] - o.count[0] + 1));
      var unit = Math.min(o.w, o.h);
      var lo = o.size[0] * unit, hi = o.size[1] * unit;
      var sizes = [];
      for (var i = 0; i < n; i++) sizes.push((n > 1 ? lo + (hi - lo) * i / (n - 1) : (lo + hi) / 2) * (0.93 + rand() * 0.15));
      sizes.sort(function (a, b) { return b - a; });
      var step = 360 / n, rots = [];
      for (i = 0; i < n; i++) rots.push(Math.round(-180 + step * i + rand() * step * 0.6));
      for (i = n - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = rots[i]; rots[i] = rots[j]; rots[j] = t; }
      var top = o.h * (1 - o.spread) / 2, bot = o.h - top, gap = o.gap * unit;
      var order = sizes.map(function (s, k) { return k; });
      var pinIdx = -1;
      if (o.pin) {
        pinIdx = o.pin.which === 'smallest' ? n - 1 : o.pin.which === 'largest' ? 0 : Math.min(n, o.pin.which) - 1;
        order.splice(pinIdx, 1); order.unshift(pinIdx);
      }
      var pts = [], ok = true;
      for (var q = 0; q < order.length && ok; q++) {
        var k = order[q], s = sizes[k], rad = s * 0.45, edge = s * 0.6, placed = false;
        for (var tries = 0; tries < 3000; tries++) {
          var x = edge + rand() * Math.max(0, o.w - 2 * edge);
          var y = k === pinIdx ? o.pin.y * o.h : top + edge + rand() * Math.max(0, bot - top - 2 * edge);
          var clear = pts.every(function (p) { return Math.hypot(x - p.x, y - p.y) >= rad + p.s * 0.45 + gap; });
          if (clear) { pts.push({ x: x, y: y, s: s, r: rots[k] }); placed = true; break; }
        }
        if (!placed) ok = false;
      }
      if (!ok) continue;
      if (!o.pin) {
        var a = Infinity, b = -Infinity;
        pts.forEach(function (p) { a = Math.min(a, p.y - p.s * 0.45); b = Math.max(b, p.y + p.s * 0.45); });
        var shift = o.h / 2 - (a + b) / 2;
        pts.forEach(function (p) { p.y += shift; });
      }
      return pts;
    }
    return null;
  }

  function parsePin(v) {
    v = (v || '').trim().toLowerCase();
    if (!v) return null;
    var m = v.match(/^(smallest|largest|\d+)\s+(\d+(?:\.\d+)?)\s*%$/);
    if (!m) return null;
    return { which: /^\d+$/.test(m[1]) ? Math.max(1, +m[1]) : m[1], y: +m[2] / 100 };
  }

  var CSS = [
    'svg-draw{display:block;}',
    'svg-draw .sdr-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 10px 0;}',
    'svg-draw .sdr-btn{background:#2D2D2D;color:#DBEDD8;border:1px solid #86877F;border-radius:6px;padding:5px 12px;font-size:0.9rem;font-family:inherit;cursor:pointer;}',
    'svg-draw .sdr-btn:hover{border-color:#51DBCF;color:#51DBCF;}',
    'svg-draw .sdr-info{color:#86877F;font-size:0.85rem;}',
    'svg-draw .sdr-alert{margin:0 0 10px 0;padding:8px 12px;font-size:0.9rem;border-radius:6px;background:#E3D322;color:#0C0D0C;}',
    'svg-draw .sdr-alert code{color:#0C0D0C;font-weight:600;}',
    'svg-draw .sdr-drop{position:relative;display:flex;justify-content:center;align-items:center;padding:16px;border:2px dashed #2D2D2D;border-radius:8px;background:#0C0D0C;min-height:120px;}',
    'svg-draw .sdr-drop.sdr-over{border-color:#51DBCF;}',
    'svg-draw .sdr-img{display:block;max-width:100%;width:auto;outline:1px solid #2D2D2D;}',
    'svg-draw .sdr-hint{position:absolute;right:12px;bottom:6px;color:#86877F;font-size:0.8rem;}'
  ].join('\n');
  function injectCss() {
    if (document.getElementById('svg-draw-style')) return;
    var s = document.createElement('style');
    s.id = 'svg-draw-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  class SvgDraw extends HTMLElement {
    static get observedAttributes() {
      return ['icon', 'icon-base', 'src', 'width', 'height', 'bg', 'color', 'count', 'size', 'spread', 'gap', 'seed', 'pin', 'preview', 'filename'];
    }

    connectedCallback() {
      if (this._built) return;
      this._built = true;
      injectCss();
      this.innerHTML =
        '<div class="sdr-bar">' +
          '<button type="button" class="sdr-btn" data-act="again">重新產生</button>' +
          '<button type="button" class="sdr-btn" data-act="pick">選擇 SVG</button>' +
          '<button type="button" class="sdr-btn" data-act="save">下載 PNG 與 SVG</button>' +
          '<span class="sdr-info"></span>' +
        '</div>' +
        '<div class="sdr-msg"></div>' +
        '<div class="sdr-drop"><img class="sdr-img" alt=""><span class="sdr-hint">可把 SVG 檔拖到這裡</span></div>' +
        '<input type="file" accept=".svg,image/svg+xml" hidden>';
      var self = this;
      this._img = this.querySelector('.sdr-img');
      this._info = this.querySelector('.sdr-info');
      this._msg = this.querySelector('.sdr-msg');
      this._file = this.querySelector('input[type=file]');
      this._drop = this.querySelector('.sdr-drop');
      this.querySelector('.sdr-bar').addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]');
        if (!b) return;
        var act = b.getAttribute('data-act');
        if (act === 'again') self.regenerate();
        else if (act === 'pick') self._file.click();
        else if (act === 'save') self.download();
      });
      this._file.addEventListener('change', function () {
        if (self._file.files[0]) self._readFile(self._file.files[0]);
        self._file.value = '';
      });
      this._drop.addEventListener('dragover', function (e) { e.preventDefault(); self._drop.classList.add('sdr-over'); });
      this._drop.addEventListener('dragleave', function () { self._drop.classList.remove('sdr-over'); });
      this._drop.addEventListener('drop', function (e) {
        e.preventDefault();
        self._drop.classList.remove('sdr-over');
        var f = e.dataTransfer && e.dataTransfer.files[0];
        if (f) self._readFile(f);
      });
      this._seed = this.hasAttribute('seed') ? (parseInt(this.getAttribute('seed'), 10) || 1) : newSeed();
      this._load();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === 'seed' && this.hasAttribute('seed')) this._seed = parseInt(this.getAttribute('seed'), 10) || 1;
      if (name === 'icon' || name === 'icon-base' || name === 'src') { this._dropText = null; this._load(); }
      else this._render();
    }

    regenerate() {
      this._seed = newSeed();
      this._render();
    }

    download() {
      if (!this._svg) return;
      var name = (this.getAttribute('filename') || 'svg-draw') + '-' + this._w + 'x' + this._h + '-' + this._seed;
      var self = this;
      this._save(URL.createObjectURL(new Blob([this._svg], { type: 'image/svg+xml' })), name + '.svg');
      this._toPng(function (blob) {
        if (!blob) { self._alert('PNG 轉檔失敗，SVG 已下載。'); return; }
        setTimeout(function () { self._save(URL.createObjectURL(blob), name + '.png'); }, 300);
      });
    }

    _save(url, filename) {
      var a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
    }

    _toPng(cb) {
      var w = this._w, h = this._h, img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        try { c.toBlob(cb, 'image/png'); } catch (e) { cb(null); }
      };
      img.onerror = function () { cb(null); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(this._svg);
    }

    _readFile(f) {
      var self = this, r = new FileReader();
      r.onload = function () { self._dropText = String(r.result); self._sourceName = f.name; self._render(); };
      r.readAsText(f);
    }

    _load() {
      var self = this, url = null;
      var src = (this.getAttribute('src') || '').trim();
      var icon = (this.getAttribute('icon') || '').trim().replace(/^bi[-\s]/, '');
      if (src) url = src;
      else if (icon) {
        var base = (this.getAttribute('icon-base') || BI_BASE).trim();
        if (base.slice(-1) !== '/') base += '/';
        url = base + encodeURIComponent(icon) + '.svg';
      }
      if (!url) { this._srcText = null; this._render(); return; }
      var token = this._token = {};
      fetch(url).then(function (res) {
        if (!res.ok) throw new Error(res.status);
        return res.text();
      }).then(function (text) {
        if (token !== self._token) return;
        self._srcText = text; self._render();
      }).catch(function () {
        if (token !== self._token) return;
        self._srcText = null;
        self._alert('讀不到圖示：' + esc(url) + '。請確認名稱或路徑；直接用檔案開啟網頁時無法讀取本地檔案，可改按「選擇 SVG」或拖放檔案。');
      });
    }

    _alert(html) { this._msg.innerHTML = '<div class="sdr-alert">' + html + '</div>'; }

    _render() {
      var text = this._dropText || this._srcText;
      if (!text) {
        this._svg = null;
        if (!this._msg.innerHTML) this._alert('請用 <code>icon</code> 或 <code>src</code> 指定圖示，或按「選擇 SVG」。');
        return;
      }
      this._msg.innerHTML = '';
      var w = this._w = dimOf(this.getAttribute('width'), BASE_W, 320);
      var h = this._h = dimOf(this.getAttribute('height'), BASE_H, 1080);
      var fg = colorOf(this.getAttribute('color'), PALETTE.yellow);
      var bg = colorOf(this.getAttribute('bg'), PALETTE['bg-alternative']);
      var icon;
      try { icon = buildIcon(text, fg); } catch (e) { this._svg = null; this._alert(esc(e.message)); return; }
      var count = rangeOf(this.getAttribute('count'), 6, 8).map(function (v) { return Math.max(1, Math.round(v)); });
      var pts = layout({
        w: w, h: h, seed: this._seed, count: count,
        size: rangeOf(this.getAttribute('size'), 0.18, 0.5),
        spread: Math.min(1, Math.max(0.1, numOf(this.getAttribute('spread'), 0.65))),
        gap: numOf(this.getAttribute('gap'), 0.05),
        pin: parsePin(this.getAttribute('pin'))
      });
      if (!pts) { this._svg = null; this._alert('放不下這麼多圖示，請減少數量、縮小尺寸或加大分散範圍。'); return; }
      var vb = icon.vb, cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2, m = Math.max(vb[2], vb[3]);
      var body = pts.map(function (p) {
        return '<g transform="translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ') rotate(' + p.r + ') scale(' +
          (p.s / m).toFixed(5) + ') translate(' + (-cx) + ',' + (-cy) + ')"' + icon.wrap + '>' + icon.inner + '</g>';
      }).join('');
      this._svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
        '<rect width="' + w + '" height="' + h + '" fill="' + bg + '"/>' + body + '</svg>';
      var ph = Math.max(60, numOf(this.getAttribute('preview'), 500));
      this._img.style.height = Math.min(ph, h) + 'px';
      this._img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(this._svg);
      this._info.textContent = w + ' × ' + h + ' 像素，' + pts.length + ' 個圖示，seed ' + this._seed +
        (this._dropText ? '，來源 ' + (this._sourceName || '拖放檔案') : '');
    }
  }

  if (!customElements.get('svg-draw')) customElements.define('svg-draw', SvgDraw);
  global.SvgDraw = SvgDraw;
}(typeof window !== 'undefined' ? window : this));
