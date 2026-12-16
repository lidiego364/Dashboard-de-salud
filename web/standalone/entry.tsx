// Punto de entrada de la versión de un solo archivo (diego-os.html).
// Reutiliza las mismas páginas y componentes de la app Next.js.
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { DataProvider } from "@/components/DataProvider";
import { Shell } from "@/components/Shell";
import HoyPage from "@/app/(app)/page";
import UniPage from "@/app/(app)/uni/page";
import EntrenoPage from "@/app/(app)/entreno/page";
import FinanzasPage from "@/app/(app)/finanzas/page";
import TrabajoPage from "@/app/(app)/trabajo/page";
import PersonalPage from "@/app/(app)/personal/page";
import { usePathname } from "next/navigation";
import { ErrorBoundary } from "./ErrorBoundary";

const PAGES: Record<string, () => React.ReactNode> = {
  "/": HoyPage,
  "/uni": UniPage,
  "/entreno": EntrenoPage,
  "/salud": EntrenoPage,
  "/finanzas": FinanzasPage,
  "/trabajo": TrabajoPage,
  "/personal": PersonalPage,
};

function App() {
  const path = usePathname();
  const Page = PAGES[path] ?? HoyPage;
  useEffect(() => {
    try {
      window.scrollTo(0, 0);
    } catch {}
  }, [path]);
  return (
    <DataProvider>
      <div className="app-bg">
        <Shell>
          <ErrorBoundary resetKey={path}>
            <Page />
          </ErrorBoundary>
        </Shell>
      </div>
    </DataProvider>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
