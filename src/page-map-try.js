// To choose by, and to be deleted afterwards: with ?try in the address, the
// ways of the page map and its drawings can be changed under the map itself.
import { choice } from "./page-map.js"

const offers = [
  ["wire", [["lines", "线和数字"], ["black", "黑白块"], ["cut", "剪影"], ["dots", "点阵"]]],
  ["map", [["room", "先看真页面"], ["plan", "一直是线框"], ["line", "排成一条线"]]],
]

export function offerChoice(host) {
  host.querySelector(".page-map-try")?.remove()
  const row = document.createElement("div")
  row.className = "page-map-try"
  row.lang = "zh-Hans"
  for (const [name, list] of offers) {
    const group = document.createElement("div")
    for (const [value, words] of list) {
      const button = document.createElement("button")
      button.type = "button"
      button.textContent = words
      button.setAttribute("aria-pressed", String(choice[name] === value))
      // The line has no drawings.
      button.disabled = name === "wire" && choice.map === "line"
      button.addEventListener("click", () => { choice[name] = value; host.rebuild() })
      group.append(button)
    }
    row.append(group)
  }
  host.append(row)
}
