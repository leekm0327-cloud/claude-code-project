import cv2,numpy as np
G=lambda a,s:cv2.GaussianBlur(a,(0,0),s); N=1080; SS=2; Z=N*SS; BG=np.array([27,37,32],np.float32)
rng=np.random.default_rng(4)
# 실제로 찍은 봉투(10066)를 반듯하게 편다
c=np.float32([(215,208),(633,166),(703,716),(276,757)])*940/900+np.float32([400,700]); w,h=880,1170
H=cv2.getPerspectiveTransform(c,np.float32([(0,0),(w,0),(w,h),(0,h)])); T=np.float32([[1,0,40],[0,1,40],[0,0,1]])
b=cv2.warpPerspective(cv2.imread('10066.png'),T@H,(w+80,h+80),flags=cv2.INTER_CUBIC)
s=b.copy(); g=cv2.cvtColor(b,cv2.COLOR_BGR2HSV); m=np.full(b.shape[:2],2,np.uint8); m[:22]=m[-22:]=0; m[:,:22]=m[:,-22:]=0; m[70:-70,70:-70]=1
r=b[...,2].astype(int)-b[...,0]; m[(m==2)&(r>45)]=3; cv2.grabCut(b,m,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
a=((m==1)|(m==3)).astype(np.uint8); a=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((9,9))); a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((15,15))); a=cv2.erode(a,np.ones((5,5))); a=np.clip((G(a.astype(np.float32),2.2)-.35)/.3,0,1)
f=b.astype(np.float32); d=f-G(f,8); k=(np.abs(d).max(2)>26)&(a>.99); k[:60]=0; k[-150:]=0; b=cv2.inpaint(b,cv2.dilate(k.astype(np.uint8),np.ones((7,7)))*255*0,3,cv2.INPAINT_TELEA)
cv2.imwrite('bagcut.png',np.dstack([b,(a*255).astype(np.uint8)]))
# 가장자리 바깥은 봉투 색으로 이어 붙여 바닥색이 비치지 않게 하고, 윤곽은 조금만 다듬는다
hh,ww=a.shape; o=(a<.97).astype(np.uint8); o=cv2.dilate(o,np.ones((13,13))); b=cv2.inpaint(b,o,7,cv2.INPAINT_TELEA)
n=cv2.findContours((a>.5).astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0]; n=max(n,key=cv2.contourArea)[:,0].astype(np.float32); box=np.float32([n[np.argmin(n@v)] for v in np.float32([(1,1),(-1,1),(-1,-1),(1,-1)])])
def edge(p,q,seed,am):   # 손으로 접은 종이처럼 아주 조금 휜 선
    t=np.linspace(0,1,60)[:,None]; r=np.random.default_rng(seed); u=(q-p)/np.linalg.norm(q-p); nn=np.array([u[1],-u[0]]); w=sum(r.normal()*np.sin(np.pi*k*t)/k for k in range(1,6)); return p+(q-p)*t-nn*w*am
def outline(seed): c=np.concatenate([edge(box[k],box[(k+1)%4],seed*7+k,3.2) for k in range(4)]); m=np.zeros((hh,ww),np.uint8); cv2.fillPoly(m,[np.int32(c*16)],255,cv2.LINE_AA,4); return G(m.astype(np.float32)/255,1.1)[...,None]
C=np.clip(b.astype(np.float32)/255*np.array([1.0,1.0,1.0]),0,1)**1.08
soft=lambda x,p:(lambda l:l*(x/l)**p)(G(x,60)+1e-3)
Y=np.arange(hh); q=np.clip((Y-930)/60,0,1)[:,None,None]; q2=np.clip((170-Y)/60,0,1)[:,None,None]
rot=C[::-1,::-1]; rot=rot*(1-q)+C*q; rot=rot*(1-q2)+C[:,::-1]*q2
A=np.dstack([C,outline(1)]).astype(np.float32); B=np.dstack([soft(C[:,::-1],.62)*.97,outline(2)]).astype(np.float32); R=np.dstack([soft(rot,.85)*.98,outline(3)]).astype(np.float32); P=A
def put(cv,sp,cx,cy,sc,ang,mul=1):   # sp 가운데가 cx,cy(1080 눈금)
    hh,ww=sp.shape[:2]; M=cv2.getRotationMatrix2D((ww/2,hh/2),ang,sc*SS); M[:,2]+=np.array([cx*SS-ww/2,cy*SS-hh/2])
    p=sp.copy(); p[...,:3]*=p[...,3:]; o=cv2.warpAffine(p,M,(Z,Z),flags=cv2.INTER_AREA if sc*SS<1 else cv2.INTER_CUBIC).clip(0,1); return o
