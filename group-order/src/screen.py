# 4단 병풍 소개서(한 면 100x210mm, 펼치면 400x210mm, 사방 재단 여백 3mm). python3 src/screen.py && node src/screen.js
# 안쪽은 왼쪽부터 1~4면이 한 장면으로 이어지고, 바깥쪽은 왼쪽부터 뒤표지, 1인 세트 두 면, 앞표지입니다.
# 색은 PAL에 있는 안마다 하나씩 build/screen/<이름>/에 만듭니다. 이름을 붙이면 그 안만 만듭니다: python3 src/screen.py gray
# gray는 이강민이 인쇄본에서 바꾼 색(사진을 보고 맞춘 값). PAY=old를 붙이면 결제 면만 고치기 전 내용으로 만듭니다.
import json,os,re,subprocess,sys
import card as c
from shapely.geometry import MultiPoint
from card import P,G,LG,K,S,INK,TONE,R,np,random,Image,rotate,Polygon,shp,curve,ell,iced,hot,tart,fin,latte,plate,ptart,pfin,city,cloud,halo,arm
B=R+'/build/screen/'; c.os.makedirs(B,exist_ok=True)
PAL={'gray':('#262B31','#EBECEB','#C1D2AE','#D6AC6C'),'green':('#1F3329','#EEEADD','#B9C2A4','#D6AC6C'),'navy':('#1B2A41','#D5DDE1','#9DB0BE','#D9AF74'),'wine':('#54182A','#EFE1D6','#D3A99A','#D8A562'),'clay':('#3A1D12','#D9A98A','#BF8262','#EBC79B'),'kraft':(INK,K,TONE,TONE)} # 선, 바탕, 중간색, 구운 디저트
LIGHT,DEEP='#E9C88C','#B27E3F' # 구운 색의 밝은 곳과 짙은 곳
FOOD='#C3AF7E' # 디저트에만 쓰는 자리 표시 색. 옷이나 화면 색이 바뀌어도 디저트는 구운 색으로 둡니다.
def baked(f): return lambda *a,**k:f(*a,**k).replace(TONE,FOOD)
for _n in('fin','tart','pfin'): setattr(c,_n,baked(getattr(c,_n)))
_f=c.fin; c.fin=lambda *a,**k:_f(*a,**k).replace(K,LIGHT) # 가운데는 흰색 대신 밝은 구운 색
fin,tart,pfin=c.fin,c.tart,c.pfin
USE=sys.argv[1:] or list(PAL)
OLD=os.environ.get('PAY')=='old'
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
    t=np.asarray(W.convert('L').resize((2398,1276))).astype('f4'); t=(t-t.mean())[...,None] # 종이 결만 남겨 바탕색마다 입히기
    for n in USE:
        c.os.makedirs(B+n,exist_ok=True); k=PAL[n][1]; Image.fromarray(np.clip(np.array([int(k[i:i+2],16) for i in(1,3,5)])+t*(1 if n=='kraft' else .7),0,255).astype('u1')).save(B+n+'/paper.jpg',quality=88,dpi=(150,150))
paper()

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
    o+=P(f'M299 {t}l-1.6 -1.5h31.2l-1.6 1.5Z',.4,K)+''.join(P(f'M{301+9*a} {t-5.6}h7.6l-1.2 4h-5.2Z',.4,FOOD)+P(f'M{301+9*a} {t-5.6}q3.8 -2.8 7.6 0',.4,S if a==1 else K) for a in range(3))
    return o
