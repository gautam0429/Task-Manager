import React, { useEffect, useState } from "react";
import { useAuth } from "@/src/contexts/AuthContext";
import { db } from "@/src/lib/firebase";
import { initializeApp, deleteApp, getApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";
import firebaseConfig from "@/firebase-config.json";
import { 
  collection, getDocs, doc, updateDoc, deleteDoc, onSnapshot, query, orderBy, setDoc, serverTimestamp 
} from "firebase/firestore";
import { handleFirestoreError, OperationType } from "@/src/lib/firestore-errors";
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table";
import { 
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { 
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger 
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { MoreHorizontal, UserMinus, ShieldCheck, Mail, ShieldAlert, UserPlus, Lock } from "lucide-react";
import { toast } from "sonner";

export default function Team() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newMember, setNewMember] = useState({ name: "", email: "", password: "", role: "MEMBER" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (currentUser?.role !== "ADMIN") return;

    const unsubscribe = onSnapshot(query(collection(db, "users"), orderBy("name")), (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser]);

  const handleCreateMember = async () => {
    if (!newMember.email || !newMember.password || !newMember.name) {
      toast.error("Please fill in all required fields");
      return;
    }
    
    setIsSubmitting(true);
    let secondaryApp;
    try {
      // Initialize a secondary app to create user without signing out current admin
      const secondaryAppName = `secondary-app-${Date.now()}`;
      secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
      const secondaryAuth = getAuth(secondaryApp);
      
      const userCredential = await createUserWithEmailAndPassword(secondaryAuth, newMember.email, newMember.password);
      const newUser = userCredential.user;

      // Create profile in Firestore using the main db instance
      try {
        await setDoc(doc(db, "users", newUser.uid), {
          name: newMember.name,
          email: newMember.email,
          role: newMember.role,
          createdAt: serverTimestamp(),
        });
      } catch (firestoreErr) {
        handleFirestoreError(firestoreErr, OperationType.CREATE, `users/${newUser.uid}`);
      }

      toast.success("Team member created successfully");
      setIsCreateOpen(false);
      setNewMember({ name: "", email: "", password: "", role: "MEMBER" });
    } catch (err: any) {
      console.error(err);
      const isEmailInUse = err.code === "auth/email-already-in-use" || 
                          (err.message && err.message.includes("auth/email-already-in-use"));
      const isWeakPassword = err.code === "auth/weak-password" || 
                            (err.message && err.message.includes("auth/weak-password"));
      const isInvalidEmail = err.code === "auth/invalid-email" || 
                            (err.message && err.message.includes("auth/invalid-email"));

      if (isEmailInUse) {
        toast.error("This email is already registered to a team member.");
      } else if (isWeakPassword) {
        toast.error("Password is too weak. Please use at least 6 characters.");
      } else if (isInvalidEmail) {
        toast.error("Please provide a valid business email address.");
      } else {
        toast.error(err.message || "Failed to create member");
      }
    } finally {
      if (secondaryApp) {
        await deleteApp(secondaryApp);
      }
      setIsSubmitting(false);
    }
  };

  const toggleRole = async (userId: string, currentRole: string) => {
    if (userId === currentUser?.id) {
       toast.error("You cannot change your own role.");
       return;
    }
    const newRole = currentRole === "ADMIN" ? "MEMBER" : "ADMIN";
    try {
      await updateDoc(doc(db, "users", userId), { role: newRole });
      toast.success(`User updated to ${newRole}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const deleteUser = async (userId: string) => {
    if (userId === currentUser?.id) {
       toast.error("You cannot delete yourself.");
       return;
    }
    
    try {
      await deleteDoc(doc(db, "users", userId));
      toast.success("User removed from Task Manager");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${userId}`);
    }
  };

  if (currentUser?.role !== "ADMIN") {
     return <div className="p-12 text-center flex flex-col items-center gap-4">
       <ShieldAlert className="w-12 h-12 text-muted-foreground/30" />
       <p className="text-muted-foreground font-medium">Access denied. Administrator privileges required.</p>
     </div>;
  }

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
        <div className="space-y-1">
          <h1 className="text-4xl font-extrabold tracking-tight">Access Control</h1>
          <p className="text-muted-foreground max-w-lg">Manage platform access, roles, and administrative permissions for the entire team.</p>
        </div>
        
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger 
            className={cn(
              buttonVariants({ variant: "default" }),
              "rounded-full shadow-lg shadow-primary/20 h-11 px-8 font-bold gap-2"
            )}
          >
            <UserPlus className="w-4 h-4" /> Provision Member
          </DialogTrigger>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold">New Member Details</DialogTitle>
              <DialogDescription>Create search credentials and access levels for a new team member.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-muted-foreground ml-1">Full Name</Label>
                <div className="relative">
                  <Badge className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 p-0 flex items-center justify-center bg-transparent text-muted-foreground"><ShieldCheck className="w-4 h-4" /></Badge>
                  <Input 
                    value={newMember.name} 
                    onChange={(e) => setNewMember({...newMember, name: e.target.value})} 
                    placeholder="Enter full name"
                    className="pl-10 h-11 rounded-xl bg-muted/50 border-none ring-1 ring-border/50"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-muted-foreground ml-1">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input 
                    type="email"
                    value={newMember.email} 
                    onChange={(e) => setNewMember({...newMember, email: e.target.value})} 
                    placeholder="work@company.com"
                    className="pl-10 h-11 rounded-xl bg-muted/50 border-none ring-1 ring-border/50"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-muted-foreground ml-1">Initial Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input 
                    type="password"
                    value={newMember.password} 
                    onChange={(e) => setNewMember({...newMember, password: e.target.value})} 
                    placeholder="Set access code"
                    className="pl-10 h-11 rounded-xl bg-muted/50 border-none ring-1 ring-border/50"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-muted-foreground ml-1">Assigned Privilege</Label>
                <Select value={newMember.role} onValueChange={(val) => setNewMember({...newMember, role: val})}>
                  <SelectTrigger className="h-11 rounded-xl bg-muted/50 border-none ring-1 ring-border/50">
                    <SelectValue placeholder="Identify role" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="MEMBER">Standard Member</SelectItem>
                    <SelectItem value="ADMIN">Administrator</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleCreateMember} disabled={isSubmitting} className="w-full h-12 rounded-xl font-bold">
                {isSubmitting ? "Provisioning..." : "Initialize Member"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </header>

      <Card className="border-none shadow-sm ring-1 ring-border/50 bg-card/60 backdrop-blur-sm rounded-2xl overflow-hidden">
        <CardHeader className="border-b bg-muted/30">
          <CardTitle>Team Directory</CardTitle>
          <CardDescription>View and manage all registered accounts on Task Manager.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="hover:bg-transparent">
                <TableHead className="px-6 h-12">Member</TableHead>
                <TableHead className="h-12">Account ID / Email</TableHead>
                <TableHead className="h-12">Permissions</TableHead>
                <TableHead className="text-right h-12 px-6">Management</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((member) => (
                <TableRow key={member.id} className="group hover:bg-muted/30 transition-colors">
                  <TableCell className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center font-bold text-primary group-hover:scale-105 transition-transform">
                         {member.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex flex-col">
                        <span className="font-bold text-sm">{member.name}</span>
                        {member.id === currentUser?.id && <span className="text-[10px] text-primary font-bold uppercase tracking-wider">Current User</span>}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                       <div className="flex items-center gap-1.5 text-sm text-foreground/80">
                         <Mail className="w-3.5 h-3.5 text-muted-foreground" /> {member.email}
                       </div>
                       <span className="text-[10px] font-mono text-muted-foreground px-1 py-0.5 rounded bg-muted w-fit">{member.id}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={member.role === "ADMIN" ? "default" : "outline"} className={`rounded-full px-3 py-0.5 text-[10px] font-bold tracking-wider uppercase border-none ${member.role === "ADMIN" ? "bg-primary shadow-sm" : "bg-muted text-muted-foreground"}`}>
                      {member.role === "ADMIN" ? <ShieldCheck className="w-3 h-3 mr-1.5" /> : <ShieldAlert className="w-3 h-3 mr-1.5 opacity-50" />}
                      {member.role}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right px-6">
                    <DropdownMenu>
                      <DropdownMenuTrigger 
                        className={cn(
                          buttonVariants({ variant: "ghost", size: "icon" }),
                          "h-9 w-9 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        )}
                      >
                          <MoreHorizontal className="h-4 w-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="rounded-xl w-48 p-1">
                          <DropdownMenuLabel className="px-2 py-1.5 text-[10px] font-bold uppercase text-muted-foreground">Modify Access</DropdownMenuLabel>
                          <DropdownMenuItem onClick={() => toggleRole(member.id, member.role)} className="rounded-lg">
                            <ShieldCheck className="mr-2 h-4 w-4" />
                            {member.role === "ADMIN" ? "Revoke Admin" : "Grant Admin"}
                          </DropdownMenuItem>
                          <div className="h-px bg-muted my-1" />
                          <DropdownMenuItem 
                            onClick={() => deleteUser(member.id)} 
                            className="text-destructive focus:text-destructive rounded-lg"
                            disabled={member.id === currentUser?.id}
                          >
                            <UserMinus className="mr-2 h-4 w-4" />
                            Remove Member
                          </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
