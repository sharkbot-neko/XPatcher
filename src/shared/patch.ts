import type { Tweet } from "../content/types/tweet.js";

export type SettingValue = string | number | boolean;

/** パッチごとの設定値。キーは SettingDefinition.key と対応します。 */
export type PatchSettings = Record<string, SettingValue>;

interface SettingBase {
    /** 設定値のキー。パッチ内で一意にしてください。 */
    key: string;
    /** 設定画面に表示する名前。 */
    label: string;
    /** 設定の補足説明。 */
    description?: string;
}

export interface BooleanSetting extends SettingBase {
    type: "boolean";
    default: boolean;
}

export interface TextSetting extends SettingBase {
    type: "text";
    default: string;
    placeholder?: string;
    maxLength?: number;
    /** true にすると複数行のテキストエリアで表示されます。 */
    multiline?: boolean;
}

export interface NumberSetting extends SettingBase {
    type: "number";
    default: number;
    min?: number;
    max?: number;
    step?: number;
    /** 入力欄の右側に表示する単位（例: "px"）。 */
    unit?: string;
}

export interface SelectOption {
    value: string;
    label: string;
}

export interface SelectSetting extends SettingBase {
    type: "select";
    default: string;
    options: readonly SelectOption[];
}

export type SettingDefinition =
    | BooleanSetting
    | TextSetting
    | NumberSetting
    | SelectSetting;

/**
 * パッチの実行時に渡されるコンテキスト。
 *
 * パッチが無効化されたり設定が変更されたりすると、AbortSignal が abort されます。
 * observe / addStyle などのヘルパーは abort 時に自動で後片付けされます。
 */
export interface PatchContext {
    /** パッチの ID（ログ用）。 */
    readonly patchId: string;
    /** 現在の設定値。 */
    readonly settings: PatchSettings;
    /** パッチが破棄されるときに abort されるシグナル。 */
    readonly signal: AbortSignal;
    /** コンソールにデバッグログを出します。 */
    log(message: string, ...args: unknown[]): void;
    /**
     * document.body の変更を監視します。初回もすぐに実行されます。
     * 返り値の関数を呼ぶか、signal が abort されると監視が止まります。
     */
    observe(callback: () => void): () => void;
    /** style 要素を追加します。破棄時に自動で削除されます。 */
    addStyle(css: string): () => void;
    /** セレクタに一致する要素が現れるまで待ちます。タイムアウト時は null。 */
    waitForSelector<T extends Element = Element>(
        selector: string,
        timeoutMs?: number
    ): Promise<T | null>;
    /** 現在のタイムライン上のツイートを取得します。 */
    getTweets(): Tweet[];
}

/**
 * 1 つのパッチ定義。
 *
 * 新しいパッチを追加するときは、この型のオブジェクトを作って
 * src/patches/index.ts の PATCHES に追加してください。
 */
export interface PatchDefinition {
    /** 保存設定に使う安定した ID（例: "timeline.hide-promoted"）。後から変更しないでください。 */
    id: string;
    /** ポップアップに表示する名前。 */
    name: string;
    /** ポップアップに表示する説明。 */
    description: string;
    /** src/shared/categories.ts のカテゴリ ID。 */
    category: string;
    /** 初期状態で有効にするか。省略時は true。 */
    defaultEnabled?: boolean;
    /** 設定項目。省略すると「設定なし」のパッチになります。 */
    settings?: readonly SettingDefinition[];
    /**
     * パッチの本体。有効化されたときに呼ばれます。
     * クリーンアップ関数を返すと、無効化・設定変更時に呼ばれます。
     */
    apply(context: PatchContext): void | (() => void);
}

/** パッチの全設定項目の初期値を取得します。 */
export function getDefaultSettings(patch: PatchDefinition): PatchSettings {
    const settings: PatchSettings = {};
    for (const definition of patch.settings ?? []) {
        settings[definition.key] = definition.default;
    }
    return settings;
}

/** パッチの初期有効状態を取得します。 */
export function getDefaultEnabled(patch: PatchDefinition): boolean {
    return patch.defaultEnabled ?? true;
}
