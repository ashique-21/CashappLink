/**
 * POST /api/webhook
 *
 * Since we're using Lightning Address (LNURL-pay) directly,
 * there is no external payment processor sending webhooks.
 *
 * This endpoint is kept as a placeholder. If you later add a
 * Lightning node (e.g. LNbits, BTCPay) that can send webhooks,
 * you can implement the verification and Supabase update here.
 *
 * For now, payment confirmation is handled by:
 *  - The payer's wallet (Wallet of Satoshi, Cash App, etc.)
 *  - The recipient seeing the payment in their Wallet of Satoshi app
 */

const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
const supabase = (supabaseUrl && supabaseUrl.startsWith('http') && supabaseKey)
  ? createClient(supabaseUrl, supabaseKey)
  : null;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id, status } = req.body;

    if (!id || !status) {
      return res.status(400).json({ error: 'id and status are required.' });
    }

    console.log(`Webhook received — Payment ${id}: ${status}`);

    // Update Supabase if configured
    if (supabase) {
      const { error: updateError } = await supabase
        .from('invoices')
        .update({ status })
        .eq('id', id);

      if (updateError) {
        console.error(`Failed to update invoice ${id} in Supabase:`, updateError);
      } else {
        console.log(`Supabase: invoice ${id} updated to "${status}"`);
      }
    }

    return res.status(200).json({ status: 'ok' });
  } catch (error) {
    console.error('Webhook error:', error);
    return res.status(500).json({ error: 'Webhook processing failed' });
  }
};
