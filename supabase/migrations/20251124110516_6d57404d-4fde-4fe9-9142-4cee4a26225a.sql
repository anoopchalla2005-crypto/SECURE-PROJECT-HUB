-- Drop existing audit_logs policies
DROP POLICY IF EXISTS "Privileged roles can view all audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Regular users can view their own audit logs" ON public.audit_logs;

-- Create new policy: Only security_audit role can view all audit logs
CREATE POLICY "Security audit can view all audit logs"
ON public.audit_logs
FOR SELECT
USING (has_role(auth.uid(), 'security_audit'::app_role));

-- Keep the insert policy unchanged
-- (System can insert audit logs policy already exists)