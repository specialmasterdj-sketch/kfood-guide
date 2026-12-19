import sys;sys.path.insert(0,'rp')
from load import *
import json,re,datetime
from collections import Counter,defaultdict
D='C:/Users/speci/OneDrive/Desktop/'
rows=json.load(open('rp/rows.json',encoding='utf8'))
# 최신 가격: 라스올라스 12/18, 할리우드 12/15, 나머지 12/14
new={b:{(cl(x[0]),cl(x[2])):num(x[3]) for x in rd(f)[1:] if len(x)>3 and cl(x[0])} for b,f in (('LO',D+'LASOLAS121826.csv'),('HW',R+'12.15.hollywood.productlist.csv'))}
AS=dict(LO='12/18',HW='12/15',CS='12/14',MI='12/14',PP='12/14')
typ={}
for x in rd(D+'99_기타/velapos.products/11.04.2026.price.pembroke.csv')[1:]:
    if len(x)>8:
        c=cl(x[0]);typ.setdefault((c,cl(x[2])),x[8]);typ.setdefault(cl(x[2]),x[8])
        if x[8]=='WEIGHT':typ[cl(x[2])]='WEIGHT'
# 저울 바코드 20PPPP… → PLU PPPP 행
P=prices();byc={p['code']:p for p in P if p['code']}
def miss():
    g=defaultdict(dict)
    for b in BR:
        for c,v in WK[b].items():
            for y in v:
                if c and c not in byc and y['dep'] in FR and y['q']>0:g[(c,y['name'])][b]=y['q']
    out=[]
    for (c,n),w in g.items():
        m=re.match(r'20(\d{4})\d',c);q=byc.get(m[1].lstrip('0')) if m else None
        out.append((c,n,w,q))
    return out
if '-m' in sys.argv:
    for c,n,w,q in miss():print(c,n,w,'→',q and (q['code'],q['name'],q['p']))
for c,n,w,q in miss():
    if not q or not (set(re.findall(r'[A-Z]{4,}',n.upper()))&set(re.findall(r'[A-Z]{4,}',q['name'].upper()))):
        q=next((p for p in P if p['name']==n and p['code'] and any(p['p'].values())),None)
    av={}
    if not n.upper().endswith('LB') or '1LB' in n or '3LB' in n:
        if re.search(r'\dLB|PCS|STRAWB|CAULIF|/ EA',n):av={b:round(y['s']/y['q'],2) for b in w for y in WK[b][c] if y['name']==n and y['q']}
    if av:q=dict(code='',cat='VEGET',name=n,plu='',price=0,p=dict.fromkeys(BR,0)|av,f='produce' if 'SQUID' not in n else 'ms')
    if av and 'SQUID' in n:q['cat']='SEAFOOD'
    if q: 
        rows.append(dict(q,name=n,code=c if av else q['code'],wk={b:w.get(b,0) for b in BR},rec={b:w.get(b,0) for b in BR},alias=q['name']))
C=[]
for l in open('rp/concepts.txt',encoding='utf8'):
    k,ko,en,es,*rx=l.rstrip('\n').split('|');C.append((k,ko,en,es,re.compile('|'.join(rx))))
def kind(r):
    n=r['name']
    if r['f']=='produce':return 'M' if n.startswith('CHICKEN') else 'P'
    return 'S' if r['cat'].startswith('SEAFOOD') else 'M'
