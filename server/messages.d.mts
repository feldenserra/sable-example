export function sendText(text: string): Promise<{ messageId: string }>

export function listMessages(): {
  messages: { id: string; text: string; publishedAt: string }[]
  pollError: string | null
}

export function startPolling(): void
