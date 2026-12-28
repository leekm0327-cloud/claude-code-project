# 단체주문 카드 두 가지(90x50mm, 사방 재단 여백 1mm). python3 src/card.py && node src/card.js   필요: pip install segno
import os,segno
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O=R+'/build/card/'; os.makedirs(O,exist_ok=True)
INK,PAPER='#1B1F18','#F6F6F3'
LOGO=open(R+'/assets/logo.path').read()
logo=lambda w,c=INK:f'<svg class="logo" viewBox="-1 -1 234 178" style="width:{w}mm"><path fill="{c}" fill-rule="evenodd" d="{LOGO}"/></svg>'
def qr(mm):
    m=[list(r) for r in segno.make('https://order.knitcoffee.co.kr/?from=card',error='m',boost_error=False).matrix]; k=len(m)
    d=''.join(f'M{x} {y}h1v1h-1z' for y,r in enumerate(m) for x,v in enumerate(r) if v)
    return f'<svg class="qr" viewBox="0 0 {k} {k}" style="width:{mm}mm;height:{mm}mm" shape-rendering="crispEdges"><path fill="{INK}" d="{d}"/></svg>'

# A 앞: 카드 끝에서 정확히 반이 잘린 타르트. 두 장을 나란히 놓지 않는 한 나머지 반은 보이지 않습니다.
Afront='<div class="half"></div><h1>커피는<br>절반입니다</h1>'

# B 앞: 위에서 본 커피 두 잔. 맛 설명은 app/public/shared/menu.js의 원두 설명과 같습니다.
def cups():
    cup=lambda i,x,m,e:f'<defs><radialGradient id="g{i}" cx=".4" cy=".36" r=".75"><stop offset="0" stop-color="{m}"/><stop offset="1" stop-color="{e}"/></radialGradient></defs><circle cx="{x}" cy="21" r="12" fill="none" stroke="#8B9086" stroke-width=".16"/><circle cx="{x}" cy="21" r="9.6" fill="url(#g{i})"/>'
    return f'<svg viewBox="0 0 92 52" style="position:absolute;inset:0;width:92mm;height:52mm">{cup(0,29,"#6E4527","#4B2C18")}{cup(1,63,"#B4683B","#8C4423")}</svg>'
Bfront=cups()+'<p class="t" style="left:14mm">견과류, 단맛</p><p class="t" style="left:48mm">과일 산미</p>'

def back(head,body): return f'<h2>{head}</h2><p class="say">{body}</p>{qr(16)}<p class="to"><b>order.knitcoffee.co.kr</b><br>070-7717-0613<br>서울역, 소월로2길 30</p>{logo(10.5)}'
Aback=back('나머지 절반은 디저트입니다','스페셜티 커피와 파인 디저트를 함께 준비합니다.<br>한 잔부터 픽업, 12만원부터 배달합니다.')
Bback=back('둘 다 커피입니다','스페셜티 원두를 고르고, 파인 디저트를 곁들이세요.<br>한 잔부터 픽업, 12만원부터 배달합니다.')
CSS=f'''@font-face{{font-family:P;src:url(file://{R}/app/public/font/pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;margin:0}}@page{{size:92mm 52mm;margin:0}}body{{width:92mm;height:52mm;position:relative;overflow:hidden;font:400 2.5mm/1.65 P;color:{INK};background:{PAPER};word-break:keep-all;-webkit-print-color-adjust:exact}}
h1,h2{{font-family:'Noto Serif KR';font-weight:500;letter-spacing:-.035em}}body>*{{position:absolute}}
.af{{background:#1D2019;color:{PAPER}}}.af h1{{left:9mm;bottom:8.5mm;font-size:6mm;font-weight:400;line-height:1.5}}.half{{left:57mm;top:-8mm;width:68mm;height:68mm;background:url(file://{R}/photos/ink/tpc.webp) center/cover;-webkit-mask:radial-gradient(closest-side,#000 80%,#0000)}}
.bf{{background:{INK};color:{PAPER}}}.t{{top:37.8mm;width:30mm;text-align:center;font:400 3.5mm/1.4 'Noto Serif KR';letter-spacing:-.02em}}
.bk h2{{left:9mm;top:8.2mm;font-size:5mm;line-height:1.45}}.say{{left:9mm;color:#4A4F45}}.say{{top:18mm}}.qr{{right:9mm;bottom:8.5mm;display:block}}.to{{left:9mm;bottom:7.6mm}}.to b{{font-weight:600}}.logo{{right:9mm;top:9mm;display:block}}'''
for n,body,cls in [('A1',Afront,'af'),('A2',Aback,'bk a'),('B1',Bfront,'bf'),('B2',Bback,'bk b')]:
    open(O+n+'.html','w').write(f'<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;500&display=swap"><style>{CSS}</style><body class="{cls}">{body}</body></html>')
