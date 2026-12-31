/* km-photo-read.js — 🖼 저장된 사진 읽기 (2026-12-31 사장님: "촬영해서 바로 하는 건 되는데 저장해 놓은 사진은 안돼")
 * 아이폰에서 받은 사진(HEIC)은 안드로이드 크롬이 열지 못해 "Could not read the photo" 로 끝났다.
 * 파일 이름이 아니라 내용 첫 글자로 HEIC 를 알아보고 JPG 로 바꾼다. 변환기(약 3MB)는 HEIC 일 때만 한 번 받는다.
 * JPG · PNG 는 그대로 통과한다. 사진은 폰 안에서만 바뀌고 밖으로 나가지 않는다.
 * 사용: kmPhotoReady(file).then(blob => …)  /  실패하면 err.code = 'read' | 'decoder' | 'heic' */
(function(root){
  var LIB = 'https://cdn.jsdelivr.net/npm/heic-to@1.6.7/dist/iife/heic-to.js', SRI = 'sha256-meTRImkV21rIcLNwu9CGo0fx8BHQItSPz2vDRccmNLM=', lib = null;
  function fail(code, e){ var x = new Error('photo ' + code + (e && e.message ? ': ' + e.message : '')); x.code = code; return x; }
  function within(p, ms, code){ return new Promise(function(ok, no){ var t = setTimeout(function(){ no(fail(code, { message:'timeout' })); }, ms); p.then(function(v){ clearTimeout(t); ok(v); }, function(e){ clearTimeout(t); no(e && e.code && typeof e.code === 'string' ? e : fail(code, e)); }); }); }
  function isHeic(u8){ if (!u8 || u8.length < 12) return false; var s = String.fromCharCode.apply(null, u8.subarray(4, Math.min(u8.length, 32))); return s.slice(0, 4) === 'ftyp' && (/^(heic|heix|heim|heis|hevc|hevx)/.test(s.slice(4)) || (/^(mif1|msf1)/.test(s.slice(4)) && /hei[cxms]/.test(s.slice(8)))); }
  function native(b){ return root.createImageBitmap ? root.createImageBitmap(b).then(function(m){ if (m.close) m.close(); return true; }, function(){ return false; }) : Promise.resolve(false); }
  function load(){ if (lib) return lib; lib = new Promise(function(ok, no){ var s = document.createElement('script'); s.src = LIB; s.integrity = SRI; s.crossOrigin = 'anonymous'; s.onload = function(){ root.HeicTo ? ok(root.HeicTo) : no(fail('decoder')); }; s.onerror = function(){ no(fail('decoder')); }; document.head.appendChild(s); }); lib.catch(function(){ lib = null; }); return lib; }
  function ready(file){
    return within(file.arrayBuffer ? file.arrayBuffer() : new Response(file).arrayBuffer(), 30000, 'read').then(function(buf){
      if (!buf.byteLength) throw fail('read');
      if (!isHeic(new Uint8Array(buf, 0, Math.min(32, buf.byteLength)))) return new Blob([buf], { type: file.type || 'image/jpeg' });
      var b = new Blob([buf], { type:'image/heic' });
      return native(b).then(function(can){ if (can) return b;
        return within(load(), 60000, 'decoder').then(function(H){ return within(Promise.resolve(H({ blob:b, type:'image/jpeg', quality:.9 })), 60000, 'heic'); }); });
    });
  }
  root.kmPhotoReady = ready; root.kmPhotoIsHeic = isHeic;
})(typeof window === 'undefined' ? globalThis : window);
