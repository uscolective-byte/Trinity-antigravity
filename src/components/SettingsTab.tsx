import React, { useState } from "react";

type EnvMode = "development" | "production";

export const SettingsTab: React.FC = () => {
  const [env, setEnv] = useState<EnvMode>("development");
  const [truthPolicy, setTruthPolicy] = useState(true);
  const [basterixPath, setBasterixPath] = useState("C:\\Trinity_World");
  const [confirmProd, setConfirmProd] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const save = () => {
    if (env === "production" && confirmProd !== "AURU.SPACE") {
      setMsg("Pre uloženie v PROD napíšte AURU.SPACE.");
      return;
    }
    setConfirmProd("");
    setMsg(`Uložené pre ${env === "production" ? "PROD (auru.space / trinity-v03)" : "DEV (auru.dev / trinity-development)"}`);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <h2 className="text-base font-semibold">TRINITY Settings — {env === "production" ? "PROD · auru.space" : "DEV · auru.dev"}</h2>
        <div className="flex gap-2">
          <button type="button" onClick={() => setEnv("development")} className={`rounded px-3 py-1 text-xs ${env === "development" ? "bg-emerald-600 text-white" : "bg-slate-800 text-slate-300"}`}>DEV (auru.dev)</button>
          <button type="button" onClick={() => setEnv("production")} className={`rounded px-3 py-1 text-xs ${env === "production" ? "bg-amber-600 text-white" : "bg-slate-800 text-slate-300"}`}>PROD (auru.space)</button>
        </div>
      </div>
      <div className="mt-4 space-y-4 text-xs">
        <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 p-3">
          <span>Strict Truth Policy (Anti-Hallucination)</span>
          <input type="checkbox" disabled={env === "production"} checked={truthPolicy} onChange={(e) => setTruthPolicy(e.target.checked)} />
        </label>
        <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 p-3">
          <span>PC Basterix Root</span>
          <input type="text" value={basterixPath} onChange={(e) => setBasterixPath(e.target.value)} className="w-56 rounded border border-slate-700 bg-slate-950 px-2 py-1" />
        </div>
        {env === "production" && (
          <input type="text" value={confirmProd} onChange={(e) => setConfirmProd(e.target.value)} placeholder="Napíšte AURU.SPACE" className="w-48 rounded border border-amber-700 bg-slate-950 px-2 py-1" />
        )}
        <button type="button" onClick={save} className="rounded-lg bg-sky-600 px-4 py-1.5 font-medium text-white hover:bg-sky-500">Save &amp; Apply</button>
        {msg && <p className="text-sky-300">{msg}</p>}
      </div>
    </div>
  );
};
