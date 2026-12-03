/**
 * glass-shatter.js：玻璃破碎動畫。把一張圖片或一段文字當成一片玻璃：撞擊點先裂開、裂痕往外蔓延，接著碎成碎片飛散、落下。
 *
 *   <glass-shatter src="photo.jpg" density="6" intensity="5" duration="1800"></glass-shatter>
 *   <glass-shatter text="I am agree with you." trigger="auto"></glass-shatter>
 *   <glass-shatter id="g1" trigger="none">
 *     <img src="photo.jpg" alt="">
 *     <glass-under>玻璃碎掉後露出的內容</glass-under>
 *   </glass-shatter>
 *
 * 屬性命名沿用既有元件：trigger、delay、replay 同 treasure-chest；seed 同 rect-weave。
 *
 * 屬性
 *   density       破碎密度 1 到 10，越大碎片越多、越細，預設 5
 *   intensity     強度 1 到 10，越大飛得越遠、轉得越多；小的時候碎片多半往下掉，預設 5
 *   duration      碎片飛散的時間（ms），預設 1800
 *   crack         碎開前裂痕蔓延的時間（ms），預設 600；0 表示直接碎開
 *   origin        撞擊點：center（預設）、random，或「x y」，例如 30% 60%、120 80（px）、left top
 *   seed          亂數種子，同一個值每次碎成一樣的形狀；不寫就每次不同，並在主控台印出這次的 seed
 *   trigger       click（預設，點一下碎開，撞擊點是點的位置）、auto（捲動到畫面中自動碎開）、none（只由 link-when 或程式啟動）
 *   delay         trigger="auto" 時，出現在畫面後等多久才開始（ms），預設 300
 *   replay        布林：碎完後再點一下會復原，可以再碎一次
 *   after         碎完之後：space（預設，留下原本的空間）、collapse（高度收起後隱藏）、remove（從頁面刪除）
 *   crack-color   裂痕與碎片邊緣的顏色，色票名稱或色碼，預設 vanilla
 *   crack-width   裂痕粗細（px），預設 1.5；0 表示不畫裂痕與邊緣
 *   src           圖片網址（簡寫，等於在裡面放一張 <img>）
 *   text          一段文字（簡寫）；可以放進 link-when 的 template，寫成 text="{text}"
 *   text-color    text 的文字顏色，預設 vanilla
 *   text-size     text 的字級（rem），預設 1.8
 *   text-bg       text 的底色，預設 bg-alternative；none 為透明
 *   width         元件寬度，只寫數字為 px，也可以寫任何 CSS 長度；圖片會跟著縮放
 *
 * 子元素：除了 <glass-under> 以外的內容都是玻璃；<glass-under> 是玻璃後面的內容，碎開時露出來。
 * 方法：play(x, y)（碎開；x、y 是撞擊點，px，從玻璃左上角算起，可省略）、reset()（復原）、replay()（復原後再碎一次）
 * 唯讀：state（intact、cracking、flying、broken）
 * 事件：glass-shatter:start（開始裂開）、glass-shatter:break（碎開）、glass-shatter:end（碎片全部消失），都會冒泡；
 *       detail 為 { pieces, seed, x, y }
 * 支援 <link-when>：event="done" 對應 glass-shatter:end；do="play" 碎開、do="reset" 復原、do="replay" 重來。
 * 可以放在 <template> 裡，複製到頁面後才啟動；圖片會等載入完成才碎。不使用 Shadow DOM。
 */
