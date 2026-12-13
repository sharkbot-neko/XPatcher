import type { Tweet, TweetAuthor } from "../types/tweet.js";

export function getTweets() {
    const tweets = document.querySelectorAll('[data-testid="tweet"]');

    let tweetsList: Tweet[] = [];

    for (const tweet of tweets) {
        const text = tweet.querySelector('div[data-testid="tweetText"]')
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