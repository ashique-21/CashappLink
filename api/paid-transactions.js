const axios = require('axios');
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

/**
 * GET /api/paid-transactions
 *
 * Fetches paid charges from OpenNode via GET /v2/charges.
 *
 * Query params:
 *   page     - Page number (default: 1)
 *   pageSize - Items per page (default: 10)
 *   search   - Search by id, description, email, or address
 *   sync     - If "true", also update matching Supabase records to "paid"
 */
module.exports = async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.OPENNODE_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'OPENNODE_API_KEY is not configured.' });
  }

  const env = process.env.OPENNODE_ENV || 'dev';
  const baseUrl = env === 'live'
    ? 'https://api.opennode.com'
    : 'https://dev-api.opennode.com';

  // Pagination & search from query params
  const page = parseInt(req.query.page, 10) || 1;
  const pageSize = parseInt(req.query.pageSize, 10) || 10;
  const search = req.query.search || '';

  try {
    // Call the OpenNode v2 paid charges endpoint directly
    const response = await axios.get(`${baseUrl}/v2/charges`, {
      headers: {
        'Authorization': apiKey,
        'Content-Type': 'application/json',
      },
      params: {
        page,
        pageSize,
        ...(search && { search }),
      },
      timeout: 15000,
    });

    const result = response.data?.data || {};
    const items = result.items || [];
    const totalItems = result.totalItems || 0;
    const foundItems = result.foundItems || 0;

    // If sync query param is set and Supabase is configured, update local records
    const shouldSync = req.query.sync === 'true';

    if (shouldSync && supabase) {
      let synced = 0;

      for (const charge of items) {
        const { error: updateError } = await supabase
          .from('invoices')
          .update({ status: 'paid' })
          .eq('id', charge.id)
          .in('status', ['unpaid', 'processing']);

        if (!updateError) {
          synced++;
        }
      }

      return res.status(200).json({
        message: 'Paid transactions fetched and synced.',
        page,
        pageSize,
        totalItems,
        foundItems,
        synced,
        transactions: items.map(formatCharge),
      });
    }

    return res.status(200).json({
      message: 'Paid transactions fetched from OpenNode.',
      page,
      pageSize,
      totalItems,
      foundItems,
      transactions: items.map(formatCharge),
    });

  } catch (error) {
    console.error('Paid transactions error:', error.response?.data || error.message);
    return res.status(500).json({
      error: 'Failed to fetch paid transactions.',
      details: error.response?.data?.message || error.message,
    });
  }
};

/**
 * Format a raw OpenNode charge object into a clean response shape.
 */
function formatCharge(charge) {
  return {
    id: charge.id,
    description: charge.description,
    amount: charge.price,
    status: charge.status,
    fee: charge.fee,
    fiatValue: charge.fiat_value,
    netFiatValue: charge.net_fiat_value,
    currency: charge.currency,
    paymentMethod: charge.payment_method,
    address: charge.address,
    metadata: charge.metadata,
    createdAt: charge.created_at,
    settledAt: charge.settled_at,
    notes: charge.notes,
    orderId: charge.order_id,
  };
}
