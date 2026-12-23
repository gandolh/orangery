import type { PlantEntry, PlantId, Plants } from "@orangery/shared";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui/Button";
import { CoinIcon } from "../../components/ui/icons";
import { PlantPicture } from "./PlantPicture";
import { usePlants } from "./usePlants";
import { coinsText, plantName, plantTitle, stageLine } from "./words";

const ROW = "flex items-center gap-4 rounded-card border border-hairline bg-surface p-3 shadow-card";
/** A plant in a square of window, standing on a plank of the sill's wood. */
const PICTURE = "size-shelf-sprite box-content flex-none rounded-control border-b-6 border-sill bg-window";
const WRAP = "whitespace-normal text-left";

export interface PlantsViewProps {
  plants: Plants;
  onBuy: (plant: PlantId) => Promise<boolean>;
  onPutOnSill: (plant: PlantId) => Promise<boolean>;
}

function ShelfRow({ entry, onPutOnSill }: { entry: PlantEntry; onPutOnSill: (plant: PlantId) => Promise<void> }) {
  return (
    <li className={ROW}>
      <PlantPicture plant={entry.plant} stage={entry.stage} mood="content" still className={PICTURE} />
      <div className="flex min-w-0 flex-col items-start gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 data-focus={`name-${entry.plant}`} tabIndex={-1} className="text-body font-semibold">
            {plantTitle(entry.plant)}
          </h3>
          <p className="text-small text-muted">{stageLine(entry.stage, entry.fullDays)}</p>
        </div>
        {entry.onSill ? (
          <p className="rounded-pill bg-accent-tint px-2.5 py-0.5 text-label font-semibold text-accent-ink">
            On the sill
          </p>
        ) : (
          <Button size="compact" variant="quiet" className={WRAP} onClick={() => onPutOnSill(entry.plant)}>
            Put the {plantName(entry.plant)} on the sill
          </Button>
        )}
      </div>
    </li>
  );
}

interface ShopRowProps {
  entry: PlantEntry;
  coins: number;
  confirming: boolean;
  onAsk: () => void;
  onCancel: () => void;
  onBuy: () => Promise<void>;
}

function ShopRow({ entry, coins, confirming, onAsk, onCancel, onBuy }: ShopRowProps) {
  const name = plantName(entry.plant);
  const price = coinsText(entry.price);
  const short = entry.price - coins;
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  return (
    <li className={ROW}>
      <PlantPicture plant={entry.plant} stage="seed" mood="content" still className={PICTURE} />
      <div className="flex min-w-0 flex-col items-start gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-body font-semibold">{plantTitle(entry.plant)}</h3>
          <p className="flex items-center gap-1 text-small font-semibold text-coin">
            <CoinIcon size={14} />
            {price}
          </p>
        </div>
        {confirming ? (
          <div className="flex flex-col items-start gap-2">
            <p className="text-small text-ink-2">
              Spend {price} of your {coinsText(coins)} on the {name}?
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                ref={confirmRef}
                size="compact"
                variant="primary"
                className={WRAP}
                data-agent-confirm={`Spends ${price} on the ${name}`}
                onClick={onBuy}
              >
                Buy the {name}
              </Button>
              <Button size="compact" variant="quiet" onClick={onCancel}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button
              data-focus={`ask-${entry.plant}`}
              size="compact"
              variant="quiet"
              className={WRAP}
              disabled={short > 0}
              focusableWhenDisabled
              onClick={onAsk}
            >
              Buy the {name} for {price}
            </Button>
            {short > 0 && <p className="text-small text-muted">{coinsText(short)} to go</p>}
          </>
        )}
      </div>
    </li>
  );
}

function Offer({
  plant,
  onPutOnSill,
  onDismiss,
}: {
  plant: PlantId;
  onPutOnSill: () => Promise<void>;
  onDismiss: () => void;
}) {
  const name = plantName(plant);
  return (
    <div className="flex flex-col items-start gap-3 rounded-card bg-accent-tint p-4">
      <p data-focus={`bought-${plant}`} tabIndex={-1} className="text-body text-accent-ink">
        The {name} is on the shelf, as a seed. It grows on the sill.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" className={WRAP} onClick={onPutOnSill}>
          Put the {name} on the sill
        </Button>
        <Button variant="quiet" onClick={onDismiss}>
          Not now
        </Button>
      </div>
    </div>
  );
}

