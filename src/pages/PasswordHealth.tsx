import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useNavigate } from "react-router-dom";
import { Shield, ArrowLeft, AlertTriangle, CheckCircle, Clock, RefreshCw, Lock, Eye, EyeOff } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { decryptPassword, calculatePasswordStrength } from "@/lib/encryption";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PasswordWithHealth {
  id: string;
  title: string;
  website: string;
  strength_score: number;
  last_changed: string;
  is_compromised: boolean;
  expires_at: string | null;
  created_at: string;
}

export default function PasswordHealth() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [passwords, setPasswords] = useState<PasswordWithHealth[]>([]);
  const [analyzedPasswords, setAnalyzedPasswords] = useState<Map<string, number>>(new Map());
  const [masterPassword, setMasterPassword] = useState("");
  const [showMasterPassword, setShowMasterPassword] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzed, setAnalyzed] = useState(false);

  useEffect(() => {
    loadPasswords();
  }, [user]);

  const loadPasswords = async () => {
    if (!user) return;

    const { data } = await supabase
      .from("password_vaults")
      .select("id, title, website, strength_score, last_changed, is_compromised, expires_at, created_at")
      .eq("user_id", user.id);

    setPasswords(data || []);
  };

  const analyzePasswords = async () => {
    if (!masterPassword) {
      toast({
        title: "Master password required",
        description: "Enter your master password to analyze passwords",
        variant: "destructive",
      });
      return;
    }

    setAnalyzing(true);
    try {
      const { data: fullPasswords } = await supabase
        .from("password_vaults")
        .select("*")
        .eq("user_id", user?.id);

      if (!fullPasswords) return;

      const strengthMap = new Map<string, number>();
      const updates: { id: string; strength: number }[] = [];

      for (const pwd of fullPasswords) {
        try {
          const decrypted = await decryptPassword(pwd.encrypted_password, masterPassword);
          const strength = calculatePasswordStrength(decrypted);
          strengthMap.set(pwd.id, strength);
          updates.push({ id: pwd.id, strength });
        } catch {
          toast({
            title: "Decryption failed",
            description: `Could not analyze "${pwd.title}". Wrong master password?`,
            variant: "destructive",
          });
          setAnalyzing(false);
          return;
        }
      }

      // Update strength scores in database
      for (const { id, strength } of updates) {
        await supabase
          .from("password_vaults")
          .update({ strength_score: strength })
          .eq("id", id);
      }

      setAnalyzedPasswords(strengthMap);
      setAnalyzed(true);
      loadPasswords();
      toast({ title: "Analysis complete" });
    } catch (error: any) {
      toast({
        title: "Analysis failed",
        description: error.message,
        variant: "destructive",
      });
    }
    setAnalyzing(false);
  };

  const getStrength = (id: string) => {
    return analyzedPasswords.get(id) ?? passwords.find(p => p.id === id)?.strength_score ?? 0;
  };

  const weakPasswords = passwords.filter(p => getStrength(p.id) < 50);
  const mediumPasswords = passwords.filter(p => getStrength(p.id) >= 50 && getStrength(p.id) < 80);
  const strongPasswords = passwords.filter(p => getStrength(p.id) >= 80);
  
  const now = new Date();
  const oldPasswords = passwords.filter(p => {
    const changed = new Date(p.last_changed || p.created_at);
    const daysSince = Math.floor((now.getTime() - changed.getTime()) / (1000 * 60 * 60 * 24));
    return daysSince > 90;
  });

  const expiringPasswords = passwords.filter(p => {
    if (!p.expires_at) return false;
    const expires = new Date(p.expires_at);
    const daysUntil = Math.floor((expires.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return daysUntil <= 7 && daysUntil >= 0;
  });

  const expiredPasswords = passwords.filter(p => {
    if (!p.expires_at) return false;
    return new Date(p.expires_at) < now;
  });

  const overallScore = passwords.length > 0
    ? Math.round(
        (strongPasswords.length * 100 + mediumPasswords.length * 60 + weakPasswords.length * 20) /
        passwords.length
      )
    : 0;

  const pieData = [
    { name: "Strong", value: strongPasswords.length, color: "hsl(142, 76%, 36%)" },
    { name: "Medium", value: mediumPasswords.length, color: "hsl(38, 92%, 50%)" },
    { name: "Weak", value: weakPasswords.length, color: "hsl(0, 72%, 51%)" },
  ];

  const barData = [
    { name: "Weak", count: weakPasswords.length },
    { name: "Medium", count: mediumPasswords.length },
    { name: "Strong", count: strongPasswords.length },
  ];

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
                <h1 className="text-xl font-bold">Password Health</h1>
                <p className="text-sm text-muted-foreground">Security analysis</p>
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
        {/* Analysis Section */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5" />
              Analyze Passwords
            </CardTitle>
            <CardDescription>
              Enter your master password to analyze password strength
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4 items-end">
              <div className="flex-1 max-w-md">
                <Label>Master Password</Label>
                <div className="relative">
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
              <Button onClick={analyzePasswords} disabled={analyzing || !masterPassword}>
                <RefreshCw className={`w-4 h-4 mr-2 ${analyzing ? "animate-spin" : ""}`} />
                {analyzing ? "Analyzing..." : "Analyze"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Overall Score */}
        <div className="grid gap-6 md:grid-cols-4 mb-8">
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Overall Security Score</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-6">
                <div className="relative w-32 h-32">
                  <svg className="w-32 h-32 transform -rotate-90">
                    <circle
                      cx="64"
                      cy="64"
                      r="56"
                      stroke="currentColor"
                      strokeWidth="12"
                      fill="none"
                      className="text-muted"
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r="56"
                      stroke="currentColor"
                      strokeWidth="12"
                      fill="none"
                      strokeDasharray={`${overallScore * 3.52} 352`}
                      className={
                        overallScore >= 80 ? "text-success" :
                        overallScore >= 50 ? "text-warning" :
                        "text-destructive"
                      }
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-3xl font-bold">{overallScore}</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-lg font-medium">
                    {overallScore >= 80 ? "Excellent" :
                     overallScore >= 50 ? "Good" : "Needs Improvement"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Based on {passwords.length} passwords
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Weak Passwords</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{weakPasswords.length}</div>
              <p className="text-xs text-muted-foreground">Need attention</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Old Passwords</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-warning">{oldPasswords.length}</div>
              <p className="text-xs text-muted-foreground">Over 90 days old</p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid gap-6 md:grid-cols-2 mb-8">
          <Card>
            <CardHeader>
              <CardTitle>Strength Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                      label={({ name, value }) => `${name}: ${value}`}
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Password Strength</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData}>
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Issues List */}
        <div className="grid gap-6 md:grid-cols-2">
          {weakPasswords.length > 0 && (
            <Card className="border-destructive/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="w-5 h-5" />
                  Weak Passwords
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {weakPasswords.map((pwd) => (
                  <div key={pwd.id} className="flex items-center justify-between p-2 bg-destructive/10 rounded">
                    <span className="font-medium">{pwd.title}</span>
                    <Button size="sm" variant="outline" onClick={() => navigate("/vault")}>
                      Fix
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {oldPasswords.length > 0 && (
            <Card className="border-warning/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-warning">
                  <Clock className="w-5 h-5" />
                  Old Passwords
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {oldPasswords.map((pwd) => (
                  <div key={pwd.id} className="flex items-center justify-between p-2 bg-warning/10 rounded">
                    <span className="font-medium">{pwd.title}</span>
                    <Badge variant="outline">
                      {Math.floor((now.getTime() - new Date(pwd.last_changed || pwd.created_at).getTime()) / (1000 * 60 * 60 * 24))} days
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {(expiringPasswords.length > 0 || expiredPasswords.length > 0) && (
            <Card className="border-destructive/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-destructive" />
                  Expiring/Expired
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {expiredPasswords.map((pwd) => (
                  <div key={pwd.id} className="flex items-center justify-between p-2 bg-destructive/10 rounded">
                    <span className="font-medium">{pwd.title}</span>
                    <Badge variant="destructive">Expired</Badge>
                  </div>
                ))}
                {expiringPasswords.map((pwd) => (
                  <div key={pwd.id} className="flex items-center justify-between p-2 bg-warning/10 rounded">
                    <span className="font-medium">{pwd.title}</span>
                    <Badge variant="outline" className="text-warning">
                      Expires in {Math.floor((new Date(pwd.expires_at!).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))} days
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {strongPasswords.length > 0 && (
            <Card className="border-success/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-success">
                  <CheckCircle className="w-5 h-5" />
                  Strong Passwords
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {strongPasswords.slice(0, 5).map((pwd) => (
                  <div key={pwd.id} className="flex items-center justify-between p-2 bg-success/10 rounded">
                    <span className="font-medium">{pwd.title}</span>
                    <Badge variant="outline" className="text-success">Strong</Badge>
                  </div>
                ))}
                {strongPasswords.length > 5 && (
                  <p className="text-sm text-muted-foreground text-center">
                    +{strongPasswords.length - 5} more
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
