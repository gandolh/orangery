import { pushKeySchema, pushTestResultSchema, type PushSubscriptionInput, type PushTestResult } from "@orangery/shared";
import { apiRequest } from "../../lib/api";

export async function getPushKey(): Promise<string> {
  return (await apiRequest("/api/push/key", { schema: pushKeySchema })).publicKey;
}

export function savePushSubscription(body: PushSubscriptionInput): Promise<void> {
  return apiRequest("/api/push/subscriptions", { method: "PUT", body });
}

export function deletePushSubscription(endpoint: string): Promise<void> {
  return apiRequest("/api/push/subscriptions", { method: "DELETE", body: { endpoint } });
}

export function sendTestPush(): Promise<PushTestResult> {
  return apiRequest("/api/push/test", { method: "POST", schema: pushTestResultSchema });
}
