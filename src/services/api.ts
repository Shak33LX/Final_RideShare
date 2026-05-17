import { auth } from "./firebase";
import type { ApiOrderResponse, CreateUploadSessionResponse, UploadFinalizeResponse } from "../types/models";
import { toUserFacingErrorMessage } from "../utils/format";

function resolveApiBaseUrl() {
  const configured = import.meta.env.VITE_RIDESHARE_API_BASE_URL?.trim();
  const stored = window.localStorage.getItem("rideshareApiBaseUrl")?.trim();
  const localDefault =
    window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
      ? "http://127.0.0.1:3000"
      : "https://3-110-190-230.sslip.io";
  const base = configured || stored || localDefault;
  return base.replace(/\/$/, "");
}

export const API_BASE_URL = resolveApiBaseUrl();

export async function apiRequest<T = unknown>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error("Backend API is not configured.");
  }
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
  const init: RequestInit = {
    method: options.method || "GET",
    headers: { ...(options.headers || {}) },
  };
  if (token) {
    (init.headers as Record<string, string>).Authorization = `Bearer ${token}`;
  }
  if (options.body !== undefined) {
    (init.headers as Record<string, string>)["Content-Type"] = "application/json";
    init.body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch (error) {
    throw new Error(toUserFacingErrorMessage(error, "Unable to reach the RideShare backend right now."));
  }
  const isJson = (response.headers.get("content-type") || "").includes("application/json");
  const data = isJson ? await response.json() : null;
  if (!response.ok) {
    throw new Error(toUserFacingErrorMessage((data as { error?: string } | null)?.error || `Request failed with status ${response.status}`));
  }
  return data as T;
}

export async function createUploadSession(payload: {
  purpose: string;
  docType: string;
  mimeType: string;
  size: number;
  fileName: string;
}) {
  return apiRequest<CreateUploadSessionResponse>("/upload/create-session", { method: "POST", body: payload });
}

export async function finalizeUpload(payload: { uploadId: string }) {
  return apiRequest<UploadFinalizeResponse>("/upload/finalize", { method: "POST", body: payload });
}

export async function getUploadDownloadUrl(uploadId: string) {
  return apiRequest<{ url: string }>(`/upload/download-url/${uploadId}`);
}

export async function uploadPrivateFile(file: File, purpose: string, docType: string) {
  const uploadData = await createUploadSession({
    purpose,
    docType,
    mimeType: file.type,
    size: file.size,
    fileName: file.name,
  });
  const uploadResponse = await fetch(uploadData.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!uploadResponse.ok) {
    throw new Error(`Upload failed with status ${uploadResponse.status}`);
  }
  const finalized = await finalizeUpload({ uploadId: uploadData.uploadId });
  return {
    uploadId: uploadData.uploadId,
    s3Key: uploadData.s3Key || uploadData.key,
    status: finalized.status,
    fileName: file.name,
    mimeType: file.type,
    size: file.size,
  };
}

export async function createBookingOrder(payload: { bikeId: string; slot: string }) {
  return apiRequest<ApiOrderResponse>("/payments/booking/create-order", { method: "POST", body: payload });
}

export async function verifyBookingPayment(payload: {
  bookingId: string;
  orderId: string;
  paymentId: string;
  signature: string;
}) {
  return apiRequest<{ ok: true }>("/payments/booking/verify", { method: "POST", body: payload });
}

export async function createDamagePaymentOrder(payload: { reportId: string; amount: number }) {
  return apiRequest<ApiOrderResponse>("/payments/damage/create-order", { method: "POST", body: payload });
}

export async function verifyDamagePayment(payload: {
  reportId: string;
  orderId: string;
  paymentId: string;
  signature: string;
}) {
  return apiRequest<{ ok: true }>("/payments/damage/verify", { method: "POST", body: payload });
}

export async function saveBankAccount(payload: {
  holderName: string;
  accountNumber: string;
  ifsc: string;
  bankName?: string;
  upi?: string;
}) {
  return apiRequest<{ ok: true }>("/bank/save", { method: "POST", body: payload });
}

export async function requestWithdrawal(payload: { amount: number }) {
  return apiRequest<{ ok: true }>("/withdrawals/request", { method: "POST", body: payload });
}

export async function createListing(payload: unknown) {
  return apiRequest<{ ok: true; bikeId: string }>("/listings", { method: "POST", body: payload });
}

export async function updateListing(bikeId: string, payload: unknown) {
  return apiRequest<{ ok: true }>(`/listings/${bikeId}`, { method: "PATCH", body: payload });
}

export async function toggleListing(bikeId: string, active: boolean) {
  return apiRequest<{ ok: true }>(`/listings/${bikeId}/toggle`, { method: "PATCH", body: { active } });
}

export async function deleteListing(bikeId: string) {
  return apiRequest<{ ok: true }>(`/listings/${bikeId}`, { method: "DELETE" });
}
