import cv2,numpy as np
from w2 import W
from w3 import C
s=open('w5.py').read(); i0=s.index("# 낱개 포장"); s=s[:i0]
s=s.replace("cv2.imwrite(f'N_{k}.png',o)","E[k]=(f_clean,w)").replace("    # 색:","    f_clean=f.copy()\n    # 색:"); E={}; exec(s[:s.index("I=[cv2")] if "I=[cv2" in s else s)
BG=np.array([27,37,32],np.float32); OY={'f1':-10,'t1':135,'f2':0,'ft':0,'t2':-75}; S0=1180
TC=(int(300+410/660*1180),int(715+567/660*1180))
def dots(i,lim):
    g=i.min(2); bh=cv2.morphologyEx(g,cv2.MORPH_BLACKHAT,np.ones((13,13))); b=((bh>11)&(G(i.astype(np.float32),9).min(2)>135)).astype(np.uint8); b[lim:]=0; m=np.zeros_like(b)
    n,l,s,_=cv2.connectedComponentsWithStats(b)
    for j in range(1,n):
        if s[j,2]<16 and s[j,3]<16: m|=cv2.dilate((l==j).astype(np.uint8),np.ones((7,7)))
    return cv2.inpaint(i,m*255,5,cv2.INPAINT_TELEA)
def wide(k):
    n,x,y,z=C['ft' if k=='f2' else k]; q=1100/660; X,Y,S=int(340+x*q),int(680+y*q),int(z*q); i=W(n).astype(np.float32); f,w=E[k]
    c=cv2.resize(f.clip(0,255).astype(np.float32),(S,S),interpolation=cv2.INTER_AREA); H=min(S,2000-Y); m=np.zeros((S,S),np.float32); m[14:-14,14:-14]=1; m=G(m,5)[...,None]; i[Y:Y+H,X:X+S]=i[Y:Y+H,X:X+S]*(1-m[:H])+c[:H]*m[:H]
    a=np.load(f'A_{n}.npy').astype(np.float32); X0,Y0=240+60,600+OY[k]
    if n=='10049r':
        q=i[880:1010,1330:1460]; a[880:1010,1330:1460]*=1-cv2.dilate(((q.mean(2)<120)&(q.max(2)-q.min(2)<22)).astype(np.float32),np.ones((5,5)))
    if k=='t1': i=i.clip(0,255).astype(np.uint8); mm=np.zeros(i.shape[:2],np.uint8); cv2.circle(mm,TC,24,255,-1); i=cv2.inpaint(i,mm,5,cv2.INPAINT_TELEA).astype(np.float32)
    i=i[Y0:Y0+S0,X0:X0+S0]; a=a[Y0:Y0+S0,X0:X0+S0]; i=dots(i.clip(0,255).astype(np.uint8),int(S0*.33)).astype(np.float32)
    x=i/255/w*.92
    if k in('ft','f2'):
        lum=x.mean(2,keepdims=True); sat=(x.max(2)-x.min(2))/(x.max(2)+1e-3); t=G((np.clip((.30-sat)/.1,0,1)*np.clip((lum[...,0]-.55)/.15,0,1)).astype(np.float32),2)[...,None]*.75; x=x*(1-t)+lum*t
    t=.86; x=np.where(x>t,t+(1-t)*(1-np.exp(-(x-t)/(1-t))),x); x=np.clip(x,0,1)**.80; x=(x-.5)*1.05+.51
    x=x.astype(np.float32); u=G(x,1.6); x=x*1.35-u*.35; hs=cv2.cvtColor(x.clip(0,1),cv2.COLOR_BGR2HSV); hs[...,1]*=1.04; x=cv2.cvtColor(hs,cv2.COLOR_HSV2BGR)
    # 바닥: 실제 바닥의 밝기 흐름과 결만 남기고 먹색으로
    fl=i.mean(2); ok=((a<.02)&(fl>8)).astype(np.float32); den=G(ok,28)+1e-3; lo=G(fl*ok,28)/den; m0=(fl*ok).sum()/ok.sum(); r=np.where(den>.03,lo/m0,1); gr=np.where(ok>0,(fl-G(fl,3))/m0,0)
    b=BG/255*(.55+.45*np.clip(r,.4,1.3)+.22*np.clip(gr,-.4,.4))[...,None]
    a=np.clip((a-.25)/.75,0,1)[...,None]; o=x*a+b*(1-a); return cv2.resize((o.clip(0,1)*255).astype(np.uint8),(1080,1080),interpolation=cv2.INTER_AREA)
if __name__=='__main__':
    for k in ('f1','t1','f2','ft','t2'): cv2.imwrite(f'M_{k}.png',wide(k))
    I=[cv2.resize(cv2.imread(f'M_{k}.png'),(660,660),interpolation=cv2.INTER_AREA) for k in ('f1','t1','f2','ft','t2')]; I.append(cv2.resize(cv2.imread('/tmp/p/10066.png')[700:1640,400:1340],(660,660)))
    cv2.imwrite('b.png',np.vstack([np.hstack(I[:3]),np.hstack(I[3:])]))
