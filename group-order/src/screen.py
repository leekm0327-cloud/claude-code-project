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

# ---------- 안쪽 네 면: 회의실, 손님을 맞는 라운지, 건물만 한 휴대폰, 결제 화면과 증빙을 한 바닥 선 위에 세운 그림. 1m는 43, 바닥은 FL
FL=206
def fit(b,k,f=.8,mn=.3): return ''.join(t if t.startswith('<!--t-->') else re.sub(r'stroke-width="([\d.]+)"',lambda q:f'stroke-width="{max(float(q[1])*f,mn/k):.3f}"',t) for t in re.split(r'(<!--t-->.*?<!--/t-->)',b,flags=re.S)) # 줄여도 인쇄에서 끊기지 않는 선 굵기
def put(b,x,k,f=.8): return G(x-104*k,FL-256*k,k,fit(b,k,f)) # 카드의 인물을 줄여 바닥에 세우기
L=lambda d,w=.32:P(d,w)
BX=lambda x,y,w,h,lw=.45,f=K:P(f'M{x} {y}H{x+w}V{y+h}H{x}Z',lw,f)
def shell(x,w,top,n): # 단면으로 자른 건물: 1층은 방, 위층은 창
    o=BX(x,top,w,FL-top,.7); c0=(w-12)/n
    for y in range(int(top)+9,58,17): o+=''.join(BX(x+6+c0*a+1.4,y,c0-2.8,11.6,.28)+L(f'M{x+6+c0*(a+.5):.2f} {y}v11.6',.2) for a in range(n))
    return o+BX(x,70,w,5,.5,S)
def lounge(): # 손님을 맞는 자리: 마주 보는 의자와 낮은 테이블
    o=shell(218,188,8,9)+BX(232,92,72,74,.6)+'<svg x="232" y="92" width="72" height="74" viewBox="232 92 72 74">'+city(166,[(230,18,40,'win'),(250,17,58,'slant'),(269,20,34,'grid'),(291,16,50,'line')]).replace('stroke-width="0.55"','stroke-width="0.35"')+'</svg>'+BX(232,92,72,74,.6,'none')+L('M268 92V166',.45)
    o+=BX(318,96,74,50,.6,TONE)+LG(341,108,28,INK)
    o+=P('M312 75V98',.35)+P('M302 107Q302 98 312 98Q322 98 322 107Z',.5,S)
    for x,s in((238,1),(386,-1)): # 옆에서 본 라운지 의자
        o+=f'<g transform="translate({x} {FL}) scale({s} 1)">'+P('M7 -10L4 0M37 -10L40 0',.9)+P('M2 -46Q1 -49 4 -49H8Q11 -49 11.6 -46L15 -22H40Q43 -22 43 -19V-13Q43 -10 40 -10H9Q6 -10 5.6 -13Z',.6,S)+P('M13 -31H36Q38 -31 38 -29V-22',1.1)+'</g>'
    t=FL-21; o+=BX(286,t,54,2.4,.6,S)+P(f'M294 {t+2}L290 {FL}M332 {t+2}L336 {FL}',.9)
    cup=lambda u:G(u,t-9.4,1,fit(hot(0,0,8.2,9.4),1,.5,.28)); o+=cup(292)+cup(334)
    o+=P(f'M299 {t}l-1.6 -1.5h31.2l-1.6 1.5Z',.4,K)+''.join(P(f'M{301+9*a} {t-5.6}h7.6l-1.2 4h-5.2Z',.4,TONE)+P(f'M{301+9*a} {t-5.6}q3.8 -2.8 7.6 0',.4,S if a==1 else K) for a in range(3))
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
SKY=[(405,16,96,'win'),(422,18,128,'line'),(441,24,92,'grid'),(576,20,138,'slant'),(597,18,88,'win'),(616,18,120,'grid'),(728,22,150,'line'),(752,18,176,'fin'),(771,24,164,'grid'),(797,17,132,'win'),(815,20,112,'win'),(836,16,90,'line')]
tx=lambda x,y,t,z=4.6,w=560,a='start',f='currentColor',ff='P':f'<text x="{x}" y="{y}" font-size="{z}" font-weight="{w}" text-anchor="{a}" fill="{f}" stroke="none" style="font-family:{ff}{";font-stretch:115%" if ff=="Archivo" else ""}">{t}</text>'
RR=lambda x,y,w,h,q,lw=.45,f=K:f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{q}" stroke-width="{lw}" fill="{f}"/>'
def phone(x,b): # 바닥에 세운 휴대폰. 화면 말은 실제 주문 사이트와 같게
    y=12; return f'<rect x="{x-2.4}" y="{y-2.4}" width="104.8" height="{FL-y+2.4}" rx="14" fill="{K}" stroke="none"/>'+RR(x,y,100,FL-y-.4,12,.6,S)+RR(x+3.6,y+3.6,92.8,FL-y-7.6,8.8,.1,K)+RR(x+39,y+7,22,3.6,1.8,.1,S)+LG(x+10,y+16,19,INK)+b
