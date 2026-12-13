import type { PatchDefinition } from "../../shared/patch.js";

/**
 * ツイート本文の文字サイズ・太さを変更するパッチ。
 *
 * 設定（number / boolean）と CSS 注入のサンプルです。
 * 設定が変更されると、いったん破棄されてから新しい設定で再適用されます。
 */
export const tweetFontPatch: PatchDefinition = {
    id: "appearance.tweet-font",
    name: "ツイート本文の文字設定",
    description:
        "タイムラインのツイート本文の文字サイズと太さを変更します。",
    category: "appearance",
    defaultEnabled: false,
    settings: [
        {
            key: "fontSize",
            type: "number",
            label: "文字サイズ",
            description: "12〜124px の範囲で指定できます。",
            default: 15,
            min: 12,
            max: 124,
            step: 1,
            unit: "px",
        },
        {
            key: "bold",
            type: "boolean",
            label: "本文を太字にする",
            description: "ツイート本文を少し太く表示します。",
            default: false,
        },
    ],
    apply({ settings, addStyle }) {
        const rawSize = Number(settings["fontSize"]);
        const fontSize = Number.isFinite(rawSize)
            ? Math.min(Math.max(rawSize, 12), 124)
            : 15;
        const bold = settings["bold"] === true;

        addStyle(`
            div[data-testid="tweetText"] {
                font-size: ${fontSize}px !important;
                ${bold ? "font-weight: 700 !important;" : ""}
            }
        `);
    },
};
