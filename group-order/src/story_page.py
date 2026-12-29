# 콘티 글과 시간표 한 곳. 화면(index.html)과 촬영용 PDF(print.html)를 같은 내용으로 만듭니다. python3 src/story_page.py <출력 폴더>
import sys,json,os
O=sys.argv[1]
# id, 20초안 길이, 15초안 길이(0이면 뺌), 제목, 화면, 찍는 법, 말과 소리, 화면 글자(say=말 자막, sup=안내 글자)
A=[('a1',2,2,'문 앞','2구 캐리어에 담긴 로고 컵이 회의실 문으로 다가갑니다. 문 너머에서 회의하는 목소리가 들립니다.','캐리어 옆에서 허리 높이로 같이 걸으며 찍기. 컵 로고가 카메라를 보게 돌려 담기.','(문 너머) “그럼 A안이랑 B안 중에서요.” 발소리','say','그럼 A안이랑 B안 중에서요'),
('a2',2,0,'들어가기','니트를 입은 배달하는 사람의 뒷모습. 안에서는 하던 이야기를 계속하고, 한 사람만 가볍게 눈인사를 합니다.','문턱에 서서 뒷모습을 따라 두 걸음. 회의하는 사람은 카메라를 보지 않기.','“음, 저는 둘 다 좋은데요.”','say','음, 저는 둘 다 좋은데요'),
('a3',3,2.5,'차리기','위에서 내려다본 테이블. 서류 사이로 컵이 하나씩 놓이고 디저트가 옆에 놓입니다.','고정 카메라로 끝까지 한 번에 찍고, 편집에서 놓는 순간만 이어 붙이기.','말 없이 컵 놓는 소리, 종이 스치는 소리만','sup','한 분에 음료 한 잔, 디저트 하나'),
('a4',2.5,2.5,'A안과 B안','플레인 휘낭시에와 에그 타르트 사이에서 손가락이 망설입니다. A안과 B안이 디저트였다는 것이 여기서 드러납니다.','2배 렌즈로 가까이. 창빛이 옆에서 들어오게. 손은 천천히 한 번만 오가기.','“하나만 고르면요?”','say','하나만 고르면요?'),
('a5',2,2,'반으로 가르기','에그 타르트를 두 손으로 갈라 노란 속을 보여 줍니다. 부스러기가 종이 위로 떨어집니다.','손은 화면 아래에서만 들어오기. 세 번 찍어 단면이 가장 좋은 것 고르기.','“저는 B안이요.” 바삭하게 갈라지는 소리','say','저는 B안이요'),
('a6',1.5,1,'한입','휘낭시에를 한입 먹는 옆얼굴. 크게 웃지 않고, 하던 이야기에 고개를 끄덕입니다.','눈높이에서 창을 등지지 않게. 한입 베어 문 뒤 1초를 더 찍기.','먹는 소리 작게, 뒤로 회의 소리',None,''),
('a7',2.5,2.5,'이어지는 회의','네 사람이 마시고 먹으며 서류를 봅니다. 아무 일도 없었다는 듯 다음 안건으로 넘어갑니다.','테이블 끝에서 삼각대로 고정. 1분쯤 실제로 회의하게 두고 자연스러운 순간을 쓰기.','“좋아요. 그럼 다음 안건이요.”','say','좋아요. 그럼 다음 안건이요'),
('a8',2,0,'주문 화면','컵 옆의 휴대폰에서 DELIVERY를 고르고 인원수를 누릅니다.','실제 주문 화면을 녹화해 휴대폰 위에 얹으면 글자가 선명합니다.','버튼 누르는 소리','sup','휴대폰에서 고르면 주문 끝'),
('a9',2.5,2.5,'마지막 화면','짙은 초록 바탕에 로고, 컵과 타르트, 주문 주소.','컵과 타르트만 따로 찍거나, 소개서 그림을 그대로 쓰기.','음악 끝맺음','end','')]
B=[('b1',1.5,'오전 10:00','서류와 노트북만 있는 테이블','빈 테이블을 10초 찍기','오전 10:00'),('b2',2.5,'오전 10:05','컵과 디저트가 차례로 놓입니다','본편 3번과 같은 촬영을 그대로 쓰기','오전 10:05'),('b3',3,'오전 10:30','손만 드나들며 마시고, 먹고, 적습니다','회의를 10분쯤 그대로 찍고 빠르게 돌리기','오전 10:30'),('b4',1.5,'오전 11:00','빈 컵과 부스러기만 남습니다','사람이 모두 빠진 뒤 10초 찍기','오전 11:00'),('a9',1.5,'마지막 화면','본편의 마지막 화면과 같습니다','따로 찍지 않음','')]
END=('DELIVERY &amp; PICK UP','회의실로 배달해 드립니다<br>가까운 곳이면 어디든 환영합니다','order.knitcoffee.co.kr')
ORD=[('문 앞과 들어가기','1, 2번','얼음이 녹기 전에 먼저'),('위에서 내려다보기','3번과 다른 안 전반','빈 테이블부터 차림까지 끊지 않고'),('이어지는 회의','7번','컵이 새것처럼 보일 때'),('디저트 가까이','4, 5, 6번','타르트는 세 번 가르기'),('회의가 끝난 테이블','다른 안 후반','위에서 내려다보는 자리를 그대로 두었다가'),('마지막 화면','9번','컵과 타르트만, 매장에서도 가능'),('목소리만 따로','1, 2, 4, 5, 7번','조용한 방에서 휴대폰으로 녹음')]
PREP=[('장소','창이 있는 회의실, 6인 테이블. 빌리는 곳이라면 광고 촬영이 되는지 먼저 확인'),('사람','회의하는 사람 4명, 배달하는 사람 1명, 찍는 사람 1명'),('음료','따뜻한 컵 2잔, 아이스 2잔. 아이스는 얼음이 녹으니 2잔 더'),('디저트','에그 타르트 6개, 플레인 휘낭시에 5개'),('포장','2구 캐리어, 8구 봉투, 디저트 종이봉투. 실제 배달 모습 그대로'),('옷','배달하는 사람은 카드 그림처럼 니트. 회의하는 사람은 무늬와 상표가 없는 밝은 옷'),('소품','빈 서류, 노트북, 펜. 실제 회사 이름이나 내용이 보이지 않게'),('장비','휴대폰 2대, 삼각대, 위에서 찍을 가로봉')]
CAM=['세로로 들고 4K, 초당 30장','초점과 밝기는 화면을 길게 눌러 고정','창빛만 쓰고 천장 조명은 끄기','한 컷은 쓸 길이보다 앞뒤로 2초씩 더 길게']
SAFE='글자와 로고는 위 14%, 아래 35%, 양옆 6%를 비운 자리에 둡니다. 인스타그램 버튼과 광고 문구가 그 자리를 덮습니다.'
PRE=[('출연하는 분께 광고에 쓴다는 동의를 받아 둡니다.',''),('음악은 Meta Sound Collection에서 고릅니다.','인스타그램 앱의 유행 음악은 광고에 쓸 수 없다고 안내됩니다.'),('광고는 주문 사이트의 온라인 결제가 열린 뒤에 시작합니다.','8번 컷의 주문 화면도 그때 찍습니다.')]
COPY='회의 시간에 맞춰 스페셜티 커피와 크래프트 디저트를 가져다드립니다. 배달은 12만원부터, 픽업은 한 잔부터. 가까운 곳이면 어디든 환영합니다.'
assert sum(x[1] for x in A)==20 and sum(x[2] for x in A)==15 and sum(x[1] for x in B)==10,(sum(x[1] for x in A),sum(x[2] for x in A),sum(x[1] for x in B))
g=lambda v:f'{v:g}'
def spans(L,i):
    t=0;o={}
    for x in L:
        if x[i]: o[x[0]]=(t,t+x[i]); t+=x[i]
    return o
