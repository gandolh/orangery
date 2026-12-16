// @vitest-environment jsdom
import "../testing/dom";
import { act as reactAct, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { plantsAnswer } from "../testing/plants";
import { todayAnswer } from "../testing/today";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "../components/ui/Button";
import { Overlays } from "../components/ui/Overlays";
import { AccountView } from "../features/account";
import { LoginView } from "../features/auth";
import { PlantsView } from "../features/plants";
import { ReminderPanel } from "../features/reminder";
import { TodayView } from "../features/today";
import { createOrangeryAgent } from "./agent";
import { AGENT_POLICY, type AgentRule, type AskOwner } from "./policy";

afterEach(() => {
  cleanup();
});

const STAND_IN: AgentRule = {
  component: "button",
  action: "press",
  label: "Buy the fern",
  why: "a stand-in for a purchase",
};

function accountPage(onSignOut = vi.fn(async () => undefined)) {
  render(
    <AccountView
      username="owner"
      ward={{ enabled: true, linked: false }}
      onLinkWard={async () => undefined}
      onSignOut={onSignOut}
    />,
  );
  return onSignOut;
}

describe("the agent bridge", () => {
  it("names every control on the sign-in gate, and can't read the password", async () => {
    const agent = createOrangeryAgent();
    render(<LoginView wardEnabled />);
    await userEvent.type(screen.getByLabelText("Password"), "a secret password");

    const components = agent.snapshot();
    const labels = components.map((component) => component.label);
    expect(labels).toEqual(expect.arrayContaining(["Username", "Password", "Sign in", "Sign in with Ward"]));
    for (const component of components)
      expect({ ref: component.ref, label: component.label }).toEqual({
        ref: component.ref,
        label: expect.any(String),
      });
    const password = components.find((component) => component.label === "Password");
    expect(password).toMatchObject({ value: "[redacted]" });
    expect(JSON.stringify(components)).not.toContain("a secret password");
  });

  it("refuses signing in for the owner", async () => {
    const agent = createOrangeryAgent();
    const onLogin = vi.fn(async () => true);
    render(<LoginView wardEnabled onLogin={onLogin} />);
    const result = await agent.act({
      steps: [
        { ref: "Username", action: "setValue", args: ["owner"] },
        { ref: "Sign in", action: "press" },
      ],
    });
    expect(result.ok).toBe(false);
    expect(onLogin).not.toHaveBeenCalled();
  });

  it("names every control on the account page, and refuses Sign out and Link Ward", async () => {
    const agent = createOrangeryAgent();
    const onSignOut = accountPage();

    const components = agent.snapshot();
    expect(components.map((component) => component.label)).toEqual(expect.arrayContaining(["Link Ward", "Sign out"]));
    for (const component of components) expect(component.label).toEqual(expect.any(String));

    for (const label of ["Sign out", "Link Ward"]) {
      const result = await agent.act({ steps: [{ ref: label, action: "press" }] });
      expect({ label, ok: result.ok }).toEqual({ label, ok: false });
    }
    expect(onSignOut).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Current password")).toBeNull();
  });

  it("names the evening reminder's controls, and refuses them: the browser's permission needs a person", async () => {
    const agent = createOrangeryAgent();
    const onToggle = vi.fn();
    const onTest = vi.fn(async () => undefined);
    render(
      <ReminderPanel
        view={{ kind: "ready", on: true, permission: "granted", publicKey: "AQID", ios: false }}
        onToggle={onToggle}
        onTest={onTest}
      />,
    );
    expect(agent.snapshot()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ component: "switch", label: "Remind me at 20:00", checked: true }),
        expect.objectContaining({ component: "button", label: "Send a test" }),
      ]),
    );
    const off = await agent.act({ steps: [{ ref: "Remind me at 20:00", action: "setChecked", args: [false] }] });
    const test = await agent.act({ steps: [{ ref: "Send a test", action: "press" }] });
    expect([off.ok, test.ok]).toEqual([false, false]);
    expect(onToggle).not.toHaveBeenCalled();
    expect(onTest).not.toHaveBeenCalled();
  });

  it("lists none of the controls that need a person", () => {
    const needsPerson = [
      "Sign in",
      "Sign in with Ward",
      "Link Ward",
      "Continue to Ward",
      "Sign out",
      "Password",
      "Remind me at 20:00",
      "Send a test",
    ];
    for (const rule of AGENT_POLICY) {
      for (const label of needsPerson) {
        const named = typeof rule.label === "string" ? rule.label === label : rule.label.test(label);
        expect({ rule: rule.why, label, named }).toEqual({ rule: rule.why, label, named: false });
      }
    }
  });

  describe("today's boxes", () => {
    function boxes(bottles: number) {
      const onSet = vi.fn();
      const today = todayAnswer("2027-03-10", "2027-03-01", (day) => (day === "2027-03-10" ? bottles : 0));
      render(<TodayView today={today} waiting={false} onSet={onSet} />);
      return onSet;
    }

    it("fills the next box when told about a bottle", async () => {
      const agent = createOrangeryAgent();
      const onSet = boxes(2);
      const result = await agent.act({ steps: [{ ref: "Bottle 4 of 4, not drunk yet", action: "press" }] });
      expect(result.ok).toBe(true);
      expect(onSet).toHaveBeenCalledWith(3);
    });

    it("takes back the last bottle, and offers nothing on the boxes before it", async () => {
      const agent = createOrangeryAgent();
      const onSet = boxes(3);
      const first = agent.snapshot().find((component) => component.label === "Bottle 1 of 4, drunk");
      expect(first?.actions).not.toContain("press");

      const result = await agent.act({ steps: [{ ref: "Bottle 3 of 4, drunk", action: "press" }] });
      expect(result.ok).toBe(true);
      expect(onSet).toHaveBeenCalledWith(2);
    });
  });

  describe("the plants page", () => {
    function plantsPage(owned: string[] = ["mint"]) {
      const onBuy = vi.fn(async () => true);
      const onPutOnSill = vi.fn(async () => true);
      render(<PlantsView plants={plantsAnswer(75, owned)} onBuy={onBuy} onPutOnSill={onPutOnSill} />);
      return { onBuy, onPutOnSill };
    }

    function owner(answer: boolean) {
      return vi.fn<AskOwner>(async () => answer);
    }

    it("opens a purchase's confirm, and buys only after the owner says yes", async () => {
      const askOwner = owner(true);
      const agent = createOrangeryAgent(AGENT_POLICY, askOwner);
      const { onBuy } = plantsPage();

      const opened = await reactAct(() =>
        agent.act({ steps: [{ ref: "Buy the fern for 25 coins", action: "press" }] }),
      );
      expect(opened.ok).toBe(true);
      expect(onBuy).not.toHaveBeenCalled();
      expect(agent.snapshot()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ label: "Buy the fern", confirm: "Spends 25 coins on the fern" }),
        ]),
      );

      const bought = await reactAct(() => agent.act({ steps: [{ ref: "Buy the fern", action: "press" }] }));
      expect(bought.ok).toBe(true);
      expect(askOwner).toHaveBeenCalledWith("Spends 25 coins on the fern", expect.anything());
      expect(onBuy).toHaveBeenCalledWith("fern");
    });

    it("spends nothing when the owner says no", async () => {
      const agent = createOrangeryAgent(AGENT_POLICY, owner(false));
      const { onBuy } = plantsPage();
      await reactAct(() => agent.act({ steps: [{ ref: "Buy the aloe for 50 coins", action: "press" }] }));
      const result = await reactAct(() => agent.act({ steps: [{ ref: "Buy the aloe", action: "press" }] }));
      expect(result.ok).toBe(false);
      expect(onBuy).not.toHaveBeenCalled();
    });

    it("puts an owned plant on the sill", async () => {
      const agent = createOrangeryAgent();
      const { onPutOnSill } = plantsPage(["mint", "fern"]);
      const result = await reactAct(() => agent.act({ steps: [{ ref: "Put the fern on the sill", action: "press" }] }));
      expect(result.ok).toBe(true);
      expect(onPutOnSill).toHaveBeenCalledWith("fern");
    });

    it("can't press a purchase the balance can't cover", () => {
      const agent = createOrangeryAgent();
      plantsPage();
      const geranium = agent.snapshot().find((component) => component.label === "Buy the geranium for 75 coins");
      expect(geranium?.actions ?? []).toContain("press");
      const lemon = agent.snapshot().find((component) => component.label === "Buy the lemon tree for 100 coins");
      expect(lemon).toBeDefined();
      expect(lemon?.actions ?? []).not.toContain("press");
    });
  });

  describe("a control marked data-agent-confirm", () => {
    function purchase() {
      const bought = vi.fn();
      render(
        <>
          <Button data-agent-confirm="Spends 25 coins on the fern" onClick={bought}>
            Buy the fern
          </Button>
          <Overlays />
        </>,
      );
      return bought;
    }

    it("shows the sentence in the snapshot", () => {
      const agent = createOrangeryAgent([STAND_IN]);
      purchase();
      expect(agent.snapshot()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ label: "Buy the fern", confirm: "Spends 25 coins on the fern" }),
        ]),
      );
    });

    it("waits for the owner's answer in the app's dialog, and runs on yes", async () => {
      const agent = createOrangeryAgent([STAND_IN]);
      const bought = purchase();
      const pressing = agent.act({ steps: [{ ref: "Buy the fern", action: "press" }] });

      const dialog = await screen.findByRole("alertdialog");
      expect(dialog.textContent).toContain("Spends 25 coins on the fern");
      expect(bought).not.toHaveBeenCalled();
      await userEvent.click(screen.getByRole("button", { name: "Allow" }));

      const result = await pressing;
      expect(result.ok).toBe(true);
      expect(bought).toHaveBeenCalledTimes(1);
    });

    it("doesn't run on no", async () => {
      const agent = createOrangeryAgent([STAND_IN]);
      const bought = purchase();
      const pressing = agent.act({ steps: [{ ref: "Buy the fern", action: "press" }] });

      await screen.findByRole("alertdialog");
      await userEvent.click(screen.getByRole("button", { name: "Don't allow" }));

      const result = await pressing;
      expect(result.ok).toBe(false);
      expect(bought).not.toHaveBeenCalled();
      await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    });

    it("is refused without asking when the policy leaves it out", async () => {
      const agent = createOrangeryAgent([]);
      const bought = purchase();
      const result = await reactAct(() => agent.act({ steps: [{ ref: "Buy the fern", action: "press" }] }));
      expect(result.ok).toBe(false);
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(bought).not.toHaveBeenCalled();
    });
  });
});
