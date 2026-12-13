import { PATCHES, getPatch, validatePatchRegistry } from "../patches/index.js";
import {
    getCategoriesInUse,
    getCategory,
    type PatchCategory,
} from "../shared/categories.js";
import { resolveConfig, type ResolvedConfig } from "../shared/config.js";
import {
    getDefaultEnabled,
    getDefaultSettings,
    type NumberSetting,
    type PatchDefinition,
    type SettingDefinition,
    type SettingValue,
} from "../shared/patch.js";
import {
    loadConfig,
    resetPatchSettings,
    setPatchEnabled,
    setPatchSetting,
} from "../shared/storage.js";

const CATEGORY_STORAGE_KEY = "xpatcher:popup-category";
const SAVE_DELAY_MS = 400;

interface PopupState {
    config: ResolvedConfig;
    categoryId: string;
    detailPatchId: string | null;
}

const state: PopupState = {
    config: {},
    categoryId: "",
    detailPatchId: null,
};

interface PendingWrite {
    timer: number;
    patchId: string;
    key: string;
    value: SettingValue;
}

const pendingWrites = new Map<string, PendingWrite>();

type EventHandlers = {
    [K in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[K]) => void;
};

interface ElementOptions {
    className?: string;
    text?: string;
    attrs?: Record<string, string>;
    on?: EventHandlers;
    children?: Array<Node | string | null | undefined | false>;
}

function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    options: ElementOptions = {}
): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);

    if (options.className) {
        node.className = options.className;
    }

    if (options.text !== undefined) {
        node.textContent = options.text;
    }

    if (options.attrs) {
        for (const [name, value] of Object.entries(options.attrs)) {
            node.setAttribute(name, value);
        }
    }

    if (options.on) {
        for (const [name, handler] of Object.entries(options.on)) {
            if (handler) {
                node.addEventListener(name, handler as EventListener);
            }
        }
    }

    for (const child of options.children ?? []) {
        if (child === null || child === undefined || child === false) {
            continue;
        }
        node.append(child);
    }

    return node;
}

function mustGet<T extends Element>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) {
        throw new Error(`ポップアップの要素が見つかりません: ${selector}`);
    }
    return element;
}

const categoryNav = mustGet<HTMLElement>("#category-nav");
const summary = mustGet<HTMLElement>("#enabled-summary");
const content = mustGet<HTMLElement>("#content");
const listView = mustGet<HTMLElement>("#view-list");
const detailView = mustGet<HTMLElement>("#view-detail");
const categoryTitle = mustGet<HTMLElement>("#category-title");
const categoryDescription = mustGet<HTMLElement>("#category-description");
const patchList = mustGet<HTMLElement>("#patch-list");
const toastElement = mustGet<HTMLElement>("#toast");

const ICONS: Record<string, string> = {
    timeline:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h9"/></svg>',
    appearance:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 0 18h1.1a2.9 2.9 0 0 0 0-5.8h-.5a1.8 1.8 0 0 1 0-3.6h2.3A6.1 6.1 0 0 0 21 5.5C21 4 16.7 3 12 3Z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15.5" cy="8.5" r="1"/></svg>',
    media:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m21 15-4.5-4.5L9 18"/></svg>',
    utility:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
    privacy:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v5c0 4.4 2.9 8.4 7 9.8 4.1-1.4 7-5.4 7-9.8V6l-7-3Z"/><path d="m9.5 12 1.8 1.8 3.2-3.6"/></svg>',
    other: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
};

const CHEVRON_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>';

const ARROW_LEFT_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>';

const SPARKLE_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4"/><path d="M12 17v4"/><path d="M3 12h4"/><path d="M17 12h4"/><path d="m5.6 5.6 2.8 2.8"/><path d="m15.6 15.6 2.8 2.8"/><path d="m18.4 5.6-2.8 2.8"/><path d="m8.4 15.6-2.8 2.8"/></svg>';

function icon(markup: string, className: string): HTMLSpanElement {
    const span = el("span", { className, attrs: { "aria-hidden": "true" } });
    span.innerHTML = markup;
    return span;
}

function categoryIcon(categoryId: string): HTMLSpanElement {
    return icon(ICONS[categoryId] ?? ICONS["other"] ?? "", "category-icon");
}

/* ---------- 初期化 ---------- */

