import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Handshake,
  Layers3,
  Users,
  Palette,
  LogOut,
  Plus,
  Search,
  ChevronDown,
  ArrowUpRight,
  ArrowRight,
  Download,
  X,
  Check,
  CheckCircle2,
  Circle,
  CreditCard,
  FileCheck2,
  Wallet,
  TrendingUp,
  Clock3,
  Menu,
  MoreHorizontal,
  Copy,
  Phone,
  Mail,
  MessageCircle,
  Upload,
  FileText,
  Eye,
  Trash2,
  RefreshCw,
  ShieldCheck,
  LockKeyhole,
  ZoomIn,
  ZoomOut,
  SlidersHorizontal,
  Building2,
  AlertCircle,
  LoaderCircle,
  ExternalLink,
  Pencil,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import "./styles.css";
import "./identity.css";
import { originalIdentity } from "./brand";
import { api, request, attachmentUrl, connectionMissing } from "./api";
import Exhibition from "./Exhibition";

type User = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "editor" | "viewer";
  active: boolean;
};
type Package = {
  id: string;
  name: string;
  benefits: string[];
  benefitsAr?: string[];
  referenceValue?: number;
};
const documentKinds = [
  "quotation",
  "contract",
  "approval",
  "purchase-order",
  "booth-location",
  "booth-design",
] as const;
type DocumentKind = (typeof documentKinds)[number];
const docxMime =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const documentAccept = (kind: DocumentKind | "logo") =>
  "image/png,image/jpeg,image/webp" +
  (kind === "logo" ? "" : ",application/pdf") +
  (kind === "contract" ? "," + docxMime + ",.docx" : "");
const documentNames: Record<DocumentKind, string> = {
  quotation: "quotation",
  contract: "contract",
  approval: "approval",
  "purchase-order": "purchase order",
  "booth-location": "booth location",
  "booth-design": "booth design",
};
const documentHeadings: Record<DocumentKind, string> = {
  quotation: "Quotation Attachments",
  contract: "Contract Attachments",
  approval: "Approval Attachments",
  "purchase-order": "Purchase Order Attachments",
  "booth-location": "Booth Location Attachments",
  "booth-design": "Booth Design Attachments",
};
type Attachment = {
  id: string;
  sponsorId: string;
  kind: DocumentKind | "logo";
  name: string;
  mime: string;
  size: number;
  createdAt: string;
  url?: string;
};
type PendingDocument = { id: string; kind: DocumentKind; file: File };
type Sponsor = {
  id: string;
  name: string;
  packageId: string;
  packageName: string;
  contact: string;
  mobile: string;
  email: string;
  approval: "Not Approved" | "In Progress" | "Approved";
  approvalDate: string;
  poIssued: boolean;
  poNumber: string;
  poDate: string;
  boothSize?: string;
  boothLocation?: string;
  value: number | null;
  consideration?: string;
  payments: { id: string; amount: number; date: string; note: string }[];
  benefits: {
    id: string;
    title: string;
    titleAr?: string;
    completed: boolean;
  }[];
  notes: string;
  notesAr?: string;
  updatedAt: string;
  revision: number;
  received: number;
  outstanding: number | null;
  attachments: Attachment[];
  logoBackground?: LogoBackground;
};
type Brand = {
  organization: "MAESTRO";
  accent: string;
  configured: boolean;
  logoUrl: string | null;
  logoIsDefault?: boolean;
};
const workspaceBrand = (brand: Brand): Brand => ({
  ...brand,
  logoUrl:
    brand.logoIsDefault || !brand.logoUrl
      ? originalIdentity.logoUrl
      : brand.logoUrl,
  logoIsDefault: brand.logoIsDefault ?? !brand.logoUrl,
});
type Page = "dashboard" | "sponsors" | "packages" | "team" | "brand";
type Notice = { message: string; error?: boolean };
const money = (n: number | null) =>
  n === null
    ? "Not determined"
    : new Intl.NumberFormat("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(n);
const timestamp = (s: string) =>
  s
    ? new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Riyadh",
      }).format(new Date(s))
    : "Not saved yet";
const day = (s: string) =>
  s
    ? new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(new Date(s + "T00:00:00Z"))
    : "Not provided";
