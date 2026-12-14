import type { PatchDefinition } from "../../shared/patch.js";

/**
 * ツイート本文の文字サイズ・太さを変更するパッチ。
 */
export const hideGrokPatch: PatchDefinition = {
    id: "appearance.hide-grok",
    name: "Grokを非表示",
    description:
        "Grokを非表示にします。",
    category: "appearance",
    defaultEnabled: false,
    settings: [
        {
            key: "sidebar",
            type: "boolean",
            label: "サイドバーのGrokを非表示",
            description: "サイドバーのGrokを非表示にします。",
            default: true,
        },
        {
            key: "button",
            type: "boolean",
            label: "右下のGrokボタンを非表示",
            description: "右下のGrokボタンを非表示にします。",
            default: true,
        },
        {
            key: "tweet",
            type: "boolean",
            label: "ツイートの右上Grokボタンを非表示",
            description: "ツイートの右上Grokボタンを非表示にします。（日本語専用）",
            default: true,
        },
    ],
    apply({ settings, addStyle }) {
        const sidebar = settings["sidebar"] === true;
        const button = settings["button"] === true;
        const tweet = settings["tweet"] == true;

        if (button) {
            addStyle(`
                [data-testid="GrokDrawer"] {
                    display: none;
                }
            `);
        }
        if (sidebar) {
            addStyle(`
                [href="/i/grok"] {
                    display: none;
                }
            `)
        }
        if (tweet) {
            addStyle(`
                [aria-label="Grokのアクション"] {
                    display: none;
                }
            `)
        }
    },
};
