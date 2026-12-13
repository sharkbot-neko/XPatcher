import type { PatchDefinition } from "../../shared/patch.js";

/**
 * プロモーション（広告）投稿を非表示にするパッチ。
 *
 * CSS だけで完結するので、新しい投稿が読み込まれても自動的に適用されます。
 */
export const hidePromotedPatch: PatchDefinition = {
    id: "timeline.hide-promoted",
    name: "プロモーションを非表示",
    description: "タイムラインに表示される広告・プロモーション投稿を非表示にします。",
    category: "timeline",
    defaultEnabled: false,
    apply({ addStyle }) {
        addStyle(`
            [data-testid="placementTracking"],
            [data-testid="cellInnerDiv"]:has([data-testid="placementTracking"]) {
                display: none !important;
            }
        `);
    },
};
