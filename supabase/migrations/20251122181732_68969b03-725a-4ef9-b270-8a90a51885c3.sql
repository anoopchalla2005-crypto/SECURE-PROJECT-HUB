-- Step 1: Drop all policies that depend on app_role
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Users can view their own audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Users can manage their own passwords" ON public.password_vaults;
DROP POLICY IF EXISTS "Managers can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Security Audit can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;
DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;

-- Step 2: Drop has_role function
DROP FUNCTION IF EXISTS public.has_role(uuid, app_role);

-- Step 3: Remove default temporarily
ALTER TABLE public.user_roles ALTER COLUMN role DROP DEFAULT;

-- Step 4: Create new enum type with all 5 roles
CREATE TYPE public.app_role_new AS ENUM ('admin', 'manager', 'security_audit', 'user', 'read_only');

-- Step 5: Update user_roles table to new enum
ALTER TABLE public.user_roles
  ALTER COLUMN role TYPE public.app_role_new
  USING (role::text::public.app_role_new);

-- Step 6: Drop old enum and rename new one
DROP TYPE public.app_role;
ALTER TYPE public.app_role_new RENAME TO app_role;

-- Step 7: Restore default
ALTER TABLE public.user_roles ALTER COLUMN role SET DEFAULT 'user'::app_role;

-- Step 8: Recreate has_role function with new enum
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Step 9: Create helper function to check multiple roles
CREATE OR REPLACE FUNCTION public.has_any_role(_user_id uuid, _roles app_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = ANY(_roles)
  )
$$;

-- Step 10: Create function to get user's primary role
CREATE OR REPLACE FUNCTION public.get_user_role(_user_id uuid)
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.user_roles
  WHERE user_id = _user_id
  ORDER BY 
    CASE role
      WHEN 'admin' THEN 1
      WHEN 'manager' THEN 2
      WHEN 'security_audit' THEN 3
      WHEN 'user' THEN 4
      WHEN 'read_only' THEN 5
    END
  LIMIT 1
$$;

-- Step 11: Recreate RLS policies for password_vaults
CREATE POLICY "Users can manage their own passwords"
  ON public.password_vaults FOR ALL
  USING (
    auth.uid() = user_id AND 
    public.has_any_role(auth.uid(), ARRAY['user'::app_role, 'manager'::app_role, 'admin'::app_role])
  );

CREATE POLICY "Admins can view all passwords"
  ON public.password_vaults FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can view all passwords"
  ON public.password_vaults FOR SELECT
  USING (public.has_role(auth.uid(), 'manager'::app_role));

CREATE POLICY "Read only users can view their own passwords"
  ON public.password_vaults FOR SELECT
  USING (
    auth.uid() = user_id AND 
    public.has_role(auth.uid(), 'read_only'::app_role)
  );

-- Step 12: Recreate RLS policies for audit_logs
CREATE POLICY "Privileged roles can view all audit logs"
  ON public.audit_logs FOR SELECT
  USING (
    public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'manager'::app_role, 'security_audit'::app_role])
  );

CREATE POLICY "Regular users can view their own audit logs"
  ON public.audit_logs FOR SELECT
  USING (
    auth.uid() = user_id AND 
    public.has_any_role(auth.uid(), ARRAY['user'::app_role, 'read_only'::app_role])
  );

CREATE POLICY "System can insert audit logs"
  ON public.audit_logs FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Step 13: Recreate RLS policies for profiles
CREATE POLICY "Privileged roles can view all profiles"
  ON public.profiles FOR SELECT
  USING (
    public.has_any_role(auth.uid(), ARRAY['admin'::app_role, 'manager'::app_role, 'security_audit'::app_role])
  );

CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Step 14: Recreate RLS policies for user_roles
CREATE POLICY "Admins can manage all roles"
  ON public.user_roles FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can view and manage basic roles"
  ON public.user_roles FOR ALL
  USING (
    public.has_role(auth.uid(), 'manager'::app_role) AND
    role IN ('user'::app_role, 'read_only'::app_role)
  );

CREATE POLICY "Security Audit can view all roles"
  ON public.user_roles FOR SELECT
  USING (public.has_role(auth.uid(), 'security_audit'::app_role));

CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id);

-- Step 15: Update handle_new_user function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  );
  
  -- Assign default 'user' role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user'::app_role);
  
  RETURN NEW;
END;
$$;