async function main(): Promise<void> {
    validatePatchRegistry();

    try {
        state.config = await loadConfig();
    } catch (error) {
        console.error("[XPatcher] 設定の読み込みに失敗しました", error);
        state.config = resolveConfig(undefined);
        showToast("設定を読み込めませんでした", "error");
    }

    const categories = getVisibleCategories();
    const storedCategory = readStoredCategory();
    const initialCategory =
        categories.find((category) => category.id === storedCategory) ??
        categories[0];

    state.categoryId = initialCategory?.id ?? "";
    render();

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && state.detailPatchId) {
            closeDetail();
        }
    });

    window.addEventListener("pagehide", flushPendingWrites);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
            flushPendingWrites();
        }
    });
}

function getVisibleCategories(): PatchCategory[] {
    return getCategoriesInUse(PATCHES.map((patch) => patch.category));
}

function readStoredCategory(): string | null {
    try {
        return localStorage.getItem(CATEGORY_STORAGE_KEY);
    } catch {
        return null;
    }
}

function storeCategory(categoryId: string): void {
    try {
        localStorage.setItem(CATEGORY_STORAGE_KEY, categoryId);
    } catch {
        // 保存できなくても致命的ではない
    }
}

/* ---------- 描画 ---------- */

function render(): void {
    renderCategoryNav();
    renderSummary();

    if (state.detailPatchId) {
        renderDetail();
    } else {
        renderList();
    }
}

function renderSummary(): void {
    const total = PATCHES.length;
    const enabled = PATCHES.filter((patch) => isPatchEnabled(patch.id)).length;

    summary.textContent =
        total === 0
            ? "パッチが登録されていません"
            : `${enabled} / ${total} 個のパッチが有効`;
}

function renderCategoryNav(): void {
    categoryNav.replaceChildren();

    for (const category of getVisibleCategories()) {
        const patches = PATCHES.filter((patch) => patch.category === category.id);
        const enabledCount = patches.filter((patch) => isPatchEnabled(patch.id)).length;

        const button = el("button", {
            className: "category-btn",
            attrs: {
                type: "button",
                title: category.description,
            },
        });

        if (category.id === state.categoryId) {
            button.setAttribute("aria-current", "true");
        }
        if (enabledCount > 0) {
            button.classList.add("has-enabled");
        }

        button.append(
            categoryIcon(category.id),
            el("span", { className: "category-label", text: category.name }),
            el("span", {
                className: "category-count",
                text: String(patches.length),
            })
        );

        button.addEventListener("click", () => selectCategory(category.id));
        categoryNav.append(button);
    }
}

function renderList(): void {
    listView.hidden = false;
    detailView.hidden = true;

    const category = getCategory(state.categoryId);
    const patches = PATCHES.filter(
        (patch) => patch.category === state.categoryId
    );

    categoryTitle.textContent = category?.name ?? "パッチ一覧";
    categoryDescription.textContent =
        category?.description ?? "パッチがまだ登録されていません。";
    patchList.replaceChildren();

    if (patches.length === 0) {
        patchList.append(
            createEmptyState(
                PATCHES.length === 0
                    ? "パッチが登録されていません"
                    : "このカテゴリにはパッチがありません",
                "src/patches/index.ts にパッチを追加すると、ここに表示されます。"
            )
        );
        return;
    }

    for (const patch of patches) {
        patchList.append(createPatchCard(patch));
    }
}

function createEmptyState(title: string, hint: string): HTMLDivElement {
    return el("div", {
        className: "empty-state",
        children: [
            icon(SPARKLE_ICON, "empty-state-icon"),
            el("p", { text: title }),
            el("small", { text: hint }),
        ],
    });
}

function createPatchCard(patch: PatchDefinition): HTMLElement {
    const settingCount = patch.settings?.length ?? 0;

    const openButton = el("button", {
        className: "patch-open",
        attrs: { type: "button" },
        children: [
            document.createTextNode(settingCount > 0 ? "設定を開く" : "詳細を見る"),
            icon(CHEVRON_ICON, "patch-open-icon"),
        ],
    });
    openButton.addEventListener("click", () => openDetail(patch.id));

    const toggle = createSwitch({
        checked: isPatchEnabled(patch.id),
        label: `${patch.name}を有効にする`,
        patchId: patch.id,
        onChange: (checked) => {
            void applyEnabled(patch, checked);
        },
    });

    return el("article", {
        className: "patch-card",
        children: [
            el("div", {
                className: "patch-card-top",
                children: [
                    el("div", {
                        className: "patch-card-info",
                        children: [
                            el("h3", { className: "patch-name", text: patch.name }),
                            el("p", {
                                className: "patch-desc",
                                text: patch.description,
                            }),
                        ],
                    }),
                    toggle,
                ],
            }),
            el("div", {
                className: "patch-card-footer",
                children: [
                    el("span", {
                        className: "patch-meta",
                        text:
                            settingCount > 0
                                ? `設定 ${settingCount} 件`
                                : "設定なし",
                    }),
                    openButton,
                ],
            }),
        ],
    });
}

