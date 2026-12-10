/* ============================================================
   DETEKTIF ALAM - runtime web
   Meniru bagian kecil Flash Player (display list, event, teks, suara,
   penyimpanan) di atas Canvas 2D, supaya logika game dari ActionScript 3.0
   bisa dijalankan di browser hampir tanpa perubahan.
   ============================================================ */
(function (global) {
	"use strict";
	const ASET = global.ASET;
	const W = ASET.w, H = ASET.h, FPS = ASET.fps || 24;

	// ---------- nama event (sama seperti AS3) ----------
	const Event = { ENTER_FRAME: "enterFrame", ADDED_TO_STAGE: "addedToStage" };
	const MouseEvent = { CLICK: "click", ROLL_OVER: "rollOver", ROLL_OUT: "rollOut", MOUSE_DOWN: "mouseDown", MOUSE_UP: "mouseUp", MOUSE_MOVE: "mouseMove" };
	const KeyboardEvent = { KEY_DOWN: "keyDown", KEY_UP: "keyUp" };
	const TimerEvent = { TIMER: "timer", TIMER_COMPLETE: "timerComplete" };
	const IOErrorEvent = { IO_ERROR: "ioError" };
	const BUBBLE = { click: 1, mouseDown: 1, mouseUp: 1, mouseMove: 1 };

	const enterFrameSet = new Set();

	class EventDispatcher {
		addEventListener(type, fn) {
			if (!this._l) this._l = {};
			const a = this._l[type] || (this._l[type] = []);
			if (a.indexOf(fn) < 0) a.push(fn);
			if (type === Event.ENTER_FRAME) enterFrameSet.add(this);
		}
		removeEventListener(type, fn) {
			if (!this._l || !this._l[type]) return;
			const a = this._l[type], i = a.indexOf(fn);
			if (i >= 0) a.splice(i, 1);
			if (type === Event.ENTER_FRAME && a.length === 0) enterFrameSet.delete(this);
		}
		hasEventListener(type) { return !!(this._l && this._l[type] && this._l[type].length); }
		dispatchEvent(e) {
			if (!this._l || !this._l[e.type]) return;
			e.currentTarget = this;
			const a = this._l[e.type].slice();
			for (let i = 0; i < a.length; i++) {
				try { a[i](e); } catch (err) { console.error(err); }
			}
		}
	}

	// ---------- matriks [a,b,c,d,tx,ty] ----------
	function mMul(p, q) { // p lalu q (titik dikali q dulu, lalu p)
		return [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3],
			p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]];
	}
	function mInv(m) {
		const det = m[0] * m[3] - m[1] * m[2] || 1e-9;
		return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
	}
	function mPt(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
	function rectT(m, r) { // r = [x0,y0,x1,y1]
		if (!r) return null;
		const p = [mPt(m, r[0], r[1]), mPt(m, r[2], r[1]), mPt(m, r[0], r[3]), mPt(m, r[2], r[3])];
		return [Math.min(p[0][0], p[1][0], p[2][0], p[3][0]), Math.min(p[0][1], p[1][1], p[2][1], p[3][1]),
			Math.max(p[0][0], p[1][0], p[2][0], p[3][0]), Math.max(p[0][1], p[1][1], p[2][1], p[3][1])];
	}
	function rUnion(a, b) { if (!a) return b; if (!b) return a; return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; }

	class Rectangle { constructor(x, y, w, h) { this.x = x || 0; this.y = y || 0; this.width = w || 0; this.height = h || 0; } }

	function warna(c, a) {
		c = c >>> 0;
		return "rgba(" + ((c >> 16) & 255) + "," + ((c >> 8) & 255) + "," + (c & 255) + "," + (a == null ? 1 : a) + ")";
	}

	// ---------- DisplayObject ----------
	let uidN = 0;
	class DisplayObject extends EventDispatcher {
		constructor() {
			super();
			this._id = ++uidN;
			this.x = 0; this.y = 0; this._sx = 1; this._sy = 1; this._rot = 0;
			this.alpha = 1; this.visible = true; this.name = "instance" + this._id;
			this.parent = null; this.filters = []; this.mouseEnabled = true;
		}
		get scaleX() { return this._sx; } set scaleX(v) { this._sx = +v; }
		get scaleY() { return this._sy; } set scaleY(v) { this._sy = +v; }
		get rotation() { return this._rot; }
		set rotation(v) { v = +v % 360; if (v > 180) v -= 360; else if (v < -180) v += 360; this._rot = v; }
		localMatrix() {
			const r = this._rot * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
			return [cs * this._sx, sn * this._sx, -sn * this._sy, cs * this._sy, this.x, this.y];
		}
		concatMatrix() {
			let m = this.localMatrix(), p = this.parent;
			while (p && !(p instanceof Stage)) { m = mMul(p.localMatrix(), m); p = p.parent; }
			return m;
		}
		get stage() { let p = this; while (p.parent) p = p.parent; return (p instanceof Stage) ? p : null; }
		get root() { return Runtime.root; }
		localBounds() { return null; }  // [x0,y0,x1,y1] di koordinat sendiri
		getBounds(target) {
			const lb = this.localBounds();
			if (!lb) return new Rectangle(0, 0, 0, 0);
			let m = this.concatMatrix();
			if (target && !(target instanceof Stage)) m = mMul(mInv(target.concatMatrix()), m);
			const r = rectT(m, lb);
			return new Rectangle(r[0], r[1], r[2] - r[0], r[3] - r[1]);
		}
		getRect(t) { return this.getBounds(t); }
		get width() { const b = this.getBounds(this.parent); return b.width; }
		set width(v) { const w = this.width; if (w > 0) this.scaleX = this.scaleX * v / w; }
		get height() { const b = this.getBounds(this.parent); return b.height; }
		set height(v) { const h = this.height; if (h > 0) this.scaleY = this.scaleY * v / h; }
		get mouseX() { return mPt(mInv(this.concatMatrix()), Runtime.mx, Runtime.my)[0]; }
		get mouseY() { return mPt(mInv(this.concatMatrix()), Runtime.mx, Runtime.my)[1]; }
		localToGlobal(p) { const q = mPt(this.concatMatrix(), p.x, p.y); return { x: q[0], y: q[1] }; }
		globalToLocal(p) { const q = mPt(mInv(this.concatMatrix()), p.x, p.y); return { x: q[0], y: q[1] }; }
		hitLocal(x, y) { return false; }
		draw(ctx) { }
	}

	// ---------- Graphics (API gambar AS3) ----------
	class Graphics {
		constructor(owner) { this.owner = owner; this.cmd = []; this._ops = null; this._b = null; }
		_add(c) { this.cmd.push(c); this._ops = null; this._b = null; }
		clear() { this.cmd = []; this._ops = null; this._b = null; }
		beginFill(c, a) { this._add(["f", c === undefined ? 0 : c, a === undefined ? 1 : a]); }
		endFill() { this._add(["e"]); }
		lineStyle(t, c, a) { this._add(["l", t, c || 0, a === undefined ? 1 : a]); }
		moveTo(x, y) { this._add(["m", x, y]); }
		lineTo(x, y) { this._add(["L", x, y]); }
		curveTo(cx, cy, x, y) { this._add(["q", cx, cy, x, y]); }
		drawRect(x, y, w, h) { this._add(["r", x, y, w, h]); }
		drawRoundRect(x, y, w, h, ew, eh) { this._add(["rr", x, y, w, h, ew, eh === undefined ? ew : eh]); }
		drawCircle(x, y, r) { this._add(["el", x - r, y - r, r * 2, r * 2]); }
		drawEllipse(x, y, w, h) { this._add(["el", x, y, w, h]); }
		_compile() {
			const ops = []; let fill = null, fp = null, line = null, lp = null, pen = [0, 0], start = null, bb = null;
			const ext = (x0, y0, x1, y1, pad) => { bb = rUnion(bb, [Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.max(x0, x1) + pad, Math.max(y0, y1) + pad]); };
			const lpad = () => line ? Math.max(0.5, line[0] / 2) : 0;
			const flushLine = () => { if (lp && line) ops.push({ t: "s", p: lp, c: line[1], a: line[2], w: line[0] }); lp = line ? new Path2D() : null; };
			const flushFill = () => { if (fp && fill) ops.push({ t: "f", p: fp, c: fill[0], a: fill[1] }); fp = null; };
			for (const c of this.cmd) {
				switch (c[0]) {
					case "f": flushFill(); flushLine(); fill = [c[1], c[2]]; fp = new Path2D(); start = null; break;
					case "e": if (fp && start) fp.closePath(); flushFill(); flushLine(); fill = null; break;
					case "l": flushLine(); line = (c[1] === undefined || c[1] === null || isNaN(c[1])) ? null : [Math.max(c[1], 0.6), c[2], c[3]]; lp = line ? new Path2D() : null;
						if (lp) lp.moveTo(pen[0], pen[1]); break;
					case "m": pen = [c[1], c[2]]; start = pen; if (fp) fp.moveTo(c[1], c[2]); if (lp) lp.moveTo(c[1], c[2]); break;
					case "L": if (fp) { if (!start) { fp.moveTo(pen[0], pen[1]); start = pen; } fp.lineTo(c[1], c[2]); } if (lp) lp.lineTo(c[1], c[2]);
						ext(pen[0], pen[1], c[1], c[2], lpad()); pen = [c[1], c[2]]; break;
					case "q": if (fp) { if (!start) { fp.moveTo(pen[0], pen[1]); start = pen; } fp.quadraticCurveTo(c[1], c[2], c[3], c[4]); } if (lp) lp.quadraticCurveTo(c[1], c[2], c[3], c[4]);
						ext(pen[0], pen[1], c[3], c[4], lpad()); ext(c[1], c[2], c[1], c[2], 0); pen = [c[3], c[4]]; break;
					case "r": case "rr": case "el": {
						const [, x, y, w, h] = c;
						const add = (p) => {
							if (!p) return;
							if (c[0] === "r") p.rect(x, y, w, h);
							else if (c[0] === "el") { p.moveTo(x + w, y + h / 2); p.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2); p.closePath(); }
							else { const rx = Math.min(Math.abs(c[5]) / 2, Math.abs(w) / 2), ry = Math.min(Math.abs(c[6]) / 2, Math.abs(h) / 2);
								p.moveTo(x + rx, y); p.lineTo(x + w - rx, y); p.ellipse(x + w - rx, y + ry, rx, ry, 0, -Math.PI / 2, 0); p.lineTo(x + w, y + h - ry);
								p.ellipse(x + w - rx, y + h - ry, rx, ry, 0, 0, Math.PI / 2); p.lineTo(x + rx, y + h); p.ellipse(x + rx, y + h - ry, rx, ry, 0, Math.PI / 2, Math.PI);
								p.lineTo(x, y + ry); p.ellipse(x + rx, y + ry, rx, ry, 0, Math.PI, Math.PI * 1.5); p.closePath(); }
						};
						add(fp); add(lp); ext(x, y, x + w, y + h, lpad()); start = null; break;
					}
				}
			}
			flushFill(); if (lp && line) ops.push({ t: "s", p: lp, c: line[1], a: line[2], w: line[0] });
			this._ops = ops; this._b = bb;
		}
		ops() { if (!this._ops) this._compile(); return this._ops; }
		bounds() { if (!this._ops) this._compile(); return this._b; }
		draw(ctx, alpha) {
			for (const o of this.ops()) {
				if (o.t === "f") { ctx.fillStyle = warna(o.c, o.a * alpha); ctx.fill(o.p); }
				else { ctx.strokeStyle = warna(o.c, o.a * alpha); ctx.lineWidth = o.w; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.stroke(o.p); }
			}
		}
		hit(x, y) {
			const hc = Runtime.hitCtx;
			for (const o of this.ops()) {
				if (o.t === "f") { if (hc.isPointInPath(o.p, x, y)) return true; }
				else { hc.lineWidth = Math.max(o.w, 2); if (hc.isPointInStroke(o.p, x, y)) return true; }
			}
			return false;
		}
	}

	// ---------- Shape vektor dari Library / timeline ----------
	class Shape extends DisplayObject {
		constructor(data) {
			super(); this.data = data; this.mouseEnabled = false; this.graphics = data ? null : new Graphics(this);
			if (data && !data._p2d) data._p2d = data.p.map(p => new Path2D(p.d));
		}
		localBounds() { return this.data ? this.data.b : this.graphics.bounds(); }
		draw(ctx, alpha) {
			if (!this.data) { this.graphics.draw(ctx, alpha); return; }
			const d = this.data;
			for (let i = 0; i < d.p.length; i++) {
				const p = d.p[i];
				if (p.s) { ctx.strokeStyle = hexA(p.s, p.a * alpha); ctx.lineWidth = p.w; ctx.lineCap = p.cap === "none" ? "butt" : (p.cap || "round"); ctx.lineJoin = p.join || "round"; ctx.stroke(d._p2d[i]); }
				else { ctx.fillStyle = hexA(p.f, p.a * alpha); ctx.fill(d._p2d[i]); }
			}
		}
		hitLocal(x, y) {
			if (!this.data) return this.graphics.hit(x, y);
			const b = this.data.b; if (!b || x < b[0] || y < b[1] || x > b[2] || y > b[3]) return false;
			const hc = Runtime.hitCtx;
			for (const p of this.data._p2d) if (hc.isPointInPath(p, x, y)) return true;
			return false;
		}
	}
	const hexCache = {};
	function hexA(h, a) {
		let c = hexCache[h];
		if (!c) { const n = parseInt(h.slice(1), 16); c = hexCache[h] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
		return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
	}

	// ---------- teks ----------
	const ASC = 0.952, LH = 1.2207;   // metrik Calibri / Carlito (winAscent, tinggi baris)
	function fontCss(face, size, bold) {
		const nm = /cambria/i.test(face) ? '"Caladea", Cambria, Georgia, serif' : '"Carlito", Calibri, "Segoe UI", Arial, sans-serif';
		return (bold ? "bold " : "") + size + "px " + nm;
	}
	function bungkus(ctx, teks, lebar, wrap) { // -> array baris
		const hasil = [];
		const para = String(teks).replace(/\r\n?/g, "\n").split("\n");
		for (const p of para) {
			if (!wrap || lebar <= 0) { hasil.push(p); continue; }
			const kata = p.split(/(\s+)/); let baris = "";
			for (let i = 0; i < kata.length; i++) {
				const k = kata[i]; if (k === "") continue;
				const coba = baris + k;
				if (ctx.measureText(coba.replace(/\s+$/, "")).width <= lebar || baris === "") {
					if (baris === "" && ctx.measureText(k).width > lebar && !/^\s+$/.test(k)) {  // kata sangat panjang
						let pot = "";
						for (const ch of k) { if (ctx.measureText(pot + ch).width > lebar && pot) { hasil.push(pot); pot = ch; } else pot += ch; }
						baris = pot;
					} else baris = coba;
				} else {
					hasil.push(baris.replace(/\s+$/, ""));
					baris = /^\s+$/.test(k) ? "" : k;
				}
			}
			hasil.push(baris.replace(/\s+$/, ""));
		}
		return hasil;
	}

	// StaticText = teks statis dari timeline/library
	class StaticText extends DisplayObject {
		constructor(data) {
			super(); this.data = data; this.mouseEnabled = false; this._lay = null;
		}
		get text() { return this.data.r.map(r => r.c).join("").replace(/\n/g, "\r"); }
		_layout() {
			if (this._lay) return this._lay;
			const ctx = Runtime.measureCtx, d = this.data, lines = [];
			// gabungkan run per paragraf (umumnya satu run per teks)
			let y = 0;
			for (const r of d.r) {
				const bold = /bold/i.test(r.face);
				ctx.font = fontCss(r.face, r.size, bold);
				const lh = r.lh || r.size * LH;
				const rows = bungkus(ctx, r.c, d.w, d.w > 0 && !d.auto);
				for (const row of rows) {
					const w = ctx.measureText(row).width;
					let x = 0;
					if (r.al === "center") x = (d.w - w) / 2; else if (r.al === "right") x = d.w - w;
					lines.push({ t: row, x: x, y: y + r.size * ASC, font: ctx.font, col: r.col, w: w });
					y += lh;
				}
			}
			this._lay = { lines: lines, h: y };
			return this._lay;
		}
		localBounds() { const L = this._layout(); return [0, 0, Math.max(this.data.w, 1), Math.max(L.h, this.data.h)]; }
		draw(ctx, alpha) {
			const L = this._layout(); ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
			for (const ln of L.lines) { ctx.font = ln.font; ctx.fillStyle = hexA(ln.col, alpha); ctx.fillText(ln.t, ln.x, ln.y); }
		}
	}

	class TextFormat {
		constructor(font, size, color, bold) {
			this.font = font || "Calibri"; this.size = size || 12; this.color = color === undefined ? 0 : color; this.bold = !!bold;
			this.align = "left"; this.leading = 0;
		}
	}
	const TextFieldType = { INPUT: "input", DYNAMIC: "dynamic" };
	const TextFieldAutoSize = { LEFT: "left", NONE: "none", CENTER: "center" };

	class TextField extends DisplayObject {
		constructor() {
			super();
			this._fmt = new TextFormat(); this._text = ""; this.multiline = false; this.wordWrap = false; this.selectable = true;
			this._w = 100; this._h = 100; this.autoSize = "none"; this.type = "dynamic"; this.maxChars = 0; this._lay = null; this._input = null;
		}
		set defaultTextFormat(f) { const n = new TextFormat(f.font, f.size, f.color, f.bold); n.align = f.align || "left"; n.leading = f.leading || 0; this._fmt = n; this._lay = null; }
		get defaultTextFormat() { return this._fmt; }
		get text() { return this._input ? this._input.value : this._text; }
		set text(v) { this._text = (v === undefined || v === null) ? "" : String(v); this._lay = null; if (this._input) this._input.value = this._text; this._auto(); }
		get width() { return this._w; } set width(v) { this._w = +v; this._lay = null; this._auto(); }
		get height() { return this._h; } set height(v) { this._h = +v; }
		_layout() {
			if (this._lay) return this._lay;
			const ctx = Runtime.measureCtx, f = this._fmt;
			ctx.font = fontCss(f.font, f.size, f.bold);
			const rows = bungkus(ctx, this._text, this._w - 4, this.wordWrap);
			const lh = f.size * LH + (f.leading || 0);
			const lines = rows.map((t, i) => ({ t: t, w: ctx.measureText(t).width, y: 2 + i * lh + f.size * ASC }));
			let tw = 0; for (const l of lines) tw = Math.max(tw, l.w);
			this._lay = { lines: lines, font: ctx.font, th: rows.length ? rows.length * lh - (f.leading || 0) : 0, tw: tw };
			return this._lay;
		}
		_auto() { if (this.autoSize && this.autoSize !== "none") { const L = this._layout(); this._h = L.th + 4; if (!this.wordWrap) this._w = L.tw + 4; } }
		set autoSizeMode(v) { }
		get textHeight() { return this._layout().th; }
		get textWidth() { return this._layout().tw; }
		localBounds() { return [0, 0, this._w, this._h]; }
		draw(ctx, alpha) {
			if (this.type === "input") { Runtime.inputSeen(this); return; }
			const L = this._layout(), f = this._fmt; ctx.font = L.font; ctx.fillStyle = warna(f.color, alpha); ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
			for (const ln of L.lines) {
				if (ln.y - f.size * ASC > this._h + 2 && this.autoSize === "none") break;
				let x = 2; if (f.align === "center") x = (this._w - ln.w) / 2; else if (f.align === "right") x = this._w - 2 - ln.w;
				ctx.fillText(ln.t, x, ln.y);
			}
		}
		hitLocal(x, y) { return x >= 0 && y >= 0 && x <= this._w && y <= this._h; }
	}

	// ---------- kontainer ----------
	class DisplayObjectContainer extends DisplayObject {
		constructor() { super(); this.children = []; this.mouseChildren = true; }
		get numChildren() { return this.children.length; }
		addChild(c) { return this.addChildAt(c, this.children.length); }
		addChildAt(c, i) {
			if (c.parent) c.parent.removeChild(c);
			i = Math.max(0, Math.min(i, this.children.length));
			this.children.splice(i, 0, c); c.parent = this;
			if (this.stage) kirimAdded(c);
			return c;
		}
		removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } return c; }
		removeChildAt(i) { const c = this.children[i]; if (c) this.removeChild(c); return c; }
		getChildAt(i) { return this.children[i] || null; }
		getChildIndex(c) { return this.children.indexOf(c); }
		setChildIndex(c, i) { const j = this.children.indexOf(c); if (j < 0) return; this.children.splice(j, 1); this.children.splice(Math.max(0, Math.min(i, this.children.length)), 0, c); }
		getChildByName(n) { for (const c of this.children) if (c.name === n) return c; return null; }
		contains(c) { while (c) { if (c === this) return true; c = c.parent; } return false; }
		localBounds() {
			let b = this.graphics ? this.graphics.bounds() : null;
			for (const c of this.children) { if (!c.visible) continue; const lb = c.localBounds(); if (lb) b = rUnion(b, rectT(c.localMatrix(), lb)); }
			return b;
		}
	}
	function kirimAdded(c) {
		if (c.hasEventListener(Event.ADDED_TO_STAGE)) c.dispatchEvent({ type: Event.ADDED_TO_STAGE, target: c });
		if (c.children) for (const k of c.children.slice()) kirimAdded(k);
	}

	class Sprite extends DisplayObjectContainer {
		constructor() { super(); this.graphics = new Graphics(this); this.buttonMode = false; }
		startDrag() { Runtime.drag = { o: this, dx: this.x - (this.parent ? this.parent.mouseX : 0), dy: this.y - (this.parent ? this.parent.mouseY : 0) }; }
		stopDrag() { if (Runtime.drag && Runtime.drag.o === this) Runtime.drag = null; }
		draw(ctx, alpha) { this.graphics.draw(ctx, alpha); }
		hitLocal(x, y) { return this.graphics.hit(x, y); }
	}

	// MovieClip dari simbol Library (semua simbol di game ini 1 frame)
	class MovieClip extends Sprite {
		constructor() { super(); this.currentFrame = 1; this.totalFrames = 1; }
		stop() { } play() { }
		gotoAndStop() { }
	}

	function buatElemen(e) {
		let o;
		if (e.t === "s") { o = new Shape(e); if (e.m) terapkanMatriks(o, e.m); }
		else if (e.t === "x") { o = new StaticText(e); terapkanMatriks(o, e.m); }
		else { o = buatSimbol(e.sym); if (e.n) o.name = e.n; terapkanMatriks(o, e.m); }
		return o;
	}
	function terapkanMatriks(o, m) {
		const [a, b, c, d, tx, ty] = m;
		o.x = tx; o.y = ty;
		const sx = Math.sqrt(a * a + b * b), det = a * d - b * c;
		const sy = sx ? det / sx : Math.sqrt(c * c + d * d);
		o._sx = sx; o._sy = sy; o._rot = Math.atan2(b, a) * 180 / Math.PI;
	}
	function buatSimbol(nama) {
		const els = ASET.symbols[nama];
		const mc = new MovieClip();
		mc.libName = nama;
		if (!els) { console.warn("simbol tidak ada:", nama); return mc; }
		for (const e of els) mc.addChild(buatElemen(e));
		return mc;
	}
	function getDefinitionByName(n) {
		const sym = ASET.linkage[n] || (ASET.symbols[n] ? n : null);
		if (!sym) throw new Error("Variable " + n + " is not defined.");
		return function () { return buatSimbol(sym); };
	}

	// ---------- timeline utama ----------
	class MainTimeline extends MovieClip {
		constructor() { super(); this._scene = null; this._fi = 0; this._kunci = new Map(); this.aksi = {}; }
		get currentScene() { return { name: this._scene.name, numFrames: this._scene.len }; }
		get currentFrameLabel() { const f = this._scene.frames[this._fi]; return f.label || null; }
		get currentLabel() { return this._scene.frames[this._fi].lab || null; }
		get currentFrame() { return this._fi + 1; } set currentFrame(v) { }
		get scenes() { return ASET.scenes.map(s => ({ name: s.name, numFrames: s.len })); }
		gotoAndStop(frame, scene) {
			const sc = scene ? ASET.scenes.find(s => s.name === scene) : this._scene;
			if (!sc) { console.warn("scene tidak ada", scene); return; }
			let fi = 0;
			if (typeof frame === "string") { fi = sc.frames.findIndex(f => f.label === frame); if (fi < 0) fi = 0; }
			else fi = Math.max(0, Math.min(sc.len - 1, (frame | 0) - 1));
			const pindahScene = sc !== this._scene;
			this._scene = sc; this._fi = fi;
			this._bangunFrame(pindahScene);
			const fn = this.aksi[sc.name] && this.aksi[sc.name][fi];
			if (fn) { try { fn(); } catch (err) { console.error(err); } }
			Runtime.perluHover = true;
		}
		_bangunFrame() {
			const fr = this._scene.frames[this._fi];
			const baru = new Map(); const urut = [];
			for (const e of fr.els) {
				const k = this._scene.name + ":" + e.k;
				let o = this._kunci.get(k);
				if (!o) o = buatElemen(e);
				baru.set(k, o); urut.push(o);
			}
			const timelineLama = new Set(this._kunci.values());
			// anak tambahan dari kode (bukan milik timeline) tetap di atas
			const tambahan = this.children.filter(c => !timelineLama.has(c));
			for (const c of this.children.slice()) this.removeChild(c);
			this._kunci = baru;
			for (const o of urut) this.addChild(o);
			for (const c of tambahan) if (!(c instanceof TextField && c.type === "input")) this.addChild(c);
		}
	}

	class Stage extends DisplayObjectContainer {
		constructor() { super(); this.stageWidth = W; this.stageHeight = H; this._focus = null; }
		get focus() { return this._focus; }
		set focus(o) { this._focus = o; if (o && o._input) setTimeout(() => o._input.focus(), 0); else if (document.activeElement && document.activeElement.tagName === "INPUT") document.activeElement.blur(); }
		get mouseX() { return Runtime.mx; } get mouseY() { return Runtime.my; }
	}

	// ---------- filter ----------
	class GlowFilter { constructor(color, alpha, blurX, blurY, strength, quality) { this.color = color === undefined ? 0xFF0000 : color; this.alpha = alpha === undefined ? 1 : alpha; this.blurX = blurX === undefined ? 6 : blurX; this.blurY = blurY === undefined ? 6 : blurY; this.strength = strength === undefined ? 2 : strength; } }

	// ---------- Timer ----------
	const timers = new Set();
	class Timer extends EventDispatcher {
		constructor(delay, count) { super(); this.delay = delay; this.repeatCount = count || 0; this.currentCount = 0; this.running = false; this._next = 0; }
		start() { if (this.running) return; this.running = true; this._next = performance.now() + this.delay; timers.add(this); }
		stop() { this.running = false; timers.delete(this); }
		reset() { this.stop(); this.currentCount = 0; }
	}
	function jalankanTimer(now) {
		for (const t of Array.from(timers)) {
			let n = 0;
			while (t.running && now >= t._next && n < 3) {
				n++; t.currentCount++; t._next += Math.max(16, t.delay);
				t.dispatchEvent({ type: TimerEvent.TIMER, target: t });
				if (t.repeatCount > 0 && t.currentCount >= t.repeatCount) { t.stop(); t.dispatchEvent({ type: TimerEvent.TIMER_COMPLETE, target: t }); }
			}
			if (t.running && now - t._next > 500) t._next = now + t.delay;
		}
	}
	const t0 = performance.now();
	function getTimer() { return Math.floor(performance.now() - t0); }

	// ---------- suara (HTMLAudio, bisa dibuka langsung dari file://) ----------
	class URLRequest { constructor(url) { this.url = url; this.method = "GET"; this.data = null; } }
	const URLRequestMethod = { POST: "POST", GET: "GET" };
	class URLVariables { }
	class SoundTransform { constructor(v) { this.volume = v === undefined ? 1 : v; } }
	class SoundChannel {
		constructor(el) { this.el = el; }
		stop() { try { this.el.pause(); this.el.currentTime = 0; } catch (e) { } this.el._stop = true; }
		set soundTransform(st) { this.el.volume = Math.max(0, Math.min(1, st.volume)); }
		get soundTransform() { return new SoundTransform(this.el.volume); }
	}
	class Sound extends EventDispatcher {
		constructor() { super(); this.el = null; this.ok = false; this.gagal = false; }
		load(req) {
			const el = new Audio(); el.preload = "auto";
			el.addEventListener("canplaythrough", () => { this.ok = true; }, { once: true });
			el.addEventListener("error", () => { this.gagal = true; this.dispatchEvent({ type: IOErrorEvent.IO_ERROR, target: this }); }, { once: true });
			// versi satu file: suara disisipkan sebagai data, dicari berdasarkan nama filenya
			const sisip = global.SUARA_DATA && global.SUARA_DATA[req.url.replace(/^(\.\.\/)+/, "")];
			if (global.SUARA_DATA && !sisip) { setTimeout(() => { this.gagal = true; this.dispatchEvent({ type: IOErrorEvent.IO_ERROR, target: this }); }, 0); return; }
			el.src = sisip || req.url; this.el = el; this.url = req.url;
		}
		play(start, loops, st) {
			if (!this.el) throw new Error("suara belum dimuat");
			const vol = st ? st.volume : 1;
			let el;
			if (loops > 1) { el = this.el; el.loop = true; }
			else { el = this.el.cloneNode(); }
			el.volume = Math.max(0, Math.min(1, vol));
			try { el.currentTime = (start || 0) / 1000; } catch (e) { }
			const p = el.play(); if (p && p.catch) p.catch(() => { if (loops > 1) Runtime.musikTertunda = el; });
			return new SoundChannel(el);
		}
	}

	// ---------- SharedObject -> localStorage ----------
	const SharedObject = {
		getLocal(nama) {
			const key = "so_" + nama; let data = {};
			try { data = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch (e) { data = {}; }
			return { data: data, flush() { try { localStorage.setItem(key, JSON.stringify(this.data)); } catch (e) { } }, clear() { this.data = {}; try { localStorage.removeItem(key); } catch (e) { } } };
		}
	};

	function sendToURL(req) {
		const body = new URLSearchParams();
		if (req.data) for (const k in req.data) body.append(k, req.data[k]);
		fetch(req.url, { method: "POST", mode: "no-cors", body: body }).catch(err => console.warn("[Sheets] gagal kirim", err));
	}
	function navigateToURL(req, w) { if (/^javascript:/i.test(req.url)) { try { window.close(); } catch (e) { } return; } window.open(req.url, w || "_blank"); }
	function fscommand() { }

	// ---------- Runtime: kanvas, render, input ----------
	const Runtime = {
		mx: 0, my: 0, drag: null, perluHover: true, root: null, stage: null,
		hitCtx: null, measureCtx: null, canvas: null, ctx: null, skala: 1, dpr: 1, ox: 0, oy: 0,
		inputs: new Set(), inputsSeen: new Set(), musikTertunda: null,
		inputSeen(tf) { this.inputsSeen.add(tf); this.inputMatrix.set(tf, this._curM); }
	};
	Runtime.inputMatrix = new Map();

	function init(canvas) {
		Runtime.canvas = canvas; Runtime.ctx = canvas.getContext("2d");
		const hc = document.createElement("canvas"); hc.width = hc.height = 2; Runtime.hitCtx = hc.getContext("2d");
		Runtime.measureCtx = document.createElement("canvas").getContext("2d");
		const stage = new Stage(); Runtime.stage = stage;
		const root = new MainTimeline(); root.name = "root1"; Runtime.root = root;
		stage.addChild(root);
		ukurUlang(); window.addEventListener("resize", ukurUlang);
		pasangInput(canvas);
		return { stage, root };
	}

	function ukurUlang() {
		const c = Runtime.canvas, wrap = c.parentElement;
		const vw = wrap.clientWidth, vh = wrap.clientHeight;
		const s = Math.min(vw / W, vh / H);
		const cw = Math.floor(W * s), ch = Math.floor(H * s);
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		c.style.width = cw + "px"; c.style.height = ch + "px";
		c.style.left = Math.floor((vw - cw) / 2) + "px"; c.style.top = Math.floor((vh - ch) / 2) + "px";
		c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr);
		Runtime.skala = s; Runtime.dpr = dpr; Runtime.ox = (vw - cw) / 2; Runtime.oy = (vh - ch) / 2;
		Runtime.kotor = true;
	}

	// ---------- render ----------
	function render() {
		const ctx = Runtime.ctx, k = Runtime.skala * Runtime.dpr;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.fillStyle = ASET.bg || "#000"; ctx.fillRect(0, 0, Runtime.canvas.width, Runtime.canvas.height);
		Runtime.inputsSeen = new Set();
		const base = [k, 0, 0, k, 0, 0];
		for (const c of Runtime.stage.children) gambar(ctx, c, base, 1);
		sinkronInput();
	}

	function gambar(ctx, o, pm, pa) {
		if (!o.visible) return;
		const a = pa * o.alpha;
		if (a <= 0.003) return;
		const m = mMul(pm, o.localMatrix());
		if (o.filters && o.filters.length && o.filters[0] instanceof GlowFilter && !(o instanceof TextField && o.type === "input")) { gambarGlow(ctx, o, m, a); return; }
		Runtime._curM = m;
		ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
		o.draw(ctx, a);
		if (o.children) for (let i = 0; i < o.children.length; i++) gambar(ctx, o.children[i], m, a);
	}

	// ---------- GlowFilter ----------
	// Bayangan glow dibuat sekali (di koordinat objek) lalu disimpan; selama objek hanya bergeser/berputar,
	// gambar bayangan dipakai ulang sehingga tetap ringan di HP.
	function tandaIsi(o) {
		if (o instanceof TextField) return "t" + o.text + o._w;
		let t = (o.graphics ? o.graphics.cmd.length : 0) + ":";
		if (o.children) for (const c of o.children) t += c.visible ? (c.children ? tandaIsi(c) : "1") : "0";
		return t;
	}
	function gambarIsi(ctx, o, m, a) {
		Runtime._curM = m;
		ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
		o.draw(ctx, a);
		if (o.children) for (let i = 0; i < o.children.length; i++) gambar(ctx, o.children[i], m, a);
	}
	function gambarGlow(ctx, o, m, a) {
		const f = o.filters[0];
		const lb = o.localBounds();
		if (!lb) { gambarIsi(ctx, o, m, a); return; }
		const k = Math.max(0.05, Math.sqrt(m[0] * m[0] + m[1] * m[1]));
		const ky = Math.max(0.05, Math.sqrt(m[2] * m[2] + m[3] * m[3]));
		const dev = Runtime.skala * Runtime.dpr;
		const blurQ = Math.round(Math.max(f.blurX, f.blurY));
		const kunci = f.color + "|" + f.alpha.toFixed(2) + "|" + blurQ + "|" + (f.strength >= 2.5 ? 2 : 1) + "|" + k.toFixed(2) + "|" + ky.toFixed(2) + "|" + tandaIsi(o);
		if (!o._glow) o._glow = new Map();
		let c = o._glow.get(kunci);
		if (!c) {
			if (o._glow.size > 14) o._glow.clear();
			const padX = (blurQ * 1.6 * dev + 4) / k, padY = (blurQ * 1.6 * dev + 4) / ky;
			const x0 = lb[0] - padX, y0 = lb[1] - padY, lw = lb[2] - lb[0] + padX * 2, lh = lb[3] - lb[1] + padY * 2;
			const pw = Math.max(1, Math.min(2048, Math.ceil(lw * k))), ph = Math.max(1, Math.min(2048, Math.ceil(lh * ky)));
			const isi = document.createElement("canvas"); isi.width = pw; isi.height = ph;
			const ic = isi.getContext("2d");
			const filt = o.filters; o.filters = [];
			gambarIsi(ic, o, [k, 0, 0, ky, -x0 * k, -y0 * ky], 1);
			o.filters = filt;
			const bay = document.createElement("canvas"); bay.width = pw; bay.height = ph;
			const bc = bay.getContext("2d");
			bc.shadowColor = warna(f.color, Math.min(1, f.alpha * (f.strength >= 2 ? 1 : 0.85)));
			bc.shadowBlur = blurQ * dev;
			const geser = 20000; bc.shadowOffsetX = geser;
			const n = f.strength >= 2.5 ? 2 : 1;
			for (let i = 0; i < n; i++) bc.drawImage(isi, -geser, 0);
			c = { cv: bay, x: x0, y: y0, w: lw, h: lh };
			o._glow.set(kunci, c);
		}
		// matriks tanpa skala (skala sudah ada di gambar bayangan)
		ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
		ctx.globalAlpha = a;
		ctx.drawImage(c.cv, c.x, c.y, c.w, c.h);
		ctx.globalAlpha = 1;
		gambarIsi(ctx, o, m, a);
	}

	// ---------- input teks (kotak isian HTML di atas kanvas) ----------
	function sinkronInput() {
		for (const tf of Runtime.inputsSeen) {
			if (!tf._input) {
				const el = document.createElement("input");
				el.type = "text"; el.className = "isian"; el.value = tf._text; el.spellcheck = false; el.autocomplete = "off";
				if (tf.maxChars) el.maxLength = tf.maxChars;
				el.addEventListener("keydown", (e) => { e.stopPropagation(); kirimKey(e); });
				document.getElementById("panggung").appendChild(el); tf._input = el; Runtime.inputs.add(tf);
			}
			const m = Runtime.inputMatrix.get(tf), el = tf._input, k = Runtime.skala * Runtime.dpr;
			const f = tf._fmt;
			el.style.left = (Runtime.ox + m[4] / Runtime.dpr) + "px"; el.style.top = (Runtime.oy + m[5] / Runtime.dpr) + "px";
			el.style.width = (tf._w * m[0] / Runtime.dpr) + "px"; el.style.height = (tf._h * m[3] / Runtime.dpr) + "px";
			el.style.font = fontCss(f.font, f.size * m[0] / Runtime.dpr, f.bold); el.style.color = warna(f.color, 1);
			el.style.display = "block";
		}
		for (const tf of Array.from(Runtime.inputs)) {
			if (!Runtime.inputsSeen.has(tf)) { if (tf._input) { tf._text = tf._input.value; tf._input.remove(); tf._input = null; } Runtime.inputs.delete(tf); }
		}
	}

	// ---------- mouse ----------
	function pick(o, gx, gy) {
		if (!o.visible || o._sx === 0 || o._sy === 0) return null;
		if (o.children) {
			if (o.mouseChildren === false) return (o.mouseEnabled && hitAny(o, gx, gy)) ? o : null;
			for (let i = o.children.length - 1; i >= 0; i--) {
				const c = o.children[i];
				if (!c.visible) continue;
				if (c.children || c instanceof TextField) { const r = pick(c, gx, gy); if (r) return r; }
				else if (c instanceof StaticText) continue;   // teks statis tembus klik (mis. tulisan di atas kotak pilihan kuis)
				else if (hitAny(c, gx, gy)) return o.mouseEnabled ? o : null;
			}
			if (o.graphics && o.graphics.cmd.length && hitAny(o, gx, gy, true)) return o.mouseEnabled ? o : null;
			return null;
		}
		if (o instanceof TextField) return (o.mouseEnabled && hitAny(o, gx, gy)) ? o : null;
		return null;
	}
	function hitAny(o, gx, gy, sendiri) {
		if (!o.visible) return false;
		const cm = o.concatMatrix();
		if (Math.abs(cm[0] * cm[3] - cm[1] * cm[2]) < 1e-6) return false;   // objek berukuran 0 tidak bisa diklik
		const p = mPt(mInv(cm), gx, gy);
		if (o instanceof StaticText || o instanceof TextField) { const b = o.localBounds(); return p[0] >= b[0] && p[1] >= b[1] && p[0] <= b[2] && p[1] <= b[3]; }
		if (o.hitLocal(p[0], p[1])) return true;
		if (sendiri || !o.children) return false;
		for (let i = o.children.length - 1; i >= 0; i--) if (hitAny(o.children[i], gx, gy)) return true;
		return false;
	}
	function rantai(o) { const a = []; while (o) { a.push(o); o = o.parent; } return a; }
	function kirimBubble(target, type, extra) {
		const e = Object.assign({ type: type, target: target, stageX: Runtime.mx, stageY: Runtime.my }, extra || {});
		for (const o of rantai(target)) { o.dispatchEvent(e); }
	}
	let hoverRantai = [], tekan = null;
	function targetDi() { return pick(Runtime.stage, Runtime.mx, Runtime.my) || Runtime.stage; }
	function perbaruiHover() {
		const t = targetDi();
		const baru = rantai(t);
		for (const o of hoverRantai) if (baru.indexOf(o) < 0) o.dispatchEvent({ type: MouseEvent.ROLL_OUT, target: o });
		for (const o of baru) if (hoverRantai.indexOf(o) < 0) o.dispatchEvent({ type: MouseEvent.ROLL_OVER, target: o });
		hoverRantai = baru;
		let tangan = false; for (const o of baru) if (o.buttonMode) { tangan = true; break; }
		Runtime.canvas.style.cursor = tangan ? "pointer" : "default";
		return t;
	}
	function posisi(e) {
		const r = Runtime.canvas.getBoundingClientRect();
		Runtime.mx = (e.clientX - r.left) / Runtime.skala; Runtime.my = (e.clientY - r.top) / Runtime.skala;
	}
	function pasangInput(c) {
		c.addEventListener("pointermove", (e) => {
			posisi(e);
			const t = perbaruiHover();
			if (Runtime.drag) seret();
			kirimBubble(t, MouseEvent.MOUSE_MOVE);
		});
		c.addEventListener("pointerdown", (e) => {
			e.preventDefault(); posisi(e);
			if (document.activeElement && document.activeElement.tagName === "INPUT") document.activeElement.blur();
			const t = perbaruiHover(); tekan = t;
			try { c.setPointerCapture(e.pointerId); } catch (err) { }
			kirimBubble(t, MouseEvent.MOUSE_DOWN);
			if (Runtime.musikTertunda) { const m = Runtime.musikTertunda; Runtime.musikTertunda = null; if (!m._stop) m.play().catch(() => { }); }
		});
		c.addEventListener("pointerup", (e) => {
			posisi(e);
			const t = targetDi();
			kirimBubble(t, MouseEvent.MOUSE_UP);
			if (tekan && (t === tekan || tekan.contains(t))) kirimBubble(tekan, MouseEvent.CLICK);
			tekan = null;
			if (e.pointerType !== "mouse") { hoverRantai.slice().forEach(o => o.dispatchEvent({ type: MouseEvent.ROLL_OUT, target: o })); hoverRantai = []; }
			else perbaruiHover();
		});
		c.addEventListener("pointerleave", () => { if (!Runtime.drag) { hoverRantai.forEach(o => o.dispatchEvent({ type: MouseEvent.ROLL_OUT, target: o })); hoverRantai = []; } });
		window.addEventListener("keydown", (e) => {
			if (e.target && e.target.tagName === "INPUT") return;
			if ([37, 38, 39, 40, 32].indexOf(e.keyCode) >= 0) e.preventDefault();
			kirimKey(e);
		});
	}
	window.addEventListener("keyup", (e) => {
		if (e.target && e.target.tagName === "INPUT") return;
		if (Runtime.stage) Runtime.stage.dispatchEvent({ type: KeyboardEvent.KEY_UP, keyCode: e.keyCode, target: Runtime.stage });
	});
	function kirimKey(e) { Runtime.stage.dispatchEvent({ type: KeyboardEvent.KEY_DOWN, keyCode: e.keyCode, target: Runtime.stage }); }
	function seret() {
		const d = Runtime.drag, o = d.o;
		if (!o.parent) { Runtime.drag = null; return; }
		o.x = o.parent.mouseX + d.dx; o.y = o.parent.mouseY + d.dy;
	}

	// ---------- loop utama (24 fps seperti file Animate) ----------
	let akum = 0, lalu = 0, tickN = 0;
	function tick() {
		tickN++;
		if (Runtime.drag) seret();
		for (const o of Array.from(enterFrameSet)) o.dispatchEvent({ type: Event.ENTER_FRAME, target: o });
		if (Runtime.perluHover || tickN % 6 === 0) { Runtime.perluHover = false; perbaruiHover(); }
	}
	function loop(now) {
		requestAnimationFrame(loop);
		if (!lalu) lalu = now;
		jalankanTimer(now);
		akum += now - lalu; lalu = now;
		if (akum > 250) akum = 250;
		let ada = false;
		while (akum >= 1000 / FPS) { akum -= 1000 / FPS; tick(); ada = true; }
		if (ada || Runtime.kotor) { Runtime.kotor = false; render(); }
	}
	function mulaiLoop() { requestAnimationFrame(loop); }

	global.FlashWeb = {
		ASET, Event, MouseEvent, KeyboardEvent, TimerEvent, IOErrorEvent, EventDispatcher, DisplayObject, DisplayObjectContainer,
		Shape, Sprite, MovieClip, StaticText, TextField, TextFormat, TextFieldType, TextFieldAutoSize, Graphics, Rectangle, GlowFilter,
		Timer, getTimer, Sound, SoundChannel, SoundTransform, URLRequest, URLRequestMethod, URLVariables, SharedObject,
		sendToURL, navigateToURL, fscommand, getDefinitionByName, Runtime, init, mulaiLoop, render, tick,
		cariTarget: function (x, y) { return pick(Runtime.stage, x, y); }
	};
})(window);
