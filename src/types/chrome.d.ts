// chrome.storage など、拡張機能 API の最小限の型定義です。
// @types/chrome を追加する場合はこのファイルを削除してください。

declare namespace chrome {
    namespace storage {
        interface StorageChange {
            oldValue?: unknown;
            newValue?: unknown;
        }

        interface StorageArea {
            get(
                keys?: string | string[] | Record<string, unknown> | null
            ): Promise<Record<string, unknown>>;
            set(items: Record<string, unknown>): Promise<void>;
            remove(keys: string | string[]): Promise<void>;
            clear(): Promise<void>;
        }

        interface StorageChangedEvent {
            addListener(
                callback: (
                    changes: Record<string, StorageChange>,
                    areaName: string
                ) => void
            ): void;
            removeListener(
                callback: (
                    changes: Record<string, StorageChange>,
                    areaName: string
                ) => void
            ): void;
        }

        const local: StorageArea;
        const sync: StorageArea;
        const onChanged: StorageChangedEvent;
    }
}
