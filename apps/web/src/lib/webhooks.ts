import crypto from "node:crypto";
import { prisma } from "./db";

export async function recordAuditLog(params: {
  orgId: string;
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  await prisma.auditLog.create({
    data: {
      orgId: params.orgId,
      actorId: params.actorId ?? null,
      actorEmail: params.actorEmail ?? null,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId ?? null,
      metadataJson: JSON.stringify(params.metadata ?? {}),
    },
  });
}

export async function dispatchOrgWebhooks(
  orgId: string,
  event: string,
  payload: Record<string, unknown>
) {
  const endpoints = await prisma.webhookEndpoint.findMany({
    where: { orgId, enabled: true },
  });

  const body = JSON.stringify({
    id: `evt_${crypto.randomBytes(8).toString("hex")}`,
    event,
    timestamp: new Date().toISOString(),
    data: payload,
  });

  for (const ep of endpoints) {
    let subscribed: string[] = [];
    try {
      subscribed = JSON.parse(ep.eventsJson) as string[];
    } catch {
      subscribed = [];
    }
    if (!subscribed.includes(event) && !subscribed.includes("*")) continue;

    const signature = crypto
      .createHmac("sha256", ep.secret)
      .update(body)
      .digest("hex");

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(ep.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Candor-Event": event,
          "X-Candor-Signature": `sha256=${signature}`,
        },
        body,
        signal: controller.signal,
      });
      clearTimeout(timer);
      await prisma.webhookEndpoint.update({
        where: { id: ep.id },
        data: { lastStatus: res.status, lastTriggeredAt: new Date() },
      });
    } catch {
      await prisma.webhookEndpoint.update({
        where: { id: ep.id },
        data: { lastStatus: 0, lastTriggeredAt: new Date() },
      });
    }
  }
}
