/**
 * pdf.js is ~1.3MB with its worker, and most sessions never open a PDF, so it
 * is pulled in on first use rather than at startup.
 */
async function loadPdfjs() {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  return pdfjs
}

/** Y-distance under which two text items are treated as the same visual row. */
const ROW_TOLERANCE = 3

interface Item {
  str: string
  x: number
  y: number
}

/**
 * Reassembles a PDF page into lines.
 *
 * pdf.js hands back positioned text runs, not lines, so we bucket them by
 * baseline and sort left to right. Statement fee tables depend on that column
 * order surviving — "label / count / base / fee" is how every parser reads a row.
 */
function itemsToLines(items: Item[]): string {
  const rows: Item[][] = []
  for (const item of items) {
    if (!item.str.trim()) continue
    const row = rows.find((r) => Math.abs(r[0].y - item.y) <= ROW_TOLERANCE)
    if (row) row.push(item)
    else rows.push([item])
  }
  return rows
    .sort((a, b) => b[0].y - a[0].y)
    .map((row) =>
      row
        .sort((a, b) => a.x - b.x)
        .map((i) => i.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .join('\n')
}

async function extractPdf(file: File): Promise<string> {
  const pdfjs = await loadPdfjs()
  const data = await file.arrayBuffer()
  const task = pdfjs.getDocument({ data })
  const doc = await task.promise
  const pages: string[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n)
    const content = await page.getTextContent()
    const items: Item[] = content.items
      .filter((i): i is typeof i & { str: string; transform: number[] } => 'str' in i)
      .map((i) => ({ str: i.str, x: i.transform[4], y: i.transform[5] }))
    pages.push(itemsToLines(items))
  }
  await task.destroy()
  return pages.join('\n')
}

/** CSV rows become space-joined lines so the same row regexes apply. */
function csvToText(raw: string): string {
  return raw
    .split(/\r?\n/)
    .map((line) =>
      line
        .split(',')
        .map((cell) => cell.replace(/^"|"$/g, '').trim())
        .filter(Boolean)
        .join(' '),
    )
    .join('\n')
}

export async function extractText(file: File): Promise<string> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    return extractPdf(file)
  }
  if (name.endsWith('.csv')) {
    return csvToText(await file.text())
  }
  if (name.endsWith('.txt') || file.type.startsWith('text/')) {
    return file.text()
  }
  throw new Error(
    'Images cannot be read automatically yet — enter the statement values manually.',
  )
}
