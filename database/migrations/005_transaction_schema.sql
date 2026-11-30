CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    retailer_id UUID NOT NULL REFERENCES retailers(id),
    distributor_id UUID REFERENCES distributors(id),
    order_id VARCHAR(100) NOT NULL UNIQUE,
    service VARCHAR(30) NOT NULL CHECK (service IN ('prepaid', 'dth', 'google_play')),
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    provider_commission NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (provider_commission >= 0),
    retailer_commission NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (retailer_commission >= 0),
    distributor_commission NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (distributor_commission >= 0),
    provider VARCHAR(50),
    provider_transaction_id VARCHAR(150),
    operator_transaction_id VARCHAR(150),
    idempotency_key VARCHAR(100) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'initiated' CHECK (status IN ( 'initiated', 'pending', 'success', 'failed', 'refunded' )),
    failure_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,


    UNIQUE (retailer_id, idempotency_key),
    UNIQUE (provider, provider_transaction_id),
    CHECK (retailer_commission + distributor_commission <= provider_commission),
    CHECK (distributor_id IS NOT NULL OR distributor_commission = 0)
);

CREATE TABLE IF NOT EXISTS prepaid_recharges (
    transaction_id UUID PRIMARY KEY REFERENCES transactions(id),
    mobile_number VARCHAR(10) NOT NULL CHECK (mobile_number ~ '^[6-9][0-9]{9}$'),
    operator_id VARCHAR(30) NOT NULL,
    operator_name VARCHAR(50) NOT NULL,
    circle_code VARCHAR(30) NOT NULL,
    circle_name VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS dth_recharges (
    transaction_id UUID PRIMARY KEY REFERENCES transactions(id),
    subscriber_id VARCHAR(30) NOT NULL,
    operator_id VARCHAR(30) NOT NULL,
    operator_name VARCHAR(50) NOT NULL,
    customer_name VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS google_play_recharges (
    transaction_id UUID PRIMARY KEY REFERENCES transactions(id),
    recipient_email VARCHAR(255),
    mobile_number VARCHAR(15),
    redemption_code TEXT,
    serial_number VARCHAR(150),
    expires_at TIMESTAMPTZ
);


CREATE TABLE IF NOT EXISTS wallet_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    retailer_id UUID NOT NULL REFERENCES retailers(id),
    transaction_id UUID REFERENCES transactions(id),
    type VARCHAR(10) NOT NULL CHECK (type IN ('debit', 'credit')),
    purpose VARCHAR(30) NOT NULL CHECK ( purpose IN ( 'recharge', 'commission', 'refund', 'add_money', 'commission_reversal' ) ),
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    opening_balance NUMERIC(14,2) NOT NULL CHECK (opening_balance >= 0),
    closing_balance NUMERIC(14,2) NOT NULL CHECK (closing_balance >= 0),
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (transaction_id, purpose),
    CHECK ( closing_balance = CASE WHEN type = 'credit' THEN opening_balance + amount ELSE opening_balance - amount END ) 
);

CREATE TABLE IF NOT EXISTS distributor_wallet_ledger (

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    distributor_id UUID NOT NULL REFERENCES distributors(id),
    transaction_id UUID REFERENCES transactions(id),
    type VARCHAR(10) NOT NULL CHECK (type IN ('debit', 'credit')),
    purpose VARCHAR(30) NOT NULL CHECK ( purpose IN ( 'commission', 'add_money', 'withdrawal', 'wallet_transfer', 'refund', 'commission_reversal' ) ),
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    opening_balance NUMERIC(14,2) NOT NULL CHECK (opening_balance >= 0),
    closing_balance NUMERIC(14,2) NOT NULL CHECK (closing_balance >= 0),
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),


    UNIQUE (transaction_id, purpose),
    CHECK ( closing_balance = CASE WHEN type = 'credit' THEN opening_balance + amount ELSE opening_balance - amount END )
);

CREATE INDEX IF NOT EXISTS idx_transactions_retailer ON transactions(retailer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);

CREATE INDEX IF NOT EXISTS idx_transactions_service ON transactions(service);

CREATE INDEX IF NOT EXISTS idx_wallet_ledger_retailer ON wallet_ledger(retailer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_distributor_wallet_ledger_retailer ON distributor_wallet_ledger(distributor_id, created_at DESC);

