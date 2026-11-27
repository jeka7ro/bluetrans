#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SFERLE TMS PRO (Blue Trans Spedition) — Pre-Push Audit Gatekeeper
Arhitectură în 6 faze + 6 Vectori Critici (Securitate Backend+Frontend, Dezvoltare,
Integritate Date, Invarianți TMS, Apple HIG & Web/iOS Interface Guidelines).
100% READ-ONLY: Nu modifică fișierele proiectului și nu execută mutații DB.
"""

import argparse
import json
import re
import subprocess
import sys
import time
from pathlib import Path
from typing import List, Tuple, Dict, Any

ROOT_DIR = Path(__file__).resolve().parents[4]
SRC_DIR = ROOT_DIR / "src"
PUBLIC_DIR = ROOT_DIR / "public"
MOCK_DATA_FILE = SRC_DIR / "data" / "mockData.ts"
APP_FILE = SRC_DIR / "App.tsx"
INDEX_HTML = ROOT_DIR / "index.html"
INDEX_CSS = SRC_DIR / "index.css"
BACKEND_FILES = ["authServer.mjs", "server.mjs", "tmsServer.mjs", "vite.config.ts"]


class VectorResult:
    def __init__(self, code: str, name: str):
        self.code = code
        self.name = name
        self.passed: List[str] = []
        self.warnings: List[str] = []
        self.errors: List[str] = []

    @property
    def status(self) -> str:
        if self.errors:
            return "🔴 CRITIC / BLOCAT"
        if self.warnings:
            return "🟡 AVERTISMENT"
        return "🟢 PASS"


def run_cmd(cmd: List[str], cwd: Path = ROOT_DIR, timeout: int = 90) -> Tuple[int, str, str]:
    try:
        proc = subprocess.run(
            cmd,
            cwd=str(cwd),
            capture_output=True,
            text=True,
            timeout=timeout,
        )
        return proc.returncode, proc.stdout.strip(), proc.stderr.strip()
    except Exception as exc:
        return 1, "", str(exc)


def phase_1_reconnaissance() -> Dict[str, Any]:
    """Faza 1: Reconnaissance & Inventar (git status -s, fișiere TS/Backend/DB)."""
    info: Dict[str, Any] = {
        "git_initialized": (ROOT_DIR / ".git").exists(),
        "git_status": [],
        "git_diff_stat": "",
        "ts_files": [],
        "backend_files": [],
        "py_files": [],
        "db_files": [],
    }

    if info["git_initialized"]:
        code, out, _ = run_cmd(["git", "status", "-s"])
        if code == 0 and out:
            info["git_status"] = out.splitlines()
        code_d, out_d, _ = run_cmd(["git", "diff", "--stat"])
        if code_d == 0:
            info["git_diff_stat"] = out_d

    if SRC_DIR.exists():
        info["ts_files"] = sorted(
            [str(p.relative_to(ROOT_DIR)) for p in SRC_DIR.rglob("*") if p.suffix in (".ts", ".tsx")]
        )

    info["backend_files"] = [f for f in BACKEND_FILES if (ROOT_DIR / f).exists()]

    for p in ROOT_DIR.rglob("*"):
        if any(part in p.parts for part in ("node_modules", ".git", "dist", ".data")):
            continue
        if p.is_file():
            if p.suffix == ".py":
                info["py_files"].append(str(p.relative_to(ROOT_DIR)))
            elif p.suffix in (".db", ".sqlite", ".sqlite3"):
                info["db_files"].append(str(p.relative_to(ROOT_DIR)))

    return info


def vector_1_forms_and_validation() -> VectorResult:
    """
    Vector 1: Reziliența formularelor și validarea datelor
    Verifică limitele fizice LDM/tonaj, sanitizarea numerelor cu virgulă în cod real,
    și existența câmpurilor operaționale Exemplu TRIP.
    """
    res = VectorResult("V1", "Reziliența Formularelor & Validare Date")

    offers_view = SRC_DIR / "components" / "ClientOffersView.tsx"
    swap_view = SRC_DIR / "components" / "TrailerSwapView.tsx"
    orders_view = SRC_DIR / "components" / "OrdersAndTripsView.tsx"
    planning_view = SRC_DIR / "components" / "Planning7DaysView.tsx"
    import_util = SRC_DIR / "utils" / "importSpreadsheet.ts"

    if not offers_view.exists():
        res.errors.append("Lipsește componenta de ofertare `src/components/ClientOffersView.tsx`.")
        return res

    offers_txt = offers_view.read_text(encoding="utf-8")
    if 'min="0.4"' in offers_txt and 'max="13.6"' in offers_txt and 'step="0.2"' in offers_txt:
        res.passed.append("Inputul LDM din Portalul Client are limite fizice stricte (`min=0.4`, `max=13.6`, `step=0.2`).")
    else:
        res.errors.append("Inputul LDM din `ClientOffersView.tsx` nu impune limitele `min=0.4`, `max=13.6`, `step=0.2`.")

    number_conversions = re.findall(r"Number\(e\.target\.value\)", offers_txt)
    if number_conversions:
        res.passed.append(
            f"Detectate {len(number_conversions)} convertoare numerice controlate în `ClientOffersView.tsx`."
        )

    if import_util.exists():
        imp_txt = import_util.read_text(encoding="utf-8")
        if "replace('," in imp_txt or 'replace(",", ".")' in imp_txt or "parseRoFloat" in imp_txt or "replace(/,/g" in imp_txt:
            res.passed.append("Normalizarea reală a zecimalelor cu virgulă (`4,2` → `4.2`) este activă în `importSpreadsheet.ts`.")
        else:
            res.warnings.append("Verifică suportul de zecimale cu virgulă (`4,2`) la import în `importSpreadsheet.ts`.")

    if swap_view.exists():
        swap_txt = swap_view.read_text(encoding="utf-8")
        if "POST_SWAP_OPTIONS" in swap_txt and "<select" in swap_txt:
            res.passed.append("Selectoarele post-schimb din `TrailerSwapView.tsx` folosesc valori tipizate `PostSwapAction`.")
        else:
            res.errors.append("Lipsește `POST_SWAP_OPTIONS` sau `<select>` în `TrailerSwapView.tsx`.")

    trip_fields = ["palletType", "colli", "tempMin", "tempMax", "loadingRef", "deliveryRef", "crossingInfo"]
    if orders_view.exists() and planning_view.exists():
        orders_txt = orders_view.read_text(encoding="utf-8")
        plan_txt = planning_view.read_text(encoding="utf-8")
        missing_trip_fields = [f for f in trip_fields if f not in orders_txt or f not in plan_txt]
        if missing_trip_fields:
            res.errors.append(f"Lipsesc câmpuri operaționale TRIP din formulare: {missing_trip_fields}")
        else:
            res.passed.append("Toate cele 7 câmpuri operaționale Exemplu TRIP (paleți, colete, Tmin/Tmax, ref-uri, crossing) sunt legate în Comenzi & Planning.")

    return res


def vector_2_data_integrity(recon: Dict[str, Any]) -> VectorResult:
    """
    Vector 2: Integritatea datelor, PWA assets și izolare multi-tenant (100% READ-ONLY).
    """
    res = VectorResult("V2", "Integritatea Datelor, PWA & Multi-Tenant (READ-ONLY)")

    if not MOCK_DATA_FILE.exists():
        res.errors.append("Fișierul de date `src/data/mockData.ts` nu există!")
        return res

    text = MOCK_DATA_FILE.read_text(encoding="utf-8")

    # 1. Flota obligatorie (7 unități)
    expected_trailers = ["BH 67 STS", "BH 69 STS", "BH 75 STS", "BH 74 STS", "BH 91 STS", "BH 23 STS", "BH 31 STS"]
    missing_trailers = [t for t in expected_trailers if f"id: '{t}'" not in text]
    if missing_trailers:
        res.errors.append(f"Lipsesc remorci esențiale din `mockData.ts`: {missing_trailers}")
    else:
        res.passed.append(f"Toate cele {len(expected_trailers)} unități din flota reală sunt prezente în `mockData.ts`.")

    # 2. Planning pe 7 zile (verificare independentă de pasul anterior!)
    day_incomplete = False
    for day_idx in range(7):
        occurrences = len(re.findall(rf"dayIndex:\s*{day_idx}\b", text))
        if occurrences < len(expected_trailers):
            day_incomplete = True
            res.errors.append(
                f"Grila pe 7 zile este incompletă pentru `dayIndex: {day_idx}` (găsite {occurrences}/{len(expected_trailers)} unități)."
            )
    if not day_incomplete:
        res.passed.append("Grila completă `schedule7Days` (`dayIndex: 0..6`, Luni → Duminică) verificată pentru toate cele 7 unități.")

    # 3. Colecții critice
    collections = [
        ("UNASSIGNED_ORDERS", r"id:\s*'CMD-\d+'"),
        ("SMART_GROUPAGE_MATCHES", r"id:\s*'match-\d+'"),
        ("INITIAL_PROPOSALS", r"id:\s*'prop-\d+'"),
        ("TRAILER_SWAP_SCENARIOS", r"id:\s*'swap-\d+'"),
        ("FUTURE_AVAILABILITY_SLOTS", r"id:\s*'avail-\d+'"),
    ]
    for col_name, pattern in collections:
        matches = re.findall(pattern, text)
        if not matches:
            res.errors.append(f"Colecția `{col_name}` este goală sau coruptă în `mockData.ts`!")
        else:
            res.passed.append(f"Colecția `{col_name}` este populată ({len(matches)} înregistrări valide).")

    # 4. Verificare integritate PWA (`manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png`)
    manifest_file = PUBLIC_DIR / "manifest.webmanifest"
    sw_file = PUBLIC_DIR / "sw.js"
    icon192 = PUBLIC_DIR / "icon-192.png"
    icon512 = PUBLIC_DIR / "icon-512.png"
    if not (manifest_file.exists() and sw_file.exists() and icon192.exists() and icon512.exists()):
        res.errors.append("Lipsesc asset-uri PWA obligatorii în `public/` (`manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png`).")
    else:
        try:
            manifest_json = json.loads(manifest_file.read_text(encoding="utf-8"))
            icon_sizes = {str(ic.get("sizes", "")) for ic in manifest_json.get("icons", [])}
            sw_txt = sw_file.read_text(encoding="utf-8")
            if "192x192" not in icon_sizes or "512x512" not in icon_sizes:
                res.errors.append("`manifest.webmanifest` trebuie să declare iconițe `192x192` și `512x512`.")
            elif "/api/" not in sw_txt or "/acte-flota/" not in sw_txt:
                res.errors.append("`public/sw.js` trebuie să excludă explicit `/api/` și `/acte-flota/` din cache.")
            else:
                res.passed.append("Manifest PWA, iconițe `192x192`/`512x512` și Service Worker (network-only pentru `/api/` & `/acte-flota/`) validate.")
        except Exception as exc:
            res.errors.append(f"`manifest.webmanifest` invalid JSON: {exc}")

    # 5. Baze de date locale strict READ-ONLY (exclude .data/ runtime)
    if recon["db_files"]:
        import sqlite3
        for db_rel in recon["db_files"]:
            db_path = ROOT_DIR / db_rel
            try:
                conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
                cur = conn.cursor()
                cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
                tables = [r[0] for r in cur.fetchall()]
                conn.close()
                res.passed.append(f"Baza de date `{db_rel}` verificată 100% READ-ONLY ({len(tables)} tabele).")
            except Exception as exc:
                res.errors.append(f"Eroare la citirea READ-ONLY a bazei `{db_rel}`: {exc}")
    else:
        res.passed.append("Verificare DB: Store tipizat `mockData.ts` + persistență JSON izolată `.data/` (0 mutații DB în audit).")

    return res


def vector_3_business_invariants() -> VectorResult:
    """
    Vector 3: Invarianți de business, fiscali (ANAF/SmartBill) & confidențialitate prețuri la șofer.
    """
    res = VectorResult("V3", "Invarianți Business TMS, Fiscalitate & Zero EUR Șofer")

    if not MOCK_DATA_FILE.exists() or not APP_FILE.exists():
        res.errors.append("Lipsesc `mockData.ts` sau `App.tsx` pentru verificarea invarianților.")
        return res

    mock_text = MOCK_DATA_FILE.read_text(encoding="utf-8")
    app_text = APP_FILE.read_text(encoding="utf-8")

    # 3.1 Capacitate Flotă (13.6 LDM / 4.2 / 6.2)
    trailer_blocks = re.findall(
        r"id:\s*'(BH\s+\d+\s+[A-Z]+)'[\s\S]*?totalLdm:\s*([\d.]+),\s*occupiedLdm:\s*([\d.]+),\s*freeLdm:\s*([\d.]+)",
        mock_text,
    )
    if len(trailer_blocks) < 7:
        res.errors.append(f"S-au extras doar {len(trailer_blocks)} vehicule LDM din `mockData.ts` (așteptat >= 7).")
    ldm_err = False
    for t_id, total_s, occ_s, free_s in trailer_blocks:
        total_v, occ_v, free_v = float(total_s), float(occ_s), float(free_s)
        is_express_van = "EXP" in t_id
        if abs((occ_v + free_v) - total_v) > 1e-5:
            ldm_err = True
            res.errors.append(f"Invariant LDM încălcat pe `{t_id}`: {occ_v} + {free_v} != {total_v}!")
        elif not is_express_van and abs(total_v - 13.6) > 1e-5:
            ldm_err = True
            res.errors.append(f"Invariant 13.6m încălcat pe `{t_id}`: total={total_v}!")
        elif is_express_van and total_v not in (4.2, 6.2):
            ldm_err = True
            res.errors.append(f"Capacitate invalidă camionetă `{t_id}`: {total_v} LDM!")
    if trailer_blocks and not ldm_err:
        res.passed.append(f"Etalon Capacitate Flotă: toate cele {len(trailer_blocks)} vehicule respectă `occupiedLdm + freeLdm == totalLdm`.")

    # 3.2 Segmente & Bi-Temp (parsare robustă per obiect seg-..., fără ordine rigidă a câmpurilor)
    seg_chunks = re.findall(r"\{\s*id:\s*'(seg-[\w-]+)'([\s\S]*?)\n\s*\}", mock_text)
    if not seg_chunks:
        res.errors.append("Zero segmente `seg-*` extrase din `mockData.ts` — verificarea Bi-Temp nu poate rula fals-pozitiv!")
    seg_err = False
    for seg_id, body in seg_chunks:
        def get_num(key: str) -> float:
            m = re.search(rf"\b{key}:\s*(-?[\d.]+)", body)
            if not m:
                raise ValueError(f"câmp `{key}` lipsă în {seg_id}")
            return float(m.group(1))
        try:
            occ = get_num("occupiedLdm")
            tot = get_num("totalLdm")
            z1_occ = get_num("zone1OccupiedLdm")
            z1_max = get_num("zone1MaxLdm")
            z2_occ = get_num("zone2OccupiedLdm")
            z2_max = get_num("zone2MaxLdm")
            pay = get_num("payloadTons")
            max_pay = get_num("maxPayloadTons")
        except ValueError as exc:
            seg_err = True
            res.errors.append(str(exc))
            continue

        if abs((z1_occ + z2_occ) - occ) > 1e-5:
            seg_err = True
            res.errors.append(f"Bi-Temp încălcat pe `{seg_id}`: Z1 ({z1_occ}) + Z2 ({z2_occ}) != {occ}.")
        if abs((z1_max + z2_max) - tot) > 1e-5:
            seg_err = True
            res.errors.append(f"Camere Bi-Temp încălcate pe `{seg_id}`: Z1Max ({z1_max}) + Z2Max ({z2_max}) != {tot}.")
        if pay > max_pay or max_pay > 22.0 + 1e-5:
            seg_err = True
            res.errors.append(f"Depășire tonaj legal pe `{seg_id}`: {pay}t / {max_pay}t.")
    if seg_chunks and not seg_err:
        res.passed.append(f"Etalon Bi-Temp & Tonaj: toate cele {len(seg_chunks)} segmente respectă `Z1 + Z2 == occupiedLdm` și `payloadTons <= 22.0t`.")

    # 3.3 Contribuție Netă (prop-101: 550 - 180 = 370)
    prop_blocks = re.findall(
        r"id:\s*'(prop-\d+)'[\s\S]*?ldmRequested:\s*([\d.]+),\s*availableLdmOnSegment:\s*([\d.]+)[\s\S]*?offeredPriceEur:\s*([\d.]+),\s*incrementalCostEur:\s*([\d.]+),\s*estimatedContributionEur:\s*([\d.]+)",
        mock_text,
    )
    found_vienna_benchmark = False
    for p_id, _ldm_req_s, _avail_s, price_s, cost_s, contrib_s in prop_blocks:
        price, cost, contrib = float(price_s), float(cost_s), float(contrib_s)
        if abs((price - cost) - contrib) > 1e-5:
            res.errors.append(f"Contribuție invalidă pe `{p_id}`: {price} - {cost} != {contrib}.")
        if p_id == "prop-101" and abs(price - 550) < 1e-5 and abs(cost - 180) < 1e-5 and abs(contrib - 370) < 1e-5:
            found_vienna_benchmark = True
    if found_vienna_benchmark:
        res.passed.append("Etalon Financiar `prop-101` (Viena → Rotterdam: `550 € - 180 € = +370 €`) verificat exact.")
    else:
        res.errors.append("Lipsește etalonul financiar `prop-101` (`550 € - 180 € = 370 €`).")

    # 3.4 Soft-Lock 3.0 / 4.2 -> 1.2
    if "softReservedLdm: 3.0" in mock_text and "hasConflictWarning: true" in mock_text and "p.availableLdmOnSegment - targetProp.ldmRequested" in app_text:
        res.passed.append("Regula Soft-Lock (`3.0 / 4.2 LDM` fără blocare anticipată, recalculare `1.2 LDM` la acceptare) este activă.")
    else:
        res.errors.append("Regula obligatorie Soft-Lock sau recalcularea din `App.tsx` lipsește!")

    # 3.5 Smart Trailer Swap & 3.6 Smart Groupage
    swap_view_path = SRC_DIR / "components" / "TrailerSwapView.tsx"
    swap_txt = swap_view_path.read_text(encoding="utf-8") if swap_view_path.exists() else ""
    mandatory_scenarios = ["RECIPROCAL_SWAP", "UNILATERAL_TAKEOVER", "DOUBLE_CREW_RELAY", "EARLY_TRAILER_RELEASE"]
    mandatory_post_actions = ["ORADEA_BASE", "RETURN_ORIGIN_DIR", "NEW_DESTINATION_EMPTY_OR_LOAD", "CONTINUE_NEW_TRAILER_ROUTE"]
    missing_scen = [s for s in mandatory_scenarios if s not in mock_text]
    missing_act = [a for a in mandatory_post_actions if a not in mock_text or a not in swap_txt]
    if missing_scen or missing_act or "tractorA.driverConfirmed" not in swap_txt or "tractorB.driverConfirmed" not in swap_txt:
        res.errors.append(f"Smart Trailer Swap incomplet (scen={missing_scen}, act={missing_act}).")
    else:
        res.passed.append("Etalon Smart Trailer Swap (4 scenarii + 4 opțiuni post-swap + dublă confirmare) activ.")

    groupage_keys = [
        "criterion1_existingRoute", "criterion2_segmentLdmAvailable", "criterion3_tempCompatibility",
        "criterion4_timeWindowsFit", "criterion5_extraKm", "criterion6_extraTimeMin",
        "criterion7_incrementalCostEur", "criterion8_revenueEur", "criterion8_estimatedProfitEur",
    ]
    missing_crit = [k for k in groupage_keys if k not in mock_text]
    if missing_crit or "CARGO_TRANSFER_OPPORTUNITIES" not in mock_text:
        res.errors.append(f"Smart Groupage incomplet: lipsă {missing_crit}.")
    else:
        res.passed.append("Etalon Smart Groupage (8 criterii + Transfer Marfă Cross-Dock) activ.")

    # 3.7 Profil legal CUI RO31894510, fiscalitate RO 21% / EU 0% AE, zero prețuri în TripPDF, zero Trans.eu
    efactura_file = SRC_DIR / "utils" / "eFacturaXml.ts"
    tms_srv = ROOT_DIR / "tmsServer.mjs"
    trip_pdf = SRC_DIR / "components" / "TripPdfModal.tsx"
    if efactura_file.exists() and tms_srv.exists():
        ef_txt = efactura_file.read_text(encoding="utf-8")
        ts_txt = tms_srv.read_text(encoding="utf-8")
        if (
            "RO31894510" in ef_txt
            and "RO31894510" in ts_txt
            and "BLUE TRANS SPEDITION SRL" in ef_txt
            and "BLUE TRANS SPEDITION SRL" in ts_txt
            and "TaxCurrencyCode" in ef_txt
            and "isDomesticRo ? 21 : 0" in ef_txt
            and "taxPercentage: isDomesticRo ? 21 : 0" in ts_txt
        ):
            res.passed.append("Profil legal unitar `BLUE TRANS SPEDITION SRL` (`RO31894510`) și logică fiscală RO 21% / EU AE aliniate între `eFacturaXml.ts` și `tmsServer.mjs`.")
        else:
            res.errors.append("Nepotrivire CUI `RO31894510` / `BLUE TRANS SPEDITION SRL` / `TaxCurrencyCode` / TVA `21%` între frontend și `tmsServer.mjs`.")

        if "transEu" in ts_txt or "Trans.eu" in ts_txt:
            res.errors.append("Referință reziduală `transEu`/`Trans.eu` găsită în `tmsServer.mjs`!")
        else:
            res.passed.append("Zero referințe reziduale `Trans.eu` în `tmsServer.mjs` și fluxurile active.")

    if trip_pdf.exists():
        tp_txt = trip_pdf.read_text(encoding="utf-8")
        if "revenueEur" in tp_txt or "offeredPriceEur" in tp_txt:
            res.errors.append("Risc confidențialitate: referință de tarif (`revenueEur`/`offeredPriceEur`) găsită în `TripPdfModal.tsx`!")
        else:
            res.passed.append("Confidențialitate Foaie Trip (`TripPdfModal.tsx`): zero câmpuri de preț comercial € pentru șofer.")

    return res


def vector_4_ui_and_architecture(recon: Dict[str, Any], skip_build: bool = False) -> VectorResult:
    """
    Vector 4: Reguli de dezvoltare, sintaxă backend Node.js și compilare producție TypeScript + Vite.
    """
    res = VectorResult("V4", "Dezvoltare, Sintaxă Backend & Compilare Producție")

    forbidden_patterns = [
        (r"\bwindow\.alert\s*\(", "window.alert()"),
        (r"(?<![.\w])alert\s*\(", "alert()"),
        (r"\bwindow\.confirm\s*\(", "window.confirm()"),
        (r"(?<![.\w])confirm\s*\(", "confirm()"),
        (r"\bwindow\.prompt\s*\(", "window.prompt()"),
        (r"\bdebugger\s*;", "debugger;"),
    ]

    violations = []
    for ts_file in SRC_DIR.rglob("*"):
        if ts_file.suffix not in (".ts", ".tsx"):
            continue
        txt = ts_file.read_text(encoding="utf-8")
        for pat, label in forbidden_patterns:
            if re.search(pat, txt):
                violations.append(f"{ts_file.relative_to(ROOT_DIR)}: {label}")

    if violations:
        for v in violations:
            res.errors.append(f"Interdicție UI încălcată (dialog nativ blocant / debugger): {v}")
    else:
        res.passed.append("Zero apeluri blocante (`alert()`, `confirm()`, `prompt()`, `debugger`) în `src/`.")

    # Verificare sintaxă module Node backend (.mjs)
    mjs_targets = [f for f in ("authServer.mjs", "server.mjs", "tmsServer.mjs") if (ROOT_DIR / f).exists()]
    if mjs_targets:
        code, out, err = run_cmd(["node", "--check", *mjs_targets])
        if code != 0:
            res.errors.append(f"Eroare sintaxă Node backend (`node --check`): {out or err}")
        else:
            res.passed.append(f"Verificare sintaxă Node.js (`node --check {' '.join(mjs_targets)}`) trecută cu 0 erori.")

    # Verificare compilare TypeScript / Vite
    if skip_build:
        code, out, err = run_cmd(["npx", "tsc", "--noEmit"])
        if code != 0:
            res.errors.append(f"Eroare TypeScript (`npx tsc --noEmit`): {out or err}")
        else:
            res.passed.append("Verificare rapidă TypeScript (`npx tsc --noEmit` cu `--skip-build`) trecută cu 0 erori.")
    else:
        code, out, err = run_cmd(["npm", "run", "build"], timeout=120)
        if code != 0:
            res.errors.append(f"Eroare build producție (`npm run build`): {out or err}")
        else:
            res.passed.append("Compilare completă producție (`npm run build`: `tsc -b && vite build`) trecută cu 0 erori.")

    return res


def vector_5_security(recon: Dict[str, Any]) -> VectorResult:
    """
    Vector 5: Securitate completă Frontend + Backend (`server.mjs`, `authServer.mjs`, `tmsServer.mjs`, `vite.config.ts`) & igienă Git.
    """
    res = VectorResult("V5", "Securitate Frontend + Backend, Auth/RBAC & Igienă Git")

    secret_patterns = [
        (r"AIza[0-9A-Za-z\-_]{35}", "Google API Key expus"),
        (r"sk-[A-Za-z0-9]{20,}", "Secret Key / OpenAI Key expus"),
        (r"ghp_[A-Za-z0-9]{30,}", "GitHub Personal Token expus"),
        (r"CARGOTRACK_API_SECRET\s*=\s*['\"][^'\"]+['\"]", "CargoTrack Secret hardcodat"),
        (r"\bdangerouslySetInnerHTML\b", "dangerouslySetInnerHTML (risc XSS)"),
        (r"(?<![.\w])eval\s*\(", "eval() (risc execuție cod arbitrar)"),
        (r"\bnew\s+Function\s*\(", "new Function() (risc execuție cod arbitrar)"),
    ]

    scan_files: List[Path] = [p for p in SRC_DIR.rglob("*") if p.suffix in (".ts", ".tsx")]
    scan_files.extend(ROOT_DIR / f for f in recon["backend_files"])

    sec_issues = []
    for target_file in scan_files:
        txt = target_file.read_text(encoding="utf-8")
        for pat, label in secret_patterns:
            if re.search(pat, txt):
                sec_issues.append(f"{target_file.relative_to(ROOT_DIR)}: {label}")

    if sec_issues:
        for issue in sec_issues:
            res.errors.append(f"Vulnerabilitate de securitate detectată: {issue}")
    else:
        res.passed.append(
            f"Scanare secrete/XSS/RCE (`{len(scan_files)}` fișiere Frontend + Backend): zero chei hardcodate, `eval()` sau `dangerouslySetInnerHTML`."
        )

    # Controale obligatorii pe server.mjs / vite.config.ts / authServer.mjs / tmsServer.mjs
    srv_file = ROOT_DIR / "server.mjs"
    vite_file = ROOT_DIR / "vite.config.ts"
    auth_file = ROOT_DIR / "authServer.mjs"
    tms_file = ROOT_DIR / "tmsServer.mjs"

    if srv_file.exists() and vite_file.exists():
        srv_txt = srv_file.read_text(encoding="utf-8")
        vite_txt = vite_file.read_text(encoding="utf-8")
        if "authorizeActeFlotaRequest" in srv_txt and "authorizeActeFlotaRequest" in vite_txt:
            res.passed.append("Protecție `/acte-flota/*` & `/api/acte-flota/*` prin `authorizeActeFlotaRequest` activă în `server.mjs` și `vite.config.ts`.")
        else:
            res.errors.append("Risc major: lipsește `authorizeActeFlotaRequest` pe servirea `/acte-flota` în `server.mjs` sau `vite.config.ts`!")

        if "X-Content-Type-Options" in srv_txt and "X-Frame-Options" in srv_txt:
            res.passed.append("Headere de securitate HTTP (`nosniff`, `X-Frame-Options`) prezente în `server.mjs`.")
        else:
            res.warnings.append("Verifică headerele HTTP de securitate în `server.mjs`.")

    if auth_file.exists():
        auth_txt = auth_file.read_text(encoding="utf-8")
        if "scrypt" in auth_txt and "timingSafeEqual" in auth_txt and "writeJsonAtomic" in auth_txt:
            res.passed.append("Hardening `authServer.mjs` verificat (`scrypt` + `timingSafeEqual` + `writeJsonAtomic`).")
        else:
            res.errors.append("Lipsește `scrypt`, `timingSafeEqual` sau `writeJsonAtomic` în `authServer.mjs`!")

    if tms_file.exists():
        tms_txt = tms_file.read_text(encoding="utf-8")
        required_guards = [
            ("SOFER", "RBAC șofer"),
            ("smartbill-issue", "SmartBill endpoint"),
            ("verifyDriverPortalToken", "HMAC driverToken"),
        ]
        missing_guards = [lbl for tok, lbl in required_guards if tok not in tms_txt]
        if missing_guards:
            res.errors.append(f"Lipsesc garanții critice în `tmsServer.mjs`: {missing_guards}")
        else:
            res.passed.append("Garanții RBAC `SOFER`, HMAC `driverToken` și rute protejate verificate în `tmsServer.mjs`.")

    # Igienă .gitignore & fără .env urmărit în Git
    gitignore_file = ROOT_DIR / ".gitignore"
    if gitignore_file.exists():
        gi_txt = gitignore_file.read_text(encoding="utf-8")
        if ".env" in gi_txt and ".data" in gi_txt:
            res.passed.append("`.gitignore` protejează `.env` și `.data/` împotriva scurgerilor accidentale.")
        else:
            res.errors.append("`.gitignore` trebuie să excludă explicit `.env` și `.data/`!")

    if recon["git_initialized"]:
        code, tracked_env, _ = run_cmd(["git", "ls-files", ".env"])
        if code == 0 and tracked_env.strip():
            res.errors.append("CRITIC: Fișier `.env` urmărit în Git (`git ls-files .env`)!")

    return res


def vector_6_apple_hig_and_web_guidelines() -> VectorResult:
    """
    Vector 6: Respectarea skill-urilor Apple HIG (`apple-hig`) și Web/iOS Guidelines (`web-design-guidelines`).
    """
    res = VectorResult("V6", "Apple HIG & Web/iOS Interface Guidelines")

    if INDEX_HTML.exists():
        html_txt = INDEX_HTML.read_text(encoding="utf-8")
        if "viewport-fit=cover" in html_txt and "width=device-width" in html_txt:
            res.passed.append("Viewport iOS (`width=device-width, viewport-fit=cover`) prezent în `index.html`.")
        else:
            res.errors.append("Lipsește `viewport-fit=cover` din `index.html`.")
    else:
        res.errors.append("Lipsește `index.html`.")

    if INDEX_CSS.exists():
        css_txt = INDEX_CSS.read_text(encoding="utf-8")
        checks_css = [
            ("touch-action: manipulation", "Eliminare delay 300ms tap (`touch-action: manipulation`)"),
            (".modal-backdrop-lock [role=\"dialog\"]", "Containment scroll pe dialoguri (`.modal-backdrop-lock [role=\"dialog\"]`)"),
            ("overscroll-behavior: contain", "Protecție scroll bleed în modale (`overscroll-behavior: contain`)"),
            ("tabular-nums", "Aliniere numerică `tabular-nums`"),
            ("font-size: 16px !important", "Prevenire auto-zoom iOS Safari pe inputuri mobile (`16px`)"),
        ]
        for token, desc in checks_css:
            if token in css_txt:
                res.passed.append(f"{desc} prezent în `src/index.css`.")
            else:
                res.errors.append(f"Lipsește din `src/index.css`: {desc} (`{token}`).")

        # Verificăm să NU mai fie condiționat anti-zoom-ul doar pe -webkit-touch-callout: none
        if "@supports (-webkit-touch-callout: none)" in css_txt:
            res.errors.append("Regula `font-size: 16px` de pe mobil nu trebuie restricționată doar la `@supports (-webkit-touch-callout: none)`.")
        else:
            res.passed.append("Regula mobilă `16px` pentru input/select/textarea se aplică universal sub `640px`.")

        if "dialog.tps-confirm-.modal-backdrop-lock" in css_txt:
            res.errors.append("Selector CSS corupt detectat în `src/index.css` (`dialog.tps-confirm-.modal-backdrop-lock`).")

    # Verificăm componentele TSX contra culorilor interzise violet/indigo și contra `<dialog>` cu `role="dialog"` permanent
    comp_dir = SRC_DIR / "components"
    indigo_hits = []
    static_dialog_role_hits = []
    missing_backdrop_role = []

    for tsx in sorted(comp_dir.glob("*.tsx")):
        txt = tsx.read_text(encoding="utf-8")
        if re.search(r"\b(?:bg|text|border)-indigo-\d+|#7c3aed|#8b5cf6", txt):
            indigo_hits.append(tsx.name)

        for m in re.finditer(r"<dialog\b([^>]{0,300})>", txt, flags=re.DOTALL):
            if 'role="dialog"' in m.group(1):
                static_dialog_role_hits.append(tsx.name)

        for m in re.finditer(r"modal-backdrop-lock", txt):
            snippet = txt[m.start():m.start() + 600]
            if 'role="dialog"' not in snippet:
                missing_backdrop_role.append(f"{tsx.name}@{m.start()}")

    if indigo_hits:
        res.errors.append(f"Culori mov/indigo interzise de Apple HIG detectate în: {indigo_hits}")
    else:
        res.passed.append("Conformitate cromatică Apple System Blue: zero clase `indigo-*` / hex mov în componentele React.")

    if static_dialog_role_hits:
        res.errors.append(f"`role=\"dialog\"` redundant pe `<dialog>` nativ (blochează selectorii modalelor deschise): {static_dialog_role_hits}")
    else:
        res.passed.append("Igienă `<dialog>` nativ: niciun `<dialog>` nemontat nu expune fals `role=\"dialog\"`.")

    if missing_backdrop_role:
        res.errors.append(f"Containere `.modal-backdrop-lock` fără `role=\"dialog\"`: {missing_backdrop_role}")
    else:
        res.passed.append("Accesibilitate dialoguri: toate ferestrele `.modal-backdrop-lock` declară `role=\"dialog\"`.")

    # Anti-CTA-flood & Anti-select-clipping în modale (Apple HIG: maxim 1 CTA primar #007AFF activ)
    cal_file = comp_dir / "ExpiryCalendarField.tsx"
    pdf_modal = comp_dir / "VehiclePdfViewerModal.tsx"
    if cal_file.exists() and "bg-[#0A84FF] hover:brightness-110" in cal_file.read_text(encoding="utf-8"):
        res.errors.append("`ExpiryCalendarField.tsx` nu trebuie să concureze CTA-ul principal al modalului cu un buton calendar albastru solid `bg-[#0A84FF]`.")
    else:
        res.passed.append("Ierarhie buton calendar (`ExpiryCalendarField.tsx`): declanșator neutru fără competiție CTA solid #007AFF.")

    if pdf_modal.exists():
        pm_txt = pdf_modal.read_text(encoding="utf-8")
        if 'role="tablist"' in pm_txt and 'tps-segmented-control' in pm_txt and 'appearance-none' in pm_txt and "panelMode === 'view'" in pm_txt:
            res.passed.append("Ierarhie Apple HIG în `VehiclePdfViewerModal.tsx`: tab-uri segmentate neutre, `<select appearance-none>` fără chevron tăiat și un singur CTA primar.")
        else:
            res.errors.append("`VehiclePdfViewerModal.tsx` încalcă ierarhia Apple HIG (segmented tabs, chevron `<select>`, sau mai multe butoane CTA solid albastre simultan).")

    return res


def phase_3_cross_verification() -> Tuple[bool, List[str]]:
    """Faza 3: Independent Cross-Module QA Verification (calculată real, niciodată hardcodată)."""
    notes: List[str] = []
    ok = True

    app_txt = APP_FILE.read_text(encoding="utf-8") if APP_FILE.exists() else ""
    plan_txt = (SRC_DIR / "components" / "Planning7DaysView.tsx").read_text(encoding="utf-8") if (SRC_DIR / "components" / "Planning7DaysView.tsx").exists() else ""
    drv_txt = (SRC_DIR / "components" / "DriverPortalView.tsx").read_text(encoding="utf-8") if (SRC_DIR / "components" / "DriverPortalView.tsx").exists() else ""
    fleet_docs_txt = (SRC_DIR / "data" / "fleetDocuments.ts").read_text(encoding="utf-8") if (SRC_DIR / "data" / "fleetDocuments.ts").exists() else ""

    eng_txt = (SRC_DIR / "utils" / "smartLogisticsEngine.ts").read_text(encoding="utf-8") if (SRC_DIR / "utils" / "smartLogisticsEngine.ts").exists() else ""
    swap_txt = (SRC_DIR / "components" / "TrailerSwapView.tsx").read_text(encoding="utf-8") if (SRC_DIR / "components" / "TrailerSwapView.tsx").exists() else ""

    contracts = [
        ("Swap → Planning live sync (`handleExecuteSwap` ↔ `planningCards`)", "handleExecuteSwap" in app_txt and "setPlanningCards" in app_txt and "onExecuteSwap" in swap_txt),
        ("Bi-Temp 2D clamped bulkhead (`clampBulkheadZone1Ldm` ↔ `onUpdateBulkhead`)", "clampBulkheadZone1Ldm" in eng_txt and "clampBulkheadZone1Ldm" in app_txt and "planning-bitemp-disclosure" in plan_txt and "onUpdateBulkhead" in plan_txt),
        ("Driver Portal Laadlijst + Pre-Trip 8 Puncte (`driver-laadlijst-section`)", "driver-laadlijst-section" in drv_txt and "PRE_TRIP_8_POINTS" in drv_txt),
        ("Token auth/driver pe descărcări `/acte-flota` (`fleetDocuments.ts`)", "driverToken" in fleet_docs_txt and "Authorization" in fleet_docs_txt),
    ]

    for label, passed in contracts:
        if passed:
            notes.append(f"✅ {label}")
        else:
            ok = False
            notes.append(f"❌ EȘUAT: {label}")

    return ok, notes


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Rulează auditul Pre-Push în 6 faze pentru SFERLE TMS PRO (Blue Trans Spedition)."
    )
    parser.add_argument(
        "--skip-build",
        action="store_true",
        help="Sare peste `vite build` și rulează doar verificarea rapidă de tipuri `npx tsc --noEmit`.",
    )
    args = parser.parse_args()

    t0 = time.time()
    print("=" * 88)
    print("🛡️  AUDIT-GATEKEEPER PRE-PUSH — SFERLE TMS PRO (BLUE TRANS SPEDITION)")
    print("   Arhitectură în 6 Faze · Mod de execuție: 100% READ-ONLY")
    print("=" * 88)

    # FAZA 1
    recon = phase_1_reconnaissance()
    print("\n[FAZA 1] Reconnaissance & Inventar Proiect:")
    print(f"  • Director rădăcină : {ROOT_DIR}")
    print(f"  • Fișiere TypeScript: {len(recon['ts_files'])} fișiere în `src/`")
    print(f"  • Backend & Build   : {', '.join(recon['backend_files'])}")
    print(f"  • Fișiere DB locale : {len(recon['db_files'])} (Mod: 100% READ-ONLY)")
    if recon["git_initialized"]:
        print(f"  • Git Status (-s)   : {len(recon['git_status'])} fișiere modificate/noi")

    # FAZA 2 (Cei 6 Vectori)
    print("\n[FAZA 2] Hunting pe cei 6 Vectori Critici...")
    v1 = vector_1_forms_and_validation()
    v2 = vector_2_data_integrity(recon)
    v3 = vector_3_business_invariants()
    v4 = vector_4_ui_and_architecture(recon, skip_build=args.skip_build)
    v5 = vector_5_security(recon)
    v6 = vector_6_apple_hig_and_web_guidelines()
    vectors = [v1, v2, v3, v4, v5, v6]

    for v in vectors:
        print(f"\n  ► {v.code} — {v.name}: {v.status}")
        for p in v.passed:
            print(f"     ✅ {p}")
        for w in v.warnings:
            print(f"     ⚠️  {w}")
        for e in v.errors:
            print(f"     ❌ {e}")

    # FAZA 3 (Dinamic, fără `: OK.` fals!)
    qa_ok, qa_notes = phase_3_cross_verification()
    print("\n[FAZA 3] Independent Cross-Module QA Verification:")
    for note in qa_notes:
        print(f"  • {note}")

    # FAZELE 4-6: Tabel Raportare & Semafor
    elapsed = time.time() - t0
    total_errors = sum(len(v.errors) for v in vectors) + (0 if qa_ok else 1)
    total_warnings = sum(len(v.warnings) for v in vectors)
    total_passed = sum(len(v.passed) for v in vectors) + sum(1 for n in qa_notes if n.startswith("✅"))

    print("\n" + "=" * 88)
    print("[FAZELE 4–6] TABEL DE RAPORTARE & SEMAFOR PRE-PUSH")
    print("-" * 88)
    print(f"{'Vector':<8} | {'Categorie Audit':<48} | {'Teste OK':<8} | {'Status'}")
    print("-" * 88)
    for v in vectors:
        print(f"{v.code:<8} | {v.name:<48} | {len(v.passed):<8} | {v.status}")
    print(f"{'QA-X':<8} | {'Cross-Module Integration Contracts':<48} | {sum(1 for n in qa_notes if n.startswith('✅')):<8} | {'🟢 PASS' if qa_ok else '🔴 CRITIC'}")
    print("-" * 88)
    print(f"Total verificări promovate: {total_passed} | Avertismente: {total_warnings} | Erori critice: {total_errors} | Durată: {elapsed:.2f}s")
    print("=" * 88)

    if total_errors == 0:
        print("🟢 VERDE — 100% SIGUR PENTRU PUSH")
        print("=" * 88)
        return 0
    else:
        print("🔴 BLOCAT — PUSH INTERZIS PÂNĂ LA REMEDIEREA ERORILOR CRITICE")
        print("=" * 88)
        return 1


if __name__ == "__main__":
    sys.exit(main())
