# 가져가는 카드 네 가지(90x50mm, 사방 재단 여백 1mm). python3 src/card.py && node src/card.js   필요: pip install segno
# A 초록과 금색, B 빨강과 망점, C 표, D 한 색 인쇄. 망점 타르트는 src/halftone.py가 만듭니다.
import os,segno
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O=R+'/build/card/'; os.makedirs(O,exist_ok=True)
read=lambda p:open(f'{R}/assets/{p}').read()
def logo(w): return f'<svg class="logo" viewBox="-1 -1 234 178" style="width:{w}mm"><path fill="currentColor" fill-rule="evenodd" d="{read('logo.path')}"/></svg>'
def qr(mm):
    m=[list(r) for r in segno.make('https://order.knitcoffee.co.kr/?from=card',error='m',boost_error=False).matrix]; k=len(m)
    d=''.join(f'M{x} {y}h1v1h-1z' for y,r in enumerate(m) for x,v in enumerate(r) if v)
    return f'<svg class="qr" viewBox="0 0 {k} {k}" style="width:{mm}mm;height:{mm}mm" shape-rendering="crispEdges"><path fill="currentColor" d="{d}"/></svg>'
LINE='Specialty coffee &amp; handcrafted desserts, anywhere.'
LINE2='Specialty coffee &amp;<br>handcrafted desserts, anywhere.'
BACK=f'''<h2>한 잔부터 픽업<br>12만원부터 배달</h2>{qr(16)}<p class="to"><b>order.knitcoffee.co.kr</b><br>070-7717-0613<br>서울역, 소월로2길 30</p>{logo(10.5)}'''
tart=lambda c:f'<img class="tart" src="file://{R}/photos/card/tart-{c}.png">'
CARDS=[  # 이름, 앞면, 앞면 색(바탕, 글자), 뒷면 색(바탕, 글자)
    ('A',f'<i class="frame"></i><h1>Delivery<br><em>&amp; Pick up</em></h1><p class="line">{LINE}</p>',('#12352B','#E2CB95'),('#F4F1E8','#12352B')),
    ('B',f'{tart("red")}<h1>Delivery<br>&amp; Pick up</h1><p class="line">{LINE2}</p><p class="shop">knit coffee<br>Seoul Station</p>',('#F03A17','#141414'),('#F03A17','#141414')),
    ('C',f'<i class="tear"></i><p class="shop">knit coffee<br>Seoul Station</p><h1>Delivery<br><em>&amp; Pick up</em></h1>{tart("ink")}',('#F9D64A','#151515'),('#F9D64A','#151515')),
    ('D',f'{tart("blue")}<h1>Delivery<br><em>&amp; Pick up</em></h1><p class="line">{LINE2}</p>',('#F5F2EA','#1C3CBE'),('#1C3CBE','#F5F2EA')),
]
CSS=f'''@font-face{{font-family:P;src:url(file://{R}/app/public/font/pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;margin:0}}@page{{size:92mm 52mm;margin:0}}html{{overflow:hidden}}body{{width:92mm;height:52mm;position:relative;overflow:hidden;font:400 2.5mm/1.65 P;word-break:keep-all;-webkit-print-color-adjust:exact}}body>*{{position:absolute;display:block}}
h1{{font:400 18mm/.86 'Bodoni Moda';letter-spacing:-.05em;white-space:nowrap}}h1 em{{font-style:italic}}.line,.shop{{white-space:nowrap}}
.A .frame{{inset:4.5mm;border:.2mm solid}}.A h1{{left:9.5mm;top:8.6mm;font-size:15.4mm;line-height:.88}}.A h1 em{{margin-left:1.5mm}}.A .line{{left:10.3mm;bottom:8.2mm;font:400 2.5mm/1.2 'Bodoni Moda'}}
.B h1{{left:5.2mm;top:5mm;font:800 15.6mm/.86 'Inter Tight';letter-spacing:-.06em}}.B .tart{{width:58mm;left:43mm;top:3mm}}.B .line,.B .shop{{font:600 2.5mm/1.3 'Inter Tight';bottom:5.8mm;left:6mm}}.B .line{{left:32mm}}
.C .tear{{left:62mm;top:0;height:52mm;border-left:.3mm dashed}}.C h1{{left:5.6mm;bottom:6.6mm;font-size:12.6mm;line-height:.9}}.C .shop{{left:6mm;top:5.6mm;font:400 2.7mm/1.3 'Bodoni Moda'}}.C .tart{{width:22mm;left:65.6mm;top:15mm}}
.D h1{{left:5.4mm;top:4.6mm;font-size:16mm;-webkit-text-stroke:1.5mm #F5F2EA;paint-order:stroke fill}}.D .tart{{width:58mm;left:58.5mm;top:14mm}}.D .line{{left:6mm;bottom:6mm;font:400 2.6mm/1.3 'Bodoni Moda'}}
h2{{left:9mm;top:8.6mm;font-size:3.5mm;font-weight:500;line-height:1.5;letter-spacing:-.03em}}.qr{{right:9mm;bottom:8.5mm}}.to{{left:9mm;bottom:7.6mm}}.to b{{font-weight:600}}.logo{{right:9mm;top:9mm}}.D .qr{{color:#1C3CBE;background:#F5F2EA;padding:1.6mm;width:19mm!important;height:19mm!important;right:8mm;bottom:7.5mm}}'''
FONT='https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,wght@0,400;1,400&family=Inter+Tight:wght@600;800&display=swap'
for name,front,fc,bc in CARDS:
    for side,body,(bg,fg) in (('1',front,fc),('2',BACK,bc)):
        open(f'{O}{name}{side}.html','w').write(f'<!doctype html><html lang="ko" style="background:{bg}"><meta charset="utf-8"><link rel="stylesheet" href="{FONT}"><style>{CSS}</style><body class="{name}" style="color:{fg}">{body}</body></html>')