SIZE=re.compile(r'(?<![/\d])(\d+(?:\.\d+)?) ?(LBS?|OZ|G|KG|ML|PCS?|P|CT|DZ|PKS)\b(?!&)')
def unit(r):
    n=r['name'].upper()
    if re.search(r'BOX',n):return 'box'
    m=SIZE.search(n)
    if m:
        u={'LBS':'lb','LB':'lb','PC':'pc','PCS':'pc','P':'pc','PKS':'pc','CT':'pc'}.get(m[2],m[2].lower());z=f'{m[1]}{u}'
        return {'454g':'1lb','1pc':'ea'}.get(z,z)
    if re.search(r'LB\b',n):return 'lb'
    if re.search(r'EA\b|EACH|BUNDLE',n):return 'ea'
    if re.search(r'PK\b|PACK|/BAG|/ BAG',n):return 'pk'
    if r['f']!='produce':return 'lb'
    t=typ.get((r['code'],r['name'])) or typ.get(r['name'])
    if t=='WEIGHT':return 'lb'
    if t=='SINGLE' and r['f']=='produce':return 'ea'
    # 실제 영수: 평균=목록이면 개당, 아니면 무게
    z=[]
    for b in BR:
        for y in WK[b].get(r['code'],[]) if r['code'] else []:
            if y['q']>=2 and r['p'][b]:z.append(abs(y['s']/y['q']/r['p'][b]-1)<.03)
    if z:return 'ea' if sum(z)*2>len(z) else 'lb'
    return 'lb' if r['f']!='produce' else 'ea'
def price(r,b):
    return (0 if r.get('cat')=='VEGET' else new.get(b,{}).get((r['code'],r.get('alias',r['name'])),0)) or r['p'][b]
fam=lambda u:u if u in('lb','box') else 'pk'
def comp(u,m):
    return u==m or (fam(u)==fam(m)=='pk' and (u in('ea','pk') or m in('ea','pk')))
NZ=lambda n:' '.join(sorted(w.rstrip('S') for w in re.sub(r'\(.*?\)|/.*$|[^A-Z ]',' ',n.upper()).split() if w not in('FRESH','LB','EA','PK','PER','AAA','THE','OF','G','OZ','PC','P','CT')))
G={};un=[];seen=set()
for r in rows:
    n=r['name'].upper();k=kind(r)
    if r['cat'] in('DAIRY (F)','TAX PROD (F)','SLICED FRUIT','') and not re.search('EGG|DRAGON|TANGER|LYCH',n):continue
    c=next((i for i,x in enumerate(C) if x[0]==k and x[4].search(n)),None)
    key=c if c is not None else (k,re.sub(r'\W+',' ',n).strip())
    g=G.setdefault(key,[]);
    for b in BR:
        p=price(r,b);q=r['rec'][b]
        if q>0 and p>0.05 and not any(z['b']==b and z['c']==r['code'] and z['n']==r['name'] for z in g):
            g.append(dict(b=b,c=r['code'],n=r['name'],p=round(p,2),u=unit(r),q=q,w=r['wk'][b]))
items=[]
for key,g in G.items():
    if not g:continue
    us=defaultdict(set);uq=Counter()
    for z in g:us[z['u']].add(z['b']);uq[z['u']]+=z['q']
    main=max(us,key=lambda u:(len({z['b'] for z in g if comp(z['u'],u)}),len(us[u]),uq[u]))
    cell={}
    for b in BR:
        z=[x for x in g if x['b']==b]
        if z:
            z.sort(key=lambda x:(not comp(x['u'],main),-x['w'],-x['q']));
            # 기준 단위 안에서 최근 많이 팔린 코드
            cell[b]=[[x['p'],x['u'],x['c'],x['n'],1 if comp(x['u'],main) else 0] for x in z]
    if isinstance(key,int):k,ko,en,es,_=C[key]
    else:k=key[0];ko=en=es=max(g,key=lambda z:z['q'])['n'].title()
    items.append(dict(k=k,ko=ko,en=en,es=es,u=main,s=cell,m=1 if isinstance(key,int) else 0,a=int(len({NZ(c[0][3]) for c in cell.values() if c[0][4]})>1),q=round(sum(z['q'] for z in g))))