def room(): # 회의실: 큰 창과 긴 테이블
    o=shell(634,188,8,9)
    o+='<svg x="646" y="90" width="164" height="68" viewBox="646 90 164 68">'+city(158,[(642,20,34,'line'),(664,16,52,'grid'),(682,22,40,'win'),(706,16,62,'slant'),(724,24,46,'grid'),(750,15,30,'line'),(767,20,56,'fin'),(788,18,38,'win')]).replace('stroke-width="0.55"','stroke-width="0.35"')+'</svg>'
    o+=P('M646 90H810V158H646Z',.6)+L('M687 90V158M728 90V158M769 90V158',.45)+P('M688 75V84M768 75V84',.3)+BX(674,84,108,1.8,.4,S)
    for a in range(6): u=657+24.8*a; o+=P(f'M{u} 176V152Q{u} 150 {u+2} 150H{u+16}Q{u+18} 150 {u+18} 152V176Z',.45,K)+L(f'M{u+2.6} 172V153H{u+15.4}V172',.22)+L(f'M{u+4} 184V206M{u+14} 184V206',.45)
    o+=BX(646,174,164,2.6,.6,S)+P('M660 177L655 206M796 177L801 206',.9)+BX(660,177,136,3.4,.35); t=174
    cup=lambda u:G(u,t-9.4,1,fit(hot(0,0,8.2,9.4),1,.5,.28)); ice=lambda u:G(u,t-13,1,fit(iced(0,0,7.6,13,'black'),1,.5,.28))
    o+=cup(654)+ice(667)+cup(706)+ice(741)+cup(763)+ice(776)+cup(791)
    for u in(682,717): o+=P(f'M{u} {t}l-1.4 -1.4h19.6l-1.4 1.4Z',.4,K)+(''.join(BX(u+.6+5.4*a,t-4.6,4.8,3.2,.35,FOOD) for a in range(3)) if u==682 else ''.join(P(f'M{u+.4+5.5*a:.1f} {t-4.8}h5l-.8 3.4h-3.4Z',.35,FOOD) for a in range(3)))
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
    if OLD: o+=RR(x+10,117,80,19,9.5,.1,S)+tx(x+50,128.6,'카드로 결제하기',5.8,680,'middle',K)+RR(x+10,141,80,19,9.5,.6,K)+tx(x+50,152.6,'계좌이체로 결제하기',5.8,680,'middle')
    else: o+=RR(x+10,125,80,19,9.5,.1,S)+tx(x+50,136.6,f'{won(SETP*20)} 결제하기',5.8,680,'middle',K)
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
TB=lambda en,a,b,t:T(en,f'<small>{a}</small>{b}',t).replace('class="ko"','class="ko kb"').replace('class="tx"','class="tx tb2"') # 뒷말을 크게 강조한 제목
rows=lambda L,k='':f'<dl class="{k}">'+''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a,b in L)+'</dl>'
r=M['RULES']
# 글에 적은 숫자가 사이트의 규정과 달라지면 여기서 멈춥니다.
assert (r['bigCups'],r['leadHours'],r['bigDeadline'],r['dessertDeadline'],r['earlyDeadline'],r['deliveryMin'],r['freeCancelHours'],r['freeCancelDessert'],r['cardMax'],r['transferMax'])==(50,3,'15:00','12:00','17:00',120000,2,'15:00',1000000,0)
assert r['hours']=={'weekday':['07:00','20:00'],'holiday':['09:00','20:00'],'sunday':['09:00','18:00']} and SETP*14<120000<=SETP*15
DLV='16:00' # 배달은 모든 요일 이 시각 도착까지(12/30 이강민). 사이트 규정(rules.js)에 들어오면 그 값을 읽을 것
nd=sum(x['kind']=='drink' for x in M['MENU'])
IN=[TB('FOR MEETINGS','회의가 더 맛있어지는','스페셜티 커피','인원수만 정하시면 음료 한 잔과 디저트 하나를 한 분씩 드실 수 있게 준비합니다. 회의가 시작되는 시간에 맞춰 받으실 수 있고, 세미나와 교육, 행사 자리에도 잘 맞습니다.')+rows([('1인 세트',f'한 분 {won(SETP)}부터'),('구성','음료 한 잔과 디저트 하나'),('20명이면',f'{won(SETP*20)}부터')],'big3')+'<p class="bx dv"><span>15명부터</span><b>배달비 없이 배달</b></p>',
 TB('FOR GUESTS','손님께 내기 좋은','크래프트 디저트','고소한 맛과 산뜻한 맛으로 준비한 스페셜티 커피에, 매장에서 매일 직접 굽는 휘낭시에와 타르트를 함께 냅니다. 손님 취향에 맞춰 섞어 고르실 수 있습니다.')+rows([('커피','원두 세 가지, 디카페인 포함'),('커피를 안 드시는 분','에이드, 말차, 초콜릿, 차'),('디저트','매일 직접 굽는 휘낭시에와 타르트')])+f'<div class="bx one"><p><b>1인 포장</b><b>한 분에 {M["PLATE"]["price"]}원</b></p><p>종이를 깐 용기에 한 분 몫을 담고, 나무 포크와 나이프를 함께 넣습니다. 접시 없이도 자리마다 하나씩 놓아 드릴 수 있습니다.</p></div>',
 T('ORDER BY PHONE','휴대폰에서 고르면 주문 끝','앱 설치와 회원가입이 필요 없습니다. QR을 찍고 화면을 따라 네 가지만 고르시면, 매장에서 확인하고 확정해 드립니다.')+rows([('1. 받는 방법','PICK UP 또는 DELIVERY'),('2. 메뉴','1인 세트 또는 하나씩'),('3. 날짜와 시간','10분 단위로 선택'),('4. 받는 분','성함과 연락처')]),
 T('EASY PAYMENT','결제도 증빙도 인터넷으로','주문이 확정되면 휴대폰에서 바로 결제하십니다. 회사 비용 처리에 필요한 증빙은 주문하실 때 함께 고르시면 되고, 세금계산서는 이메일로 보내 드립니다.')+rows([('카드','카드 영수증'),('계좌이체','현금영수증, 세금계산서'),('100만원이 넘으면','계좌이체'),('200만원이 넘으면','매장에서 따로 안내')]) if OLD else
 T('EASY PAYMENT','결제도 증빙도 간편하게','주문이 확정되면 카드는 휴대폰에서 바로 결제하시고, 계좌이체는 안내해 드리는 매장 계좌로 입금하시면 됩니다. 증빙은 주문하실 때 함께 고르시면 되고, 세금계산서는 이메일로 보내 드립니다.')+rows([('카드','카드 영수증'),('계좌이체','현금영수증, 세금계산서'),('100만원이 넘으면','계좌이체')])]
