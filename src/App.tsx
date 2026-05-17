import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import L from "leaflet";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { auth, db } from "./services/firebase";
import {
  createBookingOrder,
  createDamagePaymentOrder,
  createListing,
  deleteListing,
  requestWithdrawal,
  saveBankAccount,
  toggleListing,
  updateListing,
  uploadPrivateFile,
  verifyBookingPayment,
  verifyDamagePayment,
} from "./services/api";
import { useAuthSession } from "./hooks/useAuthSession";
import { useGeolocation } from "./hooks/useGeolocation";
import { useLiveBikes } from "./hooks/useLiveBikes";
import { useOwnerData } from "./hooks/useOwnerData";
import { useUserBookings } from "./hooks/useUserBookings";
import type { Bike, Booking, DamageReport, EmergencyContact, RazorpaySuccessResponse } from "./types/models";
import { TimeRangePicker } from "./components/booking/TimeRangePicker";
import { FilterBar } from "./components/browse/FilterBar";
import { BikeCard, BikeThumb } from "./components/ui/BikeCard";
import { BookingCard } from "./components/ui/BookingCard";
import { EmptyState } from "./components/ui/EmptyState";
import { ListingRow } from "./components/ui/ListingRow";
import { NavIcon } from "./components/ui/NavIcon";
import { InfoRow, PanelTitle, StatCard } from "./components/ui/Panel";
import { SkeletonRows } from "./components/ui/Skeleton";
import { StatusBadge } from "./components/ui/StatusBadge";
import { getKycProgress, getVerificationStatus } from "./utils/profile";
import {
  buildFullName,
  cn,
  compareByCreatedDesc,
  formatCurrency,
  formatDistance,
  getBikeAverageRating,
  getBikeLocationLabel,
  getBikeReviewCount,
  getBookingState,
  getDamageEstimate,
  haversineKm,
  initialsFromName,
  telLink,
  toDateObject,
  toUserFacingErrorMessage,
} from "./utils/format";
import {
  bookingHours,
  formatSlotRange,
  formatSlotRangeLabel,
  getAvailabilityLabel,
  getDefaultBookingRange,
  hasBookableAvailability,
  isRangeBookable,
  type TimeRange,
} from "./utils/schedule";

const dayOptions = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const navItems = [
  { path: "/browse", label: "Browse bikes", group: "Menu" },
  { path: "/bookings", label: "My bookings", group: "Menu" },
  { path: "/kyc", label: "KYC & safety", group: "Menu" },
  { path: "/damage", label: "Damage report", group: "Menu" },
  { path: "/listings", label: "My listings", group: "Owner" },
  { path: "/earnings", label: "Earnings", group: "Owner" },
];

const pageMeta: Record<string, { title: string; subtitle: string }> = {
  "/browse": { title: "Browse bikes", subtitle: "Discover live availability on the map and book in seconds" },
  "/bookings": { title: "My bookings", subtitle: "Track active, upcoming, and completed rides in one place" },
  "/kyc": { title: "Trust & safety", subtitle: "Verify your identity and configure ride safety preferences" },
  "/damage": { title: "Damage report", subtitle: "Document incidents, review estimates, and resolve payments" },
  "/listings": { title: "Owner workspace", subtitle: "Manage your fleet and publish new bikes to the marketplace" },
  "/listings/new": { title: "Create new listing", subtitle: "Add bike details, set availability hours, and go live" },
  "/earnings": { title: "Earnings", subtitle: "Monitor captured rides, withdrawals, and payout details" },
  "/profile": { title: "Account", subtitle: "Your profile, emergency contacts, and session settings" },
};

