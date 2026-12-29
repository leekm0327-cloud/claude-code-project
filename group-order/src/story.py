# 광고 영상 콘티의 컷 그림(세로 9:16, 180x320). 카드와 소개서의 그림 도구를 그대로 씁니다. python3 src/story.py <출력 폴더>
import sys,os,json
OUT=sys.argv.pop(1) if len(sys.argv)>1 else 'build/story'; sys.argv.append('green')
import screen as s, card as c
from screen import *
from card import U,Point,LineString,tube,blob,sm,scale,translate,affine_transform,cr,HA,along,windowbox,my_head,me_back
GR,CR,SG,BK='#1F3329','#EEEADD','#B9C2A4','#D6AC6C'
def tart(x,y,r,kind='egg',rot=0,sy=1,lw=.8): # 구운 색 겉과 노란 속
    p=c.tart(x,y,r,kind,rot,sy,lw).split(f'fill="{K}"'); return p[0]+f'fill="{BK}"'+p[1]+''.join('fill="#F1D48C"'+q for q in p[2:])
def ptart(x,y,r,k='egg',rot=0,sy=.55): return ''.join(f'<g transform="translate({x} {y-i}) scale({r} {r*sy})">{P(c.ripple(.93+.02*i,10,.06),.5/r,BK)}</g>' for i in range(4))+tart(x,y-4,r,k,rot,sy)
R_=lambda x,y,w,h,f=K,lw=.8,r=0:f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" stroke-width="{lw}"/>'
T_=lambda x,y,k,rot,b:f'<g transform="translate({x} {y}) rotate({rot}) scale({k})">{b}</g>'
def hand(kind='flat',sl=TONE,L_=90): # 손목 (0,0), 손끝은 +y. 위에서 본 오른손
    pl=blob([(-6,-3),(6,-3),(9,6),(9.4,15),(5,19),(-5,19),(-8.6,14),(-8,5)])
    F={'flat':[(-6.6,17,-8.4,32),(-2.2,18,-2.6,37),(2.4,18,3,36),(6.8,16,8.4,30)],'point':[(-6,17,-8,39),(-1.6,17,-2,24),(2.8,17,2.6,23),(7,15,6.6,21)],'grip':[(-6.4,16,-6,27),(-2,17,-1.4,29),(2.4,17,3,28.6),(6.8,15,7,25)]}[kind]
    th=[(-7,5,6.6),(-13,13,6),(-15,22 if kind!='grip' else 26,5)]
    fs=[tube([(a,b,5.6),((a+e)/2,(b+f)/2,5.4),(e,f,4.6)],True) for a,b,e,f in F]
    g=sm(U([pl,*fs,tube(th,True)]),.4)
    o=shp(g,.9)
    for a,b,e,f in F[:-1]: o+=P(f'M{a+2.4} {b+1}L{(a+e)/2+2.5:.1f} {(b+f)/2:.1f}',.5)
    if kind=='point': o+=P('M-10 36.5Q-8 41 -6 37',.5)
    a=tube([(0,-L_,25),(0,-L_/2,23),(0,-1,17)]); 
    return HA(U([g,a]),1.6)+o+shp(a,.9,sl)+ribs2(L_)+P('M-8.8 -5.4H8.8',.8)
def ribs2(L_): return ''.join(P(f'M{x*.78:.1f} -6L{x*1.35:.1f} {-L_}',.45) for x in(-7.5,-4.5,-1.5,1.5,4.5,7.5))
def person(x,y,k,flip=1,hair=0,sl=TONE,arms=True): # 테이블에 앉은 옆모습. (x,y)는 얼굴 가운데
    b=blob([(-14,24),(-9,18),(-2,16.6),(5,19),(10,27),(12,44),(12,66),(-19,66),(-18,40)])
    o=shp(b,.9,sl)
    h=my_head(0,0,1)
    if hair==1: h=shp(blob([(-6,-11),(-12,-5),(-13,8),(-13.6,20),(-8,25),(-2.4,21),(-3,8),(-2,-6)]),.6,S)+h
    if hair==2: h=h+shp(Point(-10.6,-9).buffer(5),.6,S)
    if hair==3: h=h.replace('fill="currentColor" stroke="currentColor"','fill="%s" stroke="currentColor"'%'#6B5438',1)
    o=o+h+shp(blob([(-9,20),(-3,18.6),(3.4,20),(4,23),(-3,23.6),(-9,23.4)]),.7,sl)
    if arms:
        a=tube([(-4,30,11),(-1,45,10.4),(10,55,9),(20,56,7.4)]); hd=blob([(19,53),(26,53.4),(31,55.4),(30,58.6),(24,60),(19,59.4)])
        o+=shp(hd,.8)+shp(a,.9,sl)
    return f'<g transform="translate({x} {y}) scale({k*flip} {k})">{o}</g>'
