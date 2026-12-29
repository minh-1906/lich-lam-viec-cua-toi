import './style.css'
import Alpine from 'alpinejs'
import { CalData, FIREBASE_CONFIG } from './data.js'

document.querySelector('#app').innerHTML = `
<div class="app" x-data="cal()" x-cloak>
  <header>
    <div class="title"><h1><span x-text="title"></span><small x-text="v==='year'?'':y"></small></h1><p class="ly" x-text="yearName"></p></div>
    <div class="nav">
      <button class="arr" @click="go(-1)" aria-label="Trước">‹</button>
      <button @click="pick(todayK)">Hôm nay</button>
      <button class="arr" @click="go(1)" aria-label="Sau">›</button>
    </div>
    <div class="seg" role="group" aria-label="Kiểu xem">
      <template x-for="o in views" :key="o[0]"><button :class="{on:v===o[0]}" @click="setV(o[0])" x-text="o[1]"></button></template>
    </div>
    <div class="acct">
      <span class="who" x-show="user" x-text="user&&user.name"></span>
      <button class="ghost login" x-show="!user" @click="login()" x-text="cloudOn?'Đăng nhập Google':'Đăng nhập Google (chưa bật)'"></button>
      <button class="ghost" x-show="user" @click="logout()">Đăng xuất</button>
    </div>
    <div class="status"><span x-text="cloudNote"></span><span x-text="status"></span><button class="ghost" @click="sync()" :disabled="busy">Cập nhật ngày lễ</button></div>
  </header>
  <main>
    <section aria-label="Lịch">
      <div x-show="v!=='year'">
        <div class="dow" :class="{wk:v==='week'}"><span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span></div>
        <div class="grid" :class="{wk:v==='week'}">
          <template x-for="c in cells" :key="c.k">
            <button class="c" :class="{out:c.out,sun:c.sun,today:c.today,sel:c.k===sel,hol:c.h&&c.h.o}" @click="pick(c.k)" :aria-label="c.k+(c.h?', '+c.h.n:'')">
              <span class="n" x-text="c.d"></span><span class="l" x-text="c.l"></span>
              <span class="h" :class="{memo:c.h&&!c.h.o}" x-show="c.h" x-text="c.h&&c.h.n"></span>
              <span class="mk" x-show="c.mk" :style="c.mk?{'--c':COLORS[c.mk.c||0]}:{}"><i></i><b x-text="c.mk&&c.mk.note"></b></span>
            </button>
          </template>
        </div>
      </div>
      <div class="year" x-show="v==='year'">
        <template x-for="mo in months" :key="mo.m">
          <div class="mm">
            <button class="mt" @click="openMonth(mo.m)" x-text="'Tháng '+mo.m"></button>
            <div class="mg">
              <span class="w">T2</span><span class="w">T3</span><span class="w">T4</span><span class="w">T5</span><span class="w">T6</span><span class="w">T7</span><span class="w">CN</span>
              <template x-for="c in mo.cs" :key="c.k">
                <button class="d" :class="{e:!c.d,sun:c.sun,hol:c.hol,today:c.today,sel:c.k===sel,mkd:c.mk}" :style="c.mk?{'--c':COLORS[c.mk.c||0]}:{}" :title="c.h&&c.h.n" @click="c.d&&pick(c.k)" x-text="c.d||''"></button>
              </template>
            </div>
          </div>
        </template>
      </div>
    </section>
    <aside>
      <div class="card">
        <h2 x-text="info.t"></h2>
        <p class="lu" x-text="info.l"></p>
        <p class="hn" x-show="info.h" x-text="info.h&&info.h.n"></p>
        <label for="note">Ghi chú</label>
        <textarea id="note" rows="3" x-model="note" placeholder="Ví dụ: họp lớp, sinh nhật, hạn nộp bài"></textarea>
        <div class="sw" role="group" aria-label="Màu đánh dấu">
          <template x-for="(c,i) in COLORS" :key="i"><button type="button" :class="{on:selC===i}" :style="'--c:'+c" :aria-label="'Màu '+(i+1)" @click="selC=i"></button></template>
        </div>
        <div class="act"><button class="pri" @click="save()">Lưu đánh dấu</button><button @click="del()" :disabled="!marks[sel]">Xóa</button></div>
      </div>
      <div class="card">
        <h2 x-text="listTitle"></h2>
        <ul>
          <template x-for="it in items" :key="it.k"><li><button @click="pick(it.k)"><time x-text="it.t"></time><i :style="'--c:'+it.c"></i><span><span x-text="it.txt"></span><em x-show="it.fresh">Mới</em></span></button></li></template>
          <li class="empty" x-show="!items.length">Chưa có ngày lễ hay đánh dấu nào. Chọn một ngày để thêm ghi chú.</li>
        </ul>
      </div>
    </aside>
  </main>
  <div id="toast" role="status" x-show="msg" x-text="msg" style="display:block"></div>
</div>
`

