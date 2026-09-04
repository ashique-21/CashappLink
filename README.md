# Pay Cash App by Jessica ⚡

Lightning-fast Bitcoin payments powered by [OpenNode](https://www.opennode.com). Accept BTC via the Lightning Network — your clients scan a QR code with Cash App, Strike, Muun, or any Lightning wallet.

![Pay Cash App Screenshot](https://via.placeholder.com/800x500/0a0a0f/8b5cf6?text=Pay+Cash+App+Lightning+Payments)

## Features

- ⚡ **Instant Lightning invoices** via OpenNode API
- 📱 **QR code payments** — scannable by Cash App and all Lightning wallets
- 💵 **USD-denominated** — preset amounts ($5–$50) or custom input
- 📋 **Copy invoice** to clipboard with one click
- 🔗 **Open in Wallet** deep link (`lightning:` URI)
- ⏱️ **Live countdown timer** for invoice expiration
- 🔄 **Auto-detect payment** — polls status every 3 seconds
- 🌙 **Premium dark theme** with glassmorphism design
- 📲 **Mobile-optimized** — responsive for phones

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vanilla HTML / CSS / JS |
| Backend | Node.js + Express |
| Payments | [OpenNode](https://www.opennode.com) Lightning API |
| QR Codes | `qrcode` (server-side generation) |
| Deployment | Vercel (serverless functions) |

## Quick Start

### 1. Clone & install

```bash
git clone https://github.com/YOUR_USERNAME/nexpay.git
cd nexpay
npm install
```

### 2. Configure

```bash
cp .env.example .env
```

Edit `.env` and add your OpenNode API key:

```env
OPENNODE_API_KEY=your_api_key_here
OPENNODE_ENV=live
```

> **Where to get your API key:** Log in to [OpenNode](https://www.opennode.com) → Settings → Integrations → API Keys. Use an **invoice** key (not withdrawal).

### 3. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Deploy to Vercel

### Option A: One-click deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/YOUR_USERNAME/nexpay&env=OPENNODE_API_KEY,OPENNODE_ENV)

### Option B: CLI

```bash
npm i -g vercel
vercel login
vercel              # first-time setup
vercel env add OPENNODE_API_KEY   # paste your key
vercel env add OPENNODE_ENV       # enter: live
vercel --prod       # deploy to production
```

After deploying, set the webhook URL in your OpenNode dashboard:

```
https://your-app.vercel.app/api/webhook
```

## How It Works

```
Client opens link → Selects amount → Clicks "Pay with Lightning"
         ↓
Backend calls OpenNode API → Creates Lightning invoice
         ↓
QR code + invoice displayed → Client scans with Cash App / wallet
         ↓
OpenNode confirms payment → Success screen shown ✅
```

## Project Structure

```
nexpay/
├── api/
│   ├── create-charge.js    # POST — Create Lightning invoice + QR
│   ├── charge-status.js    # GET  — Poll payment status
│   └── webhook.js          # POST — OpenNode payment webhook
├── public/
│   ├── index.html          # Payment page (3-state UI)
│   ├── styles.css          # Dark theme + glassmorphism
│   └── app.js              # Client-side payment logic
├── server.js               # Local dev server (Express)
├── vercel.json             # Vercel routing config
├── package.json
├── .env.example
└── .gitignore
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENNODE_API_KEY` | Yes | Your OpenNode API key (invoice permissions) |
| `OPENNODE_ENV` | No | `live` (default) or `dev` (testnet) |

## License

MIT
