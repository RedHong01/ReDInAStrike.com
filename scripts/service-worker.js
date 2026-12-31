// Published as sw.js, and it has to stay published.
//
// From 14:21 on 30 December 2026 a script of this name kept the site's files in its visitors' browsers, so that a second
// visit was quick. Red took it back the same day. This one deletes what that one kept and then removes itself. A browser
// that has the old one gets this one at its next visit, however late that is; one that is told there is no sw.js would keep
// the old one. No page that is online asks for this file; an old page that a browser still holds does.
//
// It says goodbye again whenever a page is opened: if the files could not be deleted the first time, and because Safari
// and Chrome may bring it back (Safari when it was ended with a page of the site open). It never answers for the network.
const goodbye = (event) => event.waitUntil(caches.delete("red-site-files").then(() => registration.unregister()))
addEventListener("install", () => skipWaiting())
addEventListener("activate", goodbye)
addEventListener("fetch", (event) => { if (event.request.mode === "navigate") goodbye(event) })
