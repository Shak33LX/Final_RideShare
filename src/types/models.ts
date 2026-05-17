import type { Timestamp } from "firebase/firestore";
import type { User } from "firebase/auth";

export type RoleMode = "rent" | "list";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Slot {
  t: string;
  taken?: boolean;
}

export interface Review {
  id?: string;
  rating: number;
  text?: string;
  renterName?: string;
  date?: string;
  userId?: string;
  createdAt?: Timestamp | Date | null;
}

export interface Bike {
  id: string;
  name: string;
  bikeType?: string;
  owner?: string;
  ownerUid?: string | null;
  ownerEmail?: string;
  ownerPhone?: string;
  ownerCity?: string;
  contactNumber?: string;
  regNo?: string;
  price?: number;
  lat?: number;
  lng?: number;
  locationLabel?: string | null;
  locationSource?: string;
  schedule?: {
    days?: string[];
    from?: string;
    to?: string;
    minimumDuration?: string;
  };
  minimumDuration?: string;
  avail?: boolean;
  active?: boolean;
  approved?: boolean;
  archived?: boolean;
  dist?: number;
  color?: string;
  stroke?: string;
  photoUploadId?: string | null;
  imageUrl?: string | null;
  slots?: Slot[];
  conds?: string[];
  warn?: string[];
  conditionNotes?: string;
  rating?: number;
  reviewCount?: number;
  ridesCount?: number;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface Booking {
  id: string;
  bikeId?: string;
  bikeName?: string;
  owner?: string;
  ownerUid?: string | null;
  ownerPhone?: string;
  slot?: string;
  price?: number;
  platformFee?: number;
  total?: number;
  paymentStatus?: string;
  status?: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface UploadAttachment {
  uploadId: string;
  s3Key?: string;
  status?: string;
  fileName?: string;
  mimeType?: string;
  size?: number;
}

export interface DamageReport {
  id: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
  bikeId?: string;
  bikeLabel?: string;
  ownerUid?: string | null;
  severity?: "minor" | "moderate" | "severe";
  description?: string;
  type?: string;
  date?: string;
  time?: string;
  attachments?: UploadAttachment[];
  estimatedRepair?: number;
  serviceFee?: number;
  estimatedAmount?: number;
  status?: string;
  createdAt?: Timestamp | Date | null;
}

export interface WithdrawalRequest {
  id: string;
  userId?: string;
  amount?: number;
  status?: string;
  bankAccount?: {
    holderName?: string;
    accountNumber?: string;
    ifsc?: string;
    bankName?: string;
    upi?: string;
  };
  createdAt?: Timestamp | Date | null;
}

export interface KycStatusEntry {
  status?: "approved" | "pending_review" | "pending" | "uploaded" | "rejected";
  uploadId?: string;
  fileName?: string;
  updatedAt?: Timestamp | Date | null;
}

export interface EmergencyContact {
  name?: string;
  phone?: string;
  email?: string;
  relationship?: string;
}

export interface UserProfileDoc {
  uid?: string;
  fullName?: string;
  displayName?: string;
  email?: string;
  phone?: string;
  city?: string;
  photoUploadId?: string | null;
  photoUrl?: string | null;
  createdAt?: Timestamp | Date | null;
  location?: {
    lat?: number;
    lng?: number;
    label?: string;
    updatedAt?: Timestamp | Date | null;
  };
  kyc?: Record<string, KycStatusEntry>;
  emergencyContact?: EmergencyContact;
  settings?: Record<string, boolean>;
}

export interface AuthSession {
  user: User | null;
  profile: UserProfileDoc | null;
  profileImageUrl: string | null;
  loading: boolean;
}

export interface ApiOrderResponse {
  bookingId?: string;
  orderId: string;
  amount: number;
  total?: number;
  currency: string;
  keyId: string;
}

export interface CreateUploadSessionResponse {
  uploadId: string;
  uploadUrl: string;
  s3Key?: string;
  key?: string;
}

export interface UploadFinalizeResponse {
  status: string;
}

export interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}
