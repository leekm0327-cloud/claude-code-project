import cv2,numpy as np
from PIL import Image
N={'f1':'box-fpl','t1':'box-teg','f2':'box-fpl-fpl','ft':'box-fpl-teg','t2':'box-teg-teg','bag':'box-bag'}
K={'f1':'휘낭시에1','t1':'타르트1','f2':'휘낭시에2','ft':'휘낭시에1_타르트1','t2':'타르트2','bag':'낱개포장'}
R='/home/claude/claude-code-project/group-order/'; O=[]
for k in N:
    i=cv2.imread(f'F_{k}.png')[...,:3]; c=i if k=='bag' else i[190:1010,130:950]; s=c.shape[0]/640; m=np.zeros(c.shape[:2],np.uint8)
    if k=='t2':
        x,y,q=int(373*s),int(387*s),int(17*s); p=c[y-q:y+q,x-q:x+q]; m[y-q:y+q,x-q:x+q]=(p.max(2)<34)*255; m=cv2.dilate(m,np.ones((7,7)))
    if k=='bag':
        x,y=int(101*s),int(130*s); p=c[y-14:y+12,x-14:x+14].astype(int); m[y-14:y+12,x-14:x+14]=((p[...,2]-p[...,0]>70)&(p[...,1]<140))*255; m=cv2.dilate(m,np.ones((7,7)))
    if m.any(): c=cv2.inpaint(c,m,5,cv2.INPAINT_TELEA)
    f=(c/255.)**.94; f=np.clip((f-.5)*1.03+.5,0,1); c=(f*255).round().astype(np.uint8); im=Image.fromarray(c[...,::-1])
    im.resize((720,720),Image.LANCZOS).save(R+f'app/public/img/{N[k]}.webp',quality=84,method=6); im.save(R+f'photos/box/{N[k]}.webp',quality=92,method=6); im.save(f'/mnt/project-files/set-menu/포장사진/{K[k]}.jpg',quality=94); O.append(im)
W=Image.new('RGB',(1940,1290),'white')
for n,o in enumerate(O): W.paste(o.resize((640,640),Image.LANCZOS),(n%3*650,n//3*650))
W.save('/mnt/project-files/set-menu/포장사진_새로만든것.png')
B=[('10053',(150,480,1650,1980)),('10056',(150,250,1650,1750)),('10067',(300,850,1600,2150))]
im=Image.new('RGB',(3*620+20,2*620+20),'white')
for n,((b,q),o) in enumerate(zip(B,(O[0],O[4],O[5]))): im.paste(Image.open(b+'.png').convert('RGB').crop(q).resize((600,600)),(20+n*620,20)); im.paste(o.resize((600,600),Image.LANCZOS),(20+n*620,640))
im.save('/mnt/project-files/set-menu/포장사진_전후.png')
