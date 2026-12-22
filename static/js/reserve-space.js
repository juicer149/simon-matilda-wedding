// Keeps a list as tall as it is with its longest answer open, so the ivy
// below stays put while rows open and close. Measured again when the width
// or the font changes.
export function reservePanelSpace(list) {
  const height = node => node.getBoundingClientRect().height
  const panels = [...list.querySelectorAll('.disclosure-panel')]
  const answers = panels.map(panel => panel.firstElementChild)
  function measure() {
    if (!list.offsetWidth || !answers.length) return
    list.style.minHeight = ''      // the last row may have been stretched to fill it
    const bottom = list.lastElementChild.getBoundingClientRect().bottom
    const padding = parseFloat(getComputedStyle(list).paddingBottom)
    const open = panels.reduce((sum, panel) => sum + height(panel), 0)
    const fixed = bottom - list.getBoundingClientRect().top + padding - open
    list.style.minHeight = Math.ceil(fixed + Math.max(...answers.map(height))) + 'px'
  }
  const observer = new ResizeObserver(measure)
  for (const part of [...answers, ...list.querySelectorAll('h2, .disclosure-toggle')]) observer.observe(part)
  measure()
}
