import { useEffect, useRef, useState, type FormEvent } from 'react'
import './App.css'

type Received = {
  id: string
  text: string
  publishedAt: string
}

export default function App() {
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [messages, setMessages] = useState<Received[]>([])
  const [pollError, setPollError] = useState<string | null>(null)
  const clearedIds = useRef(new Set<string>())

  useEffect(() => {
    let cancelled = false
    let timer = 0

    async function refresh() {
      try {
        const response = await fetch('/api/messages')
        const body = (await response.json()) as {
          messages?: Received[]
          pollError?: string | null
          error?: string
        }
        if (!response.ok) {
          throw new Error(body.error || 'Could not load messages.')
        }
        if (cancelled) return
        const incoming = body.messages ?? []
        setMessages((current) => {
          const seen = new Set(current.map((message) => message.id))
          const next = [...current]
          for (const message of incoming) {
            if (clearedIds.current.has(message.id) || seen.has(message.id)) continue
            next.push(message)
            seen.add(message.id)
          }
          return next
        })
        setPollError(body.pollError ?? null)
      } catch (error) {
        if (!cancelled) {
          setPollError(error instanceof Error ? error.message : 'Could not load messages.')
        }
      } finally {
        if (!cancelled) timer = window.setTimeout(refresh, 1000)
      }
    }

    void refresh()
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  async function publish(texts: string[], clearDraft: boolean) {
    setSending(true)
    setSendError(null)
    try {
      await Promise.all(
        texts.map(async (text) => {
          const response = await fetch('/api/messages', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text }),
          })
          const body = (await response.json()) as { error?: string }
          if (!response.ok) {
            throw new Error(body.error || 'Send failed.')
          }
        }),
      )
      if (clearDraft) setDraft('')
    } catch (error) {
      setSendError(error instanceof Error ? error.message : 'Send failed.')
    } finally {
      setSending(false)
    }
  }

  function burstTexts(count: number) {
    const base = draft.trim()
    return Array.from({ length: count }, (_, index) =>
      base ? `${base} (${index + 1})` : `Message ${index + 1}`,
    )
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || sending) return
    void publish([text], true)
  }

  function clearReceived() {
    setMessages((current) => {
      for (const message of current) clearedIds.current.add(message.id)
      return []
    })
  }

  return (
    <main className="messenger">
      <section className="panel">
        <h1>Send</h1>
        <form onSubmit={onSubmit}>
          <label htmlFor="message">Message</label>
          <textarea
            id="message"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Write a message"
            rows={6}
            disabled={sending}
          />
          <div className="actions">
            <button type="submit" disabled={sending || !draft.trim()}>
              {sending ? 'Sending…' : 'Send'}
            </button>
            <button type="button" disabled={sending} onClick={() => void publish(burstTexts(3), false)}>
              Send 3
            </button>
            <button type="button" disabled={sending} onClick={() => void publish(burstTexts(4), false)}>
              Send 4
            </button>
          </div>
          {sendError ? <p className="error">{sendError}</p> : null}
        </form>
      </section>

      <section className="panel" aria-live="polite">
        <div className="panel-head">
          <h1>Received</h1>
          <button type="button" onClick={clearReceived} disabled={messages.length === 0}>
            Clear
          </button>
        </div>
        {pollError ? <p className="error">{pollError}</p> : null}
        <div className="feed">
          {messages.length === 0 ? (
            <p className="empty">Nothing polled yet.</p>
          ) : (
            messages.map((message) => (
              <article key={message.id} className="message">
                <p>{message.text}</p>
                <time dateTime={message.publishedAt}>
                  {new Date(message.publishedAt).toLocaleTimeString()}
                </time>
              </article>
            ))
          )}
        </div>
      </section>
    </main>
  )
}