function AppRoutes() {
  const session = useAuthSession();
  if (session.loading) return <SplashScreen />;
  if (!session.user) return <AuthScreen />;
  return <DashboardShell />;
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

function SplashScreen() {
  return (
    <main className="auth-page">
      <section className="auth-card compact">
        <img src="/assets/rideshare-logo.jpeg" alt="RideShare" className="brand-icon splash-logo" />
        <h1>RideShare</h1>
        <p>Loading your marketplace workspace…</p>
        <div className="loading-bar" />
      </section>
    </main>
  );
}

function AuthScreen() {
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!email || !password || (mode === "register" && !name)) {
      setError("Please fill the required fields.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "register") {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(credential.user, { displayName: name });
        await setDoc(doc(db, "users", credential.user.uid), {
          uid: credential.user.uid,
          fullName: name,
          displayName: name,
          email,
          createdAt: serverTimestamp(),
        }, { merge: true });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (caught) {
      setError(toUserFacingErrorMessage(caught, "Authentication failed."));
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setBusy(true);
    setError("");
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (caught) {
      setError(toUserFacingErrorMessage(caught, "Google sign-in failed."));
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    if (!email) {
      setError("Enter your email before requesting a reset link.");
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setError("Password reset email sent.");
    } catch (caught) {
      setError(toUserFacingErrorMessage(caught, "Unable to send reset email."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <img src="/assets/rideshare-logo.jpeg" alt="RideShare" className="brand-icon" />
          <div>
            <h1>RideShare</h1>
            <p>Campus-first bike rentals for riders and owners.</p>
          </div>
        </div>
        <div className="auth-grid">
          <div className="auth-copy">
            <h2>Rent nearby bikes. Earn from yours.</h2>
            <p>Book live availability, manage listings, complete KYC, and track earnings from one responsive dashboard.</p>
            <div className="auth-features">
              <div className="auth-feature">
                <strong>Live marketplace map</strong>
                <span>See nearby bikes, pricing, and availability in real time.</span>
              </div>
              <div className="auth-feature">
                <strong>Secure payments</strong>
                <span>Book rides and settle damage claims with Razorpay checkout.</span>
              </div>
              <div className="auth-feature">
                <strong>Owner & rider tools</strong>
                <span>List bikes, manage earnings, and complete verification from one app.</span>
              </div>
            </div>
          </div>
          <form className="form-panel" onSubmit={handleSubmit}>
            <div className="segmented">
              <button type="button" className={cn(mode === "signin" && "active")} onClick={() => setMode("signin")}>Sign in</button>
              <button type="button" className={cn(mode === "register" && "active")} onClick={() => setMode("register")}>Create account</button>
            </div>
            {mode === "register" && (
              <label>
                Full name
                <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
              </label>
            )}
            <label>
              Email
              <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" />
            </label>
            <label>
              Password
              <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} />
            </label>
            {error && <div className={cn("notice", error.includes("sent") ? "success" : "error")}>{error}</div>}
            <button className="primary-btn" disabled={busy}>{busy ? "Working…" : mode === "signin" ? "Sign in" : "Create account"}</button>
            <div className="auth-divider">or</div>
            <button type="button" className="ghost-btn" onClick={handleGoogle} disabled={busy}>Continue with Google</button>
            <button type="button" className="text-btn" onClick={handleReset} disabled={busy}>Send password reset</button>
          </form>
        </div>
      </section>
    </main>
  );
}

function DashboardShell() {
  const session = useAuthSession();
  const location = useLocation();
  const navigate = useNavigate();
  const meta = pageMeta[location.pathname] || 
               (location.pathname.startsWith("/book/")
                 ? { title: "Complete your booking", subtitle: "Pick your rental window, review pricing, and pay securely" }
                 : pageMeta[location.pathname] || pageMeta["/browse"]);
  const isCreateListing = location.pathname === "/listings/new";
  const fullName = buildFullName(session.profile, session.user);
  const initials = initialsFromName(fullName);
  const geo = useGeolocation(session.user?.uid);
  const [search, setSearch] = useState("");
  const verification = getVerificationStatus(session.profile);
  const isBookPage = location.pathname.startsWith("/book/");

  function switchRole(role: "rent" | "list") {
    navigate(role === "rent" ? "/browse" : "/listings");
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand-button" onClick={() => navigate("/browse")} aria-label="Go to browse bikes">
          <img src="/assets/rideshare-logo.jpeg" alt="" />
          <span>RideShare</span>
        </button>
        {(location.pathname === "/browse" || location.pathname.startsWith("/book/")) && (
          <label className="search-box">
            <span>Search</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by bike name or owner…"
              aria-label="Search bikes"
            />
          </label>
        )}
        <div className="top-actions">
          <div className="segmented compact">
            <button type="button" className={cn(location.pathname === "/browse" && "active")} onClick={() => switchRole("rent")}>Rent a bike</button>
            <button type="button" className={cn(location.pathname.startsWith("/listings") && "active")} onClick={() => switchRole("list")}>List my bike</button>
          </div>
          <button className="location-chip" onClick={() => void geo.refresh()}>{geo.loading ? "Locating..." : geo.label}</button>
          <button className="avatar-button" onClick={() => navigate("/profile")} title="Profile">
            {session.profileImageUrl ? <img src={session.profileImageUrl} alt={fullName} /> : initials}
          </button>
        </div>
      </header>
      <aside className="sidebar">
        {["Menu", "Owner"].map((group) => (
          <div className="nav-group" key={group}>
            <div className="nav-label">{group}</div>
            {navItems.filter((item) => item.group === group).map((item) => (
              <NavLink to={item.path} className={({ isActive }) => cn("nav-link", isActive && "active")} key={item.path}>
                <NavIcon path={item.path} />
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
        <div className="sidebar-profile">
          <div className="avatar-small">{initials}</div>
          <div>
            <strong>{fullName}</strong>
            <span className={`verification-${verification.tone}`}>{verification.label}</span>
          </div>
        </div>
      </aside>
      <main className="main-content">
        <section className="page-header">
          <div>
            {isBookPage ? (
              <button type="button" className="back-link" onClick={() => navigate("/browse")}>
                ← Back to browse
              </button>
            ) : null}
            {isCreateListing ? (
              <button type="button" className="back-link" onClick={() => navigate("/listings")}>
                ← Back to owner workspace
              </button>
            ) : null}
            <h1>{meta.title}</h1>
            <p>{meta.subtitle}</p>
          </div>
          <div className="page-header-actions">
            <span className={cn("header-pill", verification.tone === "success" && "header-pill--success", verification.tone === "warning" && "header-pill--warning")}>
              {verification.label}
            </span>
          </div>
        </section>
        <div className="route-content" key={location.pathname}>
        <Routes>
          <Route path="/" element={<Navigate to="/browse" replace />} />
          <Route path="/browse" element={<BrowsePage search={search} userPoint={geo.coords} onRefreshLocation={geo.refresh} />} />
          <Route path="/book/:bikeId" element={<BookBikePage userPoint={geo.coords} onRefreshLocation={geo.refresh} />} />
          <Route path="/bookings" element={<BookingsPage />} />
          <Route path="/kyc" element={<KycPage />} />
          <Route path="/damage" element={<DamagePage />} />
          <Route path="/listings" element={<ListingsPage userPoint={geo.coords} locationLabel={geo.label} refreshLocation={geo.refresh} />} />
          <Route path="/listings/new" element={<CreateListingPage userPoint={geo.coords} locationLabel={geo.label} refreshLocation={geo.refresh} />} />
          <Route path="/earnings" element={<EarningsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/browse" replace />} />
        </Routes>
        </div>
      </main>
    </div>
  );
}

function BrowsePage({ search, userPoint, onRefreshLocation }: { search: string; userPoint: { lat: number; lng: number } | null; onRefreshLocation: () => Promise<void> }) {
  const session = useAuthSession();
  const navigate = useNavigate();
  const { bikes, loading } = useLiveBikes(session.user?.uid);
  const [filter, setFilter] = useState<"available" | "top">("available");

  const visibleBikes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return bikes
      .filter((bike) => {
        if (query && !`${bike.name} ${bike.owner}`.toLowerCase().includes(query)) return false;
        if (!hasBookableAvailability(bike)) return false;
        if (filter === "top") return (getBikeAverageRating(bike) || 0) >= 4.5;
        return true;
      })
      .sort((a, b) => (haversineKm(userPoint, a) || 999) - (haversineKm(userPoint, b) || 999));
  }, [bikes, filter, search, userPoint]);

  return (
    <section className="browse-layout">
      <div className="list-panel">
        <PanelTitle title="Available bikes near you" value={loading ? "Loading" : `${visibleBikes.length} live`} />
        <FilterBar filter={filter} onFilter={setFilter} resultCount={visibleBikes.length} loading={loading} />
        <div className="bike-grid">
          {loading && <SkeletonRows count={4} />}
          {!loading && visibleBikes.length === 0 && (
            <EmptyState title="No bikes match this view" action="Try another filter or refresh your location." />
          )}
          {visibleBikes.map((bike) => (
            <BikeCard
              bike={bike}
              distance={formatDistance(haversineKm(userPoint, bike))}
              onSelect={() => navigate(`/book/${bike.id}`)}
              key={bike.id}
            />
          ))}
        </div>
      </div>
      <MapPanel bikes={visibleBikes} selectedBike={null} userPoint={userPoint} onSelect={(bike) => navigate(`/book/${bike.id}`)} />
    </section>
  );
}

function BookBikePage({ userPoint, onRefreshLocation }: { userPoint: { lat: number; lng: number } | null; onRefreshLocation: () => Promise<void> }) {
  const { bikeId } = useParams<{ bikeId: string }>();
  const session = useAuthSession();
  const { bikes, loading } = useLiveBikes(session.user?.uid);
  const [rentalRange, setRentalRange] = useState<TimeRange | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const selectedBike = useMemo(() => bikes.find((b) => b.id === bikeId) || null, [bikes, bikeId]);

  useEffect(() => {
    if (selectedBike) {
      setRentalRange(getDefaultBookingRange(selectedBike));
    }
  }, [selectedBike]);

  const stats = useMemo(() => {
    const available = bikes.filter((bike) => hasBookableAvailability(bike));
    const avg = available.length ? available.reduce((sum, bike) => sum + Number(bike.price || 0), 0) / available.length : 0;
    const ratings = bikes.map(getBikeAverageRating).filter((rating): rating is number => rating !== null);
    return {
      available: available.length,
      average: Math.round(avg),
      rides: bikes.reduce((sum, bike) => sum + getBikeReviewCount(bike), 0),
      rating: ratings.length ? (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1) : "New",
    };
  }, [bikes]);

  async function confirmBooking() {
    if (!selectedBike || !session.user || !rentalRange) return;
    if (!isRangeBookable(selectedBike, rentalRange)) {
      setMessage("Choose a valid rental window within the owner's available hours.");
      return;
    }
    const slot = formatSlotRange(rentalRange);
    setBusy(true);
    setMessage("");
    try {
      const order = await createBookingOrder({ bikeId: selectedBike.id, slot });
      if (!window.Razorpay) throw new Error("Razorpay checkout is not available.");
      const razorpay = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "RideShare",
        description: `Rent ${selectedBike.name}`,
        prefill: {
          email: session.user.email || "",
          name: session.user.displayName || "",
        },
        theme: { color: "#2f6fed" },
        handler: async (response: RazorpaySuccessResponse) => {
          await verifyBookingPayment({
            bookingId: order.bookingId || "",
            orderId: response.razorpay_order_id,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          });
          setMessage(`Booking confirmed for ${formatSlotRangeLabel(rentalRange)}.`);
        },
      });
      razorpay.on("payment.failed", () => setMessage("Payment failed. Please try again."));
      razorpay.open();
    } catch (caught) {
      setMessage(toUserFacingErrorMessage(caught, "Unable to start booking."));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="page-stack"><SkeletonRows /></div>;
  if (!selectedBike) return <div className="page-stack"><EmptyState title="Bike not found" action="This bike might have been unlisted." /></div>;

  return (
    <section className="browse-layout">
      <div className="workspace-panel">
        <div className="workspace-head">
          <div>
            <span className="eyebrow">Live booking workspace</span>
            <p>Compare distance, availability, owner details, and price.</p>
          </div>
          <button className="ghost-btn small" onClick={() => void onRefreshLocation()}>Refresh location</button>
        </div>
        <div className="stats-grid">
          <StatCard label="Available" value={String(stats.available)} detail="Live listings" />
          <StatCard label="Average price" value={formatCurrency(stats.average)} detail="Across visible bikes" />
          <StatCard label="Ride history" value={String(stats.rides)} detail="Completed reviews" />
          <StatCard label="Rating" value={stats.rating} detail="Community average" />
        </div>
        <BookingPanel
          bike={selectedBike}
          userPoint={userPoint}
          rentalRange={rentalRange}
          onRangeChange={setRentalRange}
          onConfirm={confirmBooking}
          busy={busy}
          message={message}
        />
      </div>
      <MapPanel bikes={[selectedBike]} selectedBike={selectedBike} userPoint={userPoint} onSelect={() => {}} />
    </section>
  );
}

function ProfilePage() {
  const session = useAuthSession();
  const fullName = buildFullName(session.profile, session.user);
  const initials = initialsFromName(fullName);
  const verification = getVerificationStatus(session.profile);

  return (
    <div className="page-stack">
      <section className="profile-hero">
        <div className="profile-hero-avatar">
          {session.profileImageUrl ? <img src={session.profileImageUrl} alt={fullName} /> : initials}
        </div>
        <div>
          <h2>{fullName}</h2>
          <p>{session.user?.email || "No email on file"}</p>
          <StatusBadge status={verification.label} />
        </div>
      </section>
      <section className="form-section">
        <PanelTitle title="Account details" value="Personal information" />
        <div className="profile-grid">
          <div className="profile-stat">
            <span>Display name</span>
            <b>{fullName}</b>
          </div>
          <div className="profile-stat">
            <span>Email</span>
            <b>{session.user?.email || "Not set"}</b>
          </div>
        </div>
        <div className="action-row">
          <button className="ghost-btn danger" onClick={() => void signOut(auth)}>Sign out</button>
        </div>
      </section>
      <EmergencyContactForm />
      <SafetyToggles />
    </div>
  );
}

function BookingPanel({
  bike,
  userPoint,
  rentalRange,
  onRangeChange,
  onConfirm,
  busy,
  message,
}: {
  bike: Bike | null;
  userPoint: { lat: number; lng: number } | null;
  rentalRange: TimeRange | null;
  onRangeChange: (range: TimeRange) => void;
  onConfirm: () => Promise<void>;
  busy: boolean;
  message: string;
}) {
  if (!bike) return <EmptyState title="Choose a bike to start" action="Live owner details, rental hours, and payment summary will appear here." />;
  const hourlyRate = Number(bike.price || 0);
  const hours = rentalRange ? bookingHours(rentalRange) : 1;
  const subtotal = Number((hourlyRate * hours).toFixed(2));
  const fee = Number((subtotal * 0.08).toFixed(2));
  const total = subtotal + fee;
  const phone = bike.contactNumber || bike.ownerPhone;
  const dial = telLink(phone);
  return (
    <div className="booking-panel">
      <div className="booking-summary">
        <BikeThumb bike={bike} />
        <div>
          <span className="eyebrow">Booking details</span>
          <h2>{bike.name}</h2>
          <p>{bike.owner || "Owner"} - {getBikeLocationLabel(bike)} - {formatDistance(haversineKm(userPoint, bike))} away</p>
        </div>
      </div>
      <div className="detail-grid">
        <InfoRow label="Type" value={bike.bikeType || "Bike"} />
        <InfoRow label="Owner contact" value={phone || "Shared after booking"} />
        <InfoRow label="Registration" value={bike.regNo || "Pending"} />
        <InfoRow label="Owner hours" value={getAvailabilityLabel(bike)} />
      </div>
      {rentalRange ? (
        <div>
          <PanelTitle title="Rental window" value={formatSlotRangeLabel(rentalRange)} />
          <TimeRangePicker bike={bike} range={rentalRange} onChange={onRangeChange} />
        </div>
      ) : null}
      <div className="summary-card">
        <InfoRow label="Hourly rate" value={formatCurrency(hourlyRate)} />
        <InfoRow label="Duration" value={`${hours} hour${hours === 1 ? "" : "s"}`} />
        <InfoRow label="Subtotal" value={formatCurrency(subtotal)} />
        <InfoRow label="Platform fee" value={formatCurrency(fee)} />
        <InfoRow label="Total" value={formatCurrency(total)} strong />
      </div>
      {message && <div className="notice">{message}</div>}
      <div className="booking-checkout">
        {dial && <a className="ghost-btn" href={dial}>Call owner</a>}
        <button className="primary-btn" onClick={() => void onConfirm()} disabled={busy}>{busy ? "Opening payment..." : "Confirm booking"}</button>
      </div>
    </div>
  );
}

function MapPanel({ bikes, selectedBike, userPoint, onSelect }: { bikes: Bike[]; selectedBike: Bike | null; userPoint: { lat: number; lng: number } | null; onSelect: (bike: Bike) => void }) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!mapRef.current || map.current) return;
    map.current = L.map(mapRef.current, { attributionControl: false }).setView([12.897, 80.004], 14);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(map.current);
    markers.current = L.layerGroup().addTo(map.current);
  }, []);

  useEffect(() => {
    if (!map.current || !markers.current) return;
    markers.current.clearLayers();
    bikes.forEach((bike) => {
      if (!bike.lat || !bike.lng) return;
      const marker = L.marker([bike.lat, bike.lng], {
        icon: L.divIcon({
          className: "bike-map-pin",
          html: `<span>${bike.id === selectedBike?.id ? "RS" : ""}</span>`,
          iconSize: [34, 34],
          iconAnchor: [17, 34],
        }),
      }).addTo(markers.current as L.LayerGroup);
      marker.bindPopup(`<strong>${bike.name}</strong><br/>${formatCurrency(bike.price || 0)}/hr`);
      marker.on("click", () => onSelect(bike));
    });
    if (userPoint) {
      L.circleMarker([userPoint.lat, userPoint.lng], { radius: 7, color: "#ffffff", fillColor: "#2f6fed", fillOpacity: 1 }).addTo(markers.current);
    }
    const focus = selectedBike?.lat && selectedBike?.lng ? [selectedBike.lat, selectedBike.lng] : userPoint ? [userPoint.lat, userPoint.lng] : null;
    if (focus) map.current.setView(focus as [number, number], 15);
  }, [bikes, onSelect, selectedBike, userPoint]);

  return (
    <div className="map-panel">
      <PanelTitle title="Live map" value={`${bikes.length} pins`} />
      <div className="map-canvas" ref={mapRef} />
    </div>
  );
}

function BookingsPage() {
  const session = useAuthSession();
  const { bookings, loading } = useUserBookings(session.user?.uid);
  const grouped = {
    active: bookings.filter((booking) => getBookingState(booking) === "active"),
    upcoming: bookings.filter((booking) => getBookingState(booking) === "upcoming"),
    past: bookings.filter((booking) => getBookingState(booking) === "past"),
  };
  return (
    <div className="page-stack">
      {loading && <SkeletonRows />}
      <BookingSection title="Active rides" bookings={grouped.active} empty="No active rides right now." />
      <BookingSection title="Upcoming" bookings={grouped.upcoming} empty="No upcoming rides." />
      <BookingSection title="Past rides" bookings={grouped.past} empty="Your completed rides will appear here." />
    </div>
  );
}

function BookingSection({ title, bookings, empty }: { title: string; bookings: Booking[]; empty: string }) {
  if (!title && bookings.length === 0) return null;
  return (
    <section className="section-block">
      {title ? <h2 className="section-heading">{title}</h2> : null}
      {bookings.length === 0 ? <EmptyState title={empty} action="Browse nearby bikes when you are ready." /> : (
        <div className="card-list">
          {bookings.map((booking) => (
            <BookingCard booking={booking} key={booking.id} />
          ))}
        </div>
      )}
    </section>
  );
}

function KycPage() {
  const session = useAuthSession();
  const [busyType, setBusyType] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const profile = session.profile;
  const kycProgress = getKycProgress(profile);
  const kycCards = [
    { type: "aadhaar", title: "Aadhaar / ID Card", copy: "Government-issued photo ID", accept: "image/*,.pdf" },
    { type: "license", title: "Driving Licence", copy: "Valid riding licence", accept: "image/*,.pdf" },
    { type: "selfie", title: "Selfie Verification", copy: "Live photo with face clearly visible", accept: "image/*" },
    { type: "address", title: "Address Proof", copy: "Utility bill or bank statement", accept: "image/*,.pdf" },
  ];

  async function uploadKyc(file: File, type: string) {
    if (!session.user) return;
    if (file.size > 5 * 1024 * 1024) {
      setMessage("File too large. Upload a file under 5 MB.");
      return;
    }
    setBusyType(type);
    setMessage("");
    try {
      const uploaded = await uploadPrivateFile(file, "kyc", type);
      await setDoc(doc(db, "users", session.user.uid), {
        kyc: {
          [type]: {
            status: "pending_review",
            uploadId: uploaded.uploadId,
            fileName: file.name,
            updatedAt: serverTimestamp(),
          },
        },
      }, { merge: true });
      setMessage(`${type} uploaded for review.`);
    } catch (caught) {
      setMessage(toUserFacingErrorMessage(caught, "Upload failed."));
    } finally {
      setBusyType(null);
    }
  }

  return (
    <div className="page-stack">
      {message && <div className="notice">{message}</div>}
      <section className="kyc-progress">
        <div className="kyc-progress-head">
          <strong>Verification progress</strong>
          <span>{kycProgress.completed} of {kycProgress.total} documents</span>
        </div>
        <div className="kyc-progress-bar" role="progressbar" aria-valuenow={kycProgress.percent} aria-valuemin={0} aria-valuemax={100}>
          <div className="kyc-progress-fill" style={{ width: `${kycProgress.percent}%` }}>
          </div>
        </div>
      </section>
      <div className="kyc-grid">
        {kycCards.map((card) => {
          const state = profile?.kyc?.[card.type]?.status || "not_uploaded";
          return (
            <DropUploadCard
              key={card.type}
              title={card.title}
              copy={card.copy}
              status={busyType === card.type ? "uploading" : state}
              accept={card.accept}
              onFile={(file) => void uploadKyc(file, card.type)}
            />
          );
        })}
      </div>
      <EmergencyContactForm />
      <SafetyToggles />
    </div>
  );
}

function DropUploadCard({ title, copy, status, accept, onFile }: { title: string; copy: string; status: string; accept: string; onFile: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  function pick(fileList: FileList | null) {
    const file = fileList?.[0];
    if (file) onFile(file);
  }
  return (
    <article
      className="upload-card"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        pick(event.dataTransfer.files);
      }}
    >
      <div>
        <StatusBadge status={status} />
        <h2>{title}</h2>
        <p>{copy}</p>
      </div>
      <button className="drop-zone" onClick={() => inputRef.current?.click()}>
        Drop file here or choose upload
        <small>JPG, PNG, WEBP, or PDF where supported</small>
      </button>
      <input ref={inputRef} type="file" accept={accept} hidden onChange={(event) => pick(event.target.files)} />
    </article>
  );
}

function EmergencyContactForm() {
  const session = useAuthSession();
  const initial = session.profile?.emergencyContact || {};
  const [contact, setContact] = useState<EmergencyContact>(initial);
  const [message, setMessage] = useState("");

  useEffect(() => setContact(initial), [initial?.name, initial?.phone, initial?.email, initial?.relationship]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!session.user || !contact.name || !contact.phone) {
      setMessage("Name and phone are required.");
      return;
    }
    await setDoc(doc(db, "users", session.user.uid), { emergencyContact: contact }, { merge: true });
    setMessage("Emergency contact saved.");
  }

  return (
    <form className="form-section" onSubmit={save}>
      <PanelTitle title="Emergency contacts" value="Safety profile" />
      <div className="form-grid">
        <label>Contact name<input value={contact.name || ""} onChange={(event) => setContact({ ...contact, name: event.target.value })} /></label>
        <label>Relationship<input value={contact.relationship || ""} onChange={(event) => setContact({ ...contact, relationship: event.target.value })} /></label>
        <label>Phone<input value={contact.phone || ""} onChange={(event) => setContact({ ...contact, phone: event.target.value })} /></label>
        <label>Email<input value={contact.email || ""} onChange={(event) => setContact({ ...contact, email: event.target.value })} /></label>
      </div>
      {message && <div className="notice success">{message}</div>}
      <button className="primary-btn">Save emergency contact</button>
    </form>
  );
}

function SafetyToggles() {
  const session = useAuthSession();
  const settings = session.profile?.settings || {};
  async function save(key: string, value: boolean) {
    if (!session.user) return;
    await setDoc(doc(db, "users", session.user.uid), { settings: { [key]: value } }, { merge: true });
  }
  return (
    <section className="form-section">
      <PanelTitle title="Safety features" value="Preferences" />
      {[
        ["gps", "GPS tracking during rides"],
        ["sms", "Ride alerts via SMS"],
        ["sos", "SOS quick dial"],
        ["receipts", "Email ride receipts"],
      ].map(([key, label]) => (
        <label className="toggle-row" key={key}>
          <span>{label}</span>
          <input type="checkbox" checked={Boolean(settings[key])} onChange={(event) => void save(key, event.target.checked)} />
        </label>
      ))}
    </section>
  );
}

function DamagePage() {
  const session = useAuthSession();
  const owner = useOwnerData(session.user?.uid);
  const rider = useUserBookings(session.user?.uid);
  const [severity, setSeverity] = useState<"minor" | "moderate" | "severe">("minor");
  const [bikeId, setBikeId] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [latestReportId, setLatestReportId] = useState("");
  const [message, setMessage] = useState("");
  const estimate = getDamageEstimate(severity);
  const choices = [
    ...owner.listings.map((bike) => ({ id: bike.id, label: `${bike.name} - my listing`, ownerUid: bike.ownerUid || null })),
    ...rider.bookings.map((booking) => ({ id: booking.bikeId || booking.id, label: `${booking.bikeName || "Booked bike"} - ${booking.slot || "ride"}`, ownerUid: booking.ownerUid || null })),
  ].filter((choice) => choice.id);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!session.user || !bikeId || photos.length < 2 || !description) {
      setMessage("Select a bike, add at least two photos, and describe what happened.");
      return;
    }
    try {
      const attachments = [];
      for (const file of photos.slice(0, 5)) {
        attachments.push(await uploadPrivateFile(file, "damage", "damage_photo"));
      }
      const choice = choices.find((item) => item.id === bikeId);
      const reportRef = await addDoc(collection(db, "damage_reports"), {
        userId: session.user.uid,
        userEmail: session.user.email || "",
        userName: session.user.displayName || session.profile?.fullName || "",
        bikeId,
        bikeLabel: choice?.label || bikeId,
        ownerUid: choice?.ownerUid || null,
        severity,
        description,
        attachments,
        estimatedRepair: estimate.repair,
        serviceFee: estimate.service,
        estimatedAmount: estimate.repair + estimate.service,
        status: "submitted",
        createdAt: serverTimestamp(),
      });
      setLatestReportId(reportRef.id);
      setMessage("Damage report submitted. Review the estimate below.");
    } catch (caught) {
      setMessage(toUserFacingErrorMessage(caught, "Unable to submit damage report."));
    }
  }

  async function payDamage() {
    if (!latestReportId) {
      setMessage("Submit the damage report before payment.");
      return;
    }
    try {
      const order = await createDamagePaymentOrder({ reportId: latestReportId, amount: estimate.repair + estimate.service });
      if (!window.Razorpay) throw new Error("Razorpay checkout is not available.");
      const razorpay = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "RideShare Damage",
        handler: async (response: RazorpaySuccessResponse) => {
          await verifyDamagePayment({
            reportId: latestReportId,
            orderId: response.razorpay_order_id,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          });
          setMessage("Damage payment received.");
        },
      });
      razorpay.open();
    } catch (caught) {
      setMessage(toUserFacingErrorMessage(caught, "Unable to start damage payment."));
    }
  }

  return (
    <form className="page-stack" onSubmit={submit}>
      <div className="stepper"><span className="active">Report</span><span>Assess</span><span>Pay</span><span>Service</span></div>
      {message && <div className="notice">{message}</div>}
      <label>Which bike was affected?<select value={bikeId} onChange={(event) => setBikeId(event.target.value)}><option value="">Select a bike</option>{choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}</select></label>
      <div className="severity-grid">
        {(["minor", "moderate", "severe"] as const).map((item) => (
          <button type="button" className={cn("severity-card", severity === item && "active")} onClick={() => setSeverity(item)} key={item}>
            {item}<small>{getDamageEstimate(item).label}</small>
          </button>
        ))}
      </div>
      <label className="drop-zone tall">
        Add damage photos
        <input type="file" hidden multiple accept="image/*" onChange={(event) => setPhotos([...(event.target.files || [])].slice(0, 5))} />
        <small>{photos.length ? `${photos.length} photo(s) ready` : "Minimum 2 photos required"}</small>
      </label>
      <label>Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={4} /></label>
      <div className="summary-card">
        <InfoRow label={estimate.label} value={formatCurrency(estimate.repair)} />
        <InfoRow label="Service handling" value={formatCurrency(estimate.service)} />
        <InfoRow label="Estimated total" value={formatCurrency(estimate.repair + estimate.service)} strong />
      </div>
      <div className="action-row">
        <button className="primary-btn">Submit report</button>
        <button type="button" className="ghost-btn" onClick={() => void payDamage()}>Pay estimate</button>
      </div>
    </form>
  );
}

