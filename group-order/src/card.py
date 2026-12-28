# 단체주문 카드 두 가지(90x50mm, 사방 재단 여백 1mm). python3 src/card.py && node src/card.js   필요: pip install segno
import os,segno
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O=R+'/build/card/'; os.makedirs(O,exist_ok=True)
INK,WOOL,CARAMEL,GREEN='#20251B','#F0F1EB','#B27A38','#5B6549'
LOGO=open(R+'/assets/logo.path').read()
logo=lambda w,c=INK:f'<svg viewBox="-1 -1 234 178" style="width:{w}mm;display:block;flex:none"><path fill="{c}" fill-rule="evenodd" d="{LOGO}"/></svg>'
matrix=lambda src:[[bool(v) for v in r] for r in segno.make(f'https://order.knitcoffee.co.kr/?from={src}',error='m',boost_error=False).matrix]
def qr(src,mm):
    m=matrix(src); k=len(m); d=''.join(f'M{x} {y}h1v1h-1z' for y,r in enumerate(m) for x,v in enumerate(r) if v)
    return f'<svg viewBox="0 0 {k} {k}" style="width:{mm}mm;height:{mm}mm;display:block;flex:none" shape-rendering="crispEdges"><path fill="{INK}" d="{d}"/></svg>'

# ---- A 앞: 카드 전체가 코바늘 도안 한 장. 왼쪽은 무늬가 다 다른 컵 스무 개, 오른쪽은 실제로 찍히는 QR
COLS,ROWS,S=84,48,1.1
def knit():
    g=[['g']*COLS for _ in range(ROWS)]
    for r in range(ROWS):
        for c in range(45,COLS): g[r][c]='w'
    cup=['.wwwww.','wwwwwww','.kkkkk.','.sssss.','.sssss.','.sssss.','.wwwww.','..www..']
    # 슬리브 무늬(가로 5, 세로 3)는 컵마다 다릅니다. k는 먹색, w는 흰색 코
    pat=['k.k.k.k.k.k.k.k','kkkkk.....kkkkk','..k...k.k.k...k','.k.k.k.k.k.k.k.','ww.ww..w..ww.ww','w.w.ww.w.ww.w.w','k...k.k.k...k..','..w...www...w..','kk.kk.....kk.kk','k.w.kk.w.kk.w.k','.....kkkkk.....','w...w.w.w...w..','kwkwkwkwkwkwkwk','..k..k.k.k..k..','wwwww.....wwwww','k.k.k.k.k.k.k.k','k..k..k..k..k..','.w.w.wwwww.w.w.','kk...kkk..kkkk.','w.k.w.k.k.w.k.w','..k...kkk.kkkkk','k.k.kk.k.kk.k.k','.kkk.k...k.kkk.','w.w.w.....w.w.w','kkkkkkkkkkkkkkk']
    for i in range(20):
        x,y=3+(i%5)*8,3+(i//5)*11
        for r,row in enumerate(cup):
            for c,v in enumerate(row):
                if v=='.': continue
                if v=='s': t=pat[i][(r-3)*5+c-1]; v=t if t!='.' else 's'
                g[y+r][x+c]=v
    m=matrix('card'); n=len(m); x0,y0=45+(38-n)//2,5
    for y in range(n):
        for x in range(n):
            if m[y][x]: g[y0+y][x0+x]='k'
    base={'g':GREEN,'w':WOOL,'s':CARAMEL,'k':INK}; lit={'g':'#657053','w':'#FAFBF7','s':'#BF8844','k':'#2B3125'}
    # 한 코는 빈틈없이 맞물리는 두 잎. 그래서 색이 바뀌는 자리가 실제 편물처럼 톱니 모양이 됩니다.
    leaf={k:['',''] for k in base}
    for r in range(-1,ROWS):
        for c in range(COLS):
            k=g[max(r,0)][c]
            d=.4 if c<45 else .2  # QR 쪽은 톱니를 얕게 해 잘 찍히게 합니다
            leaf[k][0]+=f'M{c} {r}l.5 {d}v1l-.5 -{d}z'; leaf[k][1]+=f'M{c+1} {r}l-.5 {d}v1l.5 -{d}z'
    seam=''.join(f'M{c} {r}l.5 {.4 if c<45 else .2}l.5 -{.4 if c<45 else .2}' for r in range(-1,ROWS+1) for c in range(COLS))+''.join(f'M{c/2} 0V{ROWS}' for c in range(2*COLS))
    body=''.join(f'<path fill="{base[k]}" stroke="{base[k]}" stroke-width=".03" d="{a}"/><path fill="{lit[k]}" stroke="{lit[k]}" stroke-width=".03" d="{b}"/>' for k,(a,b) in leaf.items())
    return f'<svg viewBox="0 0 {COLS} {ROWS}" style="position:absolute;left:{(92-COLS*S)/2}mm;top:{(52-ROWS*S)/2}mm;width:{COLS*S}mm;height:{ROWS*S}mm">{body}<path d="{seam}" fill="none" stroke="#20251B" stroke-opacity=".16" stroke-width=".07"/></svg>'
Afront=knit()+f'<div class="tag">찍으면 커피가 됩니다</div>'

# ---- A 뒤: 옷 안쪽 라벨처럼
W=f'fill="none" stroke="{INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"'
tub=lambda t:f'<svg viewBox="0 0 44 34"><path {W} d="M4 7h36M7 7l4 24h22l4-24"/><text x="22" y="24" text-anchor="middle" font-size="12.5" font-weight="700" fill="{INK}">{t}</text></svg>'
cake=f'<svg viewBox="-3 -2 80 44"><path {W.replace("1.5","2.6",1)} d="M4 20l7 15q.8 2 3 2h46q2.200 0 3-2l7-15zM4 20Q3 18 5 16L13 7q2-2 5-2h38q3 0 5 2l8 9q2 2 1 4M23 14l5-3M36 11l6 2M48 15l5-3"/></svg>'
sun=f'<svg viewBox="0 0 44 34"><path {W} d="M5 28h34M12 28a10 10 0 0 1 20 0M22 6v6M7 13l4 4M37 13l-4 4"/></svg>'
care=[(tub('~49'),'음료 49잔까지','3시간 전'),(tub('50~'),'음료 50잔부터','전날 오후 3시'),(cake,'디저트 있으면','전날 낮 12시'),(sun,'아침 일찍이면','전날 오후 5시')]
Aback=f'''<div class="lab"><div class="top"><h1>인원수대로 준비합니다</h1>{logo(10)}</div>
<div class="care">{''.join(f'<div>{i}<p>{a}</p><b>{b}</b></div>' for i,a,b in care)}</div>
<div class="two"><p><b>픽업</b>한 잔부터<br><b>배달</b>12만원부터, 걸어서 10분 안 무료</p><p><b>커피</b>5,000원부터<br><b>1인 세트</b>커피와 휘낭시에 8,200원부터</p></div>
<div class="foot"><p><b>order.knitcoffee.co.kr</b><br>070-7717-0613</p><p>서울 중구 소월로2길 30, 상가동 107호<br>평일 7~20시, 토·공휴일 9~20시, 일 9~18시</p></div></div>'''

# ---- B: 세로 카드. 앞은 질문, 뒤는 답
Bfront=f'<div class="ph"></div><h1>회의에 다들<br>일찍 오는 방법</h1><div class="lg">{logo(10,WOOL)}</div>'
qa=[('몇 잔부터 되나요?','픽업은 한 잔부터, 배달은 12만원부터.<br>걸어서 10분 안은 배달비가 없습니다.'),
('언제까지 주문하나요?','음료 49잔까지 <b>3시간 전</b><br>50잔부터 <b>전날 오후 3시</b><br>디저트가 있으면 <b>전날 낮 12시</b><br>아침 일찍이면 <b>전날 오후 5시</b>'),
('얼마인가요?','커피 <b>5,000원</b>부터<br>커피와 휘낭시에 <b>8,200원</b>부터')]
Bback=f'''<div class="qa">{''.join(f'<h2>{q}</h2><p>{a}</p>' for q,a in qa)}</div><div class="go">{qr('card',17)}<p><b>찍어서 주문하기</b>order.knitcoffee.co.kr<br>070-7717-0613</p></div><p class="ad">서울 중구 소월로2길 30, 상가동 107호<br>평일 7~20시, 토·공휴일 9~20시, 일 9~18시</p>'''
CSS=f'''@font-face{{font-family:P;src:url(file://{R}/app/public/font/pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;margin:0}}body{{width:VWmm;height:VHmm;position:relative;overflow:hidden;font:500 2.35mm/1.5 P;color:{INK};background:BG;word-break:keep-all;letter-spacing:-.01em;-webkit-print-color-adjust:exact}}h1{{font-family:'Gowun Batang';font-weight:700;letter-spacing:-.03em}}
.tag{{position:absolute;left:55.4mm;top:42.2mm;width:29mm;height:6mm;background:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:2.7mm;box-shadow:0 .25mm .5mm #20251b55}}.tag:before,.tag:after{{content:"";position:absolute;top:1mm;bottom:1mm;border-left:.28mm dashed {CARAMEL}}}.tag:before{{left:1mm}}.tag:after{{right:1mm}}
.lab{{position:absolute;inset:5mm 6mm 5.2mm;display:flex;flex-direction:column;justify-content:space-between}}.top{{display:flex;justify-content:space-between;align-items:flex-start}}.top h1{{font-size:5mm;line-height:1.2}}
.care{{display:grid;grid-template-columns:repeat(4,1fr);gap:2mm;text-align:center}}.care svg{{height:5.8mm;display:block;margin:0 auto .6mm}}.care b{{display:block;font-size:2.75mm;font-weight:700;line-height:1.35}}
.two,.foot{{display:grid;grid-template-columns:1fr 1fr;gap:3mm}}.two b{{margin-right:1.4mm}}.foot{{grid-template-columns:1fr 1.3fr;border-top:.2mm dashed {INK};padding-top:1.6mm}}
.ph{{position:absolute;left:7mm;bottom:3mm;width:52mm;height:52mm;background:url(file://{R}/photos/ink/fpl.webp) center/cover;-webkit-mask:radial-gradient(closest-side,#000 82%,#0000)}}.b1 h1{{position:absolute;left:6mm;top:8mm;color:{WOOL};font-size:6.3mm;line-height:1.36}}.lg{{position:absolute;left:6mm;bottom:6mm}}
.qa{{position:absolute;left:6mm;right:5mm;top:6.5mm}}.qa h2{{font:700 3.3mm/1.3 'Gowun Batang';letter-spacing:-.03em;margin:0 0 1mm}}.qa p{{margin:0 0 3.4mm}}.go{{position:absolute;left:6mm;right:5mm;bottom:14.5mm;display:flex;gap:2.6mm;align-items:center}}.go b{{display:block;font-size:2.8mm;margin-bottom:.6mm}}.go p{{white-space:nowrap;font-size:2.2mm}}.ad{{position:absolute;left:6mm;bottom:5.5mm;font-size:2.2mm}}'''
for n,w,h,bg,body,cls in [('A1',92,52,WOOL,Afront,''),('A2',92,52,'#fff',Aback,''),('B1',52,92,'#1f221b',Bfront,'b1'),('B2',52,92,'#fff',Bback,'')]:
    open(O+n+'.html','w').write(f'<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@700&display=swap"><style>@page{{size:{w}mm {h}mm;margin:0}}{CSS.replace("VW",str(w)).replace("VH",str(h)).replace("BG",bg)}</style><body class="{cls}">{body}</body></html>')
