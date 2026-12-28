import { plantsSchema, type PlantId, type Plants } from "@orangery/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { notify } from "../../components/ui/Overlays";
import { apiRequest, asApiError, isApiError, mayBeDone, ranOutOfTime, type ApiError } from "../../lib/api";
import { useOwner } from "../auth";
import { plantName } from "./words";

export interface PlantsHandle {
  plants: Plants | null;
  loadError: ApiError | null;
  retry(): void;
  /** Buys a plant; true when it is on the shelf. */
  buy(plant: PlantId): Promise<boolean>;
  putOnSill(plant: PlantId): Promise<boolean>;
}

interface Change {
  request: () => Promise<Plants>;
  /** Whether a list of the plants shows that it was done. */
  isDone: (plants: Plants) => boolean;
  /** The title when it wasn't done. */
  failed: string;
  /** What to say when nobody knows whether it was. */
  unknown: string;
}

function loadPlants(owner: string, signal?: AbortSignal): Promise<Plants> {
  return apiRequest("/api/plants", { schema: plantsSchema, owner, signal });
}

function sayFailed(title: string, description?: string): void {
  notify(title, { description, urgent: true });
}

/**
 * The shelf and the seed shop for the signed-in owner. Plants change only online: coins are the server's to count. Every
 * request names that owner, also one that a change sends after the page has gone to somebody else.
 */
export function usePlants(): PlantsHandle {
  const [plants, setPlants] = useState<Plants | null>(null);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [attempt, setAttempt] = useState(0);
  // False while nobody knows whether the owner is still signed in. The list is read again once that is known, and not
  // before.
  const { username, checked } = useOwner();
  const [wasChecked, setWasChecked] = useState(checked);
  if (checked !== wasChecked) {
    setWasChecked(checked);
    if (checked) setAttempt((count) => count + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    loadPlants(username, controller.signal).then(
      (answer) => {
        setPlants(answer);
        setLoadError(null);
      },
      (error: unknown) => {
        if (controller.signal.aborted || isApiError(error, "other_account")) return;
        setLoadError(asApiError(error));
      },
    );
    return () => controller.abort();
  }, [username, attempt]);

  /** The titles of the changes that the server took for somebody else's, until the session has said whose it is. */
  const refused = useRef(new Set<string>());
  useEffect(() => {
    if (!checked) return;
    // The owner is signed in after all, so the server's reason is no longer true and only the title is said.
    for (const title of refused.current) sayFailed(title);
    refused.current.clear();
  }, [checked]);

  /** Makes a change; true when it was done. An answer that leaves it open is settled by the list of the plants. */
  const change = useCallback(
    async ({ request, isDone, failed, unknown }: Change): Promise<boolean> => {
      // Tried again: this time says how it went.
      refused.current.delete(failed);
      let failure: ApiError;
      try {
        setPlants(await request());
        return true;
      } catch (error) {
        failure = asApiError(error);
      }
      if (failure.code === "other_account") {
        refused.current.add(failed);
        return false;
      }
      if (!mayBeDone(failure)) {
        if (failure.code !== "signed_out") sayFailed(failed, failure.message);
        setAttempt((count) => count + 1);
        return false;
      }
      const sayUnknown = () => sayFailed("Orangery didn't hear back", unknown);
      try {
        const found = await loadPlants(username);
        setPlants(found);
        if (isDone(found)) return true;
        // The server may still do what the page stopped waiting for.
        if (ranOutOfTime(failure)) sayUnknown();
        else sayFailed(failed, failure.message);
      } catch (error) {
        if (!isApiError(error, "signed_out") && !isApiError(error, "other_account")) sayUnknown();
      }
      return false;
    },
    [username],
  );

  const buy = useCallback(
    (plant: PlantId) =>
      change({
        request: () =>
          apiRequest("/api/plants", { method: "POST", body: { plant }, schema: plantsSchema, owner: username }),
        isDone: ({ plants }) => plants.some((entry) => entry.plant === plant && entry.owned),
        failed: `The ${plantName(plant)} wasn't bought`,
        unknown: `The ${plantName(plant)} may be on the shelf already. Open Plants again in a moment to see.`,
      }),
    [change, username],
  );

  const putOnSill = useCallback(
    (plant: PlantId) =>
      change({
        request: () =>
          apiRequest("/api/sill", { method: "PUT", body: { plant }, schema: plantsSchema, owner: username }),
        isDone: ({ plants }) => plants.some((entry) => entry.plant === plant && entry.onSill),
        failed: `The ${plantName(plant)} stayed on the shelf`,
        unknown: `The ${plantName(plant)} may be on the sill already. Open Plants again in a moment to see.`,
      }),
    [change, username],
  );

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  return { plants, loadError, retry, buy, putOnSill };
}