function ListingsPage({ userPoint, locationLabel, refreshLocation }: { userPoint: { lat: number; lng: number } | null; locationLabel: string; refreshLocation: () => Promise<void> }) {
  const navigate = useNavigate();
  const location = useLocation();
  const session = useAuthSession();
  const owner = useOwnerData(session.user?.uid);
  const [message, setMessage] = useState((location.state as { message?: string } | null)?.message || "");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const visibleListings = owner.listings.filter((bike) => !bike.archived);
  const selected = visibleListings.find((bike) => bike.id === selectedId) || visibleListings[0] || null;

  async function saveSchedule() {
    if (!selected) {
      setMessage("Select a listing first.");
      return;
    }
    await updateListing(selected.id, {
      price: selected.price,
      schedule: selected.schedule,
      lat: userPoint?.lat,
      lng: userPoint?.lng,
      locationLabel,
    });
    setMessage("Pickup location synced for the selected listing.");
  }

  return (
    <div className="page-stack owner-hub">
      {message && <div className="notice">{message}</div>}
      <section className="owner-hub-hero">
        <div>
          <h2>Your fleet</h2>
          <p>Manage published bikes, pause availability, or create a new listing for renters.</p>
        </div>
        <button type="button" className="primary-btn" onClick={() => navigate("/listings/new")}>
          Create new listing
        </button>
      </section>
      <PanelTitle title="Listed bikes" value={`${visibleListings.length} live`} />
      {visibleListings.length === 0 ? (
        <EmptyState title="No bikes listed yet" action="Create your first listing to start earning from your bike." />
      ) : (
        <div className="card-list">
          {visibleListings.map((bike) => (
            <ListingRow
              key={bike.id}
              bike={bike}
              selected={bike.id === selected?.id}
              onSelect={() => setSelectedId(bike.id)}
              onToggle={() => void toggleListing(bike.id, bike.active === false)}
              onRemove={() => void deleteListing(bike.id)}
            />
          ))}
        </div>
      )}
      {selected ? (
        <section className="form-section">
          <PanelTitle title="Pickup location" value={selected.name} />
          <p className="muted">Sync your current location to the selected listing so renters see the right pickup point.</p>
          <button type="button" className="ghost-btn" onClick={() => void saveSchedule()}>
            Save location for selected bike
          </button>
        </section>
      ) : null}
    </div>
  );
}