def order(x): # 첫 화면: 받는 방법과 인원
    o=''
    for i,t in enumerate(('START','MENU','DATE','INFO')): o+=P(f'M{x+10+20.4*i:.1f} 50h18.8',1.1 if i==0 else .35)+tx(f'{x+10+20.4*i:.1f}',56.4,t,4,800 if i==0 else 500,ff='Archivo')
    o+=tx(x+10,73,'어떻게 받으시나요',6.8,680)+RR(x+10,79,38.8,33,4,.1,S)+tx(x+14,90,'PICK UP',4.7,700,f=K,ff='Archivo')+tx(x+14,105.6,'한 잔부터',4.7,520,f=K)
    o+=RR(x+51.2,79,38.8,33,4,.5,TONE)+tx(x+55.2,90,'DELIVERY',4.7,700,ff='Archivo')+tx(x+55.2,105.6,'12만원부터',4.7,520)
    o+=tx(x+10,130,'몇 분이 드시나요',6.8,680)+RR(x+10,136,80,20,10,.5,TONE)+''.join(ell(x+a,146,7.8,7.8,.1,S,S)+P(f'M{x+a-2.8} 146h5.6'+('M%s 143.2v5.6'%(x+a) if a>50 else ''),1,s=K) for a in(20.2,79.8))+tx(x+50,149,'20명',8.4,700,'middle')
    return o+L(f'M{x+3.6} 172H{x+96.4}',.3)+tx(x+10,187,'PICK UP, 20명',4.8,560)+RR(x+66,177,24,15,7.5,.1,S)+tx(x+78,186.4,'다음',5.4,680,'middle',K)
def pay(x): # 확정된 뒤의 결제 화면
    o=tx(x+10,56,'확정되었습니다. 결제해 주세요',5.7,680)+L(f'M{x+10} 63H{x+90}',.35)
    for i,(a,b) in enumerate((('아메리카노','20잔'),('플레인 휘낭시에','20개'))): o+=tx(x+10,73.4+10*i,a,4.8,480)+tx(x+90,73.4+10*i,b,4.8,600,'end')
    o+=L(f'M{x+10} 89H{x+90}',.35)+tx(x+10,102,'총',4.8,480)+tx(x+90,103,won(SETP*20),8.6,720,'end')
    o+=RR(x+10,117,80,19,9.5,.1,S)+tx(x+50,128.6,'카드로 결제하기',5.8,680,'middle',K)+RR(x+10,141,80,19,9.5,.6,K)+tx(x+50,152.6,'계좌이체로 결제하기',5.8,680,'middle')
    return o+L(f'M{x+3.6} 172H{x+96.4}',.3)+tx(x+50,186,'order.knitcoffee.co.kr',4.6,560,'middle')
def slip(x,top,w,t,n): # 증빙 한 장
    o=BX(x-2,top-2,w+4,FL-top+2,.1,K).replace('stroke="currentColor"',f'stroke="{K}"')+BX(x,top,w,FL-top,.6)+tx(x+6,top+12,t,6,680)+L(f'M{x+6} {top+17}H{x+w-6}',.5)
    return o+''.join(L(f'M{x+6} {top+24+7*i}h{(26,20,30,18,24,28,22)[i%7]}M{x+w-6} {top+24+7*i}h-{(12,16,10,14,16,12,14)[i%7]}',.3) for i in range(n))
