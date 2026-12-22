/* 💲 벨라 POS 판매가 읽기 (2026-12-22 사장님: "금액은 인보이스 인테이크를 통해 벨라 POS 에서 차지하는 금액으로")
   · 원본 = products/{지점}/rows (벨라 POS 에서 올린 상품표, 지점마다 5만 줄·10MB) — 폰에서 통째로 받지 않고 필요한 줄만 읽는다
   · 찾아보기 = dispatch/posIdx/n/{이름 해시} = "줄,줄" (* 표시 = 플래노그램 대표 상품). 가격은 저장하지 않는다. 읽을 때마다 이름을 대조하므로 표가 바뀌어도 틀린 가격은 안 나온다
   · 같은 이름에 가격이 여러 개면 고르지 않고 many 로 알려 준다 */
(function(){
  'use strict';
  var DB = 'https://kimchi-mart-order-default-rtdb.firebaseio.com/', MEM = {};
  function nn(s){ return String(s || '').trim().replace(/\s+/g, ' ').toUpperCase(); }
  function key(s){ s = nn(s); var a = 2166136261, b = 5381; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; } return 'h' + (a >>> 0).toString(36) + (b >>> 0).toString(36); }
  function code(x){ return String(x.FULL_BARCODE || x.CODE || '').trim(); }
  // 저울로 파는 것(고기·수산 4자리 코드, 이름에 /LB)은 파운드 값
  function unit(x){ var n = nn(x.NAME); return /(\/ ?|PER |\b)LB\b/.test(n) ? 'LB' : /\/ ?EA\b/.test(n) ? 'EA' : /^(MEAT|SEAFOOD)/i.test(x.CATEGORY || '') && /^\d{4}$/.test(code(x)) && !/\b(SET|PACK|PK|COMBO|EA)\b/.test(n) ? 'LB' : 'EA'; }
  function branch(b){ b = String(b || '').replace(/ /g, '_'); return b === 'LAS_OLAS' ? 'LASOLAS' : b; }
  function pick(rows, main){ rows = rows.filter(function(r){ return +r.PRICE > 0; }); if (!rows.length) return null; var m = rows.filter(function(r){ return r === main; })[0]; if (m) return { p:+m.PRICE, u:unit(m), c:code(m) }; var ps = rows.map(function(r){ return +r.PRICE; }).filter(function(p, i, a){ return a.indexOf(p) === i; }).sort(function(a, b){ return a - b; }); return ps.length > 1 ? { many:ps } : { p:ps[0], u:unit(rows[0]), c:code(rows[0]) }; }
  function get(p){ return fetch(DB + p, { cache:'no-store' }).then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  function row(br, i, name){ return get('products/' + br + '/rows/' + i + '.json').then(function(x){ if (x && nn(x.NAME) === nn(name)) return x;
    return get('products/' + br + '/rows.json?orderBy=%22%24key%22&startAt=%22' + Math.max(0, i - 150) + '%22&endAt=%22' + (i + 150) + '%22').then(function(o){ return Object.keys(o || {}).map(function(k){ return o[k]; }).filter(function(y){ return y && nn(y.NAME) === nn(name); })[0] || null; }); }); }
  // → { p, u, c, d } · { many:[..], d } · null(POS 에 없음). 인터넷 오류는 reject
  function price(name, store){
    var br = branch(store), k = br + '|' + nn(name); if (!nn(name) || !br) return Promise.resolve(null); if (MEM[k]) return MEM[k];
    var d = MEM['d|' + br] = MEM['d|' + br] || get('products/' + br + '/date.json');
    var q = MEM[k] = get('dispatch/posIdx/n/' + key(name) + '.json').then(function(v){ if (!v) return null; var L = String(v).split(',').slice(0, 8), mi = -1; L.forEach(function(s, i){ if (s.charAt(0) === '*') mi = i; });
      return Promise.all(L.map(function(s){ return row(br, +s.replace('*', ''), name); })).then(function(a){ var r = pick(a.filter(Boolean), mi >= 0 ? a[mi] : null); return r && d.then(function(x){ r.d = x || ''; return r; }); }); });
    q.catch(function(){ delete MEM[k]; delete MEM['d|' + br]; }); return q;
  }
  function build(rows, mains){ var o = {}; rows.forEach(function(x, i){ if (!x || !nn(x.NAME) || !(+x.PRICE > 0)) return; var k = key(x.NAME), c = code(x), m = mains[nn(x.NAME)] === c; (o[k] = o[k] || [])[m ? 'unshift' : 'push']((m ? '*' : '') + i); }); Object.keys(o).forEach(function(k){ o[k] = o[k].slice(0, 8).join(','); }); return o; }
  // 📷 바코드 → 상품. POS 코드는 끝 확인숫자가 있는 것·없는 것이 섞여 있어 둘 다 찾는다
  function chk(s){ for (var t = 0, i = 0; i < s.length; i++) t += +s.charAt(s.length - 1 - i) * (i % 2 ? 1 : 3); return String((10 - t % 10) % 10); }
  function codes(s){ s = String(s).replace(/\D/g, ''); if (s.length === 13 && s.charAt(0) === '0') s = s.slice(1); var o = [s];
    if (s.length === 14) { o.push(s.slice(0, 13)); codes(s.slice(1, 13) + chk(s.slice(1, 13))).forEach(function(c){ o.push(c); }); }
    else if (s.length === 13) o.push(s.slice(0, 12));
    else if (s.length === 12) { o.push(s.slice(0, 11), '0' + s); if (s.charAt(0) === '0') o.push(s.slice(1, 11)); }
    else if (s.length === 8) { o.push(s.slice(0, 7)); if (/^[01]/.test(s)) { var d = s.slice(1, 7), e = d.charAt(5), b = s.charAt(0) + (e < 3 ? d.slice(0, 2) + e + '0000' + d.slice(2, 5) : e === '3' ? d.slice(0, 3) + '00000' + d.slice(3, 5) : e === '4' ? d.slice(0, 4) + '00000' + d.charAt(4) : d.slice(0, 5) + '0000' + e); if (chk(b) === s.charAt(7)) o = o.concat(codes(b + s.charAt(7))); } }
    return o.filter(function(c, i, a){ return a.indexOf(c) === i; }); }
  // 저울 라벨(고기·생선): 2 + 상품 5자리 + 확인 1 + 금액 4 + 확인 1. 금액이 100달러를 넘으면 금액 5자리
  function scale(s){ s = String(s); if (s.length === 13 && s.charAt(0) === '0') s = s.slice(1); if (!/^2\d{11}$/.test(s)) return null; var p = s.slice(7, 11), t = function(d){ d = d * 2; return (d - Math.floor(d / 10)) % 10; }, f = (+p.charAt(3)) * 5, v = (t(+p.charAt(0)) + t(+p.charAt(1)) + +p.charAt(2) * 3 + (f - Math.floor(f / 10))) * 3 % 10; return { c:String(+s.slice(1, 6)), t:(v === +s.charAt(6) || +s.charAt(6) > 3 ? +p : +s.slice(6, 11)) / 100 }; }
  function buildCodes(rows){ var o = {}; rows.forEach(function(x, i){ var c = x && code(x); if (c && /^\d{4,14}$/.test(c) && nn(x.NAME) && o[c] === undefined) o[c] = i; }); return o; }
  function rowC(br, c){ return get('dispatch/posIdx/b/' + c + '.json').then(function(i){ if (i == null) return null; return get('products/' + br + '/rows/' + i + '.json').then(function(x){ if (x && code(x) === c) return x; return get('products/' + br + '/rows.json?orderBy=%22%24key%22&startAt=%22' + Math.max(0, i - 150) + '%22&endAt=%22' + (i + 150) + '%22').then(function(o){ return Object.keys(o || {}).map(function(k){ return o[k]; }).filter(function(y){ return y && code(y) === c; })[0] || null; }); }); }); }
  // → { n, c, p, u, d, qty?, box?, many? } · null(POS 에 없음)
  function scan(s, store){
    var br = branch(store), L = codes(s), w = scale(s); s = String(s).replace(/\D/g, ''); if (!s || !br) return Promise.resolve(null);
    var d = MEM['d|' + br] = MEM['d|' + br] || get('products/' + br + '/date.json'); d.catch(function(){ delete MEM['d|' + br]; });
    return Promise.all(L.map(function(c){ return rowC(br, c); }).concat(w ? [rowC(br, w.c)] : [])).then(function(a){ var sr = w ? a.pop() : null, f = a.filter(Boolean), x = f[0];
      return d.then(function(day){ var r;
        if (!x) { if (!sr) return null; var u = unit(sr), p = +sr.PRICE; r = { n:sr.NAME.trim(), c:w.c, u:u, d:day || '' }; if (u === 'LB' && p > 0) { r.p = p; r.qty = Math.round(w.t / p * 1000) / 1000; } else { r.u = 'EA'; r.p = w.t; r.qty = 1; } return r; }
        r = { n:x.NAME.trim(), c:code(x), u:unit(x), d:day || '' }; if (s.length === 14 && s.charAt(0) !== '0' && a.indexOf(x) > 1) r.box = 1;
        var ps = f.filter(function(y){ return nn(y.NAME) === nn(x.NAME) && +y.PRICE > 0; }).map(function(y){ return +y.PRICE; }).filter(function(p, i, z){ return z.indexOf(p) === i; }).sort(function(m, n){ return m - n; });
        if (!ps.length) return r; if (ps.length === 1) { r.p = ps[0]; return r; }
        return price(x.NAME, store).then(function(q){ if (q && q.p && ps.indexOf(q.p) >= 0) r.p = q.p; else r.many = ps; return r; }); }); });
  }
  // PC 화면에서만: 상품표가 새로 올라왔으면 찾아보기를 다시 만든다 (10MB)
  function reindex(force){
    return Promise.all([get('dispatch/posIdx/ts.json'), get('products/HOLLYWOOD/timestamp.json'), get('dispatch/posIdx/v.json')]).then(function(t){ if (!t[1] || (!force && t[0] === t[1] && t[2] === 2)) return 'same';
      return Promise.all([get('products/HOLLYWOOD/rows.json'), fetch('./planogram-std/data/index.json').then(function(r){ return r.json(); }).then(function(j){ return Promise.all(j.categories.map(function(c){ return fetch('./planogram-std/data/' + c.key + '.json').then(function(r){ return r.json(); }); })); })]).then(function(a){
        var best = {}, mains = {}; a[1].forEach(function(j){ j.sections.forEach(function(s){ s.shelves.forEach(function(r){ r.forEach(function(x){ var n = nn(x.n); if (!best[n] || x.q > best[n]) { best[n] = x.q || 1; mains[n] = String(x.c).replace(/^=/, ''); } }); }); }); });
        var R = Array.isArray(a[0]) ? a[0] : (function(o){ var z = []; Object.keys(o || {}).forEach(function(k){ z[+k] = o[k]; }); return z; })(a[0]), n = build(R, mains), c = Object.keys(n).length; if (c < 5000) throw new Error('too few ' + c);
        return fetch(DB + 'dispatch/posIdx.json', { method:'PUT', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ ts:t[1], v:2, n:n, b:buildCodes(R) }) }).then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return 'built ' + c; }); }); }); }
  window.KMPos = { price:price, pick:pick, unit:unit, key:key, build:build, reindex:reindex, codes:codes, scale:scale, buildCodes:buildCodes, scan:scan };
})();
