# How a booklet is numbered, and how the site says it

Researched on 29 December 2026 for the page maps and for the counter under the live books. Red: the front cover is not page 1, and there is a page 0. The numbers are in `src/booklet-folios.js`. Every source below was opened, and what is said of it was checked by a second reader who tried to prove it wrong.

## The short answer

- A booklet is counted twice. **The printer** counts every page, covers and all: a stapled booklet of sixteen pages is a file of sixteen pages, and the front cover is the first of them. **The reader** counts from the first right-hand page inside the cover. The site used to say the printer's count; now it says the reader's.
- The covers have **names**, not numbers. Page 1 is a **right-hand page**. Odd numbers stand on the right, even ones on the left. A page that prints no number is still counted.
- The left-hand page that faces page 1 is **page 0**. That is where four of the five booklets put it by their own printed numbers. No rule book has a page 0, so it is a choice; most people give that page a name instead (inside front cover, C2, 封二). But it is the only place where a 0 fits: even, on the left, one before 1. As the front cover it would push 1 to the left.
- **What a booklet prints decides.** A map that says 8 over a page that says 06 is wrong, whatever a rule book says.

## What the five booklets print

Read from the page pictures by two readers who did not know of each other, then once more. In brackets: counted, but not printed.

| Booklet | Pages | Covers | Inside |
|---|---|---|---|
| Hohhot | 16 | no number | (00) 01 (02 03 04) 05 to 11 (12) 13 |
| Enlargements | 16 | no number | (00) 01 to 13 |
| Untitled Sans | 16 | no number | prints none; counted (0) to (13) |
| Pitchfork | 20 | no number | I II, III IV, then (0) 1 to 13 |
| OFF SCREEN | 12 | the words FRONT COVER and BACK COVER | C2, 01 to 08, C3 |

All five are self covers: the cover is the same sheet of paper as the inside, so the first page inside the cover carries text, and in four of them the last number, 13, stands on the inside of the back cover. OFF SCREEN names those two pages as covers too.

## What the site says

| | Drawn on the page | In words |
|---|---|---|
| Front cover | C1 | Front cover |
| Inside front cover | 0 or 00; C2 where that is printed | Page 00; Inside front cover |
| The pages | as printed: I, 1, 01 | Pages 06–07 |
| Inside back cover | its number; C3 where that is printed | Page 13; Inside back cover |
| Back cover | C4 | Back cover |

C1 to C4 are the trade's short names for the four faces of a cover (in Chinese 封一 to 封四). OFF SCREEN prints two of them itself. The number of pages is said separately, "16 pages", never as "8 of 16": that mixes the two counts.

## What the rule books say