SETP=m['ame']['price']+m['fpl']['price']
def inside():
    st=cloud(424,46,28)+cloud(594,40,24)+cloud(772,18,30)+city(FL-9,[z for z in SKY if z[0]<830])+P(f'M405 {FL-9}H844',.4)
    return st+G(-624,0,1,room())+lounge()+phone(470,order(470))+slip(752,62,70,'세금계산서',5)+slip(757,104,70,'현금영수증',5)+slip(752,146,70,'카드 영수증',5)+phone(642,pay(642))+P(f'M-12 {FL}H844',.9)+L(f'M-12 {FL+2.4}H844',.25)

# ---------- 글
T=lambda en,ko,t:f'<h2>{en}</h2><p class="ko">{ko}</p><p class="tx">{t}</p>'
rows=lambda L,k='':f'<dl class="{k}">'+''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a,b in L)+'</dl>'
r=M['RULES']
# 글에 적은 숫자가 사이트의 규정과 달라지면 여기서 멈춥니다.
assert (r['bigCups'],r['leadHours'],r['bigDeadline'],r['dessertDeadline'],r['earlyDeadline'],r['deliveryMin'],r['freeCancelHours'],r['freeCancelDessert'],r['cardMax'],r['transferMax'])==(50,3,'15:00','12:00','17:00',120000,2,'15:00',1000000,2000000)
assert r['hours']=={'weekday':['07:00','20:00'],'holiday':['09:00','20:00'],'sunday':['09:00','18:00']} and SETP*14<120000<=SETP*15
nd=sum(x['kind']=='drink' for x in M['MENU']); ns=len(M['MENU'])-nd
IN=[T('FOR MEETINGS','회의가 더 맛있어지는 스페셜티 커피','인원수만 정하시면 음료 한 잔과 디저트 하나를 한 분씩 드실 수 있게 준비합니다. 회의가 시작되는 시간에 맞춰 받으실 수 있고, 세미나와 교육, 행사 자리에도 잘 맞습니다.')+rows([(f'1인 세트 {n}명',won(SETP*n)) for n in(10,20,30,50)])+'<p class="note">아메리카노와 플레인 휘낭시에로 고르셨을 때의 금액입니다.</p>',
 T('FOR GUESTS','손님께 내기 좋은 크래프트 디저트','호주식 커피문화에서 출발한 스페셜티 커피에, 매장에서 매일 직접 굽는 휘낭시에와 타르트를 함께 냅니다. 손님 취향에 맞춰 섞어 고르실 수 있습니다.')+rows([('커피','원두 세 가지, 디카페인 포함'),('커피를 안 드시는 분','에이드, 말차, 초콜릿, 차'),('디저트','휘낭시에 4종, 타르트 5종'),('1인 포장',f'한 분에 {M["PLATE"]["price"]}원')]),
 T('ORDER BY PHONE','휴대폰에서 고르면 주문 끝','앱 설치와 회원가입이 필요 없습니다. QR을 찍고 화면을 따라 네 가지만 고르시면, 매장에서 확인하고 확정해 드립니다.')+rows([('1. 받는 방법','PICK UP 또는 DELIVERY'),('2. 메뉴','1인 세트 또는 하나씩'),('3. 날짜와 시간','10분 단위로 선택'),('4. 받는 분','성함과 연락처')]),
 T('EASY PAYMENT','결제도 증빙도 인터넷으로','주문이 확정되면 휴대폰에서 바로 결제하십니다. 회사 비용 처리에 필요한 증빙은 주문하실 때 함께 고르시면 되고, 세금계산서는 이메일로 보내 드립니다.')+rows([('카드','카드 영수증'),('계좌이체','현금영수증, 세금계산서'),('100만원이 넘으면','계좌이체'),('200만원이 넘으면','매장에서 따로 안내')])]
assert r['slotMin']==10 and [sum(x['id'][0]==t for x in M['MENU'] if x['kind']=='dessert') for t in 'ft']==[4,5]

