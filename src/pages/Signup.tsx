import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { auth, db } from "@/src/lib/firebase";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { motion } from "framer-motion";

import { ListChecks, User, UserPlus, Mail, ShieldCheck } from "lucide-react";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("MEMBER");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Create profile in Firestore
      await setDoc(doc(db, "users", user.uid), {
        name,
        email,
        role,
        createdAt: serverTimestamp(),
      });

      toast.success("Account created!");
      navigate("/");
    } catch (err: any) {
      console.error("Signup error:", err);
      const isEmailInUse = err.code === "auth/email-already-in-use" || 
                          (err.message && err.message.includes("auth/email-already-in-use"));
      const isWeakPassword = err.code === "auth/weak-password" || 
                            (err.message && err.message.includes("auth/weak-password"));
      const isInvalidEmail = err.code === "auth/invalid-email" || 
                            (err.message && err.message.includes("auth/invalid-email"));

      if (isEmailInUse) {
        toast.error("This email is already registered. Please sign in instead.");
      } else if (isWeakPassword) {
        toast.error("Password is too weak. Please use at least 6 characters.");
      } else if (isInvalidEmail) {
        toast.error("Please provide a valid business email address.");
      } else {
        toast.error(err.message || "Signup failed");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-indigo-100 via-slate-50 to-blue-100 dark:from-slate-950 dark:to-slate-900">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[20%] right-[10%] w-[35%] h-[35%] bg-primary/10 rounded-full blur-[100px] animate-pulse" />
        <div className="absolute bottom-[20%] left-[10%] w-[35%] h-[35%] bg-indigo-500/10 rounded-full blur-[100px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="w-full max-w-[480px] relative z-10"
      >
        <Card className="border-none shadow-2xl bg-card/60 backdrop-blur-xl ring-1 ring-border/50 rounded-3xl overflow-hidden">
          <CardHeader className="space-y-4 pt-10 pb-6 text-center">
            <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center text-primary-foreground shadow-2xl shadow-primary/40 mx-auto transform rotate-6 hover:rotate-0 transition-transform duration-300">
               <UserPlus className="w-9 h-9" />
            </div>
            <div className="space-y-1">
              <CardTitle className="text-3xl font-extrabold tracking-tight text-foreground">Begin Journey</CardTitle>
              <CardDescription className="font-medium text-muted-foreground">
                Join Task Manager and orchestrate your workflow with precision
              </CardDescription>
            </div>
          </CardHeader>
          
          <CardContent className="px-8 pb-8">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Full Identity</Label>
                  <div className="relative">
                     <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                     <Input
                      id="name"
                      placeholder="e.g. John Doe"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="pl-10 h-11 bg-background/50 border-none ring-1 ring-border/50 rounded-xl focus-visible:ring-primary/50 transition-all font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Work Email</Label>
                  <div className="relative">
                     <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                     <Input
                      id="email"
                      type="email"
                      placeholder="name@company.com"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10 h-11 bg-background/50 border-none ring-1 ring-border/50 rounded-xl focus-visible:ring-primary/50 transition-all font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Secure Password</Label>
                  <div className="relative">
                     <ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                     <Input
                      id="password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10 h-11 bg-background/50 border-none ring-1 ring-border/50 rounded-xl focus-visible:ring-primary/50 transition-all font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Assigned Role</Label>
                  <Select value={role} onValueChange={setRole}>
                    <SelectTrigger className="h-11 bg-background/50 border-none ring-1 ring-border/50 rounded-xl focus:ring-primary/50 transition-all font-medium">
                      <SelectValue placeholder="Identify your role" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="MEMBER">Team Member</SelectItem>
                      <SelectItem value="ADMIN">Administrator</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[10px] text-muted-foreground/60 px-1 italic">
                    Admins have full oversight of all platform activity.
                  </p>
                </div>
              </div>

              <div className="pt-4">
                <Button type="submit" className="w-full h-12 rounded-xl text-md font-bold shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all" disabled={loading}>
                  {loading ? (
                    <div className="flex items-center gap-2">
                       <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                       Provisioning...
                    </div>
                  ) : "Create Account"}
                </Button>
              </div>
            </form>
          </CardContent>
          
          <CardFooter className="bg-muted/30 py-6 border-t border-border/40">
            <p className="text-sm text-center w-full text-muted-foreground font-medium">
              Already standardized?{" "}
              <Link to="/login" className="text-primary hover:underline font-bold decoration-2 underline-offset-4">
                Sign In
              </Link>
            </p>
          </CardFooter>
        </Card>
      </motion.div>
    </div>
  );
}