/* ---------- 設定画面 ---------- */

function renderDetail(): void {
    const patch = state.detailPatchId ? getPatch(state.detailPatchId) : undefined;

    if (!patch) {
        state.detailPatchId = null;
        renderList();
        return;
    }

    listView.hidden = true;
    detailView.hidden = false;
    detailView.replaceChildren();

    const enabled = isPatchEnabled(patch.id);
    const category = getCategory(patch.category);

    const backButton = el("button", {
        className: "back-btn",
        attrs: { type: "button" },
        children: [
            icon(ARROW_LEFT_ICON, "back-icon"),
            document.createTextNode(
                category ? `${category.name}に戻る` : "一覧に戻る"
            ),
        ],
    });
    backButton.addEventListener("click", closeDetail);

    const statusDot = el("span", { className: "status-dot" });
    statusDot.dataset["statusDot"] = patch.id;
    if (enabled) {
        statusDot.classList.add("is-on");
    }

    const statusText = el("span", {
        className: "status-text",
        text: enabled ? "有効" : "無効",
    });
    statusText.dataset["statusLabel"] = patch.id;

    const hero = el("div", {
        className: "detail-hero",
        children: [
            el("div", {
                className: "detail-hero-top",
                children: [
                    el("div", {
                        className: "detail-hero-info",
                        children: [
                            category
                                ? el("span", {
                                      className: "category-chip",
                                      text: category.name,
                                  })
                                : null,
                            el("h2", { text: patch.name }),
                            el("p", {
                                className: "detail-desc",
                                text: patch.description,
                            }),
                        ],
                    }),
                    createSwitch({
                        checked: enabled,
                        label: `${patch.name}を有効にする`,
                        patchId: patch.id,
                        onChange: (checked) => {
                            void applyEnabled(patch, checked);
                        },
                    }),
                ],
            }),
            el("div", {
                className: "detail-status",
                children: [
                    statusDot,
                    statusText,
                    el("span", {
                        text: "・X 上にすぐ反映されます",
                    }),
                ],
            }),
        ],
    });

    const settingsSection = createSettingsSection(patch);

    detailView.append(
        backButton,
        hero,
        settingsSection,
        el("p", {
            className: "detail-note",
            text: "設定は自動で保存され、Google アカウントに同期されます。",
        })
    );
}

function createSettingsSection(patch: PatchDefinition): HTMLElement {
    const settings = patch.settings ?? [];
    const section = el("section", { className: "settings-section" });

    const heading = el("h3", { className: "settings-heading" });
    heading.append(
        document.createTextNode("設定"),
        el("span", { text: "変更は自動保存" })
    );
    section.append(heading);

    if (settings.length === 0) {
        section.append(
            el("p", {
                className: "empty-settings",
                text: "このパッチに設定項目はありません。",
            })
        );
        return section;
    }

    const list = el("div", { className: "setting-list" });
    for (const definition of settings) {
        list.append(createSettingRow(patch, definition));
    }
    section.append(list);

    const resetButton = el("button", {
        className: "reset-btn",
        text: "設定を初期値に戻す",
        attrs: { type: "button" },
    });
    resetButton.addEventListener("click", () => {
        void resetSettings(patch);
    });

    section.append(
        el("div", {
            className: "reset-row",
            children: [resetButton],
        })
    );

    return section;
}

function createSettingRow(
    patch: PatchDefinition,
    definition: SettingDefinition
): HTMLElement {
    const value =
        state.config[patch.id]?.settings[definition.key] ?? definition.default;

    const info = el("div", {
        className: "setting-info",
        children: [
            el("div", { className: "setting-label", text: definition.label }),
            definition.description
                ? el("p", {
                      className: "setting-desc",
                      text: definition.description,
                  })
                : null,
        ],
    });

    const control = el("div", {
        className: "setting-control",
        children: [createSettingControl(patch, definition, value)],
    });

    const stacked =
        definition.type === "text" || definition.type === "select";

    return el("div", {
        className: stacked ? "setting-row is-stacked" : "setting-row",
        children: [info, control],
    });
}