def over(cv,l,sh=True,sk=1.):
    al=l[...,3:]
    if sh:
        s0=np.float32([[1,0,-3*SS],[0,1,3*SS]]); s1=np.float32([[1,0,-9*SS],[0,1,13*SS]]); sm=cv2.resize(al,(Z//4,Z//4),interpolation=cv2.INTER_AREA)
        x=cv2.resize(G(sm,3*SS/4),(Z,Z)); y=cv2.resize(G(sm,17*SS/4),(Z,Z)); x=cv2.warpAffine(x,s0,(Z,Z))[...,None]; y=cv2.warpAffine(y,s1,(Z,Z))[...,None]; cv=cv*(1-.42*sk*x)*(1-.34*sk*y)
    return cv*(1-al)+l[...,:3]
# 디저트: 실제 사진에서 오린 것
def des(n):
    i=cv2.imread(n,-1).astype(np.float32)/255; i[...,:3]=np.clip(i[...,:3]*1.05,0,1)**.9; return np.pad(i,((20,20),(20,20),(0,0)))
t=des('d_t3.png'); 
import w4; q=w4.crop('f1').astype(np.float32)/255
out=[(392,574),(560,672),(700,762),(797,824),(804,838),(790,890),(727,978),(714,987),(700,983),(560,905),(420,820),(296,738),(289,724),(320,660),(372,580),(380,572)]
H=cv2.getPerspectiveTransform(np.float32([(384,566),(812,836),(728,1006),(283,730)]),np.float32([(240,20),(240,460),(20,460),(20,20)])); al=cv2.warpPerspective(w4.poly(out,b=.8),H,(260,480)); rr=np.zeros((480,260),np.uint8); rr[52:428,52:208]=1; al=np.minimum(al,G(cv2.dilate(rr,cv2.getStructuringElement(2,(57,57))).astype(np.float32),1.5)); fn=np.dstack([np.clip(cv2.warpPerspective(q,H,(260,480),flags=cv2.INTER_CUBIC)*1.12,0,1)**.86,np.clip((al-.5)/.45,0,1)]).astype(np.float32)
print('tart',t.shape)
# 바탕: 먹색에 아주 옅은 빛과 결
yy,xx=np.mgrid[0:Z,0:Z].astype(np.float32)/Z; L=1.12-.35*np.hypot(xx-.6,yy-.35); cv=BG/255*(L+G(rng.normal(size=(Z,Z)).astype(np.float32),1.2)*.10)[...,None]
def openbag(cv,sp,cx,cy,sc,ang,dz,dx,dy,ds,da):
    # 뒷장(안쪽 면) -> 디저트 -> 앞장
    k=sp.copy(); k[...,:3]*=np.array([.74,.78,.82]); th=np.deg2rad(ang); up=lambda u,v:(cx+u*np.cos(th)+v*np.sin(th),cy-u*np.sin(th)+v*np.cos(th))
    back=put(cv,k,*up(3,-11),sc,ang+.5); cv=over(cv,back)
    top=-(sp.shape[0]-80)/2*sc; l=put(cv,dz,*up(dx,top+dy),ds,ang+da)
    fr=put(cv,sp,cx,cy,sc,ang); e=cv2.resize(G(cv2.resize(fr[...,3],(Z//4,Z//4)),7*SS/4),(Z,Z))[...,None]; l[...,:3]*=1-.55*np.clip(e*1.3,0,1)
    sm=cv2.warpAffine(cv2.resize(G(cv2.resize(l[...,3],(Z//4,Z//4)),5*SS/4),(Z,Z)),np.float32([[1,0,-4*SS],[0,1,4*SS]]),(Z,Z))[...,None]*back[...,3:]
    cv=cv*(1-.5*sm); cv=over(cv,l,sh=False)
    x=cv2.resize(G(cv2.resize(fr[...,3],(Z//4,Z//4)),2.5*SS/4),(Z,Z))[...,None]; cv=cv*(1-.4*x*np.maximum(back[...,3:],l[...,3:])); return cv*(1-fr[...,3:])+fr[...,:3]
S=.415
cv=openbag(cv,B,300,478,S,1.6,t,-4,-6,.62*430/t.shape[1]*1.0,8)if 0 else openbag(cv,B,302,480,S,1.8,t,-2,-18,270/t.shape[1],0)
cv=openbag(cv,R,778,476,S,-2.2,fn,6,12,.58,3)
cv=over(cv,put(cv,A,545,742,S,-1.0),sk=1.1)
o=cv2.resize((cv.clip(0,1)*255).astype(np.uint8),(N,N),interpolation=cv2.INTER_AREA); cv2.imwrite('M_bag.png',o)
