import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../services/firebase";
import { getUploadDownloadUrl } from "../services/api";
import type { Bike } from "../types/models";
import { hasBookableAvailability } from "../utils/schedule";

export function useLiveBikes(currentUserId?: string | null) {
  const [bikes, setBikes] = useState<Bike[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "bikes"), async (snapshot) => {
      const rows = snapshot.docs.map((entry) => ({ id: entry.id, ...(entry.data() as Omit<Bike, "id">) }));
      const visible = rows.filter(
        (bike) =>
          !bike.archived &&
          bike.active !== false &&
          bike.avail !== false &&
          bike.approved !== false &&
          bike.ownerUid !== currentUserId &&
          hasBookableAvailability(bike),
      );

      const hydrated = await Promise.all(
        visible.map(async (bike) => {
          const upload = bike.photoUploadId ? await getUploadDownloadUrl(bike.photoUploadId).catch(() => null) : null;
          return { ...bike, imageUrl: upload?.url || null };
        }),
      );
      setBikes(hydrated);
      setLoading(false);
    });
    return unsubscribe;
  }, [currentUserId]);

  return useMemo(() => ({ bikes, loading }), [bikes, loading]);
}
