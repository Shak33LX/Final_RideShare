import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../services/firebase";
import type { Booking } from "../types/models";
import { compareByCreatedDesc } from "../utils/format";

export function useUserBookings(userId?: string | null) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setBookings([]);
      setLoading(false);
      return;
    }
    const bookingQuery = query(collection(db, "bookings"), where("userId", "==", userId));
    const unsubscribe = onSnapshot(bookingQuery, (snapshot) => {
      const next = snapshot.docs
        .map((entry) => ({ id: entry.id, ...(entry.data() as Omit<Booking, "id">) }))
        .sort(compareByCreatedDesc);
      setBookings(next);
      setLoading(false);
    });
    return unsubscribe;
  }, [userId]);

  return useMemo(() => ({ bookings, loading }), [bookings, loading]);
}