def window(x,y,w,h,spec,n=3):
    i=f'<svg x="{x}" y="{y}" width="{w}" height="{h}" viewBox="{x} {y} {w} {h}">'+city(y+h,spec)+'</svg>'
    return R_(x,y,w,h,'#E3E4D3',.1)+i+R_(x,y,w,h,'none',1)+''.join(P(f'M{x+w*j/n:.1f} {y}V{y+h}',.8) for j in range(1,n))
def cupt(x,y,r,ice=False,done=False): # 위에서 본 컵
    o=ell(x,y,r,r,.9)+ell(x,y,r*.84,r*.84,.4)
    if ice: o+=ell(x,y,r*.76,r*.76,.3,'#A9B49C' if done else GR)+''.join(f'<rect x="{x+a*r-r*.19:.1f}" y="{y+b*r-r*.19:.1f}" width="{r*.38:.1f}" height="{r*.38:.1f}" rx=".8" transform="rotate({q} {x+a*r:.1f} {y+b*r:.1f})" stroke="{K}" stroke-width=".6"/>' for a,b,q in((-.3,-.2,12),(.25,-.32,-20),(.05,.3,30)))+P(f'M{x+r*.3} {y+r*.2}L{x+r*1.05} {y-r*.8}',3)+P(f'M{x+r*.3} {y+r*.2}L{x+r*1.05} {y-r*.8}',1.6,s=K)
    else: o+=ell(x+r*.45,y-r*.35,r*.09,r*.14,.4,S)+LG(x-r*.42,y-r*.2,r*.84,INK)
    return o
def paperbit(x,y,w,h,rot=0): return T_(x,y,1,rot,R_(-w/2,-h/2,w,h,'#DCCDA6',.5,.6)+P(f'M{-w/2+2} {-h/2}l1 3M{w/2-4} {h/2}l-1 -3',.3))
def note(x,y,w,h,rot=0,n=6,f='#F7F5EC'): return T_(x,y,1,rot,R_(-w/2,-h/2,w,h,f,.6,.8)+''.join(P(f'M{-w/2+4} {-h/2+7+5*i}h{(w-8)*(.95,.7,.86,.6,.9,.5)[i%6]:.1f}',.4) for i in range(n)))
def laptop(x,y,rot=0): return T_(x,y,1,rot,R_(-24,-16,48,32,GR,.8,2)+R_(-19,-12,38,16,'#3B5145',.1,1)+R_(-7,6.5,14,7,'#3B5145',.1,1))
def crumbs(x,y,n=9,seed=1):
    r=random.Random(seed); return ''.join(f'<circle cx="{x+r.gauss(0,5):.1f}" cy="{y+r.gauss(0,3.4):.1f}" r="{r.uniform(.4,1.1):.1f}" fill="{BK}" stroke-width=".25"/>' for _ in range(n))
def over(st): # 테이블을 수직으로 내려다본 한 구도. st 0 빈 테이블, 1 차림, 2 먹는 중, 3 회의 끝
    o=R_(22,2,136,330,K,1.1,3)
    for x,y in((-6,84),(-6,176),(166,84),(166,176)): o+=R_(x,y,20,52,GR,.6,7)
    o+=laptop(62,150,90)+note(118,116,34,46,-4)+note(117,196,32,42,5)
    seats=[(52,104,0),(130,152,1),(54,200,1),(128,238,0)]
    if st:
        for i,(x,y,ic) in enumerate(seats): o+=cupt(x,y,12.6,bool(ic),st==3)
        d=[(88,92,'t'),(92,152,'f'),(88,214,'t'),(92,256,'f')]
        for i,(x,y,k) in enumerate(d):
            o+=paperbit(x,y,30,34,(-6,5,3,-5)[i])
            if st==3: o+=crumbs(x,y,11,i+2); continue
            if st==2 and i in(1,): o+=crumbs(x,y,7,i+2); continue
            o+=tart(x,y,12.4,'egg',i*20) if k=='t' else fin(x,y,12,25,(-6,16,3,-20)[i])
    if st==1: o+=T_(52,59,1.12,0,hand('grip',L_=130))
    if st==2:
        o+=T_(174,170,1.05,106,hand('grip',GR.replace('1F3329','8C9A7C')))+T_(4,92,1.05,-88,hand('flat'))+T_(4,236,1.05,-112,hand('grip','#E3D9BE'))+T_(178,232,1.05,70,hand('flat','#D9DCC8'))
        o+=T_(148,196,1,40,R_(-1.1,-14,2.2,26,GR,.4,1))
    return R_(-2,-2,184,324,SG,.1)+G(0,26,1,o) # 위쪽은 글자 자리로 비움
