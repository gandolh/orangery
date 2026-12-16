import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./styles/index.css";

import { createOrangeryAgent, offerToBrowserAgent } from "./agent";
import { App } from "./App";
import { registerWorker } from "./lib/worker";
import { matchRoute, navigate } from "./router";

const root = document.getElementById("root");
if (root === null) throw new Error("index.html has no #root");

// Before the first render: the bridge hears ui-sdk's components as they are made.
offerToBrowserAgent(createOrangeryAgent());

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerWorker((path) => {
  navigate(matchRoute(path) ?? "today");
});
