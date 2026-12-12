-- Meu Patrimônio V10 — campos para arquivar investimentos resgatados
-- Execute no Supabase > SQL Editor > New query. Não apaga dados existentes.

ALTER TABLE public.investments
  ADD COLUMN IF NOT EXISTS redeemed_amount numeric(16,2),
  ADD COLUMN IF NOT EXISTS redeemed_date date;

GRANT SELECT, INSERT, UPDATE ON TABLE public.investments TO authenticated;
GRANT SELECT, INSERT ON TABLE public.transactions TO authenticated;

-- Os registros existentes continuam com status active.
-- O site identifica vencimentos passados como “aguardando resgate”, sem encerrar automaticamente.
