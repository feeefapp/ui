import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { render } from './render'

const { ChatBubble, ChatMeta, ChatTicks, MessageList } = await import('../src/chat')

const media = h('span', { className: 'file' }, 'Size guide.pdf', h(ChatMeta))
const bubble = (props: Record<string, unknown>) => render(h(ChatBubble, { direction: 'outbound', time: '10:42', status: 'delivered', media, ...props }))
const times = (html: string) => html.split('10:42').length - 1

test('media alone keeps the time under by default, and ChatMeta draws nothing', () => {
  const html = bubble({})
  assert.equal(times(html), 1)
  assert.match(html, /<div class="lab-chat-content"/)
  assert.doesNotMatch(html, /Size guide\.pdf<span class="lab-chat-meta"/)
})

test('over: a chip on the media, with white ticks and no line under it', () => {
  const html = bubble({ mediaMeta: 'over' })
  assert.equal(times(html), 1)
  assert.match(html, /lab-chat-meta-chip/)
  assert.match(html, /color:#fff/)
  assert.doesNotMatch(html, /lab-chat-content/)
})

test('inside: the media places it', () => {
  const html = bubble({ mediaMeta: 'inside' })
  assert.equal(times(html), 1)
  assert.match(html, /Size guide\.pdf<span class="lab-chat-meta"/)
  assert.doesNotMatch(html, /lab-chat-content/)
})

test('words or a failure take it back from the media', () => {
  for (const props of [{ mediaMeta: 'over', text: 'This one' }, { mediaMeta: 'inside', status: 'failed' }]) {
    const html = bubble(props)
    assert.equal(times(html), 1)
    assert.doesNotMatch(html, /lab-chat-meta-chip|Size guide\.pdf<span/)
    assert.match(html, /lab-chat-content/)
  }
})

test('a picture alone is the bubble: no tail; with words it keeps both', () => {
  const alone = bubble({ mediaMeta: 'over' })
  assert.match(alone, /data-bare/)
  assert.match(alone, /data-flush/)
  assert.doesNotMatch(alone, /data-tail/)
  const captioned = bubble({ mediaMeta: 'over', text: 'This one' })
  assert.doesNotMatch(captioned, /data-bare/)
  assert.match(captioned, /data-flush/)
  assert.match(captioned, /data-tail/)
  assert.doesNotMatch(bubble({ mediaMeta: 'inside' }), /data-flush|data-bare/)
})

test('tick colour is for the grey states only', () => {
  assert.match(render(h(ChatTicks, { status: 'sent', color: '#fff' })), /color:#fff/)
  assert.doesNotMatch(render(h(ChatTicks, { status: 'read', color: '#fff' })), /color:#fff/)
})

test('the conversation is a centred column, 760 unless told otherwise', () => {
  const list = (contentWidth?: number) => render(h(MessageList<number>, { messages: [], getId: String, getTime: Number, getDirection: () => 'inbound', renderMessage: String, contentWidth }))
  assert.match(list(), /--lab-message-list-width:760px/)
  assert.match(list(600), /--lab-message-list-width:600px/)
})
