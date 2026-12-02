import { createBotBridge, createBotBridgeReceiver } from "@michaelserra.dev/sable-sdk";

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is missing.`);
  }
  return value;
}

const sender = createBotBridge({
  channelId: requiredEnv("SABLE_CHANNEL_ID"),
  publishToken: requiredEnv("SABLE_PUBLISH_TOKEN"),
  passphrase: requiredEnv("SABLE_PASSPHRASE"),
});

const receiver = createBotBridgeReceiver({
  channelId: requiredEnv("SABLE_CHANNEL_ID"),
  receiverToken: requiredEnv("SABLE_RECEIVER_TOKEN"),
  passphrase: requiredEnv("SABLE_PASSPHRASE"),
});

const inbox = [];
const seen = new Set();
let pollError = null;
let polling = false;
let pollAgain = false;
let wakeWait = () => {};

export function listMessages() {
  return {
    messages: inbox,
    pollError,
  };
}

export async function sendText(text) {
  if (typeof text !== "string") {
    throw Object.assign(new Error("Text must be a string."), { status: 400 });
  }
  const trimmed = text.trim();
  if (!trimmed) {
    throw Object.assign(new Error("Text is empty."), { status: 400 });
  }
  if (trimmed.length > 4000) {
    throw Object.assign(new Error("Text is too long."), { status: 400 });
  }

  const published = await sender.send({
    type: "message",
    payload: { text: trimmed },
  });
  wakePoll();
  return { messageId: published.messageId };
}

export function startPolling() {
  if (polling) return;
  polling = true;
  void pollLoop();
}

function wakePoll() {
  pollAgain = true;
  wakeWait();
}

async function pollLoop() {
  for (;;) {
    try {
      const page = await receiver.poll();
      for (const message of page.messages) {
        remember(message);
      }
      if (page.messages.length > 0) {
        await receiver.ack(page.messages.map((message) => message.id));
      }
      pollError = null;
    } catch (error) {
      pollError = error instanceof Error ? error.message : "Poll failed.";
      console.error(`Sable poll failed: ${pollError}`);
    }

    const wait = pollAgain ? 0 : Math.max(receiver.suggestedWaitMs, 1000);
    pollAgain = false;
    await sleep(wait);
  }
}

function remember(message) {
  if (seen.has(message.id)) return;
  seen.add(message.id);
  const payload = message.payload;
  const text =
    payload &&
    typeof payload === "object" &&
    "text" in payload &&
    typeof payload.text === "string"
      ? payload.text
      : JSON.stringify(payload);
  inbox.push({
    id: message.id,
    text,
    publishedAt: message.publishedAt,
  });
}

function sleep(ms) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      wakeWait = () => {};
      resolve();
    };
    const timer = setTimeout(finish, ms);
    wakeWait = finish;
  });
}
