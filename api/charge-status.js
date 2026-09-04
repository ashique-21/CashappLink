/**
 * GET /api/charge-status?id=CHARGE_ID
 *
 * Since we're using Lightning Address (LNURL-pay) instead of a payment
 * processor, we can't poll an external API for status. Instead we:
 *  1. Check Supabase for the invoice record and its current status
 *  2. Return the status to the frontend
 *
 * Note: The webhook (or a background process) is responsible for marking
 * invoices as paid. For real-time detection, the frontend should use the
 * QR/deep link and rely on the payer's wallet confirmation.
 */

const QRCode = require('qrcode');
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
const supabase = (supabaseUrl && supabaseUrl.startsWith('http') && supabaseKey)
  ? createClient(supabaseUrl, supabaseKey)
  : null;

module.exports = async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: 'Charge ID is required' });
  }

  try {
    // If Supabase is configured, look up the invoice record
    if (supabase) {
      const { data, error } = await supabase
        .from('invoices')
        .select('*')
        .eq('id', id)
        .single();

      if (error || !data) {
        return res.status(404).json({ error: 'Invoice not found.' });
      }

      let qrCodeDataUrl = null;
      let lightningUri = null;

      if (data.lightning_invoice) {
        lightningUri = `https://cash.app/launch/lightning/${data.lightning_invoice}`;
        qrCodeDataUrl = await QRCode.toDataURL(lightningUri, {
          width: 400,
          margin: 2,
          color: { dark: '#000000', light: '#00000000' },
          errorCorrectionLevel: 'M',
        });
      }

      return res.status(200).json({
        id: data.id,
        status: data.status,       // 'unpaid', 'paid', 'expired'
        amount: data.amount,       // sats
        fiatValue: data.fiat_value, // USD
        lightningInvoice: data.lightning_invoice,
        lightningUri,
        qrCode: qrCodeDataUrl,
        expiresAt: Math.floor(new Date(data.expires_at).getTime() / 1000),
      });
    }

    // If no Supabase: we can't track status without a payment processor.
    // Return a 'pending' response — the frontend should rely on the deep link.
    return res.status(200).json({
      id,
      status: 'unknown',
      message: 'Database not configured. Cannot track payment status automatically.',
    });

  } catch (error) {
    console.error('Status check error:', error.message);
    return res.status(500).json({
      error: 'Failed to check payment status.',
      details: error.message,
    });
  }
};
