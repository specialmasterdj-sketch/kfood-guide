/* 🌐 스페인어로 올린 글 밑에 영어 번역을 같이 보여 준다 (2026-12-24 사장님)
   · 원문은 그대로 두고 바로 아래 한 줄. 화면 언어가 스페인어인 사람에게는 붙이지 않는다
   · 영어·한글 글은 묻지 않고, 한 번 번역한 글은 이 기기에 기억한다. 번역이 안 되면 원문만 보인다 */
(function(){
  'use strict';
  var KEY = 'es2en.v2', MAX = 800, C = {}, Q = [], RUN = false, DOWN = 0;
  try { C = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch(e){}
  var ES = /[ñáéíóú¡¿]|(^|[^a-z])(necesit\w*|para|por|favor|hola|gracias|buen[oa]s?|del?|los|una?|el|que|con|sin|hay|falta\w*|quier\w*|bolsas?|basura|guantes?|cajas?|papel|aceite|pollo|carne|res|cerdo|leche|huevos?|arroz|agua|limpi\w*|cocina|tienda|urgente|grandes?|pequeñ\w*|toallas?|servilletas?|cebollas?|ajo|harina|azucar|sal|ya|lo|hice|esta|estan|estoy|manana|hoy|jefe|listo|pero|muy|todo|todos|todas|aqui|tengo|tenemos|puede|puedo|ayuda|mas|como|cuando|donde|voy|vamos|falto|llego|se|le|me|mi|su|al)(?![a-z])/i,
      EN = /(^|[^a-z])(needs?|please|the|we|for|and|thanks?|thank|is|are|you|have|has|this|from|with|of|see|photo|left|more|good|ok|yes|no)(?![a-z])/i;
  var LO = /\b(?:[li1]?as?|[li1]s)?\s*olas\b/ig;   // 'Is olas', 'la olas' 같은 오타도 지점 이름
  function clean(s){ return String(s || '').replace(/^🙋\s*/, '').replace(/\s*\(\d+\/\d+\)\s*$/, '').replace(/\s+/g, ' ').trim().slice(0, 1500); }
  function body(s){ return s.replace(LO, ' '); }   // 지점 이름은 스페인어로 치지 않는다
  function ask(s){ var b = body(s); if (/[ㄱ-힝]/.test(s) || (b.match(/[a-zñáéíóúü]/ig) || []).length < 3) return false; return ES.test(b) || !EN.test(b); }
  // 구글 답 → 스페인어일 때만 번역문, 아니면 ''
  function read(j, s){ if (!j || !j[0]) return null; var out = j[0].map(function(x){ return (x && x[0]) || ''; }).join('').replace(/LASOLAS/ig, 'Las Olas').trim(), n = function(v){ return v.toLowerCase().replace(/[^a-z0-9]/g, ''); }; return j[2] === 'es' && out && n(out) !== n(s) ? out : ''; }
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return '&#' + c.charCodeAt(0) + ';'; }); }
  function line(t){
    var s = clean(t); if ((typeof LANG !== 'undefined' && LANG === 'es') || !ask(s)) return '';
    var has = Object.prototype.hasOwnProperty.call(C, s); if (has && !C[s]) return '';
    if (!has && Q.indexOf(s) < 0) { Q.push(s); if (Q.length > 60) Q.shift(); setTimeout(run, 0); }   // 최신 글부터
    return '<span class="tren" data-tr="' + esc(s) + '"' + (has ? '>🌐 ' + esc(C[s]) : ' style="display:none">') + '</span>';
  }
  function save(){ var k = Object.keys(C); while (k.length > MAX) delete C[k.shift()]; try { localStorage.setItem(KEY, JSON.stringify(C)); } catch(e){} }
  function show(s){ if (!C[s]) return; document.querySelectorAll('[data-tr]').forEach(function(e){ if (e.getAttribute('data-tr') === s) { e.textContent = '🌐 ' + C[s]; e.style.display = ''; } }); }
  function run(){
    if (RUN || !Q.length) return; if (Date.now() < DOWN) { Q = []; return; } RUN = true;
    var s = Q.pop(), a = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = setTimeout(function(){ if (a) a.abort(); }, 7000);
    var q = encodeURIComponent(s.replace(LO, 'LASOLAS')), o1 = a ? { signal:a.signal } : {}, js = function(r){ if (!r.ok) throw 0; return r.json(); };   // 그냥 보내면 "The waves"로 번역된다
    fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=' + q, o1).then(js)
      .catch(function(){ return fetch('https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=en&q=' + q, o1).then(js).then(function(j){ return j && j[0] ? [[[j[0][0]]], null, j[0][1]] : null; }); })   // 막히면 예비 주소
      .then(function(j){ var o = read(j, s); if (o === null) throw 0; C[s] = o; save(); show(s); }, function(){ DOWN = Date.now() + 60000; Q = []; })
      .catch(function(){ DOWN = Date.now() + 60000; Q = []; })
      .then(function(){ clearTimeout(tm); RUN = false; if (Q.length) setTimeout(run, 120); });
  }
  window.KMEsEn = { line:line, ask:ask, clean:clean, read:read };
})();