s20,s15=spans(A,1),spans(A,2); sb=spans(B,1)
def cap(k,t):
    if k=='end': return f'<div class="end"><b>{END[0]}</b><span>{END[1]}</span><i>{END[2]}</i></div>'
    return f'<div class="cap {k}">{t}</div>' if t else ''
tag='<em class="tg" style="left:27%">A안</em><em class="tg" style="left:70%">B안</em>'
fr=lambda i,k,t:f'<div class="fr"><img src="f/{i}.webp" alt="">{tag if i=="a4" else ""}{cap(k,t)}</div>'
capA={x[0]:cap(x[7],x[8])+(tag if x[0]=='a4' else '') for x in A}
capB={x[0]:cap('time' if x[5] else 'end',x[5]) for x in B}
cutsA=''.join(f'<li>{fr(x[0],x[7],x[8])}<div><h3>{n}. {x[3]}</h3><p class="t">{g(s20[x[0]][0])}~{g(s20[x[0]][1])}초{"" if x[2] else ", 15초 편집에서는 뺌"}</p><p>{x[4]}</p><dl><dt>찍는 법</dt><dd>{x[5]}</dd><dt>말과 소리</dt><dd>{x[6]}</dd></dl></div></li>' for n,x in enumerate(A,1))
cutsB=''.join(f'<li>{fr(x[0],"time" if x[5] else "end",x[5])}<div><h3>{x[2]}</h3><p class="t">{g(sb[x[0]][0])}~{g(sb[x[0]][1])}초</p><p>{x[3]}. {x[4]}.</p></div></li>' for x in B)
ordr=''.join(f'<li><b>{a}</b><span>{b}</span><p>{c}</p></li>' for a,b,c in ORD)
prep=''.join(f'<dt>{a}</dt><dd>{b}</dd>' for a,b in PREP); cam=''.join(f'<li>{x}</li>' for x in CAM); pre=''.join(f'<li><b>{a}</b> {b}</li>' for a,b in PRE)
FCSS='''.fr{position:relative;container-type:inline-size;aspect-ratio:9/16;overflow:hidden;background:#EEEADD;border-radius:6px;color:#1F3329}.fr img{display:block;width:100%;height:100%}
.cap{position:absolute;left:6%;right:6%;top:17.5%;text-align:center;font-weight:650;font-size:5.6cqw;line-height:1.3;word-break:keep-all}.cap.say,.cap.sup,.cap.time{left:50%;right:auto;translate:-50% 0;width:max-content;max-width:88%;background:#1F3329;color:#EEEADD;padding:.35em .7em;border-radius:.3em}.cap.sup,.cap.time{background:#EEEADD;color:#1F3329}.cap.sup{font-weight:720}.cap.time{font-size:9cqw;font-weight:720;font-variant-numeric:tabular-nums}
.tg{position:absolute;top:27.6%;translate:-50% 0;font-style:normal;font-weight:720;font-size:6.4cqw;background:#EEEADD;padding:.1em .5em;border-radius:.3em}
.end{position:absolute;left:6%;right:6%;top:27.5%;text-align:center;color:#EEEADD;word-break:keep-all}.end b{display:block;font:800 5.2cqw/1.2 Archivo,sans-serif;font-stretch:125%;letter-spacing:.06em}.end span{display:block;font-size:4.6cqw;line-height:1.45;font-weight:520;margin-top:.7em}.end i{display:block;font-style:normal;font-weight:700;font-size:5.2cqw;margin-top:.6em}'''
FONT='<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,700;125,800&display=swap">'
page=f'''<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>단체주문 광고 영상 콘티</title><meta name="claude:search" content="니트커피 단체주문 인스타그램 광고 영상의 콘티(스토리보드). 세로 9:16 컷 그림을 실제 속도로 넘겨 보고, 20초와 15초 편집, 고정 카메라 10초안, 컷마다 찍는 법과 대사, 촬영 순서와 준비물을 봅니다. 짙은 초록과 크림색 선 그림."><meta name="viewport" content="width=device-width,initial-scale=1">{FONT}<style>
@font-face{{font-family:P;src:url(pretendard.woff2);font-weight:45 920}}
*{{box-sizing:border-box;min-width:0;margin:0}}body{{color-scheme:light;background:#EEEADD;color:#1F3329;font:16.5px/1.6 P,sans-serif;word-break:keep-all;overflow-x:clip}}
.w{{max-width:1160px;margin:auto;padding:0 20px}}h1{{font-size:clamp(34px,5.4vw,62px);line-height:1.1;font-weight:760;letter-spacing:-.03em}}h2{{font-size:clamp(27px,3.6vw,36px);line-height:1.15;font-weight:740;letter-spacing:-.025em}}h3{{font-size:19px;font-weight:720;line-height:1.3}}ul,ol{{list-style:none;padding:0}}
header{{background:#1F3329;color:#EEEADD;padding:44px 0 48px}}header .w{{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,330px);gap:56px;align-items:center}}header p{{margin-top:18px;max-width:34em}}
.bt{{display:flex;flex-wrap:wrap;gap:8px;margin-top:26px}}button{{font:600 16px P,sans-serif;min-height:46px;padding:0 18px;border-radius:23px;border:1.5px solid #B9C2A4;background:none;color:inherit;cursor:pointer}}button[aria-pressed=true]{{background:#EEEADD;color:#1F3329;border-color:#EEEADD}}button:focus-visible{{outline:3px solid #D6AC6C;outline-offset:2px}}
#s0{{width:100%;border-radius:18px;cursor:pointer}}.bar{{display:flex;gap:3px;margin-top:12px}}.bar button{{min-height:30px;padding:0;border:0;border-radius:0;background:none;position:relative}}.bar button::before,.bar button i{{content:"";position:absolute;left:0;top:12px;height:6px;border-radius:3px;background:#4d6256;width:100%}}.bar button i{{background:#D6AC6C;width:0}}
.pl{{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:4px;font-variant-numeric:tabular-nums}}.pl button{{border-color:#5d7266}}
.sf{{position:absolute;inset:0;display:none}}.sf.on{{display:block}}.sf::before,.sf::after{{content:"인스타그램이 덮는 자리";position:absolute;left:0;right:0;top:0;height:14%;background:#7d2b1fb8;color:#fff;font-size:4.4cqw;font-weight:600;display:grid;place-items:center}}.sf::after{{top:65%;height:35%}}
section{{padding:60px 0}}.cuts{{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:44px 30px;margin-top:30px}}.t{{font-weight:650;color:#5a6b50;font-size:15px;margin:2px 0 6px}}.cuts li>div:last-child{{margin-top:14px}}dl{{margin-top:10px;font-size:15.5px}}dt{{font-weight:700}}dd{{margin-bottom:6px}}
.b{{background:#B9C2A4}}.b .cuts{{grid-template-columns:repeat(5,minmax(0,1fr));gap:18px}}.b .t{{color:#33472f}}.b p.in,.in{{max-width:40em;margin-top:12px}}
.g{{display:grid;grid-template-columns:1fr 1fr;gap:56px}}.or{{counter-reset:n;margin-top:22px}}.or li{{counter-increment:n;border-top:1.5px solid #1F3329;padding:12px 0;display:grid;grid-template-columns:auto 1fr;gap:0 14px;align-items:baseline}}.or b{{font-size:18px}}.or span{{text-align:end;font-size:15px;color:#5a6b50;font-weight:600}}.or p{{grid-column:1/-1;font-size:15.5px}}
.pr{{display:grid;grid-template-columns:4em 1fr;margin-top:22px;font-size:16px}}.pr dt,.pr dd{{padding:10px 0;margin:0;border-top:1.5px solid #1F3329}}.cm{{margin-top:20px;padding-left:1.1em;list-style:disc}}
.f{{background:#1F3329;color:#EEEADD}}.f li{{padding:12px 0;border-top:1px solid #5d7266}}.f ol{{margin-top:20px}}.f blockquote{{margin:22px 0 0;font-size:20px;line-height:1.55;font-weight:560}}
@media(max-width:860px){{header .w,.g{{grid-template-columns:1fr;gap:32px}}header .w>div:last-child{{max-width:320px;width:100%;margin:auto}}.b .cuts{{grid-template-columns:repeat(3,minmax(0,1fr))}}.cuts{{grid-template-columns:1fr 1fr}}}}
@media(max-width:620px){{section{{padding:44px 0}}.a .cuts{{grid-template-columns:1fr;gap:26px}}.a .cuts li{{display:grid;grid-template-columns:minmax(0,38%) minmax(0,1fr);gap:16px;align-items:start}}.a .cuts li>div:last-child{{margin:0}}.b .cuts{{grid-template-columns:1fr 1fr}}}}
{FCSS}</style></head><body>
<header><div class="w"><div><h1>단체주문 광고 영상 콘티</h1><p>회의실에서 “A안이 좋아요, B안이 좋아요?”를 이야기하는 동안 커피와 디저트가 도착합니다. 알고 보니 고르던 것은 휘낭시에와 에그 타르트였고, 회의는 끊기지 않고 이어집니다.</p><p>그림을 누르면 실제 길이대로 넘어갑니다. 말은 자막으로 나옵니다.</p>
<div class="bt" id="md"><button aria-pressed="true" data-m="a">본편 20초</button><button aria-pressed="false" data-m="c">짧은 편집 15초</button><button aria-pressed="false" data-m="b">다른 안 10초</button></div></div>
<div><div class="fr" id="s0"><img id="im" src="f/a1.webp" alt="콘티 그림"><div id="cp"></div><div class="sf" id="sf"></div></div><div class="bar" id="br"></div><div class="pl"><button id="go">재생</button><span id="tm"></span><button id="sb" aria-pressed="false">가려지는 자리</button></div></div></div></header>
<section class="a"><div class="w"><h2>본편 20초, 아홉 컷</h2><p class="in">2번과 8번을 빼고 조금 줄이면 15초가 됩니다. 한 번 촬영으로 두 길이를 만듭니다.</p><ol class="cuts">{cutsA}</ol></div></section>
<section class="b"><div class="w"><h2>다른 안: 테이블만 보는 10초</h2><p class="in">카메라를 위에 고정하고 회의 한 시간을 10초로 줄입니다. 얼굴도 대사도 없어 찍기 쉽고, 소리를 끄고 봐도 그대로 통합니다. 본편과 같은 날 함께 찍을 수 있습니다.</p><ol class="cuts">{cutsB}</ol></div></section>
<section><div class="w g"><div><h2>촬영 순서</h2><p class="in">영상 순서가 아니라 음료가 가장 좋아 보이는 순서입니다. 준비까지 세 시간쯤으로 잡았습니다(어림).</p><ol class="or">{ordr}</ol></div><div><h2>준비물</h2><dl class="pr">{prep}</dl><h2 style="margin-top:36px">휴대폰 설정</h2><ul class="cm">{cam}</ul><p class="in">{SAFE}</p></div></div></section>
<section class="f"><div class="w g"><div><h2>광고를 시작하기 전</h2><ol>{pre}</ol></div><div><h2>광고에 붙일 글 초안</h2><blockquote>{COPY}</blockquote></div></div></section>
<script>{{const C={json.dumps(dict(a=capA,c=capA,b=capB),ensure_ascii=False)},D={json.dumps(dict(a=[[x[0],x[1]] for x in A],c=[[x[0],x[2]] for x in A if x[2]],b=[[x[0],x[1]] for x in B]))};
const $=i=>document.getElementById(i);let m='a',t=0,on=false,last=0,cur='';new Set(Object.values(D).flat().map(x=>x[0])).forEach(i=>{{new Image().src=`f/${{i}}.webp`}});
const tot=()=>D[m].reduce((s,x)=>s+x[1],0);
function draw(){{let s=0,k=0;const L=D[m];while(k<L.length-1&&t>=s+L[k][1]){{s+=L[k][1];k++}}const id=L[k][0];if(cur!==m+id){{cur=m+id;$('im').src=`f/${{id}}.webp`;$('cp').innerHTML=C[m][id]}}[...$('br').children].forEach((b,i)=>b.firstChild.style.width=(i<k?100:i>k?0:Math.min(100,(t-s)/L[k][1]*100))+'%');$('tm').textContent=`${{Math.floor(t)}} / ${{tot()}}초`;$('go').textContent=on?'멈춤':t>=tot()?'다시 보기':'재생'}}
function tick(n){{if(!on)return;t+=(n-last)/1000;last=n;if(t>=tot()){{t=tot();on=false}}draw();if(on)requestAnimationFrame(tick)}}
function play(){{if(!on&&t>=tot())t=0;on=!on;last=performance.now();draw();if(on)requestAnimationFrame(tick)}}
function set(k){{m=k;t=0;on=false;cur='';let s=0;$('br').innerHTML=D[m].map((x,i)=>`<button style="flex:${{x[1]}}" aria-label="${{i+1}}번 컷"><i></i></button>`).join('');[...$('br').children].forEach((b,i)=>{{const a=s;s+=D[m][i][1];b.onclick=()=>{{t=a+.001;last=performance.now();draw()}}}});document.querySelectorAll('#md button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===k));draw()}}
$('go').onclick=play;$('s0').onclick=play;$('sb').onclick=()=>$('sb').setAttribute('aria-pressed',$('sf').classList.toggle('on'));document.querySelectorAll('#md button').forEach(b=>b.onclick=()=>{{set(b.dataset.m);play()}});set('a')}}</script></body></html>'''
open(O+'/index.html','w').write(page)
row=lambda n,x:f'<div class="c">{fr(x[0],x[7],x[8])}<div><h3>{n}. {x[3]}</h3><p class="t">{g(s20[x[0]][0])}~{g(s20[x[0]][1])}초 {"" if x[2] else "(15초에서 뺌)"}</p><p>{x[4]}</p><p><b>찍는 법</b> {x[5]}</p><p><b>소리</b> {x[6]}</p><p class="ck">□ 찍음</p></div></div>'
A3=[A[i:i+3] for i in(0,3,6)]
pr=f'''<!DOCTYPE html><html lang="ko"><meta charset="utf-8">{FONT}<style>@font-face{{font-family:P;src:url(pretendard.woff2);font-weight:45 920}}@page{{size:A4 landscape;margin:0}}*{{box-sizing:border-box;margin:0}}body{{font:10.6pt/1.45 P;color:#1F3329;word-break:keep-all;-webkit-print-color-adjust:exact}}.p{{width:297mm;height:209.5mm;padding:11mm 12mm;page-break-after:always;overflow:hidden}}.p:last-child{{page-break-after:auto}}h1{{font-size:17pt;line-height:1.2}}h2{{font-size:14pt;margin-bottom:3mm}}h3{{font-size:12.5pt}}.r{{display:grid;grid-template-columns:repeat(3,1fr);gap:8mm;margin-top:6mm}}.c .fr{{width:62mm;margin:0 auto 4mm;border:.3mm solid #1F3329}}.c p{{margin-top:1mm}}.t{{color:#5a6b50;font-weight:600}}.ck{{font-weight:700}}
.five{{display:grid;grid-template-columns:repeat(5,1fr);gap:5mm;margin-top:4mm}}.g{{display:grid;grid-template-columns:1fr 1fr;gap:12mm}}ol,ul{{list-style:none;padding:0}}.or li{{display:grid;grid-template-columns:1fr auto;border-top:.3mm solid #1F3329;padding:1.8mm 0}}.or p{{grid-column:1/-1}}dl{{display:grid;grid-template-columns:14mm 1fr}}dt,dd{{border-top:.3mm solid #1F3329;padding:1.8mm 0}}dt{{font-weight:700}}.s{{margin-top:6mm}}{FCSS}</style><body>'''
for j,a in enumerate(A3): pr+=f'<div class="p"><h1>단체주문 광고 영상 콘티, 본편 20초 ({j+1}/3)</h1><div class="r">{"".join(row(j*3+i+1,x) for i,x in enumerate(a))}</div></div>'
pr+=f'<div class="p"><h1>다른 안: 테이블만 보는 10초</h1><p>카메라를 위에 고정하고 회의 한 시간을 10초로 줄입니다. 본편과 같은 날 함께 찍습니다.</p><ol class="five">{cutsB}</ol></div>'
pr+=f'<div class="p"><div class="g"><div><h2>촬영 순서</h2><ol class="or">{ordr}</ol><div class="s"><h2>광고를 시작하기 전</h2><ul>{pre}</ul></div></div><div><h2>준비물</h2><dl>{prep}</dl><div class="s"><h2>휴대폰 설정</h2><ul>{cam}</ul><p style="margin-top:2mm">{SAFE}</p></div></div></div></div>'
open(O+'/print.html','w').write(pr)
