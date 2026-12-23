# How professional portfolios set a project page

Measured on 22–23 December 2026 for the inside pages of this site: about forty project pages, one level below the home page, opened in a browser at 1440 px (some also at 390 px). Words, type sizes and left edges were counted from the page itself. Only the numbers and what they mean are kept here.

## The numbers

| Page | Words of project text | Type sizes | What to take from it |
|---|---|---|---|
| Koto, Bolt | about 230 | 3 (24, 16, 11 px) | one pattern repeated: a small label, a paragraph of at most 50 words, then only pictures |
| Order, Anthology of Emo | about 130 | 1 (12 px) | the best model for a book: picture, one row of words, then the pages |
| Pentagram, 520 Fifth Avenue | about 95 open | 4 | one sentence at the top; the long story is behind a button |
| Zak Group | 120 to 245 | 1 (21 px) | large picture, five facts, three paragraphs, then only pictures |
| Spin | about 220 | 1 (14 px) | one edge for almost every word |
| Julia | 25 and 45 | 2 | a whole project in two sentences: what it is, what was made |
| Nejc Prah | about 150 | 3 (25, 17, 13 px) | one paragraph and four to six facts, starting on one line |
| Studio Moniker, Do Not Touch | about 210 | 3 (55, 18, 15 px) | a game shown with one large picture; no rules section |
| Teenage Engineering, Playdate | 21 | 2 | a device in one sentence and two pictures |
| FIELD.IO, Google Sensing Spaces | about 160 | 4 | two edges hold the page: 24 px and the middle line |
| A Black Cover Design, Beijing | 198 per language | 3 | English and Chinese side by side, same ink, same first line |
| Ordinary People, Seoul | 141 per language | 5 | two equal halves; Korean at 84 % of the English size with the same line step |
| Sulki & Min, Seoul | 52 to 120 | 1 and a bold title | one language at a time, one character to switch |

Our longest page had 4,166 English words, 5,952 Chinese characters and eight type sizes on four left edges.

## What they share

- The first sentence says in ordinary words what the thing is.
- 25 to 370 words. A paragraph is 14 to 66 words and carries one idea; the pictures follow.
- One to three sizes, one weight. Place and white space make the hierarchy.
- One or two left edges, kept for the whole page.
- Two to six facts in one small group, as short values.
- Captions are rare and name the thing.
- Two languages never alternate paragraph by paragraph in smaller grey type. They stand side by side in one ink, or one at a time.

## What almost none of them do

Tables of rules or test data, numbered process sections, a contents list, boxed notes, capital labels above headings, bold words to guide skimming, remarks on where the material came from, what the designer learned.

## The rules made from it

They are written at the head of `src/project-article.css` (setting) and `src/project-pages.js` (words), and `npm run audit:inner-pages` keeps them: at most 180 English words a page and 48 a paragraph, four facts, three sizes with their Chinese, one left edge, Chinese on the middle line, whole rows of pictures.
