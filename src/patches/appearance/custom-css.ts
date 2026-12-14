import type { PatchDefinition } from "../../shared/patch.js";

/**
 * ユーザーが入力した任意の CSS を X に適用するパッチ。
 */
export const customCssPatch: PatchDefinition = {
    id: "appearance.custom-css",
    name: "カスタム CSS",
    description:
        "X に任意の CSS を追加します。",
    category: "appearance",
    defaultEnabled: false,
    settings: [
        {
            key: "css",
            type: "text",
            label: "CSS",
            description:
                "X 全体に適用する CSS を入力してください。",
            default: "",
            placeholder: '例: [data-testid="sidebarColumn"] { display: none !important; }',
            multiline: true,
            maxLength: 4000,
        },
    ],
    apply({ settings, addStyle, log }) {
        const css = String(settings["css"] ?? "").trim();
        if (css.length === 0) {
            return;
        }

        log("カスタム CSS を適用しました");
        addStyle(css);
    },
};