def f1():
    o=R_(-2,-2,184,324,'#DADCC8',.1)+P('M-2 262L62 214H182V322H-2Z',.1,SG)+P('M-2 262L62 214H182',.9)+P('M62 214V-2',.7)
    o+=R_(98,70,64,144,GR,.9)+R_(106,80,30,62,K,.6)+city(142,[(107,9,30,'win'),(117,9,44,'line'),(127,8,26,'grid')]).replace('stroke-width="0.55"','stroke-width="0.4"')+ell(152,150,2.4,2.4,.8,K)
    o+=P('M6 60L48 76V200L6 226Z',.8,'#E8E6D6')
    # 2구 캐리어
    b=hot(32,150,58,64,.42)+iced(94,144,50,70,'latte')
    b+=P('M84 214V120Q84 112 88 112H92Q96 112 96 120V214',1.2,'#DCCDA6')
    b+=P('M24 196H154L148 240H30Z',1.3,'#DCCDA6')+P('M25 203H153',.5)
    b+=LG(76,208,28,INK)
    return o+halo(b,5)+T_(90,84,1.15,0,hand('grip'))
def f2():
    o=R_(-2,-2,184,324,'#E6E5D6',.1)+window(18,84,144,74,[(20,18,36,'line'),(40,22,56,'grid'),(66,18,68,'slant'),(90,16,40,'win'),(110,20,60,'fin'),(134,24,46,'grid')])
    o+=P('M-2 232H182V322H-2Z',.1,SG)+P('M-2 232H182',.8)
    o+=person(38,150,.92,1,1,'#E3D9BE',False)+person(144,150,.92,-1,0,GR.replace('1F3329','8C9A7C'),False)
    o+=P('M8 196H172L190 222H-10Z',1,K)+R_(-10,222,200,6,GR,.6)+laptop(28,208)+P('M112 206h26l5 8h-29Z',.6,'#F7F5EC')
    w,q=c.windowbox,c.tart; c.windowbox,c.tart=(lambda x,y,w,h:c.bag(x+2,y,w-4,h-6)),(lambda *a,**k:'') # 실제로 쓰는 종이봉투
    me=me_back(); c.windowbox,c.tart=w,q
    return o+halo(G(90-104*1.02,296-257*1.02,1.02,me),6)
def f3(): return over(1)
def f4():
    o=R_(-2,-2,184,324,'#E4DFCD',.1)+note(150,96,70,80,12,8)
    o+=paperbit(90,168,170,120,-2)
    o+=fin(48,166,42,88,-8)+tart(127,168,40,'egg',10,lw=1.2)
    return o+T_(78,250,1.55,180,hand('point',L_=80))
def f5():
    o=R_(-2,-2,184,324,'#E4DFCD',.1)+cupt(150,96,24)+paperbit(90,206,150,104,3)+crumbs(90,212,16,5)
    def half(sg): # 갈라 들어 올린 반쪽, 단면은 커스터드
        r=46; x=-sg*0
        g=f'<svg x="{-60 if sg<0 else 0}" y="-60" width="60" height="120" viewBox="{-60 if sg<0 else 0} -60 60 120">{tart(0,0,r,"egg",10 if sg<0 else 10,lw=1.2)}</svg>'
        e=[(0,-44),(sg*-5,-40),(sg*-8,-22),(sg*-6,-4),(sg*-9,14),(sg*-6,34),(0,45)]
        return g+shp(Polygon(cr(e)),1,BK)+P(f'M{-sg*3} -36Q{-sg*6} 0 {-sg*3} 38',.5)
    o+=T_(70,170,1,-9,half(-1))+T_(112,170,1,9,half(1))
    return o+T_(18,250,1.45,206,hand('grip'))+T_(164,250,1.45,154,f'<g transform="scale(-1 1)">{hand("grip")}</g>')
