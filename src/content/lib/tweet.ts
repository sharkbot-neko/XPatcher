import type { Tweet, TweetAuthor, TweetButtonOptions } from "../types/tweet.js";

export const TWEET_SELECTOR = '[data-testid="tweet"]';

/** ツイート本文を表すセレクタ。 */
export const TWEET_TEXT_SELECTOR = 'div[data-testid="tweetText"]';

/** ツイートの操作バーのセレクタ。 */
export const TWEET_ACTION_BAR_SELECTOR = '[role="group"]';

/** この拡張機能が追加したボタンを識別する属性名。 */
export const TWEET_BUTTON_ATTRIBUTE = "data-xpatcher-button";

/** 追加したボタンのラッパーを識別する属性名。 */
const TWEET_BUTTON_WRAPPER_ATTRIBUTE = "data-xpatcher-button-wrapper";

/** 追加したボタンに付けるクラス名。 */
const TWEET_BUTTON_CLASS = "xpatcher-tweet-button";

const TWEET_BUTTON_WRAPPER_CLASS = "xpatcher-tweet-button-wrapper";

export function getTweets() {
    const tweets = document.querySelectorAll(TWEET_SELECTOR);

    let tweetsList: Tweet[] = [];

    for (const tweet of tweets) {
        const text = tweet.querySelector(TWEET_TEXT_SELECTOR)
        const userName = tweet.querySelector('div[data-testid="User-Name"]')?.getElementsByTagName("div")

        let displayName = undefined;
        let handleName = undefined;
        let author: TweetAuthor | undefined = undefined;
        try {
            if (userName) {
                displayName = userName[0]?.textContent
                handleName = userName[0]?.baseURI.split("https://x.com/")[1]
                if (displayName || handleName) {
                    author = {
                        displayName: displayName,
                        handleName: handleName
                    }
                }
            }
        } catch {}

        tweetsList.push({
            text: text?.textContent,
            author: author,
            tweetElement: tweet,
            textElement: text
        })
    }

    return tweetsList
}

/**
 * ツイートの操作バー（返信・リポスト・いいねなどが並ぶ行）を取得します。
 *
 * 操作バー自体には安定した data-testid が無いため、
 * 返信ボタン（data-testid="reply"）から role="group" の親をたどって特定します。
 * aria-label は言語や件数で変わるので使いません。
 */
export function getTweetActionBar(tweet: Tweet): HTMLElement | undefined {
    const tweetElement = tweet.tweetElement;
    if (!tweetElement) {
        return undefined;
    }

    const replyButton = tweetElement.querySelector('[data-testid="reply"]');
    const actionBar = replyButton?.closest(TWEET_ACTION_BAR_SELECTOR);

    return actionBar instanceof HTMLElement ? actionBar : undefined;
}

/**
 * ツイートの操作バーにボタンを 1 つ追加します。
 */
export function addTweetButton(
    tweet: Tweet,
    options: TweetButtonOptions
): HTMLButtonElement | undefined {
    const tweetElement = tweet.tweetElement;
    const actionBar = getTweetActionBar(tweet);
    if (!tweetElement || !actionBar) {
        return undefined;
    }

    const selector = `[${TWEET_BUTTON_ATTRIBUTE}="${escapeAttributeValue(options.id)}"]`;
    const existing = tweetElement.querySelector<HTMLButtonElement>(selector);
    if (existing) {
        return existing;
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = TWEET_BUTTON_CLASS;
    button.setAttribute(TWEET_BUTTON_ATTRIBUTE, options.id);
    button.setAttribute("aria-label", options.label);
    button.title = options.title ?? options.label;

    if (options.icon) {
        // 呼び出し側が渡す静的な SVG マークアップのみを想定しています。
        button.innerHTML = options.icon;
    } else {
        button.textContent = options.label;
    }

    button.addEventListener("click", (event) => {
        // ツイートを開く・いいねを押すなどの X 側の動作を止める
        event.preventDefault();
        event.stopPropagation();
        options.onClick(tweet, event);
    });

    actionBar.append(button);

    return button;
}

/**
 * addTweetButton で追加したボタンを削除します。
 */
export function removeTweetButtons(id?: string): void {
    const selector = id
        ? `[${TWEET_BUTTON_ATTRIBUTE}="${escapeAttributeValue(id)}"]`
        : `[${TWEET_BUTTON_ATTRIBUTE}]`;

    for (const button of document.querySelectorAll(selector)) {
        const wrapper = button.closest(`[${TWEET_BUTTON_WRAPPER_ATTRIBUTE}]`);
        (wrapper ?? button).remove();
    }
}

function escapeAttributeValue(value: string): string {
    if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
        return CSS.escape(value);
    }
    return value.replace(/["\\]/g, "\\$&");
}