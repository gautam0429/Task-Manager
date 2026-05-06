import React, { useEffect, useState } from "react";
import { useAuth } from "@/src/contexts/AuthContext";
import { db } from "@/src/lib/firebase";
import { 
  collection, addDoc, getDocs, query, orderBy, serverTimestamp, doc, setDoc, onSnapshot, updateDoc, deleteDoc
} from "firebase/firestore";
import { handleFirestoreError, OperationType } from "@/src/lib/firestore-errors";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger 
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { 
  Plus, FolderKanban, Users, Calendar, ArrowRight, MoreVertical, Edit, Trash 
} from "lucide-react";
import { 
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Link } from "react-router-dom";

export default function Projects() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newProject, setNewProject] = useState({ name: "", description: "" });
  const [editingProject, setEditingProject] = useState<any>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);

  useEffect(() => {
    if (!user) return;

    // Real-time projects
    const unsubscribe = onSnapshot(collection(db, "projects"), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setProjects(data);
      setLoading(false);
    });

    if (user?.role === "ADMIN") fetchUsers();

    return () => unsubscribe();
  }, [user]);

  const fetchUsers = async () => {
    const res = await getDocs(collection(db, "users"));
    setUsers(res.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  const handleCreateProject = async () => {
    if (!newProject.name) return;
    try {
      await addDoc(collection(db, "projects"), {
        ...newProject,
        createdBy: user?.id,
        createdAt: serverTimestamp(),
      });
      toast.success("Project created successfully");
      setIsCreateOpen(false);
      setNewProject({ name: "", description: "" });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, "projects");
    }
  };

  const handleUpdateProject = async () => {
    if (!editingProject?.name) return;
    try {
      await updateDoc(doc(db, "projects", editingProject.id), {
        name: editingProject.name,
        description: editingProject.description,
      });
      toast.success("Project updated");
      setIsEditOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${editingProject.id}`);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      await deleteDoc(doc(db, "projects", projectId));
      toast.success("Project deleted");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
    }
  };

  const handleAddMember = async (projectId: string, userId: string) => {
    try {
      await addDoc(collection(db, "projects", projectId, "members"), {
        userId,
        projectId,
        addedAt: serverTimestamp(),
      });
      
      // Notify user
      try {
        await addDoc(collection(db, "notifications"), {
          userId,
          message: `System: You were associated with project "${projects.find(p => p.id === projectId)?.name}"`,
          type: "PROJECT_ASSIGNED",
          isRead: false,
          createdAt: serverTimestamp()
        });
      } catch (notifErr) {
        console.error("Notification failed", notifErr);
      }

      toast.success("Member associated");
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/members`);
    }
  };

  if (loading) return <div className="p-8">Loading ecosystem...</div>;

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
        <div className="space-y-1">
          <h1 className="text-4xl font-extrabold tracking-tight">Ecosystem</h1>
          <p className="text-muted-foreground max-w-lg">Orchestrate and manage high-level organizational objectives and strategic workspaces.</p>
        </div>
        {user?.role === "ADMIN" && (
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger 
              className={cn(
                buttonVariants({ variant: "default" }),
                "rounded-full shadow-lg shadow-primary/20 h-11 px-8 font-bold"
              )}
            >
                 <Plus className="w-4 h-4 mr-2" /> New Workspace
            </DialogTrigger>
            <DialogContent className="rounded-2xl max-w-md">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold">New Workspace</DialogTitle>
                <DialogDescription>Initialize a new strategic project for the team.</DialogDescription>
              </DialogHeader>
              <div className="space-y-5 py-4">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-muted-foreground ml-1">Workspace Name</Label>
                  <Input 
                    value={newProject.name} 
                    onChange={(e) => setNewProject({...newProject, name: e.target.value})} 
                    placeholder="e.g. Q4 Growth Initiative"
                    className="h-12 rounded-xl bg-muted/50 border-none ring-1 ring-border/50"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-muted-foreground ml-1">Mission Description</Label>
                  <Input 
                    value={newProject.description} 
                    onChange={(e) => setNewProject({...newProject, description: e.target.value})} 
                    placeholder="Define project goals..."
                    className="h-12 rounded-xl bg-muted/50 border-none ring-1 ring-border/50"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleCreateProject} className="w-full h-12 rounded-xl font-bold">Initialize Project</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {projects.map((project, idx) => (
          <motion.div
            key={project.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: idx * 0.05 }}
          >
            <Card className="group border-none shadow-sm ring-1 ring-border/50 bg-card/60 backdrop-blur-sm rounded-3xl overflow-hidden hover:ring-primary/40 transition-all duration-300">
              <CardHeader className="pb-4">
                <div className="flex justify-between items-start mb-4">
                  <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center text-primary group-hover:scale-110 transition-transform duration-300 border border-primary/20">
                    <FolderKanban className="w-6 h-6" />
                  </div>
                  {user?.role === "ADMIN" && (
                    <DropdownMenu>
                      <DropdownMenuTrigger 
                        className={cn(
                          buttonVariants({ variant: "ghost", size: "icon" }),
                          "h-8 w-8 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        )}
                      >
                          <MoreVertical className="w-4 h-4 text-muted-foreground" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="rounded-xl w-40">
                        <DropdownMenuItem onClick={() => { setEditingProject(project); setIsEditOpen(true); }} className="rounded-lg">
                          <Edit className="w-4 h-4 mr-2" /> Edit Details
                        </DropdownMenuItem>
                        <div className="h-px bg-muted my-1" />
                        <DropdownMenuItem onClick={() => handleDeleteProject(project.id)} className="text-destructive focus:text-destructive rounded-lg">
                          <Trash className="w-4 h-4 mr-2" /> Delete Project
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
                <CardTitle className="text-xl font-bold tracking-tight mb-2 group-hover:text-primary transition-colors">{project.name}</CardTitle>
                <CardDescription className="text-sm line-clamp-3 min-h-[60px] leading-relaxed">
                  {project.description || "No strategic overview provided for this workspace."}
                </CardDescription>
              </CardHeader>
              <CardContent className="pb-6">
                <div className="flex items-center justify-between">
                   <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground uppercase tracking-widest px-2 py-1 bg-muted/50 rounded-full">
                     <Calendar className="w-3 h-3" />
                     {project.createdAt && project.createdAt.toDate ? project.createdAt.toDate().toLocaleDateString() : "ACTIVE"}
                   </div>
                   
                   <div className="flex -space-x-2 overflow-hidden">
                      {[1,2,3].map(i => (
                        <div key={i} className="inline-block h-6 w-6 rounded-full ring-2 ring-background bg-muted flex items-center justify-center text-[10px] font-bold text-muted-foreground">U</div>
                      ))}
                   </div>
                </div>
              </CardContent>
              <CardFooter className="bg-muted/30 border-t border-border/40 p-4 flex justify-between items-center">
                {user?.role === "ADMIN" ? (
                  <Select onValueChange={(userId: string) => handleAddMember(project.id, userId)}>
                    <SelectTrigger className="w-[140px] h-9 text-[10px] font-bold uppercase border-none bg-transparent hover:bg-primary/5 rounded-full transition-colors">
                      <div className="flex items-center gap-2">
                        <Users className="w-3 h-3" />
                        <SelectValue placeholder="Add Member" />
                      </div>
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      {users.map(u => (
                        <SelectItem key={u.id} value={u.id} className="text-xs">{u.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : <div />}
                
                <Link to="/tasks">
                   <Button variant="ghost" size="sm" className="h-9 px-4 rounded-full text-xs font-bold gap-2 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                     View Space <ArrowRight className="w-3 h-3" />
                   </Button>
                </Link>
              </CardFooter>
            </Card>
          </motion.div>
        ))}
      </div>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">Edit Details</DialogTitle>
            <DialogDescription>Modify strategic parameters of this workspace.</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase text-muted-foreground ml-1">Workspace Name</Label>
              <Input 
                value={editingProject?.name || ""} 
                onChange={(e) => setEditingProject({...editingProject, name: e.target.value})} 
                className="h-12 rounded-xl bg-muted/50 border-none ring-1 ring-border/50"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase text-muted-foreground ml-1">Mission Description</Label>
              <Input 
                value={editingProject?.description || ""} 
                onChange={(e) => setEditingProject({...editingProject, description: e.target.value})} 
                className="h-12 rounded-xl bg-muted/50 border-none ring-1 ring-border/50"
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleUpdateProject} className="w-full h-12 rounded-xl font-bold">Persist Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
