import { createAgent, registerTools } from "@ui-sdk/react/agent";
import { ask } from "../components/ui/Overlays";
import { AGENT_POLICY, decide, type AgentRule, type AskOwner } from "./policy";

const askOwner: AskOwner = (sentence, signal) =>
  ask({
    title: "Let the assistant do this?",
    description: `${sentence}.`,
    confirmLabel: "Allow",
    cancelLabel: "Don't allow",
    signal,
  });

export type OrangeryAgent = ReturnType<typeof createAgent>;

/** The agent bridge with Orangery's policy: refused unless listed, and the owner asked for a marked control. */
export function createOrangeryAgent(rules: readonly AgentRule[] = AGENT_POLICY, ownerAnswer = askOwner): OrangeryAgent {
  return createAgent({ allow: (step, context) => decide(step, context, rules, ownerAnswer) });
}

/**
 * Offers the bridge to the browser's own agent through WebMCP, where the browser has it. The bridge's `allow` holds
 * the policy and asks the owner, so this second `allow` lets every step through: one that refused confirm steps
 * would make every purchase fail, and one that asked again would ask twice.
 */
export function offerToBrowserAgent(agent: OrangeryAgent): () => void {
  return registerTools(agent, { allow: () => true });
}
