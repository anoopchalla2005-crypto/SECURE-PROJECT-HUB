-- Add theme preference to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS theme_preference text DEFAULT 'system';

-- Add password health columns to password_vaults
ALTER TABLE public.password_vaults ADD COLUMN IF NOT EXISTS strength_score integer DEFAULT 0;
ALTER TABLE public.password_vaults ADD COLUMN IF NOT EXISTS last_changed timestamp with time zone DEFAULT now();
ALTER TABLE public.password_vaults ADD COLUMN IF NOT EXISTS is_compromised boolean DEFAULT false;
ALTER TABLE public.password_vaults ADD COLUMN IF NOT EXISTS expires_at timestamp with time zone;
ALTER TABLE public.password_vaults ADD COLUMN IF NOT EXISTS expiry_reminder_sent boolean DEFAULT false;

-- Create TOTP codes table for 2FA backup codes
CREATE TABLE IF NOT EXISTS public.totp_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  service_name text NOT NULL,
  encrypted_secret text NOT NULL,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Enable RLS on totp_codes
ALTER TABLE public.totp_codes ENABLE ROW LEVEL SECURITY;

-- RLS policies for totp_codes
CREATE POLICY "Users can manage their own TOTP codes"
ON public.totp_codes
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Create shared_passwords table
CREATE TABLE IF NOT EXISTS public.shared_passwords (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  password_id uuid NOT NULL REFERENCES public.password_vaults(id) ON DELETE CASCADE,
  shared_by uuid NOT NULL,
  shared_with uuid NOT NULL,
  permission text NOT NULL DEFAULT 'view' CHECK (permission IN ('view', 'edit')),
  shared_at timestamp with time zone DEFAULT now() NOT NULL,
  expires_at timestamp with time zone
);

-- Enable RLS on shared_passwords
ALTER TABLE public.shared_passwords ENABLE ROW LEVEL SECURITY;

-- RLS policies for shared_passwords
CREATE POLICY "Users can view passwords shared with them"
ON public.shared_passwords
FOR SELECT
USING (auth.uid() = shared_with OR auth.uid() = shared_by);

CREATE POLICY "Users can share their own passwords"
ON public.shared_passwords
FOR INSERT
WITH CHECK (auth.uid() = shared_by);

CREATE POLICY "Users can revoke their shares"
ON public.shared_passwords
FOR DELETE
USING (auth.uid() = shared_by);

-- Policy for viewing shared passwords in password_vaults
CREATE POLICY "Users can view passwords shared with them"
ON public.password_vaults
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.shared_passwords 
    WHERE password_id = id 
    AND shared_with = auth.uid()
    AND (expires_at IS NULL OR expires_at > now())
  )
);

-- Trigger for updated_at on totp_codes
CREATE TRIGGER update_totp_codes_updated_at
BEFORE UPDATE ON public.totp_codes
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();