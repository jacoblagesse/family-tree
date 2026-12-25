import { esc } from './fan.mjs?v=14'

// Each page corresponds to a physical PDF page, including unnumbered covers.
export function findPages(books, query, volume) {
  const q = query.trim().toLowerCase().replace(/\s+/g, ' ')
  const pages = []
  books.forEach((book, b) => {
    if (!q && b + 1 !== volume) return
    book.forEach((text, i) => {
      if (text.toLowerCase().replace(/\s+/g, ' ').includes(q))
        pages.push({ book: b + 1, page: i + 1, text })
    })
  })
  return pages
}

let library
export async function openLedger(el, volume, titles, page = 1) {
  el.textContent = 'Opening the ledger…'
  try {
    library ??= fetch('assets/ledgers/pages.json').then((res) => res.json())
    const books = await library
    if (!el.isConnected) return
    el.innerHTML = `<div class="eyebrow">David III · Family transcriptions</div>
   <input type="search" placeholder="Search all seven PDFs, e.g. Clifton" aria-label="Search all ledgers">
   <div class="booknav"><button aria-label="Previous page">←</button><select aria-label="Matching pages"></select><button aria-label="Next page">→</button></div>
   <div class="pageinfo" aria-live="polite"></div><pre tabindex="0"></pre><a target="_blank" rel="noopener">Open scanned page in PDF ↗</a>`
    const field = el.querySelector('input'),
      select = el.querySelector('select'),
      [prev, next] = el.querySelectorAll('button'),
      output = el.querySelector('pre'),
      link = el.querySelector('a'),
      info = el.querySelector('.pageinfo')
    let results
    function turn(i) {
      const hit = results[i]
      prev.disabled = i <= 0
      next.disabled = i >= results.length - 1
      select.disabled = link.hidden = output.hidden = !hit
      if (!hit) {
        info.textContent = 'No matching pages. Try another spelling.'
        return
      }
      select.selectedIndex = i
      info.textContent =
        titles[hit.book - 1] +
        ' · PDF page ' +
        hit.page +
        ' of ' +
        books[hit.book - 1].length
      output.textContent =
        hit.text || 'This page has no embedded text. Open the scan below.'
      output.scrollTop = 0
      const needle = field.value.trim()
      if (needle) {
        const query = needle
          .split(/\s+/)
          .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('\\s+')
        const fragments = hit.text.split(new RegExp('(' + query + ')', 'ig'))
        output.replaceChildren(
          ...fragments.map((text, i) => {
            if (i % 2 === 0) return text
            const mark = document.createElement('mark')
            mark.textContent = text
            return mark
          }),
        )
        const match = output.querySelector('mark')
        if (match)
          output.scrollTop =
            match.getBoundingClientRect().top -
            output.getBoundingClientRect().top -
            45
      }
      link.href = 'assets/ledgers/' + hit.book + '.pdf#page=' + hit.page
    }
    function search() {
      results = findPages(books, field.value, volume)
      select.replaceChildren(
        ...results.map(
          ({ book, page }, i) =>
            new Option(
              field.value.trim()
                ? i + 1 + '/' + results.length + ' · V' + book + ' / p. ' + page
                : 'Page ' + page + ' of ' + results.length,
              String(i),
            ),
        ),
      )
      turn(0)
    }
    field.oninput = search
    select.onchange = () => turn(select.selectedIndex)
    prev.onclick = () => turn(select.selectedIndex - 1)
    next.onclick = () => turn(select.selectedIndex + 1)
    search()
    if (page > 1 && page <= results.length) turn(page - 1)
  } catch {
    library = undefined
    el.innerHTML = `<a href="assets/ledgers/${esc(volume)}.pdf">Open local PDF</a>`
  }
}
