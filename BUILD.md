# ビルド方法

X（旧 Twitter）を使いやすくする便利パッチを追加する Chrome 拡張機能です。

ポップアップからパッチをカテゴリ別に探し、有効・無効の切り替えと、パッチごとの設定変更ができます。設定は `chrome.storage.sync` に保存され、X のタブを開いたままでも即時反映されます。

## 機能

- **カテゴリ別のパッチ一覧** — タイムライン、見た目、メディア、便利機能、プライバシー
- **パッチの有効・無効** — ポップアップのスイッチで切り替え。X のタブを再読み込みせずに反映
- **パッチごとの設定画面** — 数値・真偽値・選択肢・テキストの設定を自動生成
- **設定の自動保存** — Google アカウントに同期（`chrome.storage.sync`）
- **追加しやすいパッチ構成** — 1 ファイル + レジストリへの 1 行追加で新しいパッチを登録

## ビルドとインストール

```bash
npm install
npm run build
```

1. Chrome で `chrome://extensions` を開く
2. 右上の「デベロッパー モード」をオンにする
3. 「パッケージ化されていない拡張機能を読み込む」から `dist/` を選択する

開発中は次のコマンドで TypeScript と webpack の watch をまとめて起動できます。

```bash
npm run watch
```

型チェックだけを行う場合:

```bash
npm run typecheck
```

> ビルドは `tsc` で `src/` を `.build/` に出力し、webpack が `dist/` にバンドルする構成です。
> `dist/` と `.build/` は生成物なので Git には含めません。

## ディレクトリ構成

```
src/
├── content/
│   ├── index.ts            # content script。有効なパッチを適用・解除する
│   ├── patch-context.ts    # パッチに渡すコンテキスト（observe / addStyle など）
│   ├── lib/tweet.ts        # ツイート取得ユーティリティ
│   └── types/tweet.d.ts
├── patches/
│   ├── index.ts            # ★ パッチのレジストリ。新しいパッチはここに登録する
│   ├── timeline/
│   │   ├── hide-promoted.ts
│   │   └── mute-keywords.ts
│   └── appearance/
│       ├── custom-css.ts
│       └── tweet-font.ts
├── popup/
│   └── index.ts            # ポップアップ UI
├── shared/
│   ├── patch.ts            # パッチ・設定の型と初期値ヘルパー
│   ├── categories.ts       # カテゴリ定義
│   ├── config.ts           # 保存設定の読み込み・補正
│   ├── storage.ts          # chrome.storage への読み書き
│   └── guards.ts
└── types/chrome.d.ts       # chrome.storage の最小型定義

public/
├── manifest.json
├── popup.html
└── popup.css
```

## パッチを追加する

### 1. パッチファイルを作る

`src/patches/<カテゴリ>/<パッチ名>.ts` を作成し、`PatchDefinition` を export します。

```ts
import type { PatchDefinition } from "../../shared/patch.js";

export const examplePatch: PatchDefinition = {
    id: "timeline.example",          // 保存設定のキー。後から変更しない
    name: "サンプルパッチ",
    description: "ポップアップに表示される説明です。",
    category: "timeline",            // categories.ts の ID
    defaultEnabled: false,           // 省略時は true
    settings: [
        {
            key: "enabledSomething",
            type: "boolean",
            label: "何かを有効にする",
            description: "設定項目の説明です。",
            default: true,
        },
        {
            key: "size",
            type: "number",
            label: "サイズ",
            default: 16,
            min: 12,
            max: 24,
            step: 1,
            unit: "px",
        },
    ],
    apply({ settings, addStyle, observe, log }) {
        const size = Number(settings["size"] ?? 16);
        log("適用しました", { size });

        // CSS を追加（パッチ無効化時に自動で削除される）
        addStyle(`
            .example-target {
                font-size: ${size}px !important;
            }
        `);

        // DOM の変更を監視（初回もすぐ実行される）
        observe(() => {
            // 新しいツイートが追加されたときの処理
        });

        // イベントリスナーなどを自分で登録した場合は、
        // クリーンアップ関数を返す（任意）
        // return () => { ... };
    },
};
```

### 2. レジストリに登録する

`src/patches/index.ts` で import し、`PATCHES` に追加します。

```ts
import { examplePatch } from "./timeline/example.js";

export const PATCHES: readonly PatchDefinition[] = [
    hidePromotedPatch,
    muteKeywordsPatch,
    tweetFontPatch,
    examplePatch, // ← 追加
];
```

これだけで、ポップアップの一覧・カテゴリ・設定画面に自動的に表示されます。並び順は `PATCHES` の順番です。

### パッチに渡されるコンテキスト

`apply(context)` の引数から次のものが使えます。

| プロパティ | 説明 |
| --- | --- |
| `settings` | 現在の設定値（`Record<string, string \| number \| boolean>`） |
| `signal` | パッチ破棄時に abort される `AbortSignal` |
| `observe(callback)` | `document.body` の変更を監視。初回も即実行。50ms 間引き |
| `addStyle(css)` | `<style>` を追加。破棄時に自動削除 |
| `waitForSelector(selector, timeoutMs?)` | 要素が現れるまで待つ |
| `getTweets()` | 現在のツイート一覧を取得（`src/content/lib/tweet.ts`） |
| `log(message, ...args)` | `[XPatcher:<id>]` 付きのデバッグログ |

`apply` が返した関数は、パッチの無効化・設定変更時に呼ばれます。`observe` / `addStyle` は `signal` の abort で自動的に解除されるため、通常はクリーンアップ関数を書く必要はありません。設定が変わるとパッチは一度破棄され、新しい設定で再適用されます。

## 設定項目の種類

`src/shared/patch.ts` の `SettingDefinition` で定義します。

| `type` | 主なフィールド | UI |
| --- | --- | --- |
| `"boolean"` | `default: boolean` | スイッチ |
| `"text"` | `default`, `placeholder?`, `maxLength?`, `multiline?` | テキスト入力 / テキストエリア |
| `"number"` | `default`, `min?`, `max?`, `step?`, `unit?` | 数値入力 |
| `"select"` | `default`, `options: { value, label }[]` | セレクトボックス |

すべての設定に `key`, `label`, `description?` が必要です。`key` はパッチ内で一意にしてください。

## カテゴリを追加する

`src/shared/categories.ts` の `CATEGORIES` に追加します。

```ts
{
    id: "experimental",
    name: "実験的",
    description: "試験的なパッチです。",
}
```

パッチが 1 つもないカテゴリはポップアップに表示されません。`CATEGORIES` にない ID をパッチが使っている場合は、開発コンソールに警告が出て「未分類」として表示されます。

## 設定の保存について

- ストレージキー: `xpatcher:config:v1`
- `chrome.storage.sync` を使用（拡張機能外で開いた場合は `localStorage` にフォールバック）
- 保存するのはパッチごとの `{ enabled, settings }` のみ
- 初期値は `PatchDefinition` から自動補完されるため、新しいパッチを追加しても既存の保存データを壊しません

## 同梱パッチ

| パッチ | カテゴリ | 内容 |
| --- | --- | --- |
| プロモーションを非表示 | タイムライン | 広告・プロモーション投稿を非表示 |
| キーワードミュート | タイムライン | 指定キーワードを含むツイートを非表示 |
| ツイート本文の文字設定 | 見た目 | 本文の文字サイズ・太さを変更 |
| カスタム CSS | 見た目 | ユーザーが入力した任意の CSS を X に適用 |
