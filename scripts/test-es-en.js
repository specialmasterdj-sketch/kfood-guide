// 🌐 스페인어 요청 밑 영어 번역 (2026-12-24)
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const mk=(LANG,store)=>{ const c={window:{},LANG,localStorage:{getItem:()=>store||null,setItem(){}},setTimeout(){},console}; vm.createContext(c); vm.runInContext(rd('km-es-en.js'),c); return c.window.KMEsEn; };
const K=mk('ko');
for(const s of ['Las olas necesita bolsas para basura de 45 gallons de emergency','Guantes de todos los tamaños','bolsas para basura','Need guantes grandes']) assert(K.ask(K.clean(s)),s);
for(const s of ['Las olas needs filter for bbq oil cleaning (1/2)','we dont have stock?','라스올라스 장갑','x3','See photo','']) assert(!K.ask(K.clean(s)),s);
assert.strictEqual(K.clean('🙋 bolsas  grandes (1/2)'),'bolsas grandes');
assert.strictEqual(K.read([[['Trash ','x'],['bags','y']],null,'es'],'Bolsas'),'Trash bags');
assert.strictEqual(K.read([[['Napa']],null,'es'],'napa'),''); assert.strictEqual(K.read([[['Gloves']],null,'en'],'gloves'),''); assert.strictEqual(K.read(null,'a'),null);
assert.strictEqual(K.read([[['LASOLAS needs trash bags']],null,'es'],'Las olas necesita bolsas'),'Las Olas needs trash bags');
const st=JSON.stringify({'bolsas grandes':'big <b>bags'});
assert(/🌐 big &#60;b&#62;bags/.test(mk('en',st).line('bolsas grandes'))); assert(/display:none/.test(mk('ko').line('bolsas grandes'))); assert.strictEqual(mk('es',st).line('bolsas grandes'),'');
const h=rd('dispatch-lasolas.html'); assert(h.indexOf('km-es-en.js')<h.indexOf('km-truck.js?')&&h.indexOf('km-es-en.js')>0); assert(/KMEsEn\.line\(m\.text\)/.test(h)); assert.strictEqual((rd('km-truck.js').match(/nme\(x\) \+/g)||[]).length,2);
assert(/LO, 'LASOLAS'/.test(rd('km-es-en.js'))); { const LO=vm.runInNewContext(/var LO = (\/.*?\/ig);/.exec(rd('km-es-en.js'))[1]); for(const s of ['Las olas necesita','Is olas necesita','la olas necesita','ls olas necesita','LasOlas necesita','olas necesita']) assert.strictEqual(s.replace(LO,'LASOLAS').trim(),'LASOLAS necesita',s); assert.strictEqual('bolsas y colas'.replace(LO,'X'),'bolsas y colas'); assert.strictEqual('para las olas'.replace(LO,'LASOLAS'),'para LASOLAS'); }
{ const c=rd('chat.html'); assert(c.includes('KMEsEn.line(localizedText)')&&c.includes('KMEsEn.line(r.text)')&&c.includes('km-es-en.js?v=')); }
for(const s of ['ya lo hice jefe','No hay pollo','Listo','todo limpio']) assert(K.ask(s),s);
for(const s of ['Thanks Daniel, got it','The freezer is ok','오늘 완료 pan']) assert(!K.ask(s),s);
console.log('✅ 스페인어 → 영어 같이 보기 통과');
