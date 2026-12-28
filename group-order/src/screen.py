# 4단 병풍 소개서(한 면 100x210mm, 펼치면 400x210mm, 사방 재단 여백 3mm). python3 src/screen.py && node src/screen.js
# 안쪽은 왼쪽부터 1~4면이 한 장면으로 이어지고, 바깥쪽은 왼쪽부터 뒤표지, 음료, 디저트, 앞표지입니다.
import json,re,subprocess
import card as c
from card import P,G,LG,K,S,INK,TONE,R,np,random,Image,rotate,Polygon,shp,curve,ell,iced,hot,tart,fin,latte,plate,ptart,pfin,city,cloud,halo,arm
B=R+'/build/screen/'; c.os.makedirs(B,exist_ok=True)
U=2.08 # 1mm에 그림 단위 2.08. 카드 한 장의 그림 폭(208)이 한 면이 됩니다.
won=lambda n:f'{n:,}원'
# 메뉴와 가격은 주문 사이트의 목록을 그대로 읽습니다.
M=json.loads(subprocess.run(['node','--input-type=module','-e',f"import {{MENU,BEANS,DEFAULTS,PLATE}} from '{R}/app/public/shared/menu.js';import {{RULES}} from '{R}/app/public/shared/rules.js';console.log(JSON.stringify({{MENU,BEANS,DEFAULTS,PLATE,RULES}}))"],capture_output=True,text=True,check=True).stdout)
m={x['id']:x for x in M['MENU']}

def paper(): # 카드와 같은 크라프트지 결을 펼친 크기로 잇기
    a=Image.open(R+'/photos/card/kraft.jpg').convert('RGB'); a=a.resize((614,1087)); w,h=a.size; F=Image.new('RGB',(w*2,h*2)) # 300dpi
    from PIL import ImageOps
    for i in(0,1):
        for j in(0,1):
            q=ImageOps.mirror(a) if i else a; F.paste(ImageOps.flip(q) if j else q,(i*w,j*h))
    W=Image.new('RGB',(4796,2551))
    for x in range(0,W.width,F.width):
        for y in range(0,W.height,F.height): W.paste(F,(x,y))
    W.save(B+'kraft.jpg',quality=82,dpi=(300,300))
paper()

# ---------- 디저트 아홉 가지(윗모습)
def fin2(x,y,w,h,kind,rot=0):
    if kind in('plain','nut'): return fin(x,y,w,h,rot,kind)
    rnd=random.Random(7); o=shp(c.finshape(w,h),.8,TONE); put=[]
    if kind=='salt': # 가운데가 갈라진 캐러멜 색 윗면에 소금 알갱이
        o+=curve([(-.04*w,-.32*h),(.07*w,-.16*h),(-.05*w,0),(.06*w,.16*h),(-.02*w,.32*h)],.8)+curve([(.07*w,-.16*h),(.17*w,-.08*h)],.45)+curve([(-.05*w,0),(-.16*w,.08*h)],.45)
        n,rr=26,(.5,.8)
    else: n,rr=(46,(1.1,1.9)) if kind=='almond' else (120,(.7,1.5))
    for _ in range(3000):
        r=rnd.uniform(*rr); a,b=rnd.uniform(-w/2+r+.8,w/2-r-.8),rnd.uniform(-h/2+r+.8,h/2-r-.8)
        if len(put)>=n: break
        if any((a-p)**2+(b-q)**2<(r+e+.12)**2*(.8 if kind!='salt' else 5) for p,q,e in put): continue
        put.append((a,b,r)); t=rnd.uniform(0,360)
        if kind=='salt': o+=f'<rect x="{a-r/2:.2f}" y="{b-r/2:.2f}" width="{r*1.3:.2f}" height="{r*1.3:.2f}" transform="rotate({t:.0f} {a:.2f} {b:.2f})" fill="{K}" stroke-width=".25"/>'
        elif kind=='almond': o+=f'<g transform="translate({a:.2f} {b:.2f}) rotate({t:.0f}) scale({r:.2f})"><path d="M-1.25 0C-.7 -.85 .5 -.8 1.15 0C.5 .8 -.7 .85 -1.25 0Z" fill="{K if rnd.random()<.72 else S}" stroke-width=".22"/><path d="M-.6 0H.55" stroke-width=".12"/></g>'
        else:
            g=c.blob([(a+r*rnd.uniform(.75,1.15)*np.cos(z),b+r*rnd.uniform(.75,1.15)*np.sin(z)) for z in np.linspace(0,6.28,7)[:-1]],5); o+=shp(g,.35,K if rnd.random()<.75 else S)
    return G(x,y,1,f'<g transform="rotate({rot})">{o}</g>')
