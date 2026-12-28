import cv2,numpy as np
exec(open('warp.py').read().split('def go')[0]); src=open('cut2.py').read(); exec(src[src.index('def tone'):src.index('A={}')])
def warped(n):
    H=cv2.getPerspectiveTransform(np.float32(P[n])*D,T); return tone(cv2.warpPerspective(cv2.imread(n+'.png'),H,(1800,2000),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE))
def flakes(b,thr,area,inner=None):
    L=cv2.cvtColor(b,cv2.COLOR_BGR2LAB)[...,0]; th=cv2.morphologyEx(L,cv2.MORPH_TOPHAT,cv2.getStructuringElement(2,(25,25))); m=(th>thr).astype(np.uint8)
    hsv=cv2.cvtColor(b,cv2.COLOR_BGR2HSV); m&=(hsv[...,1]<175).astype(np.uint8)
    if inner is not None: m&=inner
    k,l,st,_=cv2.connectedComponentsWithStats(m); o=np.zeros_like(m)
    for i in range(1,k):
        if 5<st[i,4]<area: o[l==i]=255
    return cv2.inpaint(b,cv2.dilate(o,np.ones((5,5))),4,cv2.INPAINT_TELEA)
def cut(img,q,smooth,hull,name,thr,area,gain=1.0,ang=0,tart=False):
    q=np.int32(q); x,y,w,h=cv2.boundingRect(q); p=40; b=img[y-p:y+h+p,x-p:x+w+p].copy(); q=q-[x-p,y-p]
    pq=cv2.fillPoly(np.zeros(b.shape[:2],np.uint8),[q],255); m=np.zeros_like(pq); m[cv2.dilate(pq,np.ones((23,23)))>0]=2; m[pq>0]=3; m[cv2.erode(pq,np.ones((45,45)))>0]=1
    cv2.grabCut(b,m,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK); g=(((m==1)|(m==3))*255).astype(np.uint8)
    g=cv2.morphologyEx(cv2.morphologyEx(g,cv2.MORPH_CLOSE,np.ones((15,15))),cv2.MORPH_OPEN,cv2.getStructuringElement(2,(15,15))); c=max(cv2.findContours(g,0,1)[0],key=cv2.contourArea)
    if hull: c=cv2.convexHull(c)
    g[:]=0; cv2.fillPoly(g,[c],255); 
    inner=None
    if tart: (cx,cy),r=cv2.minEnclosingCircle(c); inner=cv2.circle(np.zeros_like(g),(int(cx),int(cy)),int(r*.74),1,-1)
    b=flakes(b,thr,area,inner)
    f=b.astype(np.float32)/255; l=f**(1/gain); b=np.clip(l*255,0,255).astype(np.uint8); hv=cv2.cvtColor(b,cv2.COLOR_BGR2HSV).astype(np.float32); hv[...,1]=np.clip(hv[...,1]*(1.08 if tart else 1.24),0,255); hv[...,0]+=0 if tart else 1.5; b=cv2.cvtColor(hv.astype(np.uint8),cv2.COLOR_HSV2BGR)
    hs=cv2.cvtColor(cv2.GaussianBlur(b,(0,0),2),cv2.COLOR_BGR2HSV); ring=g&~cv2.erode(g,np.ones((41,41)))
    if tart:   # 테두리에 묻어 나온 포크, 종이, 바닥을 덜어 냄
        g[(ring>0)&((hs[...,1]<88)|((hs[...,2]<80)&(hs[...,1]<150))|((hs[...,2]<165)&(hs[...,1]<116))|((hs[...,2]>150)&(hs[...,1]<112)))]=0; g=cv2.morphologyEx(cv2.morphologyEx(g,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(19,19))),cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(21,21))); c=max(cv2.findContours(g,0,1)[0],key=cv2.contourArea); g[:]=0; cv2.fillPoly(g,[c],255)
    a=np.clip((cv2.GaussianBlur(g.astype(np.float32)/255,(0,0),smooth)-.5)/.2,0,1)
    # 가장자리 색을 바깥으로 번지게 해 배경색이 비치지 않게
    e=cv2.inpaint(b,((a<.95)*255).astype(np.uint8),3,cv2.INPAINT_TELEA) ; o=np.dstack([e,(a*255).astype(np.uint8)])
    if ang:
        s=int(np.hypot(*o.shape[:2]))+10; M=cv2.getRotationMatrix2D((o.shape[1]/2,o.shape[0]/2),ang,1); M[:,2]+=[s/2-o.shape[1]/2,s/2-o.shape[0]/2]; o=cv2.warpAffine(o,M,(s,s),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    al=o[...,3]>10; ys,xs=np.where(al); cc=max(cv2.connectedComponentsWithStats(al.astype(np.uint8))[2][1:],key=lambda s:s[4]); o=o[cc[1]:cc[1]+cc[3],cc[0]:cc[0]+cc[2]]
    cv2.imwrite(name+'.png',o); print(name,o.shape)
    return o
t=lambda p:np.array(p)*2
circ=lambda cx,cy,r:[(cx+r*np.cos(a),cy+r*np.sin(a)) for a in np.linspace(0,6.28,40)]
W={n:warped(n) for n in ('10049r','10052','10053','10056')}
A=[cut(W['10049r'],t(circ(365,658,118)),4,False,'d_t1',22,260,1.25,0,True),
cut(W['10056'],t(circ(318,626,106)),4,False,'d_t2',22,260,1.42,0,True),
cut(W['10056'],t(circ(531,643,106)),4,False,'d_t3',24,260,1.32,0,True)]
Z=np.array([200,1050]); 
A+=[cut(W['10053'],np.array([(541,174),(467,334),(829,536),(903,393)])+Z,5,True,'d_f1',30,160,1.55,-61)]
# 10052: 화면 900 기준 좌표
A+=[cut(W['10052'],np.array([(1440,449),(1421,508),(1549,585),(1573,527)])*3-np.array([3600,0]),5,True,'d_f2',30,160,1.45,-63)]
h=max(a.shape[0] for a in A); C=np.full((h+20,sum(a.shape[1]+20 for a in A),3),(110,150,190),np.uint8); x=0
for a in A: al=a[...,3:]/255; r=C[10:10+a.shape[0],x:x+a.shape[1]]; r[:]=a[...,:3]*al+r*(1-al); x+=a.shape[1]+20
cv2.imwrite('des.png',C)