function createSettingControl(
    patch: PatchDefinition,
    definition: SettingDefinition,
    value: SettingValue
): HTMLElement {
    switch (definition.type) {
        case "boolean":
            return createSwitch({
                checked: value === true,
                label: definition.label,
                onChange: (checked) => {
                    setLocalSetting(patch.id, definition.key, checked);
                    persistNow(patch.id, definition.key, checked);
                },
            });

        case "select": {
            const select = el("select", {
                className: "control-select",
                attrs: { "aria-label": definition.label },
            });

            for (const option of definition.options) {
                const optionElement = document.createElement("option");
                optionElement.value = option.value;
                optionElement.textContent = option.label;
                optionElement.selected = option.value === String(value);
                select.append(optionElement);
            }

            select.value = String(value);
            select.addEventListener("change", () => {
                setLocalSetting(patch.id, definition.key, select.value);
                persistNow(patch.id, definition.key, select.value);
            });

            return select;
        }

        case "number": {
            const input = el("input", {
                className: "control-input control-number",
                attrs: {
                    type: "number",
                    "aria-label": definition.label,
                },
            });

            if (definition.min !== undefined) {
                input.min = String(definition.min);
            }
            if (definition.max !== undefined) {
                input.max = String(definition.max);
            }
            input.step = String(definition.step ?? 1);
            input.value = String(value);

            input.addEventListener("input", () => {
                const num = Number(input.value);
                if (input.value.trim() !== "" && Number.isFinite(num)) {
                    setLocalSetting(patch.id, definition.key, num);
                    schedulePersist(patch.id, definition.key, num);
                }
            });

            input.addEventListener("change", () => {
                const num = Number(input.value);
                const next = normalizeNumber(definition, num);
                input.value = String(next);
                setLocalSetting(patch.id, definition.key, next);
                persistNow(patch.id, definition.key, next);
            });

            const wrapper = el("div", {
                className: "number-field",
                children: [input],
            });

            if (definition.unit) {
                wrapper.append(
                    el("span", { className: "control-unit", text: definition.unit })
                );
            }

            return wrapper;
        }

        case "text": {
            const input = definition.multiline
                ? el("textarea", {
                      className: "control-textarea",
                      attrs: { "aria-label": definition.label },
                  })
                : el("input", {
                      className: "control-input",
                      attrs: {
                          type: "text",
                          "aria-label": definition.label,
                      },
                  });

            input.value = String(value);

            if (definition.placeholder) {
                input.placeholder = definition.placeholder;
            }
            if (definition.maxLength !== undefined) {
                input.maxLength = definition.maxLength;
            }

            input.addEventListener("input", () => {
                setLocalSetting(patch.id, definition.key, input.value);
                schedulePersist(patch.id, definition.key, input.value);
            });

            input.addEventListener("change", () => {
                setLocalSetting(patch.id, definition.key, input.value);
                persistNow(patch.id, definition.key, input.value);
            });

            return input;
        }
    }
}

function normalizeNumber(
    definition: NumberSetting,
    value: number
): number {
    if (!Number.isFinite(value)) {
        return definition.default;
    }

    const min = definition.min ?? Number.NEGATIVE_INFINITY;
    const max = definition.max ?? Number.POSITIVE_INFINITY;
    return Math.min(Math.max(value, min), max);
}

function createSwitch(options: {
    checked: boolean;
    label: string;
    onChange: (checked: boolean) => void;
    patchId?: string;
}): HTMLLabelElement {
    const input = el("input", {
        attrs: {
            type: "checkbox",
            role: "switch",
            "aria-label": options.label,
        },
    });

    input.checked = options.checked;
    if (options.patchId) {
        input.dataset["patchToggle"] = options.patchId;
    }

    input.addEventListener("change", () => {
        options.onChange(input.checked);
    });

    const label = el("label", {
        className: "switch",
        children: [
            input,
            el("span", {
                className: "switch-track",
                attrs: { "aria-hidden": "true" },
            }),
        ],
    });

    return label;
}

/* ---------- 操作 ---------- */

function isPatchEnabled(patchId: string): boolean {
    return state.config[patchId]?.enabled ?? false;
}

function selectCategory(categoryId: string): void {
    state.categoryId = categoryId;
    state.detailPatchId = null;
    storeCategory(categoryId);
    render();
    content.scrollTop = 0;
}

function openDetail(patchId: string): void {
    state.detailPatchId = patchId;
    renderDetail();
    content.scrollTop = 0;
}

function closeDetail(): void {
    state.detailPatchId = null;
    renderList();
    content.scrollTop = 0;
}

