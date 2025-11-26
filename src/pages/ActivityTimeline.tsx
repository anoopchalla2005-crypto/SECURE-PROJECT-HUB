import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useNavigate } from "react-router-dom";
import {
  Shield,
  ArrowLeft,
  Eye,
  Edit,
  Trash2,
  Plus,
  LogIn,
  Share2,
  Download,
  Upload,
  Search,
  Calendar,
  Clock,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

interface AuditLog {
  id: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  details: any;
  created_at: string;
  user_id: string;
}

const ACTION_ICONS: Record<string, any> = {
  CREATE: Plus,
  VIEW: Eye,
  UPDATE: Edit,
  DELETE: Trash2,
  LOGIN: LogIn,
  SHARE: Share2,
  REVOKE_SHARE: Share2,
  EXPORT: Download,
  IMPORT: Upload,
};

const ACTION_COLORS: Record<string, string> = {
  CREATE: "bg-success/10 text-success border-success/30",
  VIEW: "bg-primary/10 text-primary border-primary/30",
  UPDATE: "bg-warning/10 text-warning border-warning/30",
  DELETE: "bg-destructive/10 text-destructive border-destructive/30",
  LOGIN: "bg-accent/10 text-accent border-accent/30",
  SHARE: "bg-secondary/10 text-secondary-foreground border-secondary/30",
  REVOKE_SHARE: "bg-muted text-muted-foreground border-muted",
  EXPORT: "bg-primary/10 text-primary border-primary/30",
  IMPORT: "bg-success/10 text-success border-success/30",
};

export default function ActivityTimeline() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLogs();
  }, [user]);

  const loadLogs = async () => {
    if (!user) return;
    setLoading(true);

    const { data } = await supabase
      .from("audit_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    setLogs(data || []);
    setLoading(false);
  };

  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.resource_type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      JSON.stringify(log.details).toLowerCase().includes(searchQuery.toLowerCase());
    const matchesAction = actionFilter === "all" || log.action === actionFilter;
    return matchesSearch && matchesAction;
  });

  const groupedLogs = filteredLogs.reduce((acc, log) => {
    const date = new Date(log.created_at).toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    if (!acc[date]) acc[date] = [];
    acc[date].push(log);
    return acc;
  }, {} as Record<string, AuditLog[]>);

  const getActionDescription = (log: AuditLog) => {
    const title = log.details?.title || "item";
    switch (log.action) {
      case "CREATE":
        return `Created "${title}"`;
      case "VIEW":
        return `Viewed "${title}"`;
      case "UPDATE":
        return `Updated "${title}"`;
      case "DELETE":
        return `Deleted a password`;
      case "LOGIN":
        return "Signed in";
      case "SHARE":
        return `Shared "${title}"`;
      case "REVOKE_SHARE":
        return `Revoked access to "${title}"`;
      case "EXPORT":
        return `Exported ${log.details?.count || 0} passwords`;
      case "IMPORT":
        return `Imported ${log.details?.count || 0} passwords`;
      default:
        return log.action;
    }
  };

  const uniqueActions = [...new Set(logs.map((l) => l.action))];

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
                <Shield className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold">Activity Timeline</h1>
                <p className="text-sm text-muted-foreground">Your vault activity</p>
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
        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="flex gap-4 flex-wrap">
              <div className="flex-1 min-w-[200px]">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search activities..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by action" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  {uniqueActions.map((action) => (
                    <SelectItem key={action} value={action}>
                      {action}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Timeline */}
        {loading ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              Loading activity...
            </CardContent>
          </Card>
        ) : Object.keys(groupedLogs).length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Clock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No activity yet</h3>
              <p className="text-muted-foreground">
                Your vault activity will appear here
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-8">
            {Object.entries(groupedLogs).map(([date, dateLogs]) => (
              <div key={date}>
                <div className="flex items-center gap-2 mb-4">
                  <Calendar className="w-4 h-4 text-muted-foreground" />
                  <h3 className="font-semibold text-muted-foreground">{date}</h3>
                </div>
                <div className="space-y-3 pl-6 border-l-2 border-muted">
                  {dateLogs.map((log) => {
                    const IconComponent = ACTION_ICONS[log.action] || Eye;
                    const colorClass = ACTION_COLORS[log.action] || ACTION_COLORS.VIEW;

                    return (
                      <div
                        key={log.id}
                        className="relative flex items-start gap-4 -ml-[25px]"
                      >
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center border ${colorClass}`}
                        >
                          <IconComponent className="w-4 h-4" />
                        </div>
                        <Card className="flex-1">
                          <CardContent className="py-3">
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="font-medium">
                                  {getActionDescription(log)}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  {log.resource_type.replace("_", " ")}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                  {log.action}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {new Date(log.created_at).toLocaleTimeString("en-US", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
