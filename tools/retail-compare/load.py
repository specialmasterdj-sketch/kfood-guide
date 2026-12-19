import csv,re,glob
W='C:/Users/speci/OneDrive/Desktop/99_기타/판매자료_넣는곳/'
R=W+'주간보고서/'
BR=['CS','HW','LO','MI','PP'];FN=dict(CS='coral',HW='hollywood',LO='lasolas',MI='miami',PP='pembroke')
def rd(f):
    for e in('utf-8-sig','cp1252'):
        try:return list(csv.reader(open(f,encoding=e,newline='')))
        except UnicodeDecodeError:pass
cl=lambda s:re.sub(r'^="?|"$','',s.strip()).strip()
num=lambda s:float(re.sub(r'[^0-9.\-]','',s) or 0)
def prices():
    out=[]
    for f in('produce','meat,seafood'):
        r=rd(R+f'12.14.전지점 상품리스트.{f}.csv')
        for x in r[1:]:
            x+=['']*(15-len(x));out.append(dict(code=cl(x[0]),cat=x[1],name=cl(x[2]),plu=cl(x[4]),price=num(x[3]),p={b:num(x[9+i]) for i,b in enumerate(BR)},f=f))
    return out
def sells(path):
    o={}
    for x in rd(path)[1:]:
        if len(x)<9 or not x[4].strip():continue
        o.setdefault(cl(x[3]),[]).append(dict(dep=x[0],cat=x[1],name=cl(x[4]),q=num(x[5]),s=num(x[7])))
    return o
WK={b:sells(R+f'{FN[b]}.12.7~12.13.selllist.csv') for b in BR}
YR={b:sells(glob.glob(W+f'02_판매자료_2026/1.1~12.7*{FN[b]}.csv')[0]) for b in BR}
FR=('PRODUCE','MEAT/SEAFOOD')
