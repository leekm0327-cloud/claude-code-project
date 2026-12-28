import cv2,numpy as np
from w3 import crop,C
C['t1']=('10050',46,82,546)
G=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
def poly(p,sh=(1080,1080),b=0):
    m=np.zeros(sh,np.uint8); cv2.fillPoly(m,[np.int32(np.array(p)*16)],255,cv2.LINE_AA,4); m=m.astype(np.float32)/255; return G(m,b) if b else m
def tex(h,w):
    t=crop('t1').astype(np.float32)[700:890,745:925]; t-=G(t,5); t=np.clip(t,-9,9)   # 종이 결의 주파수만 빌려 반복 무늬가 생기지 않게
    F=np.abs(np.fft.fft2(t.mean(2)*np.outer(np.hanning(190),np.hanning(180))*1.9)); F=np.fft.fftshift(F); F=cv2.resize(G(F.astype(np.float32),2),(w,h)); F=np.fft.ifftshift(F)
    n=np.real(np.fft.ifft2(np.fft.fft2(np.random.default_rng(3).normal(size=(h,w)))*F)); n*=t.mean(2).std()/n.std(); return np.repeat(n[...,None],3,2).astype(np.float32)
def two():
    i=crop('ft').astype(np.float32); o=i.copy()
    # 1. 타르트와 그 그림자가 있던 자리를 같은 사진의 종이 색으로 메운다
    tart=poly([(45,520),(100,505),(150,470),(165,425),(230,425),(255,382),(330,378),(400,405),(480,410),(530,445),(560,500),(577,470),(615,468),(655,985),(620,955),(560,925),(440,960),(400,950),(300,925),(190,905),(130,850),(75,800),(45,740)])
    unk=tart.copy(); unk[:462,:]=1; unk[455:1000,590:930]=1; unk[952:]=1; unk[:,:62]=np.maximum(unk[:,:62],0)
    s=cv2.resize(i,(135,135),interpolation=cv2.INTER_AREA); u=(cv2.resize(unk,(135,135),interpolation=cv2.INTER_AREA)>.02).astype(np.uint8)*255
    low=cv2.inpaint(s.astype(np.uint8),u,12,cv2.INPAINT_TELEA).astype(np.float32); low=np.where(u[...,None]>0,G(low,5),low); low=cv2.resize(G(low,1),(1080,1080),interpolation=cv2.INTER_CUBIC)
    a=G(cv2.dilate(tart,np.ones((5,5))),3)[...,None]; 
    # 왼쪽 빈 자리의 잔주름은 10053에 실제로 찍힌 종이에서 가져온다
    p=crop('f1')[560:900,60:270]; d=np.abs(p.astype(np.float32)-G(p.astype(np.float32),12)).max(2); p=cv2.inpaint(p,cv2.dilate((d>10).astype(np.uint8),np.ones((9,9)))*255,5,cv2.INPAINT_TELEA).astype(np.float32).mean(2)
    p=p/G(p,55); p=cv2.resize(p,(235,430),interpolation=cv2.INTER_CUBIC); D=np.ones((1080,1080),np.float32); w=np.zeros((1080,1080),np.float32); D[470:900,70:305]=p; w[620:875,90:285]=1; D=1+(D-1)*G(w,12)*1.5
    o=o*(1-a)+(low*D[...,None]*np.array([.97,1.0,1.03],np.float32)+tex(1080,1080)*.45)*a
    # 2. 가려졌던 포크의 목
    wood=i[424:458,530:840]; wh=cv2.getPerspectiveTransform(np.float32([(0,0),(310,0),(310,34),(0,34)]),np.float32([(215,374),(520,424),(520,462),(215,459)]))
    wd=cv2.warpPerspective(np.pad(wood,((30,30),(250,250),(0,0)),'reflect'),wh@np.float32([[1,0,-250],[0,1,-30],[0,0,1]]),(1080,1080),flags=cv2.INTER_CUBIC)
    neck=[(222,396),(250,384),(300,380),(345,384),(372,396),(400,409),(440,414),(570,419),(570,464),(440,462),(380,460),(330,461),(290,464),(250,464),(222,458)]
    t3=[(140,447),(185,434),(236,420),(236,436),(190,451),(140,462)]; t4=[(146,468),(190,457),(240,440),(262,464),(225,466),(190,472),(146,482)]
    f=np.maximum.reduce([poly(neck),poly(t3),poly(t4)]); sh=np.float32([[1,0,-2],[0,1,9]]); fs=G(cv2.warpAffine(f,sh,(1080,1080)),4)[...,None]
    lim=poly([(140,380),(535,380),(535,520),(140,520)])[...,None]; keep=G(cv2.dilate(tart,np.ones((3,3))),1.2)[...,None]
    L=np.clip((np.arange(1080)-230)/270,0,1)[None,:,None]; wd=wd*(L+(1-L)*(i[395:420,205:235].reshape(-1,3).mean(0)/wood.reshape(-1,3).mean(0)*1.33))
    o=o*(1-.33*fs*lim*keep); f=(G(f,.9)*np.clip((562-np.arange(1080))/18,0,1)[None]*np.maximum(np.clip((np.arange(1080)-222)/30,0,1)[None],(np.arange(1080)>428)[:,None]))[...,None]*np.maximum(keep,poly([(470,405),(575,405),(575,470),(470,470)])[...,None]); edge=(f[...,0]-G(np.roll(f[...,0],-4,0),2)).clip(0,1)
    o=o*(1-f)+wd*.97*(1-.2*edge[...,None])*f
    # 3. 원본에서 잰 그림자를 두 휘낭시에 왼쪽에 같은 모양으로
    pap=i[830:890,560:585].reshape(-1,3).mean(0); dk=i[830:890,602:622].reshape(-1,3).mean(0); r=dk/pap; print('shadow',r)
    S=[(586,466),(640,466),(672,966),(655,966),(636,948),(618,880),(604,740)]
    cake=np.float32([(608,455),(850,455),(898,960),(655,975)])
    m=.86*G(poly(S),3.2)[...,None]; mk=G(cv2.dilate(tart,np.ones((3,3))),1.2)[...,None]; o=o*(1-m*mk*(1-r))
    # 4. 두 번째 휘낭시에: 다른 사진(10053)의 실제 휘낭시에를 같은 크기로
    q=crop('f1'); src=np.float32([(384,566),(812,836),(728,1006),(283,730)]); dx=-292
    dst=np.float32([(845,425),(893,955),(655,968),(600,425)])+np.float32([dx,0])
    H=cv2.getPerspectiveTransform(src,dst); c=cv2.warpPerspective(q,H,(1080,1080),flags=cv2.INTER_CUBIC).astype(np.float32)
    out=[(392,574),(560,672),(700,762),(797,824),(797,840),(776,890),(719,974),(710,983),(700,983),(560,905),(420,820),(296,738),(289,724),(320,660),(372,580),(380,572)]
    al=cv2.warpPerspective(poly(out,b=.8),H,(1080,1080),flags=cv2.INTER_LINEAR); al=np.clip((G(al,1.5)+G(np.random.default_rng(5).normal(size=al.shape).astype(np.float32),2.5)*1.1-.5)/.5,0,1); al=np.maximum(al,(cv2.erode(cv2.warpPerspective((poly(out)>.5).astype(np.uint8),H,(1080,1080)),np.ones((9,9)))>0))[...,None]
    m=G(poly(np.array([(586,466),(640,466),(664,950),(648,948),(632,934),(618,880),(604,740)])+[dx,0]),3.2)[...,None]; o=o*(1-.85*m*(1-r)*(1-poly([(0,0),(1080,0),(1080,464),(0,464)])[...,None]))
    b=G(cv2.warpAffine(al[...,0],np.float32([[1,0,0],[0,1,7]]),(1080,1080)),5)[...,None]; b[:466]=0; o=o*(1-.35*b)
    al[:]*=(1-f); al[:462]*=0; k=i[500:940,650:850].reshape(-1,3).mean(0)/c[500:940,650+dx:850+dx].reshape(-1,3).mean(0); print('gain',k)
    c=c*(1+(k-1)*.7); o=o*(1-al)+c*al
    return o.clip(0,255).astype(np.uint8)
if __name__=='__main__':
    o=two(); cv2.imwrite('q_f2.png',o)
