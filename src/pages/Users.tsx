import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Shield, UserCog } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RoleBadge, getRolePermissions } from "@/components/RoleBadge";

interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
  user_roles: {
    role: 'admin' | 'manager' | 'security_audit' | 'user' | 'read_only';
  }[];
}

export default function Users() {
  const { user, isAdmin, isManager, userRole, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAdmin && !isManager) {
      navigate('/dashboard');
      return;
    }
    loadUsers();
  }, [isAdmin, isManager]);

  const loadUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch roles separately for each user
      const usersWithRoles = await Promise.all(
        (data || []).map(async (profile) => {
          const { data: roles } = await supabase
            .from('user_roles')
            .select('role')
            .eq('user_id', profile.id);
          
          return {
            ...profile,
            user_roles: roles || []
          };
        })
      );

      setUsers(usersWithRoles);
    } catch (error: any) {
      toast({
        title: "Error loading users",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const updateUserRole = async (userId: string, newRole: 'admin' | 'manager' | 'security_audit' | 'user' | 'read_only') => {
    try {
      // Managers can only assign user and read_only roles
      if (isManager && !isAdmin && (newRole === 'admin' || newRole === 'manager' || newRole === 'security_audit')) {
        toast({
          title: "Permission denied",
          description: "Managers can only assign User and Read Only roles",
          variant: "destructive",
        });
        return;
      }
      // Remove all existing roles
      await supabase
        .from('user_roles')
        .delete()
        .eq('user_id', userId);

      // Add new role
      const { error } = await supabase
        .from('user_roles')
        .insert({
          user_id: userId,
          role: newRole,
        });

      if (error) throw error;

      toast({
        title: "Role updated",
        description: `User role has been updated to ${newRole}`,
      });

      loadUsers();
    } catch (error: any) {
      toast({
        title: "Error updating role",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const getUserRole = (userRoles: { role: 'admin' | 'manager' | 'security_audit' | 'user' | 'read_only' }[]): 'admin' | 'manager' | 'security_audit' | 'user' | 'read_only' => {
    // Return highest privilege role
    if (userRoles.find(r => r.role === 'admin')) return 'admin';
    if (userRoles.find(r => r.role === 'manager')) return 'manager';
    if (userRoles.find(r => r.role === 'security_audit')) return 'security_audit';
    if (userRoles.find(r => r.role === 'user')) return 'user';
    return 'read_only';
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
                <h1 className="text-xl font-bold">User Management</h1>
                <p className="text-sm text-muted-foreground">Manage roles and permissions</p>
              </div>
            </div>
          </div>
          <Button variant="outline" onClick={signOut}>Sign Out</Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold">System Users</h2>
          <p className="text-muted-foreground">
            Manage user roles and access control
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>
              <div className="flex items-center gap-2">
                <UserCog className="w-5 h-5" />
                All Users
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
              </div>
            ) : users.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No users found
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email</TableHead>
                    <TableHead>Full Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((userProfile) => {
                    const currentRole = getUserRole(userProfile.user_roles);
                    const isCurrentUser = userProfile.id === user?.id;
                    
                    return (
                      <TableRow key={userProfile.id}>
                        <TableCell className="font-medium">
                          {userProfile.email}
                          {isCurrentUser && (
                            <Badge variant="outline" className="ml-2">You</Badge>
                          )}
                        </TableCell>
                        <TableCell>{userProfile.full_name || '-'}</TableCell>
                        <TableCell>
                          <RoleBadge role={currentRole} />
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(userProfile.created_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <Select
                            value={currentRole}
                            onValueChange={(value: 'admin' | 'manager' | 'security_audit' | 'user' | 'read_only') => 
                              updateUserRole(userProfile.id, value)
                            }
                            disabled={isCurrentUser}
                          >
                            <SelectTrigger className="w-40">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="read_only">Read Only</SelectItem>
                              <SelectItem value="user">User</SelectItem>
                              <SelectItem value="security_audit" disabled={isManager && !isAdmin}>Security Audit</SelectItem>
                              <SelectItem value="manager" disabled={isManager && !isAdmin}>Manager</SelectItem>
                              <SelectItem value="admin" disabled={isManager && !isAdmin}>Administrator</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Role Permissions</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <RoleBadge role="admin" />
              </div>
              <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                {getRolePermissions('admin').map((perm, i) => (
                  <li key={i}>{perm}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <RoleBadge role="manager" />
              </div>
              <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                {getRolePermissions('manager').map((perm, i) => (
                  <li key={i}>{perm}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <RoleBadge role="security_audit" />
              </div>
              <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                {getRolePermissions('security_audit').map((perm, i) => (
                  <li key={i}>{perm}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <RoleBadge role="user" />
              </div>
              <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                {getRolePermissions('user').map((perm, i) => (
                  <li key={i}>{perm}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <RoleBadge role="read_only" />
              </div>
              <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                {getRolePermissions('read_only').map((perm, i) => (
                  <li key={i}>{perm}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