(() => {
  'use strict';
  if (customElements.get('glass-shatter')) return;

  const PALETTE = { background: '#0C0D0C', base: '#0C0D0C', 'bg-alternative': '#2D2D2D', shell: '#C6C7BD', vanilla: '#DBEDD8', yellow: '#E3D322', pink: '#FF91D7', red: '#EF6661', green: '#71CD76', blue: '#5DBAE8', brave: '#4F8BFF', violet: '#B484E8', gray: '#86877F', key: '#51DBCF', calm: '#A3C4BC', quiet: '#8EA4DE', sage: '#96AE76', playful: '#FFA987', urgent: '#FF2E63', energetic: '#B6FF00', dreamy: '#C394CD', salmon: '#FFC88A' };
  const color = (v, d) => { const t = String(v == null ? '' : v).trim(); return t ? (PALETTE[t.toLowerCase()] || t) : d; };
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, String(attrs[k])); if (parent) parent.appendChild(e); return e; };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const f2 = n => Math.round(n * 100) / 100;
  const wait = ms => new Promise(r => setTimeout(r, Math.max(0, ms)));
  const TRIGGERS = ['click', 'auto', 'none'];
  const AFTERS = ['space', 'collapse', 'remove'];

  /* 亂數：同一個 seed 得到同一串數字 */
  const hashSeed = s => { let h = 2166136261 >>> 0; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
  const rng = seed => {
    const M = 2 ** 31 - 1;
    let s = hashSeed(seed) % (M - 1) + 1;
    const next = () => { s = s * 16807 % M; return (s - 1) / (M - 1); };
    for (let i = 0; i < 6; i++) next();
    return next;
  };

  const STYLE = `
glass-shatter{display:inline-block;vertical-align:top;position:relative;max-width:100%;}
glass-shatter[data-trigger="click"][data-state="intact"],glass-shatter[data-trigger="click"][data-replay][data-state="broken"]{cursor:pointer;}
glass-shatter > .gs-pane{position:relative;z-index:1;}
glass-shatter .gs-pane > img,glass-shatter .gs-pane > picture,glass-shatter .gs-pane > svg{display:block;max-width:100%;height:auto;-webkit-user-drag:none;user-select:none;}
glass-shatter[width] .gs-pane > img{width:100%;}
glass-shatter .gs-text{padding:28px 36px;font-weight:700;line-height:1.5;white-space:pre-line;}
glass-shatter > glass-under{position:absolute;left:0;top:0;width:100%;height:100%;z-index:0;display:block;overflow:hidden;visibility:hidden;}
glass-shatter[data-state="flying"] > glass-under,glass-shatter[data-state="broken"] > glass-under{visibility:visible;}
glass-shatter > .gs-cracks{position:absolute;z-index:2;pointer-events:none;overflow:hidden;}
glass-shatter > .gs-shards{position:absolute;z-index:3;pointer-events:none;overflow:hidden;}
glass-shatter .gs-stage{position:absolute;}
glass-shatter .gs-shard{position:absolute;left:0;top:0;will-change:transform,opacity;}
glass-shatter .gs-shard > svg{position:absolute;left:0;top:0;overflow:visible;pointer-events:none;}
`;
  const injectStyle = () => {
    if (document.querySelector('style[data-glass-shatter]') || !document.head) return;
    const s = document.createElement('style');
    s.setAttribute('data-glass-shatter', '');
    s.textContent = STYLE;
    document.head.appendChild(s);
  };

  /* ---------- 幾何 ---------- */
  function polyStats(pts) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
      const c = x0 * y1 - x1 * y0;
      a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c;
    }
    a /= 2;
    if (Math.abs(a) < 1e-9) return { area: 0, cx: pts[0][0], cy: pts[0][1] };
    return { area: Math.abs(a), cx: cx / (6 * a), cy: cy / (6 * a) };
  }

  /* 多邊形裁到 0..W、0..H 的矩形裡（Sutherland–Hodgman） */
  function clipRect(pts, W, H) {
    const cut = (list, inside, cross) => {
      const out = [];
      for (let i = 0; i < list.length; i++) {
        const a = list[i], b = list[(i + 1) % list.length];
        const ia = inside(a), ib = inside(b);
        if (ia) out.push(a);
        if (ia !== ib) out.push(cross(a, b));
      }
      return out;
    };
    const atX = (a, b, x) => [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])];
    const atY = (a, b, y) => [a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y];
    let p = pts;
    p = cut(p, q => q[0] >= 0, (a, b) => atX(a, b, 0)); if (p.length < 3) return [];
    p = cut(p, q => q[0] <= W, (a, b) => atX(a, b, W)); if (p.length < 3) return [];
    p = cut(p, q => q[1] >= 0, (a, b) => atY(a, b, 0)); if (p.length < 3) return [];
    p = cut(p, q => q[1] <= H, (a, b) => atY(a, b, H));
    return p.length < 3 ? [] : p;
  }

  /* 線段裁到矩形裡（Liang–Barsky），完全在外面時傳回 null */
  function clipSeg(p, q, W, H) {
    let t0 = 0, t1 = 1;
    const dx = q[0] - p[0], dy = q[1] - p[1];
    const edge = (pp, qq) => {
      if (pp === 0) return qq >= 0;
      const r = qq / pp;
      if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
      else { if (r < t0) return false; if (r < t1) t1 = r; }
      return true;
    };
    if (!(edge(-dx, p[0]) && edge(dx, W - p[0]) && edge(-dy, p[1]) && edge(dy, H - p[1]))) return null;
    return { a: [p[0] + t0 * dx, p[1] + t0 * dy], b: [p[0] + t1 * dx, p[1] + t1 * dy], t0, t1 };
  }

  const convex = q => {
    let sign = 0;
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length], c = q[(i + 2) % q.length];
      const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (Math.abs(z) < 1e-9) continue;
      const s = z > 0 ? 1 : -1;
      if (sign && s !== sign) return false;
      sign = s;
    }
    return true;
  };

  /* 放射狀裂紋：從撞擊點拉出幾條放射線，再用幾圈同心環切開；越靠近撞擊點碎片越小 */
  function geometry(W, H, ox, oy, density, R) {
    const spokes = Math.round(6 + density * 1.3);
    const rings = Math.round(2 + density * 0.8);
    const far = Math.max(Math.hypot(ox, oy), Math.hypot(W - ox, oy), Math.hypot(ox, H - oy), Math.hypot(W - ox, H - oy)) || 1;
    const step = Math.PI * 2 / spokes;
    const base = R() * step;
    const ang = [];
    for (let i = 0; i < spokes; i++) ang.push(base + i * step + (R() - 0.5) * step * 0.55);
    /* 最外一圈放得很遠，保證整個矩形都被碎片蓋滿 */
    const rad = k => (k >= rings ? far * 2.5 : far * Math.pow(k / rings, 1.35));
    const V = [];
    for (let k = 1; k <= rings; k++) {
      const r0 = rad(k), gap = r0 - rad(k - 1);
      V[k] = ang.map(a0 => {
        const a = k < rings ? a0 + (R() - 0.5) * step * 0.16 : a0;
        const r = k < rings ? r0 + (R() - 0.5) * gap * 0.5 : r0;
        return [ox + Math.cos(a) * r, oy + Math.sin(a) * r];
      });
    }
    const O = [ox, oy];
    const cell = (W * H) / (spokes * rings);
    const shards = [];
    const add = (pts, ring) => {
      const p = clipRect(pts, W, H);
      if (!p.length) return;
      const st = polyStats(p);
      if (st.area >= 2) shards.push({ pts: p, ring, area: st.area, cx: st.cx, cy: st.cy });
    };
    for (let k = 0; k < rings; k++) {
      for (let i = 0; i < spokes; i++) {
        const j = (i + 1) % spokes;
        if (k === 0) { add([O, V[1][i], V[1][j]], 0); continue; }
        const q = [V[k][i], V[k][j], V[k + 1][j], V[k + 1][i]];
        const c = clipRect(q, W, H);
        if (!c.length) continue;
        /* 比較大的碎片沿對角線再切成兩塊，形狀才不會太整齊 */
        if (polyStats(c).area > cell * 1.3 && convex(q) && R() < 0.7) {
          if (R() < 0.5) { add([q[0], q[1], q[2]], k); add([q[0], q[2], q[3]], k); }
          else { add([q[0], q[1], q[3]], k); add([q[1], q[2], q[3]], k); }
        } else add(q, k);
      }
    }
    return { shards, V, O, spokes, rings, far };
  }

  /* ---------- 元件 ---------- */
  class GlassShatter extends HTMLElement {
    static get observedAttributes() { return ['src', 'text', 'text-color', 'text-size', 'text-bg', 'width', 'trigger', 'replay']; }

    constructor() {
      super();
      this._state = 'intact';
      this._run = 0;
    }

    get state() { return this._state; }

    connectedCallback() {
      injectStyle();
      if (this._built) {
        /* 被移動位置（例如 link-when 的 in-place）會重新接上；被拿掉時中斷的動畫，接回來時直接復原 */
        if (this._cut) { this._cut = false; this.reset(); }
        this._watch();
        return;
      }
      /* 頁面還在解析時，子元素可能還沒讀進來；從 <template> 複製進來時，子元素已經都在 */
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => this._init(), { once: true });
      else this._init();
    }

    disconnectedCallback() {
      if (this._io) { this._io.disconnect(); this._io = null; }
      setTimeout(() => {
        if (this.isConnected || (this._state !== 'cracking' && this._state !== 'flying')) return;
        this._run++;
        this._cut = true;
      }, 0);
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === 'trigger' || name === 'replay') { this._flags(); if (name === 'trigger') this._watch(); return; }
      if (this._state !== 'cracking' && this._state !== 'flying') this._content();
    }

    _init() {
      if (this._built || !this.isConnected) return;
      this._built = true;
      const pane = document.createElement('div');
      pane.className = 'gs-pane';
      this._pane = pane;
      this._adopt();
      this.appendChild(pane);
      this._content();
      this._flags();
      this._setState('intact');
      this.addEventListener('click', e => this._clicked(e));
      this._watch();
    }

    /* 玻璃以外的子元素（<glass-under> 除外）都收進玻璃裡 */
    _adopt() {
      [...this.childNodes].forEach(n => {
        if (n === this._pane || n === this._layer || n === this._cracks) return;
        if (n.nodeType === 1 && n.localName === 'glass-under') return;
        this._pane.appendChild(n);
      });
    }

    /* src、text、width 屬性產生的內容 */
    _content() {
      const a = n => this.getAttribute(n);
      const w = (a('width') || '').trim();
      if (w) this.style.width = /^\d+(\.\d+)?$/.test(w) ? w + 'px' : w;
      else if (this._ownWidth) this.style.removeProperty('width');
      this._ownWidth = !!w;
      [...this._pane.children].forEach(n => { if (n.hasAttribute('data-gs-made')) n.remove(); });
      const first = this._pane.firstChild;
      const src = (a('src') || '').trim();
      if (src) {
        const img = document.createElement('img');
        img.setAttribute('data-gs-made', '');
        img.alt = '';
        img.src = src;
        this._pane.insertBefore(img, first);
      }
      const text = a('text');
      if (text != null && text.trim() !== '') {
        const d = document.createElement('div');
        d.className = 'gs-text';
        d.setAttribute('data-gs-made', '');
        d.textContent = text;
        const bg = (a('text-bg') || '').trim().toLowerCase();
        const size = parseFloat(a('text-size'));
        d.style.color = color(a('text-color'), '#DBEDD8');
        d.style.fontSize = (Number.isFinite(size) && size > 0 ? size : 1.8) + 'rem';
        d.style.background = bg === 'none' ? 'transparent' : color(a('text-bg'), '#2D2D2D');
        this._pane.insertBefore(d, first);
      }
    }

    _flags() {
      this.setAttribute('data-trigger', this._trigger());
      this.toggleAttribute('data-replay', this.hasAttribute('replay') && this.getAttribute('replay') !== 'false');
    }

    _trigger() {
      const t = (this.getAttribute('trigger') || 'click').trim().toLowerCase();
      if (TRIGGERS.includes(t)) return t;
      if (this._badTrigger !== t) { this._badTrigger = t; console.warn(`[glass-shatter] trigger="${t}" 不是可用的值（${TRIGGERS.join('、')}），改用 click。`, this); }
      return 'click';
    }

    _setState(s) {
      this._state = s;
      this.setAttribute('data-state', s);
    }

    _emit(name, detail) {
      this.dispatchEvent(new CustomEvent('glass-shatter:' + name, { bubbles: true, detail: Object.assign({}, detail) }));
    }

    /* trigger="auto"：捲動到畫面中（露出一半以上）才開始 */
    _watch() {
      if (this._io) { this._io.disconnect(); this._io = null; }
      if (!this._built || this._autoDone || this._trigger() !== 'auto' || this._state !== 'intact' || !this.isConnected) return;
      this._io = new IntersectionObserver(list => {
        const e = list[list.length - 1];
        if (!e.isIntersecting) return;
        if (e.intersectionRatio < 0.5 && e.intersectionRect.height < window.innerHeight * 0.5) return;
        this._io.disconnect();
        this._io = null;
        this._autoDone = true;
        const run = this._run;
        setTimeout(() => { if (run === this._run && this._state === 'intact') this.play(); }, this._ms('delay', 300));
      }, { threshold: [0, 0.1, 0.3, 0.5, 0.7, 1] });
      this._io.observe(this);
    }

    _clicked(e) {
      if (this._trigger() !== 'click') return;
      if (this._state === 'intact') {
        const r = this._pane.getBoundingClientRect();
        const sx = r.width / (this._pane.offsetWidth || 1) || 1, sy = r.height / (this._pane.offsetHeight || 1) || 1;
        this.play((e.clientX - r.left) / sx, (e.clientY - r.top) / sy);
      } else if (this._state === 'broken' && this.hasAttribute('data-replay')) {
        this.reset();
      }
    }

    _ms(n, d) {
      const raw = this.getAttribute(n);
      if (raw == null || raw.trim() === '') return d;
      const v = Number(raw.trim());
      if (!Number.isFinite(v) || v < 0) { console.warn(`[glass-shatter] ${n}="${raw}" 要是 0 以上的數字，改用預設值 ${d}。`, this); return d; }
      return v;
    }

    _level(n, d) {
      const raw = this.getAttribute(n);
      if (raw == null || raw.trim() === '') return d;
      const v = Number(raw.trim());
      if (!Number.isFinite(v)) { console.warn(`[glass-shatter] ${n}="${raw}" 不是數字，改用預設值 ${d}。`, this); return d; }
      if (v < 1 || v > 10) { const c = clamp(v, 1, 10); console.warn(`[glass-shatter] ${n} 要在 1 到 10 之間，已改成 ${c}。`, this); return c; }
      return v;
    }

    _opts() {
      let after = (this.getAttribute('after') || 'space').trim().toLowerCase();
      if (!AFTERS.includes(after)) { console.warn(`[glass-shatter] after="${after}" 不是可用的值（${AFTERS.join('、')}），改用 space。`, this); after = 'space'; }
      return {
        density: this._level('density', 5),
        intensity: this._level('intensity', 5),
        duration: Math.max(100, this._ms('duration', 1800)),
        crack: this._ms('crack', 600),
        origin: (this.getAttribute('origin') || 'center').trim().toLowerCase(),
        after,
        crackColor: color(this.getAttribute('crack-color'), '#DBEDD8'),
        cw: this._ms('crack-width', 1.5)
      };
    }

    /* origin：center、random、「x y」（%、px 或 left、right、top、bottom、center） */
    _origin(str, W, H, R) {
      if (str === 'random') return [W * (0.2 + 0.6 * R()), H * (0.2 + 0.6 * R())];
      const KW = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 };
      let p = str.split(/[\s,]+/).filter(Boolean);
      if (!p.length) p = ['center'];
      if (p.length === 1) p = (p[0] === 'top' || p[0] === 'bottom') ? ['center', p[0]] : [p[0], 'center'];
      if (p[0] === 'top' || p[0] === 'bottom' || p[1] === 'left' || p[1] === 'right') p = [p[1], p[0]];
      const one = (s, L) => {
        if (s in KW) return KW[s] * L;
        const n = parseFloat(s);
        if (!Number.isFinite(n)) { console.warn(`[glass-shatter] origin="${str}" 看不懂，改用 center。`, this); return L / 2; }
        return clamp(/%$/.test(s) ? n / 100 * L : n, 0, L);
      };
      return [one(p[0], W), one(p[1], H)];
    }

    /* 玻璃裡的圖片都載入、解碼完才開始，最多等 8 秒 */
    _imagesReady() {
      const imgs = [...this._pane.querySelectorAll('img')];
      const one = im => new Promise(res => {
        if (im.complete) { res(); return; }
        im.addEventListener('load', res, { once: true });
        im.addEventListener('error', res, { once: true });
      }).then(() => {
        if (!im.naturalWidth) { console.warn('[glass-shatter] 圖片載入失敗：' + (im.getAttribute('src') || ''), this); return null; }
        return im.decode ? im.decode().catch(() => {}) : null;
      });
      return Promise.race([Promise.all(imgs.map(one)), wait(8000)]);
    }

    play(x, y) {
      if (!this._built) this._init();
      if (!this._built) return Promise.resolve(false);
      if (this._state !== 'intact') return this._promise || Promise.resolve(false);
      if (this._io) { this._io.disconnect(); this._io = null; }
      this._setState('cracking');
      const run = ++this._run;
      this._promise = this._play(run, x, y).catch(err => { console.error('[glass-shatter]', err, this); return false; });
      return this._promise;
    }

    replay() {
      this.reset();
      return this.play();
    }

    reset() {
      if (!this._built) return;
      this._run++;
      this.getAnimations().forEach(a => a.cancel());
      this._pane.getAnimations().forEach(a => a.cancel());
      if (this._layer) { this._layer.remove(); this._layer = null; }
      if (this._cracks) { this._cracks.remove(); this._cracks = null; }
      this._pane.style.removeProperty('visibility');
      if (this._collapsed) { this.style.removeProperty('display'); this._collapsed = false; }
      this.style.removeProperty('overflow');
      this._promise = null;
      this._setState('intact');
      this._content();
    }

    async _play(run, x, y) {
      const pane = this._pane;
      this._adopt();
      await this._imagesReady();
      if (run !== this._run) return false;
      const W = pane.offsetWidth, H = pane.offsetHeight;
      if (W < 2 || H < 2) {
        console.warn('[glass-shatter] 玻璃沒有大小（可能被隱藏了，或裡面沒有內容），沒有碎開。', this);
        this._setState('intact');
        return false;
      }
      const o = this._opts();
      let seed = (this.getAttribute('seed') || '').trim();
      if (!seed) {
        seed = String(Math.floor(Math.random() * 900000) + 100000);
        console.info('[glass-shatter] 這次的 seed 是 ' + seed + '，寫上 seed="' + seed + '" 就能每次碎成一樣的形狀。', this);
      }
      const R = rng(seed);
      const given = Number.isFinite(x) && Number.isFinite(y);
      const [ox, oy] = given ? [clamp(x, 0, W), clamp(y, 0, H)] : this._origin(o.origin, W, H, R);
      const G = geometry(W, H, ox, oy, o.density, R);
      const detail = { pieces: G.shards.length, seed, x: f2(ox), y: f2(oy) };
      this._emit('start', detail);

      /* 先把碎片做好藏著，裂痕蔓延的同時讓碎片裡的圖片解碼，碎開那一刻才不會閃 */
      const layer = this._buildShards(G, W, H, o);
      layer.style.visibility = 'hidden';
      this.appendChild(layer);
      this._layer = layer;
      const decoded = Promise.race([
        Promise.all([...layer.querySelectorAll('img')].map(im => (im.decode ? im.decode().catch(() => {}) : null))),
        wait(1500)
      ]);
      if (o.crack > 0 && o.cw > 0) {
        this._cracks = this._buildCracks(G, W, H, o, R);
        this.appendChild(this._cracks);
      }
      /* 震動時元件暫時裁掉超出的部分，震動不會讓外層容器多出捲軸 */
      if (o.crack > 0) {
        this.style.overflow = 'clip';
        this._shake([pane, this._cracks], o);
      }
      await Promise.all([decoded, wait(o.crack)]);
      if (run !== this._run) return false;

      this._setState('flying');
      this.style.removeProperty('overflow');
      pane.getAnimations().forEach(a => a.cancel());
      layer.style.removeProperty('visibility');
      pane.style.visibility = 'hidden';
      if (this._cracks) { this._cracks.remove(); this._cracks = null; }
      if (!(o.crack > 0)) this._shake([layer.firstChild], o);
      this._emit('break', detail);
      const anims = this._fly(G, W, H, o, R);
      await Promise.all(anims.map(a => a.finished.catch(() => {})));
      if (run !== this._run) return false;

      layer.remove();
      this._layer = null;
      this._setState('broken');
      this._emit('end', detail);
      this._after(o, run);
      return true;
    }

    /* 可以畫出碎片的範圍：畫面與所有會裁切內容的外層容器重疊的部分。碎片只在這個範圍裡飛，頁面不會因此多出捲軸 */
    _visibleRect() {
      const de = document.documentElement;
      let L = 0, T = 0, Rt = de.clientWidth, B = de.clientHeight;
      for (let p = this.parentElement; p && p !== document.body && p !== de; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
        const r = p.getBoundingClientRect();
        const l = r.left + p.clientLeft, t = r.top + p.clientTop;
        L = Math.max(L, l); T = Math.max(T, t);
        Rt = Math.min(Rt, l + p.clientWidth); B = Math.min(B, t + p.clientHeight);
      }
      /* 往內取整數，邊緣不會因為小數多出 1px */
      L = Math.ceil(L); T = Math.ceil(T); Rt = Math.floor(Rt); B = Math.floor(B);
      return { L, T, W: Math.max(0, Rt - L), H: Math.max(0, B - T) };
    }

    _buildShards(G, W, H, o) {
      const pane = this._pane;
      const layer = document.createElement('div');
      layer.className = 'gs-shards';
      const stage = document.createElement('div');
      stage.className = 'gs-stage';
      const hr = this.getBoundingClientRect(), pr = pane.getBoundingClientRect();
      const scaled = Math.abs(hr.width - this.offsetWidth) > 1 || Math.abs(hr.height - this.offsetHeight) > 1;
      if (scaled) {
        /* 元件被縮放時（外層有 transform），量到的位置不準，改成不裁切 */
        layer.style.cssText = 'left:0;top:0;width:100%;height:100%;overflow:visible;';
        stage.style.cssText = `left:${pane.offsetLeft}px;top:${pane.offsetTop}px;`;
      } else {
        const v = this._visibleRect();
        layer.style.cssText = `left:${f2(v.L - hr.left - this.clientLeft)}px;top:${f2(v.T - hr.top - this.clientTop)}px;width:${f2(v.W)}px;height:${f2(v.H)}px;`;
        stage.style.cssText = `left:${f2(pr.left - v.L)}px;top:${f2(pr.top - v.T)}px;`;
      }
      stage.style.width = W + 'px';
      stage.style.height = H + 'px';
      stage.style.perspective = Math.round(Math.max(W, H) * 2.2 + 600) + 'px';
      layer.appendChild(stage);

      const copy = pane.cloneNode(true);
      copy.removeAttribute('id');
      copy.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
      copy.querySelectorAll('[autoplay]').forEach(e => e.removeAttribute('autoplay'));
      copy.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;margin:0;visibility:visible;`;
      G.shards.forEach(s => {
        const d = document.createElement('div');
        d.className = 'gs-shard';
        const pts = s.pts.map(p => f2(p[0]) + 'px ' + f2(p[1]) + 'px').join(',');
        d.style.cssText = `width:${W}px;height:${H}px;clip-path:polygon(${pts});transform-origin:${f2(s.cx)}px ${f2(s.cy)}px;`;
        d.appendChild(copy.cloneNode(true));
        if (o.cw > 0) {
          const e = svg('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' }, d);
          svg('polygon', { points: s.pts.map(p => f2(p[0]) + ',' + f2(p[1])).join(' '), fill: 'none', stroke: o.crackColor, 'stroke-width': f2(o.cw * 2), 'stroke-linejoin': 'round' }, e);
        }
        stage.appendChild(d);
        s.el = d;
      });
      return layer;
    }

    /* 裂痕：放射線從撞擊點往外長，同心環的裂縫由內往外接著出現 */
    _buildCracks(G, W, H, o, R) {
      const pane = this._pane;
      const el = svg('svg', { class: 'gs-cracks', width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
      el.style.left = pane.offsetLeft + 'px';
      el.style.top = pane.offsetTop + 'px';
      const dark = svg('g', { fill: 'none', stroke: '#0C0D0C', 'stroke-width': f2(o.cw + 1.5), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, el);
      const light = svg('g', { fill: 'none', stroke: o.crackColor, 'stroke-width': f2(o.cw), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, el);
      const line = (pts, delay, dur) => {
        const d = 'M' + pts.map(p => f2(p[0]) + ' ' + f2(p[1])).join(' L');
        [dark, light].forEach(g => {
          const p = svg('path', { d, pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }, g);
          p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: dur, delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
        });
      };
      const C = o.crack;
      for (let i = 0; i < G.spokes; i++) {
        const pts = [G.O];
        let prev = G.O;
        for (let k = 1; k <= G.rings; k++) {
          const c = clipSeg(prev, G.V[k][i], W, H);
          if (!c) break;
          pts.push(c.b);
          if (c.t1 < 1) break;
          prev = G.V[k][i];
        }
        if (pts.length > 1) line(pts, C * 0.1 * R(), C * 0.55);
      }
      for (let k = 1; k < G.rings; k++) {
        for (let i = 0; i < G.spokes; i++) {
          const c = clipSeg(G.V[k][i], G.V[k][(i + 1) % G.spokes], W, H);
          if (!c || R() > 0.75) continue;
          line([c.a, c.b], C * (0.12 + 0.5 * k / G.rings + 0.05 * R()), C * 0.22);
        }
      }
      const dot = svg('circle', { cx: f2(G.O[0]), cy: f2(G.O[1]), r: f2(2.5 + o.intensity * 0.3 + o.cw), fill: o.crackColor }, el);
      dot.style.transformBox = 'fill-box';
      dot.style.transformOrigin = 'center';
      dot.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.6)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: Math.max(120, C * 0.5), easing: 'ease-out', fill: 'both' });
      return el;
    }

    /* 撞擊瞬間整片玻璃震一下，強度越大震得越大 */
    _shake(els, o) {
      const a = 0.5 + o.intensity * 0.5;
      const kf = [
        { transform: 'translate(0,0)' },
        { transform: `translate(${f2(a)}px,${f2(-a * 0.6)}px)` },
        { transform: `translate(${f2(-a * 0.8)}px,${f2(a * 0.5)}px)` },
        { transform: `translate(${f2(a * 0.5)}px,${f2(a * 0.3)}px)` },
        { transform: `translate(${f2(-a * 0.3)}px,${f2(-a * 0.2)}px)` },
        { transform: 'translate(0,0)' }
      ];
      els.forEach(el => { if (el) el.animate(kf, { duration: 220, easing: 'linear' }); });
    }

    /* 碎片飛散：往遠離撞擊點的方向飛出、受重力落下、翻轉、淡出。靠近撞擊點的先動，全部在 duration 內結束 */
    _fly(G, W, H, o, R) {
      const k = o.intensity / 5;
      const S = Math.max(W, H);
      const spread = clamp(0.32 - k * 0.11, 0.08, 0.3);
      const STEPS = 10;
      return G.shards.map(s => {
        let dx = s.cx - G.O[0], dy = s.cy - G.O[1];
        let dist = Math.hypot(dx, dy);
        if (dist < 1) { const a = R() * Math.PI * 2; dx = Math.cos(a); dy = Math.sin(a); dist = 1; }
        const ux = dx / dist, uy = dy / dist;
        const t = clamp(dist / G.far, 0, 1);
        const out = S * (0.03 + 0.55 * Math.pow(k, 1.2)) * (0.6 + 0.8 * R()) * (1.15 - 0.55 * t);
        const fall = (H * 0.8 + S * 0.35) * (0.7 + 0.6 * R()) * clamp(1.5 - k * 0.35, 0.8, 1.5);
        const lift = -S * 0.12 * k * R() * (1 - t);
        const z = S * (0.1 + 0.3 * k) * (R() * 1.3 - 0.3);
        const rz = (R() * 2 - 1) * (25 + 150 * k);
        const rx = (R() * 2 - 1) * (15 + 110 * k);
        const ry = (R() * 2 - 1) * (15 + 110 * k);
        const delay = o.duration * spread * t + R() * o.duration * 0.05;
        const dur = Math.max(120, o.duration - delay);
        const glint = R() < 0.18;
        const kf = [];
        for (let i = 0; i <= STEPS; i++) {
          const u = i / STEPS;
          const e = 1 - (1 - u) * (1 - u);
          const tx = ux * out * e;
          const ty = uy * out * e + lift * e + fall * u * u;
          const f = { transform: `translate3d(${f2(tx)}px,${f2(ty)}px,${f2(z * e)}px) rotateX(${f2(rx * u)}deg) rotateY(${f2(ry * u)}deg) rotateZ(${f2(rz * e)}deg)`, opacity: u <= 0.65 ? 1 : f2(1 - Math.pow((u - 0.65) / 0.35, 1.5)) };
          if (glint) f.filter = i === 1 ? 'brightness(1.7)' : 'brightness(1)';
          kf.push(f);
        }
        return s.el.animate(kf, { duration: dur, delay, easing: 'linear', fill: 'forwards' });
      });
    }

    _after(o, run) {
      if (o.after === 'remove') { this.remove(); return; }
      if (o.after !== 'collapse') return;
      const h = this.offsetHeight;
      this.style.overflow = 'hidden';
      const a = this.animate([{ height: h + 'px' }, { height: '0px' }], { duration: 388, easing: 'ease-in' });
      a.finished.then(() => {
        if (run !== this._run) return;
        this.style.display = 'none';
        this.style.removeProperty('overflow');
        this._collapsed = true;
      }).catch(() => {});
    }
  }

  customElements.define('glass-shatter', GlassShatter);
  window.GlassShatter = GlassShatter;

  /* 支援 <link-when event="done">：把完成事件登記到 link-when 的對照表。link-when.js 先載入或後載入都可以 */
  const reg = () => { const L = window.LinkWhen; if (L && L.doneEvents && !L.doneEvents['glass-shatter']) L.doneEvents['glass-shatter'] = 'glass-shatter:end'; };
  reg(); customElements.whenDefined('link-when').then(reg);
})();
