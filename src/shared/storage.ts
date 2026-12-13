import { resolveConfig, type ResolvedConfig } from "./config.js";
import { isRecord, isSettingValue } from "./guards.js";
import type { SettingValue } from "./patch.js";

const STORAGE_KEY = "xpatcher:config:v1";

interface RawPatchState {
    enabled?: boolean;
    settings?: Record<string, SettingValue>;
}

interface RawConfig {
    version: 1;
    patches: Record<string, RawPatchState>;
}

interface StorageAdapter {
    get(): Promise<unknown>;
    set(value: unknown): Promise<void>;
    subscribe(listener: (value: unknown) => void): () => void;
}

/**
 * chrome.storage.sync を使います。
 * 拡張機能の外（プレビューなど）で開いた場合は localStorage にフォールバックします。
 */
function createStorageAdapter(): StorageAdapter {
    if (typeof chrome !== "undefined" && chrome.storage?.sync) {
        const area = chrome.storage.sync;

        return {
            async get() {
                const items = await area.get(STORAGE_KEY);
                return items[STORAGE_KEY];
            },
            async set(value) {
                await area.set({ [STORAGE_KEY]: value });
            },
            subscribe(listener) {
                const onChanged = (
                    changes: Record<string, chrome.storage.StorageChange>,
                    areaName: string
                ) => {
                    if (areaName !== "sync") {
                        return;
                    }

                    const change = changes[STORAGE_KEY];
                    if (change) {
                        listener(change.newValue);
                    }
                };

                chrome.storage.onChanged.addListener(onChanged);
                return () => chrome.storage.onChanged.removeListener(onChanged);
            },
        };
    }

    return createLocalStorageAdapter();
}

function createLocalStorageAdapter(): StorageAdapter {
    let memory: unknown;

    const read = (): unknown => {
        try {
            const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
            return raw ? JSON.parse(raw) : memory;
        } catch {
            return memory;
        }
    };

    return {
        async get() {
            return read();
        },
        async set(value) {
            memory = value;
            try {
                globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(value));
            } catch {
                // localStorage が使えない環境でもメモリ上では動作させる
            }
        },
        subscribe() {
            return () => {
                // localStorage フォールバックでは外部変更を監視しない
            };
        },
    };
}

const storage = createStorageAdapter();

/** 現在の設定を読み込みます（初期値で補完済み）。 */
export async function loadConfig(): Promise<ResolvedConfig> {
    return resolveConfig(await storage.get());
}

/** 設定の変更を購読します。返り値の関数で解除できます。 */
export function subscribeConfig(
    listener: (config: ResolvedConfig) => void
): () => void {
    return storage.subscribe((value) => listener(resolveConfig(value)));
}

// 同じコンテキスト内からの書き込みが競合しないように直列化する
let writeQueue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = writeQueue.then(task, task);
    writeQueue = result.then(
        () => undefined,
        () => undefined
    );
    return result;
}

async function readRawConfig(): Promise<RawConfig> {
    const value = await storage.get();
    const patches: Record<string, RawPatchState> = {};

    if (isRecord(value) && isRecord(value["patches"])) {
        for (const [id, entry] of Object.entries(value["patches"])) {
            if (!isRecord(entry)) {
                continue;
            }

            const state: RawPatchState = {};

            if (typeof entry["enabled"] === "boolean") {
                state.enabled = entry["enabled"];
            }

            if (isRecord(entry["settings"])) {
                const settings: Record<string, SettingValue> = {};
                for (const [key, setting] of Object.entries(entry["settings"])) {
                    if (isSettingValue(setting)) {
                        settings[key] = setting;
                    }
                }
                state.settings = settings;
            }

            patches[id] = state;
        }
    }

    return { version: 1, patches };
}

async function writeRawConfig(config: RawConfig): Promise<void> {
    await storage.set(config);
}

/** パッチの有効・無効を保存します。 */
export function setPatchEnabled(patchId: string, enabled: boolean): Promise<void> {
    return enqueue(async () => {
        const raw = await readRawConfig();
        const current = raw.patches[patchId] ?? {};
        raw.patches[patchId] = { ...current, enabled };
        await writeRawConfig(raw);
    });
}

/** パッチの設定を 1 項目だけ保存します。 */
export function setPatchSetting(
    patchId: string,
    key: string,
    value: SettingValue
): Promise<void> {
    return enqueue(async () => {
        const raw = await readRawConfig();
        const current = raw.patches[patchId] ?? {};
        raw.patches[patchId] = {
            ...current,
            settings: { ...(current.settings ?? {}), [key]: value },
        };
        await writeRawConfig(raw);
    });
}

/** パッチの設定を初期値に戻します（有効・無効の状態は維持します）。 */
export function resetPatchSettings(patchId: string): Promise<void> {
    return enqueue(async () => {
        const raw = await readRawConfig();
        const current = raw.patches[patchId] ?? {};
        delete current.settings;
        raw.patches[patchId] = current;
        await writeRawConfig(raw);
    });
}
