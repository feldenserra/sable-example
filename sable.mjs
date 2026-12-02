import { createBotBridge, createBotBridgeReceiver } from "@michaelserra.dev/sable-sdk";

const channelId = process.env.SABLE_CHANNEL_ID;
const publishToken = process.env.SABLE_PUBLISH_TOKEN;
const receiverToken = process.env.SABLE_RECEIVER_TOKEN;
const passphrase = process.env.SABLE_PASSPHRASE;

const sender = createBotBridge({ channelId, publishToken, passphrase });
const published = await sender.send({
  type: "task.created",
  payload: { taskId: "123" },
});

const receiver = createBotBridgeReceiver({ channelId, receiverToken, passphrase });
const page = await receiver.poll();
const message = page.messages.find((item) => item.id === published.messageId);
if (!message) {
  throw new Error("The published message was not in the first poll page.");
}
console.log(message.payload);
await receiver.ack([message.id]);
