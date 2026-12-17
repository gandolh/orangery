import { Overlays } from "./components/ui/Overlays";
import { AuthGate } from "./features/auth";
import { AppShell } from "./layout/AppShell";

export function App() {
  return (
    <>
      <AuthGate>
        <AppShell />
      </AuthGate>
      <Overlays />
    </>
  );
}