def f6():
    o=R_(-2,-2,184,324,'#DDE0CC',.1)+R_(110,-2,74,324,'#F3F0E2',.1)+P('M110 -2V322M150 -2V322',.8)
    o+=f'<g transform="translate(56 156) scale(5)">{person(0,0,1,1,1,TONE,False)}</g>'.replace('stroke-width="0.9"','stroke-width="0.35"')
    import re
    o=o[:o.index('<g transform="translate(56')]+re.sub(r'stroke-width="([\d.]+)"',lambda q:f'stroke-width="{float(q[1])*.36:.2f}"',o[o.index('<g transform="translate(56'):])
    o+=T_(127,186,1,58,fin(0,0,22,46))
    return o+T_(166,222,1.5,133,hand('grip'))
def f7():
    o=R_(-2,-2,184,324,'#E6E5D6',.1)+window(10,82,160,62,[(12,18,30,'line'),(34,22,46,'grid'),(60,18,56,'slant'),(84,16,34,'win'),(104,20,50,'fin'),(128,18,40,'line'),(148,20,30,'grid')],4)
    o+=P('M52 -2V34M128 -2V34',.6)+R_(40,34,100,4,GR,.5)
    o+=P('M-2 236H182V322H-2Z',.1,SG)
    o+=person(66,142,.86,1,2,'#D9DCC8',False)+person(116,142,.86,-1,3,'#E3D9BE',False)
    o+=P('M34 184H146L176 236H4Z',1,K)+R_(4,236,172,7,GR,.6)+P('M22 243L16 316M158 243L164 316',2.4)
    o+=P('M80 192h26l3 9h-32Z',.6,'#F7F5EC')+hot(54,180,12)+iced(118,177,10.6,18,'latte')
    o+=ptart(66,216,10,'egg')+pfin(112,218,8,18,'plain')+hot(84,204,17)+iced(134,205,14.6,25,'black')
    return o+person(22,168,1.3,1,0,TONE)+person(160,168,1.3,-1,1,GR.replace('1F3329','8C9A7C'))
def f8():
    o=R_(-2,-2,184,324,'#E4DFCD',.1)+cupt(150,250,26)+paperbit(26,110,54,50,-14)+fin(26,110,17,36,20)
    return o+f'<g transform="translate(90 168) rotate(-4) scale(.8) translate(-50 -106)">{phone(0,order(0))}</g>'+T_(129,263,1.6,155,hand('point','#8C9A7C'))
def f9():
    return R_(-2,-2,184,324,GR,.1)+f'<g color="{CR}">{LG(68,47,44,CR)}</g>'+P('M-2 300H182',.1,CR)+R_(-2,236,184,90,'#2C4437',.1)+G(0,0,1,hot(42,162,56,74))+ptart(126,222,24,'egg')
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    A={'a1':f1,'a2':f2,'a3':f3,'a4':f4,'a5':f5,'a6':f6,'a7':f7,'a8':f8,'a9':f9,'b1':lambda:over(0),'b2':lambda:over(1),'b3':lambda:over(2),'b4':lambda:over(3)}
    J={}
    for k,f in A.items():
        b=f().replace(TONE,SG).replace(FOOD,BK).replace(c.KRAFT,CR).replace(INK,GR).replace('#C3AF7D',SG).replace('#C3AF7E',BK)
        b=re.sub(r'(\d+\.\d\d)\d+',r'\1',b)
        J[k]=b
    json.dump(J,open(OUT+'/frames.json','w'))
    print({k:len(v)//1000 for k,v in J.items()})
    open(OUT+'/sheet.html','w').write('<meta charset=utf-8><style>@font-face{font-family:P;src:url(file://'+R+'/app/public/font/pretendard.woff2);font-weight:45 920}</style><link rel=stylesheet href="'+c.FONT+'"><body style="margin:0;display:flex;flex-wrap:wrap;gap:12px;width:1500px;background:#888">'+''.join(f'<svg width="286" height="508" viewBox="0 0 180 320" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" color="{GR}" style="background:{CR}">{v}</svg>' for v in J.values()))
