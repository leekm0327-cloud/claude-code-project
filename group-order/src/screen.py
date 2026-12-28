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
        o+=''.join(f'<circle cx="{x+r*.64*q*np.cos(t):.2f}" cy="{y+r*.64*q*np.sin(t):.2f}" r="{rnd.uniform(.12,.3):.2f}" fill="{K}" stroke="none"/>' for q,t in((rnd.random()**.5,rnd.uniform(0,6.3)) for _ in range(150)))+curve([(x-r*.05,y-r*.2),(x+r*.06,y-r*.02),(x-r*.02,y+r*.16)],.45,K)
    else:
        o+=f'<g transform="translate({x} {y}) scale({r})">{P(c.ripple(.67,10,.05,.5),.01,K,"none")}</g>'; put=[]
        for _ in range(2500):
            q=rnd.uniform(1.7,3); d,t=r*.54*rnd.random()**.5,rnd.uniform(0,6.3); a,b=x+d*np.cos(t),y+d*np.sin(t)
            if any((a-p)**2+(b-w)**2<(q+e)**2*.5 for p,w,e in put): continue
            put.append((a,b,q)); g=c.blob([(a+q*rnd.uniform(.7,1.15)*np.cos(z),b+q*rnd.uniform(.7,1.15)*np.sin(z)) for z in np.linspace(0,6.28,7)[:-1]],5); o+=shp(g,.3,S,K)
        for _ in range(16): # 허브
            d,t,e=r*.46*rnd.random()**.5,rnd.uniform(0,6.3),rnd.uniform(0,6.3); a,b=x+d*np.cos(t),y+d*np.sin(t); o+=P(f'M{a:.2f} {b:.2f}l{1.7*np.cos(e):.2f} {1.7*np.sin(e):.2f}',.45,s=K)
    return o

# ---------- 안쪽 네 면: 매장, 거리, 거리, 회의실이 한 바닥 선으로 이어짐
def lamp(x,y): return P(f'M{x} -20V{y}',.5)+P(f'M{x-11} {y+10}Q{x-10} {y} {x} {y}T{x+11} {y+10}Z',.9,S)+P(f'M{x-3.4} {y+10}Q{x} {y+15} {x+3.4} {y+10}',.6,K)
def machine(x,y): # 에스프레소 머신, 바닥 가운데 (x,y)
    o=P(f'M{x-30} {y-4}V{y}M{x+30} {y-4}V{y}',2.4)
    o+=P(f'M{x-35} {y-10}H{x+35}V{y-4}H{x-35}Z',.9,K)+P(f'M{x-31} {y-30}H{x+31}V{y-10}H{x-31}Z',.9,K)+P(f'M{x-36} {y-44}Q{x-36} {y-47} {x-33} {y-47}H{x+33}Q{x+36} {y-47} {x+36} {y-44}V{y-29}H{x-36}Z',.9,S)
    o+=LG(x-9,y-44.6,18,K)+''.join(f'<circle cx="{x+s*27}" cy="{y-38}" r="3" fill="{K}" stroke="none"/>'+P(f'M{x+s*27} {y-38}l1.4 -1.6',.5) for s in(-1,1))
    for a in(-15,15):
        o+=P(f'M{x+a-6} {y-29}H{x+a+6}V{y-25.4}H{x+a-6}Z',.7,S)+P(f'M{x+a-5} {y-25}H{x+a+5}L{x+a+3.6} {y-22}H{x+a-3.6}Z',.6,K)+P(f'M{x+a} {y-23.6}V{y-18.4}',1.7)
        o+=P(f'M{x+a-4} {y-16.4}H{x+a+4}Q{x+a+3.6} {y-10.6} {x+a+1.8} {y-10.4}H{x+a-1.8}Q{x+a-3.6} {y-10.6} {x+a-4} {y-16.4}Z',.6,K)+P(f'M{x+a+3.8} {y-15.4}q3 .4 -.8 3',.6)
    o+=''.join(P(f'M{x+a} {y-47}h6l-.8 -5h-4.4Z',.55,K) for a in(-27,-19,-11,-3,5,13,21))
    return o
