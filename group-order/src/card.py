# 가져가는 카드 시리즈(세로 50x90mm, 사방 재단 여백 1mm). python3 src/card.py && node src/card.js && node src/card_svg.js   필요: pip install segno numpy pillow shapely
# 앞면 네 가지(뒷모습, 옆모습, 들고 있는 눈, 자동차)에 같은 뒷면을 씁니다. 바닥 선은 앞뒤 같은 높이입니다. 그림 단위는 0.25mm입니다.
import math,os,random,re,segno
import numpy as np
from PIL import Image
from shapely.geometry import Polygon,Point,LineString,MultiPoint
from shapely.ops import unary_union as U
from shapely.affinity import affine_transform,rotate,scale,translate
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O=R+'/build/card/'; os.makedirs(O,exist_ok=True)
INK,KRAFT='#1A1816','#D9CBA6'
LP=open(R+'/assets/logo.path').read()
LG=lambda x,y,w,c:f'<svg x="{x}" y="{y}" width="{w}" height="{w*178/234:.2f}" viewBox="-1 -1 234 178"><path fill="{c}" stroke="none" fill-rule="evenodd" d="{LP}"/></svg>'

def paper():  # 흰 코팅지에 인쇄할 크라프트지 결, 600dpi
    w,h=round(52/25.4*600),round(92/25.4*600); r=np.random.default_rng(3)
    n=r.normal(0,1,(h,w)); f=sum(np.asarray(Image.fromarray(r.normal(0,1,(h//a,w//b)).astype('f4')).resize((w,h),Image.BICUBIC))*k for a,b,k in ((3,9,1),(9,3,1),(5,5,.8)))
    base=np.array([int(KRAFT[i:i+2],16) for i in (1,3,5)]); im=base+(n*2+f*1.5)[...,None]*[1,1,.9]
    Image.fromarray(np.clip(im,0,255).astype('u1')).save(R+'/photos/card/kraft.jpg',quality=88,dpi=(600,600))
if not os.path.exists(R+'/photos/card/kraft.jpg'): paper()

def qr(mm):
    m=[list(r) for r in segno.make('https://order.knitcoffee.co.kr/?from=card',error='m',boost_error=False).matrix]; k=len(m)
    d=''.join(f'M{x} {y}h1v1h-1z' for y,r in enumerate(m) for x,v in enumerate(r) if v)
    return f'<svg class="qr" viewBox="0 0 {k} {k}" style="width:{mm}mm;height:{mm}mm" shape-rendering="crispEdges"><path fill="currentColor" d="{d}"/></svg>'
def art(cls,box,body): return f'<svg class="art {cls}" viewBox="{box}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">{body}</svg>'
logo=f'<svg class="logo" viewBox="-1 -1 234 178"><path fill="currentColor" fill-rule="evenodd" d="{LP}"/></svg>'

# ---------- 그리기 도구
K,S=KRAFT,'currentColor'
def P(d,w=1,f='none',s='currentColor'): return f'<path d="{d}" stroke-width="{w}" fill="{f}" stroke="{s}"/>'
def G(x,y,s,b): return f'<g transform="translate({x} {y}) scale({s})">{b}</g>'
def halo(b,w=5):
    h=re.sub(r'<!--t-->.*?<!--/t-->','',b).replace('currentColor',K); h=re.sub(r'stroke-width="([\d.]+)"',lambda m:f'stroke-width="{float(m[1])+w}"',h); h=h.replace('fill="none"','fill="none"'); return h.replace(INK,K)+b
def tower(x,base,w,h,kind,lw=.55):
    y=base-h; o=P(f'M{x} {base}V{y}H{x+w}V{base}',lw,K)
    if kind=='grid':
        n=max(2,round(w/4)); o+=''.join(P(f'M{x+w*i/n:.2f} {y+3}V{base}',.22) for i in range(1,n))+''.join(P(f'M{x} {j:.1f}H{x+w}',.22) for j in [y+3+4.2*k for k in range(int((h-3)/4.2)+1)])
    if kind=='line': o+=''.join(P(f'M{x} {j:.1f}H{x+w}',.28) for j in [y+2.6*k for k in range(1,int(h/2.6)+1)])
    if kind=='fin': o+=''.join(P(f'M{x+w*i/7:.2f} {y+2}V{base}',.28) for i in range(1,7))+P(f'M{x} {y+2}H{x+w}M{x} {y+h*.45}H{x+w}M{x} {y+h*.45+3}H{x+w}',.28)
    if kind=='slant': o=P(f'M{x} {base}V{y+w*.55}L{x+w} {y}V{base}',lw,K)+''.join(P(f'M{x} {y+w*.55+3.4*k:.1f}L{x+w} {y+3.4*k:.1f}',.24) for k in range(1,int((h-w*.55)/3.4)+1))
    if kind=='step': o=P(f'M{x} {base}V{y+16}H{x+w*.25}V{y+6}H{x+w*.42}V{y}H{x+w*.58}V{y+6}H{x+w*.75}V{y+16}H{x+w}V{base}',lw,K)+''.join(P(f'M{x+w*i/8:.2f} {y+(17 if i in(1,7) else 8)}V{base}',.22) for i in range(1,8))+P(f'M{x+w/2} {y}V{y-9}',.4)
    if kind=='win':
        o+=''.join(f'<rect x="{x+2+4.4*a:.1f}" y="{y+4+5*b_:.1f}" width="2.2" height="2.8" stroke-width=".22"/>' for a in range(int((w-2)/4.4)) for b_ in range(int((h-4)/5)))
    return o
def city(base,spec): return ''.join(tower(*(s[0],base)+tuple(s[1:])) for s in spec)
cloud=lambda x,y,w:P(f'M{x} {y}H{x+w}M{x+w*.22} {y-3.4}H{x+w*.86}M{x+w*.4} {y-6.8}H{x+w*.66}',.45)
def scene(b): return f'<svg class="sc" viewBox="0 0 208 368" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">{b}</svg>'
def cr(pts,n=14):
    p=[np.array(q,float) for q in pts]; p=[2*p[0]-p[1]]+p+[2*p[-1]-p[-2]]; o=[]
    for i in range(1,len(p)-2):
        a,b,c,d=p[i-1:i+3]
        for t in np.linspace(0,1,n,endpoint=False): o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o+[p[-2]])
def tube(pts,cap=False): # (x,y,w)
    q=cr(pts); xy,w=q[:,:2],q[:,2:]/2; t=np.gradient(xy,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; n=np.c_[-t[:,1],t[:,0]]
    g=Polygon(np.r_[xy+n*w,(xy-n*w)[::-1]]).buffer(0)
    if cap: g=U([g,Point(xy[0]).buffer(w[0,0]),Point(xy[-1]).buffer(w[-1,0])])
    return g
def blob(pts,n=12): return Polygon(cr(list(pts)+[pts[0]],n)).buffer(0)
def sm(g,r=1.2): return g.buffer(r).buffer(-2*r).buffer(r)
def d(g):
    gs=getattr(g,'geoms',[g]); o=''
    for a in gs:
        if a.geom_type!='Polygon' or a.area<.3: continue
        for r in [a.exterior,*a.interiors]: o+='M'+'L'.join(f'{x:.2f} {y:.2f}' for x,y in r.coords)+'Z'
    return o
def shp(g,w=.8,f=K,s=S): return f'<path d="{d(g)}" fill-rule="evenodd" stroke-width="{w}" fill="{f}" stroke="{s}"/>'
def curve(pts,w=.6,s=S,f='none'): return P('M'+'L'.join(f'{x:.2f} {y:.2f}' for x,y in cr(pts)),w,f,s)
HA=lambda g,w=2.2: shp(g.buffer(w),0,K,'none')


# ---------- 음료와 디저트(매장에서 파는 타르트와 휘낭시에 모양)
def ell(cx,cy,rx,ry,w=.8,f=K,s=S): return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" stroke-width="{w}" fill="{f}" stroke="{s}"/>'
def ripple(R,n=10,amp=.075,ph=0,sk=.35):
    o=[]
    for i in range(181):
        t=i*2*math.pi/180; r=R*(1+amp*math.sin(n*t+ph+sk*math.sin(n*t+ph))); o.append((r*math.cos(t),r*math.sin(t)))
    return 'M'+'L'.join(f'{a:.2f} {b:.2f}' for a,b in o)+'Z'
def pecan(x,y,a,l=.3,s=1): # 단위 반지름 1
    b=l*.62
    return f'<g transform="translate({x} {y}) rotate({a}) scale({s})"><path d="M{-l} 0C{-l*.9} {-b*1.15} {l*.5} {-b*1.3} {l} 0C{l*.5} {b*1.3} {-l*.9} {b*1.15} {-l} 0Z" fill="{K}" stroke="{INK}" stroke-width=".05"/><path d="M{-l*.7} 0H{l*.7}" stroke-width=".05" stroke="{INK}"/><path d="M{-l*.5} {-b*.45}Q0 {-b*.7} {l*.45} {-b*.45}M{-l*.5} {b*.45}Q0 {b*.7} {l*.45} {b*.45}" stroke-width=".028" stroke="{INK}"/></g>'
def tart(x,y,r,kind='pecan',rot=0,sy=1,lw=.8):
    # 켜켜이 접힌 물결 모양 페이스트리
    o=P(ripple(1,10,.07),lw/r,K)+''.join(P(ripple(k,10,.07*(1-(1-k)*.9),(1-k)*1.4),.28/r) for k in ((.95,.9,.85,.8) if r>12 else (.92,.83)))
    o+=P(ripple(.74,10,.05,.5),.5/r,S)
    if kind=='pecan': o+=''.join(pecan(*q) for q in [(0,-.42,8),(.4,-.13,72),(.25,.34,-40),(-.25,.34,40),(-.4,-.13,-72),(0,0,-30)])
    if kind=='egg': o+=P(ripple(.68,10,.05,.5),.01,K,'none')+''.join(f'<ellipse cx="{a}" cy="{b}" rx="{c}" ry="{e}" transform="rotate({g} {a} {b})" fill="{S}" stroke="none"/>' for a,b,c,e,g in [(-.12,-.3,.26,.16,20),(.3,-.06,.15,.2,30),(-.36,.12,.12,.09,0),(.06,.3,.2,.09,-20),(-.16,.42,.07,.05,0),(.36,.34,.06,.08,0),(-.42,-.16,.05,.06,0)])
    if kind=='corn': o+=P(ripple(.68,10,.05,.5),.01,K,'none')+'<g transform="rotate(32)">'+''.join(f'<rect x="{-.5+.2*i+.02}" y="{-.36+.18*j}" width=".16" height=".14" rx=".05" fill="{S if (i*3+j*5)%7<3 else K}" stroke-width=".035"/>' for i in range(5) for j in range(4))+'</g>'
    if kind=='choc': o+=P('M-.4 -.22Q0 -.5 .38 -.3M-.5 .1Q-.4 .4 -.1 .5',.03,'none',K)
    return f'<!--t--><g transform="translate({x} {y}) scale({r} {r*sy}) rotate({rot})">{o}</g><!--/t-->'
def finshape(w,h): # 모서리만 살짝 둥근 긴 직사각형
    return blob_rect(w,h,min(w,h)*.1)
def blob_rect(w,h,r): return Polygon([(-w/2+r,-h/2+r),(w/2-r,-h/2+r),(w/2-r,h/2-r),(-w/2+r,h/2-r)]).buffer(r)
def crumb(w,h,kind): # 윗면: 플레인은 가운데가 밝게 부풀어 갈라지고, 다른 하나는 견과와 과일 조각
    rnd=random.Random(11); o=''; q=min(1,w/9)
    if kind=='plain':
        o+=shp(Polygon([((.25+.025*np.sin(3*t+1))*w*np.cos(t),(.36+.02*np.sin(2*t))*h*np.sin(t)) for t in np.linspace(0,6.283,60)[:-1]]),0,K,'none')
        o+=curve([(-.03*w,-.25*h),(.05*w,-.14*h),(-.04*w,-.03*h),(.06*w,.1*h),(0,.25*h)],.7*q)+curve([(.05*w,-.14*h),(.13*w,-.08*h)],.4*q)+curve([(-.04*w,-.03*h),(-.12*w,.05*h)],.4*q)
        for _ in range(int(w*h/4)):
            a,b=rnd.uniform(-.43,.43),rnd.uniform(-.46,.46)
            if abs(a)>.29 or abs(b)>.4: o+=f'<circle cx="{a*w:.2f}" cy="{b*h:.2f}" r=".2" fill="{S}" stroke="none"/>'
        return o
    put=[]
    for _ in range(600):
        r=rnd.uniform(.5,1.35)*q; x,y=rnd.uniform(-w*.44+r,w*.44-r),rnd.uniform(-h*.47+r,h*.47-r)
        if any((x-a)**2+(y-b)**2<(r+e+.25)**2 for a,b,e in put): continue
        put.append((x,y,r)); t=rnd.uniform(0,6.3); z=rnd.choice((3,4,5)); st=rnd.uniform(.6,1)
        g=rotate(Polygon([(x+r*np.cos(6.283*m/z+rnd.uniform(-.3,.3)),y+st*r*np.sin(6.283*m/z+rnd.uniform(-.3,.3))) for m in range(z)]),t*57,origin=(x,y)).buffer(.16)
        o+=shp(g,.28,K if rnd.random()<.58 else S)
    return o
def fin(x,y,w,h,rot=0,kind='plain'): return f'<g transform="translate({x} {y}) rotate({rot})">{shp(finshape(w,h),.8,TONE)}{crumb(w,h,kind)}</g>'
def iced(x,y,w,h,kind='latte'): # 바닥 y+h
    k=w*.13; X=lambda t:k*t   # t: 위에서 아래 0..1
    L=lambda t:x+k*t; R=lambda t:x+w-k*t; Y=lambda t:y+h*t
    def band(a,b,f): return P(f'M{L(a)+.9:.2f} {Y(a):.2f}H{R(a)-.9:.2f}L{R(b)-.9:.2f} {Y(b):.2f}H{L(b)+.9:.2f}Z',.1,f,'none')
    o=P(f'M{x+w*.62} {y+h*.5}L{x+w*.72} {y-h*.36}',w*.1)+P(f'M{x+w*.62} {y+h*.5}L{x+w*.72} {y-h*.36}',max(w*.1-.9,.4),s=K)
    o+=P(f'M{x} {y}H{x+w}L{x+w-k} {y+h}H{x+k}Z',.9,K)
    if kind=='latte': # 위는 에스프레소, 아래는 우유로 번짐
        a,b=.16,.52; o+=P(f'M{L(a)+.9:.2f} {Y(a):.2f}H{R(a)-.9:.2f}L{R(b)-.9:.2f} {Y(b):.2f}C{x+w*.78:.2f} {Y(.74):.2f} {x+w*.72:.2f} {Y(.5):.2f} {x+w*.6:.2f} {Y(.56):.2f}S{x+w*.5:.2f} {Y(.86):.2f} {x+w*.4:.2f} {Y(.6):.2f}S{x+w*.26:.2f} {Y(.7):.2f} {L(b)+.9:.2f} {Y(.5):.2f}Z',.1,S,'none')
    else: o+=band(.16,.95,S)
    ic=[(.2,.2,12),(.5,.24,-14),(.3,.4,-8)]
    for a,b,r in ic:
        q=w*.24; o+=f'<rect x="{x+w*a:.2f}" y="{Y(b):.2f}" width="{q:.2f}" height="{q:.2f}" rx="{q*.16:.2f}" transform="rotate({r} {x+w*a+q/2:.2f} {Y(b)+q/2:.2f})" fill="none" stroke="{K}" stroke-width="{max(w*.028,.45):.2f}"/>'
    # 납작한 뚜껑: 테두리 한 단과 낮은 윗면, 빨대는 가운데 구멍으로
    o+=P(f'M{x-1} {y}V{y-h*.05}H{x+w+1}V{y}Z',.9,K)+P(f'M{x+w*.04} {y-h*.05}V{y-h*.078}H{x+w*.96}V{y-h*.05}',.7,K)
    return o+P(f'M{x+w*.67} {y-h*.085}L{x+w*.72} {y-h*.36}',w*.1)
def tray(x,y,w,h,logo=0): return P(f'M{x} {y}H{x+w}V{y+h}H{x}Z',1,K)+P(f'M{x} {y+1.8}H{x+w}',.35)+(LG(x+w/2-logo/2,y+h/2-logo*.31+.6,logo,INK) if logo else '')
WHITE=K # 컵은 바탕색이 비치게 선으로만
def hot(x,y,w,h=None,ly=None,lw=None): # 10oz 종이컵, 가운데 로고, 납작한 뚜껑. ly는 로고 가운데 높이(0..1)
    h=h or w*1.08; k=min(w*.15,h*.14); g=w*(lw or .6); t=y+h*(ly or .5)-g*.38
    return P(f'M{x} {y}H{x+w}L{x+w-k} {y+h}H{x+k}Z',.9,WHITE)+LG(x+w/2-g/2,t,g,INK)+P(f'M{x-1} {y}V{y-w*.075}H{x+w+1}V{y}Z',.9,WHITE)+P(f'M{x+w*.05} {y-w*.075}V{y-w*.13}H{x+w*.95}V{y-w*.075}',.8,WHITE)
def sleeve4(x,y,w,h): # 캐리어
    return P(f'M{x} {y}H{x+w}L{x+w-2.4} {y+h}H{x+2.4}Z',1,K)+P(f'M{x+.4} {y+h*.24}H{x+w-.4}',.35)
def windowbox(x,y,w,h): # 손잡이와 창이 있는 디저트 상자, 손잡이 꼭대기 y
    return P(f'M{x+w*.32} {y+8}V{y+3}Q{x+w*.32} {y} {x+w*.42} {y}H{x+w*.58}Q{x+w*.68} {y} {x+w*.68} {y+3}V{y+8}',1)+P(f'M{x} {y+8}H{x+w}V{y+h}H{x}Z',1,K)+f'<rect x="{x+3}" y="{y+11.4}" width="{w-6}" height="{h-14.8}" rx="1.4" stroke-width=".6"/>'
# 옆모습의 짐: 로고 상자 위에 아이스 음료와 열린 디저트 상자
def load_side():
    o=P('M97 154H163V177H97Z',1,K)+P('M95.6 154H164.4V159H95.6Z',1,K)+LG(137,161.4,18,INK)
    o+=iced(97.8,129.2,14,24.8,'latte')+hot(113.4,134.6,17,19.4)
    o+=fin(137,137,8.6,20,-7)+fin(158.4,138.6,7.6,17,9,'nut')+tart(148.6,134.6,11.4,'pecan',8)+tray(131.4,143,31.4,11)
    return o
def loads_back():
    c=hot(55.6,194,15.4,28,.29)+iced(73.4,192.4,13,26,'latte')+P('M70 213V188Q70 182.6 72 182.6T74 188V213',.9,K)+sleeve4(53.6,209,37,14)
    b=windowbox(116.4,182,37,38)+tart(127.4,206.6,8.6,'egg')+tart(143.4,206.6,8.6,'pecan',10)
    return c+b
def latte(x,y,r,sy=.56):
    t=lambda b:f'<g transform="translate({x} {y}) scale(1 {sy})">{b}</g>'
    o=ell(x,y+r*.62,r*1.55,r*1.55*sy,.9)+ell(x,y+r*.6,r*.95,r*.95*sy,.35)
    o+=P(f'M{x+r*.86} {y+r*.12}C{x+r*1.6} {y-r*.1} {x+r*1.5} {y+r*.62} {x+r*.7} {y+r*.5}',1.5)+P(f'M{x-r} {y}C{x-r} {y+r*.55} {x-r*.6} {y+r*.86} {x-r*.42} {y+r*.9}H{x+r*.42}C{x+r*.6} {y+r*.86} {x+r} {y+r*.55} {x+r} {y}Z',.9,K)
    o+=ell(x,y,r,r*sy,.9)+ell(x,y,r*.86,r*.86*sy,.4,S)
    def wing(w,b,tip,th): # 가운데가 아래로 뾰족하고 양끝이 가늘게 감기는 한 겹
        p=lambda x,y:f'{x*r:.2f} {y*r:.2f}'; m=b*.45+tip*.55
        return f'<path d="M{p(0,b)}C{p(w*.5,b-.05)} {p(w*1.16,m+.06)} {p(w*.86,tip)}C{p(w*.92,m)} {p(w*.42,b-th*1.02)} {p(0,b-th*.8)}C{p(-w*.42,b-th*1.02)} {p(-w*.92,m)} {p(-w*.86,tip)}C{p(-w*1.16,m+.06)} {p(-w*.5,b-.05)} {p(0,b)}Z" fill="{K}" stroke="none"/>'
    lv=wing(.78,.76,-.3,.27)+wing(.6,.46,-.36,.26)+wing(.42,.17,-.42,.22)
    lv+=f'<path d="M0 {-.05*r:.2f}C{.12*r:.2f} {-.16*r:.2f} {.3*r:.2f} {-.3*r:.2f} {.25*r:.2f} {-.5*r:.2f}C{.21*r:.2f} {-.66*r:.2f} {.05*r:.2f} {-.64*r:.2f} 0 {-.5*r:.2f}C{-.05*r:.2f} {-.64*r:.2f} {-.21*r:.2f} {-.66*r:.2f} {-.25*r:.2f} {-.5*r:.2f}C{-.3*r:.2f} {-.3*r:.2f} {-.12*r:.2f} {-.16*r:.2f} 0 {-.05*r:.2f}Z" fill="{K}" stroke="none"/>'
    return o+t(lv)
def plate(x,y,r,sy=.5): return ell(x,y,r,r*sy,.9)+ell(x,y+.3,r*.74,r*.74*sy,.35)
def ptart(x,y,r,k,rot=0,sy=.55): # 두께가 있는 타르트
    return ''.join(f'<g transform="translate({x} {y-i}) scale({r} {r*sy})">{P(ripple(.93+.02*i,10,.06),.5/r,K)}</g>' for i in range(0,4))+tart(x,y-4,r,k,rot,sy)
def pfin(x,y,w,h,kind,rot=62,sy=.6,t=3): # 비스듬히 본 한 덩어리, 옆면은 짙게
    top=scale(rotate(finshape(w,h),rot,origin=(0,0)),1,sy,origin=(0,0))
    bot=translate(top,0,t)
    body=MultiPoint(list(top.exterior.coords)+list(bot.exterior.coords)).convex_hull
    side=body.difference(top).buffer(-.75); rnd=random.Random(4); b=body.bounds # 옆면은 구운 결만 점으로
    dots=''.join(f'<circle cx="{p.x:.2f}" cy="{p.y:.2f}" r=".22" fill="{S}" stroke="none"/>' for p in (Point(rnd.uniform(b[0],b[2]),rnd.uniform(b[1],b[3])) for _ in range(110)) if side.contains(p))
    return G(x,y-t/2,1,shp(body,.9,TONE)+dots+shp(top,.7,TONE)+f'<g transform="scale(1 {sy}) rotate({rot})">{crumb(w,h,kind)}</g>')

# ---------- 사람
# ===== 옆모습
def side(st):
    solid=st=='B'; tall=st=='C'
    hd=(80.5,101) if not tall else (79.6,99)
    # 바지
    wide=tall
    fl=tube([(77,166,25),(85,188,20 if wide else 17.5),(94,210,18 if wide else 13.5),(100,228,18 if wide else 11.6),(105,243,18.5 if wide else 10.4)])
    rl=tube([(73,166,24),(74,190,20 if wide else 17),(73,211,18 if wide else 13.6),(62,228,17 if wide else 11.6),(51,241,16.5 if wide else 10)])
    fs=blob([(101,243),(108.5,241.5),(110.5,246),(117,248.4),(121,250.4),(120.4,253.6),(110,254.4),(102.6,255.4),(100,252)])
    rs=blob([(47.6,236.6),(55,242.6),(55,246.6),(57.4,252),(56.6,255.2),(53,255.4),(48.6,250.4),(43.4,243.6),(44,238.6)])
    # 몸통: 짐 때문에 살짝 뒤로 젖힘
    body=sm(U([tube([(77,117,9),(76.6,122,17),(76.4,132,24.5),(77.4,146,23.4),(77.6,158,22.6),(76.4,170,25),(76,178,26)])]),1)
    neck=tube([(hd[0]-2.6,hd[1]+5,8.8),(77.4,113,9),(77,121,11)])
    arm=sm(U([tube([(75,126,12.6),(75.4,138,11.6),(79.4,152,10.6),(84,160,10.2),(90,164,9.6)]),Point(75,126).buffer(6.3)]),.8)
    fore=sm(tube([(82,158.4,9),(91,165,8.2),(102,171,6.6),(110,173.6,5.6)],True),.6)
    hand=blob([(108,170.6),(116,172.6),(125,175.4),(130.6,176),(131.6,178),(128,179.4),(121,179.6),(113,178.4),(107,176.6)])
    # 짐
    top=133.6
    load=load_side()
    farh=P('M163 164.4Q166.6 163.6 167 167L166.8 175Q166 178.6 163 177.8M163 168.6H166.8M163 172.6H166.8',.8,K)
    # 머리
    x,y=hd; T=lambda p:[(x+a,y+b) for a,b in p]
    face=Polygon(np.r_[cr(T([(4.5,-9.6),(7.6,-6.6),(8.3,-2.6)])),T([(8.2,-1.6)]),cr(T([(8.4,-.9),(10.7,2.5),(10.2,3.6),(8.7,3.8)])),T([(9.5,5.3),(8.7,6),(9.2,7.3)]),cr(T([(8.6,8),(8.5,10),(6.6,11.2),(3,10.4),(-1,7.6),(-4,4),(-6,-2),(-3,-9)]))]).buffer(0)
    if st=='B': hair=U([blob(T([(6.6,-9.4),(2,-12.4),(-5,-11.4),(-10,-5.6),(-9.8,1),(-6.6,5.4),(-3.6,6.6),(-2.4,1.4),(-.4,-1.6),(2.6,-4),(6.6,-6.2),(8,-7.6)])),Point(x-10.6,y-8.6).buffer(4.6)])
    else: hair=blob(T([(8,-7),(6.6,-11.2),(0,-13.4),(-7,-11.4),(-10.6,-5.6),(-10,1.4),(-7.6,6),(-5.4,6.6),(-3.6,3),(-2.6,-2.6),(1.6,-5.2),(6,-6)]))
    ear=blob(T([(-3,-.6),(-.8,-1.4),(0,.6),(-1.4,3.2),(-3,2.6)]))
    hat=''
    if tall:
        hair=blob(T([(7,-7),(5,-11.6),(-1,-13),(-8,-10.6),(-11,-4.6),(-10.6,3),(-10.8,9),(-8,12.4),(-4.6,10.4),(-3,4),(-2,-2),(2,-5),(6,-6)]))
    # 앞치마
    apr=blob([(83,125),(88.4,131),(89.6,145),(90,157),(93,172),(100.6,192),(103.4,205),(94,208.4),(80,208.6),(72.6,206),(73,186),(72.6,170),(74.6,159),(80,154),(81.6,140),(81,130)])
    allg=U([fl,rl,fs,rs,body,neck,arm,fore,hand,face,hair,apr])
    o=HA(allg)
    F={'A':dict(tr=K,sh=K,ap=S,ln=S),'B':dict(tr=S,sh=S,ap=S,ln=K),'C':dict(tr=S,sh=K,ap=K,ln=S)}[st]
    L=F['ln']; tl=K if F['tr']==S else S
    far=tube([(80,128,10),(88,146,9),(98,160,8)],True)
    o+=shp(rs,.8,S)+P('M46.4 247L54.4 254.4',.5,s=K)
    o+=shp(rl,.9,F['tr'])+shp(fs,.8,S)+P('M101.4 253H120',.5,s=K)
    o+=shp(fl,.9,F['tr'],S)
    if F['tr']==S: o+=curve([(77.4,192),(79.4,206),(77,218)],.6,K)+curve([(88,194),(96,212),(103,238)],.45,K)
    else: o+=curve([(88,212),(92,214),(96,213)],.45)+curve([(66,214),(70,217)],.45)+curve([(97.6,236.6),(102,238),(107.6,236.6)],.45)+curve([(83,196),(90,214),(97,232)],.35)
    o+=shp(neck,.8)+shp(body,.9,F['sh'])
    # 셔츠 깃
    o+=curve([(72.6,118.6),(77,121.4),(82.4,118)],.7,L if solid else S)
    ap=apr.intersection(U([body.buffer(.2),fl.buffer(2.4),Polygon([(72,160),(106,160),(106,210),(72,210)])]))
    ap=sm(ap,.6); o+=shp(ap,.9,F['ap'],S if not solid else K)
    al=K if F['ap']==S else S
    o+=curve([(80,119.6),(82.6,124),(84,128)],1.3,S if F['sh']==K else K)
    o+=curve([(65.4,161.4),(76,163.6),(90,162)],1.5,K if F['ap']==S and F['sh']==S else S)
    if F['ap']==S: o+=curve([(74,163.4),(82,164),(91,162.4)],.6,K)
    o+=curve([(65.4,161.4),(61.4,170),(60.6,181)],1.1,S if F['tr']==K else S)+curve([(65.6,162),(64.6,172),(66,184)],1.1,S if F['tr']==K else K)
    o+=P('M82 176L95 174.6L98 188L84.4 189.6Z',.55,s=al)
    o+=curve([(88,196),(92,202),(94,207)],.4,al)
    o+=shp(face,.8)+shp(ear,.6)+shp(hair,.6,S)
    if not tall: o+=curve(T([(4.4,-.6),(5.8,.1),(7,-.4)]),.55)+curve(T([(4,-3),(6,-3.7),(7.2,-3.2)]),.45)+curve(T([(6.8,6.1),(8.6,6)]),.4)
    o+=curve(T([(-8.6,-4),(-4,-7.6),(3,-9)]),.4,K)+curve(T([(-8.4,0),(-5.4,-4),(0,-7)]),.4,K)
    o+=load+farh
    o+=shp(fore,.8)+shp(hand,.8)+curve([(118,176.4),(125,177.6),(131,177.6)],.45)
    o+=shp(arm,.9,F['sh'],S if F['sh']==K else K)
    cuff=LineString([(85.4,167),(92.6,156.4)]).buffer(2.4,cap_style=2)
    o+=shp(cuff,.8,F['sh'],S if F['sh']==K else K)
    o+=curve([(80,146),(78,152),(81,155)],.45,L)
    return o

# ===== 뒷모습 (가운데 x=104)
def back(st,hr=None):
    solid=st=='B'; wide=st=='C'
    F={'A':dict(tr=K,sh=K,ap=S,ln=S),'B':dict(tr=S,sh=S,ap=S,ln=K),'C':dict(tr=S,sh=K,ap=K,ln=S)}[st]
    L=F['ln']; oc=lambda c:K if c==S else S
    w=1.35 if wide else 1
    # 왼발은 딛고 오른발은 뒤로 차올림
    ll=tube([(97.4,170,20),(96.6,190,17.4*w**.5),(96,212,13.4*w),(96.2,232,11*w),(96.4,247,10.4*w)])
    rl=tube([(110.8,170,20),(111.6,190,17.4*w**.5),(112.4,210,13.8*w),(113,226,11.8*w),(113.4,237,10.8*w)])
    ls=blob([(91.6,246),(96.4,245.4),(101.4,246),(102,252),(100.6,256),(96,256.6),(91.6,256),(90.8,251.6)])
    rs=blob([(108.6,236),(113.4,235),(118.2,236),(119.2,243),(118.2,251),(114.4,254.4),(110.4,252.4),(108.2,244)])
    body=sm(blob([(98.6,120),(104,121),(109.4,120),(118,123.4),(124.4,128),(125,137),(122.4,150),(121,161),(122.6,172),(122.4,180),(104,181.6),(85.6,180),(85.4,172),(87,161),(85.6,150),(83,137),(83.6,128),(90,123.4)]),.8)
    neck=tube([(104,108,10.4),(104,116,10),(104,123,12.6)])
    aL=tube([(88.6,128.4,12.4),(83.4,142,11.4),(79.8,154,10.4),(78.4,160,10)]); aR=tube([(119.4,128.4,12.4),(124.6,142,11.4),(128.2,154,10.4),(129.6,160,10)])
    fL=tube([(77.8,161.4,8.8),(75.6,170,8),(73.4,180,6)]); fR=tube([(130.2,161.4,8.8),(132.4,170,8),(134.6,180,6)])
    hL=blob([(70,180.4),(73.4,179),(76.8,181),(77,186),(74.4,189.6),(70.4,189),(68.6,185)]); hR=blob([(138,180.4),(134.6,179),(131.2,181),(131,186),(133.6,189.6),(137.6,189),(139.4,185)])
    x,y=104,101
    T=lambda p:[(x+a,y+b) for a,b in p]
    head=blob(T([(0,-12.4),(6.4,-10.4),(8.9,-4),(8.4,3),(6,9),(0,11.6),(-6,9),(-8.4,3),(-8.9,-4),(-6.4,-10.4)]))
    hr=hr or st
    if hr=='A': hair=blob(T([(0,-13.2),(7,-11),(9.6,-4),(8.6,3),(6.4,7),(3,9),(0,8.4),(-3,9),(-6.4,7),(-8.6,3),(-9.6,-4),(-7,-11)]))
    if hr=='B': hair=U([blob(T([(0,-12.6),(6.8,-10.6),(9.2,-4),(8,3),(4.6,7.6),(0,9.4),(-4.6,7.6),(-8,3),(-9.2,-4),(-6.8,-10.6)])),Point(x,y-11.6).buffer(5)])
    if hr=='C': hair=blob(T([(0,-13.2),(7,-11),(10,-4),(10.6,4),(11.4,12),(8,15),(0,16),(-8,15),(-11.4,12),(-10.6,4),(-10,-4),(-7,-11)]))
    eL=blob(T([(-8.6,-1.6),(-10.6,-1.4),(-10.4,2),(-8.4,4)])); eR=blob(T([(8.6,-1.6),(10.6,-1.4),(10.4,2),(8.4,4)]))
    sL=blob([(88,163),(92,166),(93.6,186),(92.8,209),(86,209),(83.4,196),(85,178)]); sR=blob([(120,163),(116,166),(114.4,186),(115.2,209),(122,209),(124.6,196),(123,178)])
    lo=Polygon([(60,162.6),(150,162.6),(150,220),(60,220)]); sL,sR=sL.intersection(lo),sR.intersection(lo)
    c=loads_back(); b=''
    aL=U([aL,Point(88.6,128.4).buffer(6.2)]);aR=U([aR,Point(119.4,128.4).buffer(6.2)]); tor=sm(U([body,aL,aR]),.9)
    allg=U([ll,rl,ls,rs,body,aL,aR,fL,fR,hL,hR,head,hair,sL,sR])
    so=S if F['sh']==K else K
    o=HA(allg)+halo(c+b,3)
    o+=shp(rs,.8,S)+curve([(110.6,241),(113.8,242),(116.8,241)],.5,K)+curve([(110.6,246),(114,247),(116.8,246)],.5,K)
    o+=shp(ls,.8,S)+P('M91.6 253H101.4',.5,s=K)
    o+=shp(rl,.9,F['tr'],S)+shp(ll,.9,F['tr'],S)
    t=oc(F['tr'])
    o+=curve([(104,178),(104,186),(103.6,194)],.6,t)+curve([(92,236),(96,237.4),(100.6,236)],.4,t)+curve([(92.4,212),(95,214)],.4,t)+curve([(115.6,208),(112,211)],.4,t)
    if F['tr']==S: o+=curve([(104,194),(104.4,206),(104.4,216)],.9,K)
    o+=shp(neck,.8)+shp(tor,.9,F['sh'],S)
    o+=shp(sL,.9,F['ap'],S if not solid else K)+shp(sR,.9,F['ap'],S if not solid else K)
    # 목끈과 허리 매듭
    sc=S if F['sh']==K else K
    o+=curve([(97.4,121),(96,140),(89,163)],1.5,sc)+curve([(110.6,121),(112,140),(119,163)],1.5,sc)
    o+=curve([(86.6,163.4),(104,165.6),(121.4,163.4)],1.8,sc)
    o+=curve([(104,165.4),(97,160.4),(95,164.6),(104,165.6)],1.1,sc)+curve([(104,165.4),(111,160.4),(113,164.6),(104,165.6)],1.1,sc)
    tc=S if F['tr']==K else K
    o+=curve([(103.6,166),(101,175),(101.6,187)],1.2,tc)+curve([(104.4,166),(107,176),(106,190)],1.2,tc)
    o+=curve([(98,119.8),(104,123.6),(110,119.8)],.8,so)
    if F['sh']==K: o+=curve([(92,128),(104,130.6),(116,128)],.4)
    o+=c+b+shp(fL,.8)+shp(fR,.8)+shp(hL,.8)+shp(hR,.8)
    for q in (0,1):
        m=lambda p:[(208-a if q else a,b_) for a,b_ in p]
        o+=curve(m([(70.6,184),(73,185),(76,184.4)]),.4)
        o+=curve(m([(89,127),(90.4,134),(89.4,142)]),.45,so)
        o+=shp(LineString(m([(72.8,159.6),(83.2,162.6)])).buffer(2.3,cap_style=2),.8,F['sh'],so)
        o+=curve(m([(90,140),(88.4,150),(88.6,156)]),.4,L)
    o+=(shp(eL,.7)+shp(eR,.7) if hr!='C' else '')+shp(head,.8)+shp(hair,.6,S)
    o+=curve(T([(-5.6,-5),(-1,-8.6),(4,-8)]),.4,K)+curve(T([(-6,0),(-2,-4),(4,-4.4)]),.4,K)
    if hr=='C': o+=curve(T([(-5,4),(-5.6,12)]),.4,K)+curve(T([(5,4),(5.6,12)]),.4,K)+curve(T([(0,2),(0,13)]),.4,K)
    return o
def arm(m):
    d=P('M33 288L39.4 263Q41 248 46 240Q50.6 235.6 53.8 240.4L53.6 257Q60 252.6 68 247.2Q73.4 245 74.4 249Q74 252.6 67.4 257.4Q59.6 263.4 57 273L51 293Z',1,K)+P('M53.6 257Q51 260 50.4 264',.7)+P('M31.4 276L58.6 285L36 372H-22L6 322Z',1.1,TONE)+''.join(P(f'M{29.2+27*t:.1f} {282.6+9*t:.1f}Q{8+37*t:.1f} {322+3*t:.1f} {-20+56*t:.1f} 372',.55) for t in (.12,.27,.42,.57,.72,.87))+P('M29.2 282.6L56.6 291.4',1)
    return f'<g transform="translate(208 0) scale(-1 1)">{d}</g>' if m else d
def pov2():
    st=''.join(f'<circle cx="{a}" cy="{b}" r="{r}" fill="{K}" stroke="none"/>' for a,b,r in[(138.6,190,23),(122,214,16),(146,215,18)])+P('M56 176H108V222H56Z',6,K,K)+P('M71 178L72 167',9,K,K)+P('M50 218H158V278H50Z',5,K,K)
    st+=iced(54,181.4,24.6,41,'latte')+hot(80.4,188.6,31,33.6)
    st+=fin(119,194,13,38,-6)+tart(138.6,190,18.4,'pecan',6)+tart(122,214.6,13,'egg')+tart(146,215,14,'corn')
    st+=P('M52 220H156V276H52Z',1.3,K)+P('M50 220H158V225H50Z',1.3,K)+LG(86,234,36,INK)
    return st+halo(arm(0)+arm(1),4)
def bag(x,y,w,h,z=True): # 로고 있는 종이봉투, 손잡이 꼭대기가 (x+w/2, y)
    return P(f'M{x+w*.3} {y+9}V{y+3}Q{x+w*.3} {y} {x+w*.42} {y}H{x+w*.58}Q{x+w*.7} {y} {x+w*.7} {y+3}V{y+9}',.8)+P(f'M{x} {y+8}H{x+w}L{x+w} {y+8+h}H{x}Z',.9,K)+P(f'M{x} {y+11}H{x+w}',.3)+LG(x+w*.2,y+8+h*.32,w*.6,INK)
def coat(logo=False): # 처음 뒷모습: 옷 전체를 한 색으로
    legs=P('M90 200L89 236L88.6 249H96.6L99.5 226L102 200Z',.9,K)+P('M105 200L107.6 224L110.4 240L117.4 238.4L118 216L117.4 200Z',.9,K)
    shoes=P('M87.8 249H97.2L97.8 254.6Q93 257 87.4 254.8Z',.8,S)+P('M110 239.4L117.8 237.6L119.4 244.6Q116 249.6 112.4 248Z',.8,S)
    coat=P('M98 121.5Q90 124 85.6 126.8Q82.4 129.4 82.4 136L85 165Q84.6 186 80.6 207.6Q104 212.4 127.2 207.4Q123.2 186 123 165L125.6 136Q125.6 129.4 122.4 126.8Q118 124 110 121.5Q104 125 98 121.5Z',.8,S)
    det=P('M104 176L103.4 210',.7,s=K)+P('M97 122.4Q104 129.4 111 122.4',.6,s=K)
    aL=P('M87.6 126.6Q81 128.6 78.8 136L71.6 158L66.6 176.6L72.8 178.4L80 161L88.4 143Z',.8,S)+P('M88 145L80.4 161.4L73.6 178',.6,s=K)
    aR=P('M120.4 126.6Q127 128.6 129.2 136L136.4 158L141.4 176.6L135.2 178.4L128 161L119.6 143Z',.8,S)+P('M120 145L127.6 161.4L134.4 178',.6,s=K)
    hL=P('M66.8 177.4L72.4 179Q73.4 183.4 71 186.6Q67.8 188.6 65.6 186Q64.8 181.4 66.8 177.4Z',.8,K); hR=P('M141.2 177.4L135.6 179Q134.6 183.4 137 186.6Q140.2 188.6 142.4 186Q143.2 181.4 141.2 177.4Z',.8,K)
    neck=P('M100.4 113V122.6Q104 125.4 107.6 122.6V113Z',.8,K)
    head=P('M104 93.6Q94 94 93.4 104Q92.8 111 92 116.6Q98 119.6 104 119.4T116 116.6Q115.2 111 114.6 104Q114 94 104 93.6Z',.8,S)+P('M104.6 95Q101 98 100.4 104M97.6 108L97 117.4M110.6 108L111 117.4M104 110V118.6',.35,s=K)
    c=G(66,184,1,hot(-13,12.4,16.6,31,.3)+iced(8.4,11,13,26,'black')+P('M3.4 34V4Q3.4 -1.6 5.6 -1.6T7.8 4V34',.9,K)+sleeve4(-15,30,41,15.6))
    b=bag(123,184,34,34) if logo else windowbox(119,184,40,42)+tart(134.6,210.6,8.4,'egg')+tart(149.4,210.6,8.4,'pecan',10)
    return halo(legs+shoes+c.replace('<defs>','')+b+hL+hR+aL+aR+neck+coat+det+head,5)

# 카드 주인공: 짧은 머리, 품이 넉넉한 검은 재킷과 통 넓은 바지
TONE='#C3AF7D' # 크라프트보다 한 톤 짙은 니트 옷
def along(pts,fr,w=.4,s_=S): # 팔을 따라가는 골지 줄
    q=cr(pts); xy,wd=q[:,:2],q[:,2:]/2; t=np.gradient(xy,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; n=np.c_[-t[:,1],t[:,0]]
    return ''.join(P('M'+'L'.join(f'{a:.2f} {b:.2f}' for a,b in (xy+n*wd*f)[4:]),w,s=s_) for f in fr)
def ribs(g,lines,w=.4): # 옷 모양 안에만 줄을 긋기
    o=''
    for l in lines:
        z=LineString(cr(l)).intersection(g)
        for a in getattr(z,'geoms',[z]):
            if a.geom_type=='LineString' and a.length>1.5: o+=P('M'+'L'.join(f'{x:.2f} {y:.2f}' for x,y in a.coords),w)
    return o
def my_head(x,y,k=1):
    face=Polygon(np.r_[cr([(4.5,-9.6),(7.6,-6.6),(8.3,-2.6)]),[(8.2,-1.6)],cr([(8.4,-.9),(10.5,2.6),(10,3.6),(8.7,3.8)]),[(9.4,5.3),(8.7,6),(9.1,7.2)],cr([(8.5,8),(8.4,10),(6.4,11.3),(2.6,10.4),(-1.6,7.4),(-4,4),(-6,-2),(-3,-9)])]).buffer(0)
    hair=blob([(8.9,-3.6),(9.9,-6.4),(9.2,-10.6),(5,-14),(-1.6,-14.6),(-7.8,-12),(-10.6,-6),(-10,-.2),(-8.2,3.8),(-6,6),(-4.8,3),(-4,-.6),(-2.4,-2.6),(-.8,-1.2),(0,1),(.9,-1.8),(2.2,-4.6),(4.4,-3.8),(5.4,-5),(7.2,-3.4)])
    o=shp(tube([(-3,4,9),(-3.4,12,9.2),(-3.6,20,11)]),.8)+shp(face,.8)+shp(hair,.6,S)+shp(blob([(-3,-.6),(-.8,-1.4),(0,.6),(-1.4,3.2),(-3,2.6)]),.6)
    o+=curve([(4.4,-2.6),(5.8,-3.1),(7.2,-2.8)],.55)+curve([(4.3,.1),(5.7,-.7),(7,.1)],.6)+P('M9 6.1Q7.7 6.5 6.7 5.6',.5)
    o+=curve([(8,-5.4),(7,-9.4),(2.6,-12.2)],.4,K)+curve([(4.6,-5.6),(3.4,-8.8),(-.8,-11)],.4,K)+curve([(.6,-5),(-1.4,-8),(-5,-9)],.4,K)+curve([(-8.4,-5),(-6.8,-2),(-6.8,1.6)],.35,K)
    return G(x,y,k,o)
def me_side():
    fl=tube([(77,166,26),(86,188,22),(95,210,20),(101,228,20),(105,243,21)]); rl=tube([(74,170,21),(74,190,22),(72,211,20),(61,228,19),(50.6,240,18)])
    fs=blob([(100,243),(108.5,241.5),(111,246.4),(117,248.6),(121,250.6),(120.4,253.8),(110,254.6),(102.6,255.4),(99.4,252)])
    rs=blob([(46.6,236.6),(55,242.6),(55,246.6),(57.4,252),(56.6,255.2),(53,255.4),(48.6,250.4),(43,243.6),(43.4,238.6)])
    jk=sm(blob([(72.6,117.4),(66.4,121.4),(62.6,130),(61.4,144),(61.6,160),(60.6,176),(60.4,189.6),(76,191.4),(89.6,190),(89.4,172),(88.6,152),(87.6,136),(83.4,122.4),(79,118.4)]),.8)
    jk=sm(blob([(72.6,117.8),(66.4,121.4),(62.8,130),(61.6,144),(61.6,160),(60.8,176),(60.8,189.4),(76,191.2),(91.6,189.4),(91.8,176),(91.6,160),(90.6,144),(88.2,131),(83.6,121.6),(78.4,119)]),.6)
    ARM=[(75,127,15.6),(74.8,140,15),(78.4,153,14.6),(85,161.4,13.6),(95,167,11.4),(102.6,170,10)]
    sh=blob([(80,118),(85.6,123),(90,134),(91.8,150),(92.4,170),(92.6,186),(86,187),(84,150)])
    arm=sm(U([tube([(75,127,15.6),(74.8,140,15),(78.4,153,14.6),(85,161.4,13.6),(95,167,11.4),(102.6,170,10)]),Point(75,127).buffer(7.8)]),1)
    hand=blob([(101,167.6),(108,170.4),(116,172.6),(125,175.4),(130.6,176),(131.6,178),(128,179.4),(121,179.6),(113,178.8),(104,177.2),(100,174)])
    farh=P('M163 164.4Q166.6 163.6 167 167L166.8 175Q166 178.6 163 177.8M163 168.6H166.8M163 172.6H166.8',.8,K)
    hd=Polygon([(70,86),(91,86),(92,116),(70,116)])
    o=HA(U([fl,rl,fs,rs,jk,sh,arm,hand]))+HA(Point(80.6,100).buffer(12.4),0)
    o+=shp(rs,.8,S)+P('M46 247L54.4 254.4',.5,s=K)+shp(rl,.9)+shp(fs,.8,S)+P('M101.4 253H120',.5,s=K)+shp(fl,.9)
    o+=curve([(88,198),(97,216),(104,238)],.4)+curve([(66,206),(60,218)],.4)
    o+=my_head(80.8,101)+shp(jk,.9,TONE)+ribs(jk,[[(66+3*i,116),(62.6+3.2*i,150),(62+3.2*i,184.6)] for i in range(0,10)])
    o+=curve([(60.8,184.6),(76,186.4),(91.4,184.6)],.8)+shp(tube([(71.8,118.4,3.4),(77.6,121,3.6),(83.4,119.6,3.4)],True),.8,TONE)
    o+=load_side()+farh+shp(hand,.8)+curve([(118,176.4),(125,177.6),(131,177.6)],.45)
    o+=shp(arm,.9,TONE)+along(ARM,(-.66,-.33,0,.33,.66))+shp(LineString([(98.8,175.4),(102.4,164.4)]).buffer(2.2,cap_style=2),.8,TONE)
    return o
def me_back():
    ll=tube([(97,170,22),(96,190,21),(95.4,212,19.6),(95.4,232,19.6),(95.6,248,20)]); rl=tube([(111,170,22),(112.4,190,21),(113.4,210,19.4),(113.8,226,18.8),(114,239,18.6)])
    ls=blob([(90,246),(96,245.4),(102,246),(102.6,252),(101,256),(96,256.6),(91,256),(89.4,251.6)]); rs=blob([(108.8,236),(114,235),(119,236),(120,243),(119,251),(114.8,254.4),(110.6,252.4),(108.2,244)])
    jk=blob([(98,120),(104,121.4),(110,120),(118.4,123.6),(124.6,128.6),(125.2,140),(123.4,156),(123.6,172),(124.4,186),(104,188),(83.6,186),(84.4,172),(84.6,156),(82.8,140),(83.4,128.6),(89.6,123.6)])
    aL=U([tube([(89.4,129.4,13.6),(83,144,12.8),(78,159,12),(74.2,176.4,10.4)]),Point(89.4,129.4).buffer(6.8)]); aR=affine_transform(aL,[-1,0,0,1,208,0])
    hL=blob([(70,172),(73.4,171),(76.8,173),(76.6,184),(74.6,188.4),(70.8,188.4),(69,184)]); hR=affine_transform(hL,[-1,0,0,1,208,0]); tor=sm(U([jk,aL,aR]),.9)
    x,y=104,101; T=lambda p:[(x+a,y+b) for a,b in p]
    head=blob(T([(0,-12.4),(6.4,-10.4),(8.9,-4),(8.2,3),(6,8.4),(0,11),(-6,8.4),(-8.2,3),(-8.9,-4),(-6.4,-10.4)]))
    hair=blob(T([(1.6,-15.4),(7.6,-13),(10.2,-6.4),(8.9,1),(6.8,5.4),(3.4,7.4),(0,7),(-3.4,7.4),(-6.8,5.4),(-8.9,1),(-9.8,-6),(-6.4,-13)]))
    eL=blob(T([(-8.4,-1.6),(-10.6,-1.4),(-10.4,2),(-8.2,4)])); eR=blob(T([(8.4,-1.6),(10.6,-1.4),(10.4,2),(8.2,4)]))
    o=HA(U([ll,rl,ls,rs,tor,hL,hR,head,hair]))
    c=G(66,184,1,hot(-13,12.4,16.6,31,.3)+iced(8.4,11,13,26,'black')+P('M3.4 34V4Q3.4 -1.6 5.6 -1.6T7.8 4V34',.9,K)+sleeve4(-15,30,41,15.6))
    b=windowbox(116.6,184,40,42)+tart(131.4,210.6,8.4,'egg')+tart(146.6,210.6,8.4,'pecan',10)
    o+=halo(c+b,5)+shp(rs,.8,S)+curve([(110.6,246),(114,247),(117,246)],.5,K)+shp(ls,.8,S)+P('M91 253H102',.5,s=K)
    o+=shp(rl,.9)+shp(ll,.9)+c+b+shp(hL,.8)+shp(hR,.8)
    o+=shp(tube([(104,108,10.6),(104,116,10.4),(104,123,13)]),.8)+shp(tor,.9,TONE)+ribs(blob([(92,120),(116,120),(119,140),(121,160),(123,181.8),(104,183),(85,181.8),(87,160),(89,140)]),[[(104+2.7*i,118),(104+2.9*i,150),(104+3.2*i,186)] for i in range(-6,7)])
    AP=[(89.4,129.4,13.6),(83,144,12.8),(78,159,12),(74.2,176.4,10.4)]; mr=lambda p:[(208-a,*b) for a,*b in p]
    o+=curve([(84.4,181.4),(104,183.2),(123.6,181.4)],.8)+along(AP,(-.6,-.2,.2,.6))+along(mr(AP),(-.6,-.2,.2,.6))+curve([(90.6,132),(90,144),(86.6,158)],.6)+curve([(117.4,132),(118,144),(121.4,158)],.6)
    o+=P('M69.4 171.4L79.8 173.8M138.6 171.4L128.2 173.8',.7)+shp(tube([(97.2,120.4,3.4),(104,123,3.4),(110.8,120.4,3.4)],True),.8,TONE)
    o+=shp(eL,.7)+shp(eR,.7)+shp(head,.8)+shp(hair,.6,S)+curve(T([(-5.4,-6),(0,-11),(6,-9.6)]),.4,K)+curve(T([(-6,-1),(-1,-5.6),(5.6,-4.4)]),.4,K)+curve(T([(2,-13),(5.4,-11.6),(7.6,-7.6)]),.4,K)
    return o

# ---------- 자동차: 각진 배달 밴. 긴 옆 창이 음료와 디저트 진열창
def driver(x,y,k):
    g=blob([(-15,42),(-15,25),(-10,18),(-3.4,15.6),(4,17.8),(9.4,24),(10,42)]); b=shp(g,.9,TONE)+ribs(g,[[(-13+3.2*i,14),(-13.4+3.2*i,28),(-13.4+3.2*i,44)] for i in range(8)],.5)
    b+=P('M0 26L14 28.4L22 24',7.6)+P('M0 26L14 28.4L22 24',5.9,s=TONE)+P('M20 24.6L24 23',5,s=S)+P('M20.4 24.6L24 23',3.6,s=K)
    return G(x,y,k,b+my_head(0,0))
def van():
    body='M13 236V178Q13 163 27 162L128 160.4Q137 160.4 142 166L163 196.4L184 200.6Q194 203 195 214V236Q195 238.6 192 238.6H16Q13 238.6 13 236Z'
    o=P(body,1.2,S)
    glass='M22 172Q22 169.4 24.6 169.4H102V200H22Z'; front='M108 169.4H128Q133 169.4 136 173.4L153.6 200H108Z'
    o+=f'<defs><clipPath id="g1"><path d="{glass}"/></clipPath><clipPath id="g2"><path d="{front}"/></clipPath></defs>'
    o+=P(glass,.1,K,K)+P(front,.1,K,K)
    fill=iced(25,180.4,12.2,20.4,'latte')+hot(38.6,184,14.6,16.6)
    fill+=fin(59.4,190,8.4,22,-6)+tart(72.6,187.8,11.4,'pecan',6)+fin(97,191,8,20,6,'nut')+tart(88,192,9.4,'egg')
    o+=f'<g clip-path="url(#g1)">{fill}</g><g clip-path="url(#g2)">{driver(121.6,184.6,.72)}{P("M137.4 201L143.4 189",1.6)}</g>'
    kn=lambda d,w=.6:P(d,w,s=K)
    o+=kn('M105 163V236M158.6 200Q150 212 150.4 226',.6)+kn('M13.6 204.6H156M20 165.6H128',.45)+kn('M109.6 209.6H117',1.3)+LG(72.6,208,25,K)
    o+=f'<ellipse cx="187.4" cy="211.4" rx="4" ry="5" fill="{K}" stroke="none"/>'+kn('M14 212V221',2.2)+kn('M180 224.6H195',.6)
    o+=P('M9 231H18V236.6H9ZM188 231H199V236.6H188Z',.9,K)+P('M146 197.6L150.4 197.4Q152.6 197.4 152.6 195V191.4Q152.6 189.6 150.6 189.6H147.6Q146 189.6 146 191.4Z',.8,S,K)
    for x in(47,161):
        o+=f'<path d="M{x-22} 239.4A22 22 0 0 1 {x+22} 239.4Z" fill="{K}" stroke="none"/>'
        o+=ell(x,238.6,17.2,17.2,.4,S)+ell(x,238.6,11.2,11.2,.1,K,K)+ell(x,238.6,9.6,9.6,.5)+ell(x,238.6,3.2,3.2,.6,S)+''.join(f'<circle cx="{x+6.4*math.cos(a):.2f}" cy="{238.6+6.4*math.sin(a):.2f}" r=".9" fill="{S}" stroke="none"/>' for a in [i*math.pi/4 for i in range(8)])
    return o

# ---------- 빌딩: (x, 폭, 높이, 무늬)
C0=[(4,20,64,'win'),(25,17,104,'line'),(43,21,82,'grid'),(65,18,120,'slant'),(84,15,70,'win'),(110,18,96,'fin'),(129,28,134,'step'),(158,20,112,'grid'),(179,22,78,'line')]
C2=[(108,15,50,'win'),(122,19,84,'line'),(143,23,132,'step'),(168,18,100,'grid'),(188,24,70,'slant'),(6,15,34,'win'),(22,18,48,'grid')]
C3=[(-4,22,78,'win'),(16,20,112,'line'),(38,24,92,'grid'),(60,20,118,'slant'),(82,17,86,'fin'),(100,28,146,'step'),(130,22,118,'grid'),(154,19,96,'win'),(174,20,134,'line'),(196,18,74,'grid')]
CB=[(28,16,40,'line'),(46,20,66,'grid'),(68,15,50,'win'),(86,17,82,'slant'),(108,15,46,'fin'),(126,20,60,'grid'),(150,14,38,'line'),(166,14,54,'win')]
def table():
    win='<svg x="20" y="78" width="168" height="92" viewBox="20 78 168 92">'+cloud(30,92,24)+city(170,CB)+'</svg>'+P('M20 78H188V170H20ZM62 78V170M104 78V170M146 78V170',.9)
    ch=''.join(P(f'M{x} 196V166Q{x} 160 {x+6} 160H{x+24}Q{x+30} 160 {x+30} 166V196',.9,K)+P(f'M{x+3} 180H{x+27}',.35) for x in(38,89,140))
    top=P('M12 188H196L230 256H-22Z',1.1,K)
    it=plate(150,206,18)+ptart(150,206,12.4,'pecan')+latte(60,203,11)
    it+=iced(85,187.4,17.6,29.4,'latte')+hot(107,196.4,21)
    it+=plate(48,237,22)+pfin(44.4,232.4,9.8,23,'plain')+pfin(51.8,240.2,9.8,23,'nut')
    it+=latte(158,235,13.6)+plate(106,239,19)+ptart(106,239,13.6,'egg')
    return win+ch+top+it+P('M-4 256H212',1.1)

# ---------- 카드
H1='<h1>DELIVERY<br>&amp; PICK UP</h1><p class="line">SPECIALTY COFFEE<br>HANDCRAFTED DESSERTS</p>'
def f1(st,hr=None): return scene(cloud(14,104,30)+cloud(168,92,26)+city(226,C0)+P('M-4 226H66M148 226H212',.6)+G(104-104*.88,256-257*.88,.88,back(st,hr))+P('M-4 256H212',1.1))+logo+H1
def fig(f,k): return scene(cloud(14,104,30)+cloud(168,92,26)+city(226,C0)+P('M-4 226H66M148 226H212',.6)+G(104-104*k,256-257*k,k,f())+P('M-4 256H212',1.1))+logo+H1
def f2me(): return scene(cloud(16,96,34)+city(224,C2)+P('M-4 224H46M116 224H212',.7)+me_side()+P('M-4 256H212',1.1))+logo+H1
LOGO_=logo
def f1c(logo=False,k=.8): return scene(cloud(14,104,30)+cloud(168,92,26)+city(226,C0)+P('M-4 226H66M148 226H212',.6)+G(104-104*k,256-257*k,k,coat(logo))+P('M-4 256H212',1.1))+LOGO_+H1
def f2(st): return scene(cloud(16,96,34)+city(224,C2)+P('M-4 224H212',.7)+side(st)+P('M-4 256H212',1.1))+logo+H1
f3=lambda:scene(cloud(18,100,28)+cloud(152,88,30)+city(236,C3)+pov2())+'<h1 class="top">DELIVERY<br>&amp; PICK UP</h1>'
COPY='<div class="cp"><p class="en">ANYWHERE</p><p class="ko">어디에서나, 스페셜티 커피와 크래프트 디저트</p></div>'
bk=lambda copy=COPY:scene(table())+copy+f'<p class="to"><strong>QR을 찍고 편하게<br>단체주문하세요</strong><b>order.knitcoffee.co.kr</b><br>070-7717-0613<br>서울역 소월로2길 30</p>{qr(15)}'
C4=[(2,18,44,'grid'),(22,16,78,'line'),(40,22,58,'win'),(64,18,98,'slant'),(84,21,72,'grid'),(107,27,124,'step'),(136,18,88,'grid'),(156,20,62,'fin'),(178,24,80,'line')]
f4=lambda:scene(cloud(18,104,28)+cloud(150,96,30)+city(224,C4)+P('M-4 224H212',.6)+P('M13 238V178Q13 163 27 162L128 160.4Q137 160.4 142 166L163 196.4L184 200.6Q194 203 195 214V238Z',7,K,K)+van()+P('M-4 256H212',1.1))+logo+H1

CSS=f'''@font-face{{font-family:P;src:url(file://{R}/app/public/font/pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;margin:0}}@page{{size:52mm 92mm;margin:0}}html{{overflow:hidden;background:{KRAFT}}}body{{width:52mm;height:92mm;position:relative;overflow:hidden;color:{INK};background:url(file://{R}/photos/card/kraft.jpg) 0 0/52mm 92mm;font:450 2.1mm/1.6 P;word-break:keep-all;-webkit-print-color-adjust:exact}}body>*{{position:absolute;display:block}}
.logo{{width:11mm;left:20.5mm;top:6.6mm}}.sc{{position:absolute;left:0;top:0;width:52mm;height:92mm}}.top{{top:7.4mm!important;font-size:3.6mm!important}}
h1{{left:5mm;right:5mm;top:67.4mm;text-align:center;font:800 2.9mm/1.35 'Archivo';font-stretch:125%;letter-spacing:.09em}}.line{{left:5mm;right:5mm;bottom:6.6mm;text-align:center;font:700 1.6mm/1.55 'Archivo';font-stretch:125%;letter-spacing:.08em}}
.cp{{left:4mm;right:4mm;top:7.6mm;text-align:center}}.cp .en{{font:800 4.4mm/1.2 Archivo;font-stretch:125%;letter-spacing:.07em}}.cp .ko{{font-size:1.95mm;font-weight:560;margin-top:1.5mm;letter-spacing:-.01em}}.to{{left:5.8mm;bottom:6.6mm;line-height:1.5}}.to b{{font-weight:700}}.to strong{{display:block;font-size:2.55mm;line-height:1.35;font-weight:680;letter-spacing:-.02em;margin-bottom:1.3mm}}.qr{{right:6mm;bottom:7.2mm}}'''
FONT='https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,700;125,800&display=block'
F1,F2=fig(me_back,.86),f2me()
for name,body in (('front1',F1),('front2',F2),('front3',f3()),('front4',f4()),('back',bk())):
    open(f'{O}{name}.html','w').write(f'<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="{FONT}"><style>{CSS}</style><body>{body}</body></html>')