| Source | Covers | Page 1 | Pages without a number |
|---|---|---|---|
| [GB/T 3179—2009](https://journal.scu.edu.cn/__local/2/A3/3F/D2E1CCB4EACB239A9219905B779_790A3AC6_277EB.pdf), Chinese periodicals, 7.2, 8.3, 8.5 | the front cover and its inside stay out of the count, whatever they are printed on; the back ones count only if the text runs on to them | so it comes after the inside front cover | |
| [GB/T 7713.3—2014](https://lib.tsinghua.edu.cn/wj/GBT7713_3-2014.pdf), Chinese reports, 4.3.1, 5.2.5 | no page number, but part of the total | a right-hand page; roman numbers before it | |
| [Chinese terms of the trade](http://www.chuban.org.cn/h-nd-1765.html) | 封一 to 封四 | | 暗码: not printed, still counted |
| [ISO 8:1977](https://cdn.standards.iteh.ai/samples/3585/b7ad026bd944461b946931b4e4c6bb6e/ISO-8-1977.pdf), periodicals, 10.1, 12.1 | need not be counted | the page after the inside front cover is the first page of the issue | counted |
| [New Hart's Rules](https://api.pageplace.de/preview/DT0400.9780191649134_A23591405/preview-9780191649134_A23591405.pdf), Oxford, 2014 | not mentioned | a right-hand page; roman numbers before it | counted |
| [Chicago Manual, 18th ed., index](https://www.chicagomanualofstyle.org/book/ed18/backmatter/index/r.html) | its paragraphs need a login and were not read | right-hand pages are odd | |
| [US GPO Style Manual, 2.5](https://www.govinfo.gov/content/pkg/GPO-STYLEMANUAL-2016/pdf/GPO-STYLEMANUAL-2016-4.pdf) and its [print order](https://www.gpo.gov/docs/default-source/forms-standards-pdf-files/2511_instructions.pdf) | cover 1 to 4, also when the cover is of the same paper | | |

## What the trade does

- One [booklet printer](https://www.printingcenterusa.com/blog/how-to-arrange-pages-for-booklet-printing/) keeps the two counts apart in so many words: the cover is page 1 of the file, and page 3 of the file may be printed as page 1. [Another](https://www.royle.com/s/InsiteGuide.pdf) names the cover files before 001 by letters, with zeros in front only to sort them.
- Planning tools show the covers by name and start at 1 on the right: [Blinkplan](https://app.blinkplan.com/demo) (Cover, IFC, 1 to 30, IBC, Back), [Virtual Publisher](http://virpublisherhelp.com/knowledge-base/creating-folio-labels/) (C1 to C4, folio 1 at the third page). Magazines sell the first opening as "Cover 2, Page 1" ([Smithsonian](https://tf-cmsv2-smithsonianmag-media.s3.amazonaws.com/mediakit_files/files/sm_MediaKit_25.pdf)).
- Two lists of pages on a screen do the same: [a report of MIT](https://web.mit.edu/SMA/about/overview/annualreports/AR-2006-2007/SMA-AR-2007031.html) (Cover page, Cover inside, 1 to 58, Back cover inside, Back cover) and the PDF of [a small stapled magazine](https://ds.ccc.de/pdfs/ds085.pdf) (U1, U2, 1 to 32, U3, U4).

**The other custom.** Many magazines and self covers count the cover as a silent page 1, so that the first page inside is 3: [QinPrinting](https://www.qinprinting.com/page-number/) says so of most booklets, [Typolexikon](https://www.typolexikon.de/pagina/) of Der Spiegel, and the [UK National Archives](https://www.nationalarchives.gov.uk/information-management/producing-official-publications/parliamentary-papers-guidance/command-paper-requirements/) ask for it in thin papers with a self cover. So "the front cover is not page 1" is one of two customs. It is the one these booklets are printed in.

## Page 0

- As the back of the cover, facing page 1: a French [self-publishing service](https://autres-talents.fr/regle-mise-en-page-livre-couverture--5-68.html) tells authors to work with such a page 0, so that 1 falls on the right, and to take it out before printing. It is a way of counting, not something to print. The maps use it in the same way: it says which page this is, on a page that carries no number of its own.
- As the first text page: Matt Parker's [Things to Make and Do in the Fourth Dimension](https://archive.org/details/thingstomakedoin0000park/page/n11/mode/2up) prints a 0 on a right-hand page, and all its odd numbers stand on the left for it.
- InDesign's own page numbers [cannot start below 1](https://typefi.com/extendscriptAPI/indesign/Section.html). A 0 has to be typed on the page by hand, or the page left without one, as these booklets do.

## Found on the way, in the booklets themselves

- **Pitchfork's contents list is two pages ahead of its page numbers, for every entry.** It says 3, 4, 8, 12, 14; the stories start on the pages that print 1, 2, 6, 10, 12.
- Pitchfork's roman numbers start on the inside of the cover, a left-hand page, so there the odd ones stand on the left. The site repeats what is printed.

## Not read

The clause on page numbers in ISO 8:2019 (not in the free preview), Chicago's paragraphs on page numbers (login), the chapter on preliminary pages in Butcher's Copy-editing beyond its first page.