def tart2(x,y,r,kind):
    if kind not in('choc','beef'): return tart(x,y,r,kind)
    rnd=random.Random(3); o=tart(x,y,r,'none')
    if kind=='choc': # 코코아 가루
        o+=''.join(f'<circle cx="{x+r*.64*q*np.cos(t):.2f}" cy="{y+r*.64*q*np.sin(t):.2f}" r="{rnd.uniform(.12,.3)*r/20:.2f}" fill="{K}" stroke="none"/>' for q,t in((rnd.random()**.5,rnd.uniform(0,6.3)) for _ in range(150)))+curve([(x-r*.05,y-r*.2),(x+r*.06,y-r*.02),(x-r*.02,y+r*.16)],.45,K)
    else:
        o+=f'<g transform="translate({x} {y}) scale({r})">{P(c.ripple(.67,10,.05,.5),.01,K,"none")}</g>'; put=[]
        for _ in range(2500):
            q=rnd.uniform(1.7,3)*r/20; d,t=r*.54*rnd.random()**.5,rnd.uniform(0,6.3); a,b=x+d*np.cos(t),y+d*np.sin(t)
            if any((a-p)**2+(b-w)**2<(q+e)**2*.5 for p,w,e in put): continue
            put.append((a,b,q)); g=c.blob([(a+q*rnd.uniform(.7,1.15)*np.cos(z),b+q*rnd.uniform(.7,1.15)*np.sin(z)) for z in np.linspace(0,6.28,7)[:-1]],5); o+=shp(g,.3,S,K)
        for _ in range(16): # 허브
            d,t,e=r*.46*rnd.random()**.5,rnd.uniform(0,6.3),rnd.uniform(0,6.3); a,b=x+d*np.cos(t),y+d*np.sin(t); o+=P(f'M{a:.2f} {b:.2f}l{.085*r*np.cos(e):.2f} {.085*r*np.sin(e):.2f}',.0225*r,s=K)
    return o

# ---------- 안쪽 네 면: 매장, 거리, 거리, 회의실을 한 바닥 선 위에 세운 건물 단면 그림. 1m는 43, 바닥은 FL
FL=206
def fit(b,k,f=.8,mn=.3): return ''.join(t if t.startswith('<!--t-->') else re.sub(r'stroke-width="([\d.]+)"',lambda q:f'stroke-width="{max(float(q[1])*f,mn/k):.3f}"',t) for t in re.split(r'(<!--t-->.*?<!--/t-->)',b,flags=re.S)) # 줄여도 인쇄에서 끊기지 않는 선 굵기
def put(b,x,k,f=.8): return G(x-104*k,FL-256*k,k,fit(b,k,f)) # 카드의 인물을 줄여 바닥에 세우기
L=lambda d,w=.32:P(d,w)
BX=lambda x,y,w,h,lw=.45,f=K:P(f'M{x} {y}H{x+w}V{y+h}H{x}Z',lw,f)
def machine(x,y): # 에스프레소 머신, 바닥 가운데 (x,y)
    o=P(f'M{x-30} {y-4}V{y}M{x+30} {y-4}V{y}',2.4)
    o+=P(f'M{x-35} {y-10}H{x+35}V{y-4}H{x-35}Z',.9,K)+P(f'M{x-31} {y-30}H{x+31}V{y-10}H{x-31}Z',.9,K)+P(f'M{x-36} {y-44}Q{x-36} {y-47} {x-33} {y-47}H{x+33}Q{x+36} {y-47} {x+36} {y-44}V{y-29}H{x-36}Z',.9,S)
    o+=LG(x-9,y-44.6,18,K)+''.join(f'<circle cx="{x+s*27}" cy="{y-38}" r="3" fill="{K}" stroke="none"/>'+P(f'M{x+s*27} {y-38}l1.4 -1.6',.5) for s in(-1,1))
    for a in(-15,15):
        o+=P(f'M{x+a-6} {y-29}H{x+a+6}V{y-25.4}H{x+a-6}Z',.7,S)+P(f'M{x+a-5} {y-25}H{x+a+5}L{x+a+3.6} {y-22}H{x+a-3.6}Z',.6,K)+P(f'M{x+a} {y-23.6}V{y-18.4}',1.7)
        o+=P(f'M{x+a-4} {y-16.4}H{x+a+4}Q{x+a+3.6} {y-10.6} {x+a+1.8} {y-10.4}H{x+a-1.8}Q{x+a-3.6} {y-10.6} {x+a-4} {y-16.4}Z',.6,K)+P(f'M{x+a+3.8} {y-15.4}q3 .4 -.8 3',.6)
    o+=''.join(P(f'M{x+a} {y-47}h6l-.8 -5h-4.4Z',.55,K) for a in(-27,-19,-11,-3,5,13,21))
    return o
