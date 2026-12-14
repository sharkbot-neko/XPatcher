import { CATEGORIES } from "../shared/categories.js";
import type { PatchDefinition } from "../shared/patch.js";
import { customCssPatch } from "./appearance/custom-css.js";
import { hideGrokPatch } from "./appearance/hide-grok.js";
import { tweetFontPatch } from "./appearance/tweet-font.js";
import { hidePromotedPatch } from "./timeline/hide-promoted.js";
import { muteKeywordsPatch } from "./timeline/mute-keywords.js";
import { newPostButtonPatch } from "./timeline/new-post-button.js";

/**
 * 登録されているパッチの一覧。
 *
 * ▼ 新しいパッチを追加する手順
 *   1. src/patches/<カテゴリ>/<パッチ名>.ts を作成し、PatchDefinition を export する
 *   2. このファイルで import する
 *   3. PATCHES 配列に追加する
 *
 * これだけでポップアップの一覧・カテゴリ・設定画面に自動的に表示されます。
 * 配列の順番がポップアップでの表示順になります。
 */
export const PATCHES: readonly PatchDefinition[] = [
    hidePromotedPatch,
    muteKeywordsPatch,
    newPostButtonPatch,
    tweetFontPatch,
    customCssPatch,
    hideGrokPatch
];

export const PATCH_BY_ID: ReadonlyMap<string, PatchDefinition> = new Map(
    PATCHES.map((patch) => [patch.id, patch])
);

export function getPatch(id: string): PatchDefinition | undefined {
    return PATCH_BY_ID.get(id);
}

/**
 * パッチ定義のミス（ID の重複、存在しないカテゴリ、設定の不備）を
 * コンソールに警告します。開発中の気付き用です。
 */
export function validatePatchRegistry(): string[] {
    const warnings: string[] = [];
    const ids = new Set<string>();
    const categoryIds = new Set(CATEGORIES.map((category) => category.id));

    for (const patch of PATCHES) {
        if (ids.has(patch.id)) {
            warnings.push(`パッチ ID が重複しています: ${patch.id}`);
        }
        ids.add(patch.id);

        if (!categoryIds.has(patch.category)) {
            warnings.push(
                `パッチ "${patch.id}" のカテゴリ "${patch.category}" が categories.ts にありません。`
            );
        }

        const settingKeys = new Set<string>();
        for (const setting of patch.settings ?? []) {
            if (settingKeys.has(setting.key)) {
                warnings.push(
                    `パッチ "${patch.id}" の設定キーが重複しています: ${setting.key}`
                );
            }
            settingKeys.add(setting.key);

            if (
                setting.type === "select" &&
                !setting.options.some((option) => option.value === setting.default)
            ) {
                warnings.push(
                    `パッチ "${patch.id}" の設定 "${setting.key}" の初期値が選択肢にありません。`
                );
            }

            if (setting.type === "number" && !Number.isFinite(setting.default)) {
                warnings.push(
                    `パッチ "${patch.id}" の設定 "${setting.key}" の初期値が数値ではありません。`
                );
            }
        }
    }

    for (const warning of warnings) {
        console.warn("[XPatcher]", warning);
    }

    return warnings;
}
