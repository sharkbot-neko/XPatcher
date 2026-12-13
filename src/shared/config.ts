import { PATCHES } from "../patches/index.js";
import { isRecord, isSettingValue } from "./guards.js";
import {
    getDefaultEnabled,
    getDefaultSettings,
    type PatchDefinition,
    type PatchSettings,
    type SettingDefinition,
    type SettingValue,
} from "./patch.js";

export interface ResolvedPatchState {
    enabled: boolean;
    settings: PatchSettings;
}

/** パッチ ID をキーにした、初期値が埋められた設定。 */
export type ResolvedConfig = Record<string, ResolvedPatchState>;

/**
 * 保存されている生の設定を読み取り、初期値で補完した設定に変換します。
 * 保存データが壊れていても、必ず有効な設定を返します。
 */
export function resolveConfig(raw: unknown): ResolvedConfig {
    const rawPatches: Record<string, unknown> =
        isRecord(raw) && isRecord(raw["patches"]) ? raw["patches"] : {};

    const config: ResolvedConfig = {};

    for (const patch of PATCHES) {
        const entry: unknown = rawPatches[patch.id];
        const rawState = isRecord(entry) ? entry : undefined;

        const rawEnabled: unknown = rawState?.["enabled"];
        const rawSettings: unknown = rawState?.["settings"];

        config[patch.id] = {
            enabled:
                typeof rawEnabled === "boolean"
                    ? rawEnabled
                    : getDefaultEnabled(patch),
            settings: resolveSettings(
                patch,
                isRecord(rawSettings) ? rawSettings : undefined
            ),
        };
    }

    return config;
}

/** パッチの設定を初期値で埋めます。 */
function resolveSettings(
    patch: PatchDefinition,
    rawSettings: Record<string, unknown> | undefined
): PatchSettings {
    const settings = getDefaultSettings(patch);

    if (!rawSettings) {
        return settings;
    }

    for (const definition of patch.settings ?? []) {
        const rawValue = rawSettings[definition.key];
        if (rawValue !== undefined) {
            settings[definition.key] = normalizeValue(definition, rawValue);
        }
    }

    return settings;
}

/** 保存された値を設定定義に合わせて検証・補正します。 */
export function normalizeValue(
    definition: SettingDefinition,
    value: unknown
): SettingValue {
    switch (definition.type) {
        case "boolean":
            return typeof value === "boolean" ? value : definition.default;

        case "number": {
            if (!isSettingValue(value)) {
                return definition.default;
            }

            const num = typeof value === "number" ? value : Number(value);
            if (!Number.isFinite(num)) {
                return definition.default;
            }

            const min = definition.min ?? Number.NEGATIVE_INFINITY;
            const max = definition.max ?? Number.POSITIVE_INFINITY;
            return Math.min(Math.max(num, min), max);
        }

        case "select":
            return typeof value === "string" &&
                definition.options.some((option) => option.value === value)
                ? value
                : definition.default;

        case "text":
            return typeof value === "string" ? value : definition.default;
    }
}