def shell(x,w,top,n): # 단면으로 자른 건물: 1층은 방, 위층은 창
    o=BX(x,top,w,FL-top,.7); c0=(w-12)/n
    for y in range(int(top)+9,58,17): o+=''.join(BX(x+6+c0*a+1.4,y,c0-2.8,11.6,.28)+L(f'M{x+6+c0*(a+.5):.2f} {y}v11.6',.2) for a in range(n))
    return o+BX(x,70,w,5,.5,S)
def shop(): # 실제 매장처럼: 벽을 채운 상부장, 컵 선반, 긴 바, 오븐
    o=shell(10,188,8,9)
    o+=BX(18,86,134,28,.55,TONE)+''.join(L(f'M{18+134/9*a:.2f} 86v28') for a in range(1,9))+''.join(f'<circle cx="{18+134/9*a+e:.2f}" cy="110.6" r=".75" fill="{S}" stroke="none"/>' for a in(1,3,5,7) for e in(-2.6,2.6))
    o+=L('M116 128H150M120 128v4M146 128v4',.6)+''.join(P(f'M{118+4.4*a:.1f} 128l-.4 -6.4h3.6l-.4 6.4',.3) for a in range(7))
    o+=BX(24,126,17,31,.5)+BX(27,129,11,8,.35,S)+L('M27 141h11M27 145h11M32.5 149v5',.3)+''.join(P(f'M44 {157-3*q}l-.7 -5h6.4l-.7 5',.3,K) for q in range(4))
    o+=BX(158,124,32,28,.6)+BX(161,129,26,16,.4,S)+P('M163 131.6h22',.7,s=K)+''.join(f'<circle cx="{165+6*a}" cy="148.6" r="1.1" stroke-width=".3"/>' for a in range(4))+BX(160,152,28,54,.45)+L('M160 170H188M160 188H188')
    o+=G(90,157,.62,fit(machine(0,0),.62,.8))
    o+=''.join(P(f'M{x} 144l1.6 8h5l1.6 -8Z',.4,K)+BX(x+.4,152,7.4,5,.4,S) for x in(122,134))
    o+=BX(16,157,140,3,.6)+BX(19,160,134,46,.55)+''.join(L(f'M{19+134/6*a:.2f} 160V206') for a in range(1,6))+L('M19 175.4H153M19 190.6H153')+''.join(P(f'M{19+134/6*(a+.5)-2:.2f} {y}h4',.8) for a in range(6) for y in(163.6,179,194.2))
    return o
