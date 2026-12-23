"use client";

import React, { useEffect, useState } from "react";
import { Check, Plus, Trash2, Shield, Webhook, Users, FileClock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FeatureTour, TourStep, TourTriggerButton, FeatureHint } from "@/components/FeatureTour";
import { useToast } from "@/components/ToastProvider";

interface SettingsPayload {
  org: {
    id: string;
    name: string;
    slug: string;
    planTier: string;
    candidateCredits: number;
    creditsUsed: number;
    ssoEnabled: boolean;
    ssoProvider: string | null;
    ssoIssuerUrl: string | null;
    retentionDays: number;
  };
  members: Array<{
    id: string;
    role: string;
    user: { name: string; email: string };
  }>;
  webhooks: Array<{
    id: string;
    url: string;
    secret: string;
    enabled: boolean;
    lastStatus: number | null;
  }>;
  auditLogs: Array<{
    id: string;
    actorEmail: string | null;
    action: string;
    targetType: string;
    createdAt: string;
  }>;
  plans: Array<{
    id: string;
    name: string;
    monthlyPriceUsd: number | null;
    monthlyCredits: number;
    features: string[];
  }>;
}

const SETTINGS_TOUR: TourStep[] = [
  {
    target: "set-plans",
    title: "Subscription Plans & Candidate Credits",
    description:
      "Upgrade or downgrade between Starter, Growth, and Enterprise tiers with automatic monthly candidate credit metering.",
    howItWorks:
      "Credits are consumed only when a candidate is invited to an assessment, keeping campus screening cost-predictable.",
    placement: "bottom",
  },
  {
    target: "set-webhooks",
    title: "HMAC-Signed ATS Webhooks",
    description:
      "Connect Candor to Greenhouse, Lever, Workday, or internal HRIS tools in real time.",
    howItWorks:
      "Every event payload includes an X-Candor-Signature HMAC-SHA256 header using your per-endpoint signing secret.",
    placement: "top",
  },
  {
    target: "set-audit",
    title: "Immutable Compliance Audit Log",
    description:
      "Every login, drive creation, stage transition, timer extension, and plan change is logged chronologically.",
    howItWorks:
      "Scrolls independently inside a fixed-height container so hundreds of compliance records keep your settings layout clean.",
    placement: "top",
  },
];

