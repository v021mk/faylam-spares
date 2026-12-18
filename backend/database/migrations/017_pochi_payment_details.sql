BEGIN;

ALTER TABLE sales
ADD COLUMN IF NOT EXISTS mpesa_transaction_code VARCHAR(32);

ALTER TABLE sales
ADD COLUMN IF NOT EXISTS payment_status VARCHAR(20)
NOT NULL DEFAULT 'not_applicable';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'sales_payment_status_check'
    ) THEN
        ALTER TABLE sales
        ADD CONSTRAINT sales_payment_status_check
        CHECK (
            payment_status IN (
                'not_applicable',
                'recorded',
                'verified'
            )
        );
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS
sales_mpesa_transaction_code_unique
ON sales (UPPER(BTRIM(mpesa_transaction_code)))
WHERE mpesa_transaction_code IS NOT NULL
AND BTRIM(mpesa_transaction_code) <> '';

COMMIT;
