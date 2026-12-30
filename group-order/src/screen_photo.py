# 병풍 소개서 디저트 칸에 넣을 사진. 사이트와 같은 실제 사진(photos/ink)의 바탕을 소개서의 어두운 색에 맞추고 밝기만 다듬습니다. python3 src/screen_photo.py [262B31]
import os,sys
import numpy as np
from PIL import Image,ImageFilter
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); INK=np.array([*bytes.fromhex((sys.argv[1:] or ['262B31'])[0])],float); W,H=37.0,25.0 # 칸 크기 mm
def make(n,long,dy=0,lift=1.3): # long: 사진 속 디저트 440px를 몇 mm로 보일지
    im=Image.open(f'{R}/photos/ink/{n}.webp').convert('RGB').transpose(Image.ROTATE_90) # 빛이 위에서 오도록
    a=np.asarray(im).astype(float); h,w,_=a.shape; y,x=np.mgrid[0:h,0:w]
    warm=np.asarray(Image.fromarray(np.clip((a[...,0]-a[...,1])*8+(a.max(2)-46)*4,0,255).astype('u1')).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.6))).astype(float)/255 # 디저트 1, 바탕 0
    far=np.asarray(Image.fromarray((warm*255).astype('u1')).filter(ImageFilter.GaussianBlur(26)))<4
    B=lambda x,y:np.stack([np.ones_like(x,float),x/600,y/600,(x/600)**2,(y/600)**2,x*y/360000],-1); M=B(x[far],y[far]); C=np.linalg.lstsq(M,a[far],rcond=None)[0]
    s=440/long; cw,ch=round(W*s),round(H*s); oy=300-ch/2+dy*s; ox=300-cw/2; Y,X=np.mgrid[0:ch,0:cw]; X,Y=X+ox,Y+oy
    bg=B(np.clip(X,0,w-1),np.clip(Y,0,h-1))@C; rnd=np.random.default_rng(2); out=bg+rnd.normal(0,a[far].std(0).mean()*.35,(ch,cw,1))
    inx=(X>=0)&(X<w-1)&(Y>=0)&(Y<h-1); xi,yi=np.clip(X,0,w-1).astype(int),np.clip(Y,0,h-1).astype(int); src,mk=a[yi,xi],warm[yi,xi]
    e=np.clip(np.minimum.reduce([X,w-1-X,Y,h-1-Y])/36,0,1)*inx; e=np.maximum(e,mk*inx)[...,None]; out=src*e+out*(1-e); mk=(mk*inx)[...,None]
    flat=out/np.maximum(bg,1)*INK # 바탕의 그늘과 그림자는 남기고 색만 소개서 잉크색으로
    v=np.clip(out/255,0,1); food=1-(1-v)**lift; g=food.mean(2,keepdims=True); food=np.clip(g+(food-g)*1.06,0,1)**.9*255
    r=Image.fromarray(np.clip(flat*(1-mk)+food*mk,0,255).astype('u1')).resize((1110,750),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.4,45,2))
    r.save(f'{R}/photos/screen/{n}.jpg',quality=95,subsampling=0,dpi=(762,762)); print(n,'실제 해상도',round(s*25.4),'dpi',np.asarray(r)[5:40,5:40].mean((0,1)).round())
make('fpl',27,lift=1.5); make('teg',21.4,lift=1.45)

# 1인 포장: 사이트에 올린 실제 용기 사진에서 용기 안쪽만 잘라 씁니다.
Image.open(f'{R}/photos/screen/case_src.jpg').convert('RGB').crop((165,290,1005,1018)).save(f'{R}/photos/screen/case.jpg',quality=93,subsampling=0)