const D = CalData, { key, pad, parse, keyOf, canchi, lunar, COLORS, DOWF } = D;
const ERR = { 'auth/unauthorized-domain': () => 'Tên miền này chưa được cho phép: vào Firebase, Authentication, Settings, Authorized domains, thêm ' + location.hostname + '.', 'auth/operation-not-allowed': () => 'Chưa bật đăng nhập Google: vào Firebase, Authentication, Sign-in method, bật Google.', 'auth/network-request-failed': () => 'Lỗi mạng khi đăng nhập, hãy thử lại.', 'permission-denied': () => 'Luật bảo mật Firestore đang chặn truy cập: kiểm tra lại phần Rules.' };
const errMsg = e => ERR[e.code] ? ERR[e.code]() : (e.code || e.message);
const now = new Date(), todayK = keyOf(now);
document.addEventListener('alpine:init', () => Alpine.data('cal', () => ({
  v: D.load('cal.view', 'month'), cur: todayK, sel: todayK, selC: 0, note: '', todayK, COLORS, msg: '', busy: false, ok: null, tried: {}, user: null, cloudOn: D.cloud.on,
  views: [['week', 'Tuần'], ['month', 'Tháng'], ['year', 'Năm']],
  marks: D.load('cal.marks', {}), store: Object.assign({ api: {}, fresh: {}, t: 0 }, D.load('cal.store', {})),
  init() {
    this.pick(todayK); this.sync();
    D.cloud.watch(
      u => { this.user = u; if (!u) { this.marks = D.load('cal.marks', {}); this.fill(this.sel) } },
      m => this.fromCloud(m),
      e => this.say('Không đọc được ghi chú từ tài khoản: ' + errMsg(e)));
    setInterval(() => this.sync(), CalData.CONFIG.refreshMs);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - this.store.t > 36e5) this.sync() });
  },
  get cloudNote() {
    if (!FIREBASE_CONFIG.apiKey) return 'Chưa bật đăng nhập: dán firebaseConfig vào FIREBASE_CONFIG trong data.js. Ghi chú đang chỉ lưu trên máy này.';
    if (!this.cloudOn) return 'Không tải được Firebase (bị chặn hoặc mất mạng): ghi chú chỉ lưu trên máy này.';
    return this.user ? `Đã đăng nhập ${this.user.email}: ghi chú đồng bộ giữa các thiết bị.` : 'Chưa đăng nhập: ghi chú chỉ lưu trên máy này.';
  },
  get y() { return parse(this.cur)[0] },
  get m() { return parse(this.cur)[1] },
  hol(k) { return D.holiday(this.store, k) },
  get weekStart() { const [y, m, d] = parse(this.cur), t = new Date(y, m - 1, d); t.setDate(d - ((t.getDay() + 6) % 7)); return t },
  get range() {
    if (this.v === 'year') return [`${this.y}-01-01`, `${this.y}-12-31`];
    if (this.v === 'week') { const s = this.weekStart, e = new Date(s); e.setDate(s.getDate() + 6); return [keyOf(s), keyOf(e)] }
    return [key(this.y, this.m, 1), key(this.y, this.m, new Date(this.y, this.m, 0).getDate())];
  },
  get title() {
    if (this.v === 'year') return `Năm ${this.y} `;
    if (this.v === 'week') { const [a, b] = this.range, f = k => k.slice(8) + '/' + k.slice(5, 7); return `Tuần ${f(a)} – ${f(b)} ` }
    return `Tháng ${this.m} `;
  },
  get listTitle() { return { week: 'Trong tuần này', month: 'Trong tháng này', year: 'Trong năm này' }[this.v] },
  get yearName() { return 'Năm ' + canchi(lunar(this.y, this.m, 15)[2]) },
  get status() {
    const t = this.store.t ? new Date(this.store.t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';
    if (this.busy) return 'Đang cập nhật ngày lễ…';
    return this.ok ? `Ngày lễ lấy từ API, cập nhật lúc ${t} ` : this.ok === false ? (t ? `Không kết nối được API, dùng dữ liệu đã lưu lúc ${t} ` : 'Không kết nối được API, dùng lịch ngày lễ tính sẵn') : '';
  },
  get cells() {
    const wk = this.v === 'week', first = new Date(this.y, this.m - 1, 1);
    const s = wk ? this.weekStart : new Date(this.y, this.m - 1, 1 - (first.getDay() + 6) % 7), out = [];
    for (let i = 0; i < (wk ? 7 : 42); i++) {
      const dt = new Date(s.getFullYear(), s.getMonth(), s.getDate() + i), yy = dt.getFullYear(), mm = dt.getMonth() + 1, dd = dt.getDate(), k = key(yy, mm, dd), L = lunar(yy, mm, dd);
      out.push({ k, d: dd, l: L[0] == 1 ? L[0] + '/' + L[1] + (L[3] ? 'n' : '') : L[0], out: !wk && mm !== this.m, sun: dt.getDay() === 0, today: k === todayK, h: this.hol(k), mk: this.marks[k] });
    }
    return out;
  },
  get months() {
    const y = this.y;
    return Array.from({ length: 12 }, (_, i) => {
      const m = i + 1, off = (new Date(y, i, 1).getDay() + 6) % 7, n = new Date(y, m, 0).getDate(), cs = [];
      for (let j = 0; j < 42; j++) {
        const d = j - off + 1; if (d < 1 || d > n) { cs.push({ k: 'e' + j }); continue }
        const k = key(y, m, d), h = this.hol(k);
        cs.push({ k, d, sun: new Date(y, i, d).getDay() === 0, today: k === todayK, hol: !!(h && h.o), h, mk: this.marks[k] });
      }
      return { m, cs: cs.slice(0, off + n > 35 ? 42 : 35) };
    });
  },
  get info() {
    const [y, m, d] = parse(this.sel), L = lunar(y, m, d);
    return { t: `${DOWF[new Date(y, m - 1, d).getDay()]}, ${d} tháng ${m}, ${y} `, l: `Âm lịch ${L[0]}/${L[1]}${L[3] ? ' (nhuận)' : ''}, năm ${canchi(L[2])}`, h: this.hol(this.sel) };
  },
  get items() {
    const [a, b] = this.range, ys = new Set([+a.slice(0, 4), +b.slice(0, 4)]);
    const ks = new Set([...[...ys].flatMap(y => D.holidayKeys(this.store, y)), ...Object.keys(this.marks)].filter(k => k >= a && k <= b));
    return [...ks].sort().map(k => {
      const h = this.hol(k), mk = this.marks[k], f = this.store.fresh[k];
      return { k, t: k.slice(8) + '/' + k.slice(5, 7), c: mk ? COLORS[mk.c || 0] : 'var(--hol)', txt: [h && h.n, mk && mk.note].filter(Boolean).join(' · '), fresh: !!(f && Date.now() - f < 14 * 864e5) }
    });
  },
  setV(v) { this.v = v; D.save('cal.view', v); this.cur = this.sel; this.ensure(this.y) },
  openMonth(m) { this.v = 'month'; D.save('cal.view', 'month'); this.cur = key(this.y, m, 1) },
  go(n) {
    const [y, m, d] = parse(this.cur);
    const t = this.v === 'week' ? new Date(y, m - 1, d + 7 * n) : this.v === 'year' ? new Date(y + n, m - 1, 1) : new Date(y, m - 1 + n, 1);
    this.cur = keyOf(t); this.ensure(t.getFullYear());
  },
  pick(k) {
    this.sel = k; this.fill(k);
    const [y, m] = parse(k);
    if (this.v === 'month' ? (y !== this.y || m !== this.m) : this.v === 'year' ? y !== this.y : true) this.cur = k;
    this.ensure(y);
  },
  fill(k) { const mk = this.marks[k]; this.selC = mk ? mk.c || 0 : 0; this.note = mk ? mk.note || '' : '' },
  fromCloud(m) {
    this.marks = m; if (document.activeElement.id !== 'note') this.fill(this.sel);
    const loc = D.load('cal.marks', {}), ks = Object.keys(loc);
    if (!ks.length || this._mig) return;
    const add = {}; for (const k of ks) if (!(k in m)) add[k] = loc[k];
    if (!Object.keys(add).length) { D.save('cal.marks', {}); return }
    this._mig = true;
    D.cloud.addMany(add).then(() => D.save('cal.marks', {})).catch(e => this.say('Không chuyển được ghi chú cũ lên tài khoản: ' + errMsg(e))).finally(() => { this._mig = false });
  },
  async login() { if (!this.cloudOn) return this.say('Chưa bật đăng nhập: cần dán firebaseConfig vào FIREBASE_CONFIG trong data.js (xem hướng dẫn tạo Firebase).'); try { await D.cloud.login() } catch (e) { this.say('Không đăng nhập được: ' + errMsg(e)) } },
  logout() { D.cloud.logout().catch(e => this.say('Không đăng xuất được: ' + errMsg(e))) },
  async save() {
    const v = { note: this.note.trim(), c: this.selC }; this.marks[this.sel] = v;
    if (!this.user) return D.save('cal.marks', this.marks);
    try { await D.cloud.set(this.sel, v) } catch (e) { this.say('Không lưu được lên tài khoản: ' + errMsg(e)) }
  },
  async del() {
    const k = this.sel; delete this.marks[k]; this.note = ''; this.selC = 0;
    if (!this.user) return D.save('cal.marks', this.marks);
    try { await D.cloud.del(k) } catch (e) { this.say('Không xóa được trên tài khoản: ' + errMsg(e)) }
  },
  ensure(y) { if (y in this.store.api || this.tried[y]) return; this.tried[y] = 1; D.refresh(this.store, [y]).then(() => D.save('cal.store', this.store)) },
  say(s) { this.msg = s; clearTimeout(this._t); this._t = setTimeout(() => this.msg = '', 9000) },
  async sync() {
    this.busy = true; const cy = new Date().getFullYear();
    const r = await D.refresh(this.store, [...new Set([cy, cy + 1, this.y])]);
    this.ok = r.ok; this.busy = false; D.save('cal.store', this.store);
    if (r.added.length) this.say(`Có ${r.added.length} ngày lễ mới: ` + r.added.map(k => `${k.slice(8)}/${k.slice(5, 7)} ${this.hol(k).n}`).join('; '));
  }
})));
Alpine.start()
