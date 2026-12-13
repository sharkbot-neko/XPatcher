import type { PatchDefinition } from "../../shared/patch.js";

/**
 * 指定したキーワードを含むツイートを非表示にするパッチ。
 *
 * 設定（text / multiline）と、DOM の監視（observe）のサンプルです。
 */
export const muteKeywordsPatch: PatchDefinition = {
    id: "timeline.mute-keywords",
    name: "キーワードミュート",
    description:
        "指定したキーワードを含むツイートをタイムラインから非表示にします。",
    category: "timeline",
    defaultEnabled: false,
    settings: [
        {
            key: "keywords",
            type: "text",
            label: "ミュートキーワード",
            description:
                "カンマ・読点・改行で区切って入力してください。大文字と小文字は区別しません。",
            default: "",
            placeholder: "例: ネタバレ, 宣伝",
            multiline: true,
        },
    ],
    apply({ settings, observe, getTweets }) {
        const keywords = String(settings["keywords"] ?? "")
            .split(/[\n,、]/)
            .map((keyword) => keyword.trim().toLowerCase())
            .filter((keyword) => keyword.length > 0);

        if (keywords.length === 0) {
            return;
        }

        // 自分で書き換えた display の元の値を覚えておき、解除時に戻す
        const originalDisplay = new Map<
            Element,
            { value: string; priority: string }
        >();

        const applyMute = () => {
            for (const tweet of getTweets()) {
                const element = tweet.tweetElement;
                if (!element) {
                    continue;
                }

                const text = tweet.text?.toLowerCase() ?? "";
                const matched = keywords.some((keyword) => text.includes(keyword));

                if (matched && element instanceof HTMLElement) {
                    if (!originalDisplay.has(element)) {
                        originalDisplay.set(element, {
                            value: element.style.getPropertyValue("display"),
                            priority: element.style.getPropertyPriority("display"),
                        });
                    }
                    element.style.setProperty("display", "none", "important");
                }
            }
        };

        observe(applyMute);

        return () => {
            for (const [element, display] of originalDisplay) {
                if (!(element instanceof HTMLElement)) {
                    continue;
                }

                if (display.value) {
                    element.style.setProperty("display", display.value, display.priority);
                } else {
                    element.style.removeProperty("display");
                }
            }
            originalDisplay.clear();
        };
    },
};
