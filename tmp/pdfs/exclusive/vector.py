from plates import *
from collections import Counter
from functools import lru_cache
dxy={'63':[3,1],'74':[-4,2],'84A':[-3,1],'84C':[1,2],'99':[-1,0],'113':[-1,1],'152':[-5,1],'192':[-3,-7],'197':[10,0]}
@lru_cache(maxsize=None)
def lines(key):
    cache=D/(key+'-lines.json')
    if cache.exists():return json.loads(cache.read_text())
    p,w,h,x,y,s=get(key)
    dx,dy=dxy[key]
    result=[]
    for d in p.get_cdrawings():
        col=d.get('color')
        if not col or col[0]>.65:continue
        for op,*data in d['items']:
            if op=='l':a,b=data
            elif op in ('qu','re'):
                rect=m.Quad(data[0]).rect if op=='qu' else m.Rect(data[0])
                a,b=rect.tl,rect.br
            else:continue
            a,b=[pdf.Point(v)*p.rotation_matrix for v in (a,b)]
            l,t,r,u=sorted([round((pt.x-x)/s)-dx for pt in [a,b]])+ sorted([round((pt.y-y)/s)-dy for pt in [a,b]])
            l,t,r,u=l,r,t,u
            if r<-100 or l>w+100 or u<-100 or t>h+100:continue
            if op!='l' or l==r:
                if u-t>85:
                    for v in set([l,r]):result.append((0,v,t,u,round(col[0],2)))
            if op!='l' or t==u:
                if r-l>85:
                    for v in set([t,u]):result.append((1,v,l,r,round(col[0],2)))
    data=sorted(set(result))
    cache.write_text(json.dumps(data))
    return data
def sec(k,axis,place,low=0,high=50000,length=300):
    return sorted(set([at for ax,at,l,r,c in lines(k) if axis==ax and l<=place<=r and low<=at<=high and r-l>=length]))
def runs(k,axis,begin,end,low,high,length):
    out=[(at,l,r) for ax,at,l,r,c in lines(k) if axis==ax and l<end and r>begin and low<=at<=high and r-l>=length]
    print(k,'xy'[axis],len(out),' '.join('%d:%d-%d'%item for item in out))
def nearest(k):
    ps = json.loads((D/'points.json').read_text('utf-8-sig'))[k]
    out=[]
    for i,(x,y) in enumerate(ps):
        a,b=ps[(i+1)%len(ps)]
        axis=int(y==b);value=[x,y][axis];l,r=sorted([[y,x][axis],[b,a][axis]])
        variants=sorted([(abs(at-value),-(min(r,j)-max(l,h)),at) for ax,at,h,j,c in lines(k) if ax==axis and min(r,j)-max(l,h)>max(65,(r-l)*.1) and abs(at-value)<120])
        if not variants:out.append((value,'NA'));continue
        if variants[0][0]>8:out.append((value,variants[0][2]))
    print(k, out)
if __name__=='__main__':
    for k in dxy:nearest(k)

