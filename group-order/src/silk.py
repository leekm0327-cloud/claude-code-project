# 카드 '실크' 앞면의 천. 실크 블렌드의 색으로 접힌 비단을 계산해 그립니다. python3 src/silk.py   필요: pip install numpy pillow
import os
import numpy as np
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'photos/card/silk.jpg')
W,H=1472,832  # 92x52mm, 약 406dpi
TONES=[(0,'#1A0B06'),(.28,'#3D1C0F'),(.5,'#7A4123'),(.7,'#BD7F50'),(.88,'#EBC59C'),(1,'#FFF0DC')]
rng=np.random.default_rng(4)
x,y=np.meshgrid(np.linspace(0,W/H,W,dtype='f4'),np.linspace(0,1,H,dtype='f4'))
a=.62; u=x*np.cos(a)+y*np.sin(a); v=-x*np.sin(a)+y*np.cos(a)
v=v+.16*np.sin(2.1*u+.6)+.05*np.sin(4.7*u+2*v+1)
v=v+.045*np.sin(5*v+1.7*u)+.02*np.sin(11*v-2.2*u+1)
h=np.zeros_like(x)
for f,amp in ((5.2,1),(9.1,.42),(15.7,.13)):  # 큰 주름부터 잔주름까지
    p=rng.uniform(0,6.28); s=np.sin(f*v+p+.9*np.sin(1.6*u+p))
    h+=amp*(1-np.sqrt(s*s+.035))*(.75+.25*np.sin(1.9*u+p))/f*5
gy,gx=np.gradient(h,1/H); gx*=.42; gy*=.42; n=1/np.sqrt(1+gx*gx+gy*gy)
d=np.clip((gx*.5+gy*.55+.67)*n,0,1)
t=np.clip(.10+.62*d**1.5+.62*d**16,0,1)
pos=[s[0] for s in TONES]; rgb=np.array([[int(s[1][i:i+2],16) for i in (1,3,5)] for s in TONES])
im=np.stack([np.interp(t,pos,rgb[:,k]) for k in range(3)],-1)+rng.normal(0,1.4,(H,W,1))
Image.fromarray(np.clip(im,0,255).astype('u1')).save(OUT,quality=95,subsampling=0)
