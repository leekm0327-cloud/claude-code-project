# 단체주문 카드 두 가지(90x50mm, 사방 재단 여백 1mm). python3 src/card.py && node src/card.js   필요: pip install segno
import math,os,segno
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O=R+'/build/card/'; os.makedirs(O,exist_ok=True)
INK,PAPER,COPPER='#1B1F18','#F6F6F3','#C08B5C'
LOGO=open(R+'/assets/logo.path').read()
logo=lambda w,c=INK:f'<svg class="logo" viewBox="-1 -1 234 178" style="width:{w}mm"><path fill="{c}" fill-rule="evenodd" d="{LOGO}"/></svg>'
def qr(mm):
    m=[list(r) for r in segno.make('https://order.knitcoffee.co.kr/?from=card',error='m',boost_error=False).matrix]; k=len(m)
    d=''.join(f'M{x} {y}h1v1h-1z' for y,r in enumerate(m) for x,v in enumerate(r) if v)
    return f'<svg class="qr" viewBox="0 0 {k} {k}" style="width:{mm}mm;height:{mm}mm" shape-rendering="crispEdges"><path fill="{INK}" d="{d}"/></svg>'

# A 앞: "Coffee &" 다음 말은 카드 끝에서 반이 잘린 타르트가 대신합니다.
Afront='<div class="half"></div><h1>Coffee <i>&amp;</i></h1>'

# B 앞: 글자 없이. 위의 곧은 실이 아래로 갈수록 코가 되어 서로 걸립니다. 카드 좌우로 무늬가 이어집니다.
def thread():
    w=92/9; d=''
    rows=26; y=-1.5
    for r in range(rows):
        k=max(0,min(1,(r-3)/13)); k=k*k*(3-2*k); y+=1.2+2.0*k
        pts=[]
        for i in range(9*60+1):
            t=i/60*2*math.pi; pts.append(f'{(t/(2*math.pi)+k*.2*math.sin(2*t))*w:.2f} {y-k*3.9*math.cos(t):.2f}')
        d+='M'+'L'.join(pts)
    return f'<svg viewBox="0 0 92 52" style="position:absolute;inset:0;width:92mm;height:52mm"><path d="{d}" fill="none" stroke="{COPPER}" stroke-width=".17"/></svg>'
Bfront=thread()

Aback=Bback=f'''<h2>스페셜티 커피, 파인 디저트</h2><p class="say">한 잔부터 픽업<br>12만원부터 배달</p>{qr(16)}<p class="to"><b>order.knitcoffee.co.kr</b><br>070-7717-0613<br>서울역, 소월로2길 30</p>{logo(10.5)}'''
CSS=f'''@font-face{{font-family:P;src:url(file://{R}/app/public/font/pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;margin:0}}@page{{size:92mm 52mm;margin:0}}body{{width:92mm;height:52mm;position:relative;overflow:hidden;font:400 2.5mm/1.65 P;color:{INK};background:{PAPER};word-break:keep-all;-webkit-print-color-adjust:exact}}
h1,h2{{font-family:'Noto Serif KR';font-weight:500;letter-spacing:-.035em}}body>*{{position:absolute}}
.af{{background:#1D2019;color:{PAPER}}}.af h1{{left:9mm;bottom:7.5mm;font:400 12.5mm/1 'EB Garamond';letter-spacing:-.03em}}.af h1 i{{font-size:15mm;margin-left:-.6mm}}.half{{left:57mm;top:-8mm;width:68mm;height:68mm;background:url(file://{R}/photos/ink/tpc.webp) center/cover;-webkit-mask:radial-gradient(closest-side,#000 80%,#0000)}}
.bf{{background:{INK};color:{PAPER}}}
.bk h2{{left:9mm;top:8.2mm;font-size:3.9mm;line-height:1.45}}.say{{left:9mm;top:15.6mm;color:#4A4F45}}.qr{{right:9mm;bottom:8.5mm;display:block}}.to{{left:9mm;bottom:7.6mm}}.to b{{font-weight:600}}.logo{{right:9mm;top:9mm;display:block}}'''
for n,body,cls in [('A1',Afront,'af'),('A2',Aback,'bk a'),('B1',Bfront,'bf'),('B2',Bback,'bk b')]:
    open(O+n+'.html','w').write(f'<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;500&family=EB+Garamond:ital@0;1&display=swap"><style>{CSS}</style><body class="{cls}">{body}</body></html>')
