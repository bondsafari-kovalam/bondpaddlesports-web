/**
 * Builds a one-page placeholder PDF in the browser, so the preview's Download button produces a real file.
 * The page says plainly that it is a sample. Remove with the rest of lib/investor/mock.
 */
export function samplePdf(title: string, lines: string[]): Blob {
  // PDF strings: escape backslashes and parentheses; keep to printable ASCII for the built-in Helvetica font.
  const clean = (text: string) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/·/g, '-').replace(/[^\x20-\x7e]/g, '').replace(/([\\()])/g, '\\$1')
  const body = [
    'BT /F1 20 Tf 56 760 Td', `(${clean(title)}) Tj`, 'ET',
    'BT /F1 11 Tf 56 730 Td 16 TL',
    ...lines.map((line) => `(${clean(line)}) '`),
    'ET',
    'BT /F1 9 Tf 56 60 Td (SAMPLE DOCUMENT - Bond Paddle Sports investor portal design preview. Not an actual report.) Tj ET',
  ].join('\n')

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${body.length} >>\nstream\n${body}\nendstream`,
  ]
  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((object, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${object}\nendobj\n` })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new Blob([pdf], { type: 'application/pdf' })
}
