import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../services/firebase";
import { getUploadDownloadUrl } from "../services/api";
import type { Bike, Booking, DamageReport, WithdrawalRequest } from "../types/models";
import { compareByCreatedDesc } from "../utils/format";

export function useOwnerData(userId?: string | null) {
  const [listings, setListings] = useState<Bike[]>([]);
  const [ownerBookings, setOwnerBookings] = useState<Booking[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [damageReports, setDamageReports] = useState<DamageReport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setListings([]);
      setOwnerBookings([]);
      setWithdrawals([]);
      setDamageReports([]);
      setLoading(false);
      return;
    }

    let remaining = 4;
    const done = () => {
      remaining -= 1;
      if (remaining <= 0) setLoading(false);
    };

    const unsubListings = onSnapshot(
      query(collection(db, "bikes"), where("ownerUid", "==", userId)),
      async (snapshot) => {
        const rows = snapshot.docs.map((entry) => ({ id: entry.id, ...(entry.data() as Omit<Bike, "id">) }));
        const hydrated = await Promise.all(
          rows.map(async (bike) => {
            const upload = bike.photoUploadId ? await getUploadDownloadUrl(bike.photoUploadId).catch(() => null) : null;
            return { ...bike, imageUrl: upload?.url || null };
          }),
        );
        setListings(hydrated.sort((a, b) => (a.name || "").localeCompare(b.name || "")));
        done();
      },
    );

    const unsubBookings = onSnapshot(
      query(collection(db, "bookings"), where("ownerUid", "==", userId)),
      (snapshot) => {
        setOwnerBookings(
          snapshot.docs
            .map((entry) => ({ id: entry.id, ...(entry.data() as Omit<Booking, "id">) }))
            .sort(compareByCreatedDesc),
        );
        done();
      },
    );

    const unsubWithdrawals = onSnapshot(
      query(collection(db, "withdrawal_requests"), where("userId", "==", userId)),
      (snapshot) => {
        setWithdrawals(
          snapshot.docs
            .map((entry) => ({ id: entry.id, ...(entry.data() as Omit<WithdrawalRequest, "id">) }))
            .sort(compareByCreatedDesc),
        );
        done();
      },
    );

    const unsubDamage = onSnapshot(
      query(collection(db, "damage_reports"), where("userId", "==", userId)),
      (snapshot) => {
        setDamageReports(
          snapshot.docs
            .map((entry) => ({ id: entry.id, ...(entry.data() as Omit<DamageReport, "id">) }))
            .sort(compareByCreatedDesc),
        );
        done();
      },
    );

    return () => {
      unsubListings();
      unsubBookings();
      unsubWithdrawals();
      unsubDamage();
    };
  }, [userId]);

  return useMemo(
    () => ({ listings, ownerBookings, withdrawals, damageReports, loading }),
    [listings, ownerBookings, withdrawals, damageReports, loading],
  );
}
