-- Create the invoices table
CREATE TABLE public.invoices (
  id text PRIMARY KEY,
  amount numeric NOT NULL,
  fiat_value numeric NOT NULL,
  status text NOT NULL DEFAULT 'unpaid',
  lightning_invoice text NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  checkout_url text,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Set up Row Level Security (RLS)
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

-- Create policies (Optional: adjust based on your security needs)
-- This allows anyone with the service role key to insert/read (which bypasses RLS anyway),
-- but if you are using an anon key on the server, you might need this policy to allow inserts.
CREATE POLICY "Enable insert for all users" ON public.invoices
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Enable read access for all users" ON public.invoices
  FOR SELECT USING (true);
