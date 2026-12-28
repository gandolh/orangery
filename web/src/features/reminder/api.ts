import { pushKeySchema, pushTestResultSchema, type PushSubscriptionInput, type PushTestResult } from "@orangery/shared";
import { apiRequest, type RequestOptions } from "../../lib/api";

/** Whose page the request comes from. */
type PageOwner = RequestOptions["owner"];

export async function getPushKey(owner: PageOwner): Promise<string> {
  return (await apiRequest("/api/push/key", { schema: pushKeySchema, owner })).publicKey;
}

export function savePushSubscription(body: PushSubscriptionInput, owner: PageOwner): Promise<void> {
  return apiRequest("/api/push/subscriptions", { method: "PUT", body, owner });
}

export function deletePushSubscription(endpoint: string, owner: PageOwner): Promise<void> {
  return apiRequest("/api/push/subscriptions", { method: "DELETE", body: { endpoint }, owner });
}

export function sendTestPush(owner: PageOwner): Promise<PushTestResult> {
  return apiRequest("/api/push/test", { method: "POST", schema: pushTestResultSchema, owner });
}