def room(): # 회의실: 큰 창과 긴 테이블
    o=shell(634,188,8,9)
    o+='<svg x="646" y="90" width="164" height="68" viewBox="646 90 164 68">'+city(158,[(642,20,34,'line'),(664,16,52,'grid'),(682,22,40,'win'),(706,16,62,'slant'),(724,24,46,'grid'),(750,15,30,'line'),(767,20,56,'fin'),(788,18,38,'win')]).replace('stroke-width="0.55"','stroke-width="0.35"')+'</svg>'
    o+=P('M646 90H810V158H646Z',.6)+L('M687 90V158M728 90V158M769 90V158',.45)+P('M688 75V84M768 75V84',.3)+BX(674,84,108,1.8,.4,S)
    for a in range(6): u=657+24.8*a; o+=P(f'M{u} 176V152Q{u} 150 {u+2} 150H{u+16}Q{u+18} 150 {u+18} 152V176Z',.45,K)+L(f'M{u+2.6} 172V153H{u+15.4}V172',.22)+L(f'M{u+4} 184V206M{u+14} 184V206',.45)
    o+=BX(646,174,164,2.6,.6,S)+P('M660 177L655 206M796 177L801 206',.9)+BX(660,177,136,3.4,.35); t=174
    cup=lambda u:G(u,t-9.4,1,fit(hot(0,0,8.2,9.4),1,.5,.28)); ice=lambda u:G(u,t-13,1,fit(iced(0,0,7.6,13,'black'),1,.5,.28))
    o+=cup(654)+ice(667)+cup(706)+ice(741)+cup(763)+ice(776)+cup(791)
    for u in(682,717): o+=P(f'M{u} {t}l-1.4 -1.4h19.6l-1.4 1.4Z',.4,K)+(''.join(BX(u+.6+5.4*a,t-4.6,4.8,3.2,.35,TONE) for a in range(3)) if u==682 else ''.join(P(f'M{u+.4+5.5*a:.1f} {t-4.8}h5l-.8 3.4h-3.4Z',.35,TONE) for a in range(3)))
    return o
def van(x): # 실제 비율에 가까운 배달 밴(길이 4.1m, 높이 1.95m)
    y=FL; body=f'M{x+3} {y-12}V{y-74}Q{x+3} {y-82} {x+11} {y-82.6}L{x+116} {y-84}Q{x+128} {y-84} {x+136} {y-76}L{x+152} {y-53}L{x+171} {y-46}Q{x+178} {y-43} {x+178} {y-34}V{y-12}Q{x+178} {y-10} {x+175} {y-10}H{x+5}Q{x+3} {y-10} {x+3} {y-12}Z'
    k=lambda d,w=.35:P(d,w,s=K); o=P(body,6,K,K)+P(body,.7,S)
    o+=P(f'M{x+103} {y-76}H{x+118}Q{x+127} {y-76} {x+132} {y-70}L{x+145} {y-52}H{x+103}Z',.1,K,K)+P(f'M{x+124} {y-76}V{y-52}',1.4)+''.join(P(f'M{a} {y-54}l12 -20',.22) for a in(x+105,x+108))
    o+=k(f'M{x+99} {y-82}V{y-11}M{x+50} {y-82}V{y-11}M{x+150} {y-52}Q{x+148} {y-34} {x+158} {y-26}M{x+4} {y-46}H{x+150}')+k(f'M{x+92} {y-42}h5M{x+104} {y-42}h5',1)+k(f'M{x+50} {y-18}H{x+126}',.3)
    o+=P(f'M{x+168} {y-41.6}Q{x+175.6} {y-39.6} {x+175.6} {y-34}L{x+167} {y-35.4}Z',.1,K,K)+k(f'M{x+5.4} {y-44}V{y-34}',1.4)+LG(x+61,y-76,27,K)
    for a in(x+33,x+143):
        b=y-13; o+=f'<path d="M{a-17} {b+3}A17 17 0 0 1 {a+17} {b+3}Z" fill="{K}" stroke="none"/>'+ell(a,b,12.7,12.7,.4,S)+ell(a,b,8,8,.1,K,K)+ell(a,b,1.8,1.8,.3,S)+''.join(P(f'M{a+2.6*np.cos(t):.2f} {b+2.6*np.sin(t):.2f}L{a+7.4*np.cos(t):.2f} {b+7.4*np.sin(t):.2f}',.8) for t in np.linspace(0,6.283,11)[:-1])
    return o