assert r['slotMin']==10

# ---------- 바깥 네 면
CV=[(-6,20,72,'win'),(16,18,104,'line'),(36,22,82,'grid'),(60,18,124,'slant'),(80,16,76,'win'),(97,19,96,'fin'),(118,28,142,'step'),(148,20,118,'grid'),(170,20,88,'line'),(192,22,108,'win')]
BV=[(-8,20,44,'win'),(14,16,62,'line'),(32,22,50,'grid'),(56,17,74,'slant'),(75,16,46,'win'),(93,19,60,'fin'),(114,24,82,'step'),(140,18,66,'grid'),(160,19,52,'line'),(181,22,62,'win')]
def cover(): return cloud(14,118,30)+cloud(164,104,26)+city(250,CV)+P('M-4 250H214',.4)+G(104-104*.5,262-256*.5,.5,fit(c.me_back(),.5))+P('M-4 262H214',.9)+L('M-4 264.4H214',.25)
won2=lambda n:f'{n:,}'
EGG=m['ame']['price']+m['teg']['price']; TWO=SETP+m['fpl']['price']
assert min(x['price'] for x in M['MENU'] if x['kind']=='drink')==m['ame']['price']
def grain(rn,g,n,f,a,b): # 구운 결
    x0,y0,x1,y1=g.bounds; t=''
    while n:
        x,y=rn.uniform(x0,x1),rn.uniform(y0,y1)
        if g.contains(c.Point(x,y)): t+=f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{rn.uniform(a,b):.2f}" fill="{f}" stroke="none"/>'; n-=1
    return t
