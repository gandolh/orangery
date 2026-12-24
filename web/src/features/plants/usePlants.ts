import { plantsSchema, type PlantId, type Plants } from "@orangery/shared";
import { useCallback, useEffect, useState } from "react";
import { notify } from "../../components/ui/Overlays";
import { ApiError, apiRequest, isApiError } from "../../lib/api";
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

function asApiError(error: unknown): ApiError {
  if (isApiError(error)) return error;
  return new ApiError(0, "bad_response", "Something went wrong on this page. Reload it.", { cause: error });
}

/**
 * Whether the server may have done what was asked, whatever this says: it wasn't reached or was too slow, it is in
 * trouble, or it did the work and sent an answer this page can't read. A 429 says that nothing was done.
 */
function leavesItOpen({ code, status }: ApiError): boolean {
  if (code === "network" || status >= 500) return true;
  return code === "bad_response" && status >= 200 && status < 300;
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

function loadPlants(signal?: AbortSignal): Promise<Plants> {
  return apiRequest("/api/plants", { schema: plantsSchema, signal });
}

function sayFailed(title: string, description: string): void {
  notify(title, { description, urgent: true });
}

/** The shelf and the seed shop for the signed-in owner. Plants change only online: coins are the server's to count. */
export function usePlants(): PlantsHandle {
  const [plants, setPlants] = useState<Plants | null>(null);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [attempt, setAttempt] = useState(0);
  // False while the server couldn't be asked who is signed in; the list is read again once it can.
  const { checked } = useOwner();

  useEffect(() => {
    const controller = new AbortController();
    loadPlants(controller.signal).then(
      (answer) => {
        setPlants(answer);
        setLoadError(null);
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setLoadError(asApiError(error));
      },
    );
    return () => controller.abort();
  }, [attempt, checked]);

  /** Makes a change; true when it was done. An answer that leaves it open is settled by the list of the plants. */
  const change = useCallback(async ({ request, isDone, failed, unknown }: Change): Promise<boolean> => {
    let failure: ApiError;
    try {
      setPlants(await request());
      return true;
    } catch (error) {
      failure = asApiError(error);
    }
    if (!leavesItOpen(failure)) {
      if (failure.code !== "signed_out") sayFailed(failed, failure.message);
      setAttempt((count) => count + 1);
      return false;
    }
    try {
      const found = await loadPlants();
      setPlants(found);
      if (isDone(found)) return true;
      sayFailed(failed, failure.message);
    } catch (error) {
      if (!isApiError(error, "signed_out")) sayFailed("Orangery didn't hear back", unknown);
    }
    return false;
  }, []);

  const buy = useCallback(
    (plant: PlantId) =>
      change({
        request: () => apiRequest("/api/plants", { method: "POST", body: { plant }, schema: plantsSchema }),
        isDone: ({ plants }) => plants.some((entry) => entry.plant === plant && entry.owned),
        failed: `The ${plantName(plant)} wasn't bought`,
        unknown: `The ${plantName(plant)} may be on the shelf already. Open Plants again in a moment to see.`,
      }),
    [change],
  );

  const putOnSill = useCallback(
    (plant: PlantId) =>
      change({
        request: () => apiRequest("/api/sill", { method: "PUT", body: { plant }, schema: plantsSchema }),
        isDone: ({ plants }) => plants.some((entry) => entry.plant === plant && entry.onSill),
        failed: `The ${plantName(plant)} stayed on the shelf`,
        unknown: `The ${plantName(plant)} may be on the sill already. Open Plants again in a moment to see.`,
      }),
    [change],
  );

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  return { plants, loadError, retry, buy, putOnSill };
}