function CreateListingPage({ userPoint, locationLabel, refreshLocation }: { userPoint: { lat: number; lng: number } | null; locationLabel: string; refreshLocation: () => Promise<void> }) {
  const navigate = useNavigate();
  const session = useAuthSession();
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState({
    bikeType: "Scooter",
    name: "",
    contactNumber: session.profile?.phone || "",
    registrationNumber: "",
    price: "35",
    from: "09:00",
    to: "17:00",
    minimumDuration: "1 hour",
    conditionNotes: "",
    days: dayOptions,
    photo: null as File | null,
  });

  useEffect(() => {
    setDraft((current) => ({ ...current, contactNumber: current.contactNumber || session.profile?.phone || "" }));
  }, [session.profile?.phone]);

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!draft.name || !draft.contactNumber || !draft.registrationNumber || !Number(draft.price)) {
      setMessage("Bike name, contact number, registration number, and price are required.");
      return;
    }
    try {
      if (!userPoint) await refreshLocation();
      const photoUploadId = draft.photo ? (await uploadPrivateFile(draft.photo, "listing", "bike_photo")).uploadId : null;
      await createListing({
        bikeType: draft.bikeType,
        name: draft.name,
        contactNumber: draft.contactNumber,
        registrationNumber: draft.registrationNumber,
        price: Number(draft.price),
        conditionNotes: draft.conditionNotes,
        photoUploadId,
        schedule: { days: draft.days, from: draft.from, to: draft.to, minimumDuration: draft.minimumDuration },
        lat: userPoint?.lat,
        lng: userPoint?.lng,
        locationLabel,
      });
      navigate("/listings", { state: { message: `${draft.name} is live for renters.` } });
    } catch (caught) {
      setMessage(toUserFacingErrorMessage(caught, "Unable to publish listing."));
    }
  }

  return (
    <div className="page-stack create-listing-page">
      {message && <div className="notice">{message}</div>}
      <form className="form-section" onSubmit={publish}>
        <PanelTitle title="Create a new listing" value="Owner workspace" />
        <p className="muted">Set your daily availability window. Renters will pick any start and end time within these hours.</p>
        <div className="form-grid">
          <label>Bike type<select value={draft.bikeType} onChange={(event) => setDraft({ ...draft, bikeType: event.target.value })}><option>Scooter</option><option>Motorcycle</option><option>Electric scooter</option><option>Electric bike</option></select></label>
          <label>Contact number<input value={draft.contactNumber} onChange={(event) => setDraft({ ...draft, contactNumber: event.target.value })} /></label>
          <label className="span-2">Bike name<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Honda Activa 6G" /></label>
          <label>Registration number<input value={draft.registrationNumber} onChange={(event) => setDraft({ ...draft, registrationNumber: event.target.value.toUpperCase() })} placeholder="TN07AB1234" /></label>
          <label>Price per hour<input type="number" value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} /></label>
          <label>Available from<input type="time" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} /></label>
          <label>Available till<input type="time" value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} /></label>
          <label className="span-2">Minimum duration<select value={draft.minimumDuration} onChange={(event) => setDraft({ ...draft, minimumDuration: event.target.value })}><option>1 hour</option><option>2 hours</option><option>Half day</option><option>Full day</option></select></label>
          <label className="span-2">Condition notes<textarea rows={4} value={draft.conditionNotes} onChange={(event) => setDraft({ ...draft, conditionNotes: event.target.value })} /></label>
          <label className="drop-zone span-2">Upload bike photo<input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setDraft({ ...draft, photo: event.target.files?.[0] || null })} /><small>{draft.photo?.name || "Optional but recommended"}</small></label>
        </div>
        <PreviewListing draft={draft} />
        <div className="action-row">
          <button type="button" className="ghost-btn" onClick={() => navigate("/listings")}>Cancel</button>
          <button className="primary-btn">Publish listing</button>
        </div>
      </form>
    </div>
  );
}

