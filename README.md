# claude-code-project

니트커피 단체주문 작업을 모아 둔 저장소입니다.

## group-order

| 위치 | 내용 |
| --- | --- |
| `group-order/print/` | 인포그래픽(A3), 전단(A5 앞뒤), 제안서(A4) PDF |
| `group-order/src/build.py` | 네 장의 문구와 디자인. 글이나 숫자는 여기서 고칩니다 |
| `group-order/src/pdf.js` | 화면을 PDF로 뽑고 넘친 글자가 있는지 확인합니다 |
| `group-order/web/index.html` | 주문 페이지 시안. 브라우저로 열면 되고, 실제로 접수되지는 않습니다 |
| `group-order/web/rules.js` | 마감, 바쁜 시간, 배달 기준 계산. 규정이 바뀌면 여기서 고칩니다 |
| `group-order/web/rules.test.js` | 규정 시험. `group-order/web`에서 `node --test` |
| `group-order/assets/` | 로고. 작은 이미지를 따라 그린 것이라 인쇄 전에 원본으로 바꿔야 합니다 |

PDF 다시 만들기 (Python 3, Node.js, Playwright, poppler 필요, 글꼴은 Google Fonts에서 받음):

```sh
python3 group-order/src/build.py
node group-order/src/pdf.js
cd group-order/build
pdfunite Flyer-Front.pdf Flyer-Back.pdf ../print/니트커피_단체주문_전단_A5.pdf
cp Main.pdf ../print/니트커피_단체주문_인포그래픽_A3.pdf
cp Proposal.pdf ../print/니트커피_단체주문_제안서_A4.pdf
```

아직 인쇄용 확정본이 아닙니다. 이른 시간 주문 마감(전날 17시)은 제안값이고, QR은 자리만 비워 두었습니다.
