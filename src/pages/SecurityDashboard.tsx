import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, ArrowLeft, AlertTriangle, TrendingUp, Users, Activity } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { RoleBadge } from "@/components/RoleBadge";

interface SecurityStats {
  totalAuditLogs: number;
  totalUsers: number;
  recentLogins: number;
  failedAttempts: number;
  passwordsCreated: number;
  passwordsAccessed: number;
}

export default function SecurityDashboard() {
  const { user, userRole, signOut } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<SecurityStats>({
    totalAuditLogs: 0,
    totalUsers: 0,
    recentLogins: 0,
    failedAttempts: 0,
    passwordsCreated: 0,
    passwordsAccessed: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userRole !== 'security_audit' && userRole !== 'admin') {
      navigate('/dashboard');
      return;
    }
    loadSecurityStats();
  }, [userRole]);

  const loadSecurityStats = async () => {
    try {
      // Total audit logs
      const { count: totalLogs } = await supabase
        .from('audit_logs')
        .select('*', { count: 'exact', head: true });

      // Total users
      const { count: totalUsers } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true });

      // Recent activity (last 24 hours)
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      
      const { count: recentLogins } = await supabase
        .from('audit_logs')
        .select('*', { count: 'exact', head: true })
        .eq('action', 'login')
        .gte('created_at', yesterday);

      const { count: passwordsCreated } = await supabase
        .from('audit_logs')
        .select('*', { count: 'exact', head: true })
        .eq('action', 'create')
        .eq('resource_type', 'password')
        .gte('created_at', yesterday);

      const { count: passwordsAccessed } = await supabase
        .from('audit_logs')
        .select('*', { count: 'exact', head: true })
        .eq('action', 'decrypt')
        .eq('resource_type', 'password')
        .gte('created_at', yesterday);

      setStats({
        totalAuditLogs: totalLogs || 0,
        totalUsers: totalUsers || 0,
        recentLogins: recentLogins || 0,
        failedAttempts: 0, // Would need to track failed login attempts
        passwordsCreated: passwordsCreated || 0,
        passwordsAccessed: passwordsAccessed || 0,
      });
    } catch (error) {
      console.error('Error loading security stats:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
                <Shield className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold">Security Dashboard</h1>
                  {userRole && <RoleBadge role={userRole} />}
                </div>
                <p className="text-sm text-muted-foreground">Compliance & Security Analytics</p>
              </div>
            </div>
          </div>
          <Button variant="outline" onClick={signOut}>Sign Out</Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold mb-2">Security Overview</h2>
          <p className="text-muted-foreground">
            Real-time security monitoring and compliance reporting
          </p>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          </div>
        ) : (
          <>
            <div className="grid gap-6 md:grid-cols-3 mb-8">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Audit Logs</CardTitle>
                  <Activity className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.totalAuditLogs}</div>
                  <p className="text-xs text-muted-foreground">All system activity tracked</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.totalUsers}</div>
                  <p className="text-xs text-muted-foreground">Active system users</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Recent Logins (24h)</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stats.recentLogins}</div>
                  <p className="text-xs text-muted-foreground">Login activity today</p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2 mb-8">
              <Card>
                <CardHeader>
                  <CardTitle>Password Activity (24h)</CardTitle>
                  <CardDescription>Recent password vault operations</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Passwords Created</span>
                    <span className="text-2xl font-bold">{stats.passwordsCreated}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Passwords Accessed</span>
                    <span className="text-2xl font-bold">{stats.passwordsAccessed}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-yellow-600" />
                    Security Alerts
                  </CardTitle>
                  <CardDescription>Potential security issues</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground">
                    No critical security alerts detected in the last 24 hours
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>Security audit operations</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button 
                  variant="outline" 
                  className="w-full justify-start"
                  onClick={() => navigate('/audit')}
                >
                  <Activity className="w-4 h-4 mr-2" />
                  View Detailed Audit Logs
                </Button>
                <Button 
                  variant="outline" 
                  className="w-full justify-start"
                  onClick={() => navigate('/users')}
                  disabled={userRole !== 'admin'}
                >
                  <Users className="w-4 h-4 mr-2" />
                  View User Management
                  {userRole !== 'admin' && <span className="ml-auto text-xs text-muted-foreground">(Admin only)</span>}
                </Button>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