# ---------- 바깥 네 면
CV=[(-6,20,72,'win'),(16,18,104,'line'),(36,22,82,'grid'),(60,18,124,'slant'),(80,16,76,'win'),(97,19,96,'fin'),(118,28,142,'step'),(148,20,118,'grid'),(170,20,88,'line'),(192,22,108,'win')]
BV=[(-8,20,44,'win'),(14,16,62,'line'),(32,22,50,'grid'),(56,17,74,'slant'),(75,16,46,'win'),(93,19,60,'fin'),(114,24,82,'step'),(140,18,66,'grid'),(160,19,52,'line'),(181,22,62,'win')]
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
    p1=art(cloud(18,34,26)+cloud(150,22,24)+city(100,BV)+P('M-8 100H208',.4)+G(0,-97,1,put(c.me_side(),44,.4))+G(80,106-FL*.62,.62,fit(van(0),.62,1))+P('M-8 106H208',.9)+L('M-8 108.4H208'),"0 0 208 436.8","left:0;top:0;width:100mm;height:210mm")
    p1+='<h2>PICK UP &amp; DELIVERY</h2>'+rows([('매장에서 가져가기','한 잔부터'),('배달','12만원부터, 배달비 없음'),('배달하는 곳','매장에서 걸어서 10분 안'),('월요일부터 금요일','07:00 - 20:00'),('토요일, 공휴일','09:00 - 20:00'),('일요일','09:00 - 18:00')],'d1')+'<p class="h">주문 마감</p>'+rows([('음료 49잔까지','받으시기 3시간 전'),('음료 50잔부터','전날 오후 3시'),('디저트가 있으면','전날 낮 12시'),('문 연 뒤 3시간 안에 받으시면','전날 오후 5시')],'dd')
    p1+='<p class="tx cx">음료만 주문하셨다면 받으시기 2시간 전까지, 디저트가 있으면 전날 오후 3시까지 취소하실 때 전액 환불해 드립니다.</p>'+qs+'<p class="ad"><strong>QR을 찍고 편하게<br>단체주문하세요</strong><b>order.knitcoffee.co.kr</b><br>070-7717-0613<br>서울 중구 소월로2길 30, 상가동 107호</p>'
    p2=f'<h2>DRINKS</h2><p class="tx">커피는 견과류의 단맛이 나는 코튼 블렌드, 과일 산미가 있는 실크 블렌드, 디카페인 중에서 고르실 수 있습니다. 한 주문 안에서 원두를 섞으셔도 됩니다.</p><div class="dr">{drinks()}</div>'
    pk=M['PLATE']['price']
    p3=f'<h2>DESSERTS</h2><p class="tx">휘낭시에와 타르트는 매장에서 매일 직접 굽습니다. 디저트가 들어간 주문은 전날 낮 12시까지 받습니다.</p><div class="ds">{dessert()}</div><p class="tx pk">디저트는 하나씩 봉투에 담아 드립니다. 한 분씩 용기에 담는 1인 포장은 한 분에 {pk}원이고, 두 개까지 담습니다.</p>'
    p4=art(cover(),"0 0 208 436.8","left:0;top:0;width:100mm;height:210mm;clip-path:inset(0 -3mm 0 0)")+LG(0,0,1,INK).replace("<svg ","<svg class=lg ",1)+'<h1>DELIVERY<br>&amp; PICK UP</h1><p class="li">SPECIALTY COFFEE<br>HANDCRAFTED DESSERTS</p><p class="gd">회의와 손님맞이를 위한 단체주문</p>'
    return [p1,p2,p3,p4]
