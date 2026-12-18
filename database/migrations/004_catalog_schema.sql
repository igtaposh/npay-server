CREATE TABLE IF NOT EXISTS service_operators (
    id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    service VARCHAR(20) NOT NULL CHECK (service IN ('prepaid', 'dth', 'google-play')),
    logo_url TEXT,
    account_label VARCHAR(100),
    account_digits SMALLINT CHECK (account_digits BETWEEN 1 AND 30),
    min_amount NUMERIC(14,2) NOT NULL DEFAULT 1 CHECK (min_amount > 0),
    max_amount NUMERIC(14,2) NOT NULL DEFAULT 100000 CHECK (max_amount >= min_amount),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id, service)
);

CREATE TABLE IF NOT EXISTS telecom_circles (
    id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS prepaid_plans (
    id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
    operator_id UUID NOT NULL REFERENCES service_operators(id),
    circle_id UUID REFERENCES telecom_circles(id),
    category VARCHAR(20) NOT NULL ,
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    validity VARCHAR(100),
    validity_days INTEGER,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
   
    UNIQUE (id, operator_id)
);


CREATE TABLE IF NOT EXISTS distributor_commission_slabs (
    id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
    distributor_id UUID NOT NULL REFERENCES distributors(id),
    operator_id UUID NOT NULL REFERENCES service_operators(id),
    rate NUMERIC(7,4) NOT NULL CHECK (rate BETWEEN 0 AND 100),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (distributor_id, operator_id)
);



CREATE TABLE IF NOT EXISTS retailer_commission_slabs (
    id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
    retailer_id UUID NOT NULL REFERENCES retailers(id),
    operator_id UUID NOT NULL REFERENCES service_operators(id),
    rate NUMERIC(7,4) NOT NULL CHECK (rate BETWEEN 0 AND 100),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (retailer_id, operator_id)
);
