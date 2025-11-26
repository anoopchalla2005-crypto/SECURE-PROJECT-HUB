import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Key, Users, Activity, Lock, Plus, Heart, Clock, KeyRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function Dashboard() {
  const { user, userRole, isAdmin, isManager, isSecurityAudit, signOut } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalPasswords: 0,
    totalUsers: 0,
    recentActivity: 0,
    weakPasswords: 0,
    expiringPasswords: 0,
  });

  useEffect(() => {
    loadStats();
  }, [user]);

  const loadStats = async () => {
    if (!user) return;

    try {
      // Load password count
      const { count: passwordCount } = await supabase
        .from('password_vaults')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);

      // Load weak passwords count
      const { count: weakCount } = await supabase
        .from('password_vaults')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .lt('strength_score', 50);

      // Load expiring passwords count
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
      const { count: expiringCount } = await supabase
        .from('password_vaults')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .not('expires_at', 'is', null)
        .lte('expires_at', sevenDaysFromNow.toISOString());

      // Load user count (admin only)
      let userCount = 0;
      if (isAdmin) {
        const { count } = await supabase
          .from('profiles')
          .select('*', { count: 'exact', head: true });
        userCount = count || 0;
      }

      // Load recent activity count
      const { count: activityCount } = await supabase
        .from('audit_logs')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());

      setStats({
        totalPasswords: passwordCount || 0,
        totalUsers: userCount,
        recentActivity: activityCount || 0,
        weakPasswords: weakCount || 0,
        expiringPasswords: expiringCount || 0,
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
              <Shield className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Secure Vault</h1>
              <p className="text-sm text-muted-foreground">Enterprise Password Management</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground hidden sm:inline">{user?.email}</span>
            <ThemeToggle />
            <Button variant="outline" onClick={signOut}>Sign Out</Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <h2 className="text-3xl font-bold">Dashboard</h2>
            {userRole && (
              <Badge variant={userRole === 'admin' ? 'default' : 'secondary'} className="text-xs">
                {userRole === 'admin' && <Shield className="w-3 h-3 mr-1" />}
                {userRole.replace('_', ' ').toUpperCase()}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground">
            Welcome back! Here's an overview of your security status.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Passwords</CardTitle>
              <Key className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalPasswords}</div>
              <p className="text-xs text-muted-foreground">Stored securely with AES-256</p>
            </CardContent>
          </Card>

          <Card className={stats.weakPasswords > 0 ? "border-destructive/50" : ""}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Weak Passwords</CardTitle>
              <Heart className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${stats.weakPasswords > 0 ? "text-destructive" : "text-success"}`}>
                {stats.weakPasswords}
              </div>
              <p className="text-xs text-muted-foreground">
                {stats.weakPasswords > 0 ? "Need attention" : "All passwords strong"}
              </p>
            </CardContent>
          </Card>

          <Card className={stats.expiringPasswords > 0 ? "border-warning/50" : ""}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Expiring Soon</CardTitle>
              <Clock className="h-4 w-4 text-warning" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${stats.expiringPasswords > 0 ? "text-warning" : ""}`}>
                {stats.expiringPasswords}
              </div>
              <p className="text-xs text-muted-foreground">Within next 7 days</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.recentActivity}</div>
              <p className="text-xs text-muted-foreground">Actions in last 7 days</p>
            </CardContent>
          </Card>
        </div>

        {/* Navigation Cards */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <Card className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate('/vault')}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="w-5 h-5" />
                Password Vault
              </CardTitle>
              <CardDescription>
                Manage your encrypted passwords and credentials
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button className="w-full">
                <Plus className="w-4 h-4 mr-2" />
                Open Vault
              </Button>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate('/health')}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Heart className="w-5 h-5" />
                Password Health
              </CardTitle>
              <CardDescription>
                Analyze password strength and security
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">View Health</Button>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate('/totp')}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <KeyRound className="w-5 h-5" />
                2FA Backup Codes
              </CardTitle>
              <CardDescription>
                Store your 2FA recovery codes securely
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">Manage 2FA</Button>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate('/timeline')}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5" />
                Activity Timeline
              </CardTitle>
              <CardDescription>
                View your vault activity history
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">View Timeline</Button>
            </CardContent>
          </Card>

          {(isSecurityAudit || isAdmin) && (
            <Card className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate('/audit')}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="w-5 h-5" />
                  Audit Logs
                </CardTitle>
                <CardDescription>
                  View security logs and compliance reports
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" className="w-full">View Logs</Button>
              </CardContent>
            </Card>
          )}

          {(isAdmin || isManager) && (
            <Card className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate('/users')}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  User Management
                </CardTitle>
                <CardDescription>
                  Manage users and role assignments
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" className="w-full">Manage Users</Button>
              </CardContent>
            </Card>
          )}

          {(isAdmin || isSecurityAudit) && (
            <Card className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate('/security')}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Security Dashboard
                </CardTitle>
                <CardDescription>
                  Security analytics and compliance
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" className="w-full">View Analytics</Button>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
