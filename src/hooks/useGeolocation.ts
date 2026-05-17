import { useCallback, useEffect, useState } from "react";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../services/firebase";
import type { LatLng } from "../types/models";

export function useGeolocation(userId?: string | null) {
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [label, setLabel] = useState("Locating...");
  const [loading, setLoading] = useState(false);

  const reverseLabel = useCallback(async (point: LatLng) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${point.lat}&lon=${point.lng}&format=json`,
      );
      const data = await response.json();
      const area =
        data.address?.suburb ||
        data.address?.neighbourhood ||
        data.address?.town ||
        data.address?.city ||
        "Chennai";
      setLabel(area);
      if (userId) {
        await setDoc(
          doc(db, "users", userId),
          {
            location: {
              lat: Number(point.lat.toFixed(6)),
              lng: Number(point.lng.toFixed(6)),
              label: area,
              updatedAt: serverTimestamp(),
            },
          },
          { merge: true },
        );
      }
      return area;
    } catch {
      setLabel("Chennai");
      return "Chennai";
    }
  }, [userId]);

  const refresh = useCallback(async () => {
    if (!navigator.geolocation) return;
    setLoading(true);
    await new Promise<void>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const point = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          setCoords(point);
          await reverseLabel(point);
          setLoading(false);
          resolve();
        },
        () => {
          setLabel("Chennai");
          setLoading(false);
          resolve();
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
      );
    });
  }, [reverseLabel]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { coords, label, loading, refresh };
}
