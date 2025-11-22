import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Shield, Plus, Search, Eye, EyeOff, Copy, Trash2, Edit, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { encryptPassword, decryptPassword, generatePassword, calculatePasswordStrength } from "@/lib/encryption";
import { logAuditEvent } from "@/lib/audit";
import { Badge } from "@/components/ui/badge";

interface PasswordEntry {
  id: string;
  title: string;
  website: string;
  username: string;
  encrypted_password: string;
  notes: string;
  is_favorite: boolean;
  created_at: string;
}

export default function Vault() {
  const { user, userRole, isReadOnly, isAdmin, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [passwords, setPasswords] = useState<PasswordEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [masterPassword, setMasterPassword] = useState("");
  const [showMasterPassword, setShowMasterPassword] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState({
    title: "",
    website: "",
    username: "",
    password: "",
    notes: "",
  });
  const [showGeneratedPassword, setShowGeneratedPassword] = useState(false);

  useEffect(() => {
    loadPasswords();
  }, [user]);

  const loadPasswords = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('password_vaults')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      toast({
        title: "Error loading passwords",
        description: error.message,
        variant: "destructive",
      });
    } else {
      setPasswords(data || []);
    }
  };

  const handleSave = async () => {
    if (!masterPassword) {
      toast({
        title: "Master password required",
        description: "Please enter your master password to encrypt the data",
        variant: "destructive",
      });
      return;
    }

    try {
      const encryptedPwd = await encryptPassword(formData.password, masterPassword);

      const dataToSave = {
        user_id: user!.id,
        title: formData.title,
        website: formData.website,
        username: formData.username,
        encrypted_password: encryptedPwd,
        notes: formData.notes,
      };

      if (editingId) {
        const { error } = await supabase
          .from('password_vaults')
          .update(dataToSave)
          .eq('id', editingId);

        if (error) throw error;

        await logAuditEvent('UPDATE', 'password_vault', editingId, { title: formData.title });
        toast({ title: "Password updated successfully" });
      } else {
        const { error } = await supabase
          .from('password_vaults')
          .insert(dataToSave);

        if (error) throw error;

        await logAuditEvent('CREATE', 'password_vault', undefined, { title: formData.title });
        toast({ title: "Password saved successfully" });
      }

      setIsDialogOpen(false);
      setMasterPassword("");
      setFormData({ title: "", website: "", username: "", password: "", notes: "" });
      setEditingId(null);
      loadPasswords();
    } catch (error: any) {
      toast({
        title: "Error saving password",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this password?")) return;

    const { error } = await supabase
      .from('password_vaults')
      .delete()
      .eq('id', id);

    if (error) {
      toast({
        title: "Error deleting password",
        description: error.message,
        variant: "destructive",
      });
    } else {
      await logAuditEvent('DELETE', 'password_vault', id);
      toast({ title: "Password deleted successfully" });
      loadPasswords();
    }
  };

  const handleViewPassword = async (entry: PasswordEntry) => {
    if (visiblePasswords[entry.id]) {
      const newVisible = { ...visiblePasswords };
      delete newVisible[entry.id];
      setVisiblePasswords(newVisible);
      return;
    }

    if (!masterPassword) {
      toast({
        title: "Master password required",
        description: "Please enter your master password to view passwords",
        variant: "destructive",
      });
      return;
    }

    try {
      const decrypted = await decryptPassword(entry.encrypted_password, masterPassword);
      setVisiblePasswords({ ...visiblePasswords, [entry.id]: decrypted });
      await logAuditEvent('VIEW', 'password_vault', entry.id, { title: entry.title });
    } catch (error) {
      toast({
        title: "Decryption failed",
        description: "Invalid master password or corrupted data",
        variant: "destructive",
      });
    }
  };

  const handleCopy = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    toast({ title: `${label} copied to clipboard` });
  };

  const handleGeneratePassword = () => {
    const generated = generatePassword(16);
    setFormData({ ...formData, password: generated });
    setShowGeneratedPassword(true);
  };

  const passwordStrength = calculatePasswordStrength(formData.password);

  const filteredPasswords = passwords.filter(p =>
    p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.website.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
                  <h1 className="text-xl font-bold">Password Vault</h1>
                  {isAdmin && (
                    <Badge variant="outline" className="text-xs">Admin</Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">Encrypted with AES-256</p>
              </div>
            </div>
          </div>
          <Button variant="outline" onClick={signOut}>Sign Out</Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {isReadOnly && (
          <Card className="mb-6 border-yellow-500 bg-yellow-50 dark:bg-yellow-950">
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-yellow-800 dark:text-yellow-200">
                <Badge variant="outline" className="gap-1">
                  Read Only Access
                </Badge>
                <p className="text-sm">
                  You have read-only access. You can view passwords but cannot create, edit, or delete them.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="mb-6 space-y-4">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search passwords..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            {!isReadOnly && (
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={() => {
                    setEditingId(null);
                    setFormData({ title: "", website: "", username: "", password: "", notes: "" });
                  }}>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Password
                  </Button>
                </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>{editingId ? "Edit" : "Add"} Password</DialogTitle>
                  <DialogDescription>
                    All passwords are encrypted with AES-256 encryption
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="master">Master Password</Label>
                    <div className="relative">
                      <Input
                        id="master"
                        type={showMasterPassword ? "text" : "password"}
                        value={masterPassword}
                        onChange={(e) => setMasterPassword(e.target.value)}
                        placeholder="Your master password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0"
                        onClick={() => setShowMasterPassword(!showMasterPassword)}
                      >
                        {showMasterPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="title">Title</Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder="e.g., Gmail Account"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="website">Website</Label>
                    <Input
                      id="website"
                      value={formData.website}
                      onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                      placeholder="https://example.com"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="username">Username/Email</Label>
                    <Input
                      id="username"
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      placeholder="user@example.com"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="flex gap-2">
                      <div className="flex-1 relative">
                        <Input
                          id="password"
                          type={showGeneratedPassword ? "text" : "password"}
                          value={formData.password}
                          onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                          placeholder="Enter or generate password"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-0 top-0"
                          onClick={() => setShowGeneratedPassword(!showGeneratedPassword)}
                        >
                          {showGeneratedPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                      <Button type="button" variant="outline" onClick={handleGeneratePassword}>
                        Generate
                      </Button>
                    </div>
                    {formData.password && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span>Strength</span>
                          <span className={
                            passwordStrength >= 80 ? "text-success" :
                            passwordStrength >= 50 ? "text-warning" :
                            "text-destructive"
                          }>
                            {passwordStrength >= 80 ? "Strong" :
                             passwordStrength >= 50 ? "Medium" : "Weak"}
                          </span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              passwordStrength >= 80 ? "bg-success" :
                              passwordStrength >= 50 ? "bg-warning" :
                              "bg-destructive"
                            }`}
                            style={{ width: `${passwordStrength}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="notes">Notes (Optional)</Label>
                    <Textarea
                      id="notes"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Additional information"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleSave}>Save Password</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            )}
          </div>

          <div className="bg-muted/50 p-4 rounded-lg border">
            <div className="flex items-center gap-2">
              <Label htmlFor="master-view">Master Password (required to view passwords):</Label>
              <div className="relative flex-1 max-w-md">
                <Input
                  id="master-view"
                  type={showMasterPassword ? "text" : "password"}
                  value={masterPassword}
                  onChange={(e) => setMasterPassword(e.target.value)}
                  placeholder="Enter master password"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0"
                  onClick={() => setShowMasterPassword(!showMasterPassword)}
                >
                  {showMasterPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-4">
          {filteredPasswords.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Shield className="w-16 h-16 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No passwords found</h3>
                <p className="text-muted-foreground text-center mb-4">
                  {searchQuery ? "No passwords match your search" : "Start by adding your first password"}
                </p>
                {!searchQuery && (
                  <Button onClick={() => setIsDialogOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Your First Password
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            filteredPasswords.map((entry) => (
              <Card key={entry.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle>{entry.title}</CardTitle>
                      <CardDescription>{entry.website}</CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleViewPassword(entry)}
                      >
                        {visiblePasswords[entry.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isReadOnly}
                        onClick={() => {
                          setEditingId(entry.id);
                          setFormData({
                            title: entry.title,
                            website: entry.website,
                            username: entry.username,
                            password: "",
                            notes: entry.notes,
                          });
                          setIsDialogOpen(true);
                        }}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isReadOnly}
                        onClick={() => handleDelete(entry.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex items-center justify-between p-2 bg-muted rounded">
                    <span className="text-sm font-medium">Username:</span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm">{entry.username}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleCopy(entry.username, "Username")}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  {visiblePasswords[entry.id] && (
                    <div className="flex items-center justify-between p-2 bg-muted rounded">
                      <span className="text-sm font-medium">Password:</span>
                      <div className="flex items-center gap-2">
                        <code className="text-sm font-mono">{visiblePasswords[entry.id]}</code>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleCopy(visiblePasswords[entry.id], "Password")}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  )}
                  {entry.notes && (
                    <div className="p-2 bg-muted rounded">
                      <span className="text-sm font-medium block mb-1">Notes:</span>
                      <span className="text-sm text-muted-foreground">{entry.notes}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
