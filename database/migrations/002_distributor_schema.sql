CREATE TABLE IF NOT EXISTS distributors (
   id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
   business_name VARCHAR(150) NOT NULL,
   distributor_name VARCHAR(150) NOT NULL,
   phone VARCHAR(10) NOT NULL UNIQUE,
   email VARCHAR(255) NOT NULL UNIQUE,
   business_address TEXT NOT NULL,
   pan VARCHAR(10) NOT NULL UNIQUE,
   adhar VARCHAR(12) NOT NULL UNIQUE,
   gst VARCHAR(15) UNIQUE,
   distributor_image_link TEXT NOT NULL,
   distributor_slug VARCHAR(100) NOT NULL UNIQUE,
   is_phone_verified BOOLEAN DEFAULT false,
   is_email_verified BOOLEAN DEFAULT false,
   status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'active', 'suspended', 'closed')),
   remark TEXT,
   login_locked_until TIMESTAMPTZ,
   failed_login_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_login_attempts >= 0),
   credentials_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
   created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
   updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
   last_login_at TIMESTAMPTZ,

   CONSTRAINT unique_distributor_phone UNIQUE (phone),
   CONSTRAINT unique_distributor_email UNIQUE (email)
);

CREATE TABLE IF NOT EXISTS distributor_wallets (
    distributor_id UUID PRIMARY KEY REFERENCES distributors(id),
    balance NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ditributor_accounts (
   id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
   distributor_id UUID NOT NULL REFERENCES distributors(id),
   bank_account_holder VARCHAR(150) NOT NULL ,
   bank_name VARCHAR(150) NOT NULL,
   bank_account_number VARCHAR(18) NOT NULL,
   bank_ifsc VARCHAR(11) NOT NULL,
   status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'verified', 'rejected' )),
   remark TEXT,
   created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()

);

CREATE TABLE IF NOT EXISTS ditributor_withrawal_requests (
   id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
   distributor_id UUID NOT NULL REFERENCES distributors(id),
   account_id UUID NOT NULL REFERENCES ditributor_accounts(id),
   status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'successfull', 'rejected' )),
   remark TEXT,
   created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
   updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()

);

CREATE TABLE IF NOT EXISTS distributors_otps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
   email VARCHAR(255) NOT NULL REFERENCES distributors(email) ON DELETE CASCADE ON UPDATE CASCADE,
   phone VARCHAR(255) NOT NULL REFERENCES distributors(phone) ON DELETE CASCADE ON UPDATE CASCADE,
   otp TEXT NOT NULL,
   purpose VARCHAR(20) NOT NULL CHECK (purpose IN ('verify', 'reset')),
   failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
   is_verified BOOLEAN NOT NULL DEFAULT FALSE,
   created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
   expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '10 minutes'),
   
   UNIQUE (phone, purpose),
   UNIQUE (email, purpose),
   CHECK (expires_at > created_at)
);

CREATE TABLE IF NOT EXISTS distributor_update_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    distributor_id UUID  NOT NULL  REFERENCES distributors(id) ON DELETE CASCADE,
    requested_data JSONB NOT NULL CHECK(requested_data <> '{}'::jsonb),
    status VARCHAR(100) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
    remark TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ,
    rejected_at TIMESTAMPTZ
);


