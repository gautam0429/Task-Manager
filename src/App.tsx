import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/src/contexts/AuthContext";
import { Toaster } from "@/components/ui/sonner";
import Login from "@/src/pages/Login";
import Signup from "@/src/pages/Signup";
import Dashboard from "@/src/pages/Dashboard";
import Projects from "@/src/pages/Projects";
import Tasks from "@/src/pages/Tasks";
import Team from "@/src/pages/Team";
import Navbar from "@/src/components/Navbar";

const ProtectedRoute = ({ children, adminOnly = false }: { children: React.ReactNode, adminOnly?: boolean }) => {
  const { user, loading } = useAuth();

  if (loading) return <div className="h-screen w-screen flex items-center justify-center">Loading...</div>;
  if (!user) return <Navigate to="/login" />;
  if (adminOnly && user.role !== "ADMIN") return <Navigate to="/" />;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto py-6 px-4 md:px-6">
        {children}
      </main>
    </div>
  );
};

import { ThemeProvider } from "@/src/components/ThemeProvider";
import { doc, getDocFromCache, getDocFromServer } from "firebase/firestore";
import { db } from "@/src/lib/firebase";

export default function App() {
  React.useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, "test", "connection"));
      } catch (error: any) {
        if (error?.message?.includes("offline")) {
          console.error("Firebase connection check failed: client is offline.");
        }
      }
    }
    testConnection();
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <AuthProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/projects" element={<ProtectedRoute><Projects /></ProtectedRoute>} />
            <Route path="/tasks" element={<ProtectedRoute><Tasks /></ProtectedRoute>} />
            <Route path="/team" element={<ProtectedRoute adminOnly><Team /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
          <Toaster />
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}
