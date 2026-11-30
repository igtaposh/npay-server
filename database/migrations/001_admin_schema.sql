CREATE TABLE IF NOT EXISTS admins(
   id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
   name VARCHAR(200) NOT NULL,
   email VARCHAR(255) NOT NULL UNIQUE,
   phone VARCHAR(10),
   whatsapp VARCHAR(10),
   position VARCHAR(100) NOT NULL,
   image_url TEXT,
   is_email_verified BOOLEAN DEFAULT false,
   password_hash TEXT,
   login_locked_until TIMESTAMPTZ,
   failed_login_attempts INTEGER DEFAULT 0 CHECK (failed_login_attempts >= 0),
   credentials_changed_at TIMESTAMPTZ,
   created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
   updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
   last_login_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS team_contacts (
    id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
    role VARCHAR(20) NOT NULL,
    role_full VARCHAR(200) NOT NULL,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    whatsapp VARCHAR(20),
    image_url TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS developer_details (
    id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    company VARCHAR(150) NOT NULL,
    role VARCHAR(150) NOT NULL,
    github VARCHAR(150),
    instagram VARCHAR(150),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS privacy_policy (
   id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
   title VARCHAR(200) NOT NULL,
   text TEXT NOT NULL,
   created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
   updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS company_details (
   id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
   head_office TEXT NOT NULL,
   sub_office JSONB,
   email VARCHAR(255) NOT NULL,
   phone VARCHAR(10) NOT NULL,
   whatsapp VARCHAR(10),
   work_hours VARCHAR(150),
   created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
   updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT company_email_format
        CHECK (email ~ '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'),
    CONSTRAINT company_phone_format
        CHECK (phone ~ '^[6-9]\d{9}$')
);

CREATE TABLE IF NOT EXISTS faq (
   id UUID NOT NULL PRIMARY KEY DEFAULT gen_random_uuid(),
   question VARCHAR(200) NOT NULL,
   answer TEXT NOT NULL,
   created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
   updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS admins_email_key ON admins (email);

CREATE TABLE IF NOT EXISTS admin_otps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
   email VARCHAR(255) NOT NULL REFERENCES admins(email) ON DELETE CASCADE ON UPDATE CASCADE,
   otp TEXT NOT NULL,
   purpose VARCHAR(20) NOT NULL CHECK (purpose IN ('verify', 'reset')),
   failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
   is_verified BOOLEAN NOT NULL DEFAULT FALSE,
   created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
   expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '10 minutes'),
   
   UNIQUE (email, purpose),
   CHECK (expires_at > created_at)
);

