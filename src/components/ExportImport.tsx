import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Download, Upload, Eye, EyeOff, FileJson, AlertTriangle } from "lucide-react";
import { decryptPassword, encryptPassword } from "@/lib/encryption";
import { logAuditEvent } from "@/lib/audit";

interface ExportImportProps {
  onImportComplete: () => void;
}

interface ExportedPassword {
  title: string;
  website: string;
  username: string;
  password: string;
  notes: string;
  category_id?: string;
}

export function ExportImport({ onImportComplete }: ExportImportProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [exportOpen, setExportOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [masterPassword, setMasterPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<ExportedPassword[]>([]);

  const handleExport = async () => {
    if (!masterPassword || !user) {
      toast({
        title: "Master password required",
        description: "Enter your master password to decrypt passwords",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const { data: passwords } = await supabase
        .from("password_vaults")
        .select("*")
        .eq("user_id", user.id);

      if (!passwords?.length) {
        toast({
          title: "No passwords",
          description: "You don't have any passwords to export",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      const exported: ExportedPassword[] = [];
      for (const pwd of passwords) {
        try {
          const decrypted = await decryptPassword(pwd.encrypted_password, masterPassword);
          exported.push({
            title: pwd.title,
            website: pwd.website || "",
            username: pwd.username || "",
            password: decrypted,
            notes: pwd.notes || "",
            category_id: pwd.category_id || undefined,
          });
        } catch {
          toast({
            title: "Decryption failed",
            description: `Could not decrypt "${pwd.title}". Wrong master password?`,
            variant: "destructive",
          });
          setLoading(false);
          return;
        }
      }

      const blob = new Blob(
        [JSON.stringify({ exported_at: new Date().toISOString(), passwords: exported }, null, 2)],
        { type: "application/json" }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `passwords_backup_${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);

      await logAuditEvent("EXPORT", "password_vault", undefined, {
        count: exported.length,
      });

      toast({ title: `Exported ${exported.length} passwords` });
      setExportOpen(false);
      setMasterPassword("");
    } catch (error: any) {
      toast({
        title: "Export failed",
        description: error.message,
        variant: "destructive",
      });
    }
    setLoading(false);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportFile(file);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (data.passwords && Array.isArray(data.passwords)) {
        setImportPreview(data.passwords);
      } else {
        throw new Error("Invalid format");
      }
    } catch {
      toast({
        title: "Invalid file",
        description: "The file doesn't contain valid password data",
        variant: "destructive",
      });
      setImportFile(null);
      setImportPreview([]);
    }
  };

  const handleImport = async () => {
    if (!masterPassword || !user || !importPreview.length) {
      toast({
        title: "Missing data",
        description: "Enter master password and select a valid file",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      let imported = 0;
      for (const pwd of importPreview) {
        const encrypted = await encryptPassword(pwd.password, masterPassword);
        const { error } = await supabase.from("password_vaults").insert({
          user_id: user.id,
          title: pwd.title,
          website: pwd.website,
          username: pwd.username,
          encrypted_password: encrypted,
          notes: pwd.notes,
        });
        if (!error) imported++;
      }

      await logAuditEvent("IMPORT", "password_vault", undefined, {
        count: imported,
      });

      toast({ title: `Imported ${imported} passwords` });
      setImportOpen(false);
      setMasterPassword("");
      setImportFile(null);
      setImportPreview([]);
      onImportComplete();
    } catch (error: any) {
      toast({
        title: "Import failed",
        description: error.message,
        variant: "destructive",
      });
    }
    setLoading(false);
  };

  return (
    <>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setExportOpen(true)}>
          <Download className="w-4 h-4 mr-2" />
          Export
        </Button>
        <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
          <Upload className="w-4 h-4 mr-2" />
          Import
        </Button>
      </div>

      {/* Export Dialog */}
      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Download className="w-5 h-5" />
              Export Passwords
            </DialogTitle>
            <DialogDescription>
              Export all passwords as an encrypted JSON file
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center gap-2 p-3 bg-warning/10 text-warning rounded-lg">
              <AlertTriangle className="w-5 h-5" />
              <span className="text-sm">
                Passwords will be decrypted for export. Keep the file secure!
              </span>
            </div>
            <div className="grid gap-2">
              <Label>Master Password</Label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={masterPassword}
                  onChange={(e) => setMasterPassword(e.target.value)}
                  placeholder="Enter master password"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExportOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleExport} disabled={loading || !masterPassword}>
              {loading ? "Exporting..." : "Export"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import Dialog */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="w-5 h-5" />
              Import Passwords
            </DialogTitle>
            <DialogDescription>
              Import passwords from a JSON backup file
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-2">
              <Label>Select File</Label>
              <Input
                type="file"
                accept=".json"
                onChange={handleFileSelect}
              />
            </div>
            {importPreview.length > 0 && (
              <div className="p-3 bg-muted rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <FileJson className="w-4 h-4" />
                  <span className="text-sm font-medium">
                    {importPreview.length} passwords to import
                  </span>
                </div>
                <div className="text-xs text-muted-foreground space-y-1 max-h-32 overflow-y-auto">
                  {importPreview.slice(0, 5).map((pwd, i) => (
                    <div key={i}>• {pwd.title}</div>
                  ))}
                  {importPreview.length > 5 && (
                    <div>...and {importPreview.length - 5} more</div>
                  )}
                </div>
              </div>
            )}
            <div className="grid gap-2">
              <Label>Master Password (for encryption)</Label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={masterPassword}
                  onChange={(e) => setMasterPassword(e.target.value)}
                  placeholder="Enter master password"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleImport}
              disabled={loading || !masterPassword || !importPreview.length}
            >
              {loading ? "Importing..." : "Import"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