SKY=[(196,18,74,'win'),(214,20,112,'line'),(236,24,90,'grid'),(262,18,134,'slant'),(283,16,80,'win'),(301,20,108,'fin'),(323,28,170,'step'),(353,20,126,'grid'),(376,22,92,'line'),(400,18,72,'win'),(420,20,118,'grid'),(442,17,88,'line'),(461,22,142,'slant'),(485,20,104,'win'),(507,27,160,'step'),(537,20,128,'grid'),(559,18,98,'line'),(579,16,76,'fin'),(597,18,110,'grid'),(617,20,86,'win')]
light=lambda x:P(f'M{x} {FL}V104Q{x} 99 {x+5} 99H{x+15}',.7)+P(f'M{x+9} 99.6h7',1.3)
def inside():
    st=cloud(222,62,34)+cloud(420,34,30)+cloud(566,56,26)+city(FL-9,SKY)+P(f'M196 {FL-9}H640',.4)+light(226)+light(400)
    return st+shop()+room()+put(c.me_side(),312,.44)+van(430)+P(f'M-12 {FL}H844',.9)+L(f'M-12 {FL+2.4}H844',.25)

# ---------- 글
T=lambda en,ko,t:f'<h2>{en}</h2><p class="ko">{ko}</p><p class="tx">{t}</p>'
rows=lambda L,k='':f'<dl class="{k}">'+''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a,b in L)+'</dl>'
SETP=m['ame']['price']+m['fpl']['price']; r=M['RULES']
# 글에 적은 숫자가 사이트의 규정과 달라지면 여기서 멈춥니다.
assert (r['bigCups'],r['leadHours'],r['bigDeadline'],r['dessertDeadline'],r['earlyDeadline'],r['deliveryMin'],r['freeCancelHours'],r['freeCancelDessert'],r['slotMin'])==(50,3,'15:00','12:00','17:00',120000,2,'15:00',10)
assert r['hours']=={'weekday':['07:00','20:00'],'holiday':['09:00','20:00'],'sunday':['09:00','18:00']} and SETP*14<120000<=SETP*15
nd=sum(x['kind']=='drink' for x in M['MENU']); ns=len(M['MENU'])-nd
IN=[T('KNIT COFFEE','호주식 커피문화를 우리의 방식으로','니트커피는 서울역 가까이에 있는 스페셜티 커피 브랜드입니다. 매장에서 내리는 스페셜티 커피와 매일 직접 굽는 디저트를 회의실과 행사 자리에서도 즐기실 수 있습니다.')+rows([('커피','원두 세 가지 중에서 선택'),('디저트','휘낭시에와 타르트, 매일 직접 구움'),('메뉴',f'음료 {nd}종, 디저트 {ns}종'),('위치','서울 중구 소월로2길 30, 상가동 107호')]),
 T('PICK UP','한 잔부터, 시간에 맞춰 준비합니다','미리 주문하고 매장에서 가져가시는 방법입니다. 최소 금액이 없어 한 잔도 주문하실 수 있습니다. 가지러 오실 날짜와 시간을 10분 단위로 정하시면 그 시간에 맞춰 준비해 둡니다.')+rows([('월요일부터 금요일','07:00 - 20:00'),('토요일, 공휴일','09:00 - 20:00'),('일요일','09:00 - 18:00'),('전화','070-7717-0613')]),
 T('DELIVERY','회의실과 사무실까지 가져다드립니다','12만원부터 배달비 없이 가져다드립니다. 주소를 적어 주시면 매장에서 먼저 확인하고 주문을 확정해 드립니다. 음료와 디저트를 함께 주문하시면 따로 담아 드립니다.')+rows([('주문 금액','12만원부터'),('1인 세트로 고르시면','15명부터'),('배달하는 곳','매장에서 걸어서 10분 안'),('더 먼 곳','주문 전에 문의')]),
 T('TOGETHER','인원수만 정하면 되는 1인 세트','한 분에 음료 한 잔과 디저트 하나를 인원수대로 담아 드립니다. 음료 종류와 HOT, ICE는 섞어서 고르실 수 있고, 디저트는 플레인 휘낭시에와 에그 타르트 중에서 고르시면 됩니다.')+rows([(f'{n}명',won(SETP*n)) for n in(10,20,30,50)])+'<p class="note">아메리카노와 플레인 휘낭시에로 고르셨을 때의 금액입니다.</p>']

