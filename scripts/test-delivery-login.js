// 📱 아이폰 로그인: 구글 팝업 창을 기다리지 않는다 · 휴대폰은 계속 기억 (2026-12-28 사장님)
const fs=require('fs'),path=require('path'),assert=require('assert'),rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
for(const f of ['fb-auth-fetch.js','auth-gate.js','auth.html']){ const s=rd(f); assert(/initializeAuth\(a, \{ persistence: __ls \? \[browserLocalPersistence\] : \[indexedDBLocalPersistence, browserLocalPersistence\] \}\)/.test(s),f); assert(!/const auth = getAuth\(app\)/.test(s),f+' getAuth 로 시작하면 아이폰이 최대 60초 멈춘다'); }
const re=/\((\/iPhone\|iPod\/)\.test\(navigator\.userAgent\) \|\| (\/Android\.\*Mobile\/)\.test\(navigator\.userAgent\)\)/;
for(const f of ['auth-gate.js','auth.html']) assert(re.test(rd(f)),f+' 휴대폰은 기억');
const s=rd('auth-gate.js'), i=s.indexOf('var IDLE_MS = '), e=s.slice(i+14,s.indexOf(';',i)); const idle=ua=>new Function('navigator','return '+e)({userAgent:ua});
assert.equal(idle('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'),Infinity); assert.equal(idle('Mozilla/5.0 (Linux; Android 14; SM-S928U) Chrome/130 Mobile Safari'),Infinity); assert.equal(idle('Mozilla/5.0 (Windows NT 10.0)'),259200000); assert.equal(idle('Mozilla/5.0 (Linux; Android 13; SM-X200) Chrome/130 Safari'),259200000);
console.log('🎉 전부 통과');