fl=lambda g,f:f'<path d="{c.d(g)}" fill="{f}" stroke="none"/>'
def loaf(): # 비스듬히 본 휘낭시에. 납작한 금괴 모양에 가운데가 배꼽처럼 길게 부풀어 터진 윗면. 길이 78, 바닥 y=10
    rn=random.Random(11); rd=lambda p,q:Polygon(p).buffer(-q).buffer(q)
    T0=[(0,0),(62,0),(78,-19),(16,-19)]; top=rd(T0,1.6)
    dome=c.blob([(12,-7.4),(17,-12.4),(24,-18),(31,-21.6),(38,-23.4),(46,-23),(54,-20.6),(62,-16.6),(65.4,-12.4),(61,-8),(52,-5),(41,-3.4),(29,-3.6),(18,-5)])
    body=rd(list(MultiPoint(T0+[(2.6,10),(59.6,10),(75,-8.4)]).convex_hull.exterior.coords)[:-1],1.6)
    o=shp(body.union(dome),1.5,DEEP)+fl(top,FOOD)+grain(rn,body.difference(top.buffer(1)).buffer(-1.2),70,FOOD,.2,.5)
    o+=grain(rn,top.buffer(-.8),150,DEEP,.2,.5)+fl(dome,FOOD)
    hi=c.blob([(17,-11.4),(24,-17.4),(31,-21),(38,-22.6),(46,-22.2),(54,-19.8),(61,-16),(62,-13),(55,-10.6),(48,-9),(41,-8.4),(34,-7),(27,-8),(21,-8.6)]).intersection(dome); o+=fl(hi,LIGHT)
    o+=grain(rn,dome.difference(hi.buffer(-1.4)).buffer(-.6),70,DEEP,.18,.42)+grain(rn,hi.buffer(-1),46,FOOD,.25,.6)
    # 길게 터진 자리: 가장자리가 거칠고 속은 짙게
    xs=np.linspace(22,58,19); m=[-13.4-2.2*np.sin((x-20)/38*np.pi)+rn.uniform(-.75,.75) for x in xs]; w=[1.9*np.sin((x-21)/38*np.pi)**.7*rn.uniform(.55,1.25) for x in xs]
    crack=Polygon([(x,a-b) for x,a,b in zip(xs,m,w)]+[(x,a+b*.7) for x,a,b in list(zip(xs,m,w))[::-1]]).buffer(.18)
    o+=fl(crack,DEEP)+P('M'+'L'.join(f'{x:.2f} {a-b:.2f}' for x,a,b in zip(xs,m,w)),.6)
    for k,dx,dy in((5,-2.4,-3.4),(11,2.2,-3),(8,1.6,4),(14,2.8,2.6)): x,y=xs[k],m[k]+w[k]*(.7 if dy>0 else -1); o+=curve([(x,y),(x+dx*.35,y+dy*.55),(x+dx,y+dy)],.45)
    return o+curve([(12,-7.4),(17,-12.4),(22.4,-16.9)],.55,DEEP)+curve([(18,-5),(29,-3.6),(41,-3.4),(52,-5),(61,-8),(65.4,-12.4),(63,-15.8)],.55,DEEP)
