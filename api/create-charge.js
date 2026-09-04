/**
 * POST /api/create-charge
 *
 * Creates a Lightning invoice by resolving the operator's Lightning Address
 * via the LNURL-pay protocol. No third-party payment processor required.
 *
 * Flow:
 *  1. Convert Lightning Address → LNURL endpoint URL
 *  2. GET the LNURL metadata (min/max amounts, callback URL)
 *  3. GET the callback URL with the desired amount in millisatoshis
 *  4. Receive a BOLT11 invoice (pr field)
 *  5. Generate QR code & return to frontend
 */

const QRCode = require('qrcode');
const { createClient } = require('@supabase/supabase-js');

// ---- Supabase (optional) ----
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
const supabase = (supabaseUrl && supabaseUrl.startsWith('http') && supabaseKey)
  ? createClient(supabaseUrl, supabaseKey)
  : null;

// ---- Helpers ----

/**
 * Resolve a Lightning Address (user@domain.com) to its LNURL-pay metadata.
 * Returns: { callback, minSendable, maxSendable, metadata, tag }
 */
async function resolveLightningAddress(lightningAddress) {
  const [user, domain] = lightningAddress.split('@');
  if (!user || !domain) {
    throw new Error(`Invalid Lightning Address format: ${lightningAddress}`);
  }

  const lnurlEndpoint = `https://${domain}/.well-known/lnurlp/${user}`;
  const response = await fetch(lnurlEndpoint);

  if (!response.ok) {
    throw new Error(`Failed to resolve Lightning Address. Status: ${response.status}`);
  }

  const data = await response.json();

  if (data.tag !== 'payRequest') {
    throw new Error('Lightning Address did not return a valid payRequest.');
  }

  return data;
}

/**
 * Request a BOLT11 invoice from the LNURL callback URL.
 * @param {string} callbackUrl - From the LNURL metadata
 * @param {number} amountMsat  - Amount in millisatoshis
 * @returns {{ pr: string }} - pr is the BOLT11 invoice string
 */
async function fetchInvoice(callbackUrl, amountMsat) {
  const url = new URL(callbackUrl);
  url.searchParams.set('amount', Math.round(amountMsat).toString());

  const response = await fetch(url.toString());

  if (!response.ok) {
    throw new Error(`Invoice request failed. Status: ${response.status}`);
  }

  const data = await response.json();

  if (data.status === 'ERROR' || data.reason) {
    throw new Error(`LNURL error: ${data.reason || 'Unknown error'}`);
  }

  if (!data.pr) {
    throw new Error('No invoice (pr) returned from Lightning Address.');
  }

  return data;
}

// ---- Handler ----

module.exports = async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  // ---- Validate input ----
  const { amount } = req.body;
  const parsedAmount = parseFloat(amount);

  if (!parsedAmount || parsedAmount < 1 || parsedAmount > 10000) {
    return res.status(400).json({ error: 'Amount must be between $1 and $10,000' });
  }

  // ---- Get Lightning Address from env ----
  const lightningAddress = process.env.LIGHTNING_ADDRESS;
  if (!lightningAddress) {
    return res.status(500).json({ error: 'LIGHTNING_ADDRESS is not configured on the server.' });
  }

  // ---- Add 2% service fee ----
  const FEE_PERCENT = 0.02; // 2%
  const totalAmount = parseFloat((parsedAmount * (1 + FEE_PERCENT)).toFixed(2));
  const feeAmount = parseFloat((totalAmount - parsedAmount).toFixed(2));

  // ---- Get BTC/USD rate to convert USD → sats ----
  let btcPriceUsd;
  try {
    const priceRes = await fetch('https://api.coinbase.com/v2/prices/BTC-USD/spot');
    const priceData = await priceRes.json();
    btcPriceUsd = parseFloat(priceData?.data?.amount);
    if (!btcPriceUsd) throw new Error('Could not parse BTC price');
  } catch (e) {
    console.error('BTC price fetch failed:', e.message);
    return res.status(500).json({ error: 'Failed to fetch BTC/USD exchange rate. Please try again.' });
  }

  // USD → sats → millisats (use totalAmount including 2% fee)
  const sats = (totalAmount / btcPriceUsd) * 100_000_000;
  const msats = Math.round(sats * 1000);


  try {
    // Step 1: Resolve Lightning Address → LNURL metadata
    const lnurlMeta = await resolveLightningAddress(lightningAddress);

    // Step 2: Validate against min/max sendable
    if (msats < lnurlMeta.minSendable) {
      return res.status(400).json({
        error: `Amount too small. Minimum is ${Math.ceil(lnurlMeta.minSendable / 1000)} sats.`
      });
    }
    if (msats > lnurlMeta.maxSendable) {
      return res.status(400).json({
        error: `Amount too large. Maximum is ${Math.floor(lnurlMeta.maxSendable / 1000)} sats.`
      });
    }

    // Step 3: Request BOLT11 invoice
    const invoiceData = await fetchInvoice(lnurlMeta.callback, msats);
    const bolt11 = invoiceData.pr;

    // Step 4: Generate unique charge ID (hash-based for tracking)
    const chargeId = `lna_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // Step 5: Build Cash App deep link and QR code
    const lightningUri = `https://cash.app/launch/lightning/${bolt11}`;
    const qrCodeDataUrl = await QRCode.toDataURL(lightningUri, {
      width: 400,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#00000000', // transparent background
      },
      errorCorrectionLevel: 'M',
    });

    // Step 6: Save to Supabase (optional)
    // Note: expires_at is not always available from LNURL; default to 10 mins from now
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    if (supabase) {
      const { error: supabaseError } = await supabase
        .from('invoices')
        .insert([{
          id: chargeId,
          amount: Math.round(sats),         // in sats
          fiat_value: totalAmount,          // in USD (with 2% fee)
          status: 'unpaid',
          lightning_invoice: bolt11,
          expires_at: expiresAt,
          checkout_url: lightningUri,
        }]);

      if (supabaseError) {
        console.error('Failed to store invoice in Supabase:', supabaseError);
      }
    } else {
      console.warn('Supabase not configured. Invoice not saved to database.');
    }

    return res.status(200).json({
      id: chargeId,
      amount: Math.round(sats),       // sats
      baseAmount: parsedAmount,       // e.g. 1.00
      feeAmount: feeAmount,           // e.g. 0.02
      fiatValue: totalAmount,         // e.g. 1.02
      btcPriceUsd,
      status: 'unpaid',
      lightningInvoice: bolt11,
      lightningUri,
      qrCode: qrCodeDataUrl,
      expiresAt: Math.floor(new Date(expiresAt).getTime() / 1000),
    });

  } catch (error) {
    console.error('Lightning Address error:', error.message);
    return res.status(500).json({
      error: 'Failed to create payment. Please try again.',
      details: error.message,
    });
  }
};