const newSponsor = (): Sponsor => ({
  id: "",
  name: "",
  packageId: "",
  packageName: "",
  contact: "",
  mobile: "",
  email: "",
  approval: "Not Approved",
  approvalDate: "",
  poIssued: false,
  poNumber: "",
  poDate: "",
  boothSize: "",
  boothLocation: "",
  value: 0,
  consideration: "",
  payments: [],
  benefits: [],
  notes: "",
  notesAr: "",
  updatedAt: "",
  revision: 0,
  received: 0,
  outstanding: 0,
  attachments: [],
});
function IconButton({
  icon: Icon,
  label,
  onClick,
  disabled = false,
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      className="icon-button"
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon size={17} />
    </button>
  );
}
function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  const id = React.useId();
  const labelControls = (nodes: React.ReactNode): React.ReactNode =>
    React.Children.map(nodes, (child) => {
      if (!React.isValidElement(child) || typeof child.type !== "string")
        return child;
      const element = child as React.ReactElement<Record<string, unknown>>;
      if (["input", "select", "textarea"].includes(child.type))
        return React.cloneElement(element, {
          "aria-labelledby": id,
          "aria-describedby": hint ? id + "-hint" : undefined,
        });
      if (element.props.children)
        return React.cloneElement(
          element,
          {},
          labelControls(element.props.children as React.ReactNode),
        );
      return child;
    });
  return (
    <label className="field">
      <span id={id}>{label}</span>
      {labelControls(children)}
      {hint && <small id={id + "-hint"}>{hint}</small>}
    </label>
  );
}
function Badge({ status }: { status: string }) {
  return (
    <span
      className={
        "badge " +
        (status === "Approved" || status === "Yes"
          ? "green"
          : status === "In Progress"
            ? "amber"
            : "gray")
      }
    >
      <span />
      {status}
    </span>
  );
}
function Empty({
  icon: Icon = Handshake,
  title,
  text,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon size={28} />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
function Modal({
  title,
  children,
  onClose,
  wide = false,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => {
      const dialogs = document.querySelectorAll(
        '[role="dialog"][aria-modal="true"]',
      );
      if (ref.current !== dialogs[dialogs.length - 1]) return;
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab") {
        const els = Array.from(
          ref.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
          ) || [],
        );
        const first = els[0],
          last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    ref.current?.focus();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = old;
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={"modal " + (wide ? "wide " : "") + className}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
      >
        <div className="modal-header">
          <div>
            <span className="eyebrow">MAESTRO WORKSPACE</span>
            <h2>{title}</h2>
          </div>
          <IconButton icon={X} label="Close dialog" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}

function App() {
  const [user, setUser] = useState<User | null>(null),
    [setup, setSetup] = useState(false),
    [loading, setLoading] = useState(true),
    [failure, setFailure] = useState("");
  const [sponsors, setSponsors] = useState<Sponsor[]>([]),
    [packages, setPackages] = useState<Package[]>([]),
    [brand, setBrand] = useState<Brand>(originalIdentity);
  const [page, setPage] = useState<Page>("dashboard"),
    [notice, setNotice] = useState<Notice | null>(null),
    [showExhibition, setShowExhibition] = useState(false),
    [active, setActive] = useState<Sponsor | null>(null);
  const notify = (message: string, error = false) =>
    setNotice({ message, error });
  const load = async () => {
    const [s, p, b] = await Promise.all([
      api<Sponsor[]>("/sponsors"),
      api<Package[]>("/packages"),
      api<Brand>("/brand"),
    ]);
    setSponsors(s);
    setPackages(p);
    setBrand(workspaceBrand(b));
  };
  const boot = async () => {
    setLoading(true);
    setFailure("");
    try {
      const health = await api<{ setupRequired: boolean }>("/health");
      setSetup(health.setupRequired);
      if (!health.setupRequired) {
        const u = await api<User>("/me").catch(() => null);
        setUser(u);
        if (u) await load();
      }
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (connectionMissing) return;
    void boot();
    const expire = () => {
      setUser(null);
      setActive(null);
      setShowExhibition(false);
      notify("Your session expired. Please sign in again.", true);
    };
    window.addEventListener("session-expired", expire);
    return () => window.removeEventListener("session-expired", expire);
  }, []);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  useEffect(() => {
    document.documentElement.style.setProperty("--accent", brand.accent);
  }, [brand.accent]);
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => {
      if (!document.hidden) load().catch(() => {});
    }, 30000);
    return () => clearInterval(timer);
  }, [user]);
  const authenticated = async (u: User) => {
    setUser(u);
    setSetup(false);
    try {
      await load();
    } catch (e) {
      notify((e as Error).message, true);
    }
  };
  if (connectionMissing)
    return (
      <div className="loading-screen">
        <LockKeyhole />
        <h1>Workspace connection required</h1>
        <p>
          The shared sponsor page needs its Supabase connection before sign-in
          and saving are available.
        </p>
      </div>
    );
  if (loading)
    return (
      <div className="loading-screen">
        <LoaderCircle className="spin" />
        <p>Opening your workspace…</p>
      </div>
    );
  if (failure)
    return (
      <div className="loading-screen">
        <AlertCircle />
        <p>{failure}</p>
        <button className="primary" onClick={() => void boot()}>
          Try again
        </button>
      </div>
    );
  if (!user)
    return (
      <>
        <Auth setup={setup} onLogin={authenticated} />
        {notice && <Toast notice={notice} close={() => setNotice(null)} />}
      </>
    );
  const editable = user.role !== "viewer";
  const logout = async () => {
    try {
      await api("/logout", "POST");
      setUser(null);
      setSponsors([]);
      setActive(null);
      setShowExhibition(false);
    } catch (e) {
      notify((e as Error).message, true);
    }
  };
  return (
    <div className="app-shell">
      <main className="main">
        <header className="single-header">
          <div
            className={
              "brand " + (brand.logoIsDefault === false ? "custom-logo" : "")
            }
          >
            {brand.logoUrl ? (
              <img src={brand.logoUrl} alt="MAESTRO" />
            ) : (
              <img src={originalIdentity.logoUrl} alt="MAESTRO" />
            )}
            <small>DIGITAL GOVERNMENT FORUM</small>
          </div>
          <div className="single-actions">
            <button
              className="secondary"
              onClick={() => setShowExhibition(!showExhibition)}
            >
              {showExhibition ? (
                <LayoutDashboard size={16} />
              ) : (
                <Building2 size={16} />
              )}
              {showExhibition ? "Sponsor dashboard" : "Exhibition"}
            </button>
            <button className="secondary" onClick={() => setPage("packages")}>
              <Layers3 size={16} />
              Sponsorship Packages
            </button>
            {user.role === "admin" && (
              <>
                <button className="secondary" onClick={() => setPage("team")}>
                  <Users size={16} />
                  Team &amp; Access
                </button>
                <button className="secondary" onClick={() => setPage("brand")}>
                  <Palette size={16} />
                  Brand Settings
                </button>
              </>
            )}
            <span className="access-label">
              {user.name} ·{" "}
              {user.role === "admin"
                ? "Administrator"
                : user.role === "editor"
                  ? "Editor"
                  : "View only"}
            </span>
            <IconButton
              icon={LogOut}
              label="Sign out"
              onClick={() => void logout()}
            />
          </div>
        </header>
        <div className="page-content">
          <div hidden={showExhibition}>
            <Dashboard
              sponsors={sponsors}
              packages={packages}
              editable={editable}
              open={setActive}
              notify={notify}
              refresh={load}
              sponsorOnly={false}
            />
          </div>
          {showExhibition && (
            <Exhibition sponsors={sponsors} editable={editable} />
          )}
          <footer className="footer">
            <span>
              MAESTRO <span className="footer-dot">·</span> Digital Government
              Forum
            </span>
            <span>
              Currency: SAR <span className="footer-dot">·</span> Times shown in
              Riyadh
            </span>
          </footer>
        </div>
      </main>
      {page !== "dashboard" && (
        <Modal
          wide
          className={page === "packages" ? "packages-modal" : ""}
          title={
            page === "packages"
              ? "Sponsorship Packages"
              : page === "team"
                ? "Team & Access"
                : "Brand Settings"
          }
          onClose={() => setPage("dashboard")}
        >
          <div className="single-settings">
            {page === "packages" && (
              <Packages
                packages={packages}
                editable={editable}
                refresh={load}
                notify={notify}
              />
            )}
            {page === "team" && <Team current={user} notify={notify} />}
            {page === "brand" && (
              <BrandSettings
                brand={brand}
                onChange={(b) => setBrand(workspaceBrand(b))}
                notify={notify}
              />
            )}
          </div>
        </Modal>
      )}
      {active && (
        <SponsorPanel
          key={active.id || "new"}
          sponsor={active}
          packages={packages}
          editable={editable}
          close={() => setActive(null)}
          changed={async () => {
            await load();
          }}
          notify={notify}
        />
      )}
      {notice && <Toast notice={notice} close={() => setNotice(null)} />}
    </div>
  );
}
function Toast({ notice, close }: { notice: Notice; close: () => void }) {
  return (
    <div
      className={"toast " + (notice.error ? "error" : "")}
      role={notice.error ? "alert" : "status"}
    >
      {notice.error ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}
      <span>{notice.message}</span>
      <IconButton icon={X} label="Dismiss notification" onClick={close} />
    </div>
  );
}
function Auth({
  setup,
  onLogin,
}: {
  setup: boolean;
  onLogin: (u: User) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <div className="auth-screen">
      <div className="auth-story">
        <div className="brand">
          <img src={originalIdentity.logoUrl} alt="MAESTRO" />
          <small>PARTNERSHIP WORKSPACE</small>
        </div>
        <div>
          <span className="eyebrow">DIGITAL GOVERNMENT FORUM</span>
          <h1>
            Every partnership.
            <br />
            Perfectly orchestrated.
          </h1>
          <p>
            A considered workspace for your sponsors, commitments, and the
            details that matter.
          </p>
        </div>
        <span className="auth-foot">Sponsor Management Dashboard</span>
      </div>
      <div className="auth-panel">
        <div className="auth-card">
          <div className="auth-symbol">
            <LockKeyhole size={25} />
          </div>
          <span className="eyebrow">YOUR SHARED WORKSPACE</span>
          <h2>{setup ? "Set up your workspace" : "Welcome back"}</h2>
          <p>
            {setup
              ? "Create the first administrator account to get started."
              : "Sign in to manage your forum partnerships."}
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              try {
                const data = Object.fromEntries(new FormData(e.currentTarget));
                await onLogin(
                  await api<User>(setup ? "/setup" : "/login", "POST", data),
                );
              } catch (err) {
                setError((err as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {setup && (
              <>
                <Field
                  label="Setup Token"
                  hint="Retrieve the token from the server's protected setup-token file."
                >
                  <input
                    name="token"
                    type="password"
                    required
                    autoComplete="off"
                  />
                </Field>
                <Field label="Full Name">
                  <input
                    name="name"
                    required
                    autoComplete="name"
                    maxLength={100}
                  />
                </Field>
              </>
            )}
            <Field label="Email Address">
              <input
                type="email"
                name="email"
                required
                autoComplete="username"
                placeholder="you@organization.com"
              />
            </Field>
            <Field
              label="Password"
              hint={
                setup
                  ? "At least 12 characters. Choose a strong, unique password."
                  : undefined
              }
            >
              <input
                type="password"
                name="password"
                required
                minLength={setup ? 12 : 1}
                maxLength={128}
                autoComplete={setup ? "new-password" : "current-password"}
              />
            </Field>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="primary auth-submit" disabled={busy}>
              {busy ? (
                <LoaderCircle size={18} className="spin" />
              ) : setup ? (
                "Create Administrator Account"
              ) : (
                "Sign In"
              )}
              <ArrowRight size={18} />
            </button>
          </form>
          <div className="auth-security">
            <ShieldCheck size={15} />
            <span>Private workspace · Role-based access</span>
          </div>
        </div>
      </div>
    </div>
  );
}
function Dashboard({
  sponsors,
  packages,
  editable,
  open,
  notify,
  refresh,
  sponsorOnly,
}: {
  sponsors: Sponsor[];
  packages: Package[];
  editable: boolean;
  open: (s: Sponsor) => void;
  notify: (m: string, e?: boolean) => void;
  refresh: () => Promise<void>;
  sponsorOnly: boolean;
}) {
  const [search, setSearch] = useState(""),
    [packageId, setPackage] = useState(""),
    [approval, setApproval] = useState(""),
    [po, setPo] = useState(""),
    [exportBusy, setExportBusy] = useState(""),
    [refreshBusy, setRefreshBusy] = useState(false),
    [selectedId, setSelectedId] = useState<string | null>(null);
  const detailsRef = useRef<HTMLElement>(null);
  const filtered = sponsors.filter(
    (s) =>
      (!search || s.name.toLowerCase().includes(search.toLowerCase())) &&
      (!packageId || s.packageId === packageId) &&
      (!approval || s.approval === approval) &&
      (!po || s.poIssued === (po === "yes")),
  );
  const selectedSponsor = filtered.find((s) => s.id === selectedId);
  useEffect(() => {
    if (selectedId && !selectedSponsor) setSelectedId(null);
  }, [selectedId, selectedSponsor]);
  const selectSponsor = (s: Sponsor) => {
    setSelectedId(s.id);
    requestAnimationFrame(() => {
      detailsRef.current?.focus({ preventScroll: true });
      detailsRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
    });
  };
  const total =
      sponsors.reduce((a, s) => a + Math.round((s.value ?? 0) * 100), 0) / 100,
    received =
      sponsors.reduce((a, s) => a + Math.round(s.received * 100), 0) / 100;
  const outstanding =
    sponsors.reduce((a, s) => a + Math.round((s.outstanding ?? 0) * 100), 0) /
    100;
  const undetermined = sponsors.filter((s) => s.value === null).length;
  const stats: {
    label: string;
    value: string;
    icon: LucideIcon;
    sub: string;
    currency?: boolean;
  }[] = [
    {
      label: "Total Sponsors",
      value: String(sponsors.length).padStart(2, "0"),
      icon: Handshake,
      sub: "Across all sponsorship packages",
    },
    {
      label: "Approved Sponsors",
      value: String(
        sponsors.filter((s) => s.approval === "Approved").length,
      ).padStart(2, "0"),
      icon: CheckCircle2,
      sub: "Confirmed approval status",
    },
    {
      label: "Purchase Orders Issued",
      value: String(sponsors.filter((s) => s.poIssued).length).padStart(2, "0"),
      icon: FileCheck2,
      sub: "Purchase orders marked as issued",
    },
    {
      label: "Total Sponsorship Value",
      value: money(total),
      icon: TrendingUp,
      sub: undetermined
        ? `${undetermined} sponsorship value(s) not determined`
        : "Combined sponsorship commitment",
      currency: true,
    },
    {
      label: "Total Received",
      value: money(received),
      icon: Wallet,
      sub: "Recorded payments received",
      currency: true,
    },
    {
      label: "Outstanding Balance",
      value: money(outstanding),
      icon: Clock3,
      sub: undetermined
        ? "Balances with an agreed sponsorship value"
        : "Sponsorship value less payments",
      currency: true,
    },
  ];
  const exportFile = async (format: "excel" | "pdf") => {
    setExportBusy(format);
    try {
      const res = await request(
        "/export/" +
          format +
          "?ids=" +
          encodeURIComponent(filtered.map((s) => s.id).join(",")),
      );
      if (!res.ok) {
        if (res.status === 401)
          window.dispatchEvent(new Event("session-expired"));
        throw new Error(
          "Export could not be completed. Please sign in and try again.",
        );
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "MAESTRO-Sponsors." + (format === "excel" ? "xlsx" : "pdf");
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify("Report exported successfully.");
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setExportBusy("");
    }
  };
  return (
    <>
      <div className="heading-row">
        <div>
          <div className="eyebrow">
            <span className="tiny-line" />
            PARTNERSHIP OVERVIEW
          </div>
          <h1>
            {sponsorOnly ? "Sponsor Directory" : "Digital Government Forum"}
          </h1>
          <p>Sponsor Management Dashboard</p>
        </div>
        <button
          className="secondary"
          disabled={refreshBusy}
          onClick={async () => {
            setRefreshBusy(true);
            try {
              await refresh();
              notify("Workspace refreshed.");
            } catch (e) {
              notify((e as Error).message, true);
            } finally {
              setRefreshBusy(false);
            }
          }}
        >
          <RefreshCw size={15} className={refreshBusy ? "spin" : ""} />
          Refresh
        </button>
      </div>
      {!sponsorOnly && (
        <>
          <section className="hero">
            <div className="hero-copy">
              <span className="eyebrow">ONE FORUM. EVERY PARTNERSHIP.</span>
              <h2>Partnerships, in perfect harmony.</h2>
              <p>
                A clear view of your sponsors, approvals, and financial
                commitments.
              </p>
              <div className="hero-bottom">
                <span>
                  <ShieldCheck size={15} />
                  Independent approval, purchase order & payment tracking
                </span>
              </div>
            </div>
          </section>
          <section className="stats-grid" aria-label="Sponsor statistics">
            {stats.map((stat, i) => (
              <article className={"stat-card stat-" + i} key={stat.label}>
                <div className="stat-top">
                  <span>{stat.label}</span>
                  <div className="stat-icon">
                    <stat.icon size={19} />
                  </div>
                </div>
                <div className="stat-value">
                  {stat.currency && <span>SAR</span>}
                  {stat.value}
                </div>
                <small>{stat.sub}</small>
              </article>
            ))}
          </section>
        </>
      )}
      <section className="table-section">
        <div className="section-heading">
          <div>
            <h2>
              Sponsor Directory{" "}
              <span className="count-pill">{sponsors.length}</span>
            </h2>
            <p>Your partnerships, organized in one place.</p>
          </div>
          <div className="section-actions">
            <details className="export-menu">
              <summary className="secondary">
                <Download size={16} />
                Export
                <ChevronDown size={14} />
              </summary>
              <div>
                <button
                  onClick={() => void exportFile("excel")}
                  disabled={!!exportBusy}
                >
                  <FileText size={16} />
                  Export to Excel
                </button>
                <button
                  onClick={() => void exportFile("pdf")}
                  disabled={!!exportBusy}
                >
                  <FileText size={16} />
                  Export to PDF
                </button>
              </div>
            </details>
            {editable && (
              <button className="primary" onClick={() => open(newSponsor())}>
                <Plus size={17} />
                Add Sponsor
              </button>
            )}
          </div>
        </div>
        <div className="filters">
          <label className="search-field">
            <Search size={18} />
            <input
              aria-label="Search sponsors"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by sponsor name…"
            />
            {search && (
              <IconButton
                icon={X}
                label="Clear search"
                onClick={() => setSearch("")}
              />
            )}
          </label>
          <select
            aria-label="Filter by sponsorship package"
            value={packageId}
            onChange={(e) => setPackage(e.target.value)}
          >
            <option value="">All Packages</option>
            {packages.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by approval status"
            value={approval}
            onChange={(e) => setApproval(e.target.value)}
          >
            <option value="">All Approval Statuses</option>
            {["Not Approved", "In Progress", "Approved"].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <select
            aria-label="Filter by purchase order"
            value={po}
            onChange={(e) => setPo(e.target.value)}
          >
            <option value="">All Purchase Orders</option>
            <option value="yes">PO Issued: Yes</option>
            <option value="no">PO Issued: No</option>
          </select>
          {(search || packageId || approval || po) && (
            <button
              className="text-button"
              onClick={() => {
                setSearch("");
                setPackage("");
                setApproval("");
                setPo("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Sponsor Name</th>
                <th>Sponsorship Package</th>
                <th>Approval Status</th>
                <th>Purchase Order Issued</th>
                <th className="numeric">Sponsorship Value</th>
                <th className="numeric">Outstanding Balance</th>
                <th>
                  <span className="sr-only">View details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr
                  key={s.id}
                  className={
                    selectedId === s.id ? "sponsor-row selected" : "sponsor-row"
                  }
                  onClick={(event) => {
                    if (!(event.target as HTMLElement).closest("button, a"))
                      selectSponsor(s);
                  }}
                >
                  <td>
                    <button
                      className="sponsor-name"
                      aria-expanded={selectedSponsor?.id === s.id}
                      aria-controls="selected-sponsor-details"
                      onClick={() => selectSponsor(s)}
                    >
                      <SponsorAvatar sponsor={s} />
                      <span>
                        <strong>{s.name}</strong>
                        <small>{s.contact || "No contact added"}</small>
                      </span>
                    </button>
                  </td>
                  <td>
                    <span className="package-tag">
                      {s.packageName || "Not assigned"}
                    </span>
                  </td>
                  <td>
                    <Badge status={s.approval} />
                  </td>
                  <td>
                    <Badge status={s.poIssued ? "Yes" : "No"} />
                  </td>
                  <td className="numeric">
                    {money(s.value)}
                    {s.value !== null && (
                      <small className="currency-label">SAR</small>
                    )}
                  </td>
                  <td className="numeric">
                    {money(s.outstanding)}
                    {s.outstanding !== null && (
                      <small className="currency-label">SAR</small>
                    )}
                  </td>
                  <td>
                    <IconButton
                      icon={ArrowUpRight}
                      label={"View " + s.name}
                      onClick={() => selectSponsor(s)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <Empty
            title={
              sponsors.length
                ? "No matching sponsors"
                : "Your next partnership starts here"
            }
            text={
              sponsors.length
                ? "Try a different search or clear the filters."
                : "Add your first sponsor to start tracking approvals, purchase orders, and payments."
            }
            action={
              editable && !sponsors.length ? (
                <button className="primary" onClick={() => open(newSponsor())}>
                  <Plus size={17} />
                  Add Sponsor
                </button>
              ) : undefined
            }
          />
        )}
        <div className="table-footer">
          <span>
            Showing {filtered.length} of {sponsors.length} sponsors
          </span>
          <span>
            <span className="status-dot" />
            Currency: SAR
          </span>
        </div>
      </section>
      <section
        id="selected-sponsor-details"
        className="complete-records selected-sponsor-details"
        aria-label="Selected sponsor details"
        ref={detailsRef}
        tabIndex={-1}
      >
        {selectedSponsor ? (
          <CompleteRecord
            key={selectedSponsor.id}
            sponsor={selectedSponsor}
            editable={editable}
            open={() => open(selectedSponsor)}
            notify={notify}
          />
        ) : filtered.length > 0 ? (
          <div className="select-sponsor-prompt">
            <Eye size={22} />
            <div>
              <h2>Select a sponsor</h2>
              <p>
                Click a sponsor in the table to view their full details here.
              </p>
            </div>
          </div>
        ) : null}
      </section>
      <div className="workspace-tip">
        <ShieldCheck size={18} />
        <p>
          Approval, purchase order issuance, and payments are tracked
          separately. Updating one never changes another.
        </p>
      </div>
    </>
  );
}
function CompleteRecord({
  sponsor: s,
  editable,
  open,
  notify,
}: {
  sponsor: Sponsor;
  editable: boolean;
  open: () => void;
  notify: (m: string, e?: boolean) => void;
}) {
  const [preview, setPreview] = useState<Attachment | null>(null);
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notify("Copied to clipboard.");
    } catch {
      notify("Copy failed. Please select and copy the text.", true);
    }
  };
  const item = (label: string, value: React.ReactNode) => (
    <div>
      <dt>{label}</dt>
      <dd>{value || "Not provided"}</dd>
    </div>
  );
  const boothFiles = (kind: "booth-location" | "booth-design") => {
    const files = s.attachments.filter((a) => a.kind === kind);
    return files.length ? (
      <div className="booth-files">
        {files.map((a) => (
          <div className="booth-file" key={a.id}>
            <button
              className="booth-file-preview"
              onClick={() => setPreview(a)}
              aria-label={"Preview " + a.name}
            >
              {a.mime.startsWith("image/") ? (
                <img src={attachmentUrl(a)} alt={a.name} loading="lazy" />
              ) : (
                <FileText size={24} />
              )}
              <span>{a.name}</span>
            </button>
            <a
              className="icon-button"
              href={attachmentUrl(a, true)}
              target="_blank"
              rel="noreferrer"
              aria-label={"Download " + a.name}
            >
              <Download size={15} />
            </a>
          </div>
        ))}
      </div>
    ) : null;
  };
  return (
    <article className="complete-record">
      <header>
        <div className="record-name">
          <SponsorLogoDisplay
            key={s.id + ":" + (s.logoBackground ?? "light")}
            sponsorName={s.name}
            logo={s.attachments.find((a) => a.kind === "logo")}
            savedBackground={s.logoBackground}
            preview={setPreview}
            nameHeading
          />
          <small>Last Updated: {timestamp(s.updatedAt)}</small>
        </div>
        <button className="secondary" onClick={open}>
          <Pencil size={16} />
          {editable ? "Edit Sponsor" : "View Sponsor"}
        </button>
      </header>
      <dl className="record-fields">
        {item("Sponsorship Package", s.packageName)}
        {item("Contact Person", s.contact)}
        {item(
          "Mobile Number",
          s.mobile && (
            <span className="record-contact">
              <a href={"tel:" + s.mobile}>{s.mobile}</a>
              <IconButton
                icon={Copy}
                label={"Copy mobile for " + s.name}
                onClick={() => void copy(s.mobile)}
              />
              <a
                href={"https://wa.me/" + s.mobile.replace(/\D/g, "")}
                target="_blank"
                rel="noreferrer"
                aria-label={"Open WhatsApp for " + s.name}
              >
                <MessageCircle size={17} />
              </a>
            </span>
          ),
        )}
        {item(
          "Email Address",
          s.email && (
            <span className="record-contact">
              <a href={"mailto:" + s.email}>{s.email}</a>
              <IconButton
                icon={Copy}
                label={"Copy email for " + s.name}
                onClick={() => void copy(s.email)}
              />
            </span>
          ),
        )}
        {item("Approval Status", <Badge status={s.approval} />)}
        {item("Approval Date", day(s.approvalDate))}
        {item(
          "Purchase Order Issued",
          <Badge status={s.poIssued ? "Yes" : "No"} />,
        )}
        {item("Purchase Order Number", s.poNumber)}
        {item("Purchase Order Date", day(s.poDate))}
        {item("Booth Size", s.boothSize)}
        {item(
          "Booth Location",
          <div>
            <span>{s.boothLocation || "Not provided"}</span>
            {boothFiles("booth-location")}
          </div>,
        )}
        {item("Booth Design", boothFiles("booth-design"))}
        {item(
          "Total Sponsorship Value",
          s.value === null ? money(null) : "SAR " + money(s.value),
        )}
        {s.consideration && item("Sponsorship Consideration", s.consideration)}
        {item("Total Received", "SAR " + money(s.received))}
        {item(
          "Outstanding Balance",
          s.outstanding === null ? money(null) : "SAR " + money(s.outstanding),
        )}
      </dl>
      <div className="record-sections">
        <section>
          <h3>Payments Received</h3>
          {s.payments.length ? (
            <ul>
              {s.payments.map((p) => (
                <li key={p.id}>
                  <strong>SAR {money(p.amount)}</strong> · {day(p.date)}
                  {p.note && <p>{p.note}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p>No payments recorded.</p>
          )}
        </section>
        {(["Arabic Benefits", "English Benefits"] as const).map((heading) => (
          <section key={heading} className="translated-benefits">
            <h3>{heading}</h3>
            {s.benefits.length ? (
              <ul>
                {s.benefits.map((b) => (
                  <li key={b.id}>
                    <Badge status={b.completed ? "Completed" : "Pending"} />
                    <span
                      lang={heading === "Arabic Benefits" ? "ar" : "en"}
                      dir={heading === "Arabic Benefits" ? "rtl" : "ltr"}
                    >
                      {heading === "Arabic Benefits"
                        ? b.titleAr || "Arabic translation not provided."
                        : b.title}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No benefits added.</p>
            )}
          </section>
        ))}
        {(["quotation", "contract", "approval", "purchase-order"] as const).map(
          (kind) => (
            <section key={kind}>
              <h3>{documentHeadings[kind]}</h3>
              {s.attachments.filter((a) => a.kind === kind).length ? (
                <ul>
                  {s.attachments
                    .filter((a) => a.kind === kind)
                    .map((a) => (
                      <li key={a.id}>
                        <button
                          className="text-button"
                          onClick={() => setPreview(a)}
                        >
                          <Eye size={15} />
                          {a.name}
                        </button>
                        <a
                          href={attachmentUrl(a, true)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={"Download " + a.name}
                        >
                          <Download size={15} />
                        </a>
                      </li>
                    ))}
                </ul>
              ) : (
                <p>No attachments uploaded.</p>
              )}
            </section>
          ),
        )}
      </div>
      {s.notesAr && (
        <div className="record-notes">
          <h3>Arabic Notes</h3>
          <p dir="rtl" lang="ar">
            {s.notesAr}
          </p>
        </div>
      )}
      {s.notes && (
        <div className="record-notes">
          <h3>Notes</h3>
          <p>{s.notes}</p>
        </div>
      )}
      {preview && (
        <Preview
          attachment={preview}
          logoBackground={s.logoBackground}
          close={() => setPreview(null)}
        />
      )}
    </article>
  );
}

type LogoBackground = "light" | "dark";
function LogoBackgroundControls({
  background,
  change,
  disabled,
}: {
  background: LogoBackground;
  change: (background: LogoBackground) => void;
  disabled?: boolean;
}) {
  return (
    <div
      className="logo-background-controls"
      role="group"
      aria-label="Logo background"
    >
      {(["light", "dark"] as const).map((value) => (
        <button
          type="button"
          key={value}
          className="logo-background-option"
          aria-label={
            value === "light" ? "Light background" : "Dark background"
          }
          aria-pressed={background === value}
          disabled={disabled}
          onClick={() => change(value)}
        >
          <span
            className={"logo-background-swatch logo-background-" + value}
            aria-hidden="true"
          />
          {value === "light" ? "Light" : "Dark"}
        </button>
      ))}
    </div>
  );
}
function SponsorLogoDisplay({
  sponsorName,
  logo,
  savedBackground = "light",
  changeBackground,
  pending = false,
  busy = false,
  choose,
  preview,
  nameHeading = false,
}: {
  sponsorName: string;
  logo?: Attachment;
  savedBackground?: LogoBackground;
  changeBackground?: (background: LogoBackground) => void;
  pending?: boolean;
  busy?: boolean;
  choose?: () => void;
  preview: (attachment: Attachment) => void;
  nameHeading?: boolean;
}) {
  const [previewBackground, setPreviewBackground] = useState<LogoBackground>();
  const background = previewBackground ?? savedBackground;
  const contents = logo ? (
    <img src={attachmentUrl(logo)} alt={(sponsorName || "Sponsor") + " logo"} />
  ) : pending ? (
    <span className="sponsor-logo-empty">
      <LoaderCircle size={22} className="spin" />
      <span>Preparing preview...</span>
    </span>
  ) : (
    <span className="sponsor-logo-empty">
      {choose ? <Upload size={22} /> : <Building2 size={22} />}
      <span>No logo uploaded</span>
    </span>
  );
  return (
    <div
      className="sponsor-logo-display"
      data-logo-state={pending ? "pending" : logo ? "saved" : "empty"}
    >
      {logo || choose ? (
        <button
          type="button"
          className={
            "sponsor-logo-frame logo-picker logo-background-" + background
          }
          aria-label={logo ? "Preview sponsor logo" : "Choose sponsor logo"}
          title={logo ? "Preview sponsor logo" : "Choose sponsor logo"}
          disabled={busy || (pending && !logo)}
          onClick={() => (logo ? preview(logo) : choose?.())}
        >
          {contents}
        </button>
      ) : (
        <div className={"sponsor-logo-frame logo-background-" + background}>
          {contents}
        </div>
      )}
      {nameHeading ? (
        <h2 className="sponsor-logo-name">{sponsorName}</h2>
      ) : (
        <strong className="sponsor-logo-name">
          {sponsorName || "Sponsor name not entered"}
        </strong>
      )}
      <LogoBackgroundControls
        background={background}
        change={changeBackground ?? setPreviewBackground}
        disabled={busy}
      />
      {choose && (
        <button
          type="button"
          className="secondary sponsor-logo-action"
          disabled={busy}
          onClick={choose}
        >
          <Upload size={15} />
          {logo || pending ? "Change Logo" : "Upload Logo"}
        </button>
      )}
    </div>
  );
}
function SponsorAvatar({ sponsor }: { sponsor: Sponsor }) {
  const logo = sponsor.attachments.find((a) => a.kind === "logo");
  return (
    <div
      className={
        "sponsor-avatar" +
        (logo ? " has-logo logo-background-" + (sponsor.logoBackground ?? "light") : "")
      }
    >
      {logo ? (
        <img src={attachmentUrl(logo)} alt={sponsor.name + " logo"} />
      ) : (
        <Building2 size={20} />
      )}
    </div>
  );
}
function PendingAttachmentCard({
  document,
  sponsorId,
  busy,
  preview,
  remove,
}: {
  document: PendingDocument;
  sponsorId: string;
  busy: boolean;
  preview: (attachment: Attachment) => void;
  remove: () => void;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const objectUrl = URL.createObjectURL(document.file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [document.file]);
  const { file } = document;
  const mime =
    file.type ||
    (/\.docx$/i.test(file.name)
      ? docxMime
      : /\.pdf$/i.test(file.name)
        ? "application/pdf"
        : /\.png$/i.test(file.name)
          ? "image/png"
          : /\.webp$/i.test(file.name)
            ? "image/webp"
            : "image/jpeg");
  const attachment: Attachment = {
    id: document.id,
    sponsorId,
    kind: document.kind,
    name: file.name,
    mime,
    size: file.size,
    createdAt: "",
    url,
  };
  return (
    <div className="attachment-card pending-attachment">
      <button
        type="button"
        className="attachment-thumb"
        aria-label={"Preview selected " + file.name}
        disabled={!url}
        onClick={() => preview(attachment)}
      >
        {mime.startsWith("image/") && url ? (
          <img src={url} alt={file.name} />
        ) : (
          <FileText size={25} />
        )}
      </button>
      <div className="attachment-info">
        <strong>{file.name}</strong>
        <span>{(file.size / 1024).toFixed(0)} KB · Pending upload</span>
      </div>
      <IconButton
        icon={X}
        label={"Remove selected " + file.name}
        disabled={busy}
        onClick={remove}
      />
    </div>
  );
}
function SponsorPanel({
  sponsor,
  packages,
  editable,
  close,
  changed,
  notify,
}: {
  sponsor: Sponsor;
  packages: Package[];
  editable: boolean;
  close: () => void;
  changed: () => Promise<void>;
  notify: (m: string, e?: boolean) => void;
}) {
  const [draft, setDraft] = useState<Sponsor>(() => structuredClone(sponsor)),
    [baseline, setBaseline] = useState(JSON.stringify(sponsor)),
    [tab, setTab] = useState("Overview"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [preview, setPreview] = useState<Attachment | null>(null);
  const [payment, setPayment] = useState({ amount: "", date: "", note: "" }),
    [benefit, setBenefit] = useState("");
  const [benefitAr, setBenefitAr] = useState("");
  const [editingPayment, setEditingPayment] = useState<string | null>(null);
  const [pendingLogo, setPendingLogo] = useState<File | null>(null),
    [pendingLogoPreview, setPendingLogoPreview] = useState<{
      file: File;
      url: string;
    } | null>(null);
  const pendingLogoUrl =
    pendingLogoPreview?.file === pendingLogo ? pendingLogoPreview.url : "";
  const logoInput = useRef<HTMLInputElement>(null);
  const [pendingDocuments, setPendingDocuments] = useState<PendingDocument[]>(
    [],
  );
  const documentInputs = useRef<Record<DocumentKind, HTMLInputElement | null>>({
    quotation: null,
    contract: null,
    approval: null,
    "purchase-order": null,
    "booth-location": null,
    "booth-design": null,
  });
  const replacementInputs = useRef<Record<string, HTMLInputElement | null>>({});
  const uncertainUploads = useRef<Partial<Record<DocumentKind, Sponsor>>>({});
  useEffect(() => {
    if (!pendingLogo) {
      setPendingLogoPreview(null);
      return;
    }
    const url = URL.createObjectURL(pendingLogo);
    setPendingLogoPreview({ file: pendingLogo, url });
    return () => URL.revokeObjectURL(url);
  }, [pendingLogo]);
  const selectedPackage = packages.find((p) => p.id === draft.packageId);
  const dirty = JSON.stringify(draft) !== baseline,
    unsaved = dirty || Boolean(pendingLogo) || pendingDocuments.length > 0,
    paid =
      draft.payments.reduce((a, p) => a + Math.round(p.amount * 100), 0) / 100,
    balance =
      draft.value === null
        ? null
        : (Math.round(draft.value * 100) - Math.round(paid * 100)) / 100;
  const set = <K extends keyof Sponsor>(key: K, value: Sponsor[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const accept = (s: Sponsor) => {
    setDraft(s);
    setBaseline(JSON.stringify(s));
  };
  const closePanel = () => {
    if (busy) return;
    if (preview) {
      setPreview(null);
      return;
    }
    if (!unsaved || window.confirm("Discard your unsaved changes?")) close();
  };
  const persistLogo = async (saved: Sponsor, file: File) => {
    const existingLogo = saved.attachments.find((a) => a.kind === "logo");
    const form = new FormData();
    if (existingLogo) form.set("file", file);
    else {
      form.set("kind", "logo");
      form.append("files", file);
    }
    return api<Sponsor>(
      existingLogo
        ? "/attachments/" + existingLogo.id + "/replace"
        : "/sponsors/" + saved.id + "/attachments",
      "POST",
      form,
    );
  };
  const reconcileDocuments = async (
    saved: Sponsor,
    documents: PendingDocument[],
  ) => {
    // An upload can commit before its response is lost. Inspect new files before
    // retrying; content hashes avoid treating a same-name file as this selection.
    const current = await api<Sponsor>("/sponsors/" + saved.id);
    const known = new Set(saved.attachments.map((a) => a.id));
    const candidates = current.attachments.filter((a) => !known.has(a.id));
    const uploaded = new Set<string>();
    let verified = true;
    for (const document of documents) {
      const names = [
        document.file.name,
        document.file.name.replace(/[\r\n\x00-\x1f]/g, "").slice(0, 180),
        document.file.name.slice(0, 240),
      ];
      const matches = candidates.filter(
        (a) =>
          a.kind === document.kind &&
          a.size === document.file.size &&
          names.includes(a.name),
      );
      if (!matches.length) continue;
      const expected = new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          await document.file.arrayBuffer(),
        ),
      );
      for (const attachment of matches) {
        try {
          const response = await fetch(attachmentUrl(attachment));
          if (!response.ok) {
            verified = false;
            continue;
          }
          const actual = new Uint8Array(
            await crypto.subtle.digest("SHA-256", await response.arrayBuffer()),
          );
          if (!actual.every((byte, i) => byte === expected[i])) continue;
          uploaded.add(document.id);
          candidates.splice(candidates.indexOf(attachment), 1);
          break;
        } catch {
          verified = false;
          /* Retain selections whose saved contents cannot be verified. */
        }
      }
    }
    accept(current);
    setPendingDocuments((remaining) =>
      remaining.filter((d) => !uploaded.has(d.id)),
    );
    return {
      current,
      uploaded,
      verified,
      complete: uploaded.size === documents.length,
    };
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !editable) return;
    setBusy(true);
    setError("");
    try {
      let saved = draft;
      if (dirty || !draft.id) {
        saved = await api<Sponsor>(
          draft.id ? "/sponsors/" + draft.id : "/sponsors",
          draft.id ? "PUT" : "POST",
          draft,
        );
        accept(saved);
      }
      if (pendingLogo) {
        try {
          saved = await persistLogo(saved, pendingLogo);
          accept(saved);
          setPendingLogo(null);
        } catch (err) {
          await changed();
          throw new Error(
            "Sponsor saved, but the logo could not be uploaded. " +
              (err as Error).message +
              " Your selected logo is ready to retry with Save Changes.",
          );
        }
      }
      for (const kind of documentKinds) {
        let documents = pendingDocuments.filter((d) => d.kind === kind);
        if (!documents.length) continue;
        const uncertain = uncertainUploads.current[kind];
        if (uncertain) {
          try {
            const reconciled = await reconcileDocuments(uncertain, documents);
            saved = reconciled.current;
            if (!reconciled.verified && !reconciled.complete)
              throw new Error("Saved files are unavailable.");
            delete uncertainUploads.current[kind];
            documents = documents.filter((d) => !reconciled.uploaded.has(d.id));
            if (!documents.length) continue;
          } catch {
            throw new Error(
              "The previous attachment upload could not be verified. Check your connection and use Save Changes again. Your selected files have been kept.",
            );
          }
        }
        const form = new FormData();
        form.set("kind", kind);
        documents.forEach(({ file }) => form.append("files", file));
        try {
          saved = await api<Sponsor>(
            "/sponsors/" + saved.id + "/attachments",
            "POST",
            form,
          );
          accept(saved);
          const uploaded = new Set(documents.map((d) => d.id));
          setPendingDocuments((current) =>
            current.filter((d) => !uploaded.has(d.id)),
          );
        } catch (err) {
          uncertainUploads.current[kind] = saved;
          try {
            const reconciled = await reconcileDocuments(saved, documents);
            saved = reconciled.current;
            if (reconciled.verified || reconciled.complete)
              delete uncertainUploads.current[kind];
            if (reconciled.complete) continue;
          } catch {
            /* Keep the selected files if the workspace cannot be read. */
          }
          await changed();
          throw new Error(
            "Sponsor saved, but " +
              documentNames[kind] +
              " attachments could not be uploaded. " +
              (err as Error).message +
              " Your remaining selected files are ready to retry with Save Changes.",
          );
        }
      }
      notify(
        draft.id
          ? "Sponsor updated successfully."
          : "Sponsor created successfully.",
      );
      await changed();
    } catch (err) {
      setError((err as Error).message);
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  const selectLogo = (file: File | undefined) => {
    if (!file || busy || !editable) return;
    let message = "";
    const supported =
      ["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      (!file.type && /\.(png|jpe?g|webp)$/i.test(file.name));
    if (!supported) message = "Choose a PNG, JPEG or WebP sponsor logo.";
    else if (!file.size) message = "Choose a logo file that is not empty.";
    else if (file.size > 10 * 1024 * 1024)
      message = "Sponsor logos must be 10 MB or smaller.";
    if (message) {
      setError(message);
      notify(message, true);
      return;
    }
    setError("");
    setPendingLogo(file);
  };
  const mutation = async (url: string, method: string, body?: unknown) => {
    if (busy || !editable) return;
    if (unsaved) {
      notify("Save your changes before managing attachments.", true);
      return;
    }
    setBusy(true);
    try {
      accept(await api<Sponsor>(url, method, body));
      await changed();
      notify("Attachment updated successfully.");
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  const selectDocuments = (files: FileList | null, kind: DocumentKind) => {
    if (!files?.length || busy || !editable) return;
    const selected = Array.from(files);
    let message = "";
    if (
      selected.length + pendingDocuments.filter((d) => d.kind === kind).length >
      10
    )
      message =
        "Select a maximum of 10 files per attachment section before saving.";
    for (const file of selected) {
      if (message) break;
      const supported =
        ["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(
          file.type,
        ) ||
        (!file.type && /\.(png|jpe?g|webp|pdf)$/i.test(file.name)) ||
        (kind === "contract" &&
          (file.type === docxMime ||
            (!file.type && /\.docx$/i.test(file.name))));
      if (!supported)
        message =
          kind === "contract"
            ? "Choose PNG, JPEG, WebP, PDF or DOCX contract attachments."
            : "Choose PNG, JPEG, WebP or PDF attachments.";
      else if (!file.size)
        message = "Choose attachment files that are not empty.";
      else if (file.size > 10 * 1024 * 1024)
        message = "Attachments must be 10 MB or smaller.";
    }
    if (message) {
      setError(message);
      notify(message, true);
      return;
    }
    setError("");
    setPendingDocuments((current) => [
      ...current,
      ...selected.map((file) => ({
        id: crypto.randomUUID(),
        kind,
        file,
      })),
    ]);
  };
  const replace = (file: File | undefined, a: Attachment) => {
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    void mutation("/attachments/" + a.id + "/replace", "POST", form);
  };
  const removeAttachment = (a: Attachment) => {
    if (
      window.confirm(
        'Delete "' + a.name + '"? This permanently removes the attachment.',
      )
    )
      void mutation("/attachments/" + a.id, "DELETE");
  };
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notify("Copied to clipboard.");
    } catch {
      notify(
        "Copy is unavailable in this browser. Select and copy the value manually.",
        true,
      );
    }
  };
  const logo = draft.attachments.find((a) => a.kind === "logo");
  const displayedLogo: Attachment | undefined = pendingLogo
    ? pendingLogoUrl
      ? {
          id: "pending-logo",
          sponsorId: draft.id,
          kind: "logo",
          name: pendingLogo.name,
          mime:
            pendingLogo.type ||
            (/\.webp$/i.test(pendingLogo.name)
              ? "image/webp"
              : /\.jpe?g$/i.test(pendingLogo.name)
                ? "image/jpeg"
                : "image/png"),
          size: pendingLogo.size,
          createdAt: new Date(pendingLogo.lastModified).toISOString(),
          url: pendingLogoUrl,
        }
      : undefined
    : logo;
  const attachmentCard = (a: Attachment) => (
    <div className="attachment-card" key={a.id}>
      <button
        className="attachment-thumb"
        type="button"
        onClick={() => setPreview(a)}
        aria-label={"Preview " + a.name}
      >
        {a.mime.startsWith("image/") ? (
          <img src={attachmentUrl(a)} alt={a.name} />
        ) : (
          <FileText size={25} />
        )}
      </button>
      <div className="attachment-info">
        <strong>{a.name}</strong>
        <span>
          {(a.size / 1024).toFixed(0)} KB · {timestamp(a.createdAt)}
        </span>
      </div>
      <div className="attachment-actions">
        <IconButton
          icon={Eye}
          label={"Preview " + a.name}
          onClick={() => setPreview(a)}
        />
        <a
          className="icon-button"
          href={attachmentUrl(a, true)}
          aria-label={"Download " + a.name}
        >
          <Download size={16} />
        </a>
        {editable && (
          <>
            <button
              type="button"
              className="icon-button"
              title="Replace attachment"
              aria-label={"Replace " + a.name}
              disabled={busy || unsaved}
              onClick={() => replacementInputs.current[a.id]?.click()}
            >
              <RefreshCw size={16} />
            </button>
            <input
              ref={(input) => {
                replacementInputs.current[a.id] = input;
              }}
              className="file-input"
              aria-label={"Replacement file for " + a.name}
              tabIndex={-1}
              type="file"
              accept={documentAccept(a.kind)}
              disabled={busy || unsaved}
              onChange={(e) => {
                replace(e.target.files?.[0], a);
                e.target.value = "";
              }}
            />
            <IconButton
              icon={Trash2}
              label={"Delete " + a.name}
              onClick={() => removeAttachment(a)}
              disabled={busy || unsaved}
            />
          </>
        )}
      </div>
    </div>
  );
  const renderDocumentSection = (kind: DocumentKind) => (
    <section className="attachment-section" key={kind}>
      <div className="attachment-section-header">
        <h3>{documentHeadings[kind]}</h3>
        <span className="count-pill">
          {draft.attachments.filter((a) => a.kind === kind).length}
        </span>
      </div>
      {draft.attachments.filter((a) => a.kind === kind).map(attachmentCard)}
      {pendingDocuments
        .filter((d) => d.kind === kind)
        .map((document) => (
          <PendingAttachmentCard
            key={document.id}
            document={document}
            sponsorId={draft.id}
            busy={busy}
            preview={setPreview}
            remove={() =>
              setPendingDocuments((current) =>
                current.filter((d) => d.id !== document.id),
              )
            }
          />
        ))}
      {!draft.attachments.some((a) => a.kind === kind) &&
        !pendingDocuments.some((d) => d.kind === kind) && (
          <div className="quiet-empty">
            No {documentNames[kind]} attachments.
          </div>
        )}
      {editable && (
        <>
          <button
            type="button"
            className="upload-zone"
            aria-label={"Choose " + documentNames[kind] + " attachments"}
            disabled={busy}
            onClick={() => documentInputs.current[kind]?.click()}
          >
            <Upload size={22} />
            <strong>Choose files to upload</strong>
            <span>
              {kind === "contract"
                ? "Images, PDF or DOCX documents"
                : "Images or PDF documents"}
            </span>
          </button>
          <input
            ref={(input) => {
              documentInputs.current[kind] = input;
            }}
            className="file-input"
            tabIndex={-1}
            aria-label={"Upload " + documentNames[kind] + " attachments"}
            type="file"
            accept={documentAccept(kind)}
            multiple
            disabled={busy}
            onChange={(e) => {
              selectDocuments(e.target.files, kind);
              e.target.value = "";
            }}
          />
        </>
      )}
    </section>
  );
  return (
    <Modal
      title={draft.id ? draft.name : "Add Sponsor"}
      onClose={closePanel}
      wide
    >
      <div className="detail-intro">
        <SponsorAvatar sponsor={draft} />
        <div>
          <span className="eyebrow">SPONSOR RECORD</span>
          <strong>{draft.packageName || "Package not assigned"}</strong>
        </div>
        {draft.id && <Badge status={draft.approval} />}
      </div>
      <div className="detail-tabs" role="tablist">
        {[
          "Overview",
          "Contact Details",
          "Financials",
          "Package Benefits",
          "Booth Details",
          "Attachments",
        ].map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={tab === t ? "selected" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <form className="detail-form" onSubmit={save}>
        <div className="detail-body" role="tabpanel">
          {tab === "Overview" && (
            <>
              <div className="section-title">
                <h3>Sponsor Information</h3>
                <p>The foundation of this partnership.</p>
              </div>
              <Field label="Sponsor Name">
                <input
                  required
                  maxLength={200}
                  value={draft.name}
                  onChange={(e) => set("name", e.target.value)}
                  disabled={!editable}
                  placeholder="Enter sponsor organization name"
                />
              </Field>
              <div className="form-grid">
                <Field
                  label="Sponsorship Package"
                  hint={
                    "Default benefits are copied when a package is selected. Existing benefits are kept unless you confirm replacement." +
                    (selectedPackage?.referenceValue !== undefined
                      ? ` Package reference value: SAR ${money(selectedPackage.referenceValue)}. Enter the agreed amount in Financials.`
                      : "")
                  }
                >
                  <select
                    value={draft.packageId}
                    disabled={!editable}
                    onChange={(e) => {
                      const pkg = packages.find((p) => p.id === e.target.value);
                      let benefits = draft.benefits;
                      if (
                        pkg &&
                        (!benefits.length ||
                          window.confirm(
                            "Replace this sponsor’s existing benefits with the selected package’s defaults?",
                          ))
                      )
                        benefits = pkg.benefits.map((title, i) => ({
                          id: crypto.randomUUID(),
                          title,
                          titleAr: pkg.benefitsAr?.[i] || "",
                          completed: false,
                        }));
                      setDraft((d) => ({
                        ...d,
                        packageId: pkg?.id || "",
                        packageName: pkg?.name || "",
                        benefits,
                      }));
                    }}
                  >
                    <option value="">Select a package</option>
                    {packages.map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="field">
                  <span>Sponsor Logo</span>
                  <div className="logo-upload">
                    <SponsorLogoDisplay
                      sponsorName={draft.name}
                      logo={displayedLogo}
                      savedBackground={draft.logoBackground}
                      changeBackground={
                        editable
                          ? (background) => {
                              if (background !== (draft.logoBackground ?? "light"))
                                set("logoBackground", background);
                            }
                          : undefined
                      }
                      pending={Boolean(pendingLogo)}
                      busy={busy}
                      choose={
                        editable ? () => logoInput.current?.click() : undefined
                      }
                      preview={setPreview}
                    />
                    {pendingLogo && (
                      <span className="sponsor-logo-filename">
                        {pendingLogo.name}
                      </span>
                    )}
                    {editable && (
                      <input
                        ref={logoInput}
                        className="file-input"
                        type="file"
                        tabIndex={-1}
                        aria-label="Sponsor logo file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={busy}
                        onChange={(e) => {
                          selectLogo(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    )}
                    {pendingLogo && editable ? (
                      <IconButton
                        icon={X}
                        label="Remove selected logo"
                        onClick={() => setPendingLogo(null)}
                        disabled={busy}
                      />
                    ) : (
                      logo &&
                      editable && (
                        <IconButton
                          icon={Trash2}
                          label="Delete sponsor logo"
                          onClick={() => removeAttachment(logo)}
                          disabled={busy || dirty}
                        />
                      )
                    )}
                  </div>
                  <small>
                    {pendingLogo
                      ? "Logo selected. Save the sponsor to upload it."
                      : editable
                        ? "PNG, JPEG or WebP · Up to 10 MB. Choose a logo, then save the sponsor."
                        : "PNG, JPEG or WebP · Up to 10 MB"}
                  </small>
                </div>
              </div>
              <div className="section-title separated">
                <h3>Approval & Purchase Order</h3>
                <p>Each status is managed independently.</p>
              </div>
              <div className="form-grid">
                <Field label="Approval Status">
                  <select
                    value={draft.approval}
                    disabled={!editable}
                    onChange={(e) =>
                      set("approval", e.target.value as Sponsor["approval"])
                    }
                  >
                    {["Not Approved", "In Progress", "Approved"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Approval Date">
                  <input
                    type="date"
                    value={draft.approvalDate}
                    disabled={!editable}
                    onChange={(e) => set("approvalDate", e.target.value)}
                  />
                </Field>
                <Field label="Purchase Order Issued">
                  <select
                    value={draft.poIssued ? "yes" : "no"}
                    disabled={!editable}
                    onChange={(e) => set("poIssued", e.target.value === "yes")}
                  >
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </select>
                </Field>
                <Field label="Purchase Order Number">
                  <input
                    value={draft.poNumber}
                    disabled={!editable}
                    onChange={(e) => set("poNumber", e.target.value)}
                    maxLength={100}
                    placeholder="Enter purchase order number"
                  />
                </Field>
                <Field label="Purchase Order Date">
                  <input
                    type="date"
                    value={draft.poDate}
                    disabled={!editable}
                    onChange={(e) => set("poDate", e.target.value)}
                  />
                </Field>
              </div>
              <Field label="Arabic Notes">
                <textarea
                  value={draft.notesAr || ""}
                  dir="rtl"
                  lang="ar"
                  disabled={!editable}
                  rows={4}
                  maxLength={3000}
                  onChange={(e) => set("notesAr", e.target.value)}
                  placeholder="Optional notes in Arabic"
                />
              </Field>
              <Field label="Notes">
                <textarea
                  value={draft.notes}
                  disabled={!editable}
                  rows={3}
                  maxLength={3000}
                  onChange={(e) => set("notes", e.target.value)}
                  placeholder="Optional internal notes"
                />
              </Field>
            </>
          )}
          {tab === "Contact Details" && (
            <>
              <div className="section-title">
                <h3>Contact Details</h3>
                <p>Keep the right people within reach.</p>
              </div>
              <Field label="Contact Person">
                <input
                  value={draft.contact}
                  disabled={!editable}
                  maxLength={100}
                  onChange={(e) => set("contact", e.target.value)}
                  placeholder="Enter contact person’s name"
                />
              </Field>
              <Field
                label="Mobile Number"
                hint="Include the country code, with no spaces. For example: +966501234567."
              >
                <input
                  type="tel"
                  value={draft.mobile}
                  disabled={!editable}
                  pattern="\+[1-9][0-9]{6,14}"
                  onChange={(e) => set("mobile", e.target.value)}
                  placeholder="+CountryCodeNumber"
                />
              </Field>
              {draft.mobile && (
                <div className="contact-actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => void copy(draft.mobile)}
                  >
                    <Copy size={16} />
                    Copy number
                  </button>
                  <a className="secondary" href={"tel:" + draft.mobile}>
                    <Phone size={16} />
                    Call
                  </a>
                  <a
                    className="secondary"
                    href={"https://wa.me/" + draft.mobile.replace(/\D/g, "")}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle size={16} />
                    Open WhatsApp
                    <ExternalLink size={12} />
                  </a>
                </div>
              )}
              <Field label="Email Address">
                <input
                  type="email"
                  value={draft.email}
                  disabled={!editable}
                  onChange={(e) => set("email", e.target.value)}
                  placeholder="contact@organization.com"
                />
              </Field>
              {draft.email && (
                <div className="contact-actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => void copy(draft.email)}
                  >
                    <Copy size={16} />
                    Copy email
                  </button>
                  <a className="secondary" href={"mailto:" + draft.email}>
                    <Mail size={16} />
                    Open email app
                  </a>
                </div>
              )}
              <div className="info-note">
                <ShieldCheck size={18} />
                <span>
                  Contact actions open your chosen app. No messages are sent
                  automatically.
                </span>
              </div>
            </>
          )}
          {tab === "Financials" && (
            <>
              <div className="section-title">
                <h3>Financial Overview</h3>
                <p>Currency: SAR · Values are tracked to two decimal places.</p>
              </div>
              <Field
                label="Total Sponsorship Value"
                hint={
                  selectedPackage?.referenceValue !== undefined
                    ? `Package reference value: SAR ${money(selectedPackage.referenceValue)}. Enter the agreed sponsorship amount.`
                    : "Enter the agreed sponsorship amount."
                }
              >
                <div className="input-prefix">
                  <span>SAR</span>
                  <input
                    type="number"
                    min="0"
                    max="9999999999"
                    step="0.01"
                    value={draft.value ?? ""}
                    disabled={!editable || draft.value === null}
                    onChange={(e) => set("value", Number(e.target.value))}
                  />
                </div>
              </Field>
              <label className="value-not-determined">
                <input
                  type="checkbox"
                  checked={draft.value === null}
                  disabled={!editable}
                  onChange={(e) => set("value", e.target.checked ? null : 0)}
                />
                Sponsorship value not determined
              </label>
              <Field
                label="Sponsorship Consideration"
                hint="Describe an in-kind contribution or scope that is still being agreed."
              >
                <textarea
                  value={draft.consideration || ""}
                  maxLength={1000}
                  disabled={!editable}
                  onChange={(e) => set("consideration", e.target.value)}
                  rows={2}
                />
              </Field>
              <div className="financial-cards">
                <div>
                  <span>Total Received</span>
                  <strong>
                    <small>SAR</small>
                    {money(paid)}
                  </strong>
                </div>
                <div>
                  <span>Outstanding Balance</span>
                  <strong>
                    {balance !== null && <small>SAR</small>}
                    {money(balance)}
                  </strong>
                </div>
              </div>
              <div className="section-title separated">
                <h3>
                  Payments Received{" "}
                  <span className="count-pill">{draft.payments.length}</span>
                </h3>
                <p>Record each received payment with its amount and date.</p>
              </div>
              {draft.payments.length ? (
                <div className="payment-list">
                  {draft.payments.map((p) => (
                    <div className="payment-row" key={p.id}>
                      <div className="payment-icon">
                        <CreditCard size={20} />
                      </div>
                      <div>
                        <strong>SAR {money(p.amount)}</strong>
                        <span>
                          {day(p.date)}
                          {p.note ? " · " + p.note : ""}
                        </span>
                      </div>
                      {editable && (
                        <IconButton
                          icon={Pencil}
                          label="Edit payment"
                          onClick={() => {
                            setEditingPayment(p.id);
                            setPayment({
                              amount: String(p.amount),
                              date: p.date,
                              note: p.note,
                            });
                          }}
                        />
                      )}
                      {editable && (
                        <IconButton
                          icon={Trash2}
                          label="Remove payment"
                          onClick={() => {
                            if (
                              window.confirm(
                                "Remove this payment? Save Changes to confirm the update.",
                              )
                            ) {
                              set(
                                "payments",
                                draft.payments.filter((x) => x.id !== p.id),
                              );
                              if (editingPayment === p.id) {
                                setEditingPayment(null);
                                setPayment({ amount: "", date: "", note: "" });
                              }
                            }
                          }}
                        />
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="quiet-empty">No payments recorded.</div>
              )}
              {editable && (
                <div className="add-payment">
                  <div className="form-grid">
                    <Field label="Payment Amount">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={payment.amount}
                        onChange={(e) =>
                          setPayment((p) => ({ ...p, amount: e.target.value }))
                        }
                        placeholder="0.00"
                      />
                    </Field>
                    <Field label="Payment Date">
                      <input
                        type="date"
                        value={payment.date}
                        onChange={(e) =>
                          setPayment((p) => ({ ...p, date: e.target.value }))
                        }
                      />
                    </Field>
                  </div>
                  <Field label="Payment Note">
                    <input
                      value={payment.note}
                      maxLength={300}
                      onChange={(e) =>
                        setPayment((p) => ({ ...p, note: e.target.value }))
                      }
                      placeholder="Optional payment reference"
                    />
                  </Field>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      const n = Number(payment.amount);
                      if (
                        !Number.isFinite(n) ||
                        n <= 0 ||
                        n > 9999999999 ||
                        !payment.date ||
                        Math.abs(n * 100 - Math.round(n * 100)) > 0.0001
                      ) {
                        notify(
                          "Enter a valid payment amount with up to two decimal places and a payment date.",
                          true,
                        );
                        return;
                      }
                      const record = {
                        id: editingPayment || crypto.randomUUID(),
                        amount: n,
                        date: payment.date,
                        note: payment.note,
                      };
                      set(
                        "payments",
                        editingPayment
                          ? draft.payments.map((p) =>
                              p.id === editingPayment ? record : p,
                            )
                          : [...draft.payments, record],
                      );
                      setPayment({ amount: "", date: "", note: "" });
                      setEditingPayment(null);
                      notify("Payment updated. Save Changes to keep it.");
                    }}
                  >
                    <Plus size={16} />
                    {editingPayment ? "Save Payment" : "Add Payment"}
                  </button>
                  {editingPayment && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => {
                        setEditingPayment(null);
                        setPayment({ amount: "", date: "", note: "" });
                      }}
                    >
                      Cancel payment edit
                    </button>
                  )}
                </div>
              )}
              <div className="info-note">
                <AlertCircle size={18} />
                <span>
                  Recording a payment does not change approval or purchase order
                  status.
                </span>
              </div>
            </>
          )}
          {tab === "Package Benefits" && (
            <>
              <div className="section-title">
                <h3>Package Benefits</h3>
                <p>Track every commitment, from planned to delivered.</p>
              </div>
              <div className="benefit-summary">
                <span>
                  {draft.benefits.filter((b) => b.completed).length} of{" "}
                  {draft.benefits.length} completed
                </span>
                <div className="progress-track">
                  <div
                    style={{
                      width:
                        (draft.benefits.length
                          ? (draft.benefits.filter((b) => b.completed).length /
                              draft.benefits.length) *
                            100
                          : 0) + "%",
                    }}
                  />
                </div>
              </div>
              {(["Arabic Benefits", "English Benefits"] as const).map(
                (heading) => (
                  <section className="benefit-language-section" key={heading}>
                    <h3>{heading}</h3>
                    {draft.benefits.length ? (
                      <div className="benefit-list">
                        {draft.benefits.map((b) => (
                          <div
                            className={
                              "benefit-row " + (b.completed ? "complete" : "")
                            }
                            key={b.id}
                          >
                            <input
                              type="checkbox"
                              aria-label={
                                heading === "Arabic Benefits"
                                  ? "Mark Arabic translation for " +
                                    b.title +
                                    " complete"
                                  : "Mark " + b.title + " complete"
                              }
                              checked={b.completed}
                              disabled={!editable}
                              onChange={(e) =>
                                set(
                                  "benefits",
                                  draft.benefits.map((x) =>
                                    x.id === b.id
                                      ? { ...x, completed: e.target.checked }
                                      : x,
                                  ),
                                )
                              }
                            />
                            <input
                              aria-label={
                                heading === "Arabic Benefits"
                                  ? "Arabic benefit description"
                                  : "Benefit description"
                              }
                              value={
                                heading === "Arabic Benefits"
                                  ? b.titleAr || ""
                                  : b.title
                              }
                              lang={heading === "Arabic Benefits" ? "ar" : "en"}
                              dir={
                                heading === "Arabic Benefits" ? "rtl" : "ltr"
                              }
                              placeholder={
                                heading === "Arabic Benefits"
                                  ? "Add the Arabic translation"
                                  : "Describe the benefit"
                              }
                              maxLength={300}
                              disabled={!editable}
                              onChange={(e) =>
                                set(
                                  "benefits",
                                  draft.benefits.map((x) =>
                                    x.id === b.id
                                      ? {
                                          ...x,
                                          [heading === "Arabic Benefits"
                                            ? "titleAr"
                                            : "title"]: e.target.value,
                                        }
                                      : x,
                                  ),
                                )
                              }
                            />
                            <span className="benefit-status">
                              {b.completed ? "Completed" : "Pending"}
                            </span>
                            {editable && heading === "English Benefits" && (
                              <IconButton
                                icon={Trash2}
                                label="Remove benefit"
                                onClick={() =>
                                  set(
                                    "benefits",
                                    draft.benefits.filter((x) => x.id !== b.id),
                                  )
                                }
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="quiet-empty">
                        No package benefits added.
                      </div>
                    )}
                  </section>
                ),
              )}
              {editable && (
                <div className="inline-add">
                  <input
                    aria-label="New benefit"
                    value={benefit}
                    maxLength={300}
                    onChange={(e) => setBenefit(e.target.value)}
                    placeholder="Describe a package benefit"
                  />
                  <input
                    aria-label="New Arabic benefit"
                    lang="ar"
                    dir="rtl"
                    value={benefitAr}
                    maxLength={300}
                    onChange={(e) => setBenefitAr(e.target.value)}
                    placeholder="Arabic translation"
                  />
                  <button
                    type="button"
                    className="secondary"
                    disabled={!benefit.trim()}
                    onClick={() => {
                      set("benefits", [
                        ...draft.benefits,
                        {
                          id: crypto.randomUUID(),
                          title: benefit.trim(),
                          titleAr: benefitAr.trim(),
                          completed: false,
                        },
                      ]);
                      setBenefit("");
                      setBenefitAr("");
                    }}
                  >
                    <Plus size={16} />
                    Add Benefit
                  </button>
                </div>
              )}
              <div className="info-note">
                <Layers3 size={18} />
                <span>
                  These benefits belong to this sponsor. Editing package
                  defaults does not overwrite existing commitments. English and
                  Arabic descriptions share the same completion status.
                </span>
              </div>
            </>
          )}
          {tab === "Booth Details" && (
            <>
              <div className="section-title">
                <h3>Booth Details</h3>
                <p>
                  Record the booth dimensions, location and design for this
                  sponsor.
                </p>
              </div>
              <Field
                label="Booth Size"
                hint="Enter dimensions with their unit, for example 6 × 4 m."
              >
                <input
                  value={draft.boothSize ?? ""}
                  maxLength={200}
                  disabled={!editable}
                  onChange={(e) => set("boothSize", e.target.value)}
                  placeholder="e.g. 6 × 4 m"
                />
              </Field>
              <Field
                label="Booth Location"
                hint="Add the hall, zone or booth number, then attach the location image below."
              >
                <input
                  value={draft.boothLocation ?? ""}
                  maxLength={500}
                  disabled={!editable}
                  onChange={(e) => set("boothLocation", e.target.value)}
                  placeholder="Enter the booth location"
                />
              </Field>
              {editable && (
                <div className="info-note">
                  <AlertCircle size={18} />
                  <span>
                    Choose location and design files, then use{" "}
                    {draft.id ? "Save Changes" : "Create Sponsor"} to save them
                    with this sponsor.
                    {draft.id &&
                      unsaved &&
                      " Save Changes before replacing or deleting saved attachments."}
                  </span>
                </div>
              )}
              <p className="booth-file-hint">
                PNG, JPEG, WebP and PDF · Up to 10 MB per file
              </p>
              {(["booth-location", "booth-design"] as const).map(
                renderDocumentSection,
              )}
            </>
          )}
          {tab === "Attachments" && (
            <>
              <div className="section-title">
                <h3>Documents & Attachments</h3>
                <p>
                  PNG, JPEG, WebP and PDF · 10 MB per file · Up to 10 files per
                  upload · DOCX is also supported for contracts
                </p>
              </div>
              {editable && (
                <div className="info-note">
                  <AlertCircle size={18} />
                  <span>
                    Choose files in any section, then use{" "}
                    {draft.id ? "Save Changes" : "Create Sponsor"} to save them
                    with this sponsor.
                    {draft.id &&
                      unsaved &&
                      " Save Changes before replacing or deleting saved attachments."}
                  </span>
                </div>
              )}
              {(
                ["quotation", "contract", "approval", "purchase-order"] as const
              ).map(renderDocumentSection)}
            </>
          )}
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
        </div>
        <div className="detail-footer">
          <div>
            <span>Last Updated</span>
            <strong>
              {timestamp(draft.updatedAt)}
              {draft.updatedAt ? " · Riyadh" : ""}
            </strong>
            {unsaved && <small className="unsaved">Unsaved changes</small>}
          </div>
          <div className="detail-footer-actions">
            {editable && draft.id && (
              <button
                type="button"
                className="danger-text"
                disabled={busy}
                onClick={async () => {
                  if (
                    !window.confirm(
                      "Delete this sponsor and all its attachments? This cannot be undone.",
                    )
                  )
                    return;
                  setBusy(true);
                  try {
                    await api("/sponsors/" + draft.id, "DELETE");
                    await changed();
                    notify("Sponsor deleted.");
                    close();
                  } catch (e) {
                    notify((e as Error).message, true);
                    setBusy(false);
                  }
                }}
              >
                <Trash2 size={16} />
                <span>Delete</span>
              </button>
            )}
            <button
              type="button"
              className="secondary"
              onClick={closePanel}
              disabled={busy}
            >
              {editable ? "Cancel" : "Close"}
            </button>
            {editable && (
              <button
                className="primary"
                disabled={busy || (!unsaved && !!draft.id)}
              >
                {busy ? (
                  <LoaderCircle size={16} className="spin" />
                ) : (
                  <Check size={16} />
                )}
                <span>{draft.id ? "Save Changes" : "Create Sponsor"}</span>
              </button>
            )}
          </div>
        </div>
      </form>
      {preview && (
        <Preview
          attachment={preview}
          logoBackground={draft.logoBackground}
          close={() => setPreview(null)}
        />
      )}
    </Modal>
  );
}
function Preview({
  attachment,
  close,
  logoBackground = "light",
}: {
  attachment: Attachment;
  close: () => void;
  logoBackground?: LogoBackground;
}) {
  const [zoom, setZoom] = useState(1);
  const [background, setBackground] = useState(logoBackground);
  const isLogo = attachment.kind === "logo";
  return (
    <div
      className={"preview-overlay" + (isLogo ? " logo-preview" : "")}
      role="dialog"
      aria-modal="true"
      aria-label={"Preview " + attachment.name}
    >
      <div className="preview-toolbar">
        <strong>{attachment.name}</strong>
        <div>
          {isLogo && (
            <LogoBackgroundControls
              background={background}
              change={setBackground}
            />
          )}
          {attachment.mime.startsWith("image/") && (
            <>
              <IconButton
                icon={ZoomOut}
                label="Zoom out"
                onClick={() => setZoom((v) => Math.max(0.5, v - 0.25))}
              />
              <span>{Math.round(zoom * 100)}%</span>
              <IconButton
                icon={ZoomIn}
                label="Zoom in"
                onClick={() => setZoom((v) => Math.min(4, v + 0.25))}
              />
            </>
          )}
          <a
            className="icon-button"
            href={attachmentUrl(attachment, true)}
            aria-label="Download attachment"
            download={
              attachment.url?.startsWith("blob:") ? attachment.name : undefined
            }
          >
            <Download size={18} />
          </a>
          <IconButton icon={X} label="Close preview" onClick={close} />
        </div>
      </div>
      <div
        className={
          "preview-body" + (isLogo ? " logo-background-" + background : "")
        }
      >
        {attachment.mime.startsWith("image/") ? (
          <img
            src={attachmentUrl(attachment)}
            alt={attachment.name}
            style={{ width: zoom * 100 + "%", maxWidth: "none" }}
          />
        ) : attachment.mime === docxMime ? (
          <div className="word-document-preview">
            <FileText size={48} />
            <h3>Word contract</h3>
            <p>
              Download the original DOCX file to open it in Microsoft Word or a
              compatible document viewer.
            </p>
            <a
              className="primary"
              href={attachmentUrl(attachment, true)}
              download={
                attachment.url?.startsWith("blob:")
                  ? attachment.name
                  : undefined
              }
            >
              <Download size={18} /> Download original DOCX
            </a>
          </div>
        ) : (
          <iframe src={attachmentUrl(attachment)} title={attachment.name} />
        )}
      </div>
      <p className="preview-caption">
        If your browser cannot display this file, use Download to open it in
        your preferred viewer.
      </p>
    </div>
  );
}

function Packages({
  packages,
  editable,
  refresh,
  notify,
}: {
  packages: Package[];
  editable: boolean;
  refresh: () => Promise<void>;
  notify: (m: string, e?: boolean) => void;
}) {
  const [active, setActive] = useState<Package | null>(null),
    [benefit, setBenefit] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [benefitAr, setBenefitAr] = useState("");
  const [search, setSearch] = useState(""),
    [sort, setSort] = useState("name"),
    [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const query = search.trim().normalize("NFKC").toLocaleLowerCase();
  const byName = (a: Package, b: Package) =>
    a.name.localeCompare(b.name, "en", { sensitivity: "base", numeric: true });
  const visiblePackages = packages
    .filter((p) =>
      [p.name, ...p.benefits, ...(p.benefitsAr || [])].some((text) =>
        text.normalize("NFKC").toLocaleLowerCase().includes(query),
      ),
    )
    .sort((a, b) => {
      if (sort === "name") return byName(a, b);
      if (a.referenceValue === undefined)
        return b.referenceValue === undefined ? byName(a, b) : 1;
      if (b.referenceValue === undefined) return -1;
      const difference = a.referenceValue - b.referenceValue;
      return (sort === "value-desc" ? -difference : difference) || byName(a, b);
    });
  const addPackage = () => {
    setActive({ id: "", name: "", benefits: [] });
    setBenefit("");
    setBenefitAr("");
    setError("");
  };
  return (
    <div className="packages-workspace">
      <div className="heading-row">
        <div>
          <div className="eyebrow">
            <span className="tiny-line" />
            PARTNERSHIP STRUCTURE
          </div>
          <h1>Package Catalogue</h1>
          <p>
            Compare reference values and explore each partnership's benefits.
          </p>
        </div>
        {editable && (
          <button className="primary" onClick={addPackage}>
            <Plus size={17} />
            Add Package
          </button>
        )}
      </div>
      <div className="info-note">
        <Layers3 size={18} />
        <span>
          Package defaults are copied to a sponsor when selected. Existing
          sponsor benefits remain independent.
        </span>
      </div>
      {packages.length > 0 && (
        <>
          <div className="packages-toolbar">
            <div className="search-field">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search packages"
                placeholder="Search package names or benefits"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && visiblePackages.length > 0 && (
                <IconButton
                  icon={X}
                  label="Clear search"
                  onClick={() => setSearch("")}
                />
              )}
            </div>
            <label className="package-sort">
              <span>Sort packages</span>
              <select
                aria-label="Sort packages"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="name">Package name (A–Z)</option>
                <option value="value-asc">Reference value (low to high)</option>
                <option value="value-desc">
                  Reference value (high to low)
                </option>
              </select>
            </label>
          </div>
          <p className="package-results" role="status">
            {visiblePackages.length} of {packages.length} packages
          </p>
        </>
      )}
      {packages.length ? (
        visiblePackages.length ? (
          <div className="package-grid">
            {visiblePackages.map((p) => {
              const open = Boolean(expanded[p.id]);
              const shownBenefits = p.benefits.slice(0, open ? undefined : 3);
              return (
                <article className="package-card" key={p.id}>
                  <div className="package-card-top">
                    <div className="empty-icon">
                      <Layers3 size={25} />
                    </div>
                    {editable && (
                      <div className="package-card-actions">
                        <button
                          className="text-button"
                          onClick={() => {
                            setActive(structuredClone(p));
                            setBenefit("");
                            setBenefitAr("");
                            setError("");
                          }}
                        >
                          <Pencil size={14} />
                          Edit Package
                        </button>
                        <IconButton
                          icon={Trash2}
                          label={"Delete " + p.name}
                          onClick={async () => {
                            if (
                              !window.confirm(
                                "Delete the " + p.name + " package?",
                              )
                            )
                              return;
                            try {
                              await api("/packages/" + p.id, "DELETE");
                              await refresh();
                              notify("Package deleted.");
                            } catch (e) {
                              notify((e as Error).message, true);
                            }
                          }}
                        />
                      </div>
                    )}
                  </div>
                  <h2>{p.name}</h2>
                  <div className="package-value-row">
                    <div className="package-price">
                      <span>Reference Value · SAR</span>
                      <strong
                        className={
                          p.referenceValue === undefined
                            ? "package-value-missing"
                            : ""
                        }
                      >
                        {p.referenceValue === undefined
                          ? "Not provided"
                          : money(p.referenceValue)}
                      </strong>
                    </div>
                    <span className="package-benefit-count">
                      <Layers3 size={14} aria-hidden="true" />
                      {p.benefits.length}{" "}
                      {p.benefits.length === 1 ? "benefit" : "benefits"}
                    </span>
                  </div>
                  <div
                    className="package-benefit-columns"
                    id={"package-benefits-" + p.id}
                  >
                    <section className="package-benefit-language">
                      <h3>Arabic Benefits</h3>
                      <ul>
                        {shownBenefits.map((b, i) => {
                          const translated = p.benefitsAr?.[i];
                          const hasTranslation = Boolean(translated?.trim());
                          return (
                            <li
                              className="package-benefit-row"
                              style={{ gridRow: i + 2 }}
                              key={i}
                            >
                              <span
                                className="package-benefit-number"
                                aria-hidden="true"
                              >
                                {i + 1}
                              </span>
                              <span
                                className="package-benefit-copy"
                                lang={hasTranslation ? "ar" : "en"}
                                dir={hasTranslation ? "rtl" : "ltr"}
                              >
                                <span
                                  className="package-benefit-text"
                                  lang={hasTranslation ? "ar" : "en"}
                                  dir={hasTranslation ? "rtl" : "ltr"}
                                >
                                  {hasTranslation ? translated : b}
                                </span>
                                {!hasTranslation && (
                                  <small>
                                    Arabic translation not provided.
                                  </small>
                                )}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                    <section className="package-benefit-language">
                      <h3>English Benefits</h3>
                      <ul>
                        {shownBenefits.map((b, i) => (
                          <li
                            className="package-benefit-row"
                            style={{ gridRow: i + 2 }}
                            key={i}
                          >
                            <span
                              className="package-benefit-number"
                              aria-hidden="true"
                            >
                              {i + 1}
                            </span>
                            <span className="package-benefit-copy">
                              <span
                                className="package-benefit-text"
                                lang="en"
                                dir="ltr"
                              >
                                {b}
                              </span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  </div>
                  {!p.benefits.length && (
                    <p className="muted">No default benefits defined.</p>
                  )}
                  {p.benefits.length > 3 && (
                    <div className="package-expand-row">
                      <span>
                        {open
                          ? `All ${p.benefits.length} benefits`
                          : `Showing 3 of ${p.benefits.length} benefits`}
                      </span>
                      <button
                        type="button"
                        className="text-button package-expand"
                        aria-expanded={open}
                        aria-controls={"package-benefits-" + p.id}
                        onClick={() =>
                          setExpanded({ ...expanded, [p.id]: !open })
                        }
                      >
                        {open ? "Show fewer benefits" : "Show all benefits"}
                        <ChevronDown size={16} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <section className="table-section package-search-empty">
            <Empty
              icon={Search}
              title="No matching packages"
              text="Try another package name or benefit."
              action={
                <button className="secondary" onClick={() => setSearch("")}>
                  Clear search
                </button>
              }
            />
          </section>
        )
      ) : (
        <section className="table-section">
          <Empty
            icon={Layers3}
            title="Shape your sponsorship offering"
            text="Add the packages offered by the forum and define their benefits."
            action={
              editable ? (
                <button className="primary" onClick={addPackage}>
                  <Plus size={17} />
                  Add Package
                </button>
              ) : undefined
            }
          />
        </section>
      )}
      {active && (
        <Modal
          title={active.id ? "Edit Package" : "Add Package"}
          className="package-editor-modal"
          onClose={() => {
            if (!busy) setActive(null);
          }}
        >
          <form
            className="settings-form package-editor-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              try {
                await api(
                  active.id ? "/packages/" + active.id : "/packages",
                  active.id ? "PUT" : "POST",
                  active,
                );
                await refresh();
                setSearch("");
                setActive(null);
                notify("Package saved successfully.");
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Field label="Package Name">
              <input
                required
                maxLength={100}
                value={active.name}
                onChange={(e) => setActive({ ...active, name: e.target.value })}
              />
            </Field>
            <Field
              label="Package Reference Value"
              hint="Currency: SAR. Enter the agreed amount separately for each sponsor."
            >
              <div className="input-prefix">
                <span>SAR</span>
                <input
                  type="number"
                  min="0"
                  max="9999999999"
                  step="0.01"
                  value={active.referenceValue ?? ""}
                  placeholder="Optional catalogue price"
                  onChange={(e) =>
                    setActive({
                      ...active,
                      referenceValue:
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                />
              </div>
            </Field>
            <div className="section-title">
              <h3>Default Benefits</h3>
              <p>Keep each English benefit with its Arabic translation.</p>
            </div>
            {active.benefits.map((b, i) => (
              <div className="package-editor-benefit" key={i}>
                <div className="package-editor-benefit-heading">
                  <span>Benefit {i + 1}</span>
                  <IconButton
                    icon={Trash2}
                    label="Remove default benefit"
                    onClick={() =>
                      setActive({
                        ...active,
                        benefits: active.benefits.filter((_, j) => j !== i),
                        benefitsAr: active.benefits
                          .map((_, j) => active.benefitsAr?.[j] || "")
                          .filter((_, j) => j !== i),
                      })
                    }
                  />
                </div>
                <div className="package-editor-languages">
                  <label>
                    <span>English Benefit</span>
                    <textarea
                      aria-label={"Default benefit " + (i + 1)}
                      lang="en"
                      dir="ltr"
                      rows={3}
                      required
                      maxLength={300}
                      value={b}
                      onChange={(e) =>
                        setActive({
                          ...active,
                          benefits: active.benefits.map((v, j) =>
                            i === j ? e.target.value : v,
                          ),
                        })
                      }
                    />
                  </label>
                  <label>
                    <span>Arabic Benefit</span>
                    <textarea
                      aria-label={"Arabic default benefit " + (i + 1)}
                      lang="ar"
                      dir="rtl"
                      rows={3}
                      maxLength={300}
                      placeholder="Arabic translation"
                      value={active.benefitsAr?.[i] || ""}
                      onChange={(e) =>
                        setActive({
                          ...active,
                          benefitsAr: active.benefits.map((_, j) =>
                            i === j
                              ? e.target.value
                              : active.benefitsAr?.[j] || "",
                          ),
                        })
                      }
                    />
                  </label>
                </div>
              </div>
            ))}
            <div className="package-editor-benefit package-editor-new">
              <div className="package-editor-benefit-heading">
                <span>New Benefit</span>
              </div>
              <div className="package-editor-languages">
                <label>
                  <span>English Benefit</span>
                  <textarea
                    aria-label="New default benefit"
                    lang="en"
                    dir="ltr"
                    rows={3}
                    value={benefit}
                    maxLength={300}
                    onChange={(e) => setBenefit(e.target.value)}
                    placeholder="Describe a default benefit"
                  />
                </label>
                <label>
                  <span>Arabic Benefit</span>
                  <textarea
                    aria-label="New Arabic default benefit"
                    lang="ar"
                    dir="rtl"
                    rows={3}
                    value={benefitAr}
                    maxLength={300}
                    onChange={(e) => setBenefitAr(e.target.value)}
                    placeholder="Arabic translation"
                  />
                </label>
              </div>
              <button
                type="button"
                className="secondary"
                disabled={!benefit.trim()}
                onClick={() => {
                  setActive({
                    ...active,
                    benefits: [...active.benefits, benefit.trim()],
                    benefitsAr: [
                      ...active.benefits.map(
                        (_, i) => active.benefitsAr?.[i] || "",
                      ),
                      benefitAr.trim(),
                    ],
                  });
                  setBenefit("");
                  setBenefitAr("");
                }}
              >
                <Plus size={16} />
                Add
              </button>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setActive(null)}
                disabled={busy}
              >
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                {busy ? (
                  <LoaderCircle className="spin" size={16} />
                ) : (
                  <Check size={16} />
                )}
                Save Package
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
function Team({
  current,
  notify,
}: {
  current: User;
  notify: (m: string, e?: boolean) => void;
}) {
  const [users, setUsers] = useState<User[]>([]),
    [add, setAdd] = useState(false),
    [edit, setEdit] = useState<User | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [search, setSearch] = useState(""),
    [listLoading, setListLoading] = useState(true),
    [listError, setListError] = useState("");
  const loadVersion = useRef(0);
  const load = async () => {
    const version = ++loadVersion.current;
    setListLoading(true);
    setListError("");
    try {
      const members = await api<User[]>("/users");
      if (version === loadVersion.current) setUsers(members);
    } catch (e) {
      if (version === loadVersion.current) setListError((e as Error).message);
      throw e;
    } finally {
      if (version === loadVersion.current) setListLoading(false);
    }
  };
  useEffect(() => {
    void load().catch(() => {});
    return () => {
      loadVersion.current++;
    };
  }, []);
  const query = search.trim().normalize("NFKC").toLocaleLowerCase();
  const visibleUsers = users.filter((u) =>
    [u.name, u.email].some((text) =>
      text.normalize("NFKC").toLocaleLowerCase().includes(query),
    ),
  );
  return (
    <div className="team-workspace">
      <div className="heading-row">
        <div>
          <div className="eyebrow">
            <span className="tiny-line" />
            SHARED RESPONSIBILITY
          </div>
          <h1>Team & Access</h1>
          <p>Give each member the right level of access.</p>
        </div>
        <div className="team-heading-actions">
          <button
            className="secondary"
            disabled={listLoading || busy}
            onClick={() => void load().catch(() => {})}
          >
            <RefreshCw size={16} className={listLoading ? "spin" : ""} />
            Refresh Members
          </button>
          <button
            className="primary"
            onClick={() => {
              setAdd(true);
              setError("");
            }}
          >
            <Plus size={17} />
            Add Team Member
          </button>
        </div>
      </div>
      <div className="roles-grid">
        {[
          {
            title: "Administrator",
            text: "Manage sponsors, packages, branding, and team access.",
            icon: ShieldCheck,
          },
          {
            title: "Editor",
            text: "Create and edit sponsor records, files, and packages.",
            icon: Handshake,
          },
          {
            title: "Viewer",
            text: "View sponsor records, download files, and export reports.",
            icon: Eye,
          },
        ].map((r) => (
          <div className="role-card" key={r.title}>
            <r.icon size={23} />
            <h3>{r.title}</h3>
            <p>{r.text}</p>
          </div>
        ))}
      </div>
      <section className="table-section">
        <div className="section-heading">
          <h2>
            Workspace Members{" "}
            <span className="count-pill">
              {listLoading && !users.length ? "…" : users.length}
            </span>
          </h2>
        </div>
        <div className="team-member-toolbar">
          <div className="search-field team-member-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search team members"
              placeholder="Search by name or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <IconButton
                icon={X}
                label="Clear member search"
                onClick={() => setSearch("")}
              />
            )}
          </div>
          <p className="team-member-results" role="status">
            {listLoading
              ? "Loading team members…"
              : `${visibleUsers.length} of ${users.length} members`}
          </p>
        </div>
        {listError && (
          <div className="inline-alert team-load-error" role="alert">
            <AlertCircle size={17} />
            <span>{listError} Use Refresh Members to try again.</span>
          </div>
        )}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Member</th>
                <th>Email Address</th>
                <th>Role</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visibleUsers.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name}</strong>
                    {u.id === current.id && (
                      <small className="you-label">You</small>
                    )}
                  </td>
                  <td>{u.email}</td>
                  <td>
                    {u.role === "admin"
                      ? "Administrator"
                      : u.role === "editor"
                        ? "Editor"
                        : "Viewer"}
                  </td>
                  <td>
                    <Badge status={u.active ? "Active" : "Inactive"} />
                  </td>
                  <td>
                    <button
                      className="text-button"
                      onClick={() => {
                        setEdit(u);
                        setError("");
                      }}
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!listLoading && !listError && !visibleUsers.length && (
          <p className="team-members-empty" role="status">
            {query ? "No matching team members." : "No team members found."}
          </p>
        )}
      </section>
      {(add || edit) && (
        <Modal
          title={edit ? "Manage Team Member" : "Add Team Member"}
          onClose={() => {
            if (!busy) {
              setAdd(false);
              setEdit(null);
            }
          }}
        >
          <form
            className="settings-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              const input = Object.fromEntries(new FormData(e.currentTarget));
              try {
                if (edit) {
                  const body = {
                    role: input.role,
                    active: input.active === "yes",
                    ...(input.password ? { password: input.password } : {}),
                  };
                  await api("/users/" + edit.id, "PATCH", body);
                  setUsers((members) =>
                    members.map((member) =>
                      member.id === edit.id
                        ? {
                            ...member,
                            role: input.role as User["role"],
                            active: body.active,
                          }
                        : member,
                    ),
                  );
                } else {
                  const member = await api<User>("/users", "POST", input);
                  setUsers((members) => [...members, member]);
                }
                setAdd(false);
                setEdit(null);
                setSearch("");
                notify("Team access saved.");
                try {
                  await load();
                } catch {
                  notify(
                    "Team access was saved, but the list could not be refreshed. Use Refresh Members to retry.",
                    true,
                  );
                }
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {edit ? (
              <div className="member-heading">
                <strong>{edit.name}</strong>
                <span>{edit.email}</span>
              </div>
            ) : (
              <>
                <Field label="Full Name">
                  <input name="name" required maxLength={100} />
                </Field>
                <Field label="Email Address">
                  <input name="email" type="email" required />
                </Field>
              </>
            )}
            <Field label="Role">
              <select name="role" defaultValue={edit?.role || "viewer"}>
                <option value="viewer">Viewer</option>
                <option value="editor">Editor</option>
                <option value="admin">Administrator</option>
              </select>
            </Field>
            {edit && (
              <Field label="Account Status">
                <select name="active" defaultValue={edit.active ? "yes" : "no"}>
                  <option value="yes">Active</option>
                  <option value="no">Inactive</option>
                </select>
              </Field>
            )}
            <Field
              label={edit ? "Reset Password (optional)" : "Password"}
              hint="At least 12 characters. Share passwords through a secure channel."
            >
              <input
                name="password"
                type="password"
                required={!edit}
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
              />
            </Field>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setAdd(false);
                  setEdit(null);
                }}
                disabled={busy}
              >
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                <Check size={16} />
                Save Access
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
function BrandSettings({
  brand,
  onChange,
  notify,
}: {
  brand: Brand;
  onChange: (b: Brand) => void;
  notify: (m: string, e?: boolean) => void;
}) {
  const [accent, setAccent] = useState(brand.accent),
    [busy, setBusy] = useState(false);
  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const b = await api<Brand>("/brand/logo", "POST", form);
      onChange({
        ...b,
        logoUrl:
          b.logoUrl + (b.logoUrl?.includes("?") ? "&v=" : "?v=") + Date.now(),
      });
      notify("Official logo saved.");
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="heading-row">
        <div>
          <div className="eyebrow">
            <span className="tiny-line" />
            MAESTRO IDENTITY
          </div>
          <h1>Brand Settings</h1>
          <p>
            Apply verified MAESTRO assets to your shared workspace and reports.
          </p>
        </div>
      </div>
      <div className="info-note">
        <Palette size={20} />
        <span>
          The supplied MAESTRO logo, slide artwork and Poppins typography are
          applied throughout your workspace. Saved brand preferences also apply
          to your exports.
        </span>
      </div>
      <section className="brand-settings table-section">
        <div className="section-title">
          <h3>Official MAESTRO Logo</h3>
          <p>
            The original wordmark from the supplied presentation is included.
            PNG or JPEG replacements are supported in both Excel and PDF
            exports.
          </p>
        </div>
        <div
          className={
            "brand-preview " +
            (brand.logoIsDefault === false ? "custom-logo" : "")
          }
        >
          {brand.logoUrl ? (
            <img src={brand.logoUrl} alt="Official MAESTRO logo" />
          ) : (
            <img src={originalIdentity.logoUrl} alt="Official MAESTRO logo" />
          )}
        </div>
        <div className="contact-actions">
          <label
            className={"secondary upload-label " + (busy ? "disabled" : "")}
          >
            <Upload size={16} />
            {brand.logoUrl ? "Replace Official Logo" : "Upload Official Logo"}
            <input
              className="file-input"
              type="file"
              aria-label="Upload official MAESTRO logo"
              disabled={busy}
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                void upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {brand.logoUrl && brand.logoIsDefault === false && (
            <button
              className="secondary"
              disabled={busy}
              onClick={async () => {
                if (
                  !window.confirm(
                    "Restore the original MAESTRO logo from the supplied presentation?",
                  )
                )
                  return;
                try {
                  onChange(await api<Brand>("/brand/logo", "DELETE"));
                  notify("Original MAESTRO logo restored.");
                } catch (e) {
                  notify((e as Error).message, true);
                }
              }}
            >
              <Trash2 size={16} />
              Restore Original Logo
            </button>
          )}
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              onChange(
                await api<Brand>("/brand", "PUT", {
                  organization: "MAESTRO",
                  accent,
                }),
              );
              notify("Brand settings saved.");
            } catch (e) {
              notify((e as Error).message, true);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="section-title separated">
            <h3>Official Accent Color</h3>
            <p>Enter the verified hexadecimal value from the brand guide.</p>
          </div>
          <div className="color-field">
            <input
              aria-label="Choose accent color"
              type="color"
              value={accent}
              onChange={(e) => setAccent(e.target.value)}
            />
            <Field label="Accent Color (HEX)">
              <input
                required
                value={accent}
                pattern="#[0-9a-fA-F]{6}"
                onChange={(e) => setAccent(e.target.value)}
                placeholder="#000000"
              />
            </Field>
          </div>
          <button className="primary" disabled={busy}>
            <Check size={16} />
            Save Brand Settings
          </button>
        </form>
        <div className="info-note">
          <FileText size={18} />
          <span>
            Reports use the MAESTRO wordmark and Poppins font. Colors and
            PNG/JPEG replacement logos also appear in English Excel and PDF
            reports. WebP replacements are displayed in the website only.
          </span>
        </div>
      </section>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
