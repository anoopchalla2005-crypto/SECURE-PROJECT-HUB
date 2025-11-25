import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, FolderOpen, CreditCard, Globe, Briefcase, ShoppingCart, Mail, MoreHorizontal } from "lucide-react";

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

const ICON_OPTIONS = [
  { value: "folder", label: "Folder", icon: FolderOpen },
  { value: "credit-card", label: "Banking", icon: CreditCard },
  { value: "globe", label: "Social", icon: Globe },
  { value: "briefcase", label: "Work", icon: Briefcase },
  { value: "shopping-cart", label: "Shopping", icon: ShoppingCart },
  { value: "mail", label: "Email", icon: Mail },
  { value: "more", label: "Other", icon: MoreHorizontal },
];

const COLOR_OPTIONS = [
  { value: "hsl(215 80% 25%)", label: "Blue" },
  { value: "hsl(142 76% 36%)", label: "Green" },
  { value: "hsl(38 92% 50%)", label: "Yellow" },
  { value: "hsl(0 72% 51%)", label: "Red" },
  { value: "hsl(280 70% 50%)", label: "Purple" },
  { value: "hsl(195 90% 55%)", label: "Cyan" },
];

interface CategoryManagerProps {
  categories: Category[];
  onCategoriesChange: () => void;
  selectedCategory: string | null;
  onSelectCategory: (categoryId: string | null) => void;
}

export function CategoryManager({
  categories,
  onCategoriesChange,
  selectedCategory,
  onSelectCategory,
}: CategoryManagerProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("folder");
  const [color, setColor] = useState("hsl(215 80% 25%)");

  const handleCreate = async () => {
    if (!name.trim() || !user) return;

    const { error } = await supabase.from("categories").insert({
      user_id: user.id,
      name: name.trim(),
      icon,
      color,
    });

    if (error) {
      toast({
        title: "Error creating category",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({ title: "Category created" });
      setName("");
      setIcon("folder");
      setColor("hsl(215 80% 25%)");
      setIsOpen(false);
      onCategoriesChange();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this category?")) return;

    const { error } = await supabase.from("categories").delete().eq("id", id);

    if (error) {
      toast({
        title: "Error deleting category",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({ title: "Category deleted" });
      if (selectedCategory === id) onSelectCategory(null);
      onCategoriesChange();
    }
  };

  const getIconComponent = (iconName: string) => {
    const option = ICON_OPTIONS.find((o) => o.value === iconName);
    return option ? option.icon : FolderOpen;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Badge
          variant={selectedCategory === null ? "default" : "outline"}
          className="cursor-pointer"
          onClick={() => onSelectCategory(null)}
        >
          All
        </Badge>
        {categories.map((cat) => {
          const IconComponent = getIconComponent(cat.icon);
          return (
            <Badge
              key={cat.id}
              variant={selectedCategory === cat.id ? "default" : "outline"}
              className="cursor-pointer gap-1 group"
              style={{
                backgroundColor: selectedCategory === cat.id ? cat.color : undefined,
                borderColor: cat.color,
              }}
              onClick={() => onSelectCategory(cat.id)}
            >
              <IconComponent className="w-3 h-3" />
              {cat.name}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(cat.id);
                }}
                className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </Badge>
          );
        })}
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Badge variant="outline" className="cursor-pointer gap-1">
              <Plus className="w-3 h-3" />
              Add
            </Badge>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Category</DialogTitle>
              <DialogDescription>
                Organize your passwords with custom categories
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label>Name</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Banking"
                />
              </div>
              <div className="grid gap-2">
                <Label>Icon</Label>
                <Select value={icon} onValueChange={setIcon}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ICON_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        <div className="flex items-center gap-2">
                          <opt.icon className="w-4 h-4" />
                          {opt.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Color</Label>
                <div className="flex gap-2">
                  {COLOR_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setColor(opt.value)}
                      className={`w-8 h-8 rounded-full border-2 transition-transform ${
                        color === opt.value ? "scale-110 border-foreground" : "border-transparent"
                      }`}
                      style={{ backgroundColor: opt.value }}
                      title={opt.label}
                    />
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreate}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

export function CategorySelect({
  categories,
  value,
  onChange,
}: {
  categories: Category[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <Select value={value || "none"} onValueChange={(v) => onChange(v === "none" ? null : v)}>
      <SelectTrigger>
        <SelectValue placeholder="Select category" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">No Category</SelectItem>
        {categories.map((cat) => (
          <SelectItem key={cat.id} value={cat.id}>
            {cat.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
