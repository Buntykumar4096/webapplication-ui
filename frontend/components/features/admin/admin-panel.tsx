"use client"
import { useEffect, useState, useCallback, type FormEvent } from "react"
import Image from "next/image"
import dynamic from "next/dynamic"
import { label } from "./admin-display"
import { DataTable, RecordDetail } from "./admin-records"
import Link from "next/link"
import { BackButton } from "@/components/shell/back-navigation"
import { Brand } from "@/components/shell/brand"
import { useRouter } from "next/navigation"
import {
  Menu,
  X,
  LogOut,
  Search,
  ChevronLeft,
  ChevronRight,
  Users,
  Home,
  MessageSquare,
  ClipboardList,
  UserRound,
  LayoutDashboard,
  Settings,
} from "lucide-react"
import { NativeSelect } from "@/components/ui/native-select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { adminApi, AdminError, type AdminUser } from "@/lib/admin/admin-api"
import { AdminServiceConfig } from "./admin-service-config"
type Row = Record<string, unknown>
type Page = { items: Row[]; total: number; page: number; size: number }
const modules = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "users", label: "Users", permission: "USERS", icon: Users },
  {
    key: "listings",
    label: "Room Listings",
    permission: "LISTINGS",
    icon: Home,
  },
  {
    key: "reports",
    label: "Reports & Feedback",
    permission: "REPORTS",
    icon: MessageSquare,
  },
  {
    key: "services",
    label: "Services",
    permission: "SERVICES",
    icon: Settings,
  },
  {
    key: "admins",
    label: "Admin Management",
    permission: "SUPER_ADMIN",
    icon: Settings,
  },
  {
    key: "logs",
    label: "Activity Logs",
    permission: "LOGS",
    icon: ClipboardList,
  },
  { key: "profile", label: "My Profile", icon: UserRound },
]
const statuses: Record<string, string[]> = {
  users: ["ACTIVE", "BLOCKED", "PENDING_APPEAL"],
  listings: ["PENDING_REVIEW", "APPROVED", "REJECTED", "UNPUBLISHED"],
  reports: ["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"],
}
const permissions = [
  "USERS",
  "LISTINGS",
  "REPORTS",
  "LOGS",
  "SERVICES",
  "LOCATIONS",
  "PRICING",
  "PACKAGES",
  "PUBLISH_CONFIG",
  "AUDIT",
]
const Profile = dynamic(() => import("./admin-profile"))
export function AdminPanel({ module }: { module: string }) {
  const router = useRouter()
  const [me, setMe] = useState<AdminUser | null>(null),
    [open, setOpen] = useState(false),
    [data, setData] = useState<Page | null>(null),
    [dashboard, setDashboard] = useState<Record<string, unknown> | null>(null),
    [detail, setDetail] = useState<Row | null>(null),
    [selected, setSelected] = useState<Row | null>(null),
    [busy, setBusy] = useState(true),
    [saving, setSaving] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [search, setSearch] = useState(""),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [type, setType] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [page, setPage] = useState(0),
    [revision, setRevision] = useState(0),
    [temporary, setTemporary] = useState("")
  const fail = useCallback(
    (error: unknown) => {
      if (
        error instanceof AdminError &&
        (error.status === 401 || (error.status === 403 && !me))
      )
        router.replace("/admin/login")
      setError(error instanceof Error ? error.message : "Request failed")
    },
    [router, me]
  )
  useEffect(() => {
    adminApi<AdminUser>("/auth/me")
      .then((user) => {
        setMe(user)
        if (user.mustChangePassword && module !== "profile")
          router.replace("/admin/profile")
      })
      .catch(() => router.replace("/admin/login"))
  }, [module, router])
  useEffect(() => {
    if (!me) return
    let active = true
    queueMicrotask(() => {
      if (active) {
        setBusy(true)
        setError("")
      }
    })
    const request =
      module === "dashboard"
        ? adminApi<Record<string, unknown>>("/dashboard")
        : module === "profile" || module === "services"
          ? Promise.resolve(null)
          : adminApi<Page>(
              "/" +
                module +
                "?" +
                new URLSearchParams({
                  search: query,
                  status,
                  page: String(page),
                  size: "20",
                  type,
                  from,
                  to,
                })
            )
    request
      .then((result) => {
        if (!active) return
        if (module === "dashboard")
          setDashboard(result as Record<string, unknown>)
        else setData(result as Page | null)
      })
      .catch(fail)
      .finally(() => {
        if (active) setBusy(false)
      })
    return () => {
      active = false
    }
  }, [me, module, query, status, page, type, from, to, revision, fail])
  useEffect(() => {
    if (!me || module !== "listings") return
    const id = new URLSearchParams(window.location.search).get("room")
    if (!id || !/^\d+$/.test(id)) return
    let active = true
    adminApi<Row>("/listings/" + id)
      .then((value) => {
        if (active) {
          setDetail(value)
          setSelected(value.listing as Row)
        }
      })
      .catch(fail)
    return () => {
      active = false
    }
  }, [module, me, fail])
  async function logout() {
    try {
      await adminApi("/auth/logout", {})
      router.replace("/admin/login")
    } catch (error) {
      fail(error)
    }
  }
  async function inspect(row: Row) {
    setSelected(row)
    setDetail(null)
    setError("")
    if (module === "users" || module === "listings")
      try {
        setDetail(await adminApi<Row>("/" + module + "/" + row.id))
      } catch (error) {
        fail(error)
      }
    else setDetail(row)
  }
  async function action(
    path: string,
    body: unknown,
    confirmText = "Confirm this change?"
  ) {
    if (!window.confirm(confirmText)) return
    setSaving(true)
    setError("")
    try {
      const result = await adminApi<{ temporaryPassword?: string } | undefined>(
        path,
        body
      )
      setTemporary(result?.temporaryPassword || "")
      setNotice("Changes saved.")
      setSelected(null)
      setDetail(null)
      setRevision((v) => v + 1)
    } catch (error) {
      fail(error)
    } finally {
      setSaving(false)
    }
  }
  function submitAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected) return
    const f = new FormData(event.currentTarget)
    const reason = String(f.get("reason") || "")
    if (module === "users")
      void action("/users/" + selected.id + "/status", {
        blocked: selected.status !== "BLOCKED",
        reason,
      })
    if (module === "listings")
      void action("/listings/" + selected.id + "/moderation", {
        status: f.get("next"),
        expectedStatus: selected.moderationStatus,
        reason,
      })
    if (module === "reports")
      void action("/reports/" + selected.id + "/status", {
        status: f.get("next"),
        remarks: f.get("remarks"),
        reason,
      })
    if (module === "admins")
      void action("/admins/" + selected.id, {
        status: f.get("next"),
        permissions: f.getAll("permissions"),
      })
  }
  const current = modules.find((item) => item.key === module)!
  if (!me)
    return (
      <main className="admin-login">
        <p role="status">Checking administrator session…</p>
      </main>
    )
  return (
    <div className="admin-shell">
      <aside className={open ? "admin-sidebar is-open" : "admin-sidebar"}>
        <div className="admin-brand">
          <Brand className="max-w-[180px]" />
          <Button
            className="admin-mobile-close"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          >
            <X />
          </Button>
        </div>
        <p className="admin-eyebrow">ADMIN WORKSPACE</p>
        <nav aria-label="Administration">
          {modules
            .filter(
              (item) =>
                !item.permission ||
                (item.permission === "SUPER_ADMIN"
                  ? me.role === "SUPER_ADMIN"
                  : me.permissions.includes(item.permission))
            )
            .map((item) => (
              <Link
                key={item.key}
                href={"/admin/" + item.key}
                className={item.key === module ? "active" : ""}
                aria-current={item.key === module ? "page" : undefined}
              >
                <item.icon size={19} />
                {item.label}
              </Link>
            ))}
        </nav>
        <div className="admin-sidebar-foot">
          <span>{label(me.role)}</span>
          <Button onClick={logout}>
            <LogOut size={18} />
            Log out
          </Button>
        </div>
      </aside>
      {open && (
        <Button
          className="admin-backdrop"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <div className="admin-main">
        <header className="admin-header">
          <BackButton />
          <Button
            onClick={() => setOpen(!open)}
            aria-label="Toggle navigation"
            className="admin-menu"
          >
            <Menu />
          </Button>
          <span>
            Administration / <strong>{current.label}</strong>
          </span>
          <details>
            <summary>
              <span className="admin-avatar">
                {me.name.slice(0, 1).toUpperCase()}
              </span>
              {me.name}
            </summary>
            <div className="admin-account-menu">
              <p>{me.email}</p>
              <Link href="/admin/profile">My Profile</Link>
              <Button onClick={logout}>Log out</Button>
            </div>
          </details>
        </header>
        <main className="admin-content">
          <div className="admin-page-heading">
            <div>
              <p className="admin-eyebrow">KAMRAWALA</p>
              <h1>{current.label}</h1>
            </div>
            <span className="admin-role">{label(me.role)}</span>
          </div>
          {error && (
            <p role="alert" className="admin-error">
              {error}
            </p>
          )}
          {notice && (
            <p className="admin-notice" role="status">
              {notice}
              <Button onClick={() => setNotice("")} aria-label="Dismiss notice">
                <X size={16} />
              </Button>
            </p>
          )}
          {temporary && (
            <div className="admin-notice">
              <strong>Temporary password — shown only here</strong>
              <p>
                Deliver privately to the administrator. They must enroll MFA and
                change it.
              </p>
              <code className="admin-secret">{temporary}</code>
              <Button onClick={() => setTemporary("")}>Dismiss password</Button>
            </div>
          )}
          {busy ? (
            <p role="status">Loading {current.label.toLowerCase()}…</p>
          ) : module === "dashboard" && dashboard ? (
            <>
              <div className="admin-stats">
                {Object.entries(dashboard.counts as Row).map(([key, value]) => (
                  <article className="admin-card" key={key}>
                    <p>{label(key)}</p>
                    <strong>{String(value)}</strong>
                  </article>
                ))}
              </div>
              {["users", "listings", "reports"].map(
                (key) =>
                  (dashboard[key] as Row[])?.length > 0 && (
                    <section className="admin-card" key={key}>
                      <div className="admin-page-heading">
                        <h2>Recent {key}</h2>
                        <Link href={"/admin/" + key}>View {key}</Link>
                      </div>
                      <DataTable module={key} rows={dashboard[key] as Row[]} />
                    </section>
                  )
              )}
            </>
          ) : module === "profile" ? (
            <Profile
              me={me}
              onSaved={() => router.replace("/admin/login")}
              onError={fail}
            />
          ) : module === "services" ? (
            <AdminServiceConfig />
          ) : (
            <>
              {module === "admins" && (
                <section className="admin-card">
                  <h2>Create administrator</h2>
                  <form
                    className="admin-form-grid"
                    onSubmit={(event) => {
                      event.preventDefault()
                      const f = new FormData(event.currentTarget)
                      void action(
                        "/admins",
                        {
                          name: f.get("name"),
                          email: f.get("email"),
                          permissions: f.getAll("permissions"),
                        },
                        "Create this administrator?"
                      )
                    }}
                  >
                    <Label>
                      Full name
                      <Input name="name" required maxLength={100} />
                    </Label>
                    <Label>
                      Email
                      <Input name="email" type="email" required />
                    </Label>
                    <fieldset>
                      <legend>Module permissions</legend>
                      {permissions.map((p) => (
                        <Label className="admin-check" key={p}>
                          <Input type="checkbox" name="permissions" value={p} />
                          {label(p)}
                        </Label>
                      ))}
                    </fieldset>
                    <Button
                      type="submit"
                      className="admin-primary"
                      disabled={saving}
                    >
                      Create admin
                    </Button>
                  </form>
                </section>
              )}
              <section className="admin-card">
                <form
                  className="admin-filters"
                  onSubmit={(event) => {
                    event.preventDefault()
                    setQuery(search)
                    setPage(0)
                  }}
                >
                  <Label className="admin-search">
                    <span className="sr-only">Search</span>
                    <Search size={18} />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </Label>
                  {statuses[module] && (
                    <Label>
                      <span className="sr-only">Status</span>
                      <NativeSelect
                        value={status}
                        onChange={(e) => {
                          setStatus(e.target.value)
                          setPage(0)
                        }}
                      >
                        <option value="">All statuses</option>
                        {statuses[module].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </NativeSelect>
                    </Label>
                  )}
                  {module === "users" && (
                    <NativeSelect
                      aria-label="User type"
                      value={type}
                      onChange={(e) => {
                        setType(e.target.value)
                        setPage(0)
                      }}
                    >
                      <option value="">All users</option>
                      <option value="OWNER">Owners</option>
                      <option value="SEEKER">Seekers</option>
                    </NativeSelect>
                  )}
                  {module === "logs" && (
                    <>
                      <Label>
                        From
                        <Input
                          type="date"
                          value={from}
                          onChange={(e) => {
                            setFrom(e.target.value)
                            setPage(0)
                          }}
                        />
                      </Label>
                      <Label>
                        To
                        <Input
                          type="date"
                          value={to}
                          onChange={(e) => {
                            setTo(e.target.value)
                            setPage(0)
                          }}
                        />
                      </Label>
                    </>
                  )}
                  <Button type="submit" className="admin-primary">
                    Search
                  </Button>
                </form>
                <DataTable
                  module={module}
                  rows={data?.items || []}
                  onSelect={module === "logs" ? undefined : inspect}
                />
                <div className="admin-pagination">
                  <span>
                    {data?.total || 0} records · Page {page + 1}
                  </span>
                  <Button
                    disabled={page === 0}
                    onClick={() => setPage((v) => v - 1)}
                    aria-label="Previous page"
                  >
                    <ChevronLeft />
                  </Button>
                  <Button
                    disabled={(page + 1) * 20 >= (data?.total || 0)}
                    onClick={() => setPage((v) => v + 1)}
                    aria-label="Next page"
                  >
                    <ChevronRight />
                  </Button>
                </div>
              </section>
            </>
          )}
        </main>
      </div>
      {selected && (
        <div className="admin-modal-wrap">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Record details"
            className="admin-modal"
          >
            <div className="admin-page-heading">
              <h2>{String(selected.title || selected.name || "Details")}</h2>
              <Button
                onClick={() => {
                  setSelected(null)
                  setDetail(null)
                }}
                aria-label="Close details"
              >
                <X />
              </Button>
            </div>
            {error && (
              <p className="admin-error" role="alert">
                {error}
              </p>
            )}
            {!detail ? (
              <p>Loading details…</p>
            ) : (
              <>
                <RecordDetail module={module} detail={detail} />
                {module === "users" &&
                  (detail.appeals as Row[] | undefined)?.map((appeal) => (
                    <section
                      key={String(appeal.id)}
                      className="my-4 space-y-3 rounded border p-4"
                    >
                      <h3>
                        Suspension appeal #{String(appeal.id)} —{" "}
                        {String(appeal.status)}
                      </h3>
                      <p>{String(appeal.message)}</p>
                      {Boolean(appeal.response) && (
                        <p>Reply: {String(appeal.response)}</p>
                      )}
                      {["OPEN", "IN_REVIEW"].includes(
                        String(appeal.status)
                      ) && (
                        <form
                          onSubmit={(event) => {
                            event.preventDefault()
                            const f = new FormData(event.currentTarget)
                            void action(
                              "/users/" + selected.id + "/appeals/" + appeal.id,
                              {
                                status: f.get("decision"),
                                response: f.get("response"),
                              },
                              "Save this appeal decision? Accepting restores the account; separately removed listings remain hidden."
                            )
                          }}
                        >
                          <Label>
                            Decision
                            <NativeSelect name="decision">
                              <option value="IN_REVIEW">In review</option>
                              <option value="ACCEPTED">
                                Accept and restore account
                              </option>
                              <option value="REJECTED">Reject request</option>
                            </NativeSelect>
                          </Label>
                          <Label>
                            Reply visible to account owner
                            <Textarea
                              name="response"
                              required
                              maxLength={1000}
                            />
                          </Label>
                          <Button type="submit" disabled={saving}>
                            Save appeal decision
                          </Button>
                        </form>
                      )}
                    </section>
                  ))}
                {module === "listings" && (
                  <form
                    className="my-4 space-y-3 rounded border p-4"
                    onSubmit={(event) => {
                      event.preventDefault()
                      const f = new FormData(event.currentTarget)
                      void action(
                        "/listings/" + selected.id + "/delete",
                        { reason: f.get("deleteReason") },
                        "Delete this listing? It will disappear from search and its public link. This cannot be restored by the owner."
                      )
                    }}
                  >
                    <Label>
                      Reason for deleting this listing
                      <Textarea name="deleteReason" required maxLength={1000} />
                    </Label>
                    <Button
                      variant="outline"
                      className="border-destructive text-destructive"
                      type="submit"
                      disabled={saving}
                    >
                      Delete listing
                    </Button>
                  </form>
                )}
                {module === "reports" &&
                  selected.propertyId != null &&
                  me.permissions.includes("LISTINGS") && (
                    <p>
                      <Link
                        href={"/admin/listings?room=" + selected.propertyId}
                      >
                        Review related listing and owner
                      </Link>
                    </p>
                  )}
                {module === "admins" && selected.role !== "SUPER_ADMIN" && (
                  <Button
                    disabled={saving}
                    onClick={() =>
                      action(
                        "/admins/" + selected.id + "/revoke",
                        {},
                        "Revoke all sessions for this administrator?"
                      )
                    }
                  >
                    Revoke sessions
                  </Button>
                )}
                {module === "listings" && (
                  <div className="admin-photos">
                    {(detail.photos as Row[])?.map((photo) => (
                      <a
                        key={String(photo.id)}
                        href={"/api/v1/admin/images/" + photo.id}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Image
                          width={240}
                          height={160}
                          unoptimized
                          src={"/api/v1/admin/images/" + photo.id}
                          alt="Owner uploaded room"
                        />
                      </a>
                    ))}
                  </div>
                )}
                <form onSubmit={submitAction}>
                  {module === "users" ? (
                    <p>
                      {selected.status === "BLOCKED"
                        ? "Unblock this user and restore eligible approved listings."
                        : "Blocking revokes sessions and hides their public listings."}
                    </p>
                  ) : (
                    <Label>
                      {module === "admins" ? "Account status" : "Next status"}
                      <NativeSelect
                        name="next"
                        required
                        defaultValue={String(selected.status || "")}
                      >
                        {(module === "listings"
                          ? selected.moderationStatus === "PENDING_REVIEW"
                            ? ["APPROVED", "REJECTED"]
                            : selected.moderationStatus === "APPROVED"
                              ? ["UNPUBLISHED"]
                              : ["PENDING_REVIEW"]
                          : module === "reports"
                            ? statuses.reports
                            : ["ACTIVE", "BLOCKED"]
                        ).map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </NativeSelect>
                    </Label>
                  )}
                  {module === "admins" ? (
                    <fieldset>
                      <legend>Permissions</legend>
                      {permissions.map((p) => (
                        <Label className="admin-check" key={p}>
                          <Input
                            type="checkbox"
                            name="permissions"
                            value={p}
                            defaultChecked={String(selected.permissions)
                              .split(",")
                              .includes(p)}
                          />
                          {label(p)}
                        </Label>
                      ))}
                    </fieldset>
                  ) : (
                    <Label>
                      {module === "reports"
                        ? "Reply to sender / resolution (visible when resolved or dismissed)"
                        : "Reason / resolution"}
                      <Textarea
                        name="reason"
                        maxLength={1000}
                        required={
                          module === "users" && selected.status !== "BLOCKED"
                        }
                        defaultValue={String(selected.resolutionReason || "")}
                      />
                    </Label>
                  )}
                  {module === "reports" && (
                    <Label>
                      Internal remarks
                      <Textarea
                        name="remarks"
                        maxLength={2000}
                        defaultValue={String(selected.internalRemarks || "")}
                      />
                    </Label>
                  )}
                  <Button
                    type="submit"
                    className="admin-primary"
                    disabled={saving || selected.role === "SUPER_ADMIN"}
                  >
                    {saving ? "Saving…" : "Confirm change"}
                  </Button>
                </form>
                {module === "admins" && selected.role !== "SUPER_ADMIN" && (
                  <form
                    className="admin-reset"
                    onSubmit={(event) => {
                      event.preventDefault()
                      const f = new FormData(event.currentTarget)
                      void action(
                        "/admins/" + selected.id + "/reset",
                        {
                          currentPassword: f.get("currentPassword"),
                          code: f.get("code"),
                        },
                        "Reset this admin’s password and MFA and revoke all sessions?"
                      )
                    }}
                  >
                    <h3>Reset password and MFA</h3>
                    <Label>
                      Your current password
                      <Input
                        name="currentPassword"
                        type="password"
                        required
                        autoComplete="current-password"
                      />
                    </Label>
                    <Label>
                      Fresh authenticator code
                      <Input
                        name="code"
                        inputMode="numeric"
                        pattern="[0-9]{6}"
                        required
                      />
                    </Label>
                    <Button type="submit" disabled={saving}>
                      Reset credentials
                    </Button>
                  </form>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
