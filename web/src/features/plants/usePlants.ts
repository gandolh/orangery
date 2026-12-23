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

/** The shelf and the seed shop for the signed-in owner. Plants change only online: coins are the server's to count. */
export function usePlants(): PlantsHandle {
  const [plants, setPlants] = useState<Plants | null>(null);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [attempt, setAttempt] = useState(0);
  // False while the server couldn't be asked who is signed in; the list is read again once it can.
  const { checked } = useOwner();

  useEffect(() => {
    const controller = new AbortController();
    apiRequest("/api/plants", { schema: plantsSchema, signal: controller.signal }).then(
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

  const change = useCallback(async (title: string, request: () => Promise<Plants>): Promise<boolean> => {
    try {
      setPlants(await request());
      return true;
    } catch (error) {
      const failure = asApiError(error);
      if (failure.code !== "signed_out") notify(title, { description: failure.message, urgent: true });
      setAttempt((count) => count + 1);
      return false;
    }
  }, []);

  const buy = useCallback(
    (plant: PlantId) =>
      change(`The ${plantName(plant)} wasn't bought`, () =>
        apiRequest("/api/plants", { method: "POST", body: { plant }, schema: plantsSchema }),
      ),
    [change],
  );

  const putOnSill = useCallback(
    (plant: PlantId) =>
      change(`The ${plantName(plant)} stayed on the shelf`, () =>
        apiRequest("/api/sill", { method: "PUT", body: { plant }, schema: plantsSchema }),
      ),
    [change],
  );

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  return { plants, loadError, retry, buy, putOnSill };
}
