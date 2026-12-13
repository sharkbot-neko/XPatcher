import type { PatchContext, PatchSettings } from "../shared/patch.js";
import { getTweets } from "./lib/tweet.js";

/**
 * パッチに渡すコンテキストを生成します。
 * addStyle / observe などのヘルパーは、signal の abort 時に自動で解除されます。
 */
export function createPatchContext(
    patchId: string,
    settings: PatchSettings,
    signal: AbortSignal
): PatchContext {
    const log = (message: string, ...args: unknown[]) => {
        console.debug(`[XPatcher:${patchId}] ${message}`, ...args);
    };

    const observe = (callback: () => void): (() => void) => {
        const target = document.body ?? document.documentElement;
        let scheduled = false;
        let timer: number | undefined;

        const run = () => {
            scheduled = false;
            timer = undefined;
            if (signal.aborted) {
                return;
            }

            try {
                callback();
            } catch (error) {
                console.error(`[XPatcher:${patchId}] observe callback failed`, error);
            }
        };

        const schedule = () => {
            if (scheduled || signal.aborted) {
                return;
            }
            scheduled = true;
            // rAF は非表示タブで止まってしまうため、setTimeout で間引く
            timer = window.setTimeout(run, 50);
        };

        const observer = new MutationObserver(schedule);
        observer.observe(target, { childList: true, subtree: true });

        // 初回はすぐに適用する（バックグラウンドタブでも動作させる）
        if (!signal.aborted) {
            run();
        }

        const onVisibilityChange = () => {
            if (!document.hidden) {
                schedule();
            }
        };
        document.addEventListener("visibilitychange", onVisibilityChange);

        const dispose = () => {
            observer.disconnect();
            document.removeEventListener("visibilitychange", onVisibilityChange);
            if (timer !== undefined) {
                window.clearTimeout(timer);
            }
            scheduled = false;
        };

        signal.addEventListener("abort", dispose, { once: true });
        return dispose;
    };

    const addStyle = (css: string): (() => void) => {
        const style = document.createElement("style");
        style.setAttribute("data-xpatcher-patch", patchId);
        style.textContent = css;
        (document.head ?? document.documentElement).append(style);

        const dispose = () => style.remove();
        signal.addEventListener("abort", dispose, { once: true });
        return dispose;
    };

    const waitForSelector = <T extends Element = Element>(
        selector: string,
        timeoutMs = 15_000
    ): Promise<T | null> => {
        const existing = document.querySelector<T>(selector);
        if (existing) {
            return Promise.resolve(existing);
        }

        if (signal.aborted) {
            return Promise.resolve(null);
        }

        return new Promise<T | null>((resolve) => {
            let timer: number | undefined;

            const finish = (value: T | null) => {
                observer.disconnect();
                if (timer !== undefined) {
                    window.clearTimeout(timer);
                }
                signal.removeEventListener("abort", onAbort);
                resolve(value);
            };

            const onAbort = () => finish(null);

            const observer = new MutationObserver(() => {
                const element = document.querySelector<T>(selector);
                if (element) {
                    finish(element);
                }
            });

            observer.observe(document.documentElement, {
                childList: true,
                subtree: true,
            });
            signal.addEventListener("abort", onAbort, { once: true });

            if (timeoutMs > 0) {
                timer = window.setTimeout(() => finish(null), timeoutMs);
            }
        });
    };

    return {
        patchId,
        settings,
        signal,
        log,
        observe,
        addStyle,
        waitForSelector,
        getTweets,
    };
}