def shop():
    o=f'<svg x="16" y="86" width="176" height="96" viewBox="16 86 176 96">{cloud(30,104,24)}{city(182,[(16,18,46,"grid"),(36,16,70,"line"),(56,22,54,"win"),(80,18,82,"slant"),(102,16,48,"fin"),(120,22,74,"grid"),(144,16,56,"line"),(164,26,66,"win")])}</svg>'
    o+=P('M16 86H192V182H16ZM74.6 86V182M133.4 86V182',.9)
    o+=lamp(45,40)+lamp(104,40)+lamp(163,40)
    o+=P('M88 172H150V178H88Z',3,K,K)+halo(machine(119,178),5)
    g=c.driver(0,0,1); o+=G(63,130,1.12,halo(g,4)[:-len(g)].replace(TONE,K)+g) # 머신 앞에 선 사람
    o+=halo(hot(162,159.4,17)+iced(182,151,14.6,27),4)
    o+=P('M6 178H202V184.6H6Z',1.1,K)+P('M11 184.6H197V256H11Z',1.1,K)
    o+=''.join(P(f'M{x} 184.6V256',.35) for x in range(17,197,6) if not 72<x<136)+LG(83,199,42,INK)
    return o
def room():
    b=c.table().replace('id="g','id="r'); return b
SKY=[(208,16,60,'win'),(226,20,96,'line'),(248,24,74,'grid'),(274,18,116,'slant'),(294,16,66,'win'),(312,20,92,'fin'),(334,28,134,'step'),(364,20,104,'grid'),(386,22,80,'line'),(410,18,62,'win'),(430,20,98,'grid'),(452,17,72,'line'),(471,22,118,'slant'),(495,20,88,'win'),(517,27,140,'step'),(546,20,108,'grid'),(568,18,84,'line'),(588,16,60,'fin'),(606,18,76,'grid')]
def inside():
    st=cloud(222,96,34)+cloud(300,62,28)+cloud(424,84,32)+cloud(500,52,30)+cloud(566,92,28)+city(224,SKY)+P('M208 224H624',.6)
    v=P('M13 238V178Q13 163 27 162L128 160.4Q137 160.4 142 166L163 196.4L184 200.6Q194 203 195 214V238Z',7,K,K)+c.van()
    b=G(0,0,1,shop())+st+G(208,0,1,c.me_side())+G(416,0,1,v)+'<svg x="624" y="-20" width="222" height="290" viewBox="0 -20 222 290">'+room()+'</svg>'
    b+=P('M208 -20V256M624 -20V256',1.1)+P('M-12 256H844',1.1) # 벽이 접는 선과 같은 자리
    return b
T=lambda en,ko:f'<h2>{en}</h2><p class="ko">{ko}</p>'
rows=lambda L,k='':f'<dl class="{k}">'+''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a,b in L)+'</dl>'
SETP=m['ame']['price']+m['fpl']['price']; r=M['RULES']; assert (r['bigCups'],r['leadHours'],r['bigDeadline'],r['dessertDeadline'],r['earlyDeadline'],r['deliveryMin'])==(50,3,'15:00','12:00','17:00',120000)
assert r['hours']=={'weekday':['07:00','20:00'],'holiday':['09:00','20:00'],'sunday':['09:00','18:00']} and SETP*14<120000<=SETP*15
IN=[T('ORDER','사이트에서 고르시면 매장에서 준비합니다')+rows([('음료 49잔까지','받으시기 3시간 전'),('음료 50잔부터','전날 오후 3시'),('디저트가 있으면','전날 낮 12시'),('이른 아침에 받으시면','전날 오후 5시')])+'<p class="note">이른 아침은 문을 연 뒤 3시간 안입니다.<br>주문을 확인해 드린 뒤에 결제하시면 됩니다.</p>',
 T('PICK UP','한 잔부터 준비합니다')+rows([('월요일부터 금요일','07:00 - 20:00'),('토요일, 공휴일','09:00 - 20:00'),('일요일','09:00 - 18:00'),('전화','070-7717-0613')])+'<p class="note">서울 중구 소월로2길 30, 상가동 107호<br>서울역에서 가져가실 수 있습니다.</p>',
 T('DELIVERY','계신 곳까지 가져다드립니다')+rows([('주문 금액','12만원부터'),('1인 세트로 고르시면','15명부터'),('배달비','없음'),('배달하는 곳','매장에서 걸어서 10분 안')])+'<p class="note">더 먼 곳은 주문 전에 문의해 주세요.</p>',
 T('TOGETHER','음료 한 잔과 디저트 하나, 1인 세트')+rows([(f'{n}명',won(SETP*n)) for n in(10,20,30,50)])+'<p class="note">아메리카노와 플레인 휘낭시에 기준입니다.<br>음료와 디저트는 자유롭게 섞으실 수 있습니다.</p>']

# ---------- 바깥 네 면
def cover():
    a=re.sub(r'<svg class="logo.*?</svg>|<h1>.*','',c.fig(c.me_back,.86),flags=re.S)
    return a
def qrbox():
    st=c.pov2(); return st.replace(LG(86,234,36,INK),'')
