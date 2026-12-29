/* XỬ LÝ DỮ LIỆU: cấu hình, âm lịch, ngày lễ, gọi API, lưu trữ. */
const CONFIG={
  country:'VN',
  googleApiKey:'AIzaSyAdsP23FdPAwK9IELgIE1WFB0XGV0cvqO4',   // tùy chọn: khóa API (Google Calendar API, events.list) để lấy thêm ngày lễ và kỷ niệm
  googleCalendarId:'vi.vietnamese#holiday@group.v.calendar.google.com',
  refreshMs:36e5,    // tự kiểm tra lại mỗi 1 giờ
  overrides:{}       // ngày nghỉ theo thông báo mới, ví dụ '2027-02-04':'Nghỉ Tết theo thông báo của Chính phủ'
};
/* FIREBASE: dán các giá trị từ Firebase config (Firebase Console, Project settings, Your apps) vào đây.
   Để trống apiKey thì trang vẫn chạy, chỉ lưu ghi chú trên máy này. */
const FIREBASE_CONFIG={
  apiKey: "AIzaSyCrxOQxkV_LDuIZLCkJwk0ntizzI4Cf4Go",
  authDomain: "lich-viet-280ef.firebaseapp.com",
  projectId: "lich-viet-280ef",
  storageBucket: "lich-viet-280ef.firebasestorage.app",
  messagingSenderId: "387503445464",
  appId: "1:387503445464:web:57f07f83c55d888e674ead",
  measurementId: "G-CNTWYLMZZG"
};
const CalData=(()=>{
const COLORS=['#E0A100','#2E7DD7','#8E44AD','#D2559B','#2E9E5B'];
const DOWF=['Chủ nhật','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy'];
const CAN=['Giáp','Ất','Bính','Đinh','Mậu','Kỷ','Canh','Tân','Nhâm','Quý'];
const CHI=['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];
const pad=n=>String(n).padStart(2,'0');
const key=(y,m,d)=>`${y}-${pad(m)}-${pad(d)}`;
const keyOf=t=>key(t.getFullYear(),t.getMonth()+1,t.getDate());
const parse=k=>k.split('-').map(Number);
const canchi=y=>CAN[(y+6)%10]+' '+CHI[(y+8)%12];
const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
/* Âm lịch (thuật toán Hồ Ngọc Đức, múi giờ +7) ---------- */
const PI=Math.PI;
function jdFromDate(dd,mm,yy){const a=Math.floor((14-mm)/12),y=yy+4800-a,m=mm+12*a-3;let jd=dd+Math.floor((153*m+2)/5)+365*y+Math.floor(y/4)-Math.floor(y/100)+Math.floor(y/400)-32045;if(jd<2299161)jd=dd+Math.floor((153*m+2)/5)+365*y+Math.floor(y/4)-32083;return jd}
function newMoon(k){const T=k/1236.85,T2=T*T,T3=T2*T,dr=PI/180;let J=2415020.75933+29.53058868*k+0.0001178*T2-0.000000155*T3;J+=0.00033*Math.sin((166.56+132.87*T-0.009173*T2)*dr);const M=359.2242+29.10535608*k-0.0000333*T2-0.00000347*T3,Mp=306.0253+385.81691806*k+0.0107306*T2+0.00001236*T3,F=21.2964+390.67050646*k-0.0016528*T2-0.00000239*T3;let C=(0.1734-0.000393*T)*Math.sin(M*dr)+0.0021*Math.sin(2*dr*M);C+=-0.4068*Math.sin(Mp*dr)+0.0161*Math.sin(dr*2*Mp)-0.0004*Math.sin(dr*3*Mp);C+=0.0104*Math.sin(dr*2*F)-0.0051*Math.sin(dr*(M+Mp))-0.0074*Math.sin(dr*(M-Mp))+0.0004*Math.sin(dr*(2*F+M));C+=-0.0004*Math.sin(dr*(2*F-M))-0.0006*Math.sin(dr*(2*F+Mp))+0.0010*Math.sin(dr*(2*F-Mp))+0.0005*Math.sin(dr*(2*Mp+M));const dt=T<-11?0.001+0.000839*T+0.0002261*T2-0.00000845*T3-0.000000081*T*T3:-0.000278+0.000265*T+0.000262*T2;return J+C-dt}
function sunLon(jdn){const T=(jdn-2451545.0)/36525,T2=T*T,dr=PI/180,M=357.52910+35999.05030*T-0.0001559*T2-0.00000048*T*T2,L0=280.46645+36000.76983*T+0.0003032*T2;let DL=(1.914600-0.004817*T-0.000014*T2)*Math.sin(dr*M)+(0.019993-0.000101*T)*Math.sin(dr*2*M)+0.000290*Math.sin(dr*3*M);let L=(L0+DL)*dr;L-=PI*2*Math.floor(L/(PI*2));return L}
const TZ=7;
const sunSeg=d=>Math.floor(sunLon(d-0.5-TZ/24)/PI*6);
const nmDay=k=>Math.floor(newMoon(k)+0.5+TZ/24);
function month11(yy){const off=jdFromDate(31,12,yy)-2415021,k=Math.floor(off/29.530588853);let nm=nmDay(k);if(sunSeg(nm)>=9)nm=nmDay(k-1);return nm}
function leapOff(a11){const k=Math.floor((a11-2415021.076998695)/29.530588853+0.5);let last=0,i=1,arc=sunSeg(nmDay(k+i));do{last=arc;i++;arc=sunSeg(nmDay(k+i))}while(arc!=last&&i<14);return i-1}
function s2l(dd,mm,yy){const dn=jdFromDate(dd,mm,yy),k=Math.floor((dn-2415021.076998695)/29.530588853);let ms=nmDay(k+1);if(ms>dn)ms=nmDay(k);let a11=month11(yy),b11=a11,ly;if(a11>=ms){ly=yy;a11=month11(yy-1)}else{ly=yy+1;b11=month11(yy+1)}const ld=dn-ms+1,diff=Math.floor((ms-a11)/29);let lm=diff+11,leap=0;if(b11-a11>365){const lo=leapOff(a11);if(diff>=lo){lm=diff+10;if(diff==lo)leap=1}}if(lm>12)lm-=12;if(lm>=11&&diff<4)ly-=1;return[ld,lm,ly,leap]}
const LC=new Map();
const lunar=(y,m,d)=>{const k=y*10000+m*100+d;let v=LC.get(k);if(!v){v=s2l(d,m,y);LC.set(k,v)}return v};


/* Ngày lễ tính sẵn (dự phòng khi mất mạng) */
const BASE={};
function base(y){
  if(BASE[y])return BASE[y];
  const h={},add=(k,n)=>h[k]={n,o:1};
  add(key(y,1,1),'Tết Dương lịch');add(key(y,4,30),'Ngày Giải phóng miền Nam');add(key(y,5,1),'Quốc tế Lao động');add(key(y,9,2),'Quốc khánh');
  for(let m=1;m<=12;m++){const n=new Date(y,m,0).getDate();for(let d=1;d<=n;d++){
    const[ld,lm,,lp]=lunar(y,m,d);if(lp)continue;
    if(lm==1&&ld<=3){add(key(y,m,d),`Tết Nguyên Đán (mùng ${ld})`);if(ld==1)add(keyOf(new Date(y,m-1,d-1)),'Tết Nguyên Đán (Giao thừa)')}
    if(lm==3&&ld==10)add(key(y,m,d),'Giỗ Tổ Hùng Vương');
  }}
  return BASE[y]=h;
}
/* Nguồn 1: Nager.Date (ngày nghỉ chính thức) */
async function getJSON(url){const r=await fetch(url,{signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error(r.status);return r.json()}
async function fromNager(y){
  const a=await getJSON(`https://date.nager.at/api/v3/PublicHolidays/${y}/${CONFIG.country}`),r={};
  if(!Array.isArray(a)||!a.length)throw new Error('empty');
  a.forEach(h=>r[h.date]={n:h.localName||h.name,o:1});return r;
}
/* Nguồn 2: Google Calendar API v3, events.list trên lịch công khai (cần API key), có phân trang */
async function fromGoogle(y){
  const id=encodeURIComponent(CONFIG.googleCalendarId),r={};let pageToken='';
  do{
    const q=new URLSearchParams({key:CONFIG.googleApiKey,timeMin:`${y}-01-01T00:00:00Z`,timeMax:`${y+1}-01-01T00:00:00Z`,singleEvents:'true',maxResults:'250'});
    if(pageToken)q.set('pageToken',pageToken);
    const j=await getJSON(`https://www.googleapis.com/calendar/v3/calendars/${id}/events?${q}`);
    (j.items||[]).forEach(e=>{const d=e.start&&e.start.date;if(d&&d.startsWith(y)&&e.status!=='cancelled')r[d]={n:e.summary,o:0}});
    pageToken=j.nextPageToken||'';
  }while(pageToken);
  return r;
}
async function fetchYear(y){
  const jobs=CONFIG.googleApiKey?[fromGoogle(y),fromNager(y)]:[fromNager(y)];
  const rs=(await Promise.allSettled(jobs)).filter(x=>x.status==='fulfilled');
  if(!rs.length)throw new Error('no source');
  return Object.assign({},...rs.map(x=>x.value));
}
/* Cập nhật store (đối tượng trạng thái của giao diện) và trả về danh sách ngày lễ mới */
async function refresh(store,years){
  const added=[];let ok=false;
  for(const y of years){
    try{const nu=await fetchYear(y),old=store.api[y];
      if(old)for(const k in nu)if(!old[k]){added.push(k);store.fresh[k]=Date.now()}
      store.api[y]=nu;ok=true}catch(e){}
  }
  if(ok)store.t=Date.now();
  return{ok,added:[...new Set(added)].sort()};
}
function holiday(store,k){
  const o=CONFIG.overrides[k];if(o)return{n:o,o:1};
  const y=+k.slice(0,4);return(store.api[y]||{})[k]||base(y)[k]||null;
}
const holidayKeys=(store,y)=>[...Object.keys(base(y)),...Object.keys(store.api[y]||{}),...Object.keys(CONFIG.overrides)];
/* Đồng bộ ghi chú: Firebase Auth (Google) + Firestore, dữ liệu nằm ở users/{uid}/data/marks */
const cloud=(()=>{
  const on=!!(FIREBASE_CONFIG.apiKey&&FIREBASE_CONFIG.projectId&&window.firebase);
  let auth,db,ref,unsub;
  if(on){firebase.initializeApp(FIREBASE_CONFIG);auth=firebase.auth();db=firebase.firestore()}
  return{
    on,
    watch(onUser,onMarks,onErr){
      if(!on)return;
      auth.onAuthStateChanged(u=>{
        if(unsub){unsub();unsub=null}ref=null;
        onUser(u?{uid:u.uid,name:u.displayName||u.email,email:u.email}:null);
        if(u){ref=db.doc(`users/${u.uid}/data/marks`);unsub=ref.onSnapshot(s=>onMarks((s.exists&&s.data().m)||{}),e=>onErr&&onErr(e))}
      });
    },
    async login(){
      const p=new firebase.auth.GoogleAuthProvider();
      try{await auth.signInWithPopup(p)}catch(e){
        if(e.code==='auth/popup-blocked'||e.code==='auth/operation-not-supported-in-this-environment')await auth.signInWithRedirect(p);
        else if(e.code!=='auth/popup-closed-by-user'&&e.code!=='auth/cancelled-popup-request')throw e;
      }
    },
    logout(){return auth.signOut()},
    set(k,v){return ref.set({m:{[k]:v}},{merge:true})},
    del(k){return ref.update(new firebase.firestore.FieldPath('m',k),firebase.firestore.FieldValue.delete())},
    addMany(o){return ref.set({m:o},{merge:true})}
  };
})();
return{CONFIG,COLORS,DOWF,pad,key,keyOf,parse,canchi,lunar,load,save,refresh,holiday,holidayKeys,cloud};
})();

export { CalData, FIREBASE_CONFIG };
