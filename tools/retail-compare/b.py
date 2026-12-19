from load import *
import json
Y4={b:sells(glob.glob(W+f'02_판매자료_2026/1.1~11.4.{FN[b]}.csv')[0]) for b in BR}
P=prices()
# 같은 코드/이름 → 판매행
def q(T,b,c,n):
    return sum(y['q'] for y in T[b].get(c,[]) if c or y['name']==n)
rows=[]
for p in P:
    if 'TEST' in p['name'].split() or p['name'].endswith('- ITEM'):continue
    rec={};wk={}
    for b in BR:
        w=q(WK,b,p['code'],p['name']);a=q(YR,b,p['code'],p['name']);o=q(Y4,b,p['code'],p['name'])
        wk[b]=w;rec[b]=max(0,a-o)+w
    if any(rec.values()):rows.append(dict(p,wk=wk,rec=rec))
# 가격표에 없는 코드
known={p['code'] for p in P}
miss={}
for b in BR:
    for c,v in WK[b].items():
        for y in v:
            if c and c not in known and y['dep'] in FR and y['q']:miss.setdefault((c,y['name']),{})[b]=(y['q'],round(y['s']/y['q'],2))
json.dump(rows,open('rp/rows.json','w',encoding='utf8'),ensure_ascii=False)
if __name__=='__main__':
    print(len(rows),'missing',miss)
    for nm,f,b in(('LO1218','C:/Users/speci/OneDrive/Desktop/LASOLAS121826.csv','LO'),('HW1215',R+'12.15.hollywood.productlist.csv','HW')):
        m={(cl(x[0]),cl(x[2])):num(x[3]) for x in rd(f)[1:] if len(x)>3}
        d=[(p['name'],p['p'][b],m[(p['code'],p['name'])]) for p in P if (p['code'],p['name']) in m and abs(m[(p['code'],p['name'])]-p['p'][b])>.001]
        dd=sum(1 for p in P if (p['code'],p['name']) in m and abs(m[(p['code'],p['name'])]-p['price'])>.001)
        print(nm,'both',sum((p['code'],p['name']) in m for p in P),'diff vs branch',len(d),'vs base',dd,d[:15])
        print({k:v for k,v in m.items() if k[0] in {c for c,_ in miss}})
    for r in sorted(rows,key=lambda r:(r['f'],r['name'])):
        print(r['code'][-8:],'|',r['name'],'|',r['cat'][:5],'|',' '.join(f"{b}{r['p'][b]:g}x{r['rec'][b]:g}" for b in BR if r['rec'][b]))
