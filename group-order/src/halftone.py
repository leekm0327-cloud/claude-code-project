# 실제 타르트 사진을 한 가지 색 망점으로 바꿉니다. python3 src/halftone.py   필요: pip install numpy pillow
import os
import numpy as np
from PIL import Image,ImageDraw,ImageOps
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/photos/'
N,STEP,ANGLE=3600,40,.4  # 62mm로 쓸 때 약 1470dpi로 그린 뒤 반으로 줄임
photo=Image.open(R+'cutouts/tpc.png').convert('RGBA'); base=Image.new('RGBA',photo.size,'white'); base.alpha_composite(photo)
gray=np.asarray(ImageOps.autocontrast(base.convert('L').resize((600,600),Image.LANCZOS),cutoff=1))/255
dots=Image.new('L',(N,N),0); draw=ImageDraw.Draw(dots); c,s=np.cos(ANGLE),np.sin(ANGLE); k=N//STEP
for i in range(-k,k):
    for j in range(-k,k):
        x,y=N/2+(i*c-j*s)*STEP,N/2+(i*s+j*c)*STEP
        if 0<=x<N and 0<=y<N:
            v=1-gray[int(y*600/N),int(x*600/N)]**.55
            if v>.03: r=STEP*.66*v**.55; draw.ellipse((x-r,y-r,x+r,y+r),fill=255)
dots=dots.resize((N//2,N//2),Image.LANCZOS)
for name,color in (('red','#D02C0D'),('blue','#1C3CBE'),('ink','#151515')):
    im=Image.new('RGBA',dots.size,color); im.putalpha(dots); im.save(f'{R}card/tart-{name}.png')
