// オリーブヤング免税ガイド — 計算ロジック / 構造テスト
// 実行: node tests/calc.test.mjs  （Node 18+）
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.join(here, '..', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

/* ── index.html からアプリスクリプトを取り出す ── */
const scriptMatch = html.match(/<script id="app-script">([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, 'index.html に <script id="app-script"> が見つかりません');
const scriptCode = scriptMatch[1];

/* ── 1. 構文チェック（DOMなしの sandbox で評価） ── */
new vm.Script(scriptCode, { filename: 'app-script.js' });

const sandbox = { console };
vm.createContext(sandbox);
vm.runInContext(scriptCode, sandbox, { filename: 'app-script.js' });
const T = sandbox.OliveTax;
assert.ok(T, 'OliveTax API が公開されていません');

/* ── 2. 計算ロジックのテスト ── */
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (err) { console.error('FAIL  ' + name); throw err; }
}

console.log('\n[免税判定]');
test('14,999ウォン → 免税対象外（₩1不足）', () => {
  const r = T.evaluatePurchase(14999, 0);
  assert.equal(r.status, 'below-min');
  assert.equal(r.refund, 0);
  assert.equal(r.eligible, false);
  assert.equal(r.shortage, 1);
  assert.equal(r.immediate, false);
});
test('14,000ウォン → shortage = 1,000', () => {
  const r = T.evaluatePurchase(14000, 0);
  assert.equal(r.status, 'below-min');
  assert.equal(r.shortage, 1000);
});
test('0ウォン → empty', () => {
  const r = T.evaluatePurchase(0, 0);
  assert.equal(r.status, 'empty');
  assert.equal(r.refund, 0);
});
test('15,000ウォン → 即時還付OK・還付₩1,000', () => {
  const r = T.evaluatePurchase(15000, 0);
  assert.equal(r.status, 'immediate');
  assert.equal(r.immediate, true);
  assert.equal(r.eligible, true);
  assert.equal(r.refund, 1000); // 15,000 × 6.7% = 1,005 → 100원単位切り捨て
});
test('30,000ウォン → 即時還付・還付約₩2,000（例示値と一致）', () => {
  const r = T.evaluatePurchase(30000, 0);
  assert.equal(r.status, 'immediate');
  assert.equal(r.refund, 2000);
});
test('100,000ウォン → 還付約₩7,000（例示値と一致・7%区分）', () => {
  const r = T.evaluatePurchase(100000, 0);
  assert.equal(r.status, 'immediate');
  assert.equal(r.refund, 7000);
  assert.equal(r.rate, 0.07);
});
test('999,999ウォン → まだ即時還付OK・7%区分で₩69,900', () => {
  const r = T.evaluatePurchase(999999, 0);
  assert.equal(r.status, 'immediate');
  assert.equal(r.refund, 69900);
  assert.equal(r.rate, 0.07);
});
test('1,000,000ウォン → 即時還付対象外・事後還付（空港/市内）', () => {
  const r = T.evaluatePurchase(1000000, 0);
  assert.equal(r.status, 'post');
  assert.equal(r.immediate, false);
  assert.equal(r.post, true);
  assert.equal(r.eligible, true);
  assert.equal(r.refund, 70000);
  assert.equal(r.rate, 0.07);
});
test('6,000,000ウォン → 事後還付の上限ちょうど（対象）', () => {
  const r = T.evaluatePurchase(6000000, 0);
  assert.equal(r.status, 'post');
  assert.equal(r.refund, 420000);
});
test('6,000,001ウォン → 還付不可（₩6,000,000超）', () => {
  const r = T.evaluatePurchase(6000001, 0);
  assert.equal(r.status, 'over-max');
  assert.equal(r.eligible, false);
  assert.equal(r.post, false);
  assert.equal(r.refund, 0);
});

console.log('\n[累計₩5,000,000の即時還付上限]');
test('累計 4,800,000 + 今回 200,000 = 5,000,000 → ちょうど上限内で即時還付OK', () => {
  const r = T.evaluatePurchase(200000, 4800000);
  assert.equal(r.cumulativeTotal, 5000000);
  assert.equal(r.cumulativeOver, false);
  assert.equal(r.status, 'immediate');
  assert.equal(r.remaining, 200000);
});
test('累計 4,900,000 + 今回 200,000 = 5,100,000 → 累計超過で事後還付へ', () => {
  const r = T.evaluatePurchase(200000, 4900000);
  assert.equal(r.cumulativeOver, true);
  assert.equal(r.status, 'cumulative-over');
  assert.equal(r.immediate, false);
  assert.equal(r.post, true);
  assert.equal(r.remaining, 100000);
  assert.equal(r.cumulativeTotal, 5100000);
  assert.equal(r.refund, 14000); // 還付自体は事後で受け取れる想定
});
test('累計 5,000,000 でさらに 15,000 → 累計超過', () => {
  const r = T.evaluatePurchase(15000, 5000000);
  assert.equal(r.status, 'cumulative-over');
  assert.equal(r.remaining, 0);
});
test('累計超過は事後還付対象（₩1,000,000以上）には影響しない', () => {
  const r = T.evaluatePurchase(1000000, 4900000);
  assert.equal(r.status, 'post');
  assert.equal(r.cumulativeOver, true);
});

console.log('\n[為替・表示フォーマット]');
test('toYen(28,000, 11) = 3,080 / toYen(2,000, 11) = 220', () => {
  assert.equal(T.toYen(28000, 11), 3080);
  assert.equal(T.toYen(2000, 11), 220);
  assert.equal(T.toYen(1000, 10.5), 105);
});
test('formatKRW / formatJPY / comma', () => {
  assert.equal(T.formatKRW(30000), '₩30,000');
  assert.equal(T.formatKRW(1234567), '₩1,234,567');
  assert.equal(T.formatJPY(3080), '¥3,080');
  assert.equal(T.comma(0), '0');
});
test('parseDigits は数字だけを取り出す', () => {
  assert.equal(T.parseDigits('₩12,345원'), '12345');
  assert.equal(T.parseDigits(' 00050 '), '50');
  assert.equal(T.parseDigits('abc'), '');
});
test('ratePct: 6.7% / 7%', () => {
  assert.equal(T.ratePct(0.067), '6.7');
  assert.equal(T.ratePct(0.07), '7');
});

console.log('\n[買い物メモ合計]');
test('合計 50,000 ウォン（2×15,000 + 1×20,000）→ 還付 ₩3,300', () => {
  const t = T.cartTotals([{ qty: 2, price: 15000, checked: false }, { qty: 1, price: 20000, checked: true }]);
  assert.equal(t.total, 50000);
  assert.equal(t.count, 3);
  assert.equal(t.checkedCount, 1);
  assert.equal(t.refund, 3300); // 50,000 × 6.7% = 3,350 → 100원単位切り捨て
  assert.equal(t.status, 'immediate');
  assert.equal(t.shortage, 0);
});
test('合計 14,999 → 不足 1 ウォンで対象外', () => {
  const t = T.cartTotals([{ qty: 1, price: 14999 }]);
  assert.equal(t.total, 14999);
  assert.equal(t.status, 'below-min');
  assert.equal(t.shortage, 1);
});
test('合計 10,000 → あと ₩5,000 で免税対象', () => {
  const t = T.cartTotals([{ qty: 1, price: 10000 }]);
  assert.equal(t.shortage, 5000);
});
test('価格未入力(0)の商品は合計に含めない / 空リスト', () => {
  assert.equal(T.cartTotals([{ qty: 3, price: 0 }]).total, 0);
  assert.equal(T.cartTotals([{ qty: 3, price: 0 }]).count, 3);
  assert.equal(T.cartTotals([]).status, 'empty');
  assert.equal(T.cartTotals([]).total, 0);
});
test('合計 1,000,000 → 事後還付 / 合計 6,000,001 → 還付不可', () => {
  assert.equal(T.cartTotals([{ qty: 10, price: 100000 }]).status, 'post');
  assert.equal(T.cartTotals([{ qty: 1, price: 6000001 }]).status, 'over-max');
});
test('複数数量の合計: 3 × 12,345 = 37,035', () => {
  assert.equal(T.cartTotals([{ qty: 3, price: 12345 }]).total, 37035);
});

console.log('\n[リスト操作]');
test('addOrIncrement: 同じ商品を2回 → qty 2 / 新規は default 値', () => {
  let cart = T.addOrIncrement([], { id: 'anua-pdrn', jp: 'Anua', kr: '아누아', qty: 1, price: 0 });
  assert.equal(cart.length, 1);
  assert.equal(cart[0].qty, 1);
  assert.equal(cart[0].checked, false);
  cart = T.addOrIncrement(cart, { id: 'anua-pdrn', jp: 'Anua', kr: '아누아', qty: 1, price: 0 });
  assert.equal(cart.length, 1);
  assert.equal(cart[0].qty, 2);
  cart = T.addOrIncrement(cart, { id: 'c-1', jp: '手入力', qty: 1, price: 25000, custom: true });
  assert.equal(cart.length, 2);
  assert.equal(cart[1].custom, true);
  assert.equal(cart[1].price, 25000);
});
test('normalizeCart: 壊れたデータを落として数値を整える', () => {
  const out = T.normalizeCart([
    { id: 'a', jp: 'A', qty: '3', price: '15000', checked: 1 },
    { id: '', jp: 'no id' },
    null,
    { id: 'b', jp: 'B', qty: -5, price: 'abc' }
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[0].qty, 3);
  assert.equal(out[0].price, 15000);
  assert.equal(out[0].checked, true);
  assert.equal(out[1].qty, 1);
  assert.equal(out[1].price, 0);
  assert.equal(T.normalizeCart('not-array').length, 0);
});
test('escapeHtml はタグを無害化', () => {
  assert.equal(T.escapeHtml('<img src=x onerror=1>'), '&lt;img src=x onerror=1&gt;');
  assert.equal(T.escapeHtml('"&\''), '&quot;&amp;&#39;');
});

console.log('\n[データ]');
test('人気アイテムは21件、カテゴリ内訳と必須項目が揃っている', () => {
  assert.equal(T.PRODUCTS.length, 21);
  const counts = {};
  const ids = new Set();
  for (const p of T.PRODUCTS) {
    counts[p.cat] = (counts[p.cat] || 0) + 1;
    assert.ok(!ids.has(p.id), 'id重複: ' + p.id);
    ids.add(p.id);
    assert.ok(p.id && p.jp && p.kr && p.reason, '必須項目欠落: ' + p.id);
    assert.ok(Array.isArray(p.tags) && p.tags.length > 0, 'tags 欠落: ' + p.id);
    assert.ok(T.CAT_LABEL[p.cat], '不明なカテゴリ: ' + p.cat);
  }
  assert.deepEqual(counts, { toner: 3, serum: 5, cream: 3, mask: 2, uv: 3, makeup: 5 });
  // ブリーフ記載の代表アイテムが入っていること
  const krs = T.PRODUCTS.map((p) => p.kr).join('|');
  assert.ok(krs.includes('아누아 PDRN 히알루론산 캡슐 100 세럼'));
  assert.ok(krs.includes('라운드랩 1025 독도 토너'));
  assert.ok(krs.includes('에스트라 아토베리어365 크림'));
  assert.ok(krs.includes('정샘물 에센셜 스킨 누더 쿠션'));
  assert.ok(krs.includes('퓌 3D 볼류밍 글로스'));
});
test('全商品に自社SVGアイコンと言語別検索キーワードが揃っている', () => {
  assert.equal(Object.keys(T.ICON_ART).length, 21);
  const svgs = new Set();
  for (const p of T.PRODUCTS) {
    assert.ok(p.icon && T.ICON_ART[p.icon], 'アイコン未定義: ' + p.id);
    const art = T.ICON_ART[p.icon];
    assert.ok(art.svg.includes('<svg') && art.svg.includes('viewBox="0 0 64 64"'), 'SVG形式: ' + p.id);
    assert.ok(art.svg.includes('aria-hidden="true"'), 'SVGに aria-hidden なし: ' + p.id);
    assert.ok(/^#[0-9a-f]{6}$/i.test(art.bg), '背景色が不正: ' + p.id);
    assert.ok(p.q && p.en, '検索キーワード欠落: ' + p.id);
    // ブランドロゴ・商品写真・外部参照は使わない
    assert.ok(!/<image|href=|https?:|<script/i.test(art.svg), 'SVGに外部参照があります: ' + p.id);
    svgs.add(art.svg);
  }
  assert.equal(svgs.size, 21, 'アイコンが21品で重複しています');
});
test('公式検索リンク（公式・Qoo10・楽天）が安全な属性で作られる', () => {
  const enc = (s) => T.escapeHtml(encodeURIComponent(s));
  for (const p of T.PRODUCTS) {
    const links = T.searchLinksHtml(p);
    assert.ok(links.includes('https://global.oliveyoung.com/kr/search/results?query=' + enc(p.en)), '公式URL: ' + p.id);
    assert.ok(links.includes('https://www.qoo10.jp/s/?keyword=' + enc(p.q)), 'Qoo10URL: ' + p.id);
    assert.ok(links.includes('https://search.rakuten.co.jp/search/mall/' + enc(p.q) + '/'), '楽天URL: ' + p.id);
    assert.equal((links.match(/<a /g) || []).length, 3, 'リンク数: ' + p.id);
    assert.equal((links.match(/target="_blank"/g) || []).length, 3, 'target: ' + p.id);
    assert.equal((links.match(/rel="noopener noreferrer"/g) || []).length, 3, 'rel: ' + p.id);
    assert.ok(!/\ssponsored\b/.test(links), '検索リンクに sponsored は不要: ' + p.id);
    assert.ok(!/\s/.test(links.match(/href="([^"]+)"/)[1]), 'URLに生の空白が残っています: ' + p.id);
  }
});
test('カテゴリフィルターは 7 個（すべて＋6カテゴリ）', () => {
  assert.equal(T.CATEGORIES.length, 7);
  assert.equal(T.CATEGORIES[0].key, 'all');
  assert.deepEqual(Array.from(T.CATEGORIES, (c) => c.label), ['すべて', 'トナー・ミスト', 'セラム', 'クリーム', 'マスク', 'UVケア', 'メイク']);
});
test('「韓国語で聞く」フレーズに例示の2つが含まれる', () => {
  const ko = T.ASK_PHRASES.map((p) => p.ko);
  assert.ok(ko.includes('이거 어디에 있어요?'));
  assert.ok(ko.includes('기획 세트 있어요?'));
});
test('ガイドの韓国語カードは4種', () => {
  assert.equal(T.FINGER_CARDS.length, 4);
  assert.deepEqual(Array.from(T.FINGER_CARDS, (c) => c.ko), ['택스 리펀드 되나요?', '1+1 행사 있나요?', '봉투 하나 주세요', '여권 여기 있어요']);
});
test('還付率の目安は 6〜7% の範囲', () => {
  for (let amt = 15000; amt <= 6000000; amt += 137000) {
    const r = T.estimateRefund(amt) / amt;
    assert.ok(r >= 0.06 && r <= 0.07, `rate out of range at ${amt}: ${r}`);
  }
});

console.log('\n[HTML 構造・SEO・アフィリエイト枠]');
test('lang="ja" / title / description / OGP タグがある', () => {
  assert.match(html, /<html lang="ja">/);
  assert.match(html, /<title>[^<]*オリーブヤング[^<]*<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]+">/);
  assert.match(html, /<meta property="og:title" content="[^"]+">/);
  assert.match(html, /<meta property="og:description" content="[^"]+">/);
  assert.match(html, /<meta property="og:type" content="website">/);
  assert.match(html, /<meta property="og:locale" content="ja_JP">/);
});
test('外部CDN・外部スクリプトに依存しない', () => {
  assert.ok(!/<script[^>]+src=/i.test(html), '外部 script があります');
  assert.ok(!/<link[^>]+href="https?:/i.test(html), '外部 stylesheet があります');
  assert.ok(!/@import\s+url\(/i.test(html));
});
test('免責文（還付運営会社の料率表・店舗基準）が入っている', () => {
  assert.ok(html.includes('実際の還付額は還付運営会社（Global Tax Free 等）の料率表および店舗の基準により異なります'));
});
test('アフィリエイト枠が3つ、Klookのみ有効（aid=150497）で他2枠はプレースホルダー', () => {
  const noComments = html.replace(/<!--[\s\S]*?-->/g, '');
  const slots = [...noComments.matchAll(/<article[^>]*data-affiliate-slot="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(slots, ['klook-esim-arex', 'agoda-trip-hotel', 'qoo10-rakuten-cosme']);
  assert.equal((noComments.match(/data-affiliate-enabled="true"/g) || []).length, 1);
  assert.equal((noComments.match(/data-affiliate-enabled="false"/g) || []).length, 2);
  assert.ok(noComments.includes('aid=150497'), 'Klook 提携リンク（aid=150497）が消えています');
});
test('商品カード用のパステルアイコン枠と検索リンクのCSS・描画がある', () => {
  assert.ok(html.includes('.p-ico{'), '.p-ico CSS がありません');
  assert.ok(html.includes('.p-links{'), '.p-links CSS がありません');
  assert.ok(scriptCode.includes('class="p-ico"'), 'カードに p-ico の描画がありません');
  assert.ok(scriptCode.includes('searchLinksHtml(p)'), 'カードに検索リンクの描画がありません');
});
test('下部タブ4つ（免税計算機 / 人気リスト / 買い物メモ / 旅行ガイド）', () => {
  const tabs = [...html.matchAll(/class="tab-label">([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(tabs, ['免税計算機', '人気リスト', '買い物メモ', '旅行ガイド']);
});
test('JSが参照するDOM id がすべて HTML に存在する', () => {
  const used = new Set([...scriptCode.matchAll(/\$\('([A-Za-z][A-Za-z0-9_-]*)'\)/g)].map((m) => m[1]));
  assert.ok(used.size > 20, 'id 参照が少なすぎます');
  for (const id of used) {
    assert.ok(html.includes('id="' + id + '"'), 'HTML に id="' + id + '" がありません');
  }
});
test('data-* フック（data-tab / data-amount / data-goto / data-modal-close）が揃う', () => {
  for (const hook of ['data-tab="calc"', 'data-tab="list"', 'data-tab="memo"', 'data-tab="guide"', 'data-amount="15000"', 'data-amount="200000"', 'data-goto="list"', 'data-modal-close']) {
    assert.ok(html.includes(hook), hook + ' がありません');
  }
});

console.log('\nすべてのテストに合格しました: ' + passed + ' 件\n');