async function applyEnabled(
    patch: PatchDefinition,
    enabled: boolean
): Promise<void> {
    const previous = isPatchEnabled(patch.id);
    if (previous === enabled) {
        return;
    }

    setLocalEnabled(patch.id, enabled);
    refreshStatus();

    try {
        await setPatchEnabled(patch.id, enabled);
    } catch (error) {
        console.error("[XPatcher] 有効状態を保存できませんでした", error);
        setLocalEnabled(patch.id, previous);
        refreshStatus();
        showToast("保存に失敗しました", "error");
    }
}

function setLocalEnabled(patchId: string, enabled: boolean): void {
    const current = state.config[patchId];
    const patch = getPatch(patchId);
    if (!current || !patch) {
        return;
    }

    current.enabled = enabled;
    if (!current.settings) {
        current.settings = getDefaultSettings(patch);
    }
}

function setLocalSetting(
    patchId: string,
    key: string,
    value: SettingValue
): void {
    const current = state.config[patchId];
    if (!current) {
        return;
    }

    current.settings[key] = value;
}

function refreshStatus(): void {
    renderSummary();
    renderCategoryNav();

    for (const input of document.querySelectorAll<HTMLInputElement>(
        "input[data-patch-toggle]"
    )) {
        const patchId = input.dataset["patchToggle"];
        if (patchId) {
            input.checked = isPatchEnabled(patchId);
        }
    }

    for (const dot of document.querySelectorAll<HTMLElement>(
        "[data-status-dot]"
    )) {
        const patchId = dot.dataset["statusDot"];
        if (patchId) {
            dot.classList.toggle("is-on", isPatchEnabled(patchId));
        }
    }

    for (const label of document.querySelectorAll<HTMLElement>(
        "[data-status-label]"
    )) {
        const patchId = label.dataset["statusLabel"];
        if (patchId) {
            label.textContent = isPatchEnabled(patchId) ? "有効" : "無効";
        }
    }
}

async function resetSettings(patch: PatchDefinition): Promise<void> {
    try {
        await resetPatchSettings(patch.id);
    } catch (error) {
        console.error("[XPatcher] 設定をリセットできませんでした", error);
        showToast("設定をリセットできませんでした", "error");
        return;
    }

    const current = state.config[patch.id];
    if (current) {
        current.settings = getDefaultSettings(patch);
    }

    if (state.detailPatchId === patch.id) {
        renderDetail();
    }

    showToast("設定を初期値に戻しました");
}

/* ---------- 設定の保存 ---------- */

function writeKey(patchId: string, key: string): string {
    return `${patchId}::${key}`;
}

function schedulePersist(
    patchId: string,
    key: string,
    value: SettingValue
): void {
    const id = writeKey(patchId, key);
    const existing = pendingWrites.get(id);
    if (existing) {
        window.clearTimeout(existing.timer);
    }

    const timer = window.setTimeout(() => {
        pendingWrites.delete(id);
        void persistSetting(patchId, key, value);
    }, SAVE_DELAY_MS);

    pendingWrites.set(id, { timer, patchId, key, value });
}

function persistNow(
    patchId: string,
    key: string,
    value: SettingValue
): void {
    const id = writeKey(patchId, key);
    const existing = pendingWrites.get(id);
    if (existing) {
        window.clearTimeout(existing.timer);
        pendingWrites.delete(id);
    }

    void persistSetting(patchId, key, value);
}

async function persistSetting(
    patchId: string,
    key: string,
    value: SettingValue
): Promise<void> {
    try {
        await setPatchSetting(patchId, key, value);
    } catch (error) {
        console.error("[XPatcher] 設定を保存できませんでした", error);
        showToast("設定を保存できませんでした", "error");
    }
}

function flushPendingWrites(): void {
    for (const write of pendingWrites.values()) {
        window.clearTimeout(write.timer);
        void setPatchSetting(write.patchId, write.key, write.value).catch(
            (error) => {
                console.error("[XPatcher] 設定を保存できませんでした", error);
            }
        );
    }
    pendingWrites.clear();
}

/* ---------- トースト ---------- */

let toastTimer: number | undefined;

function showToast(message: string, kind: "ok" | "error" = "ok"): void {
    toastElement.textContent = message;
    toastElement.className = kind === "error" ? "toast toast-error" : "toast";
    toastElement.hidden = false;

    if (toastTimer !== undefined) {
        window.clearTimeout(toastTimer);
    }

    toastTimer = window.setTimeout(() => {
        toastElement.hidden = true;
        toastTimer = undefined;
    }, 2200);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
        void main();
    });
} else {
    void main();
}
