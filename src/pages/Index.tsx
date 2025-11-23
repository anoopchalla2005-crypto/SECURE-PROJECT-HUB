import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Shield, Lock, Activity, Users } from "lucide-react";

const Index = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) {
      navigate("/dashboard");
    }
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary via-primary/90 to-accent">
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-4xl mx-auto text-center text-white">
          <div className="mb-8 inline-block">
            <div className="w-24 h-24 rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center">
              <Shield className="w-14 h-14" />
            </div>
          </div>
          
          <h1 className="text-5xl font-bold mb-6">
            Secure Password Management
          </h1>
          <p className="text-xl mb-8 text-white/90 max-w-2xl mx-auto">
            Enterprise-grade password vault with AES-256 encryption, role-based access control, 
            and comprehensive audit logging for complete security compliance.
          </p>

          <div className="flex gap-4 justify-center mb-16">
            <Button 
              size="lg" 
              onClick={() => navigate("/auth")}
              className="bg-white text-primary hover:bg-white/90"
            >
              <Lock className="w-5 h-5 mr-2" />
              Get Started
            </Button>
            <Button 
              size="lg" 
              variant="outline"
              onClick={() => navigate("/auth")}
              className="bg-transparent border-white text-white hover:bg-white/10"
            >
              Back
            </Button>
          </div>

          <div className="grid md:grid-cols-3 gap-8 mt-16">
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6">
              <Lock className="w-12 h-12 mb-4 mx-auto" />
              <h3 className="text-xl font-semibold mb-2">AES-256 Encryption</h3>
              <p className="text-white/80">
                Military-grade encryption ensures your passwords remain secure at all times
              </p>
            </div>
            
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6">
              <Users className="w-12 h-12 mb-4 mx-auto" />
              <h3 className="text-xl font-semibold mb-2">Role-Based Access</h3>
              <p className="text-white/80">
                Granular permission controls with admin and user roles
              </p>
            </div>
            
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-6">
              <Activity className="w-12 h-12 mb-4 mx-auto" />
              <h3 className="text-xl font-semibold mb-2">Audit Logging</h3>
              <p className="text-white/80">
                Complete activity tracking for compliance and security monitoring
              </p>
            </div>
          </div>

          <div className="mt-16 bg-white/5 backdrop-blur-sm rounded-xl p-8">
            <h3 className="text-2xl font-bold mb-4">Compliance Standards</h3>
            <div className="flex flex-wrap justify-center gap-4">
              <div className="px-6 py-2 bg-white/10 rounded-lg">ISO 27001</div>
              <div className="px-6 py-2 bg-white/10 rounded-lg">ISO 27017</div>
              <div className="px-6 py-2 bg-white/10 rounded-lg">NIST 800-638</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;
