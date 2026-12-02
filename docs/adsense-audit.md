# AdSense 審査向けサイト監査

対象: `src/pages`, `src/layouts/Layout.astro`, `src/components/Analytics.astro`, `astro.config.mjs`
未確認: `/scraps` `/blog` の本文量、`src/data/profile.ts` の連絡先、`/links/` の実体

## 1. 現状サマリー

| カテゴリ | 評価 | 根拠 |
|---|---|---|
| 1. 必須ページ・運営者情報 | Warning | `/privacy` と `/about` はあるが、`privacy.astro` に AdSense・広告 Cookie・パーソナライズ広告無効化の記載なし。`/contact` なし（連絡先は `about.astro` の `contacts` のみ）。フッター（`Layout.astro` L291-312）のリンクは Privacy のみ。About / Social はヘッダーにあり 1 クリックで到達可 |
| 2. 薄いコンテンツ | Warning | `/social` `/developers` `/webxr` `/apps/*` はリンク集・紹介中心の可能性。`site-pages.ts` が `/links/`（ルート未確認）と `/llmassets/`（LLM 向け）をサイトマップに掲載 |
| 3. クローラビリティ・技術 SEO | Pass | `robots.txt.ts` は `Allow: /`、`/preview/` `/api/` のみ Disallow、`Sitemap:` 出力あり。`sitemap.xml.ts` は動的生成。canonical は `Layout.astro` L79、内部リンクは末尾 `/` 統一。本文は SSG/SSR |
| 4. AdSense 技術要件 | Fail | `public/ads.txt` なし。広告コンポーネントなし。同意バナーなし、`Analytics.astro` は同意と無関係に gtag を読み込む。`ClientRouter` 未使用 |
| 5. ナビ・UX・CLS | Pass / Warning | ヘッダー、`Breadcrumb.astro`、`RelatedPosts.astro`、`Pagination.astro` あり。広告枠は未実装のため CLS 対策なし |

## 2. 優先度別アクション

### High（審査前に必須）
1. `/privacy` に AdSense 記載（第三者配信事業者の Cookie、広告設定での無効化、aboutads.info）を追加
2. `/contact` ページを新設し、フッター・ヘッダーからリンク
3. フッターに About / Contact / Privacy を配置
4. 薄いページ（`/links/` `/webxr` `/developers` `/social` 等）を拡充するか `noindex` + サイトマップ除外
5. `public/ads.txt` を用意（審査中は未公開でも可）
6. 読者向けの本文が十分ある記事を揃える（microCMS 側）

### Medium
- Consent Mode v2 の初期値を `denied` にし、同意バナーと連携
- `/blog` `/scraps` 各ページに固有 description
- `/llmassets/` を `noindex` またはサイトマップから除外

### Low（審査通過後）
- `AdSlot.astro` を作成（本番のみ読み込み、`min-height` 確保）
- 画像・埋め込みに `width` / `height` / `aspect-ratio`
- モバイルで画面を覆う位置やナビ付近に広告を置かない

## 3. コード案

### ① フッター（`Layout.astro` L304-310 付近）
`footer.about` / `footer.contact` を `src/i18n/ui.ts` に追加する。

```astro
<a href="/about/" class="hover:text-[var(--ink)] hover:underline underline-offset-4"><T k="footer.about" /></a>
<a href="/contact/" class="hover:text-[var(--ink)] hover:underline underline-offset-4"><T k="footer.contact" /></a>
<a href="/privacy/" class="hover:text-[var(--ink)] hover:underline underline-offset-4"><T k="footer.privacy" /></a>
```

### ② `src/pages/contact.astro`（新規）

```astro
---
import Layout from "../layouts/Layout.astro";
const email = "nknighta@varius.technology";
---
<Layout title="Contact" description="Nknight AMAMIYA (nk4dev) へのお問い合わせ窓口。ご質問、ご依頼、記事内容の訂正のご連絡はメールで受け付けています。">
  <div data-t="ja" lang="ja" class="max-w-[72ch] space-y-4">
    <h1 class="text-4xl font-extrabold">お問い合わせ</h1>
    <p>ご質問、お仕事のご相談、記事内容の誤りのご指摘は、下記のメールアドレスまでお送りください。通常、数日以内に返信します。</p>
    <p><a class="mark font-medium text-[var(--link)]" href={`mailto:${email}`}>{email}</a></p>
  </div>
</Layout>
```

### ③ `privacy.astro` に追加（日本語ブロック末尾。英語ブロックにも同内容を追加）

```astro
<section class={sectionClass}>
  <h2 class={headingClass}>広告の配信について</h2>
  <div class={bodyClass}>
    <p>当サイトは第三者配信の広告サービス「Google AdSense」を利用します。Google などの第三者配信事業者は、Cookie を使用して、ユーザーが過去に当サイトや他のサイトへアクセスした際の情報に基づいて広告を配信します。</p>
    <p>Google が広告 Cookie を使用することで、ユーザーが当サイトや他のサイトにアクセスした際の情報に基づく広告が配信されます。</p>
    <p>ユーザーは <a class={linkClass} href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer">広告設定</a> で、パーソナライズ広告を無効にできます。第三者配信事業者の Cookie は <a class={linkClass} href="https://www.aboutads.info/" target="_blank" rel="noopener noreferrer">www.aboutads.info</a> でも無効にできます。</p>
  </div>
</section>
```

### ④ `public/ads.txt`

```
google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
```

### ⑤ `src/lib/site-pages.ts` の `fixed`

```ts
{ path: "/contact/", title: "Contact" },
```
`/links/`（ルート未作成）を削除し、`/llmassets/` は `sitemap.xml.ts` 側で除外する（`llms.txt` の一覧に使っているため）。

### ⑥ `Analytics.astro`: Consent Mode v2 初期値
`gtag("js", …)` の前に追加。

```js
window.gtag("consent", "default", {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  analytics_storage: "denied",
  wait_for_update: 500,
});
```
同意後は `gtag("consent", "update", {...})` で `granted` にする。EU/EEA・英国・スイス向けには Google 認定 CMP が必要。

### ⑦ `src/components/AdSlot.astro`（Low・新規）

```astro
---
const { slot, minHeight = 280 } = Astro.props;
const client = "ca-pub-XXXXXXXXXXXXXXXX"; // replace with the real publisher ID
const active = import.meta.env.PROD && slot;
---
{active && (
  <div style={`min-height:${minHeight}px`} class="my-8">
    <ins class="adsbygoogle" style="display:block" data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true"></ins>
    <script is:inline>(window.adsbygoogle = window.adsbygoogle || []).push({});</script>
  </div>
)}
```
`adsbygoogle.js` は `Layout.astro` の `<head>` で本番のみ 1 回読み込む。`ClientRouter` 導入時は `astro:page-load` で `push` する。

## 4. 運営側チェックリスト

- [ ] microCMS の公開記事が十分か（目安 15〜20 本以上、1 本 1,000 字以上）。下書き・テスト記事が公開されていないか
- [ ] 外部記事の転載・リンクだけになっていないか。独自の解説や経験があるか
- [ ] `scraps` が短いメモだけなら `noindex` か記事化
- [ ] `nknighta.me` を AdSense に登録。`blog.nknighta.me` の 301 が `worker.ts` で動いているか
- [ ] Search Console 登録、`sitemap.xml` 送信、クロールエラー確認
- [ ] `nknighta@varius.technology` が受信できるか
- [ ] `/about` に運営者名・目的・発信テーマが載っているか
- [ ] 審査通過後に `ads.txt` を公開し、AdSense 管理画面で確認
