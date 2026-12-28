import cv2,numpy as np
D=2898/2000*2
P={'10049r':[(143,86),(548,101),(551,357),(132,352)],'10050':[(273,150),(565,231),(541,365),(186,279)],'10052':[(286,18),(604,105),(579,255),(203,172)],'10053':[(256,56),(575,132),(547,309),(172,224)],'10055':[(223,30),(584,103),(563,308),(166,257)],'10056':[(236,67),(571,180),(521,412),(146,295)]}
T=np.float32([(300,120),(1500,120),(1500,890),(300,890)])
def W(n):
    H=cv2.getPerspectiveTransform(np.float32(P[n])*D,T); return cv2.warpPerspective(cv2.imread(n+'.png'),H,(1800,2000),flags=cv2.INTER_CUBIC)
if __name__=='__main__':
    O=[cv2.resize(W(n)[680:1780,340:1440],(660,660),interpolation=cv2.INTER_AREA) for n in P]
    cv2.imwrite('b.png',np.vstack([np.hstack(O[:3]),np.hstack(O[3:])]))
