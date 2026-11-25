-- CHECK constraints untuk integritas data berat & saldo.
ALTER TABLE "member_accounts"
  ADD CONSTRAINT "member_accounts_balance_nonnegative" CHECK ("balanceGram" >= 0);

ALTER TABLE "deposit_items"
  ADD CONSTRAINT "deposit_items_weight_positive" CHECK ("weightGram" > 0);

ALTER TABLE "balance_ledger"
  ADD CONSTRAINT "balance_ledger_delta_positive" CHECK ("weightDeltaGram" > 0);

ALTER TABLE "balance_ledger"
  ADD CONSTRAINT "balance_ledger_after_nonnegative" CHECK ("weightAfterGram" >= 0);

ALTER TABLE "sorting_records"
  ADD CONSTRAINT "sorting_records_nonnegative"
  CHECK ("organicGram" >= 0 AND "inorganicGram" >= 0 AND "residueGram" >= 0);

ALTER TABLE "deposits"
  ADD CONSTRAINT "deposits_weight_positive" CHECK ("totalWeightGram" > 0);

ALTER TABLE "waste_prices"
  ADD CONSTRAINT "waste_prices_price_positive" CHECK ("pricePerKg" > 0);