export function PlantsView({ plants, onBuy, onPutOnSill }: PlantsViewProps) {
  const [confirming, setConfirming] = useState<PlantId | null>(null);
  const [offer, setOffer] = useState<PlantId | null>(null);
  const [said, setSaid] = useState("");
  const shelf = plants.plants.filter((entry) => entry.owned);
  const shop = plants.plants.filter((entry) => !entry.owned);
  const offered =
    offer !== null && !plants.plants.some((entry) => entry.plant === offer && entry.onSill) ? offer : null;
  const page = useRef<HTMLElement>(null);
  /** The `data-focus` of what takes the focus once it is drawn, when the button that had it is gone. */
  const focusNext = useRef<string | null>(null);

  useEffect(() => {
    if (focusNext.current === null) return;
    const next = page.current?.querySelector<HTMLElement>(`[data-focus="${focusNext.current}"]`);
    if (!next) return;
    focusNext.current = null;
    next.focus();
  });

  const buy = async (plant: PlantId) => {
    if (await onBuy(plant)) {
      focusNext.current = `bought-${plant}`;
      setOffer(plant);
      setSaid(`Bought the ${plantName(plant)}.`);
    } else {
      focusNext.current = `ask-${plant}`;
    }
    setConfirming(null);
  };

  const putOnSill = async (plant: PlantId) => {
    if (await onPutOnSill(plant)) {
      focusNext.current = `name-${plant}`;
      setOffer(null);
      setSaid(`The ${plantName(plant)} is on the sill.`);
    }
  };

  return (
    <section ref={page} className="flex flex-col gap-6" aria-labelledby="plants-heading">
      <hgroup className="flex flex-col gap-1">
        <h1 id="plants-heading" className="text-title leading-tight font-bold tracking-title">
          Plants
        </h1>
        <p className="flex items-center gap-1.5 text-body font-semibold text-coin">
          <CoinIcon />
          {coinsText(plants.coins)}
        </p>
      </hgroup>
      <p className="text-small leading-body text-muted">
        Every full day pays coins: the first day of a streak pays 1, the second 2, and so on, up to 10 a day. Only the
        plant on the sill grows.
      </p>
      <p role="status" className="sr-only">
        {said}
      </p>

      <section className="flex flex-col gap-3" aria-labelledby="shelf-heading">
        <h2 id="shelf-heading" className="text-heading font-semibold">
          The shelf
        </h2>
        <ul className="flex flex-col gap-3">
          {shelf.map((entry) => (
            <ShelfRow key={entry.plant} entry={entry} onPutOnSill={putOnSill} />
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="shop-heading">
        <h2 id="shop-heading" className="text-heading font-semibold">
          The seed shop
        </h2>
        {offered !== null && (
          <Offer
            plant={offered}
            onPutOnSill={() => putOnSill(offered)}
            onDismiss={() => {
              focusNext.current = `name-${offered}`;
              setOffer(null);
            }}
          />
        )}
        {shop.length === 0 ? (
          <p className="text-body text-muted">Every plant is on the shelf.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {shop.map((entry) => (
              <ShopRow
                key={entry.plant}
                entry={entry}
                coins={plants.coins}
                confirming={confirming === entry.plant}
                onAsk={() => setConfirming(entry.plant)}
                onCancel={() => {
                  focusNext.current = `ask-${entry.plant}`;
                  setConfirming(null);
                }}
                onBuy={() => buy(entry.plant)}
              />
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

export function PlantsPage() {
  const { plants, loadError, retry, buy, putOnSill } = usePlants();

  useEffect(() => {
    document.title = "Plants · Orangery";
  }, []);

  if (plants === null) {
    if (loadError === null) {
      return (
        <p className="text-body text-muted" aria-busy="true">
          Loading the plants…
        </p>
      );
    }
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-body text-ink-2">{loadError.message}</p>
        <Button onClick={retry}>Try again</Button>
      </div>
    );
  }
  return <PlantsView plants={plants} onBuy={buy} onPutOnSill={putOnSill} />;
}
