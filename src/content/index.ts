import { PATCHES, validatePatchRegistry } from "../patches/index.js";
import { resolveConfig, type ResolvedConfig } from "../shared/config.js";
import { getDefaultEnabled } from "../shared/patch.js";
import { loadConfig, subscribeConfig } from "../shared/storage.js";
import { createPatchContext } from "./patch-context.js";

interface ActivePatch {
    fingerprint: string;
    dispose: () => void;
}

const activePatches = new Map<string, ActivePatch>();

function getFingerprint(state: { enabled: boolean; settings: unknown }): string {
    return JSON.stringify({
        enabled: state.enabled,
        settings: state.settings,
    });
}

/**
 * 有効なパッチと現在動いているパッチを比較し、
 * 新しく有効になったものだけを適用、無効になったものを解除します。
 */
function syncPatches(config: ResolvedConfig): void {
    for (const patch of PATCHES) {
        const state = config[patch.id] ?? {
            enabled: getDefaultEnabled(patch),
            settings: {},
        };
        const fingerprint = getFingerprint(state);
        const running = activePatches.get(patch.id);

        if (running?.fingerprint === fingerprint) {
            continue;
        }

        running?.dispose();
        activePatches.delete(patch.id);

        if (!state.enabled) {
            continue;
        }

        try {
            const controller = new AbortController();
            const context = createPatchContext(
                patch.id,
                state.settings,
                controller.signal
            );
            const cleanup = patch.apply(context);

            activePatches.set(patch.id, {
                fingerprint,
                dispose: () => {
                    controller.abort();
                    try {
                        cleanup?.();
                    } catch (error) {
                        console.error(
                            `[XPatcher] ${patch.id} のクリーンアップに失敗しました`,
                            error
                        );
                    }
                },
            });
        } catch (error) {
            console.error(`[XPatcher] ${patch.id} の適用に失敗しました`, error);
        }
    }
}

async function init(): Promise<void> {
    validatePatchRegistry();

    try {
        syncPatches(await loadConfig());
    } catch (error) {
        console.error("[XPatcher] 設定の読み込みに失敗しました", error);
        syncPatches(resolveConfig(undefined));
    }

    subscribeConfig((config) => {
        syncPatches(config);
    });
}

void init();
