export interface TweetButtonOptions {
    /**
     * ボタンを識別する ID。
     * 同じ ID のボタンは 1 つのツイートに 1 つだけ追加されます。
     */
    id: string;
    /** スクリーンリーダー向けのラベル。title 省略時はツールチップにも使われます。 */
    label: string;
    /** ツールチップ。省略すると label が使われます。 */
    title?: string;
    /** ボタン内に表示する SVG マークアップ。省略すると label がテキストで表示されます。 */
    icon?: string;
    /** クリック時の処理。 */
    onClick(tweet: Tweet, event: MouseEvent): void;
}

export interface TweetAuthor {
    displayName: string | undefined,
    handleName: string | undefined
}

export interface Tweet {
    text: string | undefined,
    author: TweetAuthor | undefined,
    tweetElement: Element | undefined,
    textElement: Element | undefined | null,
}