tp=lambda x:'<i>'+('HOT' if 'hot' in x.get('temps',['hot','ice']) else '')+'</i><i>'+('ICE' if 'ice' in x.get('temps',['hot','ice']) else '')+'</i>'
def drinks():
    o=''
    for g,t in(('커피','COFFEE'),('시그니처','SIGNATURE'),('커피가 아닌 음료','NON COFFEE'),('차','TEA')):
        o+=f'<h3>{t}</h3><ul>'+''.join(f'<li><span>{x["name"]}{"<small>"+x["note"]+"</small>" if x.get("note") else ""}</span>{tp(x)}<b>{x["price"]:,}</b></li>' for x in M['MENU'] if x.get('group')==g)+'</ul>'
    e=M['DEFAULTS']['beans']['decaf']['extra']
    return o+'<h3>BEANS</h3><ul class="bean">'+''.join(f'<li><span>{b["name"]}</span><em>{b.get("taste") or f"{e}원 추가"}</em></li>' for b in M['BEANS'])+'</ul>'
DS=[('fpl','plain'),('fsc','salt'),('fal','almond'),('fac','crumble'),('teg','egg'),('tcn','corn'),('tch','choc'),('tpc','pecan'),('tbf','beef')]
def dessert():
    o=''
    for t,ko,w in(('f','휘낭시에','FINANCIER'),('t','타르트','TART')):
        o+=f'<h3>{w}<span>{ko}</span></h3><div class="{t}">'
        for i,k in DS:
            if i[0]!=t: continue
            g=fin2(20,24,21,42,k) if t=='f' else tart2(22,22,20,k); n=re.sub(' ?(휘낭시에|타르트)$','',m[i]['name']).replace('애플 시나몬 크럼블','애플 시나몬<br>크럼블')
            o+=f'<figure><svg viewBox="0 0 {"40 48" if t=="f" else "44 44"}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">{g}</svg><figcaption>{n}<b>{m[i]["price"]:,}</b></figcaption></figure>'
        o+='</div>'
    return o
art=lambda b,vb,st:f'<svg class="a" style="{st}" viewBox="{vb}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">{b}</svg>'
row=lambda:P('M23 63H186',1)+latte(23,41.6,14)+iced(50,30,19,32,'latte')+hot(78,37.5,22.6)+iced(110,30,19,32,'black')+hot(138,37.5,22.6)+latte(186,41.6,14)
def outside():
    q=c.segno.make('https://order.knitcoffee.co.kr/?from=intro',error='m',micro=False); mx=[list(z) for z in q.matrix]; n=len(mx); s=21/n
    qs=f'<svg class="q" viewBox="0 0 {n} {n}" shape-rendering="crispEdges"><path fill="{INK}" d="'+''.join(f'M{x} {y}h1v1h-1z' for y,l in enumerate(mx) for x,v in enumerate(l) if v)+'"/></svg>'
    p1=art(cloud(18,76,28)+cloud(152,64,30)+city(236,c.C3)+qrbox(),'0 0 208 372','left:0;top:34.2mm;width:100mm;height:178.8mm;clip-path:inset(0 0 0 -3mm)')+qs+'<h2 class="any">ANYWHERE</h2><p class="ko any2">QR을 찍고 편하게 단체주문하세요</p><p class="ad"><b>order.knitcoffee.co.kr</b><br>070-7717-0613</p>'
    p2=f'<h2>DRINKS</h2>{art(row(),"-14 0 236 64","left:0;top:26.6mm;width:100mm;height:27.1mm")}<div class="dr">{drinks()}</div>'
    pk=M['PLATE']['price']
    p3=f'<h2>DESSERTS</h2><div class="ds">{dessert()}</div><p class="note pk">디저트는 하나씩 봉투에 담아 드립니다.<br>한 분씩 용기에 담는 1인 포장은 {pk}원이고, 두 개까지 담습니다.</p>'
    p4=f'<div class="cv">{cover()}</div>{LG(0,0,1,INK).replace("<svg ","<svg class=lg ",1)}<h1>DELIVERY<br>&amp; PICK UP</h1><p class="li">SPECIALTY COFFEE<br>HANDCRAFTED DESSERTS</p><p class="gd">니트커피 단체주문 안내</p>'
    return [p1,p2,p3,p4]
