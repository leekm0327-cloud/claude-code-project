# 단체주문 카드 두 가지(90x50mm, 사방 재단 여백 1mm). python3 src/card.py && node src/card.js   필요: pip install segno opencv-python-headless
import os,segno
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O=R+'/build/card/'; os.makedirs(O,exist_ok=True)
INK,PAPER,COPPER='#1B1F18','#F6F6F3','#B9855A'
LOGO=open(R+'/assets/logo.path').read()
logo=lambda w,c=INK:f'<svg class="logo" viewBox="-1 -1 234 178" style="width:{w}mm"><path fill="{c}" fill-rule="evenodd" d="{LOGO}"/></svg>'
def qr(mm):
    m=[list(r) for r in segno.make('https://order.knitcoffee.co.kr/?from=card',error='m',boost_error=False).matrix]; k=len(m)
    d=''.join(f'M{x} {y}h1v1h-1z' for y,r in enumerate(m) for x,v in enumerate(r) if v)
    return f'<svg class="qr" viewBox="0 0 {k} {k}" style="width:{mm}mm;height:{mm}mm" shape-rendering="crispEdges"><path fill="{INK}" d="{d}"/></svg>'

# A 앞: 카드가 회의 테이블. 가장자리에 놓인 잔 여섯과, 맨 끝자리의 구리색 잔 하나(박 자리)
def table():
    cup=lambda x,y:f'<circle cx="{x}" cy="{y}" r="5.4"/><circle cx="{x}" cy="{y}" r="3.7"/>'
    seats=''.join(cup(x,y) for x in (21,44,67) for y in (10,42))
    return f'<svg viewBox="0 0 92 52" style="position:absolute;inset:0;width:92mm;height:52mm"><g fill="none" stroke="#7F857A" stroke-width=".18">{seats}</g><circle cx="82" cy="26" r="5.4" fill="none" stroke="{COPPER}" stroke-width=".18"/><circle cx="82" cy="26" r="3.7" fill="{COPPER}"/></svg>'
Afront=table()+'<h1>오늘, 중요한 분이 오십니다</h1>'

# B 앞: 흰 종이에 눌러 찍은 편물(형압 자리)과 문장 하나. 코마다 도톰한 실 두 가닥의 높이를 만들고 왼쪽 위에서 빛을 비춥니다.
def press():
    import cv2,numpy as np
    k=20; W,H=92*k,52*k; z=np.zeros((H,W),np.float32); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); w,h=8.4*k,6.1*k
    for r in range(-2,11):
        for c in range(-1,12):
            for side in (-1,1):
                cx,cy=(c+.5)*w+side*w*.245+2*k,r*h; t=side*np.deg2rad(27); y0,y1,x0,x1=[int(v) for v in (max(cy-h*1.3,0),min(cy+h*1.3,H),max(cx-w*.6,0),min(cx+w*.6,W))]
                if y1<=y0 or x1<=x0: continue
                X,Y=xx[y0:y1,x0:x1]-cx,yy[y0:y1,x0:x1]-cy; u=X*np.cos(t)+Y*np.sin(t); v=-X*np.sin(t)+Y*np.cos(t)
                d=1-(np.abs(u)/(w*.235))**2.2-(np.abs(v)/(h*.98))**2.6; z[y0:y1,x0:x1]=np.maximum(z[y0:y1,x0:x1],np.sqrt(np.clip(d,0,1)))
    z=cv2.GaussianBlur(z,(0,0),k*.13); fade=np.clip((xx/W-.40)/.30,0,1); fade=fade*fade*(3-2*fade); z*=fade*k*.62
    gx,gy=cv2.Sobel(z,cv2.CV_32F,1,0,ksize=3)/8,cv2.Sobel(z,cv2.CV_32F,0,1,ksize=3)/8; lit=np.clip((1+.62*gx+.74*gy)/np.sqrt(1+gx*gx+gy*gy),0,1.2)
    lit=1+(lit-1)*.34; col=np.array([0xF3,0xF6,0xF6],np.float32); cv2.imwrite(O+'press.png',np.clip(col*lit[...,None],0,255).astype(np.uint8)); return '<img src="press.png" style="position:absolute;inset:0;width:92mm;height:52mm">'
Bfront=press()+'<h1>첫마디보다<br>먼저 놓이는 것</h1>'

back=lambda head,body:f'''<h2>{head}</h2><p class="say">{body}</p>{qr(16)}<p class="to"><b>order.knitcoffee.co.kr</b><br>070-7717-0613<br>서울역, 소월로2길 30</p>{logo(10.5)}'''
Aback=back('그 자리에 맞는 커피','원두를 고르시면 인원수대로 준비합니다.<br>한 잔부터 픽업, 12만원부터 배달합니다.')
Bback=back('커피입니다','고르신 원두로 회의 인원에 맞춰 준비합니다.<br>한 잔부터 픽업, 12만원부터 배달합니다.')
CSS=f'''@font-face{{font-family:P;src:url(file://{R}/app/public/font/pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;margin:0}}@page{{size:92mm 52mm;margin:0}}body{{width:92mm;height:52mm;position:relative;overflow:hidden;font:400 2.5mm/1.65 P;color:{INK};background:{PAPER};word-break:keep-all;-webkit-print-color-adjust:exact}}
h1,h2{{font-family:'Noto Serif KR';font-weight:500;letter-spacing:-.035em}}body>*{{position:absolute}}
.af{{background:{INK};color:{PAPER}}}.af h1{{left:9mm;top:50%;transform:translateY(-52%);font-size:5mm;font-weight:400;line-height:1}}
.bf h1{{left:9mm;bottom:8.5mm;font-size:5.6mm;line-height:1.5}}
.bk h2{{left:9mm;top:8.2mm;font-size:5mm;line-height:1.45}}.say{{left:9mm;color:#4A4F45}}.say{{top:18mm}}.qr{{right:9mm;bottom:8.5mm;display:block}}.to{{left:9mm;bottom:7.6mm}}.to b{{font-weight:600}}.logo{{right:9mm;top:9mm;display:block}}'''
for n,body,cls in [('A1',Afront,'af'),('A2',Aback,'bk a'),('B1',Bfront,'bf'),('B2',Bback,'bk b')]:
    open(O+n+'.html','w').write(f'<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;500&display=swap"><style>{CSS}</style><body class="{cls}">{body}</body></html>')
