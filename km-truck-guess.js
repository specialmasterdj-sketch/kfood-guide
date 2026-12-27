/* 📷 글만 올라온 요청에 우리 상품 사진 찾아 붙이기 (2026-12-26 사장님 "우리 데이터에 사진이 있으면 자동 완성, 그 사람에게 OK / NO(글만) 라고 물어")
   확실할 때만: 요청에 쓴 낱말이 모두 상품 이름에 있고, 상품 이름(브랜드·용량 빼고)의 75% 이상이 요청에 있어야 한다. 고기는 전부. 애매하면 null(글만). 시험 scripts/test-delivery-guess.js */
(function(){
  'use strict';
  var STOP = {}, SYN = { guante:'glove', guantes:'glove', bolsa:'bag', bolsas:'bag', jengibre:'ginger', cebolla:'onion', repollo:'cabbage', huevos:'egg', huevo:'egg', arroz:'rice', pollo:'chicken', cerdo:'pork', leche:'milk', camaron:'shrimp', sal:'salt', azucar:'sugar', enoky:'enoki', shabu:'shav', shabushabu:'shav', mayo:'mayonnaise', ramen:'ramyun', eggs:'egg' };
  var BRAND = {}; 'kewpie nongshim ottogi otg srs wg sk jb wc wp cj bbg dw ns kabuto shirakiku sukina nissui hana wellpac jh df azuma'.split(' ').forEach(function(w){ BRAND[w] = 1; });
  var CUT = ['beef','pork','chicken','lamb'];   // 고기는 부위가 다르면 다른 물건: 이름이 다 맞아야 한다
  'a an the and or of for to from in on at with we us i is are las olas hollywood pembroke pines coral springs miami store tienda need needs needed necesita necesitan necesito necesitamos want please por favor para de la el los del más mas more some these this items item our kitchen cocina case cases caja cajas box boxes ea pcs pc pack packs fresh lb lbs las'.split(' ').forEach(function(w){ STOP[w] = 1; });
  function norm(w){ w = SYN[w] || w; if (w.length > 3 && /ies$/.test(w)) return w.slice(0, -3) + 'y'; if (w.length > 4 && /(sh|ch|x|ss)es$/.test(w)) return w.slice(0, -2); return w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w; }
  function words(s){ var o = []; String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/\d+(\.\d+)?\s*(oz|g|kg|ml|l|lb|lbs|ct|pk|pc|pcs|ea|x|cm|in|gal)?\b/g, ' ').split(/[^a-z\u3131-\ud79d]+/).forEach(function(w){ if (!w || STOP[w] || (w.length < 2)) return; w = norm(w); if (o.indexOf(w) < 0) o.push(w); }); return o; }
  // 철자 틀림: 5글자부터 1, 9글자부터 2
  function near(a, b){ if (a === b) return true; var m = Math.min(a.length, b.length), k = m >= 9 ? 2 : m >= 5 ? 1 : 0; if (!k || Math.abs(a.length - b.length) > k || a[0] !== b[0]) return false;
    var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { var q = [i]; for (j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length] <= k; }
  var IX = null, SRC = null, MEMO = {};
  function index(cats, full){ if (SRC === full && IX) return IX; var o = [];
    (cats || []).forEach(function(c){ c.items.forEach(function(x){ if (!/^[0-9a-f]{16,}$/i.test(x[2] || '')) return; o.push({ n:x[0], img:x[2], w:words(x[0].replace(/\(.*?\)|\b(small|regular|large)\b/gi, ' ')) }); if (x[1]) o.push({ n:x[0], img:x[2], w:words(x[1]) }); }); });
    // 상품 'KIMCHI' 는 김치맛 김 스낵이라 뺀다
    (full || []).forEach(function(x){ if (x[1] && x[0] !== 'KIMCHI') o.push({ n:x[0], img:x[1], w:words(x[0]).filter(function(w, i, a){ return !BRAND[w] || a.length === 1; }) }); });
    SRC = full; MEMO = {}; return IX = o.filter(function(x){ return x.w.length; }); }
  function find(name, cats, full){ if (!full || !full.length) return null; var ix = index(cats, full), key = String(name || ''); if (key in MEMO) return MEMO[key]; MEMO[key] = null;
    if (/\bany\b|\bcualquier|\/|\ball size/i.test(key)) return null;   // 아무거나·두 가지를 한 줄에: 한 사진으로 못 정함
    var q = words(key).filter(function(w, i, a){ return !BRAND[w] || a.length === 1; }), best = null; if (!q.length || q.length > 7) return null;
    for (var i = 0; i < ix.length; i++) { var w = ix[i].w, ex = 0, ok = q.length / w.length >= (w.some(function(b){ return CUT.indexOf(b) >= 0; }) ? 1 : .75) && q.every(function(a){ if (w.indexOf(a) >= 0) { ex++; return true; } return w.some(function(b){ return near(a, b); }); }); if (!ok) continue;
      var s = q.length / Math.max(w.length, q.length) + ex / q.length * .4; if (!best || s > best.s + 1e-9) best = { n:ix[i].n, img:ix[i].img, s:s }; }
    return MEMO[key] = best; }
  window.KMGuess = { find:find, words:words };
})();