def eggtart(): # 비스듬히 본 에그 타르트. 겹겹이 물결치는 테두리와 군데군데 탄 윗면. 너비 54, 바닥 y=17
    rn=random.Random(5); T=np.linspace(0,2*np.pi,241)
    ring=lambda a,b,w,dy=0:[(a*(1+w*np.cos(11*t+.4))*np.cos(t),b*(1+w*np.cos(11*t+.4))*np.sin(t)+dy) for t in T[:-1]]
    rim=Polygon(ring(25.4,12.6,.05)); base=Polygon(ring(19,7,.015,10)); side=MultiPoint([q for q in rim.exterior.coords if q[1]>4.5]+list(base.exterior.coords)).convex_hull.union(rim)
    o=shp(side,1.5,DEEP); g=side.difference(rim.buffer(.8)).buffer(-1.1); face=max(getattr(g,'geoms',[g]),key=lambda q:q.area).buffer(.6)
    def cut(g,w,f):
        g=g.intersection(face); return ''.join(P('M'+'L'.join(f'{x:.2f} {y:.2f}' for x,y in q.coords),w,s=f) for q in getattr(g,'geoms',[g]) if q.length>2.4)
    for k in(.2,.4,.6,.8): o+=cut(c.LineString([q for q in ring(25.4-6.4*k,12.6-5.6*k,.05*(1-k*.6),10*k)[8:113]]),.5,FOOD)
    for n in range(12): t=(n+.5)*2*np.pi/11-.4/11; o+=cut(c.LineString([(25.4*np.cos(t),12.6*np.sin(t)),(19*np.cos(t),7*np.sin(t)+10)]),.6,'currentColor') if np.sin(t)>.05 else ''
    o+=shp(rim,.8,FOOD)+''.join(P('M'+'L'.join(f'{x:.2f} {y:.2f}' for x,y in ring(25.4-a,12.6-a*.56,.05*(1-a*.08)))+'Z',.5,s=DEEP) for a in(1.4,2.7,4))
    fill=Polygon(ring(20,9.2,.028,.4)); o+=shp(fill,.8,LIGHT)+fl(fill.buffer(-.4).difference(Polygon(ring(19,8.2,.02,1.5))),FOOD)
    for x,y,a,b in((-9,-2.2,4.6,1.7),(3,-4.2,3.6,1.1),(11,.6,3,1.5),(-1.6,3.4,4.4,1.5),(-13,2.4,1.7,.8),(6.6,5.2,1.8,.7),(1,-.6,1.2,.5),(12.4,-3.6,1.3,.5),(-5,6.6,1.6,.5)): # 탄 자국은 가장자리가 번지게
        z=np.linspace(0,6.28,10)[:-1]; q=[rn.uniform(.72,1.25) for _ in z]; g=lambda e:c.blob([(x+(a*u+e)*np.cos(v),y+(b*u+e*.6)*np.sin(v)) for u,v in zip(q,z)],6).intersection(fill.buffer(-.5)); o+=fl(g(1.3),FOOD)+fl(g(.2),DEEP)+fl(g(-.32*a),S)
    return o+grain(rn,fill.buffer(-1.4),26,FOOD,.2,.45)
def pair(): # 1인 세트: 컵 하나와 고를 수 있는 디저트 두 가지
    y=322; o=hot(21,y-132,100,132)+plate(140,y-10.5,63,.165)
    return o+G(174.4,y-25,1.06,eggtart())+G(80,y-16.6,.97,loaf())+P(f'M-8 {y}H216',1.4,s=K)
