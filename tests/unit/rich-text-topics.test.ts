import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupTopics, parseRichText } from '../../lib/rich-text'

test('a "- **Title:** text" list becomes topics', () => {
  const blocks = groupTopics(parseRichText('Intro.\n\n- **Equipment:** Your craft.\n- **Rescues:** Help others.\n\nNo experience needed.'))
  assert.deepEqual(blocks, [
    { type: 'paragraph', text: 'Intro.' },
    { type: 'topics', topics: [{ title: 'Equipment', text: 'Your craft.' }, { title: 'Rescues', text: 'Help others.' }] },
    { type: 'paragraph', text: 'No experience needed.' },
  ])
})

test('numbered bold headings with a paragraph each become topics; later paragraphs stay text', () => {
  const blocks = groupTopics(parseRichText('**1. Equipment**\nYour board.\n\n**2. Planning**\nPlan it.\n\nThis course is for everyone.'))
  assert.deepEqual(blocks, [
    { type: 'topics', topics: [{ title: 'Equipment', text: 'Your board.' }, { title: 'Planning', text: 'Plan it.' }] },
    { type: 'paragraph', text: 'This course is for everyone.' },
  ])
})

test('plain lists and a single heading are left alone', () => {
  const blocks = parseRichText('**Kit**\nBring water.\n\n- One\n- Two')
  assert.deepEqual(groupTopics(blocks), blocks)
})
