# ブログの修正点と問い合わせフォーム実装ガイド（Gemini Web版向けコンテキスト）

このドキュメントは、Gemini の Web 版に「このブログの修正案」や「問い合わせフォームの実装コード」を出してもらうための現状整理・要件まとめです。

---

## 1. プロジェクト概要・技術スタック

- **フレームワーク**: Astro `^7.3.2`（`@astrojs/cloudflare` `^14.3.3` アダプタ使用）
- **サーバー / API**: Hono `^4.13.12`（`src/worker.ts` から Cloudflare Workers として動作）
- **スタイリング**: Tailwind CSS v4（`@tailwindcss/vite` `^4.3.4`, `@tailwindcss/typography`）
- **CMS**: microCMS（`microcms-js-sdk` `^3.5.0`）
- **サイトURL**: `https://nknighta.me`（`astro.config.mjs`）
- **パッケージマネージャ / コマンド**:
  - 開発: `astro dev`
  - ビルド: `astro build`
  - プレビュー: `bun run preview`（`bun run build && wrangler dev`）
  - 型生成: `bun run generate-types`（`wrangler types`）
  - デプロイ: `bun run deploy`（`bun run build && wrangler deploy`）

### 開発ルール（`AGENTS.md` より）
- **コード内のコメントは必ず英語**で記述する。
- 不要な補助ラベルや説明文を増やさない（レイアウト自体に語らせる）。
- 原則として既存のテキストを変更しない。
- Git コミットメッセージは英語の git-cz 形式（例: `feat: 🎸 ...`, `fix: 🐛 ...`）。

---

## 2. 現状のコードにおける修正点（特にフォーム・問い合わせ周り）

### ① `src/pages/form.astro`（未追跡・作りかけのスタブ）
現在、新規作成途中の状態で以下の問題があります。
- **不要な import が残っている**: `index.astro` からの流用と思われる未使用 import（`PostList`, `T`, `getAllBlogs`, `getAllScraps`, `categoryPath`, `CORE_POST_IDS`, `getFeaturedPosts`）が含まれている。
- **メタ情報がトップページのまま**: `<Layout>` に `title` がなく、`description` と `metaKeywords` がトップページ用の文言になっている。
- **中身が空**: `<div></div>` と空の `<style></style>` のみ。
- **`prerender = false` の見直し**: 現在は `export const prerender = false;` が書かれているが、フォーム画面自体は静的にプリレンダリングし、送信先だけ `/api/contact` に `fetch` する構成であれば `prerender = false` は不要（パフォーマンス・キャッシュ的にも有利）。

### ② `src/pages/contact.astro`（現在はメールアドレス記載のみ）
- 現在は `mailto:nknighta@varius.technology` のリンクと簡単な案内文（日英）のみが置かれている。
- フッター（`src/layouts/Layout.astro`）や `src/lib/site-pages.ts` は `/contact/` をリンク先としているため、以下のどちらにするか方針を決める必要がある：
  1. `/contact/`（`src/pages/contact.astro`）に問い合わせフォームを直接組み込む（`form.astro` は削除またはリダイレクト）
  2. `/form/`（`src/pages/form.astro`）を独立したフォームページとして作り、`/contact/` やフッターからリンクする

### ③ `src/pages/apps/ytimage-dl.astro`（既存フォームの参考実装）
サイト内で現在唯一 `<form>` を持っているページです。統一感を出すため、以下の既存スタイル・設計を踏襲するのが望ましいです。
- 入力欄: `rounded-md border border-[var(--ink-soft)]/50 bg-transparent px-3 py-2 focus:border-[var(--link)]`
- 送信ボタン: `rounded-md bg-[var(--brand)] px-4 py-2 font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40`
- エラー表示: `role="alert"` + `text-red-600 dark:text-red-400`

### ④ `wrangler.jsonc` の `run_worker_first` との整合性
- プリレンダリングされた静的ページでも、`Accept: text/markdown` リクエスト時に Markdown を返すため（`src/server/markdown.ts`）、`wrangler.jsonc` の `assets.run_worker_first` にパスを列挙する設計になっている。
- 現状、`run_worker_first` に `/contact/*` や `/form/*` が含まれていないため、必要に応じて追加を検討する。

---

## 3. 問い合わせフォームを作るのに必要な点（設計・実装チェックリスト）

Gemini Web版で具体的な修正案・コードを提案してもらう際は、以下の項目を考慮した実装を依頼してください。

### A. デザインシステムとダークモード対応（`src/styles/global.css`）
カスタム CSS 変数を使用しているため、ハードコードの色ではなく以下の変数を使う必要があります。
- 背景: `var(--paper)`（Light: `#f8f7fc` / Dark: `#14121c`）
- 本文文字: `var(--ink)`（Light: `#1c1a29` / Dark: `#eceaf5`）
- 補助文字: `var(--ink-soft)`（Light: `#6b6880` / Dark: `#a19db5`）
- ブランド・主要ボタン背景: `var(--brand)`（`#2f00ad`）
- リンク・フォーカス枠: `var(--link)`（Light: `#2f00ad` / Dark: `#b9a8ff`）
- 蛍光ペン風ホバー下線: `.mark` クラス + `var(--mark)`

