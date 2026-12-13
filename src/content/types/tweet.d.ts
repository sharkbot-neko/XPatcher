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