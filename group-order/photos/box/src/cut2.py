import cv2,numpy as np
exec(open('warp.py').read().split('def go')[0])
BG=np.array([27,37,32],float)
def alpha(w):
    s=cv2.resize(w,(900,1000),interpolation=cv2.INTER_AREA); lab=cv2.cvtColor(cv2.GaussianBlur(s,(0,0),2),cv2.COLOR_BGR2LAB).astype(int)
    sure=((lab[...,0]>165)|(lab[...,2]>146)).astype(np.uint8); sure=cv2.morphologyEx(sure,cv2.MORPH_OPEN,np.ones((9,9))); sure=cv2.morphologyEx(sure,cv2.MORPH_CLOSE,np.ones((25,25)))
    big=lambda f:(lambda c:cv2.drawContours(np.zeros_like(f),[max(c,key=cv2.contourArea)],-1,1,-1))(cv2.findContours(f,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0])
    full=big(sure); m=np.full(full.shape,cv2.GC_BGD,np.uint8); m[cv2.dilate(full,np.ones((21,21)))>0]=2; m[full>0]=3; m[cv2.erode(full,np.ones((23,23)))>0]=1
    cv2.grabCut(s,m,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK)
    f=big(cv2.morphologyEx(((m==1)|(m==3)).astype(np.uint8),cv2.MORPH_OPEN,cv2.getStructuringElement(2,(9,9))))
    a=cv2.GaussianBlur(cv2.resize(f.astype(np.float32),(1800,2000),interpolation=cv2.INTER_LINEAR),(0,0),9)
    return np.clip((a-.58)/.12,0,1)
def tone(w):
    f=w.astype(np.float32); ref=np.median(f[400:740,600:1200].reshape(-1,3),0); f*=np.array([223,231,236])/ref
    f=np.clip(f,0,None); x=f/255; k=.88; x=np.where(x>k,k+(1-k)*(1-np.exp(-(x-k)/(1-k))),x)   # 밝은 곳이 날아가지 않게
    return np.clip(255*x**.92,0,255).astype(np.uint8)
A={}
for n in ['10049r','10053','10055','10056']:
    H=cv2.getPerspectiveTransform(np.float32(P[n])*D,T); w=tone(cv2.warpPerspective(cv2.imread(n+'.png'),H,(1800,2000),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE))
    cv2.imwrite(f'{n}_w.png',w); a=alpha(w); np.save(n+'_a.npy',a.astype(np.float16)); A[n]=w*a[...,None]+BG*(1-a[...,None])
cv2.imwrite('c.png',np.vstack([np.hstack([cv2.resize(A[x],(900,1000),interpolation=cv2.INTER_AREA) for x in r]) for r in (['10049r','10053'],['10055','10056'])]))
cv2.imwrite('z53.png',cv2.imread('10053_w.png')[1050:1700,200:1450])
