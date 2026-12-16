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
 * they are not here.
 */
export const AGENT_POLICY: readonly AgentRule[] = [
  {
    component: "button",
    action: "press",
    label: /^Bottle [1-4] of 4, (drunk|not drunk yet)$/,
    why: 'Filling today\'s next box and taking back the last: what an assistant does when told "I drank a bottle". Only today changes, and the other boxes do nothing.',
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
