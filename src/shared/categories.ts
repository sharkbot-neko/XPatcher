export interface PatchCategory {
    id: string;
    name: string;
    description: string;
}

/**
 * ポップアップのカテゴリ一覧。
 *
 * 新しいカテゴリを追加する場合は、この配列に追加するだけで
 * ポップアップのナビゲーションに表示されます。
 * （パッチが 1 つもないカテゴリは自動的に非表示になります）
 */
export const CATEGORIES: readonly PatchCategory[] = [
    {
        id: "timeline",
        name: "タイムライン",
        description: "タイムラインの表示や流れを調整します。",
    },
    {
        id: "appearance",
        name: "見た目",
        description: "文字サイズや配色など、X の見た目を調整します。",
    },
    {
        id: "media",
        name: "メディア",
        description: "画像や動画の扱いを変更します。",
    },
    {
        id: "utility",
        name: "便利機能",
        description: "X をより便利に使うための機能です。",
    },
    {
        id: "privacy",
        name: "プライバシー",
        description: "表示や通信に関するプライバシー設定です。",
    },
];

export function getCategory(id: string): PatchCategory | undefined {
    return CATEGORIES.find((category) => category.id === id);
}

/**
 * 登録済みパッチが使っているカテゴリの一覧を返します。
 * CATEGORIES に未登録の ID が使われていた場合は、末尾に「未分類」として追加します。
 */
export function getCategoriesInUse(patchCategories: readonly string[]): PatchCategory[] {
    const used = new Set(patchCategories);
    const categories = CATEGORIES.filter((category) => used.has(category.id));

    for (const id of used) {
        if (!CATEGORIES.some((category) => category.id === id)) {
            categories.push({
                id,
                name: id,
                description: "未分類のカテゴリです。src/shared/categories.ts に追加できます。",
            });
        }
    }

    return categories;
}