# ---------- 바깥 네 면
CV=[(-6,20,72,'win'),(16,18,104,'line'),(36,22,82,'grid'),(60,18,124,'slant'),(80,16,76,'win'),(97,19,96,'fin'),(118,28,142,'step'),(148,20,118,'grid'),(170,20,88,'line'),(192,22,108,'win')]
def cover(): return cloud(14,118,30)+cloud(164,104,26)+city(250,CV)+P('M-4 250H214',.4)+G(104-104*.5,262-256*.5,.5,fit(c.me_back(),.5))+P('M-4 262H214',.9)+L('M-4 264.4H214',.25)
tp=lambda x:'<i>'+('HOT' if 'hot' in x.get('temps',['hot','ice']) else '')+'</i><i>'+('ICE' if 'ice' in x.get('temps',['hot','ice']) else '')+'</i>'
def drinks():
    o=''
    for g,t in(('커피','COFFEE'),('시그니처','SIGNATURE'),('커피가 아닌 음료','NON COFFEE'),('차','TEA')):
        o+=f'<h3>{t}</h3><ul>'+''.join(f'<li><span>{x["name"]}{"<small>"+x["note"]+"</small>" if x.get("note") else ""}</span>{tp(x)}<b>{x["price"]:,}</b></li>' for x in M['MENU'] if x.get('group')==g)+'</ul>'
    e=M['DEFAULTS']['beans']['decaf']['extra']
    return o+'<h3>BEANS</h3><ul class="bean">'+''.join(f'<li><span>{b["name"]}</span><em>{b.get("taste") or f"{e}원 추가"}</em></li>' for b in M['BEANS'])+'</ul>'
DS=[('fpl','plain'),('fsc','salt'),('fal','almond'),('fac','crumble'),('teg','egg'),('tcn','corn'),('tch','choc'),('tpc','pecan'),('tbf','beef')]
# 디저트 설명은 메뉴 이름과 제품 사진을 보고 적은 말입니다.
SAY=dict(fpl='버터 향이 나는 기본 휘낭시에',fsc='짭짤한 카라멜을 더한 휘낭시에',fal='구운 아몬드를 올린 휘낭시에',fac='사과와 시나몬에 크럼블을 올린 휘낭시에',teg='윗면을 진하게 구운 에그 타르트',tcn='구운 옥수수를 올린 타르트',tch='초콜릿을 채운 타르트',tpc='피칸을 통째로 올린 타르트',tbf='소고기를 올려 짭짤하게 즐기는 타르트')
def dessert():
    o=''
    for t,w in(('f','FINANCIER'),('t','TART')):
        o+=f'<h3>{w}</h3><ul>'
        for i,k in DS:
            if i[0]!=t: continue
            g=fin2(22,14,20,40,k,90) if t=='f' else G(22,22,1.85,tart2(0,0,11,k)); vb='44 28' if t=='f' else '44 44'
            o+=f'<li><svg viewBox="0 0 {vb}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">{g if t=="t" else fit(g,1,.8,.2)}</svg><span>{m[i]["name"]}<small>{SAY[i]}</small></span><b>{m[i]["price"]:,}</b></li>'
        o+='</ul>'
    return o
