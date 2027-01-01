import json,math,datetime,os,segno  # segno: QR (pip install segno)
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P=R+'/build/project/'; L=R+'/build/local/'
for d in (P,L): os.makedirs(d,exist_ok=True)
INK,G75,G55,G35,G20,G10='#20251B','#585C54','#848782','#B1B3AF','#D2D3D1','#E9E9E8'
SER="'Gowun Batang', serif"; SAN="'Noto Sans KR', sans-serif"
LOGO=open(R+'/assets/logo.path').read(); 
def logo(w): return f'<svg role="img" aria-label="knit COFFEE 로고" viewBox="-1 -1 234 178" width="{w}" height="{w*178/234:.1f}" style="display:block;flex:none"><path fill="{INK}" fill-rule="evenodd" d="{LOGO}"></path></svg>'
C,N=9,8
pats=[
lambda c,r:r%2==0, lambda c,r:c%2==0, lambda c,r:(c+r)%2==0, lambda c,r:(c+r)%4<2, lambda c,r:(c-r)%4<2,
lambda c,r:abs((c%5)-2)==abs(r%5-2), lambda c,r:abs((c%5)-2)+abs(r%5-2)<=1, lambda c,r:(abs(c%4-2)+r)%4==0, lambda c,r:(abs(c%4-2)+r)%4<2, lambda c,r:r in(3,4,5),
lambda c,r:c==4 or r in(3,4), lambda c,r:(c//2+r//2)%2==0, lambda c,r:r%3==0 and c%2==0, lambda c,r:r%4==0 or(r%4==2 and c%2==0), lambda c,r:abs(c-4)+abs(r-3.5)<=3.5,
lambda c,r:abs(c-4)+abs(r-3.5) in(1.5,3.5,5.5), lambda c,r:c%3==0, lambda c,r:c%5<2, lambda c,r:r<3, lambda c,r:r>=6 or(r==4 and c%2==0),
lambda c,r:(c%5 in(0,4)) != (r%4<2), lambda c,r:(c%5==2 or r%4==1), lambda c,r:(c+2*r)%5==0, lambda c,r:(c+2*r)%5 in(0,1), lambda c,r:c<5,
lambda c,r:c+r>8, lambda c,r:abs(c-4)<=r*0.6, lambda c,r:(c%5,r%5) in{(0,1),(1,0),(1,1),(2,1),(2,2),(1,2),(3,1),(3,0),(4,1),(3,2),(2,3)}, lambda c,r:r in(1,7) or(2<r<6 and (c+r)%2==0), lambda c,r:True]
def cup(i,w,ground=G35):
    p=pats[i%30]; a=b=''
    # sleeve y 30..62 ; body from (8,20)-(52,20) to (14,78)-(46,78)
    y0,y1=31.5,63.5; sy=(y1-y0)/N
    for r in range(N):
        y=y0+sy*r; ins=8+(y+sy/2-20)*6/58; W=60-2*ins; sx=(W-1.6)/C
        for c in range(C):
            x=ins+.8+sx*c
            w2=sx/2-.18; h1=sy*.52; th=sy*.74
            s=f'M{x+.1:.2f} {y:.2f}l{w2:.2f} {h1:.2f}v{th:.2f}l-{w2:.2f} -{h1:.2f}zM{x+sx-.1:.2f} {y:.2f}l-{w2:.2f} {h1:.2f}v{th:.2f}l{w2:.2f} -{h1:.2f}z'
            if p(c,r): a+=s
            else: b+=s
    st=''
    return (f'<svg aria-hidden="true" viewBox="3 6 54 74" width="{w}" height="{w*74/54:.1f}" style="display:block">'
     f'<path d="M8.4 21L14 78.4H46L51.6 21" fill="#fff" stroke="{INK}" stroke-width="1.5" stroke-linejoin="round"></path>'
     f'<path d="M5.5 15.5h49v5.5h-49zM9.5 15.5l1.6-7h37.8l1.6 7" fill="#fff" stroke="{INK}" stroke-width="1.5" stroke-linejoin="round"></path>'
     +(f'<path d="{b}" fill="{ground}"></path>' if b else '')+(f'<path d="{a}" fill="{INK}"></path>' if a else '')+'</svg>')
def minis(n,solid=None,per=10,cw=17,ch=21,gap=5):
    # solid: 진하게 그릴 컵 수. 나머지는 옅게 그려 '여기까지'를 나타낸다
    solid=n if solid is None else solid
    rows=math.ceil(n/per); W=per*cw+(per-1)*gap; H=rows*ch+(rows-1)*gap; d=e=g=''
    for k in range(n):
        r=rows-1-k//per; c=k%per; x=c*(cw+gap); y=r*(ch+gap)
        s=f'M{x} {y+3}h{cw}v2.6h-{cw}zM{x+2} {y}h{cw-4}l.8 2.2h-{cw-2.4:.1f}zM{x+1.4} {y+6.4}h{cw-2.8:.1f}l-1.9 {ch-6.4:.1f}h-{cw-6.6:.1f}z'
        if k<solid: d+=s
        else: g+=s
        e+=f'M{x+1.6} {y+11}h{cw-3.2:.1f}M{x+2.1} {y+15.5}h{cw-4.2:.1f}'
    return f'<svg role="img" aria-label="컵 {n}개" viewBox="0 0 {W} {H}" width="{W}" height="{H}" style="display:block"><path d="{g}" fill="{G35}"></path><path d="{d}" fill="{INK}"></path><path d="{e}" stroke="#fff" stroke-width="1.3" fill="none"></path></svg>'
def fin(w):
    return f'<svg aria-hidden="true" viewBox="0 0 74 40" width="{w}" height="{w*40/74:.1f}" style="display:block"><path d="M4 20l7 15q.8 2 3 2h46q2.200 0 3-2l7-15z" fill="{G20}" stroke="{INK}" stroke-width="1.6" stroke-linejoin="round"></path><path d="M4 20Q3 18 5 16L13 7q2-2 5-2h38q3 0 5 2l8 9q2 2 1 4z" fill="#fff" stroke="{INK}" stroke-width="1.6" stroke-linejoin="round"></path><path d="M23 14l5-3M34 11l6 2M46 15l5-3M31 16l5 .5" stroke="{INK}" stroke-width="1.6" stroke-linecap="round"></path></svg>'
def box(w):
    a=''
    for r in range(4):
        for c in range(14):
            if (abs(c%4-2)+r)%4<2: a+=f'M{6+c*4.5:.1f} {44.5+r*5.6:.1f}l2 2.6v3.6l-2 -2.6zM{10.3+c*4.5:.1f} {44.5+r*5.6:.1f}l-2 2.6v3.6l2 -2.6z'
    return f'<svg aria-hidden="true" viewBox="0 0 74 74" width="{w}" height="{w}" style="display:block"><path d="M3 14h68v56H3zM3 14l7-9h54l7 9" fill="#fff" stroke="{INK}" stroke-width="1.6" stroke-linejoin="round"></path><path d="M3 41h68" stroke="{INK}" stroke-width="1.4"></path><path d="{a}" fill="{INK}"></path><path d="M22 27h30" stroke="{INK}" stroke-width="2"></path></svg>'
def setpic(k,h=74):
    if k==0: return cup(8,h*54/74)
    if k==1: return f'<div style="display:flex;align-items:flex-end;gap:6px">{cup(5,h*54/74)}{fin(h*.8)}</div>'
    return f'<div style="display:flex;align-items:flex-end;gap:4px">{cup(14,h*54/74)}{cup(26,h*54/74)}</div>'
aid=[0]
def arrow(x,y,dx,dy):
    aid[0]+=1; n=aid[0]; W=abs(dx) or 12; H=abs(dy) or 12
    x1=6 if dx==0 else 0; y1=6 if dy==0 else (0 if dy>0 else H); x2=6 if dx==0 else W-1; y2=6 if dy==0 else (H-1 if dy>0 else 1)
    left=x-6 if dx==0 else x; top=y-6 if dy==0 else (y if dy>0 else y-H)
    return f'<svg aria-hidden="true" width="{W}" height="{H}" viewBox="0 0 {W} {H}" style="position:absolute;left:{left}px;top:{top}px;overflow:visible"><defs><marker id="dc-arrow-head-filled-{n}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{INK}"></path></marker></defs><path d="M{x1} {y1}L{x2} {y2}" stroke="{INK}" stroke-width="1.5" fill="none" marker-end="url(#dc-arrow-head-filled-{n})"></path></svg>'
FONT='<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Noto+Sans+KR:wght@400;500;700&display=swap">'
def write(name,title,w,h,body,pad):
    root=f'<div style="position:relative;width:{w}px;height:{h}px;box-sizing:border-box;padding:{pad};background:#fff;color:{INK};font-family:{SAN};word-break:keep-all;overflow:hidden;display:flex;flex-direction:column">{body}</div>'
    css='body{margin:0}a{color:#20251B}a:hover{color:#6C7D5C}'
    open(P+name+'.dc.html','w').write(f'<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<title>{title}</title>\n<script src="./support.js"></script>\n</head>\n<body>\n<x-dc>\n<helmet>\n{FONT}\n<style>{css}</style>\n</helmet>\n{root}\n</x-dc>\n<script type="text/x-dc" data-dc-script data-props=\'{{"$preview":{{"width":{w},"height":{h}}}}}\'>\nclass Component extends DCLogic {{ renderVals() {{ return {{}}; }} }}\n</script>\n</body>\n</html>\n')
    open(L+name+'.html','w').write(f'<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>{title}</title>{FONT}<style>{css}@page{{size:{w}px {h}px;margin:0}}*{{-webkit-print-color-adjust:exact}}</style></head><body>{root}</body></html>')
def h2(t,s=''): return f'<div style="display:flex;align-items:baseline;gap:16px"><h2 style="margin:0;font-family:{SER};font-weight:700;font-size:27px;line-height:1.3">{t}</h2>'+(f'<p style="margin:0;font-size:17px;color:{G75}">{s}</p>' if s else '')+'</div>'

# ---------- 인포그래픽 A3
steps=[('QR을 찍습니다','전단·제안서·카운터 어디서든','장소마다 다른 QR','어디서 온 주문인지 바로 압니다','up'),
('날짜·인원·세트를 고릅니다','묻고 답할 일이 줄어듭니다','주문판에 쌓입니다','날짜와 시간 순으로 정리됩니다','down'),
('확정되면 결제합니다','카드와 계좌이체로 받습니다','확인하고 확정합니다','바쁜 시간이면 조율합니다','up'),
('정한 시간에 받습니다','인원수대로 포장되어 있습니다','준비표대로 만듭니다','토스포스에서 주문서가 나옵니다','up'),
('지난번 그대로 주문합니다','날짜만 바꾸면 됩니다','기록이 남습니다','다음 주문과 증빙에 다시 씁니다','up')]
cw,cg,x0,ch=158,31,81,125; gapv=42
fl=''
for li,(lab,top) in enumerate((('손님',0),('매장',ch+gapv))):
    fl+=f'<div style="position:absolute;left:0;top:{top}px;width:70px;height:{ch}px;display:flex;align-items:center;font-family:{SER};font-weight:700;font-size:23px">{lab}</div>'
for i,s in enumerate(steps):
    x=x0+i*(cw+cg)
    for li in (0,1):
        t,d=s[li*2],s[li*2+1]; bg=INK if li else '#fff'; fg='#fff' if li else INK; sub=G20 if li else G75
        fl+=f'<div style="position:absolute;left:{x}px;top:{li*(ch+gapv)}px;width:{cw}px;height:{ch}px;box-sizing:border-box;padding:14px 13px;border:1.5px solid {INK};border-radius:6px;background:{bg};color:{fg};display:flex;flex-direction:column;gap:6px"><div style="font-weight:700;font-size:17px;line-height:1.35">{t}</div><div style="font-size:15px;line-height:1.4;color:{sub}">{d}</div></div>'
    if i<4: fl+=arrow(x+cw+4,ch/2,cg-8,0)
    fl+=arrow(x+cw/2,ch+5 if s[4]=='down' else ch+gapv-5,0,(gapv-10)*(1 if s[4]=='down' else -1))
flow=f'<div style="position:relative;height:{ch*2+gapv}px">{fl}</div>'
def q(n,rng,due,why,solid=None): return f'<div style="width:216px;display:flex;flex-direction:column;justify-content:flex-end;gap:14px">{minis(n,solid) if n else '<div style="display:flex;align-items:flex-end;gap:12px">'+cup(5,84)+fin(108)+'</div>'}<div style="border-top:1.5px solid {INK};padding-top:10px;display:flex;flex-direction:column;gap:3px"><div style="font-family:{SER};font-weight:700;font-size:28px;line-height:1.25">{rng}</div><div style="font-weight:700;font-size:18px">{due}</div><div style="font-size:16px;color:{G75}">{why}</div></div></div>'
qty=f'<div style="display:flex;justify-content:space-between;align-items:stretch">{q(49,"음료 1~49잔","3시간 전까지","당일 주문도 됩니다",1)}{q(50,"음료 50잔부터","전날 오후 3시까지","하루 한도는 없습니다")}{q(0,"디저트가 있으면","전날 낮 12시까지","밑작업할 시간이 필요합니다")}<div style="width:228px;box-sizing:border-box;background:{G10};border-radius:6px;padding:22px 20px;display:flex;flex-direction:column;gap:12px"><div style="font-size:16px;font-weight:700">파고들 자리</div><div style="font-family:{SER};font-weight:700;font-size:40px;line-height:1.1">24~49잔</div><div style="font-size:16px;line-height:1.6">스타벅스 배달 단체주문은 50잔부터, 영업일 4일 전까지 신청해야 합니다. 니트커피는 12만원, 아메리카노 24잔부터 배달하고 당일 3시간 전까지 받습니다.</div><div style="margin-top:auto;font-size:13px;line-height:1.5;color:{G75}">스타벅스 공식 단체주문 안내, 2026년 12월 확인</div></div></div>'
SETS=[('커피만','아메리카노 한 잔','5,000원부터','아침 회의, 교육'),('1인 세트','커피와 휘낭시에','8,200원부터','외부 손님, 워크숍'),('하나씩 고르기','음료·디저트 모두','메뉴판 가격','인원과 취향에 맞게')]
sets='<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px">'+''.join(f'<div style="display:flex;align-items:flex-end;gap:18px">{setpic(k,92)}<div style="display:flex;flex-direction:column;gap:2px"><div style="font-size:16px;color:{G75}">{a}</div><div style="font-weight:700;font-size:18px">{b}</div><div style="font-family:{SER};font-weight:700;font-size:23px">{c}</div></div></div>' for k,(a,b,c,d) in enumerate(SETS))+'</div>'
rows=[('회사 총무·인사팀','회의·교육을 준비하는 담당자','제안서'),('빌딩 안내데스크·공유오피스','오늘 회의가 있는 입주사','전단'),('호텔·행사장','행사를 맡은 기획자','제안서, 전단'),('니트커피 카운터','매일 오는 직장인 손님','전단')]
th=f'text-align:left;font-size:15px;font-weight:500;color:{G75};padding:0 10px 8px 0;border-bottom:1.5px solid {INK}'; td=f'font-size:16px;line-height:1.4;padding:10px 10px 10px 0;border-bottom:1px solid {G35};vertical-align:top;text-align:left'
tbl=f'<table style="width:100%;border-collapse:separate;border-spacing:0;overflow:clip"><thead><tr><th scope="col" style="width:40%;{th}">놓을 곳</th><th scope="col" style="width:39%;{th}">보는 사람</th><th scope="col" style="width:21%;{th}">인쇄물</th></tr></thead><tbody>'+''.join(f'<tr><th scope="row" style="{td};font-weight:700">{a}</th><td style="{td}">{b}</td><td style="{td}">{c}</td></tr>' for a,b,c in rows)+'</tbody></table>'
ph=[('받기','신청 화면과 주문판. 확정은 사람이 합니다.'),('자동화','결제, 증빙, 문자, 토스포스 주문서 출력을 잇습니다.'),('재주문','지난 주문 복사, 매주·매달 정기 주문.')]
phs='<div style="display:flex;flex-direction:column;gap:14px">'+''.join(f'<div style="display:flex;gap:14px"><div style="width:34px;height:34px;flex:none;border-radius:17px;box-sizing:border-box;border:1.5px solid {INK};background:{INK if i==0 else "#fff"};color:{"#fff" if i==0 else INK};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:17px">{i+1}</div><div style="display:flex;flex-direction:column;gap:2px"><div style="font-weight:700;font-size:18px;line-height:1.4">{a}</div><div style="font-size:16px;line-height:1.5;color:{G75}">{b}</div></div></div>' for i,(a,b) in enumerate(ph))+'</div>'
sec='display:flex;flex-direction:column;gap:15px'
body=f'''<div style="display:flex;justify-content:space-between;align-items:flex-start"><div style="display:flex;flex-direction:column;gap:14px"><h1 style="margin:0;font-family:{SER};font-weight:700;font-size:62px;line-height:1.2;letter-spacing:-1px">단체주문,<br>QR로 받습니다</h1><p style="margin:0;font-size:20px;line-height:1.5;color:{G75}">손님이 날짜와 인원을 고르면, 매장에는 만들 시간과 수량이 남습니다.<br>픽업은 한 잔부터, 배달은 12만원부터 받습니다.</p></div>{logo(112)}</div>
<div style="{sec}">{h2("주문이 지나가는 길")}{flow}</div>
<div style="{sec}">{h2("몇 잔이면 언제까지","컵 하나가 한 잔입니다")}{qty}</div>
<div style="{sec}">{h2("고르는 방법 세 가지","1인 기준, 지금 매장 판매가")}{sets}</div>
<div style="display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:48px"><div style="{sec}">{h2("인쇄물을 놓을 곳")}{tbl}</div><div style="{sec}">{h2("만드는 순서")}{phs}</div></div>'''
write('Main','니트커피 단체주문 인포그래픽',1123,1587,body.replace('\n',''),'52px 64px 56px')

# ---------- 전단 앞
cups='<div style="display:grid;grid-template-columns:repeat(6,auto);justify-content:space-between;row-gap:12px">'+''.join(cup(i,53) for i in range(30))+'</div>'
body=f'<h1 style="margin:0;font-family:{SER};font-weight:700;font-size:78px;line-height:1.14;letter-spacing:-3px;white-space:nowrap">커피 서른 잔,<br>한 번에.</h1>{cups}<div style="display:flex;justify-content:space-between;align-items:flex-end"><p style="margin:0;font-size:17px;line-height:1.55;font-weight:500">회의, 교육, 답례에 필요한 커피를<br>서울역 니트커피가 준비합니다.<br><span style="font-weight:700">단체주문 070-7717-0613</span></p>{logo(66)}</div>'
write('Flyer-Front','전단 앞면',559,794,body,'38px 42px 40px')

# ---------- 전단 뒤
PHONE,MAIL='070-7717-0613','knitcoffee00@gmail.com'
SITE='https://order.knitcoffee.co.kr/'
def qr(s,src):
    # src: 어디서 찍었는지 구분하는 이름. 사이트는 아직 기록하지 않지만, 기록을 시작해도 인쇄물을 바꾸지 않아도 됩니다.
    m=[list(x) for x in segno.make(f'{SITE}?from={src}',error='m',boost_error=False).matrix]; k=len(m)
    d=''.join(f'M{x} {y}h1v1h-1z' for y,row in enumerate(m) for x,v in enumerate(row) if v)
    return f'<svg role="img" aria-label="단체주문 주소 QR" viewBox="-4 -4 {k+8} {k+8}" width="{s}" height="{s}" shape-rendering="crispEdges" style="display:block;flex:none;background:#fff"><path d="{d}" fill="{INK}"></path></svg>'
sb=''.join(f'<div style="display:flex;align-items:center;gap:16px;padding:9px 0;border-bottom:1px solid {G35}"><div style="width:112px;flex:none;display:flex;justify-content:center">{setpic(k,60)}</div><div style="flex:1;display:flex;flex-direction:column;gap:1px"><div style="font-weight:700;font-size:18px">{a}</div><div style="font-size:15px;color:{G75}">{b}</div></div><div style="font-family:{SER};font-weight:700;font-size:21px;white-space:nowrap">{c}</div></div>' for k,(a,b,c,d) in enumerate(SETS))
du=[('음료 1~49잔','받기 3시간 전'),('음료 50잔부터','전날 오후 3시'),('디저트 포함','전날 낮 12시')]
dl='<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px">'+''.join(f'<div style="border-top:1.5px solid {INK};padding-top:8px;display:flex;flex-direction:column;gap:1px"><div style="font-family:{SER};font-weight:700;font-size:20px">{a}</div><div style="font-size:15px">{b}</div></div>' for a,b in du)+'</div>'
H=f'margin:0;font-family:{SER};font-weight:700;font-size:24px;line-height:1.3'
body=f'''<div><h2 style="{H};padding-bottom:10px;border-bottom:1.5px solid {INK}">인원수대로 준비해 드립니다</h2>{sb}<p style="margin:10px 0 0;font-size:13px;line-height:1.55;color:{G75}">1인 기준 매장 판매가입니다. 고르시는 메뉴에 따라 가격이 달라집니다. 디저트를 한 분씩 따로 담으시면 1인 500원이 더해집니다.</p></div>
<div style="display:flex;flex-direction:column;gap:14px"><h2 style="{H}">이때까지 알려 주세요</h2>{dl}<p style="margin:0;font-size:15px;line-height:1.6"><b>픽업은 한 잔부터, 배달은 12만원부터 받습니다.</b> 매장에서 걸어서 10분 안은 배달비가 없습니다. 아침 일찍 받으실 주문은 전날 오후 5시까지 알려 주세요.</p></div>
<div style="display:flex;gap:20px;align-items:center;border-top:1.5px solid {INK};padding-top:20px">{qr(124,'flyer')}<div style="flex:1;display:flex;flex-direction:column;gap:3px"><div style="font-size:15px;font-weight:700">order.knitcoffee.co.kr</div><div style="font-family:{SER};font-weight:700;font-size:29px;line-height:1.2">{PHONE}</div><div style="font-size:14px">{MAIL}</div><div style="font-size:14px;line-height:1.5">서울 중구 소월로2길 30, 상가동 107호<br>주중 07~20시, 토·공휴일 09~20시, 일 09~18시</div></div></div>'''
write('Flyer-Back','전단 뒷면',559,794,body.replace('\n',''),'40px 42px')

# ---------- 카운터 안내판 A5
body=f'''<div style="display:flex;justify-content:space-between;align-items:flex-start"><h1 style="margin:0;font-family:{SER};font-weight:700;font-size:60px;line-height:1.18;letter-spacing:-2px;white-space:nowrap">회의 커피,<br>여기서<br>주문하세요.</h1>{logo(78)}</div>
<div style="display:flex;justify-content:space-between">{"".join(cup(i,53) for i in (8,5,14,11,3,27))}</div>
<div style="display:flex;gap:24px;align-items:center;border-top:1.5px solid {INK};padding-top:24px">{qr(210,'counter')}<div style="flex:1;display:flex;flex-direction:column;gap:12px"><div style="font-family:{SER};font-weight:700;font-size:25px;line-height:1.35">한 잔부터 픽업,<br>12만원부터 배달</div><div style="font-size:16px;line-height:1.6">음료는 49잔까지<br>받기 3시간 전에<br>주문하시면 됩니다.</div></div></div>
<p style="margin:0;font-size:15px;line-height:1.6;color:{G75}">50잔부터는 전날 오후 3시, 디저트가 있으면 전날 낮 12시, 아침 일찍 받으실 주문은 전날 오후 5시까지입니다. 문의 {PHONE}</p>'''
write('Counter','카운터 안내판',559,794,body.replace('\n',''),'44px 42px 42px')

# ---------- 제안서 A4
n=[10,20,30,50,100]; pr=[5000,8200]
def T(a,al='right',b='500'): return f'<th scope="col" style="{a}text-align:{al};font-size:15px;font-weight:{b};padding:0 0 8px;border-bottom:1.5px solid {INK}">'
tt=f'<table style="width:100%;border-collapse:separate;border-spacing:0;overflow:clip"><thead><tr>{T("width:20%;","left")}세트</th>'+''.join(f'{T("width:16%;")}{k}명</th>' for k in n)+'</tr></thead><tbody>'+''.join(f'<tr><th scope="row" style="text-align:left;padding:8px 0;border-bottom:1px solid {G35};font-size:16px;font-weight:700">{SETS[i][0]}</th>'+''.join(f'<td style="text-align:right;padding:8px 0;border-bottom:1px solid {G35};font-size:16px;font-variant-numeric:tabular-nums{';font-weight:700' if p*k>=120000 else ''}">{p*k:,}원</td>' for k in n)+'</tr>' for i,p in enumerate(pr))+'</tbody></table>'
s3='<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px">'+''.join(f'<div style="display:flex;flex-direction:column;gap:12px"><div style="height:92px;display:flex;align-items:flex-end">{setpic(k,88)}</div><div style="border-top:1.5px solid {INK};padding-top:10px;display:flex;flex-direction:column;gap:2px"><div style="font-weight:700;font-size:18px">{a}</div><div style="font-size:16px">{b}</div><div style="font-family:{SER};font-weight:700;font-size:22px">{c}</div><div style="font-size:14px;color:{G75}">{d}</div></div></div>' for k,(a,b,c,d) in enumerate(SETS))+'</div>'
HP=f'margin:0;font-family:{SER};font-weight:700;font-size:21px;line-height:1.3'
def ln(a,b): return f'<div style="display:flex;gap:14px;padding:8px 0;border-bottom:1px solid {G35};font-size:16px;line-height:1.5"><div style="width:{118 if len(a)>4 else 60}px;flex:none;font-weight:700">{a}</div><div style="flex:1">{b}</div></div>'
body=f'''<div style="display:flex;justify-content:space-between;align-items:flex-start"><div style="display:flex;flex-direction:column;gap:12px"><h1 style="margin:0;font-family:{SER};font-weight:700;font-size:42px;line-height:1.25;letter-spacing:-.5px">회의와 행사에 필요한 커피를<br>인원수대로 준비합니다</h1><p style="margin:0;font-size:16px;line-height:1.6;color:{G75}">총무·인사 담당자께 드리는 니트커피 단체주문 안내입니다.<br>픽업은 한 잔부터, 배달은 12만원부터 받습니다.</p></div>{logo(78)}</div>
{s3}
<div style="display:flex;flex-direction:column;gap:12px"><h2 style="{HP}">인원별 예상 금액</h2>{tt}<p style="margin:0;font-size:13px;line-height:1.5;color:{G75}">굵은 금액은 12만원 이상으로, 매장에서 걸어서 10분 안은 무료로 배달해 드립니다. 세트별 가장 낮은 매장 판매가로 계산했으며 고르신 메뉴에 따라 달라집니다. 디저트를 한 분씩 따로 담으시면 1인 500원이 더해집니다.</p></div>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:36px"><div style="display:flex;flex-direction:column;gap:6px"><h2 style="{HP}">주문 마감</h2><div>{ln("음료 1~49잔","받기 3시간 전")}{ln("음료 50잔부터","전날 오후 3시")}{ln("디저트 포함","전날 낮 12시")}</div></div><div style="display:flex;flex-direction:column;gap:6px"><h2 style="{HP}">주문 방법</h2><div>{ln("신청","날짜, 시간, 인원, 세트")}{ln("확정","총액 안내 후 결제")}{ln("받기","매장 픽업 또는 배달")}</div></div></div>
<div style="display:flex;gap:22px;align-items:center;border-top:1.5px solid {INK};padding-top:22px">{qr(124,'proposal')}<div style="flex:1;display:flex;flex-direction:column;gap:4px"><div style="font-family:{SER};font-weight:700;font-size:28px;line-height:1.2">{PHONE}</div><div style="font-size:16px;font-weight:700">order.knitcoffee.co.kr</div><div style="font-size:16px">{MAIL}</div><div style="font-size:16px">서울 중구 소월로2길 30, 상가동 107호</div></div><p style="margin:0;width:200px;font-size:14px;line-height:1.6;color:{G75}">카드 영수증, 현금영수증, 세금계산서 중 하나를 발행해 드립니다. 후불은 받지 않습니다.</p></div>'''
write('Proposal','제안서',794,1123,body.replace('\n',''),'56px 64px 60px')
for f in ('Main','Flyer-Front','Flyer-Back','Counter','Proposal'):
    for d,e in ((P,'.dc.html'),(L,'.html')):
        t=open(d+f+e).read().replace('box-sizing:border-box;padding:','box-sizing:border-box;justify-content:space-between;padding:',1) ; open(d+f+e,'w').write(t)
    print(f,len(t))

now=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
fx=1123+520
cj={"v":3,"createdOnFiles":{"v":1,"at":now},"title":"니트커피 단체주문 인포그래픽과 인쇄물","launch":{"view":"canvas"},"pages":[{"id":"idea","name":"인포그래픽"},{"id":"print","name":"인쇄물"}],
"boards":{"Main.dc.html":{"x":0,"y":0,"w":1123,"h":1587,"title":"단체주문 인포그래픽 (A3)","page":"idea"},
"Flyer-Front.dc.html":{"x":0,"y":0,"w":559,"h":794,"title":"전단 앞면 (A5)","page":"print"},
"Flyer-Back.dc.html":{"x":639,"y":0,"w":559,"h":794,"title":"전단 뒷면 (A5)","page":"print"},
"Proposal.dc.html":{"x":1278,"y":0,"w":794,"h":1123,"title":"제안서 (A4)","page":"print"},
"Counter.dc.html":{"x":2152,"y":0,"w":559,"h":794,"title":"카운터 안내판 (A5)","page":"print"}},
"order":["Main.dc.html","Flyer-Front.dc.html","Flyer-Back.dc.html","Proposal.dc.html","Counter.dc.html"],
"notes":{"check1":{"x":0,"y":900,"w":559,"page":"print","fill":"orange","size":"m","text":"인쇄 전에 정할 것\n\n1. 이른 시간 주문은 전날 오후 5시까지 (제안값)"},
"check2":{"x":639,"y":900,"w":559,"page":"print","fill":"gray","size":"m","text":"인쇄 전에 확인할 것\n\n- 주소: 공식몰은 상가동 107호, 다른 곳은 LG유플러스타워 1층\n- 로고: 화면용 그림을 따라 그린 것. 원본 파일로 교체 권장\n- 타르트: 가격이 출처마다 달라 뺐음"},
"idea1":{"x":1203,"y":0,"w":420,"page":"idea","fill":"orange","size":"m","text":"토스포스 주문서 출력은 토스플레이스에 가능 여부를 확인해야 함."}},"designSystems":[]}
json.dump(cj,open(P+'canvas.json','w'),ensure_ascii=False,indent=1)
