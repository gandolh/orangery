import { PLANTS } from "@orangery/shared";
import type { AgentAction } from "@ui-sdk/react/agent";

/**
 * One control an agent may use: its ui-sdk kind, the action and its accessible name. Everything the list leaves out
 * is refused, so a control a later change adds stays refused until it is listed here. A listed control marked
 * `data-agent-confirm` still waits for the owner's yes.
 */
export interface AgentRule {
  component: string;
  action: string;
  label: string | RegExp;
  /** Why it is allowed, for the trial page. */
  why: string;
}

/**
 * What an agent may do on Orangery's pages. Signing in and out, linking Ward and the password need a person, so
 * they are not here; nor is the evening reminder, whose switch asks the browser for a permission only a person gives,
 * and whose test sends a push to every device.
 */
const PLANT_NAMES = Object.values(PLANTS)
  .map((plant) => plant.name)
  .join("|");

export const AGENT_POLICY: readonly AgentRule[] = [
  {
    component: "button",
    action: "press",
    label: /^Bottle [1-4] of 4, (drunk|not drunk yet)$/,
    why: 'Filling today\'s next box and taking back the last: what an assistant does when told "I drank a bottle". Only today changes, and the other boxes do nothing.',
  },
  {
    component: "button",
    action: "press",
    label: new RegExp(`^Put the (${PLANT_NAMES}) on the sill$`),
    why: "Moving a plant between the shelf and the sill: nothing is spent or lost, and it moves back the same way.",
  },
  {
    component: "button",
    action: "press",
    label: new RegExp(`^Buy the (${PLANT_NAMES}) for \\d+ coins?$`),
    why: "Opens a purchase's confirm in the shop row; it spends nothing.",
  },
  {
    component: "button",
    action: "press",
    label: new RegExp(`^Buy the (${PLANT_NAMES})$`),
    why: "Spends coins, so the button carries data-agent-confirm and the owner says yes to each purchase first.",
  },
  {
    component: "button",
    action: "press",
    label: /^(Cancel|Not now)$/,
    why: "Closing a purchase's confirm, or the offer to put a new plant on the sill: both leave things as they are.",
  },
];

export function listed(
  step: Pick<AgentAction, "component" | "action" | "label">,
  rules: readonly AgentRule[],
): boolean {
  const label = step.label ?? "";
  return rules.some(
    (rule) =>
      rule.component === step.component &&
      rule.action === step.action &&
      (typeof rule.label === "string" ? rule.label === label : rule.label.test(label)),
  );
}

export type AskOwner = (sentence: string, signal: AbortSignal) => Promise<boolean>;

/**
 * The bridge's `allow`: a step runs only when the policy lists it, and a step on a `data-agent-confirm` control
 * runs only after the owner says yes.
 */
export function decide(
  step: AgentAction,
  context: { signal: AbortSignal },
  rules: readonly AgentRule[],
  askOwner: AskOwner,
): boolean | Promise<boolean> {
  if (!listed(step, rules)) return false;
  if (step.confirm !== undefined && step.confirm !== "") return askOwner(step.confirm, context.signal);
  return true;
}
