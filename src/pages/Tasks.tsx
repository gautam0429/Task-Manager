import React, { useEffect, useState } from "react";
import { useAuth } from "@/src/contexts/AuthContext";
import { db } from "@/src/lib/firebase";
import { 
  collection, addDoc, getDocs, query, orderBy, serverTimestamp, updateDoc, doc, onSnapshot, where, deleteDoc
} from "firebase/firestore";
import { handleFirestoreError, OperationType } from "@/src/lib/firestore-errors";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { 
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger 
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Plus, User, Search, Filter, MoreHorizontal, Edit, Trash, Calendar, 
  CheckCircle2, Clock, AlertCircle, Trash2
} from "lucide-react";
import { 
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { format } from "date-fns";

const statuses = [
  { id: "TODO", label: "To Do", icon: Clock, color: "text-slate-500", bg: "bg-slate-100" },
  { id: "IN_PROGRESS", label: "In Progress", icon: AlertCircle, color: "text-blue-500", bg: "bg-blue-100" },
  { id: "DONE", label: "Done", icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-100" },
];

const priorities = [
  { id: "LOW", label: "Low", color: "bg-slate-100 text-slate-800" },
  { id: "MEDIUM", label: "Medium", color: "bg-blue-100 text-blue-800" },
  { id: "HIGH", label: "High", color: "bg-orange-100 text-orange-800" },
  { id: "URGENT", label: "Urgent", color: "bg-red-100 text-red-800" },
];

export default function Tasks() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  
  // Filters
  const [search, setSearch] = useState("");
  const [filterProject, setFilterProject] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterMember, setFilterMember] = useState("all");

  const [newTask, setNewTask] = useState({
    title: "",
    description: "",
    priority: "MEDIUM",
    projectId: "",
    assigneeId: "",
    dueDate: "",
  });

  const [editingTask, setEditingTask] = useState<any>(null);

  useEffect(() => {
    if (!user) return;

    let q;
    if (user.role === "ADMIN") {
      q = query(collection(db, "tasks"), orderBy("createdAt", "desc"));
    } else {
      q = query(collection(db, "tasks"), where("assigneeId", "==", user.id), orderBy("createdAt", "desc"));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setTasks(data);
      setLoading(false);
    });

    fetchProjectsAndUsers();

    return () => unsubscribe();
  }, [user]);

  const fetchProjectsAndUsers = async () => {
    const [pSnap, uSnap] = await Promise.all([
      getDocs(collection(db, "projects")),
      getDocs(collection(db, "users")),
    ]);
    setProjects(pSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    setUsers(uSnap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  const handleCreateTask = async () => {
    if (!newTask.title || !newTask.projectId) {
      toast.error("Title and project are required");
      return;
    }
    try {
      await addDoc(collection(db, "tasks"), {
        ...newTask,
        status: "TODO",
        createdAt: serverTimestamp(),
      });
      
      if (newTask.assigneeId) {
        try {
          await addDoc(collection(db, "notifications"), {
              userId: newTask.assigneeId,
              message: `New task assigned: ${newTask.title}`,
              type: "TASK_ASSIGNED",
              isRead: false,
              createdAt: serverTimestamp()
          });
        } catch (notifErr) {
          console.error("Notification failed", notifErr);
        }
      }

      toast.success("Task created");
      setIsCreateOpen(false);
      setNewTask({ title: "", description: "", priority: "MEDIUM", projectId: "", assigneeId: "", dueDate: "" });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, "tasks");
    }
  };

  const updateTaskStatus = async (taskId: string, status: string) => {
    try {
      await updateDoc(doc(db, "tasks", taskId), { status });
      toast.success(`Task marked as ${status.replace('_', ' ').toLowerCase()}`);
    } catch (err: any) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${taskId}`);
    }
  };

  const handleUpdateTask = async () => {
    if (!editingTask?.title || !editingTask?.id) return;
    try {
      await updateDoc(doc(db, "tasks", editingTask.id), {
        title: editingTask.title,
        description: editingTask.description,
        priority: editingTask.priority,
        projectId: editingTask.projectId,
        assigneeId: editingTask.assigneeId,
        dueDate: editingTask.dueDate,
        status: editingTask.status,
      });
      toast.success("Task updated");
      setIsEditOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${editingTask.id}`);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      setLoading(true);
      await deleteDoc(doc(db, "tasks", taskId));
      toast.success("Task permanently removed");
    } catch (err: any) {
      handleFirestoreError(err, OperationType.DELETE, `tasks/${taskId}`);
    } finally {
      setLoading(false);
    }
  };

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(search.toLowerCase()) || 
                         task.description?.toLowerCase().includes(search.toLowerCase());
    const matchesProject = filterProject === "all" || task.projectId === filterProject;
    const matchesStatus = filterStatus === "all" || task.status === filterStatus;
    const matchesMember = filterMember === "all" || task.assigneeId === filterMember;
    
    return matchesSearch && matchesProject && matchesStatus && matchesMember;
  });

  if (loading) return <div className="p-8">Loading tasks...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Workflows</h1>
          <p className="text-muted-foreground text-sm">Manage and track project assignments through the lifecycle.</p>
        </div>

        <div className="flex items-center gap-2">
          {user?.role === "ADMIN" && (
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger 
                className={cn(
                  buttonVariants({ variant: "default" }),
                  "rounded-full shadow-lg shadow-primary/20"
                )}
              >
                  <Plus className="w-4 h-4 mr-2" /> New Task
              </DialogTrigger>
              <DialogContent className="max-w-xl rounded-2xl">
                <DialogHeader>
                  <DialogTitle>Create Task</DialogTitle>
                  <DialogDescription>Assign a new piece of work to a team member.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-6 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2 space-y-2">
                       <Label>Task Title</Label>
                       <Input value={newTask.title} onChange={e => setNewTask({...newTask, title: e.target.value})} placeholder="e.g. Design landing page" />
                    </div>
                    <div className="col-span-2 space-y-2">
                       <Label>Description</Label>
                       <Input value={newTask.description} onChange={e => setNewTask({...newTask, description: e.target.value})} placeholder="Detailed explanation..." />
                    </div>
                    <div className="space-y-2">
                       <Label>Project</Label>
                       <Select onValueChange={(v: string) => setNewTask({...newTask, projectId: v})}>
                         <SelectTrigger className="rounded-lg"><SelectValue placeholder="Project"/></SelectTrigger>
                         <SelectContent>
                           {projects.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                         </SelectContent>
                       </Select>
                    </div>
                    <div className="space-y-2">
                       <Label>Assignee</Label>
                       <Select onValueChange={(v: string) => setNewTask({...newTask, assigneeId: v})}>
                         <SelectTrigger className="rounded-lg"><SelectValue placeholder="Member"/></SelectTrigger>
                         <SelectContent>
                           {users.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                         </SelectContent>
                       </Select>
                    </div>
                    <div className="space-y-2">
                       <Label>Priority</Label>
                       <Select value={newTask.priority} onValueChange={(v: string) => setNewTask({...newTask, priority: v})}>
                         <SelectTrigger className="rounded-lg"><SelectValue/></SelectTrigger>
                         <SelectContent>
                           {priorities.map(p => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}
                         </SelectContent>
                       </Select>
                    </div>
                    <div className="space-y-2">
                       <Label>Due Date</Label>
                       <Input type="date" className="rounded-lg" value={newTask.dueDate} onChange={e => setNewTask({...newTask, dueDate: e.target.value})} />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button onClick={handleCreateTask} className="w-full rounded-xl">Create and Notify</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card className="border-none shadow-sm ring-1 ring-border/50 bg-card/50 overflow-hidden">
        <CardContent className="p-4 flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Search tasks..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 h-10 rounded-lg border-none bg-background ring-1 ring-border/30 focus-visible:ring-primary/50"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[140px] h-10 rounded-lg bg-background border-none ring-1 ring-border/30">
                <div className="flex items-center gap-2">
                  <Filter className="w-3 h-3 text-muted-foreground" />
                  <SelectValue placeholder="Status" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {statuses.map(s => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={filterProject} onValueChange={setFilterProject}>
              <SelectTrigger className="w-[160px] h-10 rounded-lg bg-background border-none ring-1 ring-border/30">
                <SelectValue placeholder="Project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Projects</SelectItem>
                {projects.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>

            {user?.role === "ADMIN" && (
              <Select value={filterMember} onValueChange={setFilterMember}>
                <SelectTrigger className="w-[160px] h-10 rounded-lg bg-background border-none ring-1 ring-border/30">
                  <SelectValue placeholder="Member" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Members</SelectItem>
                  {users.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Task List */}
      <div className="rounded-xl border border-border/50 bg-card overflow-hidden shadow-sm">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="w-[40%]">Task Title</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Assignee</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <AnimatePresence mode="popLayout">
              {filteredTasks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                    No tasks found matching these criteria.
                  </TableCell>
                </TableRow>
              ) : (
                filteredTasks.map(task => {
                  const statusInfo = statuses.find(s => s.id === task.status);
                  const priorityInfo = priorities.find(p => p.id === task.priority);
                  const assignee = users.find(u => u.id === task.assigneeId);
                  const project = projects.find(p => p.id === task.projectId);

                  return (
                    <motion.tr
                      key={task.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="group transition-colors hover:bg-muted/30"
                    >
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <span className="font-bold text-sm tracking-tight">{task.title}</span>
                          <div className="flex items-center gap-2">
                             <Badge variant="outline" className="text-[9px] text-muted-foreground bg-muted/50 px-1.5 py-0 border-none font-bold tracking-wider uppercase">{project?.name || "Global"}</Badge>
                             {task.dueDate && (
                               <div className="flex items-center gap-1 text-[10px] text-muted-foreground font-medium">
                                 <Calendar className="w-3 h-3" />
                                 {task.dueDate}
                               </div>
                             )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={`${statusInfo?.bg} ${statusInfo?.color} border-none rounded-full px-3 py-0.5 text-[11px] font-medium`}>
                          <statusInfo.icon className="w-3 h-3 mr-1.5" />
                          {statusInfo?.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`${priorityInfo?.color} border-none text-[10px] uppercase font-bold tracking-tight`}>
                          {priorityInfo?.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-primary/10 border flex items-center justify-center text-[10px] font-bold text-primary">
                             {assignee?.name.charAt(0) || <User className="w-3 h-3"/>}
                          </div>
                          <span className="text-xs font-medium text-foreground/80">{assignee?.name || "Unassigned"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger 
                            className={cn(
                              buttonVariants({ variant: "ghost", size: "icon" }),
                              "h-8 w-8 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                            )}
                          >
                              <MoreHorizontal className="w-4 h-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-xl w-40">
                            {user?.role === "ADMIN" && (
                              <>
                                <DropdownMenuItem onClick={() => { setEditingTask(task); setIsEditOpen(true); }}>
                                  <Edit className="w-4 h-4 mr-2" /> Edit Task
                                </DropdownMenuItem>
                                <div className="h-px bg-muted my-1" />
                              </>
                            )}
                            <DropdownMenuItem onClick={() => updateTaskStatus(task.id, "TODO")} disabled={task.status === "TODO"}>
                              <Clock className="w-4 h-4 mr-2" /> Move to To Do
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => updateTaskStatus(task.id, "IN_PROGRESS")} disabled={task.status === "IN_PROGRESS"}>
                              <AlertCircle className="w-4 h-4 mr-2" /> Mark In Progress
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => updateTaskStatus(task.id, "DONE")} disabled={task.status === "DONE"}>
                              <CheckCircle2 className="w-4 h-4 mr-2" /> Mark Done
                            </DropdownMenuItem>
                            {user?.role === "ADMIN" && (
                              <>
                                <div className="h-px bg-muted my-1" />
                                <DropdownMenuItem onClick={() => handleDeleteTask(task.id)} className="text-destructive focus:text-destructive">
                                  <Trash2 className="w-4 h-4 mr-2" /> Delete Task
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </motion.tr>
                  );
                })
              )}
            </AnimatePresence>
          </TableBody>
        </Table>
      </div>

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-xl rounded-2xl">
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
            <DialogDescription>Modify task details and assignments.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-6 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-2">
                 <Label>Title</Label>
                 <Input value={editingTask?.title || ""} onChange={e => setEditingTask({...editingTask, title: e.target.value})} />
              </div>
              <div className="col-span-2 space-y-2">
                 <Label>Description</Label>
                 <Input value={editingTask?.description || ""} onChange={e => setEditingTask({...editingTask, description: e.target.value})} />
              </div>
              <div className="space-y-2">
                 <Label>Project</Label>
                 <Select value={editingTask?.projectId} onValueChange={(v: string) => setEditingTask({...editingTask, projectId: v})}>
                   <SelectTrigger className="rounded-lg"><SelectValue placeholder="Select Project"/></SelectTrigger>
                   <SelectContent>
                     {projects.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                   </SelectContent>
                 </Select>
              </div>
              <div className="space-y-2">
                 <Label>Assignee</Label>
                 <Select value={editingTask?.assigneeId} onValueChange={(v: string) => setEditingTask({...editingTask, assigneeId: v})}>
                   <SelectTrigger className="rounded-lg"><SelectValue placeholder="Select Assignee"/></SelectTrigger>
                   <SelectContent>
                     {users.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                   </SelectContent>
                 </Select>
              </div>
              <div className="space-y-2">
                 <Label>Status</Label>
                 <Select value={editingTask?.status} onValueChange={(v: string) => setEditingTask({...editingTask, status: v})}>
                   <SelectTrigger className="rounded-lg"><SelectValue/></SelectTrigger>
                   <SelectContent>
                     {statuses.map(s => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
                   </SelectContent>
                 </Select>
              </div>
              <div className="space-y-2">
                 <Label>Priority</Label>
                 <Select value={editingTask?.priority} onValueChange={(v: string) => setEditingTask({...editingTask, priority: v})}>
                   <SelectTrigger className="rounded-lg"><SelectValue/></SelectTrigger>
                   <SelectContent>
                     {priorities.map(p => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}
                   </SelectContent>
                 </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleUpdateTask} className="w-full rounded-xl">Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