function PreviewListing({ draft }: { draft: { name: string; bikeType: string; price: string; days: string[]; from: string; to: string } }) {
  return (
    <div className="preview-card">
      <PanelTitle title="Listing preview" value={draft.name || "Bike name"} />
      <BikeCard
        bike={{
          id: "preview",
          name: draft.name || "Bike name",
          bikeType: draft.bikeType,
          price: Number(draft.price || 0),
          owner: draft.bikeType,
          schedule: { from: draft.from, to: draft.to, days: draft.days },
          slots: [{ t: "9AM-10AM", taken: false }, { t: "10AM-11AM", taken: false }],
        }}
        distance={`${draft.from} – ${draft.to}`}
        staticPreview
        onSelect={() => {}}
      />
    </div>
  );
}

function EarningsPage() {
  const session = useAuthSession();
  const owner = useOwnerData(session.user?.uid);
  const captured = owner.ownerBookings.filter((booking) => booking.paymentStatus === "captured");
  const totalEarnings = captured.reduce((sum, booking) => sum + Math.max(Number(booking.price || 0) - Number(booking.platformFee || 0), 0), 0);
  const withdrawn = owner.withdrawals.reduce((sum, request) => sum + Number(request.amount || 0), 0);
  const pending = Math.max(totalEarnings - withdrawn, 0);
  const [message, setMessage] = useState("");
  const [bank, setBank] = useState({ holderName: "", accountNumber: "", ifsc: "", bankName: "", upi: "" });

  async function withdraw() {
    if (!pending) {
      setMessage("No pending balance available.");
      return;
    }
    try {
      await requestWithdrawal({ amount: pending });
      setMessage("Withdrawal requested.");
    } catch (caught) {
      setMessage(toUserFacingErrorMessage(caught, "Unable to request withdrawal."));
    }
  }

  async function saveBank(event: FormEvent) {
    event.preventDefault();
    if (!bank.holderName || !bank.ifsc || !bank.accountNumber) {
      setMessage("Account holder, account number, and IFSC are required.");
      return;
    }
    try {
      await saveBankAccount(bank);
      setMessage("Bank details saved.");
    } catch (caught) {
      setMessage(toUserFacingErrorMessage(caught, "Unable to save bank details."));
    }
  }

  return (
    <section className="earnings-layout">
      <div className="earnings-hero">
        <span>Total earnings</span>
        <strong>{formatCurrency(totalEarnings)}</strong>
        <p>{captured.length} captured rides. Platform fee already deducted.</p>
      </div>
      {message ? <div className="notice">{message}</div> : null}
      <div className="stats-grid">
        <StatCard label="Pending" value={formatCurrency(pending)} detail="Ready to withdraw" />
        <StatCard label="Withdrawn" value={formatCurrency(withdrawn)} detail="Requested payouts" />
        <StatCard label="Rides" value={String(captured.length)} detail="Captured bookings" />
      </div>
      <div className="action-row">
        <button type="button" className="primary-btn" onClick={() => void withdraw()}>
          Withdraw pending balance
        </button>
      </div>
      <form className="form-section" onSubmit={saveBank}>
        <PanelTitle title="Bank account settings" value="Razorpay route" />
        <div className="form-grid">
          <label>
            Holder name
            <input value={bank.holderName} onChange={(event) => setBank({ ...bank, holderName: event.target.value })} />
          </label>
          <label>
            Account number
            <input value={bank.accountNumber} onChange={(event) => setBank({ ...bank, accountNumber: event.target.value })} />
          </label>
          <label>
            IFSC
            <input value={bank.ifsc} onChange={(event) => setBank({ ...bank, ifsc: event.target.value.toUpperCase() })} />
          </label>
          <label>
            Bank name
            <input value={bank.bankName} onChange={(event) => setBank({ ...bank, bankName: event.target.value })} />
          </label>
          <label className="span-2">
            UPI
            <input value={bank.upi} onChange={(event) => setBank({ ...bank, upi: event.target.value })} />
          </label>
        </div>
        <button type="submit" className="primary-btn">
          Save bank details
        </button>
      </form>
      <section>
        <h2 className="section-heading">Transaction history</h2>
        {captured.length === 0 ? (
          <EmptyState title="No transactions yet" action="Captured rentals will appear here." />
        ) : (
          <div className="card-list">
            {captured.map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