art=lambda b,vb,st:f'<svg class="a" style="{st}" viewBox="{vb}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">{b}</svg>'
def outside():
    mx=[list(z) for z in c.segno.make('https://order.knitcoffee.co.kr/?from=intro',error='m',micro=False).matrix]; n=len(mx)
    qs=f'<svg class="q" viewBox="0 0 {n} {n}" shape-rendering="crispEdges"><path fill="{INK}" d="'+''.join(f'M{x} {y}h1v1h-1z' for y,l in enumerate(mx) for x,v in enumerate(l) if v)+'"/></svg>'
    p1=art(cloud(18,34,26)+cloud(150,22,24)+city(100,BV)+P('M-8 100H208',.4)+G(0,-97,1,put(c.me_side(),44,.4))+G(80,106-FL*.62,.62,fit(van(0),.62,1))+P('M-8 106H208',.9)+L('M-8 108.4H208'),"0 0 208 436.8","left:0;top:0;width:100mm;height:210mm")
    p1+='<h2>PICK UP &amp; DELIVERY</h2>'+rows([('매장에서 가져가기','한 잔부터'),('배달','12만원부터, 배달비 없음'),('배달하는 곳','니트커피 주변 어디든 환영')],'d1')+'<div class="hr"><p><span></span><span>매장에서 가져가기</span><span>배달 도착</span></p>'+''.join(f'<p><span>{n}</span><b>{" - ".join(r["hours"][k])}</b><b>{r["hours"][k][0]} - {DLV}</b></p>' for n,k in(('월요일부터 금요일','weekday'),('토요일, 공휴일','holiday'),('일요일','sunday')))+'</div><p class="h hc">주문 마감</p>'+rows([('음료 49잔까지','받으시기 3시간 전'),('음료 50잔부터','전날 오후 3시'),('디저트가 있으면','전날 낮 12시'),('문 연 뒤 3시간 안에 받으시면','전날 오후 5시')],'dd')
    p1+='<p class="tx cx">음료만 주문하셨다면 받으시기 2시간 전까지,<br>디저트가 있으면 전날 오후 3시까지 취소하실 때<br>전액 환불해 드립니다.</p>'+qs+'<p class="ad"><strong>QR을 찍고 편하게<br>단체주문하세요</strong><b>order.knitcoffee.co.kr</b><br>070-7717-0613<br>서울 중구 소월로2길 30, 상가동 107호</p>'
    p2=f'<h2>SET FOR ONE</h2><p class="big">1인 세트</p><p class="sb">음료 한 잔에 휘낭시에나<br>에그 타르트 하나를 드립니다</p>'+art(pair(),"0 0 208 436.8",f"left:0;top:0;width:100mm;height:210mm;color:{INK}")+f'<p class="pr"><small>한 분</small>{won2(SETP)}<small>원부터</small></p>'
    tl=lambda n,a,b:f'<div><img src="file://{R}/photos/screen/{n}.jpg"><b>{a}</b><span>{b}</span></div>' # 사진은 screen_photo.py
    p3='<h2>MIX &amp; MATCH</h2><p class="h h1">디저트를 고르고</p><div class="tl">'+tl('fpl','플레인 휘낭시에',won(SETP))+tl('teg','에그 타르트',won(EGG))+'</div>'
    p3+=f'<p class="h h2k">음료는 자유롭게</p><p class="tx t2">음료 {nd}종을 한 분 한 분 다르게 고르실 수 있습니다. HOT과 ICE, 원두도 섞을 수 있어 취향이 달라도 한 번에 주문하실 수 있습니다.</p><p class="h h3k">인원별 금액</p><div class="tb"><p><span>인원</span><span>플레인 휘낭시에</span><span>에그 타르트</span></p>'+''.join(f'<p><b>{n}명</b><b>{won(SETP*n)}</b><b>{won(EGG*n)}</b></p>' for n in(10,20,30,50))+'</div><p class="note n2">아메리카노로 고르셨을 때의 금액입니다.</p>'
    p3+=rows([('디저트를 한 분에 두 개',f'{won(TWO)}부터'),('주문 마감','전날 낮 12시')],'d3')+f'<div class="bx cs"><img src="file://{R}/photos/screen/case.jpg"><div><b>한 분씩 따로 담는 1인 포장</b><p>종이를 깐 용기에 나무 포크와 나이프까지. 디저트를 두 개 담으셔도 값은 같습니다.</p><b>한 분에 {M["PLATE"]["price"]}원</b></div></div>'+'<p class="tx pk">다른 음료와 디저트만 따로 고르실 수도 있습니다. 전체 메뉴와 가격은 QR로 보실 수 있습니다.</p>'
    p4=art(cover(),"0 0 208 436.8","left:0;top:0;width:100mm;height:210mm;clip-path:inset(0 -3mm 0 0)")+LG(0,0,1,INK).replace("<svg ","<svg class=lg ",1)+'<h1>DELIVERY<br>&amp; PICK UP</h1><p class="li">SPECIALTY COFFEE<br>HANDCRAFTED DESSERTS</p><p class="gd">회의와 손님맞이를 위한 단체주문</p>'
    return [p1,p2,p3,p4]
