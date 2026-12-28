# 가져가는 카드(세로 50x90mm, 사방 재단 여백 1mm). python3 src/card.py && node src/card.js   필요: pip install segno numpy pillow
# 앞면은 떠나는 자전거, 뒷면은 도착한 커피와 디저트. 바닥 선은 앞뒤 같은 높이에서 카드 밖까지 이어집니다.
import math,os,segno
import numpy as np
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O=R+'/build/card/'; os.makedirs(O,exist_ok=True)
RED,KRAFT='#B3121D','#D9CBA6'
LP=open(R+'/assets/logo.path').read()
LG=lambda x,y,w,c:f'<svg x="{x}" y="{y}" width="{w}" height="{w*178/234:.2f}" viewBox="-1 -1 234 178"><path fill="{c}" stroke="none" fill-rule="evenodd" d="{LP}"/></svg>'

def paper():  # 흰 코팅지에 인쇄할 크라프트지 결, 600dpi
    w,h=round(52/25.4*600),round(92/25.4*600); r=np.random.default_rng(3)
    n=r.normal(0,1,(h,w)); f=sum(np.asarray(Image.fromarray(r.normal(0,1,(h//a,w//b)).astype('f4')).resize((w,h),Image.BICUBIC))*k for a,b,k in ((3,9,1),(9,3,1),(5,5,.8)))
    base=np.array([int(KRAFT[i:i+2],16) for i in (1,3,5)]); im=base+(n*2+f*1.5)[...,None]*[1,1,.9]
    Image.fromarray(np.clip(im,0,255).astype('u1')).save(R+'/photos/card/kraft.jpg',quality=88,dpi=(600,600))
if not os.path.exists(R+'/photos/card/kraft.jpg'): paper()

def bike(paper):
    b=''
    for cx in(48,158):
        b+=f'<circle cx="{cx}" cy="95" r="31" stroke-width="2.6"/><circle cx="{cx}" cy="95" r="28" stroke-width=".5"/><circle cx="{cx}" cy="95" r="3" stroke-width=".9"/>'
        for i in range(18):
            a=i*math.pi/9; q=a+(.42 if i%2 else -.42); b+=f'<path d="M{cx+3*math.cos(q):.1f} {95+3*math.sin(q):.1f}L{cx+28*math.cos(a):.1f} {95+28*math.sin(a):.1f}" stroke-width=".32"/>'
    tube=lambda d,w=3.4:f'<path d="{d}" stroke-width="{w}"/><path d="{d}" stroke="{paper}" stroke-width="{w-1.5}"/>'
    b+=tube('M15 84A35 35 0 0 1 78 77',2.6)+tube('M127 78A35 35 0 0 1 187 75',2.6)
    b+=tube('M48 95L94 98')+tube('M48 95L83 54',2.8)+tube('M94 98L80 45')+tube('M84 58L140 50')+tube('M94 98L143 60')+tube('M138.5 40L144.5 64Q148 82 158 95')
    b+='<path d="M66 41.5Q68 37 78 39L95 41Q97 43.6 92 44.4L80 45.6Q68 46.6 66 41.5Z" fill="currentColor" stroke-width=".6"/>'
    b+='<path d="M138.5 40L137 33Q136 29 131 29L117 31" stroke-width="2.2"/><path d="M123 30.2L115.5 31.3" stroke-width="3.8"/>'
    b+='<circle cx="94" cy="98" r="8.6" stroke-width="1"/><circle cx="94" cy="98" r="6.6" stroke-width=".4"/><path d="M48 91.6L94 89.4M48 98.4L94 106.6" stroke-width=".7"/><path d="M94 98L104 113M94 98L84 83" stroke-width="1.8"/><path d="M99 113.6H110M79 82.4H89" stroke-width="2.2"/>'
    # 뒤 짐받이와 상자
    b+='<path d="M22 63H76M48 95L30 63M48 95L62 63" stroke-width="1.3"/>'
    b+=f'<rect x="19" y="21" width="50" height="41" rx="1.6" fill="currentColor" stroke-width=".8"/>'+LG(30.5,28.2,27,paper)
    # 앞 바구니와 커피
    for x in(152.4,167.4): b+=f'<path d="M{x} 27H{x+12}L{x+10.4} 50H{x+1.6}Z" fill="{paper}" stroke-width=".9"/><path d="M{x+.6} 34H{x+11.4}L{x+10.7} 43H{x+1.3}Z" fill="currentColor" stroke-width=".4"/><path d="M{x-1} 27V24.6H{x+.4}L{x+1} 22.4H{x+11}L{x+11.6} 24.6H{x+13}V27Z" fill="{paper}" stroke-width=".9"/>'
    b+=f'<path d="M148.6 41H183.4L180 60H152Z" fill="{paper}" stroke-width="1.3"/>'+''.join(f'<path d="M{149.6+i*3.5:.1f} 41L{152.6+i*2.95:.1f} 60" stroke-width=".4"/>' for i in range(1,10))+'<path d="M149.4 47H182.4M150.4 53.4H181.4" stroke-width=".4"/><path d="M141 47L149 47M143 58L152 58" stroke-width="1.3"/>'
    return b

def carrier(paper):
    def cup(x,y,h=66,w=36):
        k=5; return f'<path d="M{x} {y}H{x+w}L{x+w-k} {y+h}H{x+k}Z" fill="{paper}" stroke-width="1"/><path d="M{x+1.4} {y+17}H{x+w-1.4}L{x+w-3.6} {y+46}H{x+3.6}Z" fill="currentColor" stroke-width=".6"/>'+f'<path d="M{x-2} {y}V{y-4.4}H{x+w+2}V{y}Z" fill="{paper}" stroke-width="1"/><path d="M{x+.8} {y-4.4}L{x+3} {y-10}H{x+w-3}L{x+w-.8} {y-4.4}" fill="{paper}" stroke-width="1"/><path d="M{x+6} {y-10}V{y-11.4}H{x+13}V{y-10}" stroke-width=".8"/>'
    b=cup(22,30)+cup(70,30)
    b+=f'<path d="M57 72V14Q57 6 64 6T71 14V72" fill="{paper}" stroke-width="1"/><path d="M60.6 22V15Q60.6 10 64 10T67.4 15V22Z" stroke-width=".8"/>'
    b+=f'<path d="M12 72H116L111 104H17Z" fill="{paper}" stroke-width="1.2"/><path d="M14 80H114.7M57 72V104M71 72V104" stroke-width=".4"/>'
    return b
def box(x,y,w,h,paper): # 끈으로 묶은 디저트 상자
    return f'<path d="M{x} {y}H{x+w}V{y+h}H{x}Z" fill="{paper}" stroke-width="1.2"/><path d="M{x-1.4} {y}H{x+w+1.4}V{y+9}H{x-1.4}Z" fill="{paper}" stroke-width="1.2"/><path d="M{x+w/2-.8} {y}V{y+h}M{x+w/2+.8} {y}V{y+h}" stroke-width=".5"/><path d="M{x+w/2} {y}C{x+w/2-14} {y-13} {x+w/2-17} {y-1} {x+w/2} {y}C{x+w/2+14} {y-13} {x+w/2+17} {y-1} {x+w/2} {y}C{x+w/2-5} {y+4} {x+w/2-7} {y+7} {x+w/2-9} {y+5}M{x+w/2} {y}C{x+w/2+5} {y+4} {x+w/2+6} {y+8} {x+w/2+9} {y+6}" stroke-width=".9"/>'

def qr(mm):
    m=[list(r) for r in segno.make('https://order.knitcoffee.co.kr/?from=card',error='m',boost_error=False).matrix]; k=len(m)
    d=''.join(f'M{x} {y}h1v1h-1z' for y,r in enumerate(m) for x,v in enumerate(r) if v)
    return f'<svg class="qr" viewBox="0 0 {k} {k}" style="width:{mm}mm;height:{mm}mm" shape-rendering="crispEdges"><path fill="currentColor" d="{d}"/></svg>'
def art(cls,box,body): return f'<svg class="art {cls}" viewBox="{box}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">{body}</svg>'
logo=f'<svg class="logo" viewBox="-1 -1 234 178"><path fill="currentColor" fill-rule="evenodd" d="{LP}"/></svg>'
FRONT=logo+art('bike','0 14 206 113.4',bike(KRAFT))+'<i class="road"></i><h1>DELIVERY<br>&amp; PICK UP</h1><p class="line">SPECIALTY COFFEE<br>HANDCRAFTED DESSERTS</p>'
BACK='<h2>한 잔부터 픽업<br>12만원부터 배달</h2>'+art('set','10 3 196 101',carrier(KRAFT)+box(128,58,76,46,KRAFT))+f'<i class="road"></i><p class="to"><b>order.knitcoffee.co.kr</b><br>070-7717-0613<br>서울역<br>소월로2길 30</p>{qr(15)}'
CSS=f'''@font-face{{font-family:P;src:url(file://{R}/app/public/font/pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;margin:0}}@page{{size:52mm 92mm;margin:0}}html{{overflow:hidden;background:{KRAFT}}}body{{width:52mm;height:92mm;position:relative;overflow:hidden;color:{RED};background:url(file://{R}/photos/card/kraft.jpg) 0 0/52mm 92mm;font:450 2.1mm/1.6 P;word-break:keep-all;-webkit-print-color-adjust:exact}}body>*{{position:absolute;display:block}}
.logo{{width:15mm;left:18.5mm;top:9.5mm}}.art{{overflow:visible}}.bike{{width:43mm;left:4.5mm;bottom:38mm}}.set{{width:37mm;left:7.5mm;bottom:38mm}}.road{{left:0;right:0;top:53.86mm;height:.28mm;background:{RED}}}
h1{{left:5mm;right:5mm;top:62.6mm;text-align:center;font:800 2.9mm/1.35 'Archivo';font-stretch:125%;letter-spacing:.09em}}.line{{left:5mm;right:5mm;bottom:8mm;text-align:center;font:700 1.6mm/1.55 'Archivo';font-stretch:125%;letter-spacing:.08em}}
h2{{left:5mm;right:5mm;top:10mm;text-align:center;font-size:3.5mm;font-weight:600;line-height:1.55;letter-spacing:-.02em}}.to{{left:5.8mm;bottom:7.6mm}}.to b{{font-weight:700}}.qr{{right:6mm;bottom:8.4mm}}'''
FONT='https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,700;125,800&display=swap'
for name,body in (('front',FRONT),('back',BACK)):
    open(f'{O}{name}.html','w').write(f'<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="{FONT}"><style>{CSS}</style><body>{body}</body></html>')
