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
import { Shield, Plus, Search, Eye, EyeOff, Copy, Trash2, Edit, ArrowLeft, KeyRound, AlertTriangle } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useNavigate } from "react-router-dom";
import { encryptPassword, decryptPassword } from "@/lib/encryption";
import { logAuditEvent } from "@/lib/audit";

interface TotpEntry {
  id: string;
  service_name: string;
  encrypted_secret: string;
  notes: string | null;
  created_at: string;
}

export default function TotpCodes() {
  const { user, isReadOnly, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [codes, setCodes] = useState<TotpEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [masterPassword, setMasterPassword] = useState("");
  const [showMasterPassword, setShowMasterPassword] = useState(false);
  const [visibleCodes, setVisibleCodes] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState({
    service_name: "",
    secret: "",
    notes: "",
  });

  useEffect(() => {
    loadCodes();
  }, [user]);

  const loadCodes = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("totp_codes")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      toast({
        title: "Error loading 2FA codes",
        description: error.message,
        variant: "destructive",
      });
    } else {
      setCodes(data || []);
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
      const encryptedSecret = await encryptPassword(formData.secret, masterPassword);

      const dataToSave = {
        user_id: user!.id,
        service_name: formData.service_name,
        encrypted_secret: encryptedSecret,
        notes: formData.notes || null,
      };

      if (editingId) {
        const { error } = await supabase
          .from("totp_codes")
          .update(dataToSave)
          .eq("id", editingId);

        if (error) throw error;

        await logAuditEvent("UPDATE", "totp_code", editingId, { service: formData.service_name });
        toast({ title: "2FA code updated" });
      } else {
        const { error } = await supabase.from("totp_codes").insert(dataToSave);

        if (error) throw error;

        await logAuditEvent("CREATE", "totp_code", undefined, { service: formData.service_name });
        toast({ title: "2FA code saved" });
      }

      setIsDialogOpen(false);
      setMasterPassword("");
      setFormData({ service_name: "", secret: "", notes: "" });
      setEditingId(null);
      loadCodes();
    } catch (error: any) {
      toast({
        title: "Error saving 2FA code",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this 2FA code?")) return;

    const { error } = await supabase.from("totp_codes").delete().eq("id", id);

    if (error) {
      toast({
        title: "Error deleting 2FA code",
        description: error.message,
        variant: "destructive",
      });
    } else {
      await logAuditEvent("DELETE", "totp_code", id);
      toast({ title: "2FA code deleted" });
      loadCodes();
    }
  };

  const handleViewCode = async (entry: TotpEntry) => {
    if (visibleCodes[entry.id]) {
      const newVisible = { ...visibleCodes };
      delete newVisible[entry.id];
      setVisibleCodes(newVisible);
      return;
    }

    if (!masterPassword) {
      toast({
        title: "Master password required",
        description: "Please enter your master password to view codes",
        variant: "destructive",
      });
      return;
    }

    try {
      const decrypted = await decryptPassword(entry.encrypted_secret, masterPassword);
      setVisibleCodes({ ...visibleCodes, [entry.id]: decrypted });
      await logAuditEvent("VIEW", "totp_code", entry.id, { service: entry.service_name });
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

  const filteredCodes = codes.filter(
    (c) =>
      c.service_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.notes && c.notes.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
                <KeyRound className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold">2FA Backup Codes</h1>
                <p className="text-sm text-muted-foreground">Secure backup code storage</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="outline" onClick={signOut}>Sign Out</Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Card className="mb-6 border-warning/50 bg-warning/5">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-warning">
              <AlertTriangle className="w-5 h-5" />
              <p className="text-sm">
                Store your 2FA backup/recovery codes here. Never share these codes with anyone!
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="mb-6 space-y-4">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search 2FA codes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            {!isReadOnly && (
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button
                    onClick={() => {
                      setEditingId(null);
                      setFormData({ service_name: "", secret: "", notes: "" });
                    }}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add 2FA Code
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingId ? "Edit" : "Add"} 2FA Code</DialogTitle>
                    <DialogDescription>
                      Store your backup codes securely
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label>Master Password</Label>
                      <div className="relative">
                        <Input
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
                      <Label>Service Name</Label>
                      <Input
                        value={formData.service_name}
                        onChange={(e) => setFormData({ ...formData, service_name: e.target.value })}
                        placeholder="e.g., Google, GitHub"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label>Backup Codes</Label>
                      <Textarea
                        value={formData.secret}
                        onChange={(e) => setFormData({ ...formData, secret: e.target.value })}
                        placeholder="Paste your backup codes here"
                        rows={4}
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label>Notes (Optional)</Label>
                      <Input
                        value={formData.notes}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        placeholder="Additional notes"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleSave}>Save</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>

          <div className="bg-muted/50 p-4 rounded-lg border">
            <div className="flex items-center gap-2">
              <Label>Master Password (required to view codes):</Label>
              <div className="relative flex-1 max-w-md">
                <Input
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
          {filteredCodes.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <KeyRound className="w-16 h-16 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No 2FA codes found</h3>
                <p className="text-muted-foreground text-center mb-4">
                  {searchQuery ? "No codes match your search" : "Start by adding your first 2FA backup code"}
                </p>
                {!searchQuery && !isReadOnly && (
                  <Button onClick={() => setIsDialogOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Your First Code
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            filteredCodes.map((entry) => (
              <Card key={entry.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <KeyRound className="w-5 h-5" />
                        {entry.service_name}
                      </CardTitle>
                      {entry.notes && (
                        <CardDescription>{entry.notes}</CardDescription>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleViewCode(entry)}
                      >
                        {visibleCodes[entry.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isReadOnly}
                        onClick={() => {
                          setEditingId(entry.id);
                          setFormData({
                            service_name: entry.service_name,
                            secret: "",
                            notes: entry.notes || "",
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
                {visibleCodes[entry.id] && (
                  <CardContent>
                    <div className="flex items-center justify-between p-3 bg-muted rounded font-mono text-sm">
                      <pre className="whitespace-pre-wrap break-all">{visibleCodes[entry.id]}</pre>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleCopy(visibleCodes[entry.id], "Backup codes")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                )}
              </Card>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