items=[i for i in items if not re.match(r'(Av|Avacado|Tax|Almond Non|Queso|Daikon)$',i['en']) and 'Queso' not in i['en']]
items.sort(key=lambda i:(-len(i['s']),-i['q']))
json.dump(dict(as_of=AS,items=items),open('rp/retail.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
import os
PH='''목살 샤브샤브=pk021;LA갈비=bf029;양념 소불고기=-;목살 불고기감=-;양념 돼지불고기=-;스페어립=pk033;돼지 국거리=pk027;목살 스테이크=pk020;베이비백립=pk006;척플랩=bf022;목살=pk020;티본 스테이크=-;양념 LA갈비=-;돼지 귀=m_pig_ear;소고기 다짐육=bf037;갈비살=bf036;돼지 다짐육=pk029;소고기 국거리·스튜=bf038;갈비탕용 뼈=bf030;LA갈비 (생·빨강)=bf029;목살 갈비=-;우설 슬라이스=-;토란 (작은)=taro_small;상추 (적상추·상추)=let_red;갓 (가이초이)=gai_choy_big;토란 (큰)=-;사과 (기타)=-;파프리카 (빨강)=pep_red;포도 (빨강 씨없는)=grape_red;블루베리=blueberry;포도 (혼합)=pr127;딸기=strawberry;파슬리=parsley_curly;그린빈=green_bean;선인장 열매=cactus_red;에이초이=a_choy;석류=pr140;참외 (한국)=pr004;병어 (골든 폼파노)=sf031;버터피시=s_butterfish;어묵 (수제)=sf126;그린홍합=-;마사고 (주황)=sf095;던지니스 크랩 (산 것)=sf125;갑오징어 (통)=sf008;살아 있는 광어=sf016;콩나물 (무게)=sprout_soy;콩나물 (유기농 680g)=sprout_soy;레몬그라스=lemongrass;꽃등심 불고기감=bf010;꽃등심 샤브샤브=bf011;꽃등심 스테이크=bf013;차돌박이=bf014;삼겹살 샤브샤브=pk018;삼겹살 (칼집·꽃)=pk014;삼겹살 (얇은 0.5cm)=pk015;삼겹살 (벌집)=pk013;삼겹살 (콤보)=pk026;삼겹살 (반 썬 것)=pk016;삼겹살 (통 4cm)=pk017;삼겹살 (대패)=pk018;삼겹살 (두꺼운 1cm)=pk015;삼겹살 (기본)=pk015;양념 삼겹살=-;오이 (미니·페르시안)=cuc_persian;백설 버섯 (긴 흰)=-;타이고추 (초록)=-;연어 (스시용 AAA)=sf109;연어 머리=sf115;풋고추 (한국)=pep_korean;고구마 (한국)=-;대파 (큰 파)=negi;작은 가지=-;가지 (팬시)=egg_chinese;타이 가지=-;골드키위 1lb=kiwi_gold;파프리카 3개 묶음=pep_rainbow;용과 (빨강)=dragon_red;바나나 (초록)=banana_green;표고버섯 (건)=-;양파 (흰)=onion_white;파파야 (초록)=papaya_green;파프리카 (주황)=pep_orange;베이비벨라 8oz=mush_crimini;계란 (갈색 케이지프리 12개)=egg_brown;목이버섯 (건)=-;래디시=radish_red;부나시메지 (유기농)=mush_brown_beech;부나피 (유기농)=mush_white_beech;동과 (썬 것)=winter_melon;털호박=sq_fuzzy;칼라바사=-;닭다리살=m_ck_thigh_bs;닭가슴살 샤브샤브=-;부채살 샤브샤브=bf021;부채살 스테이크=bf020;업진살 샤브샤브=bf018;홍두깨살=bf009;감자 (빨간)=pot_red;캄파리 토마토=tom_campari;노루궁뎅이버섯=mush_lions_mane;등심 돈까스감=pk023;등심 슬라이스=pk023;다진 마늘=garlic_minced;할라피뇨 (빨강)=-;오징어 손질 1lb=sf002;호두 1lb (다이아몬드)=walnut;코코넛워터=-;애호박 (한국)=-;플랜틴 (하와이안)=plantain_burro;갑오징어 (손질)=sf001;슈가스냅피=sugar_snap;치어스 토마토=-;포멜로 (초록)=pomelo;닭날개 (파티윙)=pt016;생새우 21/25 2lb=sf081;여주 (인도)=-;참치 사쿠 (타워 AAA)=s_tuna_saku;깐 토란=-;강황 (생)=turmeric;사과 (무게)=-;쪽파·파=scallion'''
USE={x.split('=')[1] for x in PH.split(';')}
KF={}
for f in ('produce','beef','pork','poultry','seafood'):
    for x in json.load(open(f'wt9/key-fresh-cat/{f}.json',encoding='utf8'))['items']:
        u=x.get('img') or ''
        if u.startswith('data:'):
            import base64;f2=f"fresh-price-img/kf_{x['id']}.jpg";KF[x['id']]=f2
            if x['id'] in USE:open('wt9/'+f2,'wb').write(base64.b64decode(u.split(',')[1]))
        elif u:KF[x['id']]=u
PHM=dict(x.split('=') for x in PH.split(';'))
NOCOST='골드키위 1lb;표고버섯 (건);파프리카 (주황);풋고추 (한국);백설 버섯 (긴 흰);콩나물 (무게);콩나물 (유기농 680g);노루궁뎅이버섯;오이 (미니·페르시안);치어스 토마토;래디시;연어 (스시용 AAA);애호박 (한국);다진 마늘;생새우 21/25 2lb;생새우 16/20 2lb;아기 문어;오징어 손질 1lb;작은 가지;가지 (팬시);갈비탕용 뼈;포도 (혼합);대파 (큰 파);코코넛워터;감자 (빨간);플랜틴 (하와이안);무 (한국무);닭가슴살 샤브샤브'.split(';')
kos={i['ko'] for i in items};print('사진지정 이름없음',[k for k in PHM if k not in kos],[k for k in NOCOST if k not in kos])
for i in items:
    v=PHM.get(i['ko'])
    if v:
        i['i']='' if v=='-' else ('./'+KF[v].lstrip('./') if v in KF else f'./fresh-price-img/{v}.jpg')
        if i['i'] and not os.path.exists('wt9/'+i['i'].split('?')[0]):print('파일없음',i['ko'],i['i'][:80])
    if i['ko'] in NOCOST:i['x']=1
out=[{k:v for k,v in i.items() if k!='q'} for i in items]
open('wt9/fresh-retail.js','w',encoding='utf8',newline='\n').write('// 지점별 소비자 판매가 (POS 상품목록 + 실제 판매된 코드). 만든 방법: 이름이 같은 품목끼리 묶음, 코드는 지점마다 다름.\n//   s[지점] = [가격, 단위, 코드, POS 이름, 비교가능 1/0] 목록, 첫 줄이 그 지점의 대표 가격. 순서 = 많이 팔린 순.\nwindow.FR_DATA='+json.dumps(dict(dates=AS,items=out),ensure_ascii=False,separators=(',',':'))+';\n')
if __name__=='__main__':
    print(len(items),Counter((i['k'],len([1 for c in i['s'].values() if c[0][4]])) for i in items))
    unused=[C[i][1] for i in range(len(C)) if i not in G];print('unused',unused)
    if '-v' in sys.argv:
        for i in items:
            print(i['k'],i['ko'],f"[{i['u']}]",' '.join(b+':'+'/'.join(f"{z[0]:g}{'' if z[4] else '('+z[1]+')'}" for z in i['s'].get(b,[])) for b in BR if b in i['s']),'' if i['m'] else '*', '{'+'; '.join(sorted({z[3] for c in i['s'].values() for z in c}))[:150]+'}' if i['m'] else '')
