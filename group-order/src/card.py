# 가져가는 카드 세 가지(90x50mm, 사방 재단 여백 1mm). python3 src/card.py && node src/card.js   필요: pip install segno
# A 실크: 원두 이름 '실크'를 천으로. B 글자: 제목만 크게. C 하나: 디저트 하나와 여백.
import os,segno
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O=R+'/build/card/'; os.makedirs(O,exist_ok=True)
read=lambda p:open(f'{R}/assets/{p}').read()
def logo(w): return f'<svg class="logo" viewBox="-1 -1 234 178" style="width:{w}mm"><path fill="currentColor" fill-rule="evenodd" d="{read('logo.path')}"/></svg>'
def qr(mm):
    m=[list(r) for r in segno.make('https://order.knitcoffee.co.kr/?from=card',error='m',boost_error=False).matrix]; k=len(m)
    d=''.join(f'M{x} {y}h1v1h-1z' for y,r in enumerate(m) for x,v in enumerate(r) if v)
    return f'<svg class="qr" viewBox="0 0 {k} {k}" style="width:{mm}mm;height:{mm}mm" shape-rendering="crispEdges"><path fill="currentColor" d="{d}"/></svg>'
BACK=f'''<h2>한 잔부터 픽업<br>12만원부터 배달</h2>{qr(16)}<p class="to"><b>order.knitcoffee.co.kr</b><br>070-7717-0613<br>서울역, 소월로2길 30</p>{logo(10.5)}'''
TITLE='<h1>DELIVERY &amp;<br>PICK UP</h1>'; LINE='<p class="line">Specialty coffee &amp; handcrafted desserts, anywhere.</p>'
CARDS=[  # 이름, 앞면, 앞면 색(바탕, 글자), 뒷면 색(바탕, 글자)
    ('A',f'<img class="full" src="file://{R}/photos/card/silk.jpg">{TITLE}{LINE}',('#2A130A','#FFFFFF'),('#F5F2EE','#2A130A')),
    ('B',f'<h1><span>DELIVERY</span><span>&amp; PICK UP</span></h1>{LINE}',('#6E1423','#F3D9D3'),('#F3D9D3','#6E1423')),
    ('C',f'<img class="one" src="file://{R}/photos/cutouts/tpc.png">{TITLE}{LINE}',('#F4F4F2','#20201E'),('#F4F4F2','#20201E')),
]
CSS=f'''@font-face{{font-family:P;src:url(file://{R}/app/public/font/pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;margin:0}}@page{{size:92mm 52mm;margin:0}}body{{width:92mm;height:52mm;position:relative;overflow:hidden;font:400 2.5mm/1.65 P;word-break:keep-all;-webkit-print-color-adjust:exact}}body>*{{position:absolute;display:block}}
.full{{inset:0;width:100%;height:100%}}h1{{left:9mm;font:400 9mm/1.02 'Hanken Grotesk';letter-spacing:-.035em;white-space:nowrap}}.line{{left:9mm;bottom:8mm;font:400 2.5mm/1.2 'Hanken Grotesk';white-space:nowrap}}
.A h1{{bottom:14mm}}.B h1{{top:7.4mm;font-weight:500;line-height:.9}}.B h1 span{{display:block;width:max-content}}.B h1 span:first-child{{font-size:17.4mm;margin-left:-.9mm}}.B h1 span:last-child{{font-size:16.85mm;margin-left:-.4mm}}.C h1{{top:8mm;font-size:7mm}}
.one{{width:23mm;right:9mm;top:9mm;filter:drop-shadow(0 .4mm .4mm #0004) drop-shadow(0 1.4mm 1.8mm #0002)}}
h2{{left:9mm;top:8.6mm;font-size:3.5mm;font-weight:500;line-height:1.5;letter-spacing:-.03em}}.qr{{right:9mm;bottom:8.5mm}}.to{{left:9mm;bottom:7.6mm}}.to b{{font-weight:600}}.logo{{right:9mm;top:9mm}}'''
FONT='https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500&display=swap'
for name,front,fc,bc in CARDS:
    for side,body,(bg,fg) in (('1',front,fc),('2',BACK,bc)):
        open(f'{O}{name}{side}.html','w').write(f'<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="{FONT}"><style>{CSS}</style><body class="{name}" style="background:{bg};color:{fg}">{body}</body></html>')