art=lambda b,vb,st:f'<svg class="a" style="{st}" viewBox="{vb}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">{b}</svg>'
def outside():
    mx=[list(z) for z in c.segno.make('https://order.knitcoffee.co.kr/?from=intro',error='m',micro=False).matrix]; n=len(mx)
    qs=f'<svg class="q" viewBox="0 0 {n} {n}" shape-rendering="crispEdges"><path fill="{INK}" d="'+''.join(f'M{x} {y}h1v1h-1z' for y,l in enumerate(mx) for x,v in enumerate(l) if v)+'"/></svg>'
    st=[('고르기','QR로 들어와 받는 방법과 메뉴, 날짜를 고르십니다.'),('확인','매장에서 주문을 확인하고 확정해 드립니다.'),('결제','확정된 뒤에 결제하십니다. 필요하시면 현금영수증이나 세금계산서를 요청하실 수 있습니다.'),('받기','정하신 시간에 매장에서 받으시거나 배달로 받으십니다.')]
    p1='<h2>HOW TO ORDER</h2><ol>'+''.join(f'<li><i>{k}</i><div><b>{a}</b>{b}</div></li>' for k,(a,b) in enumerate(st,1))+'</ol><p class="h">주문 마감</p>'+rows([('음료 49잔까지','받으시기 3시간 전'),('음료 50잔부터','전날 오후 3시'),('디저트가 있으면','전날 낮 12시'),('문 연 뒤 3시간 안에 받으시면','전날 오후 5시')],'dd')
    p1+='<p class="tx cx">음료만 주문하셨다면 받으시기 2시간 전까지, 디저트가 있으면 전날 오후 3시까지 취소하실 때 전액 환불해 드립니다.</p>'+qs+'<p class="ad"><strong>QR을 찍고 편하게<br>단체주문하세요</strong><b>order.knitcoffee.co.kr</b><br>070-7717-0613</p>'
    p2=f'<h2>DRINKS</h2><p class="tx">커피는 견과류의 단맛이 나는 코튼 블렌드, 과일 산미가 있는 실크 블렌드, 디카페인 중에서 고르실 수 있습니다. 한 주문 안에서 원두를 섞으셔도 됩니다.</p><div class="dr">{drinks()}</div>'
    pk=M['PLATE']['price']
    p3=f'<h2>DESSERTS</h2><p class="tx">휘낭시에와 타르트는 매장에서 매일 직접 굽습니다. 디저트가 들어간 주문은 전날 낮 12시까지 받습니다.</p><div class="ds">{dessert()}</div><p class="tx pk">디저트는 하나씩 봉투에 담아 드립니다. 한 분씩 용기에 담는 1인 포장은 한 분에 {pk}원이고, 두 개까지 담습니다.</p>'
    p4=art(cover(),"0 0 208 436.8","left:0;top:0;width:100mm;height:210mm;clip-path:inset(0 -3mm 0 0)")+LG(0,0,1,INK).replace("<svg ","<svg class=lg ",1)+'<h1>DELIVERY<br>&amp; PICK UP</h1><p class="li">SPECIALTY COFFEE<br>HANDCRAFTED DESSERTS</p><p class="gd">서울역 니트커피의 단체주문 안내</p>'
    return [p1,p2,p3,p4]
