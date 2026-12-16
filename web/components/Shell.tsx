"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useData } from "./DataProvider";
import { getBrowserClient } from "@/lib/supabase/client";
import { longToday } from "@/lib/dates";
import { getCapability } from "@/lib/claude-runtime";

export const NAV = [
  { href: "/", label: "Hoy", short: "Hoy", icon: "ph ph-sun-horizon" },
  { href: "/entreno", label: "Entreno y peso", short: "Entreno", icon: "ph ph-barbell" },
  { href: "/finanzas", label: "Finanzas", short: "Plata", icon: "ph ph-credit-card" },
  { href: "/trabajo", label: "Trabajo", short: "Trabajo", icon: "ph ph-briefcase" },
];
export const MORE = [
  { href: "/uni", label: "Universidad", icon: "ph ph-graduation-cap" },
  { href: "/personal", label: "Personal", icon: "ph ph-user" },
];
const ALIASES: Record<string, string> = { "/salud": "/entreno" };

/** Marco de la app: barra lateral en la compu; barra superior + pestañas abajo en el celular. */
export function Shell({ children }: { children: React.ReactNode }) {
  const raw = usePathname();
  const path = ALIASES[raw] ?? raw;
  const router = useRouter();
  const { mode, error, clearError, exportBackup, importBackup } = useData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  // La fecha depende de la hora del cliente: se pinta después de hidratar.
  const [date, setDate] = useState("");
  useEffect(() => setDate(longToday()), []);
  useEffect(() => setSheet(false), [path]);

  const download = async () => {
    const filename = `diego-os-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    const data = exportBackup();
    const downloads = await getCapability("downloads");
    if (downloads) {
      try {
        await downloads.save({ filename, data });
      } catch (e) {
        if ((e as { code?: string })?.code !== "declined") setNote("No se pudo descargar el respaldo en esta vista.");
      }
      return;
    }
    const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const pickFile = async (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = "";
    if (file) setPendingImport(await file.text());
  };
  const logout = async () => {
    await getBrowserClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  const syncLabel = mode === "claude" ? "Sincronizado en claude.ai" : mode === "supabase" ? "Conectado a Supabase" : "Guardado en este navegador";
  const backupButtons =
    mode !== "supabase" ? (
      <div style={{ display: "flex", gap: 6 }}>
        <button className="btn btn-secondary" style={{ fontSize: 12, flex: 1 }} onClick={download} title="Descargar respaldo (.json)">
          <i className="ph ph-download-simple" /> Respaldo
        </button>
        <button className="btn btn-secondary btn-icon" aria-label="Importar respaldo" title="Importar respaldo (.json)" onClick={() => fileRef.current?.click()}>
          <i className="ph ph-upload-simple" />
        </button>
      </div>
    ) : (
      <button className="btn btn-secondary" style={{ fontSize: 12 }} onClick={logout}>
        <i className="ph ph-sign-out" /> Cerrar sesión
      </button>
    );

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Navegación">
        <div className="brand">
          <div className="brand-mark">D</div>
          <div>
            <div className="brand-name">Diego OS</div>
            <div className="brand-date">{date}</div>
          </div>
        </div>
        {NAV.map((t) => (
          <Link key={t.href} href={t.href} className="side-link" aria-current={path === t.href ? "page" : undefined}>
            <i className={t.icon} />
            {t.label}
          </Link>
        ))}
        <div className="side-label">Más</div>
        {MORE.map((t) => (
          <Link key={t.href} href={t.href} className="side-link" aria-current={path === t.href ? "page" : undefined}>
            <i className={t.icon} />
            {t.label}
          </Link>
        ))}
        <div className="side-foot">
          <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <span className={`status-dot${mode !== "demo" ? " on" : ""}`} /> {syncLabel}
          </span>
          {backupButtons}
        </div>
      </aside>

      <div style={{ minWidth: 0 }}>
        <header className="topbar">
          <div className="brand-mark" style={{ width: 28, height: 28, fontSize: 13 }}>
            D
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 500 }}>Diego OS</div>
            <div className="brand-date ellipsis">{date}</div>
          </div>
          <span className={`status-dot${mode !== "demo" ? " on" : ""}`} style={{ marginLeft: "auto" }} title={syncLabel} />
        </header>

        {(pendingImport !== null || note || error) && (
          <div style={{ maxWidth: 1180, margin: "12px auto 0", padding: "0 24px", display: "flex", flexDirection: "column", gap: 8, fontSize: 13 }}>
            {pendingImport !== null && (
              <div role="alertdialog" aria-label="Confirmar importación" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span>Importar el respaldo reemplaza todos tus datos actuales.</span>
                <button
                  className="btn btn-secondary btn-danger"
                  onClick={async () => {
                    const json = pendingImport;
                    setPendingImport(null);
                    await importBackup(json);
                  }}
                >
                  Reemplazar
                </button>
                <button className="btn btn-ghost" onClick={() => setPendingImport(null)}>
                  Cancelar
                </button>
              </div>
            )}
            {note && (
              <div role="status" className="muted" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <i className="ph ph-info" /> {note}
                <button className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => setNote(null)}>
                  Cerrar
                </button>
              </div>
            )}
            {error && (
              <div role="alert" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="tag tag-outline" style={{ gap: 6 }}>
                  <i className="ph ph-warning" /> No se pudo guardar: {error}
                </span>
                <button className="btn btn-ghost" style={{ fontSize: 12 }} onClick={clearError}>
                  Cerrar
                </button>
              </div>
            )}
          </div>
        )}

        <main className="page">{children}</main>
      </div>

      <nav className="bottom-nav" aria-label="Pestañas">
        {NAV.map((t) => (
          <button key={t.href} onClick={() => router.push(t.href)} aria-current={path === t.href ? "page" : undefined}>
            <i className={path === t.href ? t.icon.replace("ph ", "ph-fill ") : t.icon} />
            {t.short}
          </button>
        ))}
        <button onClick={() => setSheet(true)} aria-current={MORE.some((m) => m.href === path) ? "page" : undefined}>
          <i className="ph ph-dots-three-outline" />
          Más
        </button>
      </nav>

      {sheet && (
        <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setSheet(false)}>
          <div className="sheet" role="dialog" aria-label="Más opciones">
            <div className="sheet-handle" />
            {MORE.map((t) => (
              <button key={t.href} className="side-link" aria-current={path === t.href ? "page" : undefined} onClick={() => router.push(t.href)}>
                <i className={t.icon} />
                {t.label}
              </button>
            ))}
            <div className="small muted" style={{ display: "flex", alignItems: "center", gap: 7, padding: "12px 10px 8px" }}>
              <span className={`status-dot${mode !== "demo" ? " on" : ""}`} /> {syncLabel}
            </div>
            <div style={{ padding: "0 6px" }}>{backupButtons}</div>
          </div>
        </div>
      )}
      <input ref={fileRef} id="import-backup" type="file" accept="application/json,.json" hidden onChange={(e) => pickFile(e.target.files?.[0])} />
    </div>
  );
}