export default function EnterpriseSettingsPage() {
  const { notify } = useToast();
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [memberName, setMemberName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState("INTERVIEWER");
  const [ssoEnabled, setSsoEnabled] = useState(false);
  const [ssoProvider, setSsoProvider] = useState("Okta SAML 2.0");
  const [ssoIssuerUrl, setSsoIssuerUrl] = useState("");
  const [retentionDays, setRetentionDays] = useState("180");

  async function load() {
    const res = await fetch("/api/org/settings");
    if (res.ok) {
      const j = (await res.json()) as SettingsPayload;
      setData(j);
      setSsoEnabled(j.org.ssoEnabled);
      setSsoProvider(j.org.ssoProvider || "Okta SAML 2.0");
      setSsoIssuerUrl(j.org.ssoIssuerUrl || "");
      setRetentionDays(String(j.org.retentionDays || 180));
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function postAction(payload: Record<string, unknown>, message: string) {
    const res = await fetch("/api/org/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      notify(message);
      load();
    } else {
      const j = await res.json();
      notify(j.error || "Action failed", "error");
    }
  }

  if (!data) {
    return (
      <AppShell>
        <div className="p-8 text-sm text-[#64748B]">Loading workspace settings...</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <FeatureTour tourId="settings" pageName="Billing & Settings" steps={SETTINGS_TOUR} />

      <div className="border-b border-[#E2E8F0] px-7 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#64748B]">
              Phase 3 · Billing, RBAC &amp; Enterprise Governance
            </p>
            <h1 className="mt-0.5 text-lg font-bold text-[#0F172A]">
              Billing, Integrations &amp; Compliance
            </h1>
          </div>
          <TourTriggerButton tourId="settings" compact />
        </div>
      </div>

      <div className="space-y-8 p-7">
        {/* Subscription Plans */}
        <section data-tour="set-plans">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Subscription Plan &amp; Candidate Credits
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Current Plan: <strong className="text-[#2563EB]">{data.org.planTier}</strong> ·{" "}
            <span className="tabular-nums">
              {data.org.creditsUsed} / {data.org.candidateCredits}
            </span>{" "}
            credits used this billing cycle.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {data.plans.map((p) => {
              const active = data.org.planTier === p.id;
              return (
                <div
                  key={p.id}
                  className={`flex flex-col justify-between rounded-lg border bg-white p-5 ${
                    active ? "border-[#2563EB] border-t-2" : "border-[#E2E8F0]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#0F172A]">{p.name}</span>
                      {active && (
                        <span className="font-mono-code text-[10px] font-semibold text-[#2563EB]">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
                      {p.monthlyPriceUsd === null
                        ? "Custom"
                        : p.monthlyPriceUsd === 0
                          ? "Free"
                          : `$${p.monthlyPriceUsd}/mo`}
                    </p>
                    <ul className="mt-3 space-y-1.5 text-xs text-[#475569]">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-start gap-1.5">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    disabled={active}
                    onClick={() =>
                      postAction(
                        { action: "CHANGE_PLAN", planTier: p.id },
                        `Switched subscription plan to ${p.name}.`
                      )
                    }
                    className={`mt-5 w-full rounded-md py-2 text-xs font-semibold ${
                      active
                        ? "border border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8]"
                        : "bg-[#2563EB] text-white hover:bg-blue-700"
                    }`}
                  >
                    {active ? "Current Plan" : `Switch to ${p.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Team RBAC + ATS Webhooks (balanced height cards with scrollable lists) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-5">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
                <Users className="h-4 w-4 text-[#2563EB]" />
                Team &amp; Role-Based Access (RBAC)
              </h2>

              <div className="mt-3 max-h-[240px] divide-y divide-[#E2E8F0] overflow-y-auto rounded border border-[#E2E8F0] text-xs">
                {data.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[#0F172A]">{m.user.name}</p>
                      <p className="truncate text-[11px] text-[#64748B]">{m.user.email}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono-code text-[10.5px] text-[#475569]">
                        {m.role}
                      </span>
                      {m.role !== "OWNER" && (
                        <button
                          onClick={() =>
                            postAction(
                              { action: "REMOVE_MEMBER", membershipId: m.id },
                              `Removed ${m.user.name} from workspace.`
                            )
                          }
                          title="Remove member"
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                postAction(
                  {
                    action: "INVITE_MEMBER",
                    memberName,
                    memberEmail,
                    memberRole,
                  },
                  "Team member added."
                );
                setMemberName("");
                setMemberEmail("");
              }}
              className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3"
            >
              <input
                required
                placeholder="Name"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="rounded border border-[#E2E8F0] px-2.5 py-1.5 text-xs"
              />
              <input
                required
                type="email"
                placeholder="Email"
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                className="rounded border border-[#E2E8F0] px-2.5 py-1.5 text-xs"
              />
              <div className="flex gap-1.5">
                <select
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value)}
                  className="flex-1 rounded border border-[#E2E8F0] bg-white px-2 py-1.5 text-xs"
                >
                  <option value="INTERVIEWER">Interviewer</option>
                  <option value="RECRUITER">Recruiter</option>
                  <option value="ADMIN">Admin</option>
                </select>
                <button
                  type="submit"
                  className="rounded bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          </section>

          <section
            data-tour="set-webhooks"
            className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-5"
          >
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
                <Webhook className="h-4 w-4 text-[#2563EB]" />
                ATS Webhooks (Greenhouse / Lever / Workday)
                <FeatureHint
                  title="HMAC-SHA256 Signed Delivery"
                  body="Verify webhook authenticity using the X-Candor-Signature header computed with each endpoint's unique secret."
                />
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Triggered automatically on application, OA submission, and interview completion.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  postAction(
                    { action: "ADD_WEBHOOK", url: webhookUrl },
                    "Webhook endpoint registered."
                  );
                  setWebhookUrl("");
                }}
                className="mt-3 flex gap-2"
              >
                <input
                  required
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://api.your-ats.com/webhooks/candor"
                  className="min-w-0 flex-1 rounded border border-[#E2E8F0] px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Add Endpoint
                </button>
              </form>

              <div className="mt-3 max-h-[190px] space-y-2 overflow-y-auto text-xs">
                {data.webhooks.length === 0 ? (
                  <p className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[#64748B]">
                    No outbound webhooks configured yet.
                  </p>
                ) : (
                  data.webhooks.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-3 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate font-mono-code text-[11px] font-semibold text-[#0F172A]"
                          title={w.url}
                        >
                          {w.url}
                        </p>
                        <p className="font-mono-code text-[10px] text-[#64748B]">
                          Secret: {w.secret.slice(0, 14)}••••
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          postAction(
                            { action: "DELETE_WEBHOOK", webhookId: w.id },
                            "Webhook removed."
                          )
                        }
                        className="shrink-0 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>

        {/* SSO, GDPR Retention & Lockdown Desktop Info */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
            <Shield className="h-4 w-4 text-[#2563EB]" />
            SSO, GDPR Retention &amp; Lockdown Desktop Client
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAction(
                {
                  action: "UPDATE_GOVERNANCE",
                  ssoEnabled,
                  ssoProvider,
                  ssoIssuerUrl,
                  retentionDays: parseInt(retentionDays, 10) || 180,
                },
                "Governance & compliance settings saved."
              );
            }}
            className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3"
          >
            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 font-medium text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={ssoEnabled}
                  onChange={(e) => setSsoEnabled(e.target.checked)}
                  className="accent-[#2563EB]"
                />
                Enable SAML 2.0 / OIDC SSO
              </label>
              <input
                value={ssoProvider}
                onChange={(e) => setSsoProvider(e.target.value)}
                placeholder="Identity Provider (Okta / Azure AD)"
                className="w-full rounded border border-[#E2E8F0] px-2.5 py-1.5 text-xs"
              />
              <input
                value={ssoIssuerUrl}
                onChange={(e) => setSsoIssuerUrl(e.target.value)}
                placeholder="https://idp.company.com/sso/saml"
                className="w-full rounded border border-[#E2E8F0] px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="space-y-2 text-xs">
              <label className="block font-medium text-[#0F172A]">
                GDPR Auto-Purge Retention (Days)
              </label>
              <input
                type="number"
                min={30}
                max={730}
                value={retentionDays}
                onChange={(e) => setRetentionDays(e.target.value)}
                className="w-full rounded border border-[#E2E8F0] px-2.5 py-1.5 text-xs tabular-nums"
              />
              <p className="text-[11px] text-[#64748B]">
                Automatically purges resumes, recordings, and telemetry snapshots after expiry.
              </p>
            </div>

            <div className="flex flex-col justify-between rounded border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
              <div>
                <p className="font-semibold text-[#0F172A]">Candor Lockdown Desktop (Tauri)</p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Lightweight native Rust binary in{" "}
                  <code className="font-mono-code">apps/lockdown-desktop</code> for OS process
                  inspection and signed session attestation.
                </p>
              </div>
              <button
                type="submit"
                className="mt-3 rounded-md bg-[#2563EB] py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Save Governance Policy
              </button>
            </div>
          </form>
        </section>

        {/* Immutable Audit Log (bounded scrollable list) */}
        <section
          data-tour="set-audit"
          className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white"
        >
          <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 text-xs font-bold text-[#0F172A]">
            <span className="flex items-center gap-1.5">
              <FileClock className="h-4 w-4 text-[#2563EB]" />
              Immutable Audit Log
            </span>
            <span className="font-mono-code text-[11px] font-normal text-[#64748B] tabular-nums">
              Latest {data.auditLogs.length} events
            </span>
          </div>
          <div className="max-h-[280px] divide-y divide-[#E2E8F0] overflow-y-auto text-xs">
            {data.auditLogs.map((log) => (
              <div key={log.id} className="flex items-center justify-between gap-4 px-5 py-2.5">
                <div className="min-w-0 flex-1 truncate">
                  <span className="font-mono-code font-semibold text-[#0F172A]">
                    {log.action}
                  </span>
                  <span className="ml-2 text-[#64748B]">
                    on {log.targetType} by {log.actorEmail || "system"}
                  </span>
                </div>
                <span className="shrink-0 whitespace-nowrap font-mono-code text-[11px] text-[#64748B] tabular-nums">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
