import cv2,numpy as np
from w4 import crop,two,G,poly
q={k:crop(k) for k in ('f1','t1','ft','t2')}; q['f2']=two()
# 부스러기를 지울 종이 구역(디저트, 식기, 주름은 건드리지 않음)
Q=1080/660
R={'f1':[[(60,420),(150,415),(150,490),(290,570),(385,618),(200,610),(110,590)],[(330,378),(600,362),(620,480),(560,600),(485,600),(508,520),(500,488),(380,408)]],'t1':[[(458,415),(600,405),(620,500),(600,640),(455,640)]]}
z=lambda L:[(x*.683,y*.683,r*.683) for x,y,r in L]   # 966 눈금
Z={'f1':z([(795,745,24),(601,887,11),(655,900,14),(198,496,13),(187,590,12),(268,740,11),(268,610,12),(550,873,12),(308,540,1)]),
   't1':z([(633,622,1),(166,503,15),(152,622,12),(631,620,13),(663,718,12),(171,735,12),(640,945,14),(658,957,14),(620,770,8),(255,433,10)])+[(453,495,9),(430,432,8),(425,641,9),(437,655,7),(116,353,10),(105,425,8)]}
for k,i in q.items():
    m=np.zeros((1080,1080),np.uint8); f=i.astype(np.float32); d=np.abs(f-G(f,14)).max(2)
    for p in R.get(k,[]): m|=((poly(np.array(p)*Q)>.5)&(d>10)).astype(np.uint8)
    n,l,s,_=cv2.connectedComponentsWithStats(m)
    m=cv2.dilate(m,np.ones((9,9)))
    for x,y,r in Z.get(k,[]): cv2.circle(m,(int(x*Q),int(y*Q)),int(r*Q),1,-1)
    # 뚜껑의 작은 점
    g=i.min(2); bh=cv2.morphologyEx(g,cv2.MORPH_BLACKHAT,np.ones((13,13))); b=((bh>14)&(G(f,9).min(2)>135)).astype(np.uint8); b[300:]=0
    n,l,s,_=cv2.connectedComponentsWithStats(b)
    for j in range(1,n):
        if s[j,2]<16 and s[j,3]<16: m|=cv2.dilate((l==j).astype(np.uint8),np.ones((7,7)))
    f=cv2.inpaint(i,m*255,5,cv2.INPAINT_TELEA).astype(np.float32); f+=(m[...,None]*np.random.default_rng(1).normal(0,2.2,f.shape))
    # 색: 뚜껑이 다섯 장에서 같은 흰색이 되게, 종이는 조금 밝게
    x=f/255; w=np.percentile(f[20:250,250:850].reshape(-1,3),70,0)/255; x=x/w*.92
    if k in('ft','f2'):   # 뚜껑에 비친 노란빛
        lum=x.mean(2,keepdims=True); sat=(x.max(2)-x.min(2))/(x.max(2)+1e-3); a=G((np.clip((.30-sat)/.1,0,1)*np.clip((lum[...,0]-.55)/.15,0,1)).astype(np.float32),2)[...,None]*.75; x=x*(1-a)+(lum*np.array([1.0,1.0,1.003]))*a
    t=.86; x=np.where(x>t,t+(1-t)*(1-np.exp(-(x-t)/(1-t))),x); x=np.clip(x,0,1)**.80
    p=x[560:900]; 
    L=G(x.mean(2).astype(np.float32),30)[...,None]; x=x*(1+.10*np.clip(.55-L,0,1)/.55)   # 어두운 곳만 살짝
    x=(x-.5)*1.05+.51; o=(np.clip(x,0,1)*255).astype(np.uint8); hs=cv2.cvtColor(o,cv2.COLOR_BGR2HSV).astype(np.float32); hs[...,1]*=1.04; o=cv2.cvtColor(hs.clip(0,255).astype(np.uint8),cv2.COLOR_HSV2BGR)
    o=cv2.addWeighted(o,1.35,G(o,1.6),-.35,0); cv2.imwrite(f'N_{k}.png',o)
I=[cv2.resize(cv2.imread(f'N_{k}.png'),(660,660),interpolation=cv2.INTER_AREA) for k in ('f1','t1','f2','ft','t2')]+[np.full((660,660,3),255,np.uint8)]
cv2.imwrite('b.png',np.vstack([np.hstack(I[:3]),np.hstack(I[3:])]))
# 낱개 포장: 봉투를 연 실제 사진(10067)을 가까이 자르고 티만 지운다
s=1140/900; x,y,n=[int(v*s) for v in (146,74,580)]; i=cv2.imread('10067.png')[880+y:880+y+n,380+x:380+x+n]; i=cv2.resize(i,(1080,1080),interpolation=cv2.INTER_CUBIC); m=np.zeros((1080,1080),np.uint8)
for a,b,r in [(337,534,9),(475,671,9),(605,353,9),(528,383,9),(196,183,6),(157,226,7),(362,703,1)]: cv2.circle(m,(int((a-146)*1080/580),int((b-74)*1080/580)),int(r*1.86),255,-1)
f=cv2.inpaint(i,m,5,cv2.INPAINT_TELEA).astype(np.float32)/255; t=.88; f=f*1.04; f=np.where(f>t,t+(1-t)*(1-np.exp(-(f-t)/(1-t))),f)**.86; f=f*np.array([1.03,1,.985]); f=(f-.5)*1.05+.51
o=(f.clip(0,1)*255).astype(np.uint8); o=cv2.addWeighted(o,1.3,G(o,1.5),-.3,0); cv2.imwrite('N_bag.png',o)
I=[cv2.resize(cv2.imread(f'N_{k}.png'),(660,660),interpolation=cv2.INTER_AREA) for k in ('f1','t1','f2','ft','t2','bag')]
cv2.imwrite('b.png',np.vstack([np.hstack(I[:3]),np.hstack(I[3:])]))