CSS=f'''@font-face{{font-family:P;src:url(file://{R}/app/public/font/pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;margin:0;padding:0}}@page{{size:406mm 216mm;margin:0}}html{{background:{K}}}html,body{{width:406mm;height:216mm;overflow:hidden}}body{{position:relative;color:{INK};background:{K} url(kraft.jpg) 0 0/406mm 216mm;font:450 3.05mm/1.6 P;word-break:keep-all;-webkit-print-color-adjust:exact;font-feature-settings:"tnum"}}
.p{{position:absolute;top:3mm;width:100mm;height:210mm}}.p>*{{position:absolute}}svg{{display:block}}svg.a{{overflow:visible}}.pan{{position:absolute;left:0;top:0;width:406mm;height:216mm}}
h1,h2,h3,.li{{font-family:Archivo;font-stretch:125%;font-weight:800}}h2{{left:11mm;right:11mm;font-size:5.6mm;line-height:1;font-weight:700;letter-spacing:.05em}}.tx{{left:11mm;right:11mm;font-size:3.05mm;line-height:1.72;letter-spacing:-.01em}}
.in h2{{top:111mm}}.in .ko{{left:11mm;right:11mm;top:120.2mm;font-size:4.6mm;line-height:1.4;font-weight:700;letter-spacing:-.02em}}.in .tx{{top:130.4mm}}.in dl{{top:155mm}}.note{{left:11mm;right:11mm;top:186.4mm;font-size:2.6mm}}
dl{{left:11mm;right:11mm;border-top:.25mm solid}}dl div{{display:flex;justify-content:space-between;border-bottom:.12mm solid;line-height:6.9mm;font-size:3.05mm}}dd{{font-weight:660}}
.out>h2{{top:13mm}}.out .tx{{top:21.6mm}}h3{{font-size:2.35mm;font-weight:700;letter-spacing:.1em;line-height:1}}.dr,.ds{{left:11mm;right:11mm}}.dr{{top:44.4mm}}.dr h3{{margin:4.4mm 0 1.4mm}}.dr h3:first-child{{margin-top:0}}ul{{list-style:none;border-top:.25mm solid}}ul li{{display:flex;align-items:center;min-height:6.05mm;border-bottom:.12mm solid;font-size:3.1mm;line-height:1.2}}li span{{flex:1}}li small{{font-size:2.35mm;font-weight:430;margin-left:2mm}}ul i{{font:700 1.75mm Archivo;font-stretch:115%;width:6.6mm;letter-spacing:.04em}}ul li b{{width:9mm;text-align:right;font-weight:680}}li em{{font-style:normal}}
.ds{{top:39mm}}.ds h3{{margin-bottom:1.6mm}}.ds ul+h3{{margin-top:5.4mm}}.ds li{{min-height:13.6mm}}.ds svg{{width:15mm;height:11.6mm;margin-right:4mm;overflow:visible}}.ds small{{display:block;margin:1mm 0 0;font-size:2.6mm}}.ds li span{{font-weight:600}}.out .pk{{top:auto;bottom:10.5mm}}
.h{{left:11mm;top:112mm;font-weight:680;font-size:3.4mm;line-height:1}}.out .d1{{top:68.4mm}}.dd{{top:117.6mm}}.out>.a+h2{{top:59mm;font-size:5mm;letter-spacing:.03em;white-space:nowrap}}.out dl div{{line-height:6.3mm}}.out .cx{{top:146mm}}.q{{left:11mm;bottom:12mm;width:27mm;height:27mm}}.ad{{left:42mm;bottom:11.2mm;line-height:1.5;font-size:2.95mm}}.ad strong{{display:block;font-size:3.7mm;font-weight:680;line-height:1.4;margin-bottom:1.6mm}}.ad b{{font-weight:700}}
.lg{{left:39mm!important;top:17mm;width:22mm;height:16.8mm}}.cover h1{{left:0;right:0;top:143mm;text-align:center;font-size:6.1mm;line-height:1.35;letter-spacing:.09em}}.li{{left:0;right:0;top:168mm;text-align:center;font-size:3mm;font-weight:700;line-height:1.55;letter-spacing:.08em}}.gd{{left:0;right:0;bottom:12mm;text-align:center;font-size:4mm;font-weight:640}}'''
def page(name,pan,ps,k):
    b=''.join(f'<section class="p {k}{" cover" if k=="out" and i==3 else ""}" style="left:{3+100*i}mm">{x}</section>' for i,x in enumerate(ps))
    if pan: b=f'<svg class="pan" viewBox="{-3*U} {-3*U} {406*U} {216*U}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">{pan}</svg>'+b
    open(f'{B}{name}.html','w').write(f'<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="{c.FONT}"><style>{CSS}</style><body>{b}</body></html>')
page('in',inside(),IN,'in'); page('out','',outside(),'out')
