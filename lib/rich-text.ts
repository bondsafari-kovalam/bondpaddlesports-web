/**
 * The light formatting admins type in long texts (activity description, safety, cancellation policy): blank lines
 * between paragraphs, "- item" and "1. item" lists, and "**Heading:**" lines. Anything else is plain text; no HTML.
 */
export type RichBlock = { type: 'heading' | 'paragraph'; text: string } | { type: 'bullets' | 'steps'; items: string[] }

const BULLET = /^[-•*]\s+(.+)$/
const STEP = /^\d+[.)]\s+(.+)$/
const BOLD_LINE = /^\*\*([^*]+)\*\*:?$/

export function parseRichText(source: string): RichBlock[] {
  const lines = source.split(/\r?\n/).map((line) => line.trim())
  const blocks: RichBlock[] = []
  /** The block the next line may continue; a blank line ends a paragraph but not a list. */
  let paragraphOpen = false

  lines.forEach((line, i) => {
    if (!line) {
      paragraphOpen = false
      return
    }
    const last = blocks.at(-1)
    const item = BULLET.exec(line) ?? STEP.exec(line)
    if (item) {
      const type = BULLET.test(line) ? 'bullets' : 'steps'
      if (last?.type === type) last.items.push(item[1])
      else blocks.push({ type, items: [item[1]] })
      paragraphOpen = false
      return
    }
    const next = lines.slice(i + 1).find(Boolean) ?? ''
    const introducesList = line.endsWith(':') && line.length <= 70 && (BULLET.test(next) || STEP.test(next))
    const bold = BOLD_LINE.exec(line)
    if (bold || introducesList) {
      blocks.push({ type: 'heading', text: (bold?.[1] ?? line).trim().replace(/:$/, '') })
      paragraphOpen = false
      return
    }
    if (paragraphOpen && last?.type === 'paragraph') last.text += `\n${line}`
    else blocks.push({ type: 'paragraph', text: line })
    paragraphOpen = true
  })
  return blocks
}

/** The opening paragraphs, and everything from the first heading or list on. */
export function splitIntro(blocks: RichBlock[]): { intro: RichBlock[]; rest: RichBlock[] } {
  const end = blocks.findIndex((block) => block.type !== 'paragraph')
  return end === -1 ? { intro: blocks, rest: [] } : { intro: blocks.slice(0, end), rest: blocks.slice(end) }
}

export type RichTopic = { title: string; text: string }

const TOPIC_ITEM = /^\*\*([^*]+?):?\*\*:?\s+(.+)$/

/**
 * Groups "- **Title:** text" lists and runs of "**Title**" lines each followed by one paragraph into topics, so a page
 * can show them as cards. A single titled paragraph is left as it is.
 */
export function groupTopics(blocks: RichBlock[]): (RichBlock | { type: 'topics'; topics: RichTopic[] })[] {
  const grouped: ReturnType<typeof groupTopics> = []
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]
    if (block.type === 'bullets') {
      const items = block.items.map((item) => TOPIC_ITEM.exec(item))
      if (items.length > 1 && items.every(Boolean)) {
        grouped.push({ type: 'topics', topics: items.map((item) => ({ title: item![1], text: item![2] })) })
        continue
      }
    }
    const topics: RichTopic[] = []
    let next = i
    for (let heading = blocks[next], body = blocks[next + 1]; heading?.type === 'heading' && body?.type === 'paragraph'; heading = blocks[next], body = blocks[next + 1]) {
      topics.push({ title: heading.text.replace(/^\d+[.)]\s*/, ''), text: body.text })
      next += 2
    }
    if (topics.length > 1) {
      grouped.push({ type: 'topics', topics })
      i = next - 1
    } else grouped.push(block)
  }
  return grouped
}
