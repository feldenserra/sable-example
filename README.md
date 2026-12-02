# Sable example

A small Vite app for a [Sable](https://sable.michaelserra.dev) channel. It uses [`@michaelserra.dev/sable-sdk`](https://www.npmjs.com/package/@michaelserra.dev/sable-sdk), the same package behind `sable.mjs`.

Sable carries messages between your own programs. You choose a passphrase. The SDK encrypts before a message leaves and decrypts when it comes back. [sable.michaelserra.dev](https://sable.michaelserra.dev) stores the encrypted envelope and checks the channel credential. The passphrase stays with you. Sign-in is an email code, and the dashboard never asks for the passphrase or shows the message text.

A free bot on that site gives you the channel id, the publish token, and the receiver token. You pick the passphrase yourself. Use the same one to send and to receive. It needs to be 12 to 128 characters.

## Run it

You need Node.js 22.22 or newer.

```bash
git clone https://github.com/feldenserra/sable-example.git
cd sable-example
npm install
```

Create `.env.local` in the project root and put your own bot values in it. Git already ignores that file.

```
SABLE_CHANNEL_ID=chan_...
SABLE_PUBLISH_TOKEN=sable_pub_...
SABLE_RECEIVER_TOKEN=sable_rcv_...
SABLE_PASSPHRASE=a passphrase you choose
```

Start the app:

```bash
npm run dev
```

Open the local URL Vite prints. The left side sends. Whatever you type goes out as `{ text: "..." }`. The right side fills in when a poll decrypts the message. **Send 3** and **Send 4** publish that many messages together, so you can watch one poll bring back a batch. **Clear** only empties the list on the page.

The page talks to the Vite dev server. That server is the one holding the tokens and the passphrase. It publishes through the SDK, polls the channel, decrypts each message, and acknowledges it after the page can show it. Leave the dev server running and a refresh still shows what it has already polled. Restart the server and that on-screen list starts over.

## `sable.mjs`

The script is the SDK without the page. It publishes one `task.created` message, polls until that message is there, prints the payload, and acknowledges it.

```bash
node --env-file=.env.local sable.mjs
```
