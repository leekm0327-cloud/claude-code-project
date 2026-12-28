import cv2,numpy as np
from w2 import W
s=open('cut2.py').read(); exec(s[s.index('def alpha'):s.index('A={}')])
if __name__=='__main__':
    O=[]
    for n in ('10053','10050','10049r','10056'):
        w=W(n); a=alpha(tone(w)); np.save(f'A_{n}.npy',a.astype(np.float16)); v=(w*a[...,None]+np.array([60,0,200])*(1-a[...,None])).astype(np.uint8)
        # 넓힌 자르기: 타일좌표 700
        O.append(cv2.resize(v[600:1900,240:1540],(660,660),interpolation=cv2.INTER_AREA)); O.append(cv2.resize(w[600:1900,240:1540],(660,660),interpolation=cv2.INTER_AREA))
    cv2.imwrite('z.png',np.vstack([np.hstack(O[:4]),np.hstack(O[4:])]))
