/* 📶 폰에서 실시간 연결이 응답 없이 멈출 때의 두 번째 길 (2026-12-28 사장님 "앱이 다 안돼 · 안보여": 배송 기사 아이폰에서 칸이 전부 … 로 멈춤)
   · 읽기: 2.5초 안에 답이 없거나 연결이 끊겨 있으면 일반 인터넷 요청(REST)으로 받아 15초마다 새로 고친다. 연결이 살아나면 원래대로
   · 저장: 연결이 2.5초 넘게 없으면 REST 로 저장. 그것도 안 되면 원래 방식(연결되면 저장)
   · 둘 다 안 되면 한 번만 자동으로 다시 열고, 그래도 안 되면 이유와 [다시 열기] 를 보여 준다 */
window.KMLive = function(fb, o){
  'use strict';
  o = o || {};
  var WAIT = o.wait || 2500, POLL = o.poll || 15000, conn = false, since = Date.now(), any = false, why = '', bar = null, api = Object.assign({}, fb);
  var http = o.fetch || function(u, i){ return window.fetch(u, i); };
  function snap(v, k){ return { key:k || null, val:function(){ return v === undefined ? null : v; }, exists:function(){ return v != null; } }; }
  function url(q){
    var u = String(q) + '.json', id = q._queryIdentifier, p = q._queryParams, a = [];
    if (!id || id === 'default') return u;
    if (!p || id.indexOf('".key"') < 0 || p.startAfterSet_ || p.endBeforeSet_) return '';          // 이 화면이 쓰는 '키 순서' 말고는 원래 길만
    a.push('orderBy=' + encodeURIComponent('"$key"'));
    if (p.startSet_) a.push('startAt=' + encodeURIComponent(JSON.stringify(p.indexStartValue_)));
    if (p.endSet_) a.push('endAt=' + encodeURIComponent(JSON.stringify(p.indexEndValue_)));
    if (p.limitSet_) a.push((p.viewFrom_ === 'l' ? 'limitToFirst=' : 'limitToLast=') + p.limit_);
    return u + '?' + a.join('&');
  }
  function ask(u, i){ return http(u, i).then(function(r){ if (!r.ok) { why = r.status === 401 || r.status === 403 ? 'sign-in' : 'HTTP ' + r.status; var e = new Error(why); e.http = r.status; throw e; } return r.json(); }, function(e){ why = 'network'; throw e; }); }
  function good(){ any = true; if (bar) { bar.remove(); bar = null; } }
  function down(){ return !conn && Date.now() - since >= WAIT; }
  function settled(){ return new Promise(function(ok){ var t0 = Date.now(); (function w(){ if (conn || down() || Date.now() - t0 > WAIT) return ok(); setTimeout(w, 150); })(); }); }

  fb.onValue(fb.ref(fb.db, '.info/connected'), function(s){ var c = s.val() === true; if (c !== conn) { conn = c; since = Date.now(); } });

  api.onValue = function(q, cb, err){
    var u = url(q), live = false, dead = false, last, t = null, off;
    function tick(){ if (dead) return; if (!live || down()) ask(u, { cache:'no-store' }).then(function(v){ if (dead || (live && conn)) return; good(); var j = JSON.stringify(v); if (j !== last) { last = j; cb(snap(v, q.key)); } }).catch(function(){}).then(function(){ if (!dead) t = setTimeout(tick, POLL); }); else t = setTimeout(tick, POLL); }
    off = fb.onValue(q, function(s){ if (dead) return; live = true; good(); last = undefined; cb(s); }, function(e){ dead = true; clearTimeout(t); why = 'sign-in'; if (err) err(e); });
    if (u) t = setTimeout(tick, WAIT);
    return function(){ dead = true; clearTimeout(t); if (typeof off === 'function') off(); };
  };
  api.get = function(q){ var u = url(q); if (!u) return fb.get(q); return settled().then(function(){ return conn ? fb.get(q) : ask(u, { cache:'no-store' }).then(function(v){ return snap(v, q.key); }, function(){ return fb.get(q); }); }); };
  function write(name, method){ return function(r, v){ var self = this; if (conn) return fb[name].apply(fb, arguments); var a = arguments;
    return settled().then(function(){ if (conn) return fb[name].apply(fb, a); return ask(String(r) + '.json', { method:method, body:method === 'DELETE' ? undefined : JSON.stringify(v === undefined ? null : v) }).catch(function(e){ if (e.http) throw e; return fb[name].apply(fb, a); }); }); }; }
  api.update = write('update', 'PATCH'); api.set = write('set', 'PUT'); api.remove = write('remove', 'DELETE');

  function lang(a, b, c){ var l = ''; try { l = localStorage.getItem('km.lang') || localStorage.getItem('kimchi_lang') || ''; } catch(e){} return l === 'ko' ? a : l === 'es' ? c : b; }
  setTimeout(function(){
    if (any || typeof document === 'undefined') return;
    try { if (!sessionStorage.getItem('km.live.again')) { sessionStorage.setItem('km.live.again', '1'); location.reload(); return; } } catch(e){}
    bar = document.createElement('button'); bar.type = 'button';
    bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:14px;z-index:9000;border:0;border-radius:14px;padding:16px;background:#b71c1c;color:#fff;font:800 16px/1.4 sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.3)';
    bar.textContent = '⚠️ ' + lang('연결이 안 됩니다. 눌러서 다시 열기','Cannot connect. Tap to reload','No hay conexión. Toca para recargar') + ' (' + (why || 'no answer') + ')';
    bar.onclick = function(){ location.reload(); }; document.body.appendChild(bar);
  }, o.giveUp || 14000);
  return api;
};