CSS=f'''@font-face{{font-family:P;src:url(file://{R}/app/public/font/pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;margin:0;padding:0}}@page{{size:406mm 216mm;margin:0}}html{{background:{K}}}html,body{{width:406mm;height:216mm;overflow:hidden}}body{{position:relative;color:{INK};background:{K} url(paper.jpg) 0 0/406mm 216mm;font:450 3.05mm/1.6 P;word-break:keep-all;-webkit-print-color-adjust:exact;font-feature-settings:"tnum"}}
.p{{position:absolute;top:3mm;width:100mm;height:210mm}}.p>*{{position:absolute}}svg{{display:block}}svg.a{{overflow:visible}}.pan{{position:absolute;left:0;top:0;width:406mm;height:216mm}}
h1,h2,h3,.li{{font-family:Archivo;font-stretch:125%;font-weight:800}}h2{{left:11mm;right:11mm;font-size:5.6mm;line-height:1;font-weight:700;letter-spacing:.05em}}.tx{{left:11mm;right:11mm;font-size:3.05mm;line-height:1.72;letter-spacing:-.01em}}
.in h2{{top:111mm}}.in .ko{{left:11mm;right:11mm;top:120.2mm;font-size:4.6mm;line-height:1.4;font-weight:700;letter-spacing:-.02em}}.in .tx{{top:130.4mm}}.in dl{{top:155mm}}.kb{{font-size:8.2mm!important;font-weight:780!important;line-height:1.15!important;top:118.4mm!important;letter-spacing:-.035em!important}}.kb small{{display:block;font-size:4.6mm;font-weight:700;letter-spacing:-.02em;line-height:1.45}}.in .tb2{{top:136.2mm}}
.in .big3{{border-top-width:.5mm}}.big3 div{{align-items:center;line-height:10mm;border-bottom-width:.25mm}}.big3 dt{{font-size:3.6mm;font-weight:640}}.big3 dd{{font-size:5.4mm;font-weight:780;letter-spacing:-.02em}}.big3 div:nth-child(2) dd{{font-size:4.4mm;font-weight:720}}
.bx{{left:11mm;right:11mm}}.dv{{top:189mm;border:.3mm solid;display:flex;justify-content:space-between;padding:0 3mm;line-height:8.4mm;font-size:3.3mm}}.dv b{{font-weight:700}}
.one{{top:179.6mm;background:{TONE};padding:2.6mm 3mm 2.8mm}}.one p{{font-size:2.95mm;line-height:1.6;letter-spacing:-.01em}}.one p:first-child{{display:flex;justify-content:space-between;font-size:4mm;line-height:1.3;margin-bottom:1.2mm}}.one b,.cs b{{font-weight:740}}
.cs{{top:166.8mm;height:20.8mm;background:{TONE};display:flex}}.cs img{{display:block;width:24mm;height:20.8mm;object-fit:cover}}.cs div{{flex:1;padding:1.7mm 2mm 0 3mm;font-size:2.7mm;line-height:1.5;letter-spacing:-.02em}}.cs b{{display:block;font-size:3.4mm;line-height:1.35}}.cs p+b{{margin-top:.5mm;font-size:3.1mm}}
.hr{{left:11mm;right:11mm;top:88.6mm}}.hr p{{display:flex;border-bottom:.12mm solid;line-height:6.3mm;font-size:3.05mm}}.hr p:first-child{{font-size:2.75mm;line-height:6mm}}.hr p>*{{width:24mm;text-align:right}}.hr p>:first-child{{width:30mm;text-align:left}}.hr b{{font-weight:660}}
.note{{left:11mm;right:11mm;top:186.4mm;font-size:2.6mm}}
dl{{left:11mm;right:11mm;border-top:.25mm solid}}dl div{{display:flex;justify-content:space-between;border-bottom:.12mm solid;line-height:6.9mm;font-size:3.05mm}}dd{{font-weight:660}}
.out>h2{{top:13mm}}.out .tx{{top:21.6mm}}.out .pk{{top:auto;bottom:10.5mm}}
.dark{{color:{K}}}.dark::before{{content:"";position:absolute;inset:-3mm 0;background:{INK}}}.dark h2{{top:13mm}}.big{{left:10mm;top:22mm;font-size:17mm;line-height:1.1;font-weight:760;letter-spacing:-.04em}}.sb{{left:11mm;top:46mm;font-size:4.2mm;line-height:1.5;font-weight:540}}.pr{{left:11mm;right:11mm;top:171mm;font-size:18mm;line-height:1;font-weight:760;letter-spacing:-.03em;white-space:nowrap}}.pr small{{font-size:4.6mm;font-weight:620;letter-spacing:0;margin:0 1.6mm 0 0}}.pr small+small,.pr small:last-child{{margin:0 0 0 1.6mm}}
.out .h1{{top:25mm}}.tl{{left:11mm;right:11mm;top:31.5mm;display:flex;gap:4mm}}.tl div{{flex:1;border:.25mm solid;padding:0 0 2.8mm;text-align:center;line-height:1.5}}.tl img{{display:block;width:calc(100% + .5mm);height:25.25mm;object-fit:cover;margin:-.25mm -.25mm 2.6mm}}.tl b{{display:block;font-weight:660;font-size:3.3mm}}.tl span{{font-size:3.3mm}}.out .h2k{{top:79mm}}.out .t2{{top:84mm}}.out .h3k{{top:103.5mm}}.tb{{left:11mm;right:11mm;top:109mm;border-top:.25mm solid}}.tb p{{display:flex;border-bottom:.12mm solid;line-height:7.2mm;font-size:3.3mm}}.tb p:first-child{{font-size:2.8mm;line-height:6.2mm}}.tb p>*{{flex:1.3;text-align:right;font-weight:680}}.tb span{{font-weight:480!important}}.tb p>:first-child{{flex:.8;text-align:left}}.out .n2{{top:146mm}}.out .d3{{top:151.6mm}}
.out .hc{{top:118mm}}.h{{left:11mm;top:112mm;font-weight:680;font-size:3.4mm;line-height:1}}.out .d1{{top:68.4mm}}.dd{{top:123.4mm}}.out>.a+h2{{top:59mm;font-size:5mm;letter-spacing:.03em;white-space:nowrap}}.out dl div{{line-height:6.3mm}}.out .cx{{top:151.3mm}}.q{{left:11mm;bottom:12mm;width:27mm;height:27mm}}.ad{{left:42mm;bottom:11.2mm;line-height:1.5;font-size:2.95mm}}.ad strong{{display:block;font-size:3.7mm;font-weight:680;line-height:1.4;margin-bottom:1.6mm}}.ad b{{font-weight:700}}
.lg{{left:39mm!important;top:17mm;width:22mm;height:16.8mm}}.cover h1{{left:0;right:0;top:143mm;text-align:center;font-size:6.1mm;line-height:1.35;letter-spacing:.09em}}.li{{left:0;right:0;top:168mm;text-align:center;font-size:3mm;font-weight:700;line-height:1.55;letter-spacing:.08em}}.gd{{left:0;right:0;bottom:12mm;text-align:center;font-size:4mm;font-weight:640}}'''
def page(name,pan,ps,k):
    b=''.join(f'<section class="p {k}{" cover" if k=="out" and i==3 else " dark" if k=="out" and i==1 else ""}" style="left:{3+100*i}mm">{x}</section>' for i,x in enumerate(ps))
    if pan: b=f'<svg class="pan" viewBox="{-3*U} {-3*U} {406*U} {216*U}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">{pan}</svg>'+b
    h=f'<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="{c.FONT}"><style>{CSS}</style><body>{b}</body></html>'
    for n in USE: open(f'{B}{n}/{name}.html','w').write(re.sub('|'.join((INK,K,TONE,FOOD)),lambda q:PAL[n][(INK,K,TONE,FOOD).index(q[0])],h))
page('in',inside(),IN,'in'); page('out','',outside(),'out')
