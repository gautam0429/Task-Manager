import React, { useEffect, useState } from "react";
import { useAuth } from "@/src/contexts/AuthContext";
import { db } from "@/src/lib/firebase";
import { collection, getDocs, query, orderBy, limit, where } from "firebase/firestore";
import { handleFirestoreError, OperationType } from "@/src/lib/firestore-errors";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from "recharts";
import { CheckCircle2, Clock, AlertCircle, TrendingUp, Users, FolderKanban, ListChecks } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

interface Stats {
  totalTasks: number;
  tasksByStatus: { name: string; count: number; status: string }[];
  recentTasks: any[];
}

const statusColors: Record<string, string> = {
  TODO: "#94a3b8",
  IN_PROGRESS: "#3b82f6",
  DONE: "#10b981",
};

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<any[]>([]);
  const [selectedMember, setSelectedMember] = useState<string>("all");

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const uSnap = await getDocs(collection(db, "users"));
        setUsers(uSnap.docs.map(d => ({ id: d.id, ...(d.data() as any) })));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, "users");
      }
    };
    if (user?.role === "ADMIN") fetchUsers();
  }, [user]);

  useEffect(() => {
    const fetchStats = async () => {
      if (!user) return;
      try {
        let tasksQuery;
        if (user.role === "ADMIN") {
          if (selectedMember !== "all") {
            tasksQuery = query(collection(db, "tasks"), where("assigneeId", "==", selectedMember));
          } else {
            tasksQuery = collection(db, "tasks");
          }
        } else {
          tasksQuery = query(collection(db, "tasks"), where("assigneeId", "==", user.id));
        }

        const tasksSnap = await getDocs(tasksQuery);
        const tasks = tasksSnap.docs.map(d => ({ id: d.id, ...(d.data() as any) }));

        const totalTasks = tasks.length;
        
        const statusCounts: Record<string, number> = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
        tasks.forEach((t: any) => {
          if (statusCounts[t.status] !== undefined) statusCounts[t.status]++;
        });

        const tasksByStatus = Object.entries(statusCounts).map(([status, count]) => ({
          name: status.replace("_", " "),
          count,
          status
        }));

        const recentTasks = [...tasks].sort((a: any, b: any) => 
          (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
        ).slice(0, 5);

        setStats({ totalTasks, tasksByStatus, recentTasks });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, "tasks");
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [user, selectedMember]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}
        </div>
        <Skeleton className="h-[400px] w-full rounded-2xl" />
      </div>
    );
  }

  const completionRate = stats?.totalTasks ? Math.round(((stats.tasksByStatus.find(s => s.status === "DONE")?.count || 0) / stats.totalTasks) * 100) : 0;

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
        <div className="space-y-1">
          <Badge variant="outline" className="rounded-full px-3 py-1 bg-primary/5 text-primary border-primary/20 font-semibold tracking-wide">
            {user?.role === "ADMIN" ? "ADMINISTRATION" : "PERSONAL DASHBOARD"}
          </Badge>
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-br from-foreground to-foreground/60 bg-clip-text text-transparent">
            {user?.role === "ADMIN" ? "System Insights" : `Welcome back, ${user?.name}`}
          </h1>
          <p className="text-muted-foreground max-w-lg">
            {user?.role === "ADMIN" 
              ? "Monitor team output and project velocity across the organization." 
              : "Track your contributions and upcoming milestones."}
          </p>
        </div>
        
        {user?.role === "ADMIN" && (
          <div className="flex flex-col gap-2">
            <Label className="text-[10px] uppercase font-bold text-muted-foreground ml-1">Filter by Team Member</Label>
            <div className="flex items-center gap-2">
              <Select value={selectedMember} onValueChange={setSelectedMember}>
                <SelectTrigger className="w-[200px] h-10 rounded-xl bg-card shadow-sm border-none ring-1 ring-border/50">
                  <SelectValue placeholder="All Members" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="all">Entire Team</SelectItem>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </header>

      {/* Metrics Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <Card className="h-full border-none shadow-sm ring-1 ring-border/40 bg-card/60 backdrop-blur-sm overflow-hidden group">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Total Tasks</span>
              <div className="p-2 bg-blue-500/10 rounded-lg group-hover:scale-110 transition-transform">
                <ListChecks className="w-4 h-4 text-blue-500" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">{stats?.totalTasks}</div>
              <p className="text-xs text-muted-foreground mt-2 font-medium">In the current selection</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}>
          <Card className="h-full border-none shadow-sm ring-1 ring-border/40 bg-card/60 backdrop-blur-sm overflow-hidden group">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Done</span>
              <div className="p-2 bg-emerald-500/10 rounded-lg group-hover:scale-110 transition-transform">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">{stats?.tasksByStatus.find(s => s.status === "DONE")?.count || 0}</div>
              <p className="text-xs text-emerald-500 mt-2 font-semibold">Completed work</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.2 }}>
          <Card className="h-full border-none shadow-sm ring-1 ring-border/40 bg-card/60 backdrop-blur-sm overflow-hidden group">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">In Progress</span>
              <div className="p-2 bg-blue-500/10 rounded-lg group-hover:scale-110 transition-transform">
                <Clock className="w-4 h-4 text-blue-500" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">{stats?.tasksByStatus.find(s => s.status === "IN_PROGRESS")?.count || 0}</div>
              <p className="text-xs text-blue-500 mt-2 font-semibold">Active focus</p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.3 }}>
          <Card className="h-full border-none shadow-sm ring-1 ring-border/40 bg-card/60 backdrop-blur-sm overflow-hidden group">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Velocity</span>
              <div className="p-2 bg-primary/10 rounded-lg group-hover:scale-110 transition-transform">
                <TrendingUp className="w-4 h-4 text-primary" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold">{completionRate}%</div>
              <div className="w-full h-1.5 bg-muted rounded-full mt-3 overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${completionRate}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  className="h-full bg-primary"
                />
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border-none shadow-sm ring-1 ring-border/40 bg-card/60 backdrop-blur-sm rounded-2xl">
          <CardHeader>
            <CardTitle className="text-lg">Distribution</CardTitle>
            <CardDescription>Workload balance by status</CardDescription>
          </CardHeader>
          <CardContent className="h-[350px] pl-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats?.tasksByStatus}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" opacity={0.4} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip 
                  cursor={{ fill: 'hsl(var(--muted))', opacity: 0.2 }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 8px 32px rgba(0,0,0,0.1)', backgroundColor: 'hsl(var(--card))' }}
                 />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} barSize={50}>
                  {stats?.tasksByStatus.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={statusColors[entry.status] || "#3b82f6"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-none shadow-sm ring-1 ring-border/40 bg-card/60 backdrop-blur-sm rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg">Recent Feed</CardTitle>
              <CardDescription>Latest task activity</CardDescription>
            </div>
            <Link to="/tasks">
              <Button variant="ghost" size="sm" className="h-8 rounded-full text-xs">View all</Button>
            </Link>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[350px] pr-4">
              <div className="space-y-4">
                {stats?.recentTasks.map((task) => (
                  <div key={task.id} className="flex items-start gap-4 p-3 rounded-xl hover:bg-muted/50 transition-all border border-transparent hover:border-border/50 group">
                    <div className={`mt-1 h-9 w-9 rounded-full flex items-center justify-center shrink-0 ${task.status === "DONE" ? "bg-emerald-500/10 text-emerald-500" : "bg-primary/10 text-primary"}`}>
                      {task.status === "DONE" ? <CheckCircle2 className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start gap-2">
                        <p className="text-sm font-bold truncate tracking-tight">{task.title}</p>
                        <Badge variant="secondary" className="text-[9px] h-4 px-1 rounded uppercase bg-muted text-muted-foreground border-none font-bold">
                          {task.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{task.description || "No description."}</p>
                      <div className="flex items-center gap-2 mt-2">
                         <div className="w-4 h-4 rounded-full bg-muted flex items-center justify-center text-[8px] font-bold text-muted-foreground">U</div>
                         <span className="text-[10px] font-medium text-muted-foreground">Assigned to {users.find(u => u.id === task.assigneeId)?.name || "Unassigned"}</span>
                      </div>
                    </div>
                  </div>
                ))}
                {stats?.recentTasks.length === 0 && (
                  <div className="text-center py-20 flex flex-col items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
                      <AlertCircle className="w-6 h-6 text-muted-foreground/40" />
                    </div>
                    <p className="text-sm font-medium text-muted-foreground">No recent activity detected.</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