### B. バイリンガル（日本語 / 英語）切り替え対応
このサイトは URL を分けず、`<html data-lang="ja|en">` と CSS によって日英を切り替えています。
- **テキスト要素**: `src/components/T.astro`（`<T k="..." />` または `<T text={{ ja: "...", en: "..." }} />`）を使うか、`data-t="ja"` / `data-t="en"` ブロックで出し分ける。
- **固定UI辞書**: `src/i18n/ui.ts` にキーを追加できる。
- **属性値（`placeholder`, `aria-label` 等）の翻訳**: `i18nAttrs("key", "placeholder")` を使うと `Layout.astro` のインラインスクリプトが言語切り替え時に属性値を書き換える。
  - ※注意: 現在の `Layout.astro` のスクリプトは 1要素につき `data-i18n-attr` を1つしか扱えない実装になっているため、1つの要素で複数属性を翻訳したい場合は注意が必要。

### C. バックエンド（送信処理）の仕組み（`src/server/api.ts`）
現在 `src/server/api.ts` は `GET /api/blogs` や `GET /api/scraps` など microCMS の読み取り専用エンドポイントのみです。
Cloudflare Workers 環境からは直接 SMTP 送信ができないため、**どの方法で問い合わせを受け取るか**の選定と実装が必要です。

- **選択肢**:
  1. **メール送信 API を使う（Hono で `POST /api/contact` を実装）**
     - Resend / SendGrid / Postmark / MailChannels 等へ `fetch` で送信する。
  2. **通知 Webhook を使う（Hono で `POST /api/contact` を実装）**
     - Discord Webhook や Slack Incoming Webhook に通知を送る（個人ブログでは手軽で無料枠で運用しやすい）。
  3. **外部フォームサービスを使う（バックエンド実装不要）**
     - Formspree / Web3Forms / Google フォーム埋め込み等（ただしデザイン統一や独自ドメイン API と比べるとカスタマイズ性は下がる）。
- **必要な設定作業**:
  - シークレット（API キー、Webhook URL、受信メールアドレス等）を `wrangler secret put` で登録する。
  - ローカル開発用に `.env.example` / `.env` を更新する。
  - `src/worker.ts` の `Bindings: Env`（`wrangler types` で生成される型）や `astro.config.mjs` の `env.schema` に環境変数を反映する。

### D. バリデーション・スパム対策・UX
- **入力項目例**: お名前、メールアドレス、お問い合わせ種別（任意）、件名、本文、プライバシーポリシー同意チェックボックス
- **バリデーション**:
  - クライアント側（HTML5 `required`, `type="email"`, `maxlength` 等）とサーバー側（Hono での型・文字数・メール形式チェック）の**両方**を実装する。
- **スパム対策（重要）**:
  - **Cloudflare Turnstile**（Cloudflare Workers との相性が良く、無料枠が大きい）の導入、または最低限 **Honeypot フィールド**（隠しフィールドに値が入っていたら弾く）を実装する。
  - 必要に応じてレートリミットや `Origin` / `Referer` ヘッダーのチェックを行う。
- **送信時の UX**:
  - 送信中のボタン無効化（二重送信防止）とローディング表示
  - 送信成功時の完了メッセージ表示（フォームリセットまたは完了画面への切り替え）
  - 送信失敗時のエラー表示（`role="alert"`、日英対応）と、メール直送り（`nknighta@varius.technology`）へのフォールバック案内

### E. 関連ページの更新
- **`src/pages/privacy.astro` の更新**:
  - 問い合わせフォームで氏名・メールアドレス等を取得する場合、個人情報の利用目的、保管期間、外部送信先（メール配信 API や Cloudflare Turnstile、Discord Webhook 等）についての記載を日英両方で追記し、`const updated` の日付を更新する。
- **`src/lib/site-pages.ts` の更新**:
  - `/form/` を新しい公開ページとして追加する場合、`fixed` 配列に `{ path: "/form/", title: "Contact Form" }` 等を追加して `sitemap.xml` と `llms.txt` に反映させる（`/contact/` に統合する場合は追加不要）。
- **`src/server/markdown.ts` への配慮**:
  - `Accept: text/markdown` でアクセスされた場合、`<main>` から `[data-t="en"]`, `svg`, `button`, `dialog` を除いた部分が Markdown 化されるため、フォームページでも見出しや説明文が自然に読める構造にしておくとよい。

---

## 4. Gemini Web版へのプロンプト例

このまま以下のプロンプトと本ファイルを渡して修正案を出力させることができます：

> 添付の `contact-form-guide.md` の仕様・制約（Astro + Hono on Cloudflare Workers、Tailwind CSS v4、既存の CSS 変数と日英切り替え方式、英語コメント必須）に沿って、以下を提案・実装してください。
> 1. `src/pages/contact.astro`（または `src/pages/form.astro`）の問い合わせフォームの完全なコード
> 2. `src/server/api.ts` に追加する `POST /api/contact` の Hono ルート実装（バリデーション + Resend または Discord Webhook 送信 + Turnstile 検証）
> 3. `src/pages/privacy.astro` に追記すべきプライバシーポリシーの文面（日英）
