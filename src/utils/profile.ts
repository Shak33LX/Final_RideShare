import type { UserProfileDoc } from "../types/models";

const KYC_TYPES = ["aadhaar", "license", "selfie", "address"] as const;

export function getVerificationStatus(profile: UserProfileDoc | null) {
  const statuses = KYC_TYPES.map((key) => profile?.kyc?.[key]?.status);
  const approved = statuses.filter((status) => status === "approved").length;
  const inReview = statuses.filter(
    (status) => status === "pending_review" || status === "pending" || status === "uploaded",
  ).length;

  if (approved === KYC_TYPES.length) {
    return { tone: "success" as const, label: "Verified account" };
  }
  if (inReview > 0) {
    return { tone: "warning" as const, label: "Verification in review" };
  }
  if (statuses.some(Boolean)) {
    return { tone: "warning" as const, label: "Complete verification" };
  }
  return { tone: "muted" as const, label: "Verification required" };
}

export function getKycProgress(profile: UserProfileDoc | null) {
  const completed = KYC_TYPES.filter((key) => {
    const status = profile?.kyc?.[key]?.status;
    return status === "approved" || status === "pending_review" || status === "uploaded" || status === "pending";
  }).length;
  return {
    completed,
    total: KYC_TYPES.length,
    percent: Math.round((completed / KYC_TYPES.length) * 100),
  };
}

export function formatStatusLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}
