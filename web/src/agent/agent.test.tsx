// @vitest-environment jsdom
import "../testing/dom";
import { act as reactAct, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { buildToday } from "@orangery/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "../components/ui/Button";
import { Overlays } from "../components/ui/Overlays";
import { AccountView } from "../features/account";
import { LoginView } from "../features/auth";
import { TodayView } from "../features/today";
import { createOrangeryAgent } from "./agent";
import { AGENT_POLICY, type AgentRule } from "./policy";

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

  it("lists none of the controls that need a person", () => {
    const needsPerson = ["Sign in", "Sign in with Ward", "Link Ward", "Continue to Ward", "Sign out", "Password"];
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
      const today = buildToday("2027-03-10", "2027-03-01", (day) => (day === "2027-03-10" ? bottles : 0), 0);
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
