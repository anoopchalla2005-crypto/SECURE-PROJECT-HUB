import { Badge } from "@/components/ui/badge";
import { Shield, Users, Eye, Lock, User } from "lucide-react";

type Role = 'admin' | 'manager' | 'security_audit' | 'user' | 'read_only';

interface RoleBadgeProps {
  role: Role;
  showIcon?: boolean;
}

const roleConfig = {
  admin: {
    label: 'Administrator',
    variant: 'default' as const,
    icon: Shield,
    color: 'text-primary',
  },
  manager: {
    label: 'Manager',
    variant: 'secondary' as const,
    icon: Users,
    color: 'text-blue-600',
  },
  security_audit: {
    label: 'Security Audit',
    variant: 'outline' as const,
    icon: Eye,
    color: 'text-orange-600',
  },
  user: {
    label: 'User',
    variant: 'outline' as const,
    icon: User,
    color: 'text-green-600',
  },
  read_only: {
    label: 'Read Only',
    variant: 'outline' as const,
    icon: Lock,
    color: 'text-gray-600',
  },
};

export function RoleBadge({ role, showIcon = true }: RoleBadgeProps) {
  const config = roleConfig[role];
  const Icon = config.icon;

  return (
    <Badge variant={config.variant} className="gap-1">
      {showIcon && <Icon className="w-3 h-3" />}
      {config.label}
    </Badge>
  );
}

export function getRolePermissions(role: Role) {
  const permissions = {
    admin: [
      'Full system control',
      'Manage all users and roles',
      'View all password vaults',
      'Access all audit logs',
      'System configuration',
      'Export all data',
    ],
    manager: [
      'Manage team users',
      'View all password vaults',
      'View all audit logs',
      'Assign user & read-only roles',
      'Generate team reports',
    ],
    security_audit: [
      'View all audit logs',
      'Generate compliance reports',
      'View user profiles',
      'Security analytics dashboard',
      'Cannot access passwords',
    ],
    user: [
      'Manage own password vault',
      'Create/edit/delete passwords',
      'View own audit logs',
      'Generate own passwords',
      'Standard features',
    ],
    read_only: [
      'View own password vault',
      'View own audit logs',
      'Cannot create passwords',
      'Cannot edit passwords',
      'Cannot delete passwords',
    ],
  };

  return permissions[role];
}
