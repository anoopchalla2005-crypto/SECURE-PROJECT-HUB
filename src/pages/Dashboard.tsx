import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Key, Users, Activity, Lock, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";

export default function Dashboard() {
  const { user, userRole, isAdmin, isManager, isSecurityAudit, signOut } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalPasswords: 0,
    totalUsers: 0,
    recentActivity: 0,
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
            <span className="text-sm text-muted-foreground">{user?.email}</span>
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

        <div className="grid gap-6 md:grid-cols-3 mb-8">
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

          {(isAdmin || isManager) && (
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
          )}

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

        <div className="grid gap-6 md:grid-cols-2">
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

          {isSecurityAudit && (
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
