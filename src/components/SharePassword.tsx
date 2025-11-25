import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Share2, Trash2, Users } from "lucide-react";
import { logAuditEvent } from "@/lib/audit";

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
}

interface SharedUser {
  id: string;
  shared_with: string;
  permission: string;
  shared_at: string;
  profile?: Profile;
}

interface SharePasswordProps {
  passwordId: string;
  passwordTitle: string;
  isOpen: boolean;
  onClose: () => void;
}

export function SharePassword({ passwordId, passwordTitle, isOpen, onClose }: SharePasswordProps) {
  const { user, isAdmin, isManager } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState<Profile[]>([]);
  const [sharedWith, setSharedWith] = useState<SharedUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<string>("");
  const [permission, setPermission] = useState<"view" | "edit">("view");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadUsers();
      loadSharedWith();
    }
  }, [isOpen, passwordId]);

  const loadUsers = async () => {
    if (!isAdmin && !isManager) return;
    
    const { data } = await supabase
      .from("profiles")
      .select("id, email, full_name")
      .neq("id", user?.id);
    
    setUsers(data || []);
  };

  const loadSharedWith = async () => {
    const { data } = await supabase
      .from("shared_passwords")
      .select("*")
      .eq("password_id", passwordId)
      .eq("shared_by", user?.id);

    if (data) {
      // Fetch profile info for shared users
      const userIds = data.map(s => s.shared_with);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, email, full_name")
        .in("id", userIds);

      const enriched = data.map(s => ({
        ...s,
        profile: profiles?.find(p => p.id === s.shared_with)
      }));
      setSharedWith(enriched);
    }
  };

  const handleShare = async () => {
    if (!selectedUser || !user) return;
    setLoading(true);

    const { error } = await supabase.from("shared_passwords").insert({
      password_id: passwordId,
      shared_by: user.id,
      shared_with: selectedUser,
      permission,
    });

    if (error) {
      if (error.code === "23505") {
        toast({
          title: "Already shared",
          description: "This password is already shared with this user",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error sharing",
          description: error.message,
          variant: "destructive",
        });
      }
    } else {
      await logAuditEvent("SHARE", "password_vault", passwordId, {
        shared_with: selectedUser,
        permission,
      });
      toast({ title: "Password shared successfully" });
      setSelectedUser("");
      loadSharedWith();
    }
    setLoading(false);
  };

  const handleRevoke = async (shareId: string, sharedWithId: string) => {
    const { error } = await supabase
      .from("shared_passwords")
      .delete()
      .eq("id", shareId);

    if (error) {
      toast({
        title: "Error revoking access",
        description: error.message,
        variant: "destructive",
      });
    } else {
      await logAuditEvent("REVOKE_SHARE", "password_vault", passwordId, {
        revoked_from: sharedWithId,
      });
      toast({ title: "Access revoked" });
      loadSharedWith();
    }
  };

  const availableUsers = users.filter(
    u => !sharedWith.some(s => s.shared_with === u.id)
  );

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="w-5 h-5" />
            Share Password
          </DialogTitle>
          <DialogDescription>
            Share "{passwordTitle}" with other users
          </DialogDescription>
        </DialogHeader>

        {(isAdmin || isManager) ? (
          <div className="space-y-4">
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label>Select User</Label>
                <Select value={selectedUser} onValueChange={setSelectedUser}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a user" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableUsers.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.full_name || u.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Permission</Label>
                <Select value={permission} onValueChange={(v) => setPermission(v as "view" | "edit")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="view">View Only</SelectItem>
                    <SelectItem value="edit">Can Edit</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button
              onClick={handleShare}
              disabled={!selectedUser || loading}
              className="w-full"
            >
              Share Password
            </Button>

            {sharedWith.length > 0 && (
              <div className="border-t pt-4 space-y-2">
                <Label className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Currently Shared With
                </Label>
                {sharedWith.map((share) => (
                  <div
                    key={share.id}
                    className="flex items-center justify-between p-2 bg-muted rounded"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm">
                        {share.profile?.full_name || share.profile?.email || "Unknown"}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        {share.permission}
                      </Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRevoke(share.id, share.shared_with)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-4 text-muted-foreground">
            Only Admins and Managers can share passwords
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
