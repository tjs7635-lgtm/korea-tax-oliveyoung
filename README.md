# 🛍️ オリーブヤング免税ガイド 2027（일본어 올리브영·면세 가이드 웹）

일본인 한국 여행객을 위한 **올리브영 쇼핑 가이드 + 사후면세(Tax Refund) 계산기** 단일 정적 웹사이트입니다.
외부 CDN·외부 스크립트 없이 `index.html` 파일 하나로 동작하므로, 폴더째 올리면 무료 정적 호스팅에 바로 배포됩니다.

## 公開URL（GitHub Pages）

- サイト: https://tjs7635-lgtm.github.io/korea-tax-oliveyoung/
- リポジトリ: https://github.com/tjs7635-lgtm/korea-tax-oliveyoung
- 更新方法: `main` ブランチに push すると 1〜2 分で自動反映されます。

## 파일 구성

| 파일 | 설명 |
|---|---|
| `index.html` | 사이트 본체 (HTML + CSS + JS 내장, 탭 4개) |
| `og-image.png` | SNS 공유 미리보기 이미지 (1200×630) |
| `tests/calc.test.mjs` | 계산 로직·데이터·HTML 구조 자동 테스트 (Node 18+) |
| `README.md` | 이 문서 |

## 화면 구성 (탭 4개 · 하단 네비)

1. **免税計算機** — 원화 금액 입력(빠른 버튼 5개), 환율 직접 조절(기본 100 KRW = 11 JPY), 즉시환급 가능 여부 배지, 추정 환급액·실부담액(원/엔), 누적 즉시환급 한도(₩5,000,000) 체크 바
2. **人気リスト** — 2026 올리브영 어워즈·한국 코스메 인기 랭킹을 바탕으로 한 2027년 주목 추천템 21종, 카테고리 필터(7개), 일본어명 + 한국어명(매장에서 보여주기), `リストに追加`, `韓国語で聞く` 팝업
3. **買い物メモ** — 추천템 담기 + 직접 추가, 수량·예상 단가(KRW) 입력, 체크 토글, 합계(₩/¥)·예상 환급액 자동 계산, ₩15,000 미만이면 부족액 안내, `localStorage` 자동 저장
4. **韓国旅行ガイド** — 환급 3단계, 대상·조건 표(2027년 1월 기준), 결제·환급 팁, 한국어 손가락 카드 4종(크게 보기), FAQ 7개, 제휴 배너 슬롯 3개

## 로컬에서 열어 보기

- `index.html`을 브라우저로 바로 열어도 됩니다. (또는 `python3 -m http.server` 후 접속)
- 테스트: `node tests/calc.test.mjs` → 39개 검사 실행

## 배포 방법 (무료 · 추천: Cloudflare Pages)

1. [dash.cloudflare.com](https://dash.cloudflare.com) 로그인 → 왼쪽 **Workers & Pages** → **Create** → **Pages** → **Upload assets** (Direct Upload)
2. 프로젝트 이름 입력(예: `oliveyoung-tax-guide`) → 이 `oliveyoung-tax-guide` 폴더를 통째로 드래그 앤 드롭 → **Deploy**
3. 몇 초 뒤 `https://<프로젝트이름>.pages.dev` 주소가 생성됩니다 (무료, 카드 등록 불필요)
4. 나중에 수정할 때는 같은 화면의 **Create new deployment**로 `index.html`만 다시 올리면 됩니다

> GitHub Pages로 배포하려면: 이 폴더를 GitHub 저장소에 올리고 **Settings → Pages → Branch: main / root** 로 지정 → `https://<아이디>.github.io/<저장소>/` 에서 열립니다.
> 공개 도메인이 정해지면 `index.html` `<head>`의 `og:url`・`og:image`（현재 상대경로 `og-image.png`）를 `https://…` 절대 URL로 바꿔 주세요.

## 제휴(PR) 링크 교체 위치

`index.html`의 **韓国旅行ガイド 탭 → 旅行の準備に便利なリンク** 안에 3개의 슬롯이 있습니다.
각 슬롯은 `<article class="aff-card" data-affiliate-slot="…">` 구조이며, 파일 위쪽 주석에도 안내가 있습니다.

| 슬롯 (`data-affiliate-slot`) | 내용 | 위치(검색어) |
|---|---|---|
| `klook-esim-arex` | ① Klook eSIM·공항철도(AREX) | `アフィリエイト枠①` |
| `agoda-trip-hotel` | ② Agoda / Trip.com 서울 호텔 | `アフィリエイト枠②` |
| `qoo10-rakuten-cosme` | ③ Qoo10 / 楽天 한국 코스메 비교 | `アフィリエイト枠③` |

**바꾸는 법 (2줄만 수정)**

```html
<article class="aff-card" data-affiliate-slot="klook-esim-arex"
         data-affiliate-enabled="true"                       <!-- false → true -->
         data-affiliate-url="https://내-제휴-링크..."            <!-- 여기에 내 제휴 URL -->
         data-affiliate-partner="Klook"
         data-affiliate-title="eSIM・空港鉄道（AREX）"
         data-affiliate-desc="日本で事前に予約できる通信プランと空港アクセス"
         data-affiliate-cta="Klookで見る">
```

- `data-affiliate-enabled="true"` + `data-affiliate-url="https://…"` 이면 점선 자리표시가 사라지고 `「Klookで見る」` 버튼이 링크(`rel="sponsored nofollow noopener"`)로 자동 활성화됩니다.
- 제목·설명·버튼 문구는 `data-affiliate-title / desc / cta`만 바꾸면 카드에 바로 반영됩니다.
- 링크를 넣지 않은 슬롯은 「広告枠・準備中」 placeholder로 남습니다.

## 자주 바꾸는 값

- **환율 기본값**: `RULES.DEFAULT_RATE_PER_100` (기본 11 → 100 KRW = 11 JPY)
- **면세 기준 수치**: `index.html` 아래 `app-script` 맨 위 `RULES` 객체
  (`MIN_PURCHASE: 15000`, `IMMEDIATE_MAX_EXCLUSIVE: 1000000`, `IMMEDIATE_CUMULATIVE_LIMIT: 5000000`, `POST_MAX: 6000000`, 환급률 `RATE_STANDARD: 0.067` / `RATE_HIGH: 0.07` / `RATE_HIGH_FROM: 100000`)
- **추천 상품**: `PRODUCTS` 배열에 추가/수정 (카테고리 키: `toner` `serum` `cream` `mask` `uv` `makeup`)
- **한국어 안내 문구**: `ASK_PHRASES`(상품 카드 팝업), `FINGER_CARDS`(가이드 탭 4종 카드)
- **저장 키**: `localStorage`의 `oytg.v1` (환율·누적액·금액·메모)

## 기준·출처 메모

- 면세 기준: 2026년 1월 2일 시행 외국인관광객 면세규정(대통령령 제35947호, 2027년 1월 기준 현행) / VisitKorea
  - 최소 구매액 1회 영수증 ₩15,000 이상(합산 불가)
  - 즉시환급 1회 ₩15,000~₩1,000,000 미만, 체류 중 누적 ₩5,000,000 이하
  - 사후/도심환급 1회 ₩6,000,000 이하
  - 실제 환급액은 환급 운영사(Global Tax Free 등) 수수료 차감 후 대략 6~7% 추정치이며, 화면에 면책 문구를 표시함
- 상품 가격은 확인된 실가가 없어 전부 「参考価格：目安（店舗・セールで変動）」으로 표기하고, 지어낸 가격은 넣지 않았습니다.
