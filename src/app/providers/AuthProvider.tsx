import { createContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { User } from "firebase/auth";
import { onAuthStateChanged, updateProfile } from "firebase/auth";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "../../services/firebase";
import { getUploadDownloadUrl } from "../../services/api";
import type { AuthSession, UserProfileDoc } from "../../types/models";

export const AuthContext = createContext<AuthSession | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setProfileImageUrl(null);
        setLoading(false);
        return;
      }

      await setDoc(
        doc(db, "users", nextUser.uid),
        {
          uid: nextUser.uid,
          email: nextUser.email || "",
          displayName: nextUser.displayName || "",
          fullName: nextUser.displayName || nextUser.email?.split("@")[0] || "RideShare user",
          createdAt: serverTimestamp(),
        },
        { merge: true },
      ).catch(() => undefined);

      if (!nextUser.displayName && nextUser.email) {
        await updateProfile(nextUser, { displayName: nextUser.email.split("@")[0] }).catch(() => undefined);
      }
    });
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    setLoading(true);
    return onSnapshot(
      doc(db, "users", user.uid),
      async (snapshot) => {
        const nextProfile = snapshot.exists() ? (snapshot.data() as UserProfileDoc) : null;
        setProfile(nextProfile);
        if (nextProfile?.photoUploadId) {
          const data = await getUploadDownloadUrl(nextProfile.photoUploadId).catch(() => null);
          setProfileImageUrl(data?.url || null);
        } else {
          setProfileImageUrl(null);
        }
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, [user]);

  const value = useMemo(
    () => ({ user, profile, profileImageUrl, loading }),
    [user, profile, profileImageUrl, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
