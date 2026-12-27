# claude-code-project

니트커피 단체주문 작업을 모아 둔 저장소입니다.

## group-order

| 위치 | 내용 |
| --- | --- |
| `group-order/print/` | 인포그래픽(A3), 전단(A5 앞뒤), 제안서(A4) PDF |
| `group-order/src/build.py` | 네 장의 문구와 디자인. 글이나 숫자는 여기서 고칩니다 |
| `group-order/src/pdf.js` | 화면을 PDF로 뽑고 넘친 글자가 있는지 확인합니다 |
| `group-order/app/` | 주문, 결제, 채팅 시스템. 손님 화면은 `/`, 매장 화면은 `/shop` |
| `group-order/later/` | 포장 방법을 정한 뒤 다시 쓸 3D 포장 그림. 지금은 쓰지 않습니다 |
| `group-order/docs/` | 문의 글 초안 |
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

## 주문 시스템 켜기

Node 22.13 이상이면 됩니다. 따로 설치할 패키지는 없습니다.

```
cd group-order/app
DEMO=1 SHOP_PASSWORD=열자_이상으로_정하기 node server.js   # 체험용, 실제 결제 없음
node --test                                                # 시험
sh demo/build.sh                                           # 서버 없이 보는 체험판
```

| 설정 | 뜻 |
| --- | --- |
| `SHOP_PASSWORD` | 매장 화면 비밀번호. 10자 이상, 꼭 필요합니다 |
| `TOSS_CLIENT_KEY`, `TOSS_SECRET_KEY` | 토스페이먼츠 API 개별 연동 키 한 쌍. 없으면 결제가 막힙니다. `test_`로 시작하는 키면 화면 맨 위에 시험 운영 안내가 나옵니다 |
| `TOSSPLACE_ACCESS_KEY`, `TOSSPLACE_SECRET_KEY`, `TOSSPLACE_MERCHANT_ID` | 토스 포스 연결 키와 가맹점 ID. 셋을 모두 넣으면 받는 날 문 여는 시간에 포스로 주문을 넣고 주문서 출력을 요청합니다. 비워 두면 포스 없이 돌아갑니다 |
| `PUBLIC_URL` | 실제 주소. 예: `https://order.example.com` |
| `DB_FILE` | 주문이 쌓이는 파일. 지워지지 않는 디스크에 두어야 합니다 |
| `TRUST_PROXY` | 앞에 프록시가 하나 있으면 `1` |

키와 비밀번호는 저장소에 올리지 않고 서버 설정에만 넣습니다. 결제 알림은 토스페이먼츠 개발자센터에서 `/api/webhook` 주소로 등록합니다.
규정은 `app/public/shared/rules.js`, 메뉴와 가격은 `app/public/shared/menu.js`에서 고칩니다. 받는 시간 간격은 `RULES.slotMin`이며 지금은 10분입니다.
배달 주소는 [카카오 우편번호 서비스](https://postcode.map.kakao.com/guide)로 찾습니다. 키와 비용이 없고, 열리지 않으면 손님이 직접 적습니다.
원두 종류와 추가 금액, 미리 저장해 둔 요청, 받으실 모습, 후기 쿠폰은 매장 화면의 설정에서 바꿉니다. 받으실 모습은 포장과 배달 방법을 정한 뒤 채웁니다.
전달을 마친 주문에는 손님 화면에 후기 쓰는 곳이 나타나고, 별점과 관계없이 같은 금액의 쿠폰을 드립니다. 쿠폰은 한 번 쓸 수 있고, 쓴 주문이 전액 환불로 끝나면 되살아납니다. 금액 5,000원, 50,000원부터, 90일은 제안값입니다. 받은 후기를 밖에 소개할 때는 쿠폰을 드린 후기라는 점을 함께 적어야 합니다.
글꼴은 Pretendard이며 라이선스는 `app/public/font/LICENSE.txt`에 있습니다.

토스 포스는 이렇게 연결합니다.

1. [토스플레이스 개발자센터](https://developers.tossplace.com)의 내 애플리케이션에서 종류를 API로 만들고, 앱 권한에서 주문·결제 읽기와 쓰기를 고릅니다.
2. 연동 설정의 인증 정보에서 키를 만듭니다. Access Secret은 만들 때 한 번만 보입니다.
3. 테스트 가맹점 관리에서 매장을 불러오고, 방금 만든 앱을 사용으로 바꿉니다. 가맹점 ID는 매장고유번호와 다른 값입니다.
4. 서버 설정에 키 두 개와 가맹점 ID를 넣고, 매장 화면의 설정에서 연결 상태를 보고 시험 주문서를 뽑습니다.
5. 실제 영업에 쓰기 전에 검수를 받고, 토스포스의 편의, 서비스 연동에서 서비스 코드로 설치합니다. 이용료는 설치일부터 1년 면제, 그 뒤 매장당 월 5,000원(부가세 별도)입니다(2026년 12월 안내 기준).

토스페이먼츠와 토스 포스는 가짜 서버와 공식 규격으로만 시험했습니다. 실제 키로 결제와 출력을 확인한 뒤에 여세요.

문을 열기 전에 필요한 것: 토스페이먼츠 계약, 개인정보 수집 안내와 보관 기간, 문자나 알림톡 연결.

### 약관과 개인정보

- `/terms`, `/privacy`, `/refund`가 이용약관, 개인정보 처리방침, 배달·취소·환불 안내입니다. 규정 숫자를 `rules.js`에서 바꾸면 이 화면의 글도 함께 고쳐야 합니다.
- 결제하지 않은 주문과 문의는 90일, 결제한 주문은 5년이 지나면 서버가 지웁니다. 개인정보 처리방침에 적은 기간과 같습니다.
- 맨 아래 사업자 정보(`public/js/foot.js`)는 사업자등록증과 똑같아야 카드사 심사를 통과합니다.
