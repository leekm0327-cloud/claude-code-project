import cv2,numpy as np
from w2 import W
# 타일 좌표(660) -> 정사각 자르기 x,y,크기
C={'ft':('10049r',50,42,555),'t1':('10050',42,95,552),'f1':('10053',48,35,552),'t2':('10056',44,2,540)}
def crop(k):
    n,x,y,s=C[k]; q=1100/660; X,Y,S=int(340+x*q),int(680+y*q),int(s*q); return cv2.resize(W(n)[Y:Y+S,X:X+S],(1080,1080),interpolation=cv2.INTER_CUBIC)
if __name__=='__main__':
    for k in C: cv2.imwrite(f'q_{k}.png',crop(k))
    print({k:cv2.imread(f'q_{k}.png')[20:60,300:800].reshape(-1,3).mean(0) for k in C})
    cv2.imwrite('b.png',np.vstack([np.hstack([cv2.imread(f'q_{k}.png') for k in r]) for r in (('ft','t1'),('f1','t2'))]))