CSS=f'''@font-face{{font-family:P;src:url(file://{R}/app/public/font/pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;margin:0;padding:0}}@page{{size:406mm 216mm;margin:0}}html{{background:{K}}}html,body{{width:406mm;height:216mm;overflow:hidden}}body{{position:relative;color:{INK};background:{K} url(kraft.jpg) 0 0/406mm 216mm;font:450 3.05mm/1.6 P;word-break:keep-all;-webkit-print-color-adjust:exact;font-feature-settings:"tnum"}}
.p{{position:absolute;top:3mm;width:100mm;height:210mm}}.p>*{{position:absolute}}svg{{display:block}}svg.a{{overflow:visible}}.pan{{position:absolute;left:0;top:0;width:406mm;height:216mm}}
h1,h2,h3,.li{{font-family:Archivo;font-stretch:125%;font-weight:800}}h2{{left:11mm;right:11mm;font-size:5.6mm;line-height:1;font-weight:700;letter-spacing:.05em}}.tx{{left:11mm;right:11mm;font-size:3.05mm;line-height:1.72;letter-spacing:-.01em}}
.in h2{{top:111mm}}.in .ko{{left:11mm;right:11mm;top:120.2mm;font-size:3.7mm;line-height:1.4;font-weight:640;letter-spacing:-.01em}}.in .tx{{top:128.4mm}}.in dl{{top:154mm}}.note{{left:11mm;right:11mm;top:185.4mm;font-size:2.6mm}}
dl{{left:11mm;right:11mm;border-top:.25mm solid}}dl div{{display:flex;justify-content:space-between;border-bottom:.12mm solid;line-height:6.9mm;font-size:3.05mm}}dd{{font-weight:660}}
.out>h2{{top:13mm}}.out .tx{{top:21.6mm}}h3{{font-size:2.35mm;font-weight:700;letter-spacing:.1em;line-height:1}}.dr,.ds{{left:11mm;right:11mm}}.dr{{top:44.4mm}}.dr h3{{margin:4.4mm 0 1.4mm}}.dr h3:first-child{{margin-top:0}}ul{{list-style:none;border-top:.25mm solid}}ul li{{display:flex;align-items:center;min-height:6.05mm;border-bottom:.12mm solid;font-size:3.1mm;line-height:1.2}}li span{{flex:1}}li small{{font-size:2.35mm;font-weight:430;margin-left:2mm}}ul i{{font:700 1.75mm Archivo;font-stretch:115%;width:6.6mm;letter-spacing:.04em}}ul li b{{width:9mm;text-align:right;font-weight:680}}li em{{font-style:normal}}
.ds{{top:39mm}}.ds h3{{margin-bottom:1.6mm}}.ds ul+h3{{margin-top:5.4mm}}.ds li{{min-height:13.6mm}}.ds svg{{width:15mm;height:11.6mm;margin-right:4mm;overflow:visible}}.ds small{{display:block;margin:1mm 0 0;font-size:2.6mm}}.ds li span{{font-weight:600}}.out .pk{{top:auto;bottom:10.5mm}}
ol{{list-style:none;left:11mm;right:11mm;top:23.6mm;border-top:.25mm solid}}ol li{{display:flex;padding:2.3mm 0;border-bottom:.12mm solid;font-size:3.05mm;line-height:1.6}}ol i{{font:700 3mm/1.7 Archivo;font-stretch:125%;width:8mm}}ol div{{flex:1}}ol b{{display:block;font-weight:680;font-size:3.2mm}}.h{{left:11mm;top:96mm;font-weight:680;font-size:3.4mm;line-height:1}}.dd{{top:101.6mm}}.out .cx{{top:132.6mm}}.q{{left:11mm;bottom:12mm;width:27mm;height:27mm}}.ad{{left:44mm;bottom:11.4mm}}.ad strong{{display:block;font-size:3.7mm;font-weight:680;line-height:1.4;margin-bottom:3mm}}.ad b{{font-weight:700}}
.lg{{left:39mm!important;top:17mm;width:22mm;height:16.8mm}}.cover h1{{left:0;right:0;top:143mm;text-align:center;font-size:6.1mm;line-height:1.35;letter-spacing:.09em}}.li{{left:0;right:0;top:168mm;text-align:center;font-size:3mm;font-weight:700;line-height:1.55;letter-spacing:.08em}}.gd{{left:0;right:0;bottom:12mm;text-align:center;font-size:3.4mm;font-weight:560}}'''
def page(name,pan,ps,k):
    b=''.join(f'<section class="p {k}{" cover" if k=="out" and i==3 else ""}" style="left:{3+100*i}mm">{x}</section>' for i,x in enumerate(ps))
    if pan: b=f'<svg class="pan" viewBox="{-3*U} {-3*U} {406*U} {216*U}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">{pan}</svg>'+b
    open(f'{B}{name}.html','w').write(f'<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="{c.FONT}"><style>{CSS}</style><body>{b}</body></html>')
page('in',inside(),IN,'in'); page('out','',outside(),'out')
