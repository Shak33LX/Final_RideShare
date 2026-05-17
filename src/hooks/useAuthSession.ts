import { useContext } from "react";
import { AuthContext } from "../app/providers/AuthProvider";

export function useAuthSession() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuthSession must be used within AuthProvider");
  }
  return context;
}
