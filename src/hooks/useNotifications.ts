import { useState, useEffect } from "react";
import { db } from "@/src/lib/firebase";
import { 
  collection, query, where, orderBy, onSnapshot, updateDoc, doc, limit 
} from "firebase/firestore";
import { useAuth } from "@/src/contexts/AuthContext";
import { toast } from "sonner";

export interface Notification {
  id: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: any;
}

export const useNotifications = () => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, "notifications"),
      where("userId", "==", user.id),
      orderBy("createdAt", "desc"),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Notification[];
      
      // If new notification added (not just initial fetch)
      if (notifications.length > 0 && data.length > notifications.length) {
          const newest = data[0];
          if (!newest.isRead) toast.info(newest.message);
      }
      
      setNotifications(data);
    });

    return () => unsubscribe();
  }, [user]);

  const markAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, "notifications", id), { isRead: true });
    } catch (err) {
      console.error("Mark as read failed", err);
    }
  };

  return { notifications, markAsRead };
};
