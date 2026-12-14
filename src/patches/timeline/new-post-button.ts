import { addTweetButton, removeTweetButtons } from "../../content/lib/tweet.js";
import type { Tweet } from "../../content/types/tweet.js";
import type { PatchDefinition } from "../../shared/patch.js";

const COPY_ICON = `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
        <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"></path>
    </svg>
`;

const CLIENT_EDIT_ICON = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/></svg>
`;

const MENU_ICON = `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
        <circle cx="5" cy="12" r="2"></circle>
        <circle cx="12" cy="12" r="2"></circle>
        <circle cx="19" cy="12" r="2"></circle>
    </svg>
`;

interface TweetAction {
    id: string;
    label: string;
    title: string;
    icon: string;
    onClick(tweet: Tweet, event: MouseEvent): void | Promise<void>;
}

interface OpenMenu {
    trigger: HTMLElement;
    menu: HTMLElement;
    detach(): void;
}

export const newPostButtonPatch: PatchDefinition = {
    id: "timeline.new-post-button",
    name: "ツイートにボタンを追加する",
    description:
        "すべてのツイートに新しいボタンを追加します。",
    category: "timeline",
    defaultEnabled: false,
    settings: [
        {
            key: "copy-button",
            type: "boolean",
            label: "テキストをコピーするボタンを追加",
            description: "テキストをコピーするボタンを追加します。",
            default: false
        },
        {
            key: "client-edit-button",
            type: "boolean",
            label: "自分側だけで編集するボタンを追加",
            description: "自分側だけで編集するボタンを追加します。",
            default: false
        },
        {
            key: "group-buttons",
            type: "boolean",
            label: "複数のボタンを 1 つにまとめる",
            description:
                "追加するボタンが 2 つ以上あるとき、1 つのメニューボタンにまとめて表示します。",
            default: false
        }
    ],
    apply({ settings, observe, addStyle, getTweets }) {
        const copyButton = settings["copy-button"] === true;
        const clientEditButton = settings["client-edit-button"] === true;
        if (!copyButton && !clientEditButton) {
            return;
        }

        const actions: TweetAction[] = [];

        if (copyButton) {
            actions.push({
                id: "copy",
                label: "テキストをコピー",
                title: "テキストをコピー",
                icon: COPY_ICON,
                onClick: async (tweet) => {
                    const text = tweet.text ?? "";
                    if (!text) {
                        return;
                    }

                    try {
                        await navigator.clipboard.writeText(text);

                        if (tweet.textElement) {
                            tweet.textElement.textContent = "✅コピーしました。"

                            setTimeout(() => {
                                if (tweet.textElement) {
                                    tweet.textElement.textContent = text;
                                }
                            }, 2000)
                        }
                    } catch (error) {
                        console.error(
                            "[XPatcher:timeline.new-post-button] コピーに失敗しました",
                            error
                        );
                    }
                },
            });
        }

        if (clientEditButton) {
            actions.push({
                id: "client-edit-tweet",
                label: "クライアント側で編集",
                title: "クライアント側で編集",
                icon: CLIENT_EDIT_ICON,
                onClick: async (tweet) => {
                    try {
                        if (tweet.textElement) {
                            const text = prompt("編集するテキストを入力: ", tweet.text)
                            if (!text) return;
                            tweet.textElement.textContent = text;
                        }
                    } catch (error) {
                        console.error(
                            "[XPatcher:timeline.new-post-button] 編集に失敗しました",
                            error
                        );
                    }
                },
            });
        }

        // ボタンが 1 つだけのときはまとめず、そのまま表示する。
        const groupButtons = settings["group-buttons"] === true && actions.length > 1;

        addStyle(`
            .xpatcher-tweet-button-wrapper {
                display: flex;
                flex-direction: row;
                flex-shrink: 0;
                align-items: center;
                justify-content: flex-start;
                box-sizing: border-box;
            }
            .xpatcher-tweet-button {
                display: flex;
                flex: 0 0 auto;
                flex-shrink: 0;
                align-items: center;
                justify-content: center;
                box-sizing: border-box;
                width: 34.75px;
                height: 34.75px;
                min-width: 34.75px;
                min-height: 34.75px;
                padding: 0;
                border: 0;
                border-radius: 9999px;
                background: transparent;
                color: rgb(113, 118, 123);
                cursor: pointer;
                transition: background-color 0.2s, color 0.2s;
            }
            .xpatcher-tweet-button:hover {
                background-color: rgba(29, 155, 240, 0.1);
                color: rgb(29, 155, 240);
            }
            .xpatcher-tweet-button:focus-visible {
                outline: 2px solid rgb(29, 155, 240);
                outline-offset: 1px;
            }
            .xpatcher-tweet-button svg {
                width: 18.75px;
                height: 18.75px;
            }
            .xpatcher-tweet-button[data-copied="true"] {
                color: rgb(0, 186, 124);
            }
            .xpatcher-tweet-menu {
                position: fixed;
                z-index: 2147483647;
                display: flex;
                flex-direction: column;
                min-width: 200px;
                max-width: 280px;
                padding: 4px;
                margin: 0;
                border-radius: 16px;
                background: rgb(0, 0, 0);
                box-shadow: rgba(255, 255, 255, 0.2) 0 0 0 1px, rgba(0, 0, 0, 0.5) 0 8px 24px;
                color: rgb(231, 233, 234);
                font-size: 15px;
                line-height: 20px;
            }
            .xpatcher-tweet-menu-item {
                display: flex;
                align-items: center;
                gap: 12px;
                box-sizing: border-box;
                width: 100%;
                padding: 10px 12px;
                border: 0;
                border-radius: 12px;
                background: transparent;
                color: inherit;
                font: inherit;
                text-align: left;
                cursor: pointer;
            }
            .xpatcher-tweet-menu-item:hover {
                background: rgba(255, 255, 255, 0.1);
            }
            .xpatcher-tweet-menu-item:focus-visible {
                outline: 2px solid rgb(29, 155, 240);
                outline-offset: -2px;
            }
            .xpatcher-tweet-menu-item svg {
                display: block;
                width: 18.75px;
                height: 18.75px;
                flex: 0 0 auto;
            }
        `);

        let openMenu: OpenMenu | null = null;

        const closeMenu = () => {
            if (!openMenu) {
                return;
            }

            const menu = openMenu;
            openMenu = null;
            menu.detach();
            menu.menu.remove();
        };

        const createMenu = (tweet: Tweet) => {
            const menu = document.createElement("div");
            menu.className = "xpatcher-tweet-menu";
            menu.setAttribute("role", "menu");

            for (const action of actions) {
                const item = document.createElement("button");
                item.type = "button";
                item.className = "xpatcher-tweet-menu-item";
                item.setAttribute("role", "menuitem");
                item.title = action.title;

                const icon = document.createElement("span");
                // 呼び出し側が渡す静的な SVG マークアップのみを想定しています。
                icon.innerHTML = action.icon;

                const label = document.createElement("span");
                label.textContent = action.label;

                item.append(icon, label);
                item.addEventListener("click", (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    closeMenu();
                    void action.onClick(tweet, event);
                });

                menu.append(item);
            }

            return menu;
        };

        const openGroupedMenu = (trigger: HTMLElement, tweet: Tweet) => {
            if (openMenu?.trigger === trigger) {
                closeMenu();
                return;
            }

            closeMenu();

            const menu = createMenu(tweet);

            // 位置を測る間は見えないようにしておく（display: none だと大きさが測れない）。
            menu.style.visibility = "hidden";
            document.body.append(menu);

            const triggerRect = trigger.getBoundingClientRect();
            const menuRect = menu.getBoundingClientRect();
            const margin = 8;
            const gap = 6;

            let left = triggerRect.right - menuRect.width;
            left = Math.min(
                Math.max(margin, left),
                Math.max(margin, window.innerWidth - menuRect.width - margin)
            );

            let top = triggerRect.top - menuRect.height - gap;
            if (top < margin) {
                top = triggerRect.bottom + gap;
            }

            menu.style.left = `${left}px`;
            menu.style.top = `${top}px`;
            menu.style.visibility = "";

            const handlePointerDown = (event: Event) => {
                const target = event.target;
                if (!(target instanceof Node)) {
                    return;
                }
                if (menu.contains(target) || trigger.contains(target)) {
                    return;
                }
                closeMenu();
            };

            const handleKeyDown = (event: KeyboardEvent) => {
                if (event.key !== "Escape") {
                    return;
                }
                event.preventDefault();
                closeMenu();
                trigger.focus();
            };

            const handleLayoutChange = () => closeMenu();

            document.addEventListener("pointerdown", handlePointerDown, true);
            document.addEventListener("keydown", handleKeyDown, true);
            window.addEventListener("scroll", handleLayoutChange, true);
            window.addEventListener("resize", handleLayoutChange);

            openMenu = {
                trigger,
                menu,
                detach: () => {
                    document.removeEventListener("pointerdown", handlePointerDown, true);
                    document.removeEventListener("keydown", handleKeyDown, true);
                    window.removeEventListener("scroll", handleLayoutChange, true);
                    window.removeEventListener("resize", handleLayoutChange);
                },
            };

            menu.querySelector<HTMLButtonElement>(".xpatcher-tweet-menu-item")?.focus();
        };

        observe(() => {
            if (openMenu && !openMenu.trigger.isConnected) {
                closeMenu();
            }

            for (const tweet of getTweets()) {
                if (groupButtons) {
                    addTweetButton(tweet, {
                        id: "menu",
                        label: "その他の操作",
                        title: "その他の操作",
                        icon: MENU_ICON,
                        onClick: (tweet, event) => {
                            const button = event.currentTarget;
                            if (button instanceof HTMLElement) {
                                openGroupedMenu(button, tweet);
                            }
                        },
                    });
                    continue;
                }

                for (const action of actions) {
                    addTweetButton(tweet, {
                        id: action.id,
                        label: action.label,
                        title: action.title,
                        icon: action.icon,
                        onClick: action.onClick,
                    });
                }
            }
        });

        return () => {
            closeMenu();
            removeTweetButtons("menu");
            removeTweetButtons("copy");
            removeTweetButtons("client-edit-tweet");
        };
    },
};
