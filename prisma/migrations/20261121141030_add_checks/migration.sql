-- CADIACI ERP: rules the database enforces itself.
-- Prisma cannot express CHECK constraints or partial indexes.
--
-- How to apply:
--   1. npx prisma migrate dev --name init          (creates the tables)
--   2. npx prisma migrate dev --create-only --name add_checks
--   3. paste this file into the new migration.sql, then run:
--      npx prisma migrate dev

-- ---------- Inventory ----------
ALTER TABLE stock
  ADD CONSTRAINT ck_stock_non_negative
  CHECK (on_hand >= 0 AND reserved >= 0 AND reserved <= on_hand);

ALTER TABLE inventory_transactions
  ADD CONSTRAINT ck_inv_tx_quantity_positive CHECK (quantity > 0),
  ADD CONSTRAINT ck_inv_tx_one_reference
  CHECK (num_nonnulls(requisition_item_id, issuance_slip_item_id, receiving_report_item_id) <= 1);

-- ---------- Requisition ----------
ALTER TABLE requisition_items
  ADD CONSTRAINT ck_req_items_qty
  CHECK (qty_requested > 0
     AND qty_reserved >= 0 AND qty_reserved <= qty_requested
     AND qty_issued   >= 0 AND qty_issued   <= qty_reserved);

ALTER TABLE requisitions
  ADD CONSTRAINT ck_req_returned_needs_reason
  CHECK (status <> 'RETURNED' OR return_reason IS NOT NULL);

-- ---------- Issuance ----------
ALTER TABLE issuance_slip_items
  ADD CONSTRAINT ck_is_items_qty CHECK (qty_issued > 0);

-- ---------- Purchasing ----------
ALTER TABLE budgets
  ADD CONSTRAINT ck_budget_month  CHECK (month BETWEEN 1 AND 12),
  ADD CONSTRAINT ck_budget_amount CHECK (allocated_amount >= 0);

ALTER TABLE replenishment_requests
  ADD CONSTRAINT ck_repf_type_requisition
  CHECK ((type = 'SHORTAGE'  AND requisition_id IS NOT NULL)
      OR (type = 'LOW_STOCK' AND requisition_id IS NULL));

ALTER TABLE replenishment_request_items
  ADD CONSTRAINT ck_repf_items_qty CHECK (qty_needed > 0);

ALTER TABLE quotation_items
  ADD CONSTRAINT ck_quote_items CHECK (qty > 0 AND unit_price >= 0);

-- only one selected quotation per replenishment request
CREATE UNIQUE INDEX ux_quotation_one_selected
  ON quotations (replenishment_request_id)
  WHERE is_selected;

ALTER TABLE po_items
  ADD CONSTRAINT ck_po_items_qty
  CHECK (qty_ordered > 0
     AND qty_received >= 0 AND qty_received <= qty_ordered
     AND unit_price >= 0);

-- ---------- Receiving ----------
ALTER TABLE receiving_report_items
  ADD CONSTRAINT ck_rr_items_qty
  CHECK (qty_delivered > 0
     AND qty_accepted >= 0
     AND qty_rejected >= 0
     AND qty_accepted + qty_rejected = qty_delivered);