CSS=f'''@font-face{{font-family:P;src:url(file://{R}/app/public/font/pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;margin:0;padding:0}}@page{{size:406mm 216mm;margin:0}}html{{background:{K}}}html,body{{width:406mm;height:216mm;overflow:hidden}}body{{position:relative;color:{INK};background:{K} url(kraft.jpg) 0 0/406mm 216mm;font:450 3.05mm/1.6 P;word-break:keep-all;-webkit-print-color-adjust:exact;font-feature-settings:"tnum"}}
.p{{position:absolute;top:3mm;width:100mm;height:210mm}}.p>*{{position:absolute}}svg{{display:block}}svg.a{{overflow:visible}}.pan{{position:absolute;left:0;top:0;width:406mm;height:216mm}}
h1,h2,h3,.li{{font-family:Archivo;font-stretch:125%;font-weight:800;text-align:center}}h2{{left:0;right:0;font-size:6.6mm;line-height:1;letter-spacing:.08em}}.ko{{left:0;right:0;text-align:center;font-size:3.5mm;font-weight:560;line-height:1.4;letter-spacing:-.01em}}
.in h2{{top:133mm}}.in .ko{{top:143.4mm}}dl{{left:13mm;right:13mm;top:155mm;border-top:.25mm solid}}dl div{{display:flex;justify-content:space-between;border-bottom:.12mm solid;line-height:7.4mm;font-size:3.25mm}}dd{{font-weight:680;margin:0}}.note{{left:13mm;right:13mm;font-size:2.75mm;line-height:1.6;text-align:center}}.in .note{{bottom:11mm}}
.out>h2{{top:13mm}}.dr{{left:12mm;right:12mm;top:60.6mm}}.dr h3{{font-size:2.35mm;font-weight:700;letter-spacing:.1em;text-align:left;line-height:1;margin:3.7mm 0 1.2mm}}.dr h3:first-child{{margin-top:0}}ul{{list-style:none;border-top:.25mm solid}}li{{display:flex;align-items:center;min-height:5.75mm;border-bottom:.12mm solid;font-size:3.1mm;line-height:1.2}}li span{{flex:1}}li small{{font-size:2.35mm;font-weight:430;margin-left:2mm}}li i{{font:700 1.75mm Archivo;font-stretch:115%;width:6.6mm;letter-spacing:.04em}}li b{{width:9mm;text-align:right;font-weight:680}}li em{{font-style:normal}}
.ds{{left:10mm;right:10mm;top:27mm}}.ds h3{{font-size:2.35mm;font-weight:700;letter-spacing:.1em;text-align:left;line-height:1;padding-bottom:1.4mm;border-bottom:.25mm solid;margin-bottom:5mm}}.ds h3 span{{font:560 2.75mm/1 P;letter-spacing:0;margin-left:2mm}}.ds div{{display:flex;flex-wrap:wrap;justify-content:center}}.ds .f{{margin-bottom:9mm}}figure{{text-align:center}}.f figure{{width:20mm}}.t figure{{width:26.6mm;margin-bottom:5mm}}figure svg{{margin:0 auto 1.8mm}}.f svg{{width:22.6mm;height:27.1mm;margin-left:-1.3mm;overflow:visible;margin-bottom:3mm}}.t svg{{width:24mm;height:24mm}}figcaption{{font-size:2.95mm;line-height:1.35;font-weight:520}}figcaption b{{display:block;font-weight:700;margin-top:.5mm}}.pk{{bottom:12mm}}
h2.any{{top:15mm!important;font-size:8.4mm}}.any2{{top:27.4mm}}.ad{{left:0;right:0;top:36mm;text-align:center;font-size:3.3mm;line-height:1.6}}.ad b{{font-weight:700;font-size:3.9mm}}.q{{width:21mm;height:21mm;left:39.5mm;top:144mm}}
.cv{{left:0;top:0;width:100mm;height:210mm;clip-path:inset(0 -3mm 0 0)}}.cv .sc{{position:absolute;left:0;top:12mm;width:100mm;height:176.9mm;overflow:visible}}.lg{{left:39mm!important;top:19mm;width:22mm;height:16.8mm}}.cover h1{{left:0;right:0;top:148.6mm;font-size:6.1mm;line-height:1.35;letter-spacing:.09em}}.li{{left:0;right:0;top:173mm;font-size:3mm;font-weight:700;line-height:1.55;letter-spacing:.08em}}.gd{{left:0;right:0;bottom:12mm;text-align:center;font-size:3.4mm;font-weight:560}}'''
def page(name,pan,ps,k):
    b=''.join(f'<section class="p {k}{" cover" if k=="out" and i==3 else ""}" style="left:{3+100*i}mm">{x}</section>' for i,x in enumerate(ps))
    if pan: b=f'<svg class="pan" viewBox="{-3*U} {-6*U} {406*U} {216*U}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">{pan}</svg>'+b
    open(f'{B}{name}.html','w').write(f'<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="{c.FONT}"><style>{CSS}</style><body>{b}</body></html>')
page('in',inside(),IN,'in'); page('out','',outside(),'out')
