# Jurnal de modificări (Antigravity ↔ Paperclip)

### 2026-12-17 17:49 — Butoane icon-only compacte pe controalele hărții (`Glob`, `Zi / Noapte`, `Vreme`, `Full Screen`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/components/EuropeLiveMap.tsx`: eliminate textele `Glob / Coridor`, `Zi / Noapte`, `Vreme` și `Full Screen` de pe cele două pastile de control de pe hartă; toate cele 6 acțiuni (`Globe`, `SunMoon`, `CloudSun`, `Plus`, `Minus`, `Maximize2`) sunt acum butoane circulare icon-only (`w-7 h-7`) cu `aria-label` și tooltip (`title`).
- **Fișiere:** `src/components/EuropeLiveMap.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs`, verificare vizuală Chrome `Control Center` + `verify_apple_hig_all_pages.mjs` și `run_prepush_audit.py`.

### 2026-12-17 17:46 — Simplificare și curățare 100% RO pe „Planificare → Oferte clienți” (Varianta 1)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/components/ClientOffersView.tsx`: eliminat complet amestecul RO/EN (`New shipment proposal`, `Pending review`, scrisoarea permanentă în engleză din stânga, `Submit Your Shipment...`), textele demo lungi (`ATENȚIE REGULĂ SOFT-LOCK...`, cardul explicativ de jos) și etichetele `Luni` / `Marți` (înlocuite cu date calendaristice reale via `formatShortOrderDateLabel`).
  - Reorganizat ecranul cu antet uniform `h-9` + filtre segmentate (`Toate`, `În așteptare`, `Acceptate`), grid clar pe toată lățimea cu steaguri SVG pe rute, 3 metrici financiare concise, alertă de capacitate pe 1 rând și mutarea compozitorului de link/email (implicit RO cu toggle `Română / English`) în modalul dedicat `Link / Email ofertă`.
- **Fișiere:** `src/components/ClientOffersView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs`, `verify_client_offers_clean_e2e.mjs`, `verify_delete_confirm_e2e.mjs`, `verify_remus_planning_orders_e2e.mjs` și `run_prepush_audit.py`.

### 2026-12-17 17:40 — Confirmare modală obligatorie înaintea oricărei ștergeri (Clienți, Comenzi/Planificare, Portal Contabil & Șabloane Recurente)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/components/ListViewControls.tsx` & `src/index.css`: extins `BulkDeleteConfirmModal` cu randare prin `createPortal` (`z-[9999]`), suport pentru ștergeri individuale (`subtitle`, `confirmLabel`, `testId`), izolare `Escape` pe faza capture ca să nu închidă modalele părinte și text alb garantat pe `.bg-rose-600` în Light Mode.
  - `src/components/TmsOperationsView.tsx`: adăugată fereastră de confirmare (`Ștergi clientul?`) pe toate cele 3 declanșatoare de ștergere client (rând tabel, card și modal detalii), eliminând ștergerea accidentală instantanee.
  - `src/components/UnifiedOrderDetailModal.tsx` & `src/components/FinanceSpvRadarAndClosingView.tsx`: adăugată confirmare înaintea ștergerii partidei/comenzii din Planificare, documentelor PDF atașate, linkurilor Portal Contabil și șabloanelor de factură recurentă.
- **Fișiere:** `src/components/ListViewControls.tsx`, `src/index.css`, `src/components/TmsOperationsView.tsx`, `src/components/UnifiedOrderDetailModal.tsx`, `src/components/FinanceSpvRadarAndClosingView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs`, `verify_delete_confirm_e2e.mjs`, `verify_remus_planning_orders_e2e.mjs` și `run_prepush_audit.py` executate după modificare.

### 2026-12-17 17:30 — Eliminat toate etichetele DEMO din UI (Varianta 1 — fără ștergere date de test)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/App.tsx`, `src/components/TodayView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/TmsOperationsView.tsx`: scos complet toate pastilele și textele `DEMO` / `DEMO · date de test` / `DEMO · ...` (`DemoBadge`, `DEMO_PAGES`) din toate paginile (*Comenzi & curse*, *Operațional*, *Planificare*, *Flotă*, *Facturare* etc.), păstrând cursele și datele existente intacte.
- **Fișiere:** `src/App.tsx`, `src/components/TodayView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs`, `verify_remus_planning_orders_e2e.mjs` (`demoBadgeCount === 0`) și `run_prepush_audit.py`.

### 2026-12-17 17:21 — Eliminat sub-tabul „Vedere șofer (cabină)” din Comenzi & Curse + uniformizare carduri KPI Dark Mode
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/App.tsx`: scos `{ id: 'driver', label: 'Vedere șofer (cabină)' }` din `TAB_BARS.orders`, astfel încât Admin/Dispecer nu mai văd tab-ul redundant în *Comenzi & curse*, iar șoferii (`SOFER`) își păstrează portalul separat normal la autentificare.
  - `src/components/OrdersAndTripsView.tsx`: înlocuit `.tahoe-card-inner` cu `.tahoe-glass` pe cele 6 carduri KPI pentru același fundal solid `#1C1C1E` în Dark Mode ca antetul și panoul de jos, și uniformizat input-ul `Caută...` (`.tahoe-card-inner` neutru în loc de `bg-[#0b101d]`).
- **Fișiere:** `src/App.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs`, `verify_remus_planning_orders_e2e.mjs` (fără tab „Vedere șofer”, carduri KPI uniforme `#1C1C1E`) și `run_prepush_audit.py`.

### 2026-12-17 17:18 — Bife și acțiuni în masă pe toate rândurile din Comenzi & Curse (inclusiv CMD-...)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/App.tsx` & `src/components/OrdersAndTripsView.tsx`: extins selecția (`useTableSelection`), editarea în masă (`onBulkUpdatePendingOrders`), ștergerea în masă (`onDeletePendingOrders`) și exportul Excel (`sortedUnifiedRows` / `selectedUnifiedRows`) asupra tuturor rândurilor din tabel și carduri (atât curse alocate `LD-...`, cât și comenzi nealocate/depozit `CMD-...`).
- **Fișiere:** `src/App.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs`, `verify_remus_planning_orders_e2e.mjs` (bifă pe 10/10 rânduri + test selecție `CMD-953`) și `run_prepush_audit.py`.

### 2026-12-17 17:11 — Steaguri SVG uniforme pe fiecare rând/card în Client & Rută (Comenzi & Curse)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/utils/tripGrouping.ts` & `src/components/OrdersAndTripsView.tsx`: adăugat `renderOrderRouteWithFlags` cu `CountrySvgFlag` și `resolveStopCountryCode` pe fiecare rând de tabel și card (eliminând inconsistența dintre emoji-uri vechi și rute fără steag ca `CMD-950..954` / `Petershagen → Goch`).
- **Fișiere:** `src/utils/tripGrouping.ts`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs`, `verify_remus_planning_orders_e2e.mjs` (toate rutele au 2 steaguri SVG fără emoji, `1280×800` + `1440×900` fără overflow) și `run_prepush_audit.py`.

### 2026-12-17 17:03 — Indicator progres în 4 pași (Varianta B) + flotă curată în tabelul Comenzi & Curse
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/components/OrdersAndTripsView.tsx` & `src/index.css`: înlocuit pastilele cu chenar și plăcuțele grafice din coloana `Status / Flotă` cu indicatorul minimalist în 4 pași (`.orders-step-status`: 4 puncte progresive `0/4` `Nealocată`, `1/4` `Planificat`, `2/4` `Descărcat`, `3/4` `Finalizat`, `4/4` `Facturat`) cu suport Dark/Light, text curat pentru camion (`BH 46 STS · BH 67 STS`) și eliminarea textului redundant „În așteptare” de sub `Nealocată`.
- **Fișiere:** `src/components/OrdersAndTripsView.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs`, `verify_remus_planning_orders_e2e.mjs` (4-step progress assertions Dark/Light + 1280px/1440px) și `run_prepush_audit.py`.

### 2026-12-17 16:57 — Mutat coloana Acțiuni ca ultima coloană în tabelul Comenzi & Curse
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/components/OrdersAndTripsView.tsx`: reordonat coloana `Acțiuni` (cu capsulele segmentate `[ Alocă | ••• ]` / `[ CMR | 🖨 ]`) ca ultima coloană din dreapta tabelului (`Checkbox | Comandă | Client & Rută | Încărcare / Desc. | Marfă & Temp. | Tarif | Status / Flotă | Acțiuni`).
- **Fișiere:** `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs`, `verify_remus_planning_orders_e2e.mjs`, `run_prepush_audit.py`.

### 2026-12-17 16:55 — Ordine `#1` deasupra numărului de comandă în tabelul Comenzi & Curse
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/components/OrdersAndTripsView.tsx`: mutat indexul `#1`, `#2`... deasupra ID-ului comenzii (`LD-9022`, `CMD-953`) atât pe rândurile active, cât și pe cele nealocate/depozit.
- **Fișiere:** `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs`, `verify_remus_planning_orders_e2e.mjs`, `run_prepush_audit.py`.

### 2026-12-17 16:53 — Aliniere capsule Acțiuni 96×28px și eliminare completă tonuri maronii din Status / Flotă
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/index.css` & `src/utils/orderWorkflowStatus.ts`: eliminat fundalurile maronii (`#451a03` / amber transparent pe fond închis) din badge-urile `PLANIFICAT` și `Nealocată`, înlocuindu-le cu o paletă Apple curată în Dark & Light Mode (`PLANIFICAT` albastru `#0A84FF`, `DESCARCAT` cyan `#06B6D4`, `FINALIZAT` mint-teal `#14B8A6`, `FACTURAT` emerald `#30D158`, `Nealocată` gri-neutru cu indicator portocaliu + text secundar `#94a3b8` / `#475569`).
  - `src/components/OrdersAndTripsView.tsx` & `src/index.css`: aliniat identic întreaga coloană `Acțiuni` cu capsule segmentate `96×28px` (`.tps-action-capsule`: `[ Alocă | ••• ]` pe comenzile nealocate/depozit cu meniu portal pentru `+ Trip nou`, `Mută în depozit`, `Detalii & editare`, și `[ CMR | 🖨 ]` pe cursele alocate), plus curățat focus ring-ul intern și actualizat badge-urile din Card view (`.orders-status-chip`).
- **Fișiere:** `src/index.css`, `src/utils/orderWorkflowStatus.ts`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs`, `verify_remus_planning_orders_e2e.mjs` (`capsuleWidthSpread<=1`, `capsuleLeftSpread<=1`, 0 pastile maronii, Dark + Light + 1280px laptop) și `run_prepush_audit.py`.

### 2026-12-17 16:48 — Tabel compact 8 coloane (1280px laptop), înălțime uniformă 36px, butoane scurte Import/Export și date calendaristice reale
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/components/OrdersAndTripsView.tsx`: combinat `# + Comandă` și `Ansamblu + Status` în `Status / Flotă` reducând tabelul de la 10 la 8 coloane compacte (încape fără tăiere chiar și pe laptop `1280×800` cu sidebar deschis); aliniat bara de filtre + search + acțiuni la `h-9` (`36px`).
  - `src/components/ListViewControls.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/UsersAdminView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/Planning7DaysView.tsx`: uniformizat înălțimea tuturor barelor de filtre, căutare, selectoare, `ViewModeToggle`, `Import` și `Export` (`h-9` / `h-7` intern pe controale segmentate) și scurtat etichetele implicite ale butoanelor `ImportSpreadsheetButton` / `ExportExcelButton` la `Import` și `Export` (păstrând tooltip-urile complete Excel/CSV).
  - `src/data/mockData.ts` & `src/utils/orderWorkflowStatus.ts`: înlocuit etichetele vagi `Luni` / `Marți` de pe `UNASSIGNED_ORDERS` (`CMD-950..954`) cu date reale (`14.12.2026`, `15.12.2026`) și adăugat conversie/normalizare deterministă în `formatShortOrderDateLabel` + `resolveOrderDateDisplay` pentru orice înregistrări vechi cu zile ale săptămânii din `localStorage`.
- **Fișiere:** `src/components/OrdersAndTripsView.tsx`, `src/components/ListViewControls.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/UsersAdminView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/Planning7DaysView.tsx`, `src/data/mockData.ts`, `src/utils/orderWorkflowStatus.ts`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs` PASS (0 erori); `verify_remus_planning_orders_e2e.mjs` PASS (`thCount=8`, `heightSpread<=1.5` la `36px`, `tableHorizClip<=2` atât la `1440×900` cât și la `1280×800`, 0 zile vagi `Luni/Marți`, etichete `Import`/`Export`).

### 2026-12-17 16:34 — Curățare tabel & toolbar Comenzi & Curse (Light/Dark) + încadrare completă 1440px
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/index.css`: adăugat suprascrieri dedicate pentru Light Mode (`[data-theme="light"]`) pe variantele cu opacitate ale textelor (`text-amber-300/85`, `text-amber-300/90`, `text-amber-200/85`, `text-sky-300/85`, `text-cyan-200`, `text-cyan-300/85`), transformând eticheta „În așteptare” din galben ilizibil pe alb în amber închis contrastant (`#b45309`).
  - `src/components/OrdersAndTripsView.tsx`: reorganizat bara de sus cu wrap flexibil și tab-uri scurte (`Active (5)`, `Depozit (0)`) fără tăieri și fără buton orfan `Export Excel`; consolidat tabelul în 10 coloane compacte cu încadrare completă la `1440px` (inclusiv coloana `Status`, fără scroll orizontal); înlocuit butonul redundant de ochi din tabel (click pe rând deschide modalul unificat); aplicat clase de pill `px-2.5 py-0.5 rounded-full` pe badge-urile `.planning-status-badge` și fallback pentru datele `Încărcare / Descărcare` din seed-urile `LD-9020..9023`.
- **Fișiere:** `src/index.css`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs` PASS (0 erori); `verify_remus_planning_orders_e2e.mjs` PASS (`tableHorizClip <= 2`, `lastColRightClip <= 2`, `waitingColor = rgb(180, 83, 9)`, verificare vizuală Light & Dark PNG).

### 2026-12-17 15:54 — Status cursa/trip 4 stări (Planificare), formular succesiv Încărcare/Descărcare cu split marfă, modale unificate și ordine cronologică (Comenzi & Curse)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - `src/utils/orderWorkflowStatus.ts`, `src/data/mockData.ts`, `src/index.css`: model comun de status workflow în 4 stări (`PLANIFICAT`, `DESCARCAT`, `FINALIZAT`, `FACTURAT`), agregator `summarizeTripWorkflowStatus` (ex: `1 cursă finalizată / 1 planificată` și `1 Fin / 1 Plan`), agregare multi-oprire/split marfă (`OrderStopCargoSplit`, `sumStopsCargoMetrics`, `computeStopAutoLdm`) și comparator cronologic (`parseOrderChronologicalMs`, `formatShortOrderDateLabel`), plus temă Light/Dark fără mov/indigo.
  - `src/components/StopCargoEditorList.tsx`, `src/components/PdfOrderUploadBox.tsx` & `src/components/UnifiedOrderDetailModal.tsx`: editor succesiv reutilizabil pentru `Încărcare & Detalii Marfă` (`+ Adaugă Încărcare`) -> `Descărcare & Detalii Marfă` (`+ Adaugă Descărcare`, cu reconciliere live împărțire paleți/LDM între descărcări ex. `10 = 4 + 6`), respectiv modal unic identic pentru **toate** comenzile (alocate, nealocate, depozit sau Planificare -> Trip -> Cursă) cu switcher 4 stări, păstrare documente legate pe `tripRef` inclusiv după alocare, link direct `Deschide Comandă Client PDF` (auto-atașat și din `+ Cursă / Comandă nouă` la upload PDF) și breadcrumb `← Înapoi la TRIP-xxxx`.
  - `src/components/Planning7DaysView.tsx`: înlocuit badge-ul pasiv `TRECUT/ACTIV/PLAN` de pe cardurile Trip cu buton interactiv legat la ultima cursă și sumar mixt pentru trip-uri multi-cursă, selector 4 stări pe fiecare rând înglobat în modalul Trip Detail, buton interactiv de status și pe modul *Curse*, plus `<UnifiedOrderDetailModal>` păstrând harta 40T și schema Bi-Temp 2D.
  - `src/components/OrdersAndTripsView.tsx` & `src/App.tsx`: sortare cronologică implicită pe toate tab-urile (`Toate`, `Active`, `Nealocate`, `Finalizate`, `Marfă în depozit`), afișare ambele date (`Încărcare` + `Descărcare`) pe carduri și tabel (inclusiv pentru cursele inițiale `LD-9020..9023`), deschidere/editare comenzi nealocate/depozit în același `<UnifiedOrderDetailModal>` (`onUpdatePendingOrder`), formular succesiv `+ Cursă / Comandă nouă` și sincronizare completă (`pickOrderWoopExtras`, `handleUpdateCardSync`, `handleUpdateActiveLoadSync`, `invoicedTripRefs`).
- **Fișiere:** `src/utils/orderWorkflowStatus.ts`, `src/data/mockData.ts`, `src/index.css`, `src/components/ExpiryCalendarField.tsx`, `src/components/PdfOrderUploadBox.tsx`, `src/components/StopCargoEditorList.tsx`, `src/components/UnifiedOrderDetailModal.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/App.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomitat)
- **Build / Teste:** `npx tsc -b && npx vite build && node --check server.mjs tmsServer.mjs` PASS (0 erori); `verify_remus_planning_orders_e2e.mjs` PASS (Desktop Dark/Light + Mobile `390x844` / `320x568`, `0px` overflow, inputuri `>=16px`, deschidere atât comenzi active cât și pending, persistență reload); `run_prepush_audit.py` **48/48 VERDE** (`0` avertismente, `0` erori).

### 2026-12-15 20:06 — Sincronizare SPV ANAF OAuth2 + Import Bulk XML / Arhive ZIP în Smart Invoice
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Backend (`financeBankAndExternalEngine.mjs`, `tmsServer.mjs`): dezarhivator nativ Node (`node:zlib`) pentru arhive `.zip` din `spv.anaf.ro` (fără `semnatura*.xml`), parser RO e-Factura UBL 2.1 (`<Invoice>` + `<CreditNote>`) cu filtru strict pe CIF-ul companiei și deduplicare pe `spvDownloadId` / număr + CUI, flux OAuth2 ANAF complet cu state semnat HMAC-SHA256 (`timingSafeEqual`), refresh token și sincronizare `listaMesajeFactura` + `descarcare` (`/api/tms/finance/spv/config|auth|test|sync|import-files` + callback public `/api/public/spv/callback`).
  - Frontend (`FinanceSpvRadarAndClosingView.tsx`, `FinanceExternalAndAllView.tsx`, `financeFileParserClient.ts`, `tmsSyncClient.ts`): componentele reutilizabile `SpvStatusPill` și `SpvConnectAndImportModal` + butoane directe `Sincronizează SPV` / `Încarcă XML / ZIP SPV` / `Testează` / `Conectare ANAF` în `Evidență Facturi`, `Facturi Externe` (cu suport drag-and-drop multi-XML / ZIP) și `SPV ANAF`.
- **Fișiere:** `financeBankAndExternalEngine.mjs`, `tmsServer.mjs`, `src/utils/financeFileParserClient.ts`, `src/data/tmsSyncClient.ts`, `src/components/FinanceSpvRadarAndClosingView.tsx`, `src/components/FinanceExternalAndAllView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomitat local, bazat pe `a5bfa4c`)
- **Build / Teste:** `npx tsc -b && npx vite build` (0 erori); `verify_spv_sync_and_zip_e2e.mjs` PASS (ZIP Deflate/Store, deduplicare, OAuth2, RBAC `SOFER` `403`, mobil 390px, Light/Dark); `verify_smart_invoice_parity_e2e.mjs` PASS; `verify_full_smart_invoice_e2e.mjs` PASS; `run_prepush_audit.py` 48/48 VERDE.

### 2026-12-15 17:32 — Eliminare carduri promoționale rezumative de sub toate secțiunile (`TmsOperationsView`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Șters complet blocul de 3 carduri promoționale de la baza paginilor (`Clienți Salvați în Bază`, `Creștere Medie Venit / Cursă prin Grupaj Dinamic`, `Integrări Tehnice Active Cargo Track API + Tahograf G2V2`) din `src/components/TmsOperationsView.tsx`, curățând `Facturare`, `Flotă` și `Șoferi` de informații redundante.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local)
- **Build / Teste:** Build + E2E + `audit-gatekeeper` în curs

### 2026-12-15 17:28 — Dezactivare cifre tabulare/monospațiu (`tnum`) pentru tipografie naturală proporțională
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Dezactivat global feature-ul OpenType `tnum` (`"tnum" 0`, `font-variant-numeric: proportional-nums`) în `index.html`, `src/tahoe-skin.css` și `src/index.css` (păstrând fallback-ul curat `"Inter", "Helvetica Neue", Helvetica, Arial, sans-serif`), și eliminat `tabular-nums` de pe tabelele din `FinanceExternalAndAllView.tsx` și `FinanceAllInOnePanel.tsx`, eliminând aspectul robotizat / spațiat mecanic al datelor (`13.12.2026`, `Scad: 12.01.2027`) și codurilor numerice.
- **Fișiere:** `index.html`, `src/tahoe-skin.css`, `src/index.css`, `src/components/FinanceExternalAndAllView.tsx`, `src/components/FinanceAllInOnePanel.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local)
- **Build / Teste:** Build + ambele suite E2E + `audit-gatekeeper` în curs

### 2026-12-15 17:15 — Eliminare completă fonturi monospace/robotizate și fix aliniere A4 factură
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Eliminate toate clasele `font-mono` din componentele UI (`FinanceBankStatementsView.tsx`, `FinanceSpvRadarAndClosingView.tsx`, `PublicAccountantPortal.tsx`, `ClientOffersView.tsx`, `FleetVinAndDossierModal.tsx`) — 0 apariții `font-mono` în `src/components/`;
  - Eliminat `tabular-nums` de pe containerul întregii facturi A4 (`FinancePrintableInvoiceSheet.tsx`) și de pe câmpurile alfanumerice (`Factura #`, `CUI`, `Dată`, `Cod UIT`) din `FinanceInvoiceDetailView.tsx`, și adăugat `whitespace-nowrap` / lățime extinsă (`sm:w-[360px]`) astfel încât `BTS-2026-4418`, `3.680,00 EUR` și bara `TOTAL / TOTAL DUE:` să nu se mai rupă pe două rânduri.
- **Fișiere:** `src/components/FinancePrintableInvoiceSheet.tsx`, `src/components/FinanceInvoiceDetailView.tsx`, `src/components/FinanceBankStatementsView.tsx`, `src/components/FinanceSpvRadarAndClosingView.tsx`, `src/components/PublicAccountantPortal.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/ClientOffersView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local)
- **Build / Teste:** Build + ambele suite E2E + `audit-gatekeeper` în curs

### 2026-12-15 17:12 — Logo oficial Blue Trans pe facturi A4, confirmări sold și chitanțe PDF
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Înlocuit pătratul simplu `BT` din `FinancePrintableInvoiceSheet.tsx` (folosit pentru facturi A4, proforme, storno și descărcări din Portal Client) cu emblema oficială `<DynamicBrandLogo variant="badge" tone="print" />` Blue Trans Spedition și eliminată dublarea orașului `ORADEA` la afișarea adresei;
  - Adăugat `<DynamicBrandLogo variant="horizontal" tone="print" />` și pe Confirmarea de Sold / Somația PDF (`FinanceAllInOnePanel.tsx`) și pe Chitanța imprimabilă (`FinanceBankStatementsView.tsx`).
- **Fișiere:** `src/components/FinancePrintableInvoiceSheet.tsx`, `src/components/FinanceAllInOnePanel.tsx`, `src/components/FinanceBankStatementsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local)
- **Build / Teste:** Build + E2E paritate (`verify_parity_detail_light.png`) + `audit-gatekeeper` în curs

### 2026-12-15 16:50 — Fix ordine React Hooks înaintea return-urilor timpurii în `FinanceAllInOnePanel.tsx`
- **Autor:** Antigravity
- **Ce s-a făcut:** Mutate `sidebarCounts` (`useMemo`) și `onSidebarCountsChange` (`useEffect`) înaintea ramurilor `if (viewRoute.kind === 'emit')` / `if (viewRoute.kind === 'detail')`, prevenind eroarea `Rendered fewer hooks than expected` la deschiderea editorului de emitere factură sau a paginii de detalii A4.
- **Fișiere:** `src/components/FinanceAllInOnePanel.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local)
- **Build / Teste:** Verificare `verify_smart_invoice_parity_e2e.mjs` (emitere/detalii/P&L) + `verify_full_smart_invoice_e2e.mjs` + `audit-gatekeeper` în curs

### 2026-12-15 16:48 — Integrare submeniu Smart Invoice direct sub „Facturare” în sidebar-ul principal
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Eliminat complet al doilea sidebar intern din `FinanceAllInOnePanel.tsx` și mutat arborele de navigare Smart Invoice (`SMART_INVOICE_NAV_CONFIG`: `Facturi ▾`, `Bancă & Extrase ▾` și cele 7 pagini independente cu badge-uri live de numărare) direct în sidebar-ul principal Blue Trans (`<nav aria-label="Meniu principal">`) sub butonul `Facturare` din `App.tsx`, cu transmitere controlată prin `TmsOperationsView.tsx` și păstrarea selectorului compact mobil pe `< lg`;
  - Ajustat selectorul Light Mode pentru butoane active `.apple-btn-prominent` din `src/index.css` și redat lățimea completă pe desktop tabelului `Facturi Emise`.
- **Fișiere:** `src/components/FinanceAllInOnePanel.tsx`, `src/components/TmsOperationsView.tsx`, `src/App.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local)
- **Build / Teste:** `npx tsc -b && npx vite build` PASS; `verify_full_smart_invoice_e2e.mjs` PASS (1 singur `<aside>`, 0 overflow); `audit-gatekeeper` în rulare

### 2026-12-15 16:41 — Aliniere 1:1 cu Smart Invoice (Sidebar Vertical, Canvas Curat, Carduri Lunare & Izolare Deconturi)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Înlocuite cele două rânduri suprapuse de pastile și headerul redundant din `FinanceAllInOnePanel.tsx` cu sidebar-ul vertical arborescent 1:1 Smart Invoice (`Navigare Smart Invoice`: `Facturi ▾`, `Bancă & Extrase ▾`, plus secțiunile independente și selector mobil `16px` pe `< lg`) și ajustată lățimea tabelului `Facturi Emise` astfel încât toate butoanele circulare de acțiune să încapă integral pe `1440×900` fără tăiere laterală;
  - Mutat `<DriverExpensesPanel />` din `TmsOperationsView.tsx` prin prop-ul `driverExpensesSlot` exclusiv în tab-ul `Bonuri & Deconturi` (eliminat de sub restul ecranelor financiare);
  - Aliniate 1:1 pe canvas ecranele `FinanceExternalAndAllView.tsx` (drag & drop pe pagină, acordeoane lunare colapsabile `Luna [count]` + monedă, butoane circulare + `+ Factură Externă`), `FinanceBankStatementsView.tsx` (toggle inline `Extrase | Evidență Bancă`, `BankBalancesStrip`, acordeoane lunare cu `Inițial → Final`), și `FinanceSpvRadarAndClosingView.tsx` (titluri `<h1>` direct pe canvas și controale `rounded-full`).
- **Fișiere:** `src/components/FinanceAllInOnePanel.tsx`, `src/components/FinanceExternalAndAllView.tsx`, `src/components/FinanceBankStatementsView.tsx`, `src/components/FinanceSpvRadarAndClosingView.tsx`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, în așteptare confirmare push)
- **Build / Teste:** `npx tsc -b && npx vite build` PASS (`3.52s`); `verify_full_smart_invoice_e2e.mjs` PASS (exit 0: `FULL SMART INVOICE E2E VERIFICATION PASSED 100%!`); `audit-gatekeeper` executat după ultima modificare

### 2026-12-15 16:25 — Eliminare subtitluri explicative din modulul Financiar
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Șterse complet textele descriptive / subtitlurile lungi de sub titluri din `FinanceAllInOnePanel.tsx` (ex. `Facturare RO e-Factura UBL 2.1 · ...`), `FinanceExternalAndAllView.tsx`, `FinanceBankStatementsView.tsx`, `FinanceSpvRadarAndClosingView.tsx` și `FinancePnlReceivablesView.tsx`, păstrând exclusiv titlul curat, datele financiare și badge-ul Curs BNR (plus verificat 0 emoji în UI).
- **Fișiere:** `src/components/FinanceAllInOnePanel.tsx`, `src/components/FinanceExternalAndAllView.tsx`, `src/components/FinanceBankStatementsView.tsx`, `src/components/FinanceSpvRadarAndClosingView.tsx`, `src/components/FinancePnlReceivablesView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, în așteptare confirmare push)
- **Build / Teste:** `npx tsc -b && npx vite build` PASS; `verify_full_smart_invoice_e2e.mjs` PASS; `audit-gatekeeper` în rulare

### 2026-12-15 16:23 — Integrare completă Smart Invoice (Extrase Bancare, Facturi Externe, SEPA, SPV/SAGA, Radar TVA & Portal Contabil)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Creat motorul `financeBankAndExternalEngine.mjs` + rutele `/api/tms/finance/{external,bank,sepa,cash,recurring,saga,accountant-portal}*` și `/api/public/accountant-portal*` în `tmsServer.mjs` (parsare extrase bancare PDF/CSV/MT940/CAMT.053 XML + solduri inițiale/finale + Strip IBAN, reconciliere automată/manuală cu plăți, detectare `Documente Lipsă Bancă`, parsare UBL 2.1 XML & PDF facturi externe, export SEPA `pain.001.001.03` XML, export contabil SAGA XML, Radar TVA D300 + proiecție Cash-Flow 30/60 zile și checklist închidere lună);
  - Adăugat interfața client și parsarea browser (`src/utils/financeFileParserClient.ts`, `src/data/tmsSyncClient.ts`) și modulele UI în macOS Tahoe Dark/Light: `FinanceExternalAndAllView.tsx` (`Evidență Facturi` unificată, `Facturi Externe` cu import PDF/XML & preseturi furnizori, `Bonuri & Deconturi` conectate la `driverExpenses`), `FinanceBankStatementsView.tsx` (`Extrase de Cont`, `Evidență Bancă`, `Documente Lipsă Bancă`, `Casă & Chitanțe` cu tipărire, `Lot Plăți SEPA & Scut IBAN`), `FinanceSpvRadarAndClosingView.tsx` (`Hub SPV ANAF`, `Watchdog 5 Zile & Închidere SAGA`, `Radar TVA & Cash-Flow` cu `AreaChart` Recharts, `Portal Contabil & SAGA`, `Facturi Recurente`) și `PublicAccountantPortal.tsx` (`/portal-contabil/:token`);
  - Actualizat `FinanceAllInOnePanel.tsx` cu navigare grupată Smart Invoice pe 2 rânduri (5 grupuri + 18 pagini), `src/App.tsx` (`/portal-contabil/:token`), `TmsOperationsView.tsx` (`driverExpenses`), și `src/index.css` (contrast badge-uri pe tab-uri active în Light Mode).
- **Fișiere:** `financeBankAndExternalEngine.mjs`, `financeEngine.mjs`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/utils/financeFileParserClient.ts`, `src/components/FinanceExternalAndAllView.tsx`, `src/components/FinanceBankStatementsView.tsx`, `src/components/FinanceSpvRadarAndClosingView.tsx`, `src/components/PublicAccountantPortal.tsx`, `src/components/FinanceAllInOnePanel.tsx`, `src/components/TmsOperationsView.tsx`, `src/App.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, în așteptare confirmare push)
- **Build / Teste:** `node --check financeBankAndExternalEngine.mjs financeEngine.mjs tmsServer.mjs server.mjs` PASS; `npx tsc -b && npx vite build` PASS (0 erori); E2E `verify_full_smart_invoice_e2e.mjs` PASS (import CSV extras BT `17.814,50 EUR`, `Auto-Reconciliere`, `Documente Lipsă Bancă` -> creare factură externă, import XML UBL `DKV EURO SERVICE`, `Casă & Chitanțe`, SEPA `pain.001.001.03` XML, SAGA XML export, Radar TVA & Cash-Flow Recharts `AreaChart`, șablon Recurent, Portal Contabil incognito `/portal-contabil/:token` + download XML SAGA `200`, RBAC `SOFER`/`DISPECER` `403`, Mobile `390×844` & `320×568` `0px` overflow & inputuri `>=16px`, `0` erori console/page/HTTP); `audit-gatekeeper`: 48/48 `🟢 VERDE — 100% SIGUR PENTRU PUSH`

### 2026-12-15 15:32 — Paritate completă Smart Invoice în Modulul Financiar (Emitere, Detalii A4, P&L Live Recharts & Creanțe)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Înlocuit popup-ul mic de emitere și modalul vechi `viewingInvoice` din `TmsOperationsView.tsx` cu fluxul complet Smart Invoice în workspace: `FinanceEmitInvoiceView.tsx` (editor full-page tip Oblio: Serie/Număr, Data emiterii/scadenței, Monedă multi-valută + Curs BNR + IBAN, căutare & autocomplete client + interogare ANAF/VIES, tabel multi-linie `Linii factură` cu `Cod/Denumire/U.M./Cant./TVA%/Preț/Valoare`, `Calculator Valutar`, `Taxare inversă Art. 196`, câmpuri opționale Transport & Legal, `Previzualizare PDF A4`, `Salvează Ciornă`, `Emite Factura`) și `FinanceInvoiceDetailView.tsx` (`← Înapoi`, bară flotantă `.apple-glass` cu acțiuni + `Trimite în SPV` / `Validată SPV · Nemodificabilă` + `Storno`, **4 carduri Inspector** cu Watchdog 5z ANAF & Cod UIT editabil inline, și previzualizare live `.apple-doc-stage` / `.apple-doc-paper` via `FinancePrintableInvoiceSheet.tsx` cu QR EPC069-12 & UBL 2.1 XML);
  - Reconstruit `FinanceAllInOnePanel.tsx` pe structura Smart Invoice: header + 5 carduri KPI clicabile, banner Watchdog SPV 5 zile (OUG 120/2021), toolbar pe un singur rând (perioade `Toate|Azi|Lună|Luna trec.|An|Interval`, filtre `Ciornă`/`Emise`/`SPV`, căutare pill), tabel cu butoane circulare `.apple-btn-glass` + rând `tfoot` totaluri + carduri mobile iOS, dialog accesibil de confirmare ștergere (fără `window.confirm`), și modul `FinancePnlReceivablesView.tsx` cu grafic `Recharts` `ComposedChart` 12 luni (`VenituriNete`/`CheltuieliNete`/`ProfitNet`), defalcare lunară P&L, `Recuperare Creanțe` pe praguri (`În termen`, `1–7z`, `8–15z`, `16–29z`, `≥30z`) + `Confirmare Sold PDF`/`Somație PDF` + QR EPC, `Viteză Plată Clienți` (`Rapid`/`Normal`/`Lent`) și `Istoric Încasări`;
  - Extins `financeEngine.mjs`, `tmsServer.mjs` (`/api/tms/finance/invoice/upsert`, `/delete`, `/send-spv`), `src/data/tmsSyncClient.ts`, `PublicFinanceClientPortal.tsx` (print A4 multi-linie) și `src/index.css` (`.apple-*` Light/Dark parity + fix contrast tab-uri `[role="tab"]` în Light Mode).
- **Fișiere:** `financeEngine.mjs`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/index.css`, `src/components/FinancePrintableInvoiceSheet.tsx`, `src/components/FinanceEmitInvoiceView.tsx`, `src/components/FinanceInvoiceDetailView.tsx`, `src/components/FinancePnlReceivablesView.tsx`, `src/components/FinanceAllInOnePanel.tsx`, `src/components/PublicFinanceClientPortal.tsx`, `src/components/TmsOperationsView.tsx`, `package.json`, `package-lock.json`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, în așteptare confirmare push)
- **Build / Teste:** `node --check financeEngine.mjs tmsServer.mjs server.mjs authServer.mjs dbPostgres.mjs` PASS; `npx tsc -b && npx vite build` PASS (0 erori); E2E `verify_smart_invoice_parity_e2e.mjs` PASS (`Emite Factura` `201` -> 4 carduri Inspector + A4 paper + UIT + plată parțială + `SPV` lock -> ciornă & ștergere accesibilă -> P&L Recharts Dark/Light + `Recuperare Creanțe` + `Viteză Plată` -> Portal Client incognito izolat + RBAC `SOFER` `403` -> Mobile `390×844` & `320×568` cu `0px` overflow & inputuri `>=16px`, `0` erori console/page/HTTP)

### 2026-12-15 15:06 — Modul Financiar All-in-One Faza 1 (Facturi, Încasări, Restanțe, Remindere, Email & Portal Client)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Creat motorul financiar server-side `financeEngine.mjs` (serii automate `BTS`/`PRF`/`STR`/`RF`, TVA 21% RO vs 0% AE UE, curs BNR + diferențe de curs RON, registrul de încasări parțiale/integrale, aging creanțe `Curând`/`1–15z`/`16–30z`/`31–60z+`, Watchdog 5 zile SPV, coduri QR bancare EPC069-12 via `qrcode`, XML UBL 2.1, email politicos + fallback `Resend` / `Brevo` / `Outbox Local`, și linkuri CSPRNG `/portal-client/:token` cu redactare strictă a costurilor/marjelor interne);
  - Adăugat endpoint-urile `/api/tms/finance/*`, `/api/public/client-portal*`, cron automat de remindere la 30 min (dezactivat în testele izolate), suport `brevoApiKey` și blocare/redactare strictă pentru rolul `SOFER` în `tmsServer.mjs`;
  - Construit UI Apple Tahoe Light/Dark `FinanceAllInOnePanel.tsx` (sub-tab-uri `Facturi`, `Restanțe & Creanțe` cu PDF Confirmare Sold / Somație + QR EPC, `Linkuri Clienți`, `Email & Remindere`), portal public dedicat `PublicFinanceClientPortal.tsx` (`/portal-client/:token`), alerte clopoțel (`HeaderNotificationsMenu.tsx`), butoane rapide `Link Portal Client` în **Clienți**, inputuri `Resend`/`Brevo`/`Sender Email` în `Integrări API` (`TmsOperationsView.tsx`), tipuri/API în `src/data/tmsSyncClient.ts` și rutare publică în `src/App.tsx`;
  - Adăugat `smart_invoice_export.zip` și `_smart_invoice_ref/` în `.gitignore` / `.dockerignore`.
- **Fișiere:** `financeEngine.mjs`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/components/FinanceAllInOnePanel.tsx`, `src/components/PublicFinanceClientPortal.tsx`, `src/components/HeaderNotificationsMenu.tsx`, `src/components/TmsOperationsView.tsx`, `src/App.tsx`, `package.json`, `package-lock.json`, `.gitignore`, `.dockerignore`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, în așteptare confirmare push)
- **Build / Teste:** `node --check` (0 erori); `npx tsc -b && npx vite build` PASS; E2E `verify_finance_faza1_e2e.mjs` PASS (emitere RO 21%, încasare parțială, storno, Confirmare Sold & Somație A4 PDF + EPC QR, Portal Client izolat fără costuri/marje interne + XML, Reminder/Email + sandbox HTML preview, RBAC `SOFER` `403`, iOS `>=16px` + `0px` overflow Dark/Light `1440×900`, `390×844`, `320×568`, `0` erori console/page/HTTP)

### 2026-12-10 20:57 — Eliminare fundal albastru navy de pe antetul tabelelor (`fleet-list-th`) în Dark Mode
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Înlocuit `background-color: rgba(15, 23, 42, 0.88) !important` de pe `.fleet-list-th` (antetul tabelelor din **Clienți**, **Comenzi & curse**, **Flotă**, **Șoferi**, **Facturare**, **Utilizatori** și **Import**) cu tokenul neutru macOS Tahoe `--ui-thead-bg` (`rgba(34, 34, 36, 0.94)` în Dark Mode și `rgba(246, 246, 248, 0.95)` în Light Mode) în `src/index.css`;
  - Înlocuit `rgba(148, 163, 184, ...)` din `TAHOE_CELL_BORDER_STYLE`, `TAHOE_HEADER_STICKY_STYLE` și `getTahoeRowStyle` (`src/components/ListViewControls.tsx`) cu `--ui-separator`, `--ui-separator-strong` și `--ui-row-alt`, plus neutralizat backdrop-urile/umbrele navy reziduale din `src/index.css`.
- **Fișiere:** `src/index.css`, `src/components/ListViewControls.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, în așteptare confirmare push)
- **Build / Teste:** `npx tsc -b && npx vite build` PASS; Puppeteer `verify_table_header_neutral.mjs` (`Clienți`, `Comenzi & curse`, `Flotă` — Dark `rgba(34, 34, 36, 0.94)` + Light `rgba(246, 246, 248, 0.95)` + `390x844` mobile, `0` erori, `0px` overflow) PASS

### 2026-12-10 18:38 — Rezolvare geocodare, distanță & clasificare din adresa exactă (eliminare fallback fals Oradea)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Adăugat `inferGeoFromAddressClues` și extins catalogul european de hub-uri în `src/utils/smartLogisticsEngine.ts` și `src/utils/planningRouteSync.ts` (`lugasu de jos`, `zoetermeer`, `maasdijk`, `grantham`, `wisbech` ș.a.) plus detectare coduri poștale europene fără spațiu (ex. `2718RV` → Zoetermeer/Olanda, `NL`), UK/DE/BE/AT/PL și sufixe juridice (`B.V.`, `GmbH`, `Ltd`), eliminând fallback-ul automat spre Oradea (`RO` / `45 km`) pentru destinații necunoscute;
  - Transmis `pickupAddress` / `deliveryAddress` ca fallback către `resolveCityGeo`, `findCityCoords`, `buildRoadDistanceWithDetourLabel` (`Planning7DaysView.tsx`, `OrdersAndTripsView.tsx`, `App.tsx`) și `resolveStopCountryCode` / `buildPlanningTripGroups` (`tripGrouping.ts`), plus auto-reparare pe cardurile deja salvate cu coordonate vechi de Oradea (`planningRouteSync.ts`);
  - Actualizat `sharedOrderPdfParser.mjs` pentru formatele `2718RV, Zoetermeer` și `Tel. ..., Livrare -> Loodstraat ...`.
- **Fișiere:** `src/utils/smartLogisticsEngine.ts`, `src/utils/planningRouteSync.ts`, `src/utils/tripGrouping.ts`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/App.tsx`, `sharedOrderPdfParser.mjs`
- **Ramură / Commit:** `main` (local, în așteptare confirmare push)
- **Build / Teste:** `npx tsc -b && npx vite build` PASS; test PDF `nrg_zoetermeer` + 5 PDF reale PASS; E2E `verify_geo_fallback_e2e.mjs` (`1.735 km`, `EXPORT`, pin Olanda), `verify_pdf_upload_modals.mjs`, `verify_ldm_reminder_e2e.mjs`, `verify_woop_orders_e2e.mjs`, `verify_warehouse_new_trip_e2e.mjs` — PASS (`0` erori)

### 2026-12-10 18:28 — Adăugare câmp `Data descărcării` (`deliveryDeadline`) end-to-end (PDF → Planning & Comenzi)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Extins `sharedOrderPdfParser.mjs` pentru extragerea `deliveryDateTime` inclusiv pentru zile fără diacritice (`Sambata`, `Marti`), formule (`Data livrare`, `Data descarcare`, `Termin livrare`) sau dată plasată sub `Adresa descarcare:`, și adăugat chipul `Data descărcării` în `buildConfidenceFields`;
  - Adăugat componenta reutilizabilă `DeliveryDateInput` (text liber + selector calendar nativ neutru) în `src/components/ExpiryCalendarField.tsx`;
  - Conectat `deliveryDeadline` în `HourlyPlanningCard`, `ActiveLoadItem`, `App.tsx` (`pickOrderWoopExtras`, `handleCreateDirectTrip`) și afișat/editabil în **Cursă nouă** + **Detalii cursă** (`Planning7DaysView.tsx`) și **Cursă / Comandă nouă** + **Detalii comandă** (`OrdersAndTripsView.tsx`).
- **Fișiere:** `sharedOrderPdfParser.mjs`, `src/components/ExpiryCalendarField.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/App.tsx`
- **Ramură / Commit:** `main` (local, în așteptare confirmare push)
- **Build / Teste:** `npx tsc -b && npx vite build` PASS; test PDF 5 comenzi reale + 2 scenarii `NRG` PASS; E2E Puppeteer `verify_pdf_upload_modals.mjs`, `verify_ldm_reminder_e2e.mjs`, `verify_woop_orders_e2e.mjs`, `verify_warehouse_new_trip_e2e.mjs` — PASS (`0` erori)

### 2026-12-10 18:20 — Reminder & Calculator Rapid LDM pe tip marfă (`LdmReminderPanel` + `ldmEngine`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Centralizate formulele LDM (`Europalet 80×120` `× 0.4`, `Palet Block 120×100` `× 0.5`, `CC Flori TAG 6` `× 0.312`, `Eenmalige` `× 0.4`) în `src/data/ldmEngine.ts` (`PALLET_LDM_SPECS`, `computeLdmFromPallets`) și creată componenta `src/components/LdmReminderPanel.tsx` (`variant="island"` cu mini-calculator rapid + toggle suprapozabil `÷2` în `HeaderDynamicIsland.tsx` și meniul mobil din `App.tsx`, respectiv `variant="inline"` în `Planning7DaysView.tsx` și `OrdersAndTripsView.tsx` + `<PalletTypeSelectOptions />` unificat).
- **Fișiere:** `src/data/mockData.ts`, `src/data/ldmEngine.ts`, `src/components/LdmReminderPanel.tsx`, `src/components/HeaderDynamicIsland.tsx`, `src/App.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`
- **Ramură / Commit:** `main` (local, în așteptare confirmare push)
- **Build / Teste:** `npx tsc -b && npx vite build` PASS; E2E `verify_ldm_reminder_e2e.mjs`, `verify_pdf_upload_modals.mjs`, `verify_woop_orders_e2e.mjs`, `verify_warehouse_new_trip_e2e.mjs` — PASS (Dark/Light/Mobile `390px` `0` overflow, `0` erori)

### 2026-12-10 18:13 — Corectare parser PDF (adresă descărcare, `kg/palet` și calcul LDM per tip palet)
- **Autor:** Antigravity
- **Ce s-a făcut:** Corectat `sharedOrderPdfParser.mjs` pentru a păstra adresa explicită de descărcare (ignorând orașul înfășurat de pe linia bancară `Cont IBAN ... sucursala\nOradea`), adăugat înmulțirea `kg/palet` cu numărul de paleți (ex: `8 paleti` × `600kg/palet` = `4.8 T`), plus calcul automat LDM după tipul de palet (`Europallet`/`Eenmalige` `×0.4`, `Blokpallet` `×0.5`, `CC TAG 6` `×0.312`) în parser, în modalul `Cursă nouă` (`Planning7DaysView`) și în formularul `Cursă / Comandă nouă` (`OrdersAndTripsView`).
- **Fișiere:** `sharedOrderPdfParser.mjs`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`
- **Ramură / Commit:** `main` (local, în așteptare confirmare push)
- **Build / Teste:** `npx tsc -b && npx vite build` PASS; test Node 5 PDF-uri reale + 5 cazuri `SALAAM FOODS - NRG` / `600kg/palet` (`0` erori); E2E Puppeteer (`verify_pdf_upload_modals.mjs`, `verify_bnr_user_currencies_e2e.mjs`, `verify_woop_orders_e2e.mjs`, `verify_warehouse_new_trip_e2e.mjs`) PASS

### 2026-12-10 18:05 — Creare Trip nou (`TRIP-XXXX`) direct la alocarea mărfii din depozit (`OrdersAndTripsView` + `App.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Adăugat comutatorul `Alocă pe Trip existent` / `+ Creează Trip nou (TRIP-XXXX)` în Wizard-ul de planificare din `src/components/OrdersAndTripsView.tsx`, plus buton direct `+ Trip nou` pe cardurile și rândurile din `Marfă în depozit` și `Nealocate` (cu comutare automată pe `Trip nou` dacă nicio remorcă activă nu are spațiu LDM liber); (2) în modul `Trip nou`, dispatcherul poate selecta orice semiremorcă liberă din Flota Reală (`13.6 LDM liberi`) sau o remorcă activă pentru un nou Trip separat, `Cap Tractor` și `Șofer alocat`; (3) extins `handleAssignOrderToTrailer` în `src/App.tsx` să asigneze un `tripNumber` nou (`getNextAvailableTripNumber`), tractor/șofer ales și să înregistreze automat remorca nou activată în `trailers`, `activeLoads` și `planningCards` (inclusiv invarianți LDM/Bi-Temp valizi).
- **Fișiere:** `src/App.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `5e1e487`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `verify_warehouse_new_trip_e2e.mjs`, `verify_woop_orders_e2e.mjs`, `audit-gatekeeper`.

### 2026-12-10 17:56 — Deblocare scroll pagină în vizualizarea dedicată „Cursă / Comandă nouă” (`OrdersAndTripsView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Scoasă starea `showNewOrderModal` (care randează formularul dedicat inline în pagină `[data-testid="new-order-dedicated-tab"]`, nu într-un modal overlay) din `hasOverlayModal` în `src/components/OrdersAndTripsView.tsx`, eliminând blocarea `body.modal-scroll-locked` / `document.body.style.overflow = 'hidden'` ce împiedica derularea paginii până la `Tarif Net Agreat (EUR)` și butonul de salvare, păstrând totodată închiderea rapidă prin `Escape` și blocarea scroll-ului strict pentru ferestrele modale overlay (`viewingOrder`, `printableDoc`, `showBulkEditOrders`, `showBulkDeleteOrders`, `showImportOrdersModal`).
- **Fișiere:** `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `5e1e487`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `verify_woop_orders_e2e.mjs`, `audit-gatekeeper`.

### 2026-12-09 21:14 — Bară de căutare valută BNR + protejare persistență la Refresh (`BnrCurrencyPanel`)
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Eliminat butonul ambiguu de reset cu iconiță circulară (`RotateCcw`) de lângă `Refresh` (`RefreshCw`) din antetul panoului `Curs Valutar Oficial BNR` (unde apăsarea pe săgeata circulară din colț reseta involuntar valutele adăugate înapoi la cele 5 standard), mutând acțiunea ca text clar `Resetează standard` în footer; (2) înlocuit `<select>`-ul static cu o **bară de căutare valută BNR** (`Caută valută BNR...` fără exemple în placeholder, căutare după cod sau nume fără diacritice, dropdown cu steaguri SVG + curs curent + `+` și `Enter`/`Escape`); (3) actualizat `handleAddCurrency`/`handleRemoveCurrency` pe lista completă `userCurrencies`, adăugat `keepalive: true` în `apiSaveUserBnrCurrencies` și `await flushPostgresWrites()` pe rutele `authServer.mjs`.
- **Fișiere:** `src/components/BnrCurrencyPanel.tsx`, `src/data/authClient.ts`, `authServer.mjs`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `5e1e487`)
- **Build / Teste:** `node --check authServer.mjs server.mjs tmsServer.mjs dbPostgres.mjs`, `npx tsc -b && npx vite build`, `verify_bnr_user_currencies_e2e.mjs`, `audit-gatekeeper`.

### 2026-12-09 15:43 — Strat de persistență PostgreSQL pentru Railway (`dbPostgres.mjs`) + Restore Backup JSON 1-Click
- **Autor:** Antigravity
- **Ce s-a făcut:** Adăugat driverul oficial `pg` și modulul dedicat `dbPostgres.mjs` (activat automat când `DATABASE_URL` este prezent în Railway), cu migrare automată JSON → PostgreSQL la pornire, tabele normalizate (`app_tenants`, `app_workspaces`, `app_clients`, `app_users`, `app_kv_state`), sincronizare write-through serializată în `authServer.mjs`, `tmsServer.mjs`, `server.mjs` și `clientVerificationEngine.mjs`, plus fallback transparent `.data/` când `DATABASE_URL` lipsește sau în testele E2E (`pw_*` / `DISABLE_POSTGRES=1`). Adăugat endpoint-ul ADMIN `POST /api/tms/workspace/restore-backup` și indicatorul live `dbMode` în `/api/health` + panoul din `Flotă → Integrări API` (`PostgreSQL Conectat` / `JSON Local` + buton `Import / Restore Backup (.json)`).
- **Fișiere:** `dbPostgres.mjs`, `package.json`, `package-lock.json`, `server.mjs`, `tmsServer.mjs`, `authServer.mjs`, `clientVerificationEngine.mjs`, `.env.example`, `src/data/tmsSyncClient.ts`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `c2ddfd6`)
- **Build / Teste:** `node --check dbPostgres.mjs authServer.mjs server.mjs tmsServer.mjs clientVerificationEngine.mjs`, `npx tsc -b && npx vite build`, `verify_postgres_bridge_and_restore_e2e.mjs`, `verify_client_row_refresh_e2e.mjs`, `audit-gatekeeper`.

### 2026-12-09 15:12 — Coloană ultra-compactă „Risc” în tabelul Clienți (doar pilulă cu punct + calificativ `AAA`, `BBB`, `D`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Compactat la maximum celula de risc din tabelul `Clienți` (coloana `Risc` afișează strict pilula scurtă `● AAA` / `● AA` / `● BBB` / `● CCC` / `● D`, fără texte lungi, sume sau număr brut de dosare), păstrând tooltip-ul complet la hover și panoul detaliat cu scor/credit/litigii în modalul `Detalii client`.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `audit-gatekeeper`, `verify_client_row_refresh_e2e.mjs`.

### 2026-12-09 15:11 — Înlocuire sume € din pilula tabelului Clienți cu eticheta clară „AAA · Risc scăzut / D · Risc critic”
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat sumele de plafon în Euro din pilula compactă a tabelului `Clienți` (care păreau sume de factură fără context) și afișat strict calificativul + nivelul de risc (`AAA · Risc scăzut`, `BBB · Risc moderat`, `CCC · Risc ridicat`, `D · Risc critic`) sub coloana redenumită `Risc firmă`, păstrând detaliile extinse în modalul `Detalii client`.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `audit-gatekeeper`, `verify_client_row_refresh_e2e.mjs`.

### 2026-12-09 15:06 — Pilulă minimalistă pe 1 linie în tabelul „Risc & Credit” (`AAA · 50.000 €`, `D · Blocaj`) + detalii extinse în Card & Detalii Client
- **Autor:** Antigravity
- **Ce s-a făcut:** Simplificat celula din tabelul `Clienți` la o singură pilulă compactă pe 1 rând cu indicator semantic de risc + calificativ și plafon/acțiune (`AAA · 50.000 €`, `BBB · 10.000 €`, `CCC · Avans`, `D · Blocaj`), eliminând aglomerarea pe 2 rânduri din tabel; mutat panoul complet pe 3 coloane (`Scoring & Risc`, `Credit Recomandat`, `Situație Legală / VIES`) în cardul de `Detalii client` și în modul `Carduri`.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `audit-gatekeeper`, `verify_client_row_refresh_e2e.mjs`.

### 2026-12-09 14:58 — Contur vectorial continuu 360° aliniat la 0.00px pe Dynamic Island (`border: 0` + gradient rotativ continuu)
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat `border: 1px` CSS care decala `inset: 0` de marginea cardului și `stroke-dasharray` care tăia brusc linia pe marginea de jos; trasat conturul vectorial exact pe marginea exterioară (`strokeInset = 0.875px` cu `strokeWidth="1.75"`, `outerRadius = min(22, h / 2)`) cu gradient continuu pe 360° animat nativ SVG `gradientTransform="rotate(...)"` (`2.4s` loading / `3.8s` success / `3.0s` warning).
- **Fișiere:** `src/components/FloatingToast.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `audit-gatekeeper`, `verify_client_row_refresh_e2e.mjs`.

### 2026-12-09 14:51 — Contur SVG vectorial clar și uniform (`pathLength=100`) pe capsula Dynamic Island
- **Autor:** Antigravity
- **Ce s-a făcut:** Înlocuit gradientul conic CSS (care se întindea inegal pe lățimea capsulei) cu un contur SVG vectorial măsurat exact din dimensiunea reală netransformată (`offsetWidth` / `offsetHeight` prin `ResizeObserver` în `FloatingToast.tsx`) cu 3 straturi (`tps-di-contour-svg` în `src/index.css`): inel continuu `1.5px` pe toată forma ovală, halo difuz `3.2px` și cometă vectorială clară `2px` (`stroke-dasharray: 32 68`) la viteză liniară uniformă în Light & Dark Mode.
- **Fișiere:** `src/components/FloatingToast.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `audit-gatekeeper`, `verify_client_row_refresh_e2e.mjs`.

### 2026-12-09 14:46 — Animație luminoasă fluentă pe conturul Dynamic Island (Apple Live Activity)
- **Autor:** Antigravity
- **Ce s-a făcut:** Adăugat contur animat cu gradient conic orbital pe capsula Dynamic Island (`.tps-dynamic-island-toast::before` folosind `@property --tps-di-border-angle` și mască `xor`/`exclude` pentru rază perfectă de `1.5px`, adaptat Light/Dark pentru stările `loading` în albastru Apple `#007AFF`/`#0A84FF`, `success` emerald `#10B981`/`#30D158` și `warning` chihlimbar `#D97706`/`#FF9F0A`), plus eliminarea punctelor duble la trunchierea numelor cu `.` final (`Kft....`).
- **Fișiere:** `src/index.css`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `audit-gatekeeper`, `verify_client_row_refresh_e2e.mjs`.

### 2026-12-09 14:29 — Animații fluide Apple spring de intrare și ieșire în Dynamic Island
- **Autor:** Antigravity
- **Ce s-a făcut:** Adăugat mașină de stări `enter` / `swap` / `exit` în `FloatingToast.tsx` (păstrând conținutul montat `320ms` în retragere și eliberând capsula de bază la `110ms` pentru hand-off fluid fără tăiere bruscă) împreună cu keyframe-uri dedicate `tpsDynamicIslandToastEnter`, `tpsDynamicIslandToastExit` și `tpsDynamicIslandContentIn` în `src/index.css` cu `transform-origin: 50% 18px` și respectare `prefers-reduced-motion`.
- **Fișiere:** `src/components/FloatingToast.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `audit-gatekeeper`, `verify_client_row_refresh_e2e.mjs`, `verify_light_dark_full_audit.mjs`.

### 2026-12-09 14:21 — Eliminare buton „Analiză firmă” din bara Clienți + iconiță KPI (`ChartNoAxesCombined`) pe verificare firmă
- **Autor:** Antigravity
- **Ce s-a făcut:** Șters butonul `Analiză firmă` (`clients-company-analysis-btn`) din bara de sus a paginii `Clienți` (în `src/components/TmsOperationsView.tsx`) și înlocuit iconițele `<BarChart3 />` / `<Scale />` de pe butoanele de verificare & analiză firmă (acțiuni rând tabel, carduri client, modal detalii și modal editare/adăugare) cu iconița dedicată KPI `<ChartNoAxesCombined />`.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `audit-gatekeeper`, `verify_client_row_refresh_e2e.mjs`, `verify_company_analysis_modal_e2e.mjs`.

### 2026-12-09 14:24 — Mutare notificări Client / Planificare / Aplicație în Dynamic Island (stil iOS / Apple Tahoe)
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat notificările flotante din colțul dreapta-jos (`fixed bottom-5 right-5` în `TmsOperationsView.tsx` și `FloatingToast.tsx`) și transformat `FloatingToast` într-o capsulă Live Activity ancorată sus-centru direct pe `[data-testid="header-dynamic-island"]` pe desktop și pe notch-ul iPhone safe-area pe mobil (`z-[2400]` prin portal `document.body`), cu stare live de încărcare la reactualizarea clientului (`Se actualizează datele · <Firmă>...`), morfing curat prin `html[data-di-toast-active="1"] .tps-dynamic-island-shell` și paritate completă Dark/Light (`src/index.css`).
- **Fișiere:** `src/components/FloatingToast.tsx`, `src/components/TmsOperationsView.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** În curs de rulare (`tsc`, `vite build`, `audit-gatekeeper`, `verify_client_row_refresh_e2e.mjs`, `verify_company_analysis_modal_e2e.mjs`, `verify_light_dark_full_audit.mjs`).

### 2026-12-09 15:02 — Iconiță `BarChart3` unificată pentru „Analiză firmă” în tabel/carduri + auto-vindecare cache invalidat
- **Autor:** Antigravity
- **Ce s-a făcut:** Înlocuit iconița `<Scale />` din acțiunile rândurilor și cardurilor Clienți cu `<BarChart3 />` (`src/components/TmsOperationsView.tsx`) astfel încât fiecare rând să aibă exact aceeași iconiță de analiză ca butonul `Analiză firmă` din bara principală; actualizat `ClientVerificationModal.tsx` să reverifice automat când cache-ul vechi a fost invalidat și utilizatorul dă clic direct pe badge-ul de rating.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `src/components/ClientVerificationModal.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `audit-gatekeeper` (`48/48 🟢 VERDE`), `verify_company_analysis_modal_e2e.mjs`, `verify_client_row_refresh_e2e.mjs`.

### 2026-12-09 14:52 — Eliminare carduri Flotă/Grupaj/CargoTrack din pagina Clienți
- **Autor:** Antigravity
- **Ce s-a făcut:** Restricționat panoul de carduri rezumative de subsecțiuni din `src/components/TmsOperationsView.tsx` (`section === 'fleet' || section === 'tacho' || section === 'invoicing'`), eliminând cardurile irelevante de jos (`Creștere Medie Venit / Cursă prin Grupaj Dinamic` și `Integrări Tehnice Active Cargo Track / Tahograf`) de pe pagina `Clienți`.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `audit-gatekeeper` (`48/48 🟢 VERDE`), `verify_company_analysis_modal_e2e.mjs`, `verify_client_row_refresh_e2e.mjs`.

### 2026-12-09 14:45 — Eliminare dosare fals-pozitive din `portal.just.ro` (potrivire strictă per parte & an înființare)
- **Autor:** Antigravity
- **Ce s-a făcut:** Corectat `parseJustRoDosareXml` și `matchesSearchedCompanyParty` în `clientVerificationEngine.mjs` să filtreze strict dosarele returnate full-text de `portalquery.just.ro` doar când **o singură parte (`DosarParte`)** conține toate token-urile firmei în ordine corectă (eliminând fallback-ul parțial pe primul cuvânt/cratițe și excluderea dosarelor ante-înființare din numărul dosarului). Pentru `TRADE INVEST NETWORK S.R.L.` dispar cele 56 dosare străine (ex. `2012`/`2018` ale altor creditori), rezultând `0` dosare reale; pentru `BLUE TRANS SPEDITION` se păstrează exclusiv cele `14` dosare reale. Invalidat cache-ul vechi fără `strictPartyFilterV2` în `tmsServer.mjs`.
- **Fișiere:** `clientVerificationEngine.mjs`, `tmsServer.mjs`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check`, `npx tsc -b && npx vite build`, `audit-gatekeeper` (`48/48 🟢 VERDE`), `verify_company_analysis_modal_e2e.mjs`, `verify_client_row_refresh_e2e.mjs`.

### 2026-12-09 14:35 — Buton dedicat „Analiză firmă” și Dossier Financiar/Risc complet (stil FirmeAPI + Apple HIG)
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Extins `fetchAnafBilantYears` în `clientVerificationEngine.mjs` pe 6 ani fiscali (`2020–2025`), toți cei 20 de indicatori oficiali MF (inclusiv `I6`/`I8`/`I9` și pierdere brută `I17`), calcul automat `currentLiquidity`, `debtRatioPct`, `netMarginPct` și `altmanZ` (`X1–X5` + nivel risc) și separat încărcarea rapidă Phase 1 (`skipJustRo: true`, fără blocare Google/scraping extern); (2) creat `src/components/CompanyFinancialAnalysis.tsx` cu secțiunile `01 · Pe scurt`, `02 · Sănătate Financiară` (3 indicatori: marjă netă, lichiditate curentă, grad de îndatorare), `Risc de Insolvență (Scor Altman Z')`, `Situația Fiscală ANAF` (activ/inactiv, reactivări, TVA/TVA încasare/Split/e-Factura), grafic multi-anual Venituri/Cheltuieli/Cifră Afaceri, `Drumul banilor`, `Din ce e făcut activul`, `Cine a pus banii`, tabel complet bilanț MF pe grupe (`RON`/`Mii RON`) și grila `Capitole Dosar`; (3) integrat în `ClientVerificationModal.tsx` (cu cele 4 KPI-uri financiare în antet + `z-[60]`) și adăugat buton vizibil **`Analiză firmă`** în bara Clienți, badge-urile din tabel/carduri, fereastra `Detalii client` și în modalul `Adaugă / Editează Client` (`src/components/TmsOperationsView.tsx`, cu protecție `Escape` pentru modale suprapuse) + actualizat tipurile în `src/data/tmsSyncClient.ts`.
- **Fișiere:** `clientVerificationEngine.mjs`, `src/data/tmsSyncClient.ts`, `src/components/CompanyFinancialAnalysis.tsx`, `src/components/ClientVerificationModal.tsx`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check`, `npx tsc -b && npx vite build`, `audit-gatekeeper` (`48/48 🟢 VERDE`), `verify_company_analysis_modal_e2e.mjs`, `verify_client_modal_maps_e2e.mjs`, `verify_client_row_refresh_e2e.mjs`.

### 2026-12-09 14:15 — ONRC Open Data gratuit (`data.gov.ro`) pentru administratori & website firme RO + aliniere FirmeAPI docs & GLEIF strict
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Implementat sincronizare streaming cu amprentă RAM mică în 256 shard-uri indexate pe CUI (`syncOnrcFromDataGovRo`, `getOnrcSyncStatus`, `ensureOnrcSyncInBackground`, `lookupOnrcLocalCache` în `clientVerificationEngine.mjs`) din seturile publice oficiale `data.gov.ro` (`OD_FIRME.CSV`, `OD_REPREZENTANTI_LEGALI.CSV`, `OD_REPREZENTANTI_IF.CSV`, join pe `COD_INMATRICULARE` -> `4.159.521` firme, `2.810.903` firme cu administratori/reprezentanți legali + website, căutare <3ms); (2) aliniat `FirmeAPI.ro` în `fetchConfiguredCommercialProviders` la documentația `firmeapi.ro/docs` (`/api/v1/firma/{cui}`, `/administratori/{cui}`, `/datecontact/{cui}`, `/actionari/{cui}`, `/bpi/evenimente/{cui}` pentru plan Pro + raportare clară pentru planul gratuit care returnează `403 ENDPOINT_NOT_IN_FREE_PLAN`); (3) eliminat potrivirile false `GLEIF LEI` din `fetchGleifEntity` (necesită acum potrivirea tuturor token-urilor relevante și a țării, fără fallback orb pe `records[0]`); (4) adăugat `POST /api/tms/clients/sync-onrc` (`tmsServer.mjs`), inițializare la pornire (`server.mjs`), `apiSyncOnrcOpenData` (`src/data/tmsSyncClient.ts`) și status + buton manual `Sincronizează ONRC (data.gov.ro)` în `Flotă → Integrări API` (`src/components/TmsOperationsView.tsx`).
- **Fișiere:** `clientVerificationEngine.mjs`, `tmsServer.mjs`, `server.mjs`, `src/data/tmsSyncClient.ts`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check` pe modulele backend, `npx tsc -b && npx vite build`, `audit-gatekeeper` (`48/48`) și E2E Puppeteer (`verify_client_modal_maps_e2e.mjs`, `verify_client_row_refresh_e2e.mjs`) cu verificare live `RO42322117` (`TRADE INVEST NETWORK S.R.L.` -> administrator `CAZMAL ELENA`) și `RO8961927` (`DANONE`).

### 2026-12-09 14:05 — Curățare buton hover din celulele goale Planificare (iconiță `+` circulară Apple fără pill întins pe 2 rânduri)
- **Autor:** Antigravity
- **Ce s-a făcut:** Înlocuit declanșatorul hover oval punctat (`rounded-full border-dashed`) care se rupea pe 2 rânduri (`Creare rapidă · Ordinea / #1`) în celulele goale din `Planning7DaysView.tsx` cu o iconiță circulară curată **`+` (`36×36px`)** centrată pe hover + curățat butoanele `+ Adaugă cursă` și versiunea mobilă pe o singură linie (`rounded-xl`, `whitespace-nowrap`).
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `audit-gatekeeper` (`48/48`) și verificare E2E Light Mode hover Planificare (`verify_light_dark_full_audit.mjs`, `verify_move_confirm_popup.mjs`).

### 2026-12-09 13:50 — Căutare smart Clienți (`0777`→telefon/CUI/țară), butoane `Import`/`Excel` icon-only, filtru țări cu steaguri SVG & steaguri curate fără fundal albastru în tabel
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Îmbunătățit motorul de căutare Clienți din `TmsOperationsView.tsx` cu normalizare diacritice, căutare multi-cuvânt și potrivire alfanumerică compactă pe toate câmpurile (inclusiv telefon formatat `+32 493 37 07 77` la căutarea `0777`, CUI cu puncte `0785.292.895`, nume țară `Belgia`, adresă, puncte de lucru, email, website, status `TVA Da/Nu`), mărit lățimea barei de căutare și adăugat buton de ștergere rapidă (`X`); (2) adăugat mod `iconOnly` pe `ImportSpreadsheetButton` și `ExportExcelButton` (`ListViewControls.tsx`) și activat în bara Clienți; (3) înlocuit `<select>`-ul simplu de țări cu dropdown Tahoe custom cu steaguri SVG (`CountrySvgFlag`, nume țară și contor clienți); (4) adăugat prop `plain` pe `CountryFlagBadge` (`CountryFlagBadge.tsx`) eliminând fundalul albastru din spatele steagurilor/codurilor de țară în tabelul și cardurile Clienți.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `src/components/CountryFlagBadge.tsx`, `src/components/ListViewControls.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b && npx vite build`, `audit-gatekeeper` (`48/48`) și E2E Puppeteer `verify_client_row_refresh_e2e.mjs`, `verify_client_modal_maps_e2e.mjs`, `verify_light_dark_full_audit.mjs`.

### 2026-12-09 13:35 — Valute BNR personalizabile per utilizator (adăugare, ștergere & persistență pe cont)
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Extins parserul BNR `parseBnrRatesXml` din `tmsServer.mjs` și `normalizeBnrPayload` din `src/utils/ecbRates.ts` să expună toate cele ~37 valute oficiale publicate de BNR (`PLN`, `HUF`, `CZK`, `SEK`, `DKK`, `NOK`, `RSD`, `UAH`, `TRY`, `AUD`, `CAD`, `JPY` etc., cu calcul unitar corect pentru multiplicatorii `100`); (2) adăugat endpoint autentificat `POST /api/auth/me/preferences` în `authServer.mjs` (+ `bnrCurrencies` în `toPublicUser`, `GET /api/auth/me`, `POST /api/auth/login` și `apiSaveUserBnrCurrencies` în `src/data/authClient.ts`) pentru salvarea listei de valute per utilizator; (3) actualizat `BnrCurrencyPanel.tsx` și `HeaderDynamicIsland.tsx` cu buton de ștergere pe fiecare valută (`×`, păstrând min. 1 valută), selector de adăugare (`+ Adaugă valută BNR`), buton de resetare la standard (`RotateCcw`), steaguri SVG reutilizate din `CountrySvgFlag` (`CountryFlagBadge.tsx`) și sincronizare instantă în `Calculator Rapid RON / Valută`.
- **Fișiere:** `tmsServer.mjs`, `authServer.mjs`, `src/data/authClient.ts`, `src/utils/ecbRates.ts`, `src/components/CountryFlagBadge.tsx`, `src/components/BnrCurrencyPanel.tsx`, `src/components/HeaderDynamicIsland.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check server.mjs tmsServer.mjs authServer.mjs`, `npx tsc -b && npx vite build`, `audit-gatekeeper` (`48/48`) și E2E Puppeteer per-user BNR (`verify_bnr_user_currencies_e2e.mjs` + suitele existente).

### 2026-12-09 13:20 — Tabel Clienți compact: `TVA: Da/Nu` sub CUI/VAT și unificare coloană `Contact & Telefon`
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Adăugat indicator clar **`TVA: Da` / `TVA: Nu` / `TVA: Neverif.`** direct sub codul CUI/VAT în celula `Țară & CUI / VAT` și pe cardurile de clienți + coloană `Plătitor TVA` în exportul Excel (`resolveClientVatStatus` în `src/components/TmsOperationsView.tsx`, cu prioritate VIES valid în `clientVerificationEngine.mjs`); (2) eliminat coloana separată `Contact / Admin / Director` și unificat numele contactului/administratorului/directorului **deasupra telefonului** în coloana compactă **`Contact & Telefon`**, eliberând lățimea orizontală astfel încât toate cele 5 butoane din `Acțiuni` să încapă fără tăiere.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `clientVerificationEngine.mjs`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check clientVerificationEngine.mjs`, `npx tsc -b && npx vite build`, `audit-gatekeeper` (`48/48`) și E2E Puppeteer `verify_client_row_refresh_e2e.mjs`, `verify_client_modal_maps_e2e.mjs`, `verify_light_dark_full_audit.mjs`.

### 2026-12-09 13:10 — Protecție anti-buclă & persistență pe disc Google Maps Places (`7 zile`, `50/zi`, surse gratuite primele)
- **Autor:** Antigravity
- **Ce s-a făcut:** Întărit `clientVerificationEngine.mjs`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts` și `src/components/TmsOperationsView.tsx` împotriva oricărui consum accidental de credite Google Maps Places API: (1) mutat cache-ul (`7 zile`, max 500 firme), contorul zilnic (`GOOGLE_MAPS_DAILY_LIMIT` implicit `50/zi`) și circuit-breaker-ul (`10 min` la HTTP `400/401/403/429`) pe disc atomic în `<dataDir>/google-places-cache.json`, supraviețuind inclusiv restarturilor de server; (2) inversat ordinea din Phase 2b astfel încât **sursele gratuite (`Registru Oficial → Wikidata → Website Firmă → datele deja salvate pe client`)** să ruleze primele — dacă telefonul și website-ul sunt deja găsite (ex. firme mari via Wikidata/site sau clienți compleți), Google Places este **omis complet (`0 credite`, chiar și când lipsește doar geocodarea OSM)**; (3) expus contorul `Azi: X/50 · Cache 7 zile · Surse gratuite primele` în cardul `Flotă → Integrări API`.
- **Fișiere:** `clientVerificationEngine.mjs`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check server.mjs tmsServer.mjs clientVerificationEngine.mjs`, `npx tsc -b && npx vite build`, test unitar 9 cazuri persistență disc + surse gratuite primele (`ok: true`), `audit-gatekeeper` (`48/48`) și toate cele 6 suite E2E Puppeteer.

### 2026-12-09 12:58 — Câmp dedicat Website Firmă în Clienți (formular, tabel, carduri, detalii, export Excel & auto-completare Google Maps/Registre)
- **Autor:** Antigravity
- **Ce s-a făcut:** Adăugat câmpul **`website`** pe `SavedClientRecord` (`src/components/ClientDropdownSelect.tsx`), în backend (`tmsServer.mjs`) și în `src/components/TmsOperationsView.tsx`: (1) input editabil **`Website Firmă`** (`[data-testid="client-website-input"]`) în modalul de adăugare/editare client alături de `E-mail Client` și `Scadență (zile)`; (2) auto-completare + refresh pe rând din Google Maps Places API, Wikidata și registrele oficiale (`BE KBO`, `NO Brreg`, `PL KRS`); (3) afișare link clickabil securizat (`formatClientWebsiteLink`) în celula `E-mail` a tabelului Clienți (fără overflow pe `1512px`), pe cardurile de Clienți, în modalul de detalii (`viewingClient`), în filtrul de căutare și în exportul Excel (`Website`).
- **Fișiere:** `src/components/ClientDropdownSelect.tsx`, `src/components/TmsOperationsView.tsx`, `tmsServer.mjs`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check tmsServer.mjs`, `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_client_row_refresh_e2e.mjs` (inclusiv `info@davidechape.be` + `www.davidechape.be` + `+32 493 37 07 77` + modal input & zero overflow), `verify_client_modal_maps_e2e.mjs`, `verify_light_dark_full_audit.mjs`, `verify_woop_orders_e2e.mjs`, `verify_wave_123_woop.mjs`, `verify_daynight_globe.mjs` și `audit-gatekeeper` (`48/48`).

### 2026-12-09 12:42 — Card status + banner persistent validare cheie Google Maps Places în `Flotă → Integrări API`
- **Autor:** Antigravity
- **Ce s-a făcut:** Adăugat în `src/components/TmsOperationsView.tsx` cardul de status live **`Verificare Clienți & Google Maps Places`** (`Conectat` / `Neconfigurat · necesită API Key cu AIza...`, plus `FirmeAPI`, `OpenAPI.ro`) și banner persistent de eroare/succes (`apiCfgBanner`) chiar lângă butonul `Salvează configurarea` astfel încât respingerea unei chei greșite (ex. URL Signing Secret) sau confirmarea salvării să rămână vizibile direct în pagină.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, verificare bundle `:3645` sincronizat cu `dist/`, `verify_client_row_refresh_e2e.mjs`, `verify_client_modal_maps_e2e.mjs`, `verify_light_dark_full_audit.mjs` și `audit-gatekeeper` (`48/48`).

### 2026-12-09 12:36 — Protecție anti-buclă, validare cheie Google API (`AIza...`), cache 24h și plafon zilnic pentru Google Maps Places API
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Adăugat validare strictă `^AIza[0-9A-Za-z_-]{25,}$` atât la salvarea în `tmsServer.mjs` (`POST /api/tms/integrations/config`), cât și înainte de orice apel HTTP în `fetchGoogleMapsPlaceContact` (`clientVerificationEngine.mjs`), respingând fără apeluri externe chei greșite de tip `URL Signing Secret` (`=...`); (2) întărit `fetchGoogleMapsPlaceContact` împotriva consumului accidental de credite: deduplicare in-flight, cache `24h` pentru rezultate pozitive și negative, circuit-breaker `10 min` la HTTP `400/401/403/429` și plafon zilnic dur (`GOOGLE_MAPS_DAILY_LIMIT`, implicit `100` interogări/24h); (3) eliminat apelul dublu Google Places pe fazele `fastResp` / `fullResp` din `ClientVerificationModal.tsx` și dezactivat pe lookup-urile automate la tastare (`anafOnly: !isManual` în `TmsOperationsView.tsx`).
- **Fișiere:** `clientVerificationEngine.mjs`, `tmsServer.mjs`, `src/components/ClientVerificationModal.tsx`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check`, `npx tsc -b`, `npx vite build`, test unitar protecții Google Places (reject `URL Signing Secret` fără HTTP, deduplicare + cache 24h, limită zilnică), toate cele 6 suite E2E Puppeteer și `audit-gatekeeper` (`48/48`).

### 2026-12-09 12:12 — Îmbunătățire preluare E-mail/Telefon (Wikidata + Website Contact/Imprint + Google Maps API Key notice) și separare clară Just.ro vs Registru UE
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Corectat `clientVerificationEngine.mjs`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts` și `src/components/TmsOperationsView.tsx` astfel încât firmele străine (`countryCode !== 'RO'`) să **nu** mai raporteze `Just.ro` sau `0 dos.` decât dacă s-a cerut explicit verificare în instanțele din România (afișând acum **`Verifică registru`** / **`AA (88) · BE`** și **`Registru BE (...)`** în toast); (2) optimizată căutarea publică gratuită `fetchWikidataCompanyContact` (eliminare sufixe legale + selecție domeniu principal/ccTLD din `P856`) și `fetchWebsitePublicContacts` (scanare paralelă `/contact`, `/en/contact`, `/impressum`, `/en/imprint`, filtrare emailuri placeholder `.tst`), extrăgând automat Email + Telefon pe companii europene și românești (`AGRANA` `info.ab@agrana.com` + `+43-1-211 37-0`, `Napolact` `secretariat_napolact@frieslandcampina.com` + `0264502000`); (3) semnalizare transparentă `googlePlacesNeedsKey` atunci când Google Maps API Key (`GOOGLE_MAPS_API_KEY` în `.env` sau `Flotă → Integrări API`) nu este configurat și firma nu publică telefon/email în registrul oficial sau web.
- **Fișiere:** `clientVerificationEngine.mjs`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check`, `npx tsc -b`, `npx vite build`, `verify_client_row_refresh_e2e.mjs` (inclusiv `Danone RO` + `DAVIDE CHAPE BE` + `AGRANA AT` cu Email/Telefon automat), `verify_client_modal_maps_e2e.mjs`, `verify_light_dark_full_audit.mjs`, `verify_woop_orders_e2e.mjs`, `verify_wave_123_woop.mjs`, `verify_daynight_globe.mjs` și `audit-gatekeeper` (`48/48`).

### 2026-12-09 11:55 — Buton Refresh (reactualizare date oficiale) pe fiecare rând din tabelul și cardurile Clienți
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Adăugat butonul icon-only **`RefreshCw`** (`data-testid="client-refresh-..."`, fără text lung pe buton) pe fiecare rând din tabelul **Clienți** și în vederea Carduri din `src/components/TmsOperationsView.tsx`, legat la `handleRefreshClientRow` (`apiVerifyClient` cu `forceRefresh: true`); un click pe rând aduce direct **Contact / Admin / Director**, **Telefon**, **E-mail**, **Sediu Social**, **CAEN**, **Nr. Reg. Com.** și **Rating Just.ro**, cu spinner per rând și toast de confirmare; (2) extras helper-ul comun `extractClientEnrichmentFromReport` / `mergeVerificationReportIntoClient` și compactat paddingul/trunchierea coloanelor tabelului Clienți astfel încât toate cele 5 butoane din coloana `Acțiuni` să încapă fără overflow pe `1512px`; (3) actualizat `tmsServer.mjs` (`POST /api/tms/clients/verify`) să reîncarce ultimul workspace după cererile asincrone (sigur la refresh-uri concurente pe mai multe rânduri) și să salveze complet `phone`, `email`, `contactPerson` și `cargoCategory` în `ws.clients`.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `tmsServer.mjs`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check tmsServer.mjs`, `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_client_row_refresh_e2e.mjs` (inclusiv 0 clipping `Acțiuni` pe `1512px`, `Danone RO8961927`, `DAVIDE CHAPE BE0785292895`, persistență reload + screenshot Dark/Light), `verify_client_modal_maps_e2e.mjs`, `verify_woop_orders_e2e.mjs`, `verify_wave_123_woop.mjs`, `verify_light_dark_full_audit.mjs`, `verify_daynight_globe.mjs` și `audit-gatekeeper` (`48/48`).

### 2026-12-09 11:38 — Transformare listă curse Smart Planning de pe Dashboard într-un grid Bento compact pe 2 coloane
- **Autor:** Antigravity
- **Ce s-a făcut:** Înlocuită lista verticală lungă („cârnaț”) din `.tps-cc-smart-list` (`src/components/ControlCenterView.tsx` + `src/index.css` pe ultrawide) cu un grid compact responsive pe **2 coloane** (`grid-cols-1 md:grid-cols-2 gap-2.5`, cu `xl:max-h-[615px]` aliniat cu coloana din dreapta și scroll intern curat), carduri condensate cu numere de înmatriculare, `LDM liberi`, status + șofer, rută pe un rând, bară de progres subțire și footer compact (`m ocupați`, regim termic `CargoTrack Live`/`Setpoint`, oraș + km).
- **Fișiere:** `src/components/ControlCenterView.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, verificare vizuală Chrome Puppeteer (`diag_smart_list.mjs`: `cols: 2, cardCount: 18, gridHeight: 498, gridWidth: 662`, `dashboard_smart_list_dark.png` & Light Mode), `verify_client_modal_maps_e2e.mjs`, `verify_woop_orders_e2e.mjs`, `verify_wave_123_woop.mjs`, `verify_light_dark_full_audit.mjs`, `verify_daynight_globe.mjs` trecute integral, `verify_trips_zoom_logo.mjs` trecut `[1/7]..[4/7]` (inclusiv cockpit 5K `5120x1440`; oprit la `[5/7]` pe selectorul vechi `input[placeholder*="echipaj"]` scos intenționat fără placeholder-e) și `audit-gatekeeper` (`48/48`).

### 2026-12-09 11:32 — Coloane dedicate E-mail / Telefon / Contact-Admin-Director în tabelul Clienți + Îmbogățire contact prin Google Maps Places API, Wikidata și Website Oficial
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Tabelul Clienți din `src/components/TmsOperationsView.tsx` are acum coloane sortabile dedicate **`Contact / Admin / Director`**, **`E-mail`** și **`Telefon`** (cu filtrare completă și fallback pe administratorii din registrele oficiale); (2) adăugat suport oficial **Google Maps Places API (`GOOGLE_MAPS_API_KEY`)** în `clientVerificationEngine.mjs`, `tmsServer.mjs`, `.env.example`, `tmsSyncClient.ts` și `Flotă → Integrări API` pentru preluare automată Telefon + Website + link direct profil Google Maps; (3) adăugată extragere automată sigură anti-SSRF de email/telefon din site-ul oficial al firmei (`fetchWebsitePublicContacts` — `mailto:`, `tel:`, JSON-LD și pagină `/contact`), plus `Wikidata` (`fetchWikidataCompanyContact`) și contactele directe din `Brreg Norvegia` (`telefon`, `epostadresse`, `hjemmeside`), afișate în `ClientVerificationModal.tsx` și auto-completate în formular.
- **Fișiere:** `clientVerificationEngine.mjs`, `tmsServer.mjs`, `.env.example`, `src/data/tmsSyncClient.ts`, `src/components/TmsOperationsView.tsx`, `src/components/ClientVerificationModal.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check`, `npx tsc -b`, `npx vite build`, test live API contact enrichment (`NO`, `PL`, website contact), toate cele 5 suite Puppeteer E2E (inclusiv tabel Clienți `Contact / Admin / Director` + `E-mail` + `Telefon`) și `audit-gatekeeper` (`48/48`).

### 2026-12-09 11:25 — Unificare câmp Persoană de Contact / Administrator / Director în formular și carduri Clienți
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat câmpul duplicat `Administrator / Reprezentant Legal` din modalul de adăugare/editare client (`src/components/TmsOperationsView.tsx`) și unificat `contactPerson`, `administrator` și directorii preluați automat din registrele oficiale (`BE KBO`, `CZ ARES`, `SK RPO`, `NO`, `GB`, `EE`, `LV`, `IS`, `FR`, `PL`, `RO`) într-un singur câmp **`Persoană de Contact / Administrator / Director`** (cu sincronizare automată în `handleSaveClientRecord`, carduri, tabel, export, modal de detalii și `ClientVerificationModal.tsx`).
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `src/components/ClientVerificationModal.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_client_modal_maps_e2e.mjs` (inclusiv verificare unificare `Carabet Iulian` pe `BE0785292895`) + toate celelalte suite Puppeteer E2E și `audit-gatekeeper` (`48/48`).

### 2026-12-09 11:22 — Hartă Dashboard concentrată pe Europa și încadrată dinamic după traseele active (`EuropeLiveMap`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Actualizat `src/components/EuropeLiveMap.tsx`: (1) introdus zoom fracționat `zoomSnap: 0.25` / `zoomDelta: 0.5` pentru a evita rotunjirea în jos a hărții la zoom global; (2) limitat implicit viewport-ul și pan-ul la Europa (`EUROPE_MAX_BOUNDS = [[31.0, -14.5], [71.5, 40.5]]`, `minZoom: 3.75` desktop / `3.5` mobil, relaxate strict la click pe butonul `Glob`); (3) consolidat calculul dinamic al limitelor pe traseele active + pozițiile camioanelor (`collectRouteBoundsPoints`, `getEuropeFitOptions`, `lockMapToEuropeViewport`), cu padding adaptat overlay-ului `Vreme pe Coridor` și re-încadrare la încărcarea geometriei OSRM sau schimbarea traseelor.
- **Fișiere:** `src/components/EuropeLiveMap.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, verificare vizuală Chrome Puppeteer pe `:3645`, suitele Puppeteer E2E (`verify_client_modal_maps_e2e.mjs`, `verify_woop_orders_e2e.mjs`, `verify_wave_123_woop.mjs`, `verify_light_dark_full_audit.mjs`, `verify_daynight_globe.mjs`) și `audit-gatekeeper` (`48/48`).

### 2026-12-09 11:15 — Acoperire completă 42 țări europene & balcanice + încă 3 registre live oficiale (`LV` Letonia UR + directori/asociați, `IS` Islanda Skatturinn + Forráðamaður, `LT` Lituania JAR)
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Adăugat încă 3 registre oficiale naționale live gratuite cu `HTTP 200` în `clientVerificationEngine.mjs`: **Letonia (`LV`)** (`data.gov.lv` UR `uz` + `officers` + `members` pentru nume, formă, adresă sediu, directori/consiliu și acționari), **Islanda (`IS`)** (`skatturinn.is/fyrirtaekjaskra` pentru sediul `Lögheimili`, `Forráðamaður`/director și cod `ÍSAT`, cu căutare după `kt`/`vsknr`/`nafn`) și **Lituania (`LT`)** (`get.data.gov.lt/datasets/gov/rc/jar/` `JuridinisAsmuo` + `Forma`); (2) extins `CountryFlagBadge.tsx`, `NON_EU_ISO_COUNTRIES` și tabela de linkuri `COUNTRY_PORTAL_LINKS` din `buildOfficialCountryLinks` pentru toate cele **42 țări din Europa de Vest/Centrală, Sud, Nord și Est/Balcani** (`AT`, `BE`, `CH`, `FR`, `DE`, `IE`, `LI`, `LU`, `GB`, `MC`, `NL`, `AD`, `CY`, `GR`, `IT`, `MT`, `PT`, `SM`, `ES`, `DK`, `EE`, `FI`, `IS`, `LV`, `LT`, `NO`, `SE`, `AL`, `BA`, `BG`, `CZ`, `HR`, `MK`, `MD`, `ME`, `PL`, `RO`, `RS`, `SK`, `SI`, `UA`, `HU`) cu portalurile oficiale exacte și steaguri vectoriale.
- **Fișiere:** `clientVerificationEngine.mjs`, `src/components/CountryFlagBadge.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check`, `npx tsc -b`, `npx vite build`, test live pe `LV`, `IS`, `LT` și linkuri portale europene, cele 4 suite Puppeteer E2E și `audit-gatekeeper` (`48/48`).

### 2026-12-09 11:08 — Directoare / Administratori + Sediu oficial din 8 registre naționale UE (BE KBO complet, SK RPO, CZ ARES VR, PL KRS, NO Brreg, GB Companies House, EE Äriregister, FI YTJ)
- **Autor:** Antigravity
- **Ce s-a făcut:** Extins motorul `clientVerificationEngine.mjs`, tipurile din `tmsSyncClient.ts` și afișajul din `ClientVerificationModal.tsx`: (1) **Belgia (`BE` KBO)**: adăugată căutarea după denumire (`zoeknaamfonetischform.html` GET fallback când nu există VAT), extragerea câmpurilor suplimentare (`establishmentUnits`, `nssoEmployer`, `annualAssembly`, `financialYearEnd`), plus link direct către bilanțurile NBB (`https://consult.cbso.nbb.be/consult-enterprise/{kbo10}`); (2) **Directori / Administratori + Sediu + căutare după nume pentru încă 7 registre europene oficiale gratuite**: **Cehia (`CZ`)** (`ares.gov.cz` `/vyhledat` + `/ekonomicke-subjekty-vr/{ico}` pentru `statutarniOrgany`), **Slovacia (`SK`)** (`api.statistics.sk/rpo/v1` + `statutoryBodies` + retry `429`), **Polonia (`PL`)** (`api-krs.ms.gov.pl/api/krs/OdpisAktualny` email, website, PKD, adresă + reprezentanți nemascați alături de Biała Lista MF), **Norvegia (`NO`)** (`data.brreg.no/enheter/{orgnr}/roller` CEO/președinte/board + căutare după nume), **UK (`GB`)** (Companies House `/company/{num}` + `/officers` activi), **Estonia (`EE`)** (`ariregister.rik.ee` adresă + membri consiliu) și **Finlanda (`FI`)** (`avoindata.prh.fi` fallback după nume), plus cache TTL 10 min în `fetchEuNationalRegistry`.
- **Fișiere:** `clientVerificationEngine.mjs`, `src/data/tmsSyncClient.ts`, `src/components/ClientVerificationModal.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check`, `npx tsc -b`, `npx vite build`, test live API pe toate cele 8 registre europene (BE nume + VAT, CZ, SK, PL, NO, GB, EE, FI), toate cele 4 suite Puppeteer E2E și `audit-gatekeeper` (`48/48`).

### 2026-12-09 10:38 — Blocare selecție țară UE la introducere VAT (cu/fără puncte) + Registre oficiale naționale UE (BE KBO, PL MF, CZ ARES, FR SIREN, FI, NO) + VIES complet
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Corectat bug-ul din `TmsOperationsView.tsx` și `ClientVerificationModal.tsx` care suprascria țara selectată (`BE`, `NL`, `DE` etc.) înapoi la `RO` când se tastau cifre sau coduri europene fără prefix (inclusiv cu puncte/spații gen `0785.292.895` sau `0785292895`); acum auto-comutarea țării se face exclusiv pe prefix ISO explicit (`BE...`, `RO...`), iar schimbarea țării din dropdown declanșează imediat căutarea pe codul deja introdus (`${countryCode}:${cleanVat}`); (2) extins `clientVerificationEngine.mjs` și `tmsSyncClient.ts` cu curățare universală puncte/cratime, normalizare VIES `GR ↔ EL` & padding `BE` 9→10 cifre, suport VIES complet (adresă formatată + raw, `traderCompanyType`, `requestDate`, `requestIdentifier`), plus integrări directe gratuite pe registre oficiale naționale: **Belgia (`kbopub.economie.fgov.be` KBO/CBE: denumire, adresă, formă juridică, status, NACE-BEL, administratori/directori)**, **Polonia (`wl-api.mf.gov.pl`: NIP/KRS/REGON, IBAN, reprezentanți)**, **Cehia (`ares.gov.cz`: IČO/DIČ, NACE, adresă)**, **Franța (`recherche-entreprises.api.gouv.fr`: căutare directă și după SIREN din VAT)**, **Finlanda (`avoindata.prh.fi`)** și **Norvegia (`data.brreg.no`)**; (3) adăugate țările UE lipsă (`GR`, `FI`, `NO`, `PT`, `IE`, `LT`, `LV`, `EE`, `HR`, `SI`, `LU`) în `CountryFlagBadge.tsx` și linkuri oficiale per țară.
- **Fișiere:** `clientVerificationEngine.mjs`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/components/TmsOperationsView.tsx`, `src/components/ClientVerificationModal.tsx`, `src/components/CountryFlagBadge.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** Test unitar BE KBO + VIES (`0785.292.895` / `0785292895`), E2E Puppeteer `verify_client_modal_maps_e2e.mjs` (inclusiv flux Belgia `BE` + `0785.292.895`), `tsc -b`, `vite build` și `audit-gatekeeper`.

### 2026-12-09 10:12 — Butoane de bază (Print / Export / Edit / Delete) exclusiv pe iconițe rotunde + tooltip
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Convertit butoanele de acțiune de bază (`Print`, `Export PDF / Excel / Backup`, `Editează`, `Șterge`, `Descarcă`) la butoane rotunde `rounded-full` exclusiv cu iconiță (`w-9 h-9` / `w-8 h-8`), cu explicația pusă în `title` și `aria-label`, păstrând textele scurte pe acțiunile specifice/ambigue (`CMR`, `Factură`, `Aplică tarif`, `Salvează`, `Verifică CUI` etc.): `Planning7DaysView.tsx` (`trip-export-pdf-btn` acum doar `<Printer />`), `TripPdfModal.tsx`, `CmrAndInvoiceModal.tsx`, `ReportsView.tsx`, `TmsOperationsView.tsx` (Print card facturi, Print modal factură, Export backup, Editează șofer, Șterge/Editează client), `VehiclePdfViewerModal.tsx` (Editează / Șterge / Descarcă), `FleetVinAndDossierModal.tsx` (`Editează VIN` icon-only, `Salvează`); (2) documentată permanent regula în `.agents/skills/apple-hig/SKILL.md`.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/components/TripPdfModal.tsx`, `src/components/CmrAndInvoiceModal.tsx`, `src/components/ReportsView.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/VehiclePdfViewerModal.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `.agents/skills/apple-hig/SKILL.md`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer și `audit-gatekeeper` rulate după această intrare.

### 2026-12-09 09:56 — Scurtare etichete lungi / cu paranteze de pe butoanele de acțiune
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Înlocuit `Export PDF Trip (Fără Preț)` din `src/components/Planning7DaysView.tsx` cu `Export PDF` (păstrând `title` accesibil pentru context), plus scurtarea butoanelor lungi sau cu paranteze din fluxurile principale (`+ Salvează Cursa (...)` -> `Salvează cursa`, `Adaugă cursă (...)` -> `Adaugă cursă`, `Încarcă Comandă PDF Client` -> `Încarcă PDF`, `Atașează Bon / Cheltuială` -> `Atașează bon`, `Reactivează (Mută în Active)` -> `Reactivează`, `Marchează Finalizată (Trecută)` -> `Marchează finalizată`, `Salvează în Așteptare (Nealocate)` -> `Salvează în așteptare`, `Printează / Export PDF` -> `Export PDF`, `Generează Link Public (/ofertare)` -> `Generează link`, `Descarcă Backup Workspace (.json)` -> `Export backup`, `Export Excel (.xlsx)` -> `Export Excel`, `Salvează Client în Bază` -> `Salvează client` etc.); (2) actualizat dicționarul `src/i18n/i18n.tsx` pentru paritate `RO / EN / FR / DE`.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/TripPdfModal.tsx`, `src/components/CmrAndInvoiceModal.tsx`, `src/components/ClientOffersView.tsx`, `src/components/ReportsView.tsx`, `src/components/PublicClientOfferView.tsx`, `src/components/TrailerSwapView.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/DriverExpensesPanel.tsx`, `src/components/DriverPortalView.tsx`, `src/components/DriverAssignedTripModal.tsx`, `src/components/VehiclePdfViewerModal.tsx`, `src/components/SpreadsheetImportModal.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/i18n/i18n.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer și `audit-gatekeeper` rulate după această intrare.

### 2026-12-08 21:48 — Eliminare bară albastră „OK” deasupra calendarului & toast plutitor discret unificat (`FloatingToast`)
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Extras componenta reutilizabilă `src/components/FloatingToast.tsx` (toast plutitor compact dreapta-jos `fixed bottom-20 lg:bottom-5 right-5`, auto-închidere la `3.5s`, zero deplasare a paginii, contrast Light/Dark via `tahoe-glass-elevated`); (2) eliminată definitiv bara albastră uriașă cu buton `OK` (`#0A84FF`) și textul lung de după salvarea cursei din `src/components/Planning7DaysView.tsx`, plus barele inline echivalente din `src/components/TodayView.tsx`, `src/components/OrdersAndTripsView.tsx` și `src/components/SmartGroupageView.tsx`; (3) în `src/components/GoogleMapsAddressInput.tsx`, sugestiile de adrese se deschid exclusiv când câmpul este focalizat (`document.activeElement === e.currentTarget`), evitând pop-up-uri fantomă la populări programatice.
- **Fișiere:** `src/components/FloatingToast.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/TodayView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/SmartGroupageView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_light_dark_full_audit.mjs` (`hasBlueOkBanner: false`, `hasFloatingToast: true` + captură nouă), `verify_woop_orders_e2e.mjs`, `verify_client_modal_maps_e2e.mjs`, `verify_wave_123_woop.mjs` și `audit-gatekeeper` rulate după această intrare.

### 2026-12-08 21:44 — Dropdown adrese Google Maps curat (doar după >=2 caractere, 2 linii fără scrollbar sau detalii autostrăzi)
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) În `src/components/GoogleMapsAddressInput.tsx`, oprită deschiderea listei de sugestii la click pe câmp gol (se deschide exclusiv la tastare `>= 2` caractere), cu filtrare strictă pe început de cuvânt/diacritice normalizate (`Or` -> doar `Oradea`, fără potriviri parțiale prin mijlocul altor orașe); (2) eliminat antetul `SUGESTII ADRESE & HUB-URI GOOGLE MAPS · UE · HGV`, numele lungi inventate de depozite, linia `highwayExit` (`A3 / DN1...`) și subtitlul repetitiv de sub input; (3) reduse sugestiile la max `5` rânduri curate pe 2 linii (`Oraș` + `Adresă completă`, lățime `400px`, fără scrollbar vertical), stilizate nativ Dark/Light via `tahoe-glass-elevated`; (4) compactat ușor padding-ul vertical în modalul `+ Cursă nouă` (`src/components/Planning7DaysView.tsx`).
- **Fișiere:** `src/components/GoogleMapsAddressInput.tsx`, `src/components/Planning7DaysView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_light_dark_full_audit.mjs` (click gol = fără popup, tastare `Or` = sugestii curate fără scroll/trivia), `verify_woop_orders_e2e.mjs`, `verify_client_modal_maps_e2e.mjs`, `verify_wave_123_woop.mjs` și `audit-gatekeeper` rulate după această intrare.

### 2026-12-08 21:40 — Eliminare bandă neacoperită de `16px` sub fundalul modalelor (`margin: 0 !important` pe `.modal-backdrop-lock`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Corectat bug-ul CSS prin care regula Tailwind v4 `.space-y-4 > :not(:last-child)` aplica `margin-bottom: 16px` pe fundalul `fixed inset-0` al modalelor randate ca frați într-un container `space-y-*` (lăsând o bandă de `16px` neumbrită în partea de jos a ecranului unde se vedeau cardurile de dedesubt). Adăugat `margin: 0 !important;` global pe `.modal-backdrop-lock` și `.fixed.inset-0` în `src/index.css`.
- **Fișiere:** `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_light_dark_full_audit.mjs` (`backdropTop: 0, backdropBottomGap: 0, backdropMb: 0` + captură nouă), `verify_woop_orders_e2e.mjs`, `verify_client_modal_maps_e2e.mjs`, `verify_wave_123_woop.mjs` și `audit-gatekeeper` rulate după această intrare.

### 2026-12-08 21:36 — Curățare buton `Încarcă PDF` & eliminare texte tehnice `AI + OCR` / subtitluri lungi
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) În `src/components/PdfOrderUploadBox.tsx`, redenumit butonul de la `Încarcă PDF / Imagine OCR` la `Încarcă PDF` (`Alt PDF` / `Se citește...`), eliminat complet textul `AI + OCR automat pe orice PDF sau captură comandă (RO, DE, NL, EN, FR, TimoCom, Laadlijst)` de lângă buton și colapsat chenarul gol când nu există fișier selectat; (2) scurtate antetele din `+ Cursă nouă` (`src/components/Planning7DaysView.tsx`: `CURSĂ NOUĂ`) și `Cursă / Comandă nouă` (`src/components/OrdersAndTripsView.tsx`: `CURSĂ / COMANDĂ NOUĂ` și `Înregistrează Comandă / Cursă`).
- **Fișiere:** `src/components/PdfOrderUploadBox.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_light_dark_full_audit.mjs` (fără texte OCR/jargon + capturi proaspete), `verify_woop_orders_e2e.mjs`, `verify_client_modal_maps_e2e.mjs`, `verify_wave_123_woop.mjs` și `audit-gatekeeper` rulate după această intrare.

### 2026-12-08 21:30 — Eliminare completă exemple (`Ex: ...` / `Stradă, nr....`) din căsuțele de input din formulare
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminate toate placeholder-ele cu exemple fictive (`Ex: Oradea...`, `Ex: PO-88412`, `Ex: 3.0`, `Ex: 4.2`, `Ex: 9`, `Ex: 4`, `Ex: 680`, `Stradă, nr., cod poștal...`, `(ex: ...)`, `Auto`, `Opț.`) din câmpurile etichetate din `+ Cursă nouă` (`src/components/Planning7DaysView.tsx`), `Cursă / Comandă nouă`, `Detalii Comandă` și `Depozit` (`src/components/OrdersAndTripsView.tsx`), `GoogleMapsAddressInput.tsx` (implicit `""` + `inputTestId` curat), `TmsOperationsView.tsx`, `ClientOffersView.tsx`, `PublicClientOfferView.tsx`, `DriverExpensesPanel.tsx`, `TenantsManagementView.tsx`, `UsersAdminView.tsx` și `VehiclePdfViewerModal.tsx`, astfel încât căsuțele rămân complet curate până la tastarea valorilor reale.
- **Fișiere:** `src/App.tsx`, `src/components/GoogleMapsAddressInput.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/PublicClientOfferView.tsx`, `src/components/DriverExpensesPanel.tsx`, `src/components/TenantsManagementView.tsx`, `src/components/UsersAdminView.tsx`, `src/components/VehiclePdfViewerModal.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_light_dark_full_audit.mjs` (`badPlaceholders: []` + capturi noi), `verify_woop_orders_e2e.mjs`, `verify_client_modal_maps_e2e.mjs`, `verify_wave_123_woop.mjs` și `audit-gatekeeper` rulate după această intrare.

### 2026-12-08 21:26 — Eliminare bară GPS Live / „Camion: Győr” & etichete „Unde sunt / Harta” din formularele de adresă
- **Autor:** Antigravity
- **Ce s-a făcut:** Curățat complet zgomotul vizual semnalat de utilizator în formularele de creare cursă/comandă și în câmpurile de adresă: (1) eliminată complet bara `Identifică unde sunt (GPS Live)` + chip-ul `Camion: <oraș>` (ex. `Camion: Győr`) și stările/funcțiile aferente din `+ Cursă nouă` (`src/components/Planning7DaysView.tsx`) și `Cursă / Comandă nouă` (`src/components/OrdersAndTripsView.tsx`); (2) eliminate butoanele/linkurile `Unde sunt` și `Harta ↗` de pe antetul `GoogleMapsAddressInput` (`src/components/GoogleMapsAddressInput.tsx`) și pictogramele interioare GPS/Maps pentru inputurile fără label (`pr-3.5` curat); (3) eliminate mesajele redundante de instruire când câmpurile sunt goale (`Introdu încărcarea și descărcarea...`, `. Introdu LDM/paleții...`) și scurtate etichetele `Adresă exactă încărcare` / `Adresă exactă descărcare`.
- **Fișiere:** `src/components/GoogleMapsAddressInput.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_light_dark_full_audit.mjs` (verificare absență texte GPS/Camion/Unde sunt/Harta + capturi proaspete), `verify_woop_orders_e2e.mjs`, `verify_client_modal_maps_e2e.mjs`, `verify_wave_123_woop.mjs` și `audit-gatekeeper` rulate după această intrare.

### 2026-12-08 21:20 — Lărgire câmpuri adresă (`max-w-2xl`, grilă `5+7`) & eliminare pictograme duplicate în `GoogleMapsAddressInput`
- **Autor:** Antigravity
- **Ce s-a făcut:** Rezolvată înghesuirea câmpurilor de adresă sesizată în UI: (1) în `src/components/GoogleMapsAddressInput.tsx`, atunci când câmpul are deja antet `label` cu butoanele `Unde sunt` și `Harta` deasupra, au fost eliminate butoanele duplicate din interiorul dreapta al inputului (`pr-16` → `pr-3.5`), eliberând ~50px spațiu de scriere; (2) în modalul `+ Cursă nouă` din `src/components/Planning7DaysView.tsx`, lățimea dialogului a crescut la `max-w-2xl`, împerechind `Încărcare` (`5 col`) + `Adresă exactă încărcare` (`7 col`) și `Descărcare` (`5 col`) + `Adresă exactă descărcare` (`7 col`) pe rânduri dedicate, plus lățire egală `Tip Palet / Remorcă / Cap tractor` (4/4/4 col); (3) același layout aerisit (`5+7 col` per oprire + rând `4 col` pentru referințe) aplicat în `Cursă / Comandă nouă` din `src/components/OrdersAndTripsView.tsx`.
- **Fișiere:** `src/components/GoogleMapsAddressInput.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_light_dark_full_audit.mjs` (`audit_quick_create_wide_light.png` + lățimi măsurate), `verify_woop_orders_e2e.mjs`, `verify_client_modal_maps_e2e.mjs`, `verify_wave_123_woop.mjs` și `audit-gatekeeper` (`48/48`) rulate după această intrare.

### 2026-12-08 21:14 — Eliminare puncte (`+X pct` / `-X pct`) din Verificări & Factori de Risc (`ClientVerificationModal`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat etichetele de punctaj (`+6 pct`, `-10 pct`, `Evaluare Scoring`) de pe factorii de risc și verificare oficială din `src/components/ClientVerificationModal.tsx`, păstrând exclusiv verificarea factuală și sursa oficială (`ANAF`, `VIES / UE`, `FINANCIAR`, `Just.ro`) în panoul `Verificări & Factori de Risc`.
- **Fișiere:** `src/components/ClientVerificationModal.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_client_intel_v2.mjs` (fără `pct` în DOM), `verify_client_modal_maps_e2e.mjs`, `verify_woop_orders_e2e.mjs` și `audit-gatekeeper` (`48/48`) rulate după această intrare.

### 2026-12-08 21:07 — Țară Firmă (RO/Extern), Sediu Social automat & Puncte de Lucru asistate cu Google Maps în Clienți + Comenzi
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Exportate `COUNTRY_FLAG_OPTIONS` și `getCountryDisplayName` din `src/components/CountryFlagBadge.tsx` ca sursă unică pentru țările UE/RO; (2) adăugate `ClientWorkLocation` și `workLocations?: ClientWorkLocation[]` pe `SavedClientRecord` în `src/components/ClientDropdownSelect.tsx`; (3) extins `GoogleMapsAddressInput` (`src/components/GoogleMapsAddressInput.tsx`) cu `preferFullAddressOnly` pentru preluare curată de adrese exacte din Google Maps / Photon / GPS; (4) în modalul `Adaugă / Editează Client` și `Detalii Client` din `src/components/TmsOperationsView.tsx`: adăugat indicator clar `RO · România (Intern)` / `<Țară> (Extern)` în antet, selector `Țară Firmă` cu steag SVG sincronizat automat cu prefixul CUI/VAT, câmp vizibil **`Sediu Social Oficial`** preluat automat la interogarea CUI/VAT (`ANAF v9`, `FirmeAPI`, `CUIScan`, `VIES`, `GLEIF`, normalizat pe o singură linie) și asistat Google Maps, plus listă dinamică **`Puncte de Lucru / Depozite`** introdusă cu autocompletare Google Maps (`+ Adaugă Punct de Lucru`); (5) în `src/components/OrdersAndTripsView.tsx` (`Cursă / Comandă nouă`), selectarea unui client cu `workLocations` / `address` afișează butoane rapide `+ Înc.` / `+ Desc.` ce completează automat orașul, țara și adresa exactă Google Maps.
- **Fișiere:** `src/components/CountryFlagBadge.tsx`, `src/components/ClientDropdownSelect.tsx`, `src/components/GoogleMapsAddressInput.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_client_modal_maps_e2e.mjs` (CUI `42322117` auto-fill `TRADE INVEST NETWORK S.R.L.` + `Sediu Social` + `Punct de Lucru` Google Maps + Light/Dark/Mobile `390x844` `16px` + `+ Înc.` în Comenzi), `verify_light_dark_full_audit.mjs`, `verify_wave_123_woop.mjs`, `verify_wave_all.mjs`, `verify_woop_orders_e2e.mjs` și `audit-gatekeeper` rulate după această intrare.

### 2026-12-08 18:19 — Eliminare completă emoji-uri & steaguri Unicode + înlocuire pictogramă `Depozit` cu `Package` wireframe (`1.75px`)
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Eliminat toate cele 69 de steaguri emoji Unicode (`🇦🇹`, `🇳🇱`, `🇩🇪`, `🇷🇴`, `🇸🇪`, `🇭🇺`, `🇩🇰`) din `src/data/mockData.ts` (păstrând codurile ISO curate: `Viena (AT)`, `Rotterdam (NL)` etc.) și emoji-ul `✨` din comentariul `src/components/BlueTransIcons.tsx`, obținând `0` caractere emoji în întregul cod sursă și UI; (2) înlocuit pictograma compactă `Warehouse` (ale cărei 3 linii suprapuse la `12px` păreau bloc emoji în butonul `Depozit`) cu vectorul wireframe subțire Lucide `Package` (`strokeWidth={1.75}`, `w-3.5 h-3.5`) în `src/components/OrdersAndTripsView.tsx` și `src/components/Planning7DaysView.tsx`.
- **Fișiere:** `src/data/mockData.ts`, `src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/BlueTransIcons.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** Scanare Python UTF-8 (`Remaining emojis across entire repo: []`), `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_light_dark_full_audit.mjs` (`0` emoji-uri în DOM + Light/Dark parity), `verify_wave_123_woop.mjs`, `verify_woop_orders_e2e.mjs` și `audit-gatekeeper` (`48/48`) rulate după această intrare.

### 2026-12-08 18:13 — Audit complet Apple HIG Light/Dark & reparare suprafață dialog `Mută comanda`
- **Autor:** Antigravity
- **Ce s-a făcut:** Audit complet al conformității Apple HIG / Liquid Glass Light & Dark across `src/`: (1) reparat bug-ul critic din pop-up-ul `Mută comanda` (`src/components/Planning7DaysView.tsx`) unde clasa inexistentă `tahoe-modal` făcea dialogul complet transparent peste fundalul întunecat în Light Mode — înlocuit cu `tahoe-glass-elevated border border-white/20` + integrat `moveOrderModal` în `isAnyModalOpen` și prioritatea tastei `Escape`; (2) aliniat controalele segmentate (`Mută comanda` `[role="tablist"]` în `Planning7DaysView.tsx` și `Preț fix | €/km` în `src/components/OrdersAndTripsView.tsx`) la stilul neutru Apple HIG (`role="tablist"` / `role="tab"`, fără `#0A84FF` activ pe taburi), iar butonul secundar `Aplică Tarif` din `OrdersAndTripsView.tsx` transformat în pilulă discretă pentru a lăsa CTA-ul primar unic; (3) adăugate reguli `[data-theme="light"]` în `src/index.css` pentru `<select> option`/`optgroup` și alerte `.bg-rose-500/*`, `.bg-amber-500/*`, `.bg-[#0A84FF]/*`; (4) eliminat ultimul badge rezidual `bg-purple-500/20` din `src/App.tsx` și glifele brute (`⚠️`, `✓`, `▲▼`, `⇄`) din `Planning7DaysView.tsx`, `TmsOperationsView.tsx` și `BnrCurrencyPanel.tsx`.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/index.css`, `src/App.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/BnrCurrencyPanel.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_light_dark_full_audit.mjs`, `verify_wave_123_woop.mjs`, `verify_wave_all.mjs`, `verify_woop_orders_e2e.mjs` (`0` erori console/page/HTTP, contrast Light `#ffffff`/`#0f172a` & Dark verificat) și `audit-gatekeeper` rulate după această intrare.

### 2026-12-08 17:54 — Hartă Circuit multi-segment, Profit/Marjă/% Dislocare/Abateri orare & Matrice 7 zile Capete Tractor (Apple HIG)
- **Autor:** Antigravity
- **Ce s-a făcut:** Implementate cele 3 module noi inspirate din capturile WOOP TMS respectând strict `apple-hig` (monocrom KPI, accent unic `#007AFF`/`#0A84FF`, zero violet/indigo, confidențialitate șofer fără EUR), `apple-tahoe-tenant-design` (Light/Dark parity) și `web-design-guidelines` (`0px` overflow, `16px` mobile): (1) **Hartă Circuit Semiremorcă (`trip-circuit-map-panel`) & Timeline opriri per comandă (`trip-order-timeline-*`)** în modalul Trip (`src/components/Planning7DaysView.tsx`), alimentate prin `EuropeLiveMap` în mod nou `circuitOnly` (`src/components/EuropeLiveMap.tsx` — izolează traseele colorate `#0A84FF`/`#30D158`/`#FF9F0A`/`#64D2FF`/`#FF453A` și punctele cheie de restul flotei și radarului meteo, cu km reali parsați corect pe separator de mii în `parseKmNumericFromLabel`); (2) **Profit Estimat (`± EUR · Marjă %`), `% Dislocare`, filtru `Pierdere` (`orders-loss-filter-btn`) și Abateri orare (`±Xh`)** în `src/components/OrdersAndTripsView.tsx`, plus câmpurile `estimatedCostEur` / `deviationHours` extinse pe `CargoOrder`, `HourlyPlanningCard`, `ActiveLoadItem` și `pickOrderWoopExtras` (`src/data/mockData.ts`, `src/App.tsx`); (3) **Matrice 7 zile `Capete Tractor` (`KM · Cond. (D) · Muncă (TM)`)** (`planning-mode-tractors-btn`, `tractor-planning-matrix`, `tractor-planning-mobile`) ca a 3-a opțiune în `Planificare` (`!isDriverView`), agregând automat KM reali și timpii de conducere/muncă CE 561 per cap tractor activ.
- **Fișiere:** `src/data/mockData.ts`, `src/App.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/EuropeLiveMap.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_wave_123_woop.mjs` (Light/Dark/Mobile `390x844`), `verify_wave_all.mjs` și `verify_woop_orders_e2e.mjs` — `0` erori console/HTTP, `0px` overflow mobile; `audit-gatekeeper` rulat după această intrare.

### 2026-12-08 17:36 — Bloc financiar €/km · KM Dislocare · TVA, opriri suplimentare & KPI monocrom Apple HIG în Comenzi & curse
- **Autor:** Antigravity
- **Ce s-a făcut:** Implementate elementele inspirate din capturile WOOP TMS respectând integral `apple-hig`, `apple-tahoe-tenant-design`, `web-design-guidelines` și invarianții de confidențialitate șofer: (1) extinse tipurile `CargoOrder` (`src/data/mockData.ts`), `HourlyPlanningCard` (`src/components/Planning7DaysView.tsx`) și `ActiveLoadItem` (`src/components/OrdersAndTripsView.tsx`) + helper unic `pickOrderWoopExtras` în `src/App.tsx` pentru `orderKind` (`Import/Export/Intracomunitar/Național`), `loadType` (`FTL/LTL`), `tariffMode` (`FIXED`/`PER_KM`), `ratePerKm`, `routeKm`, `dislocationKm`, `currency`, `vatPct` (`0%` UE / `21%` RO), `paymentTermDays` (preluat automat din clientul selectat fără a modifica ruta/marfa), `dispatcherName`, `orderNotes`, `extraPickups` și `extraDeliveries`; (2) adăugate în fila dedicată `Cursă / Comandă nouă` comutatorul `Preț fix | €/km`, calcul bidirecțional live (`€/km`, `KM Rută + KM Dislocare`, `Sumă cu TVA`, `Scadență`), secțiunea dinamică pentru `Încărcări / Descărcări suplimentare` (cu intervale orare și ștergere) și `Observații`; (3) adăugat `orders-kpi-strip` monocrom Apple HIG deasupra filtrelor din `Comenzi & curse`, afișaj discret `€/km · km` în tabel/carduri (`resolveOrderKmAndRate`), și secțiune completă în modalul `Detalii comandă`.
- **Fișiere:** `src/data/mockData.ts`, `src/components/Planning7DaysView.tsx`, `src/App.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_woop_orders_e2e.mjs` (Light/Dark + Mobile `390x844` `16px` iOS check + calcul `(800+100)*1.50 = 1350`, `TVA 21%`, opriri extra în detalii), `verify_wave_all.mjs` (`0` erori) și `audit-gatekeeper` rulate după această intrare.

### 2026-12-08 17:20 — Integrare FirmeAPI.ro, CUIScan.ro, OpenAPI.ro, import CSV ONRC data.gov.ro, Nominatim GPS & Street View
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Configurat `.env` local (exclus în `.gitignore`) și loader automat la pornire (`process.loadEnvFile` în `server.mjs` și `vite.config.ts`) cu cheia activă **FirmeAPI.ro** + placeholder-e `.env.example`; (2) extins `clientVerificationEngine.mjs` cu: (a) **CUIScan.ro Public** (`https://cuiscan.ro/api.php` gratuit — istoric perioade TVA, insolvență/faliment, scor risc extern, EUID, administratori); (b) **FirmeAPI.ro** (`v1/firma/{cui}` + suport `/administratori` și `/bpi/evenimente` cu throttling `1120ms`, cache 30s anti-`429` în fluxul progresiv Phase 1→2 și detecție plan Free); (c) **OpenAPI.ro** (`/companies` + `/balances` fallback); (d) parser și cache local `onrc-local-cache.json` pentru **CSV data.gov.ro (ONRC)**; (e) normalizator românesc + geocodare **OpenStreetMap Nominatim** (`buildNominatimQueries`, `fetchHqCoordinatesNominatim` cu coordonate GPS sediu, embed OSM, Google Maps & Google Street View); (f) linkuri oficiale extinse (**Portal.just.ro**, **MyONRC**, **MFinanțe**, **BPI Insolvență**, **RNPM Garanții**, **SEAP Licitații**, **EU VIES**, **GLEIF LEI**, **Google Firmă**, **LinkedIn**); (3) adăugat endpoint `POST /api/tms/clients/import-onrc-csv` în `tmsServer.mjs` și `apiImportOnrcCsv` în `src/data/tmsSyncClient.ts`; (4) adăugată harta interactivă OSM + Street View Sediu, scorul/TVA CUIScan și butonul unic de import CSV `data.gov.ro` în `src/components/ClientVerificationModal.tsx` (eliminând inclusiv duplicatul din tab-ul EU VIES și eroarea TS `resolvedName`).
- **Fișiere:** `.env` (local, gitignored), `.env.example`, `server.mjs`, `vite.config.ts`, `clientVerificationEngine.mjs`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/components/ClientVerificationModal.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check`, `npx tsc -b`, `npx vite build`, E2E Puppeteer `verify_client_intel_v2.mjs` (`ANAF v9`, `FirmeAPI.ro OK`, `CUIScan.ro OK`, `Nominatim OSM 44.4506103`, `Import CSV ONRC` + UI Light/Dark/390x844), `verify_wave_all.mjs` și `audit-gatekeeper` rulate după această intrare.

### 2026-12-08 17:07 — Calibrare parser PDF multi-model pe cele 5 comenzi reale din `comenzi pdf/`
- **Autor:** Antigravity
- **Ce s-a făcut:** Optimizat `sharedOrderPdfParser.mjs` pe baza celor 5 PDF-uri reale furnizate (`1. comanda transport Lugasu de Jos...`, `AS Czech r337...`, `Cursa 42539.pdf`, `PFC kontrakt187700.pdf`, `Serpenti Transportorder...`): (1) reparare ligaturi `ti` (`\x00` → `ti`) în PDF-uri Crystal/Windows; (2) extractor spațial dedicat pentru `Transportorder` multi-stop pe pagini (`tryParseSingleTransportorderPage` pentru adrese stânga + LDM `LM` / greutate `KG` / `Prijsafspraak` dreapta); (3) extractor tabelar pentru formatul `AS Czech` (`extractTabularStopAfterLabel` pe coordonate x/y, `R337`, `0/+4°C`, `900 EUR`); (4) izolare coloană stângă `ZLECENIODAWCA` vs transportator `PRZEWOŹNIK` pentru `PFC` PL (`Załadunek`/`Rozładunek`, `FTL → 13.6 LDM`, `2X 20T`, `5000 EUR`, `PFC28446/2026/DZ`); (5) suport coduri poștale UK (`NG35 5AU → Grantham GB`), comune RO (`comuna Lugasu de Jos → RO`), greutate înmulțită (`26 paleti * 700 kg → 18.2 T`), temperaturi cu cuvinte (`minus 18 grade → -18°C`), prețuri cu `EURO` / `+ TVA`, și boundary exact pe `CC TAG 6` (fără detecție falsă pe cuvinte ca `"account"`).
- **Fișiere:** `sharedOrderPdfParser.mjs`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check`, `npx tsc -b`, `npx vite build`, extracție `high` confidence pe toate cele 5 PDF-uri reale + E2E Puppeteer upload PDF în UI + `audit-gatekeeper`.

### 2026-12-08 17:00 — Mută Trip/Depozit/Remorcă, comasare pe zile trecute, OCR local + Groq AI, 5 filtre & filă dedicată Comandă nouă + calcul LDM și stabilizare zoom hartă Șofer
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Eliminat glitch-ul de snap-back la zoom in/out pe harta din `Vedere șofer (cabină)` (`src/components/EuropeLiveMap.tsx`, `src/components/DriverPortalView.tsx`) prin memoizarea prop-ului `trailers` și protejarea `fitBounds` după interacțiunea utilizatorului (`userInteractedRef` + `scopeKeySignature`); (2) adăugat butonul **`Mută`** în modalul fiecărui Trip și al fiecărei comenzi din `src/components/Planning7DaysView.tsx` cu pop-up de mutare în 3 destinații (**Pe alt Trip**, **În Depozit** cu locație și remorcă opțională în garaj, **Altă remorcă**), permițând comasarea înapoi în Trip chiar și pe zile precedente/încheiate cu banner de avertizare (inclusiv deblocarea adăugării în Trip existent pe zi trecută), plus eliberarea capacității remorcii prin `releaseCardFromTrailers` și `handleMovePlanningCardToWarehouse` în `src/App.tsx`; (3) integrat suport **Groq AI** (`GROQ_API_KEY`) în `tmsServer.mjs` și fallback **OCR local offline (`tesseract.js`)** + încărcare imagini PNG/JPG/WEBP în `src/utils/pdfOrderParser.ts` și `src/components/PdfOrderUploadBox.tsx`; (4) simplificat filtrele de sus din `src/components/OrdersAndTripsView.tsx` la 5 butoane (`Toate`, `Active / În tranzit / La descărcare`, `Nealocate`, `Finalizate`, `Marfă în depozit`), afișat comenzile în așteptare și cele din depozit direct în tabelul/cardurile principale cu acțiuni rapide (`Alocă`, `Depozit`), și transformat `+ Cursă / Comandă nouă` într-o filă dedicată cu PDF/OCR + introducere manuală, bife `Schimb de paleți` & `Marfă suprapozabilă` și calcul automat LDM (`Europallet × 0.4`, `Blokpallet × 0.5`, `CC TAG 6 × 0.312`, împărțit pe 2 niveluri la suprapozabil), folosind exclusiv tonuri Apple HIG `sky`/`cyan`/`blue`.
- **Fișiere:** `src/components/EuropeLiveMap.tsx`, `src/components/DriverPortalView.tsx`, `src/data/mockData.ts`, `src/App.tsx`, `src/components/Planning7DaysView.tsx`, `tmsServer.mjs`, `package.json`, `package-lock.json`, `src/utils/pdfOrderParser.ts`, `src/components/PdfOrderUploadBox.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis; bazat pe `6726f68`)
- **Build / Teste:** `node --check`, `npx tsc -b`, `npx vite build`, E2E complet Puppeteer + `audit-gatekeeper` rulate după această intrare.

### 2026-12-08 16:41 — Căutare automată CUI/VAT la introducerea completă fără clic + filtrare factor risc just.ro UE
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Adăugată interogare automată cu debounce (`550ms`) și pe `onBlur` în modalul `Adaugă / Editează Client` din `src/components/TmsOperationsView.tsx` (`runClientFormCuiLookup`), astfel încât la introducerea unui CUI RO (`6–10` cifre) sau cod VAT UE complet datele firmei (Denumire, Nr. Reg. Com., CAEN, Adresă) să se completeze automat fără a apăsa manual butonul `Verifică CUI` (inclusiv corectarea detecției prefixului `RO` la introducerea exclusivă a cifrelor); (2) corectat factorul fals `Portalul just.ro nu a răspuns` pentru firmele UE străine (`justRo.skippedForeign`) în `clientVerificationEngine.mjs`.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `clientVerificationEngine.mjs`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `node --check`, `npx tsc -b` și `npx vite build` (`0` erori); E2E + `audit-gatekeeper` rulate după salvarea acestui jurnal.

### 2026-12-08 16:36 — Steaguri SVG de țară, date EU/RO reale (VIES + GLEIF + FR gouv) în locul codurilor fictive
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Creat componenta `src/components/CountryFlagBadge.tsx` cu steaguri SVG pentru toate țările UE/RO și integrată în `src/components/TmsOperationsView.tsx` (tabel, carduri, modal client), `src/components/ClientVerificationModal.tsx` și `src/components/ClientDropdownSelect.tsx`; (2) înlocuite toate codurile VAT/CUI fictive din `DEFAULT_SAVED_CLIENTS` cu firme și coduri reale verificate live în EU VIES / ANAF (`ATU37811007`, `NL001868457B01`, `NL803038951B01`, `NL818516094B01`, `RO199125`, `HU25924624`, `RO8961927`, `NL803378580B01`, `RO6543790`, `DE133546954`, `NL003481293B01`, `SE556579440001`, `DE811176642`), plus migrare idempotentă `upgradeLegacyPlaceholderClients` și salvare cache extern în `tmsServer.mjs`; (3) îmbogățită verificarea firmelor UE non-RO în `clientVerificationEngine.mjs` prin lanț VIES → GLEIF LEI (filtrat pe țară, sediu, nr. înregistrare națională, dată) + API oficial Franța (`recherche-entreprises.api.gouv.fr`, incluzând `dirigeants`), linkuri naționale dedicate (KVK NL, Handelsregister DE, Firmenbuch AT, e-Cégjegyzék HU, Annuaire FR, BRIS UE), fără a bloca pe `portal.just.ro` RO la firme străine, și corectat override-ul de identificare în `ClientVerificationModal.tsx` la schimbarea rapidă a clientului verificat.
- **Fișiere:** `src/components/CountryFlagBadge.tsx`, `clientVerificationEngine.mjs`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/components/ClientDropdownSelect.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/ClientVerificationModal.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `node --check`, `npx tsc -b` și `npx vite build` (`0` erori); E2E + `audit-gatekeeper` rulate după salvarea acestui jurnal.

### 2026-12-08 16:22 — Eliminare bară albastră „OK” deasupra Bazei de clienți & toast discret auto-închis
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminată bara albastră inline cu buton `OK` (`bg-[#0A84FF]`) din `src/components/TmsOperationsView.tsx` care împingea interfața în jos; eliminate mesajele redundante de feedback la verificarea CUI / just.ro (badge-ul din tabel și câmpurile se actualizează direct), iar notificările reale de salvare/import/eroare apar ca un toast plutitor compact dreapta-jos (`3.5s` auto-închidere, buton `X`).
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `npx tsc -b && npx vite build` (`0` erori); E2E + `audit-gatekeeper` rulate după salvarea acestui jurnal.

### 2026-12-08 16:14 — Câmpuri curate fără exemple, auto-completare instant CUI (<1s ANAF/VIES) și încărcare progresivă în 2 faze
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Eliminate toate placeholder-ele exemplu (`Ex: ...`, telefoane/email-uri/RegCom fictive) din `src/components/TmsOperationsView.tsx`, `src/components/ClientVerificationModal.tsx` și `src/components/ClientDropdownSelect.tsx`; (2) adăugat modul rapid `anafOnly` în `clientVerificationEngine.mjs`, `tmsServer.mjs` și `src/data/tmsSyncClient.ts` pentru butonul `Verifică CUI` din modalul `Adaugă / Editează Client`, care preia instant (`< 1s`) denumirea oficială, `Nr. Reg. Com.`, CAEN și sediul din ANAF/VIES fără a bloca pe `portalquery.just.ro`; (3) actualizat `src/components/ClientVerificationModal.tsx` cu încărcare progresivă în 2 faze (`skipJustRo: true` afișează imediat ANAF + Bilanțuri + VIES + GLEIF + Rating inițial, apoi actualizează dosarele `portal.just.ro` în fundal cu timeout IPv4 crescut la `48s`).
- **Fișiere:** `clientVerificationEngine.mjs`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/components/ClientVerificationModal.tsx`, `src/components/ClientDropdownSelect.tsx`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `node --check`, `npx tsc -b` și `npx vite build` (`0` erori); E2E + `audit-gatekeeper` rulate după salvarea acestui jurnal.

### 2026-12-08 16:05 — Mesaj clar românesc la eroare de rețea în ClientVerificationModal & test E2E live pe Transilvania Lactate
- **Autor:** Antigravity
- **Ce s-a făcut:** Îmbunătățit mesajul de eroare în `src/components/ClientVerificationModal.tsx` pentru deconectările de rețea (`Failed to fetch`) și adăugat test live E2E în `verify_client_intelligence_e2e.mjs` direct pe clientul `Transilvania Lactate` (`RO14829104`) pentru a confirma cap-coadă fluxul `GET` + `POST /api/tms/clients/verify`.
- **Fișiere:** `src/components/ClientVerificationModal.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `npx tsc -b && npx vite build` (`0` erori); verificare E2E completă + `audit-gatekeeper` rulate după salvarea acestui jurnal.

### 2026-12-08 16:02 — Bară clienți aliniată pe un singur rând (`xl:flex-row`) & izolare strictă identitate client la verificare
- **Autor:** Antigravity
- **Ce s-a făcut:** (1) Compactat antetul secțiunii `Bază de clienți` din `src/components/TmsOperationsView.tsx` (`xl:flex-row xl:flex-nowrap`, etichete `Import` / `Excel` / `Just.ro / CUI` / `Adaugă Client`, `ySpread = 0px` la 1440px desktop); (2) extins timeout-ul IPv4 SOAP pentru `portalquery.just.ro` la `38s` în `clientVerificationEngine.mjs`; (3) adăugată validare strictă de identitate CUI/VAT + denumire în `src/components/ClientVerificationModal.tsx`, `src/components/TmsOperationsView.tsx` și `tmsServer.mjs`, astfel încât căutarea manuală a unui alt CUI în modalul unui client să nu suprascrie niciodată raportul de risc al clientului inițial.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `src/components/ClientVerificationModal.tsx`, `tmsServer.mjs`, `clientVerificationEngine.mjs`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `npx tsc -b && npx vite build` (`0` erori); verificare E2E + `audit-gatekeeper` rulate după salvarea acestui jurnal.

### 2026-12-08 15:55 — Hotfix `queryParams` pe `GET /api/tms/clients/verify` & test E2E cache client
- **Autor:** Antigravity
- **Ce s-a făcut:** Corectat `urlObj.searchParams.get('key')` → `queryParams.get('key')` în handlerul `GET /api/tms/clients/verify` din `tmsServer.mjs` și repornit daemonul local; extins `verify_client_intelligence_e2e.mjs` să testeze și clicul pe butonul „Verifică just.ro” de pe un client existent + verificarea absenței dublei pictograme `+`.
- **Fișiere:** `tmsServer.mjs`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `node --check tmsServer.mjs` (`0` erori); verificare E2E completă și `audit-gatekeeper` rulate după salvarea acestui jurnal.

### 2026-12-08 15:53 — Eliminare dublare semn `+` la toate butoanele cu icon `+` (`Plus`, `FilePlus2`, `UserPlus`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat prefixul redundant `+ ` din textul butoanelor care aveau deja o pictogramă cu simbol plus (`<Plus>`, `<FilePlus2>`, `<UserPlus>`): butonul `Adaugă Client` (din `TmsOperationsView.tsx`), butoanele `Adaugă act` și `Atașează polița ...` (din `FleetVinAndDossierModal.tsx`), butoanele `Adaugă document` / `Adaugă primul document pentru ...` (din `VehiclePdfViewerModal.tsx`) și butoanele `Invită utilizator` / `Invită` (din `UsersAdminView.tsx`).
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/VehiclePdfViewerModal.tsx`, `src/components/UsersAdminView.tsx`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `npx tsc -b && npx vite build` (`0` erori); verificat Playwright E2E + audit `audit-gatekeeper` după salvarea acestui jurnal.

### 2026-12-08 15:50 — Verificare oficială clienți (portal.just.ro + ANAF v9 + Bilanțuri + EU VIES + GLEIF) & Scoring Risk/Rating
- **Autor:** Antigravity
- **Ce s-a făcut:** Implementat sistemul complet de verificare oficială, evaluare risc și rating credit B2B pentru clienți: (1) creat `clientVerificationEngine.mjs` cu interogări live IPv4 SOAP 1.2 către `portalquery.just.ro` (`CautareDosare` — instanțe, obiect, calitate Debitor/Pârât vs Creditor, ședințe și soluții, căi de atac, extracție reprezentanți legali), `ANAF Public API v9` (date generale, Nr. Reg. Com., CAEN, vechime, TVA/RTVAI/Split TVA, RO e-Factura, inactivitate/radiere, sediu social), `ANAF Bilanțuri` multi-an (cifră de afaceri, profit/pierdere, datorii, capitaluri, salariați, grad îndatorare), `EU VIES` (validare TVA UE), `GLEIF LEI`, adaptoare configurabile `FirmeAPI.ro` / `OpenAPI.ro` / `Termene.ro V2` / `InfoCUI.ro` pentru Administratori, Asociați & BPI, plus motor transparent de calcul Rating (`AAA`–`D`), Scor (`0–100`), limită credit și termen de plată; (2) adăugate rutele protejate `GET/POST /api/tms/clients/verify` și cheile în `tmsServer.mjs` (cu cache pe tenant și filtrare strictă RBAC fără `SOFER`); (3) construit `src/components/ClientVerificationModal.tsx` (Dark/Light + 4 tab-uri: Sumar & Factori Risc, Dosare `just.ro`, Administratori & BPI cu salvare manuală pe client, Financiar & VIES) și integrat badge-urile de Rating/Risc + butonul „Verifică Just.ro / CUI” în `src/components/TmsOperationsView.tsx`, `src/components/ClientDropdownSelect.tsx` (avertisment la crearea curselor) și `src/data/tmsSyncClient.ts`.
- **Fișiere:** `clientVerificationEngine.mjs`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/components/ClientVerificationModal.tsx`, `src/components/ClientDropdownSelect.tsx`, `src/components/TmsOperationsView.tsx`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `npx tsc -b && npx vite build` (`0` erori), `node --check` fără erori; verificare Playwright live + `audit-gatekeeper` rulate după salvarea acestui jurnal.

### 2026-12-08 15:29 — Pagină Clienți transformată în Bază de Clienți curată (fără coridoare, parametri marfă sau tarife)
- **Autor:** Antigravity
- **Ce s-a făcut:** Au fost eliminate complet coridoarele implicite (`Încărcare`/`Descărcare`), parametrii de marfă (`LDM`, `Tonaj`, `Temp °C`) și tarifele (`€/km`, `€/LDM`) din pagina `Clienți` (vizualizare carduri, tabel, modal detalii, modal adăugare/editare, editare în masă, export Excel, căutare și sortare) și din subtitlul din sidebar, transformând secțiunea într-o bază de clienți curată (companie, țară, CUI/VAT, persoană de contact, telefon, e-mail, scadență și domeniu/observații fără sufixe `°C`).
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `src/App.tsx`, `src/i18n/i18n.tsx`
- **Ramură / Commit:** `main` (necomis încă)
- **Build / Teste:** `npx tsc -b && npx vite build` (`0` erori); verificat E2E Playwright (`verify_clean_clients_page.mjs`) pe desktop (light/dark + modal) și mobil 390px.

### 2026-12-08 15:24 — Corectare etichete `TRECUT` pe zile viitoare + resetare completă stare GPS/adrese & `no-store` HTML
- **Autor:** Antigravity
- **Ce s-a făcut:** Corectate ambele cauze ale problemelor raportate: (1) în `src/utils/planningRouteSync.ts` (`getPlanningCardLifecycle`) și `src/utils/tripGrouping.ts`, prioritatea calendarului folosește acum data reală a coloanei (`dayMeta.isoDate` înaintea unui `card.isoDate` vechi) și verificarea de dată viitoare (`dateCmp > 0` → `'planned' / Planificată`) rulează **înaintea** flagului `card.completed`, prevenind afișarea eronată `✓ TRECUT` pe zile viitoare (`MIE 9`, `JOI 10`, `VIN 11` etc.), și eliminate flagurile `completed: true` reziduale de pe cardurile `card-16` și `card-17` din `BASE_SEED_HOURLY_CARDS` + normalizare în `alignLegacySeedCardsToCurrentWeek` din `src/components/Planning7DaysView.tsx`; (2) garantată resetarea totală la fiecare deschidere a modalelor `Cursă nouă` și `Cursă / Comandă nouă`: adăugate chei de remount per sesiune (`qcModalKey` în `Planning7DaysView.tsx`, `newOrderModalKey` în `OrdersAndTripsView.tsx`), reset `qcTheme` și `newAllocationMode`, plus `useEffect([value])` în `src/components/GoogleMapsAddressInput.tsx` care curăță instantaneu subtitlul `selectedAddressDetail` și `gpsError` când câmpul e golit; (3) actualizat `server.mjs` să trimită `Cache-Control: no-cache, no-store, must-revalidate` pentru `.html` și SPA fallback astfel încât browserul să încarce mereu cel mai nou build după refresh.
- **Fișiere:** `src/utils/planningRouteSync.ts`, `src/utils/tripGrouping.ts`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/GoogleMapsAddressInput.tsx`, `server.mjs`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `tsc -b && vite build` (`0` erori), `node --check server.mjs sharedOrderPdfParser.mjs tmsServer.mjs` OK, `curl -sI http://localhost:3645/` (`Cache-Control: no-cache, no-store, must-revalidate`), `verify_empty_order_modals.mjs` (`0` carduri `past` pe zile viitoare, `0` subtitrări GPS/adrese reziduale la redeschidere, `0` grade/rute în dropdown clienți), `verify_pdf_upload_modals.mjs` OK, inspecție vizuală `verify_planning_future_not_trecut_light.png`.

### 2026-12-08 15:19 — Eliminare grade (°C), LDM și rute predefinite (`Viena → Rotterdam`) din căutarea Clienților
- **Autor:** Antigravity
- **Ce s-a făcut:** Curățat selectorul și lista de căutare clienți din `src/components/ClientDropdownSelect.tsx` și dezactivată suprascrierea rutei/mărfii la selectarea clientului în modalele operaționale: (1) în `ClientDropdownSelect.tsx`, eliminată linia cu ruta, LDM și gradele (`°C`) din fiecare element al dropdown-ului (afișând curat doar codul de țară, denumirea clientului și CUI/VAT), înlocuit badge-ul de rută din declanșator (`RO · VAT`), și restrâns filtrul de căutare la `name`, `vatCode` și `countryCode`; (2) în `src/components/Planning7DaysView.tsx` (`Cursă nouă`) și `src/components/OrdersAndTripsView.tsx` (`Cursă / Comandă nouă`), eliminat callback-ul `onSelectClientRecord` care suprascria automat câmpurile de încărcare/descărcare/LDM/tonaj/temperatură cu rute și temperaturi prestabilite când se alegea un client.
- **Fișiere:** `src/components/ClientDropdownSelect.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `tsc -b && vite build` (`0` erori), `verify_empty_order_modals.mjs` (zero `Viena → Rotterdam`, `°C` sau `LDM` în căutarea clienți; selectarea clientului păstrează ruta/mărfurile goale), `verify_pdf_upload_modals.mjs` (toate testele PDF Light/Dark/Mobile `390px` OK), inspecție vizuală `verify_clean_client_dropdown_light.png`.

### 2026-12-08 15:19 — Eliminare grade (°C), LDM și rute predefinite (`Viena → Rotterdam`) din căutarea Clienților
- **Autor:** Antigravity
- **Ce s-a făcut:** Curățat selectorul și lista de căutare clienți din `src/components/ClientDropdownSelect.tsx` și dezactivată suprascrierea rutei/mărfii la selectarea clientului în modalele operaționale: (1) în `ClientDropdownSelect.tsx`, eliminată linia cu ruta, LDM și gradele (`°C`) din fiecare element al dropdown-ului (afișând curat doar codul de țară, denumirea clientului și CUI/VAT), înlocuit badge-ul de rută din declanșator (`RO · VAT`), și restrâns filtrul de căutare la `name`, `vatCode` și `countryCode`; (2) în `src/components/Planning7DaysView.tsx` (`Cursă nouă`) și `src/components/OrdersAndTripsView.tsx` (`Cursă / Comandă nouă`), eliminat callback-ul `onSelectClientRecord` care suprascria automat câmpurile de încărcare/descărcare/LDM/tonaj/temperatură cu rute și temperaturi prestabilite când se alegea un client.
- **Fișiere:** `src/components/ClientDropdownSelect.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `tsc -b && vite build` (`0` erori), `verify_empty_order_modals.mjs` (zero `Viena → Rotterdam`, `°C` sau `LDM` în căutarea clienți; selectarea clientului păstrează ruta/mărfurile goale), `verify_pdf_upload_modals.mjs` (toate testele PDF Light/Dark/Mobile `390px` OK), inspecție vizuală `verify_clean_client_dropdown_light.png`.

### 2026-12-08 15:17 — Buton „Încarcă Comandă PDF” + Parser Multi-Model European (RO/DE/NL/EN/FR/Laadlijst/TimoCom)
- **Autor:** Antigravity
- **Ce s-a făcut:** Implementat sistem complet de încărcare și citire automată a comenzilor de transport din fișiere PDF de orice model/format: (1) creat `sharedOrderPdfParser.mjs` (+ `sharedOrderPdfParser.d.mts`) cu reconstrucție spațială a rândurilor și coloanelor `(x, y)` pentru separarea corectă stânga/dreapta (încărcare vs. descărcare), detecție multi-stop (`Laadlijst / Loslijst` cu agregare automată și selector per oprire), recunoaștere multilingvă (`Transportauftrag` DE/AT, `Transportopdracht` NL/BE, `Comandă de Transport` RO, `Transport Order` EN, `Ordre de Transport` FR, TimoCom, 123Cargo), potrivire coduri poștale/orașe europene prin `sharedLogisticsCore.mjs`, normalizare unități `kg -> T`, `EUR/€`, `LDM`, tip paleți (`Europallet`, `Blokpallet`, `Eenmalige`, `CC TAG 6`), colli, temperatură și excludere automată a `Blue Trans Spedition` din câmpul Client; (2) instalat `pdfjs-dist` și izolat în chunk lazy-loaded `vendor-pdfjs` + worker local în `vite.config.ts`, plus `src/utils/pdfOrderParser.ts` cu fallback raster pentru PDF-uri scanate; (3) adăugat endpoint autentificat `POST /api/tms/parse-order-pdf` în `tmsServer.mjs` (RBAC anti-`SOFER`, suport opțional AI Vision/LLM dacă există `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` în `.env`); (4) creată componenta Apple HIG Light/Dark `src/components/PdfOrderUploadBox.tsx` (click sau drag & drop, selector comenzi din PDF-uri multi-oprire, buton `+ Importă toate (N)` în Comenzi) și integrată în modalele `Cursă nouă` (`src/components/Planning7DaysView.tsx`) și `Cursă / Comandă nouă` (`src/components/OrdersAndTripsView.tsx`).
- **Fișiere:** `package.json`, `package-lock.json`, `vite.config.ts`, `src/vite-env.d.ts`, `sharedOrderPdfParser.mjs`, `sharedOrderPdfParser.d.mts`, `tmsServer.mjs`, `src/utils/pdfOrderParser.ts`, `src/components/PdfOrderUploadBox.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `tsc -b && vite build` (`0` erori, chunk-uri `vendor-pdfjs` + `pdf.worker.min-*.mjs`), `node --check sharedOrderPdfParser.mjs tmsServer.mjs`, `verify_pdf_upload_modals.mjs` (testare reală cu `Exemplu TRIP.pdf` `6 pagini / 11 comenzi`, `German Transportauftrag PDF`, RBAC `401`, batch import `11` comenzi, `0px` overflow pe `390px` și `1440px`, `0` erori consolă/HTTP), `verify_empty_order_modals.mjs` (OK), inspecție vizuală pe `verify_pdf_cursa_noua_loaded_light.png`, `verify_pdf_cursa_noua_german_dark.png`, `verify_pdf_comanda_noua_loaded_light.png` și `verify_pdf_comanda_noua_mobile_390.png`.

### 2026-12-08 15:17 — Buton „Încarcă Comandă PDF” + Parser Multi-Model European (RO/DE/NL/EN/FR/Laadlijst/TimoCom)
- **Autor:** Antigravity
- **Ce s-a făcut:** Implementat sistem complet de încărcare și citire automată a comenzilor de transport din fișiere PDF de orice model/format: (1) creat `sharedOrderPdfParser.mjs` (+ `sharedOrderPdfParser.d.mts`) cu reconstrucție spațială a rândurilor și coloanelor `(x, y)` pentru separarea corectă stânga/dreapta (încărcare vs. descărcare), detecție multi-stop (`Laadlijst / Loslijst` cu agregare automată și selector per oprire), recunoaștere multilingvă (`Transportauftrag` DE/AT, `Transportopdracht` NL/BE, `Comandă de Transport` RO, `Transport Order` EN, `Ordre de Transport` FR, TimoCom, 123Cargo), potrivire coduri poștale/orașe europene prin `sharedLogisticsCore.mjs`, normalizare unități `kg -> T`, `EUR/€`, `LDM`, tip paleți (`Europallet`, `Blokpallet`, `Eenmalige`, `CC TAG 6`), colli, temperatură și excludere automată a `Blue Trans Spedition` din câmpul Client; (2) instalat `pdfjs-dist` și izolat în chunk lazy-loaded `vendor-pdfjs` + worker local în `vite.config.ts`, plus `src/utils/pdfOrderParser.ts` cu fallback raster pentru PDF-uri scanate; (3) adăugat endpoint autentificat `POST /api/tms/parse-order-pdf` în `tmsServer.mjs` (RBAC anti-`SOFER`, suport opțional AI Vision/LLM dacă există `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` în `.env`); (4) creată componenta Apple HIG Light/Dark `src/components/PdfOrderUploadBox.tsx` (click sau drag & drop, selector comenzi din PDF-uri multi-oprire, buton `+ Importă toate (N)` în Comenzi) și integrată în modalele `Cursă nouă` (`src/components/Planning7DaysView.tsx`) și `Cursă / Comandă nouă` (`src/components/OrdersAndTripsView.tsx`).
- **Fișiere:** `package.json`, `package-lock.json`, `vite.config.ts`, `src/vite-env.d.ts`, `sharedOrderPdfParser.mjs`, `sharedOrderPdfParser.d.mts`, `tmsServer.mjs`, `src/utils/pdfOrderParser.ts`, `src/components/PdfOrderUploadBox.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `tsc -b && vite build` (`0` erori, chunk-uri `vendor-pdfjs` + `pdf.worker.min-*.mjs`), `node --check sharedOrderPdfParser.mjs tmsServer.mjs`, `verify_pdf_upload_modals.mjs` (testare reală cu `Exemplu TRIP.pdf` `6 pagini / 11 comenzi`, `German Transportauftrag PDF`, RBAC `401`, batch import `11` comenzi, `0px` overflow pe `390px` și `1440px`, `0` erori consolă/HTTP), `verify_empty_order_modals.mjs` (OK), inspecție vizuală pe `verify_pdf_cursa_noua_loaded_light.png`, `verify_pdf_cursa_noua_german_dark.png`, `verify_pdf_comanda_noua_loaded_light.png` și `verify_pdf_comanda_noua_mobile_390.png`.

### 2026-12-08 15:06 — Modalele „Cursă nouă” și „Cursă / Comandă nouă” pornesc complet goale (fără date fake precompletate)
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminate valorile hardcodate precompletate din ambele modale de adăugare cursă/comandă: (1) în `src/components/Planning7DaysView.tsx`, inițializate la `''` câmpurile `qcClient`, `qcFrom`, `qcTo`, `qcLdm`, `qcWeight`, `qcPallets`, `qcTemp` și `qcRevenue`, adăugat helper `resetQuickCreateFields()` apelat la deschiderea și închiderea modalului (păstrând selecția de zi/ordine cât timp fereastra e deschisă), adăugate placeholder-e sugestive (`Ex: 3.0`, `Ex: 4.2`, `Ex: 9`, `Ex: 4`, `Ex: 680`), validare explicită pentru `qcFrom`/`qcTo` la submit și protecții neutre pe previzualizarea `Rută Camion 40T` și `qc-compatibility-pill` cât timp câmpurile sunt goale (fără alertă falsă `depășește`); (2) în `src/components/OrdersAndTripsView.tsx`, inițializate și resetate la fiecare deschidere în `useEffect([showNewOrderModal])` câmpurile `newClient`, `newFromCity`, `newFromCountry`, `newToCity`, `newToCountry`, `newLdm`, `newWeight`, `newPallets`, `newTemp` și `newRevenue`, adăugate placeholder-e și protejate cardul `CALCUL AUTOMAT DISTANȚĂ RUTIERĂ & COST ESTIMAT` și `direct-allocation-compat-alert` când ruta/LDM sunt goale, păstrând auto-completarea intenționată la selectarea unui client din `ClientDropdownSelect`.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `tsc -b && vite build` (`0` erori), `verify_empty_order_modals.mjs` (toate verificările `Cursă nouă` + `Cursă / Comandă nouă` Light/Dark, auto-fill la alegerea clientului și reset la redeschidere OK), `verify_sparc_upgrades.mjs` (`[1/6]`–`[4/6]` creare comandă & documente CMR/PDF OK), `audit_cap_coada_system.mjs` (`0px` overflow și `0` erori consolă/HTTP), inspecție vizuală pe `verify_empty_cursa_noua_light.png`, `verify_empty_cursa_noua_dark.png`, `verify_empty_comanda_noua_light.png` și `verify_empty_comanda_noua_dark.png`.

### 2026-12-08 14:55 — Eliminare suprapunere etichete & badge-uri `Unde sunt / Harta` în `GoogleMapsAddressInput` și modal Client
- **Autor:** Antigravity
- **Ce s-a făcut:** Corectată la rădăcină suprapunerea etichetelor și butoanelor `Unde sunt / Harta` din grilele pe 2 coloane: (1) în `src/components/GoogleMapsAddressInput.tsx`, adăugat `min-w-0 w-full` pe container, înlocuit `shrink-0` de pe `<label>` și containerul flex nerewrapat cu `flex-wrap items-center justify-between gap-x-2 gap-y-1 min-w-0` + `min-w-0 flex-1 leading-snug` pe `<label>` + `shrink-0 ml-auto` pe acțiuni și mărit padding-ul drept al inputului (`pr-16`) astfel încât niciun text lung să nu atingă pictogramele GPS/Maps sau coloana vecină; (2) în `src/components/TmsOperationsView.tsx` (modalul `BAZĂ CLIENȚI & CONTRACTE COMERCIALE`), mărit containerul de la `max-w-lg` la `max-w-2xl` și ajustate etichetele la `Oraș / Hub Încărcare` / `Oraș / Hub Descărcare` pentru aliniere perfectă pe o singură linie pe desktop, tabletă și mobil.
- **Fișiere:** `src/components/GoogleMapsAddressInput.tsx`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `tsc -b && vite build` (`0` erori), `verify_client_modal_no_overlap.mjs` (`0px` overflow și `overlapBetweenColumns: false` pe `1440px`, `680px` și `390px`), inspecție vizuală pe `verify_client_modal_light.png`, `verify_client_modal_dark.png` și `verify_client_modal_mobile_390.png`.

### 2026-11-27 20:16 — Separare completă Panou Super-Admin Platformă vs. Spații Izolate Tenanți
- **Autor:** Antigravity
- **Ce s-a făcut:** Separat complet panoul de administrare SaaS al platformei (**Super-Admin**) de toate paginile tenanților: (1) adăugat contul dedicat `usr-superadmin-1` (`superadmin@sferletms.ro` / `username: superadmin`, `tenantId: 'all'`, `isSuperAdmin: true`) și migrat `usr-admin-1` (`admin@bluetrans.ro`) la `tenantId: 'blue-trans'` cu auto-migrare idempotentă în `authServer.mjs`; (2) izolare strictă pe tenant a tuturor rutelor `/api/auth/users*` și `/api/tms/state` în `authServer.mjs` + `tmsServer.mjs` (eliminat și fallback-ul `usr-admin-1` din `isGlobalTenantAdmin`, iar tenanții nu mai primesc lista altor organizații); (3) creată consola separată `src/components/SuperAdminConsoleView.tsx` cu tab-urile `Companii SaaS` (`TenantsManagementView`) și `Utilizatori Platformă & Tenanți`, plus butonul `← Super-Admin` la inspectarea unui tenant; (4) eliminate din paginile oricărui tenant (inclusiv `admin@bluetrans.ro` și în modul inspectare): tab-ul `Companii SaaS`, formularul `+ Creează Tenant SaaS` din `TmsOperationsView.tsx` (`Integrări API`), switcher-ul `[• Blue v]` din antet și din foaia mobilă `...`, selectorii `inv-tenant`/`edit-tenant` din `UsersAdminView.tsx` și subtitlul `Conturi · Companii SaaS` din `App.tsx` / `i18n.tsx` (`Conturi · Portal Șoferi`), plus resincronizare automată `localStorage` în `apiVerifySession` pentru sesiunile vechi din browser.
- **Fișiere:** `authServer.mjs`, `tmsServer.mjs`, `src/data/authClient.ts`, `src/components/SuperAdminConsoleView.tsx`, `src/components/TenantsManagementView.tsx`, `src/components/UsersAdminView.tsx`, `src/components/TmsOperationsView.tsx`, `src/i18n/i18n.tsx`, `src/App.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `tsc -b && vite build` (`0` erori), `node --check authServer.mjs tmsServer.mjs server.mjs` OK, `verify_superadmin_vs_tenant.mjs` (`4/4`, RBAC 403 cross-tenant + zero urme SaaS la tenant), `verify_multitenant_module.mjs`, `verify_bnr_dynamic_island.mjs`, `verify_dynamic_island.mjs` (`5/5`), `verify_tenant_tahoe_theme.mjs`, `audit_cap_coada_system.mjs` (`0` erori consolă/HTTP, `0px` overflow pe desktop/mobil/șofer), plus inspecție vizuală pe `verify_tenant_clean_users_light.png`, `verify_superadmin_console_light.png`, `verify_superadmin_console_dark.png`, `verify_superadmin_console_mobile_390.png` și `verify_multitenant_whitelabel_dark.png`.

### 2026-11-27 19:12 — Curs Valutar Oficial BNR live și Calculator Rapid în Dynamic Island & Mobil
- **Autor:** Antigravity
- **Ce s-a făcut:** Integrat cursul valutar oficial BNR (`EUR`, `USD`, `GBP`, `CHF`, `MDL`) direct în **Dynamic Island** (desktop) și în panoul compact mobil `... (Opțiuni & Cont)`: (1) adăugat endpoint-ul proxy public `GET /api/public/bnr-rates` în `tmsServer.mjs` cu parsare directă a feed-ului XML oficial `https://curs.bnr.ro/nbrfxrates10days.xml`, calcul automat al variației zilnice (`delta` față de ziua lucrătoare anterioară), cache RAM `15 min` + persistență atomică `_bnr_fx_cache.json` + cooldown `60s` la refresh manual și fallback garantat HTTP `200`; (2) adăugate tipurile și hook-ul reactiv `useBnrRates` cu cache `localStorage` (`bluetrans:bnrRates:v1`) în `src/utils/ecbRates.ts`; (3) creată componenta reutilizabilă `src/components/BnrCurrencyPanel.tsx` cu steaguri vectoriale SVG (`EUR`, `USD`, `GBP`, `CHF`, `MDL`), cursuri cu 4 zecimale `tabular-nums`, badge-uri variație `▲ / ▼`, copiere la 1 click, refresh live și calculator rapid expandabil `RON ⇄ Valută`; (4) integrată în `src/components/HeaderDynamicIsland.tsx` (inclusiv previzualizare `EUR` pe hover peek și scroll intern sigur `max-h-[calc(100dvh-5.5rem)]`) și în foaia mobilă din `src/App.tsx`, cu token-uri neutre Dark/Light în `src/index.css`.
- **Fișiere:** `tmsServer.mjs`, `src/utils/ecbRates.ts`, `src/components/BnrCurrencyPanel.tsx`, `src/components/HeaderDynamicIsland.tsx`, `src/App.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `tsc -b && vite build` (`0` erori), `node --check tmsServer.mjs` OK, `curl /api/public/bnr-rates` (`"source":"bnr"`, `2026-11-27` vs `2026-11-26`), `verify_dynamic_island.mjs` (`5/5`), `verify_bnr_dynamic_island.mjs` (copy, `?refresh=1`, calculator `250 EUR → 1.335,85 RON`, mobile `390px` `overflow: 0`, `inputFontSize: 16`), `verify_tenant_tahoe_theme.mjs`, `audit_cap_coada_system.mjs`, și inspecție vizuală pe `verify_dynamic_island_expanded_light.png`, `verify_dynamic_island_expanded_dark.png`, `verify_bnr_calculator_expanded.png` și `verify_mobile_390_more_sheet_dark.png`.

### 2026-11-27 17:56 — Optimizare completă pentru telefon (`320px`–`430px` iOS/Android, Light & Dark)
- **Autor:** Antigravity
- **Ce s-a făcut:** Optimizat complet UX-ul și layout-ul pe telefon (`320px`–`430px`): (1) reparat selectorul mobil `max-width: 480px` în `src/index.css` (`.bts-dynamic-logo > div:last-child`) ca monograma firmelor white-label să rămână vizibilă, și introdus `@media (max-width: 374px)` cu ascunderea codului `RO` lângă steag (`tps-lang-code-trigger` în `src/i18n/i18n.tsx`) și spațiere fină pe ceas astfel încât toate cele 6 controale din antet (inclusiv `Deconectare`) să încapă fără tăiere în `320px` (`r=314px`); (2) compactată bara de sus de pe harta `EuropeLiveMap.tsx` pe `< 375px` ca și butonul `Full Screen` să încapă complet în `320px` (`r=279 <= hostR=291`); (3) aliniat dock-ul mobil Light la `#FFFFFF` pur + aliniat popover-ul `HeaderNotificationsMenu.tsx` direct sub antetul mobil de `62px` (`top-[calc(66px+env(safe-area-inset-top,0px))]`); (4) adăugat selector rapid **Companie Activă (SaaS)** în foaia mobilă `... (Opțiuni & Cont)` din `src/App.tsx` pentru administratori globali de pe telefon.
- **Fișiere:** `src/index.css`, `src/i18n/i18n.tsx`, `src/components/EuropeLiveMap.tsx`, `src/components/HeaderNotificationsMenu.tsx`, `src/App.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `run_prepush_audit.py` (`48/48 🟢 VERDE`, `tsc -b && vite build` + `node --check` `0` erori); `audit_cap_coada_system.mjs` (`0px` overflow și `0` erori pe `320px`, `375px`, `390px`, `430px`, `1440px` + `/sofer/BH-67-STS`); inspecție vizuală pe `verify_mobile_320_dark.png`, `verify_mobile_390_light_dock.png`, `verify_mobile_390_lang_dark.png` și `verify_mobile_390_more_sheet_dark.png`.

### 2026-11-27 17:50 — Neutralizare totală Dark Mode (Dynamic Island, meniu Limbă, Notificări, Dock, Hartă & 3D) + Steaguri vectoriale în selectorul de limbă
- **Autor:** Antigravity
- **Ce s-a făcut:** Auditată și eliminată orice tentă albastru-marin reziduală pe Dark Mode, restabilind în același timp unificarea header/sidebar în `src/index.css`: (1) neutralizate complet `.tps-dynamic-island-shell` (`#141416`, highlight & tile-uri neutre, accent `--tenant-accent-text`), `.tps-lang-menu` (`#1C1C1E`), `.tps-notif-popover` (`#1C1C1E`), `.tps-mobile-dock` (`#18181A`), `.planning-toolbar-header` (`#1C1C1E`), `.tms-weather-hud-glass`, `.tms-map-glass-pill`, `.planning-trip-card` headers/mask/chip-uri, `.login-auth-glass` și `.tps-tahoe-table-footer` pe Apple Charcoal pur; (2) actualizate overlay-urile inline/Full Screen din `EuropeLiveMap.tsx`, `FleetVinAndDossierModal.tsx` și `TruckShowroom3D.tsx` la charcoal (`#0C0C0E` / `rgba(24,24,26,...)`); (3) re-aplicată unificarea `#FFFFFF` / `#18181A` fără blur/umbre suplimentare pe `--ui-glass-bar` și `--ui-glass-sidebar` în `src/index.css`; (4) reintroduse **steagurile vectoriale SVG** (`LanguageFlag` pentru `RO`, `EN/GB`, `FR`, `DE`) atât în butonul din antet cât și în dropdown-ul `.tps-lang-menu` din `src/i18n/i18n.tsx`.
- **Fișiere:** `src/index.css`, `src/i18n/i18n.tsx`, `src/components/EuropeLiveMap.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/TruckShowroom3D.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, necomis)
- **Build / Teste:** `run_prepush_audit.py` (`48/48 🟢 VERDE`, `tsc -b && vite build` + `node --check` `0` erori); verificare E2E Chrome cu exit code `0`: `verify_dynamic_island.mjs` (`5/5`), `verify_header_bell_and_lang.mjs`, `verify_tenant_tahoe_theme.mjs` și `verify_multitenant_module.mjs`, plus inspecție vizuală pe `verify_header_lang_bell_dark.png`, `verify_header_lang_bell_light.png`, `verify_dynamic_island_expanded_dark.png` și `verify_tahoe_neutral_dark.png`.

### 2026-11-27 17:41 — Actualizare cotă standard TVA România de la `19%` la `21%` (Legea 141/2025 · 2026)
- **Autor:** Antigravity
- **Ce s-a făcut:** Actualizată cota standard de TVA pentru clienții interni România (`RO`) de la `19%` la `21%` în conformitate cu Legea nr. 141/2025 (menținând scutirea / taxarea inversă `0% AE` pentru cursele intracomunitare UE): (1) XML ANAF e-Factura (`src/utils/eFacturaXml.ts`: `vatRate = 21`, `subtotal * 0.21`); (2) modelul printabil Comandă & Factură (`src/components/CmrAndInvoiceModal.tsx`: regim implicit `'RO_21'` cu compatibilitate `'RO_19'` tratat tot ca `21%`, total net/TVA `21%` și text Art. 291 alin. (1) actualizat); (3) adaptorul SmartBill (`tmsServer.mjs`: `taxPercentage: isDomesticRo ? 21 : 0`); (4) verificarea V3 #3.7 în `.agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py` și aserțiunile din `verify_wave1_security_tax.mjs`.
- **Fișiere:** `src/utils/eFacturaXml.ts`, `src/components/CmrAndInvoiceModal.tsx`, `tmsServer.mjs`, `.agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (local, urmează push)
- **Build / Teste:** `run_prepush_audit.py` (`48/48 🟢 VERDE`, `tsc -b && vite build` + `node --check` `0` erori), `verify_wave1_security_tax.mjs` (`7/7` inclusiv SmartBill RO `21%` vs NL `0%`) și `verify_sparc_upgrades.mjs` (`6/6`).

### 2026-11-27 17:33 — Mutare card meteo (`Vreme pe Coridor` / `Vreme în Zonă`) în stânga-sus pe hartă
- **Autor:** Antigravity
- **Ce s-a făcut:** Mutat panoul desktop Liquid Glass `weather-cities-hud` din dreapta-sus (`top-[50px] right-3`) în colțul **stânga-sus** al hărții (`top-3 left-3`, `max-h-[calc(100%-64px)]`) în `src/components/EuropeLiveMap.tsx` (valabil atât pe Control Center, cât și pe Full Screen), eliberând zona de sub butoanele `[Glob | Zi / Noapte | Vreme]` și zona est-europeană a rutei, păstrând distanța față de legenda din stânga-jos. Centrat și toast-ul temporar de zoom (`map-zoom-status-hint` la `top-3 left-1/2 -translate-x-1/2`) pentru a nu se suprapune cu panoul meteo.
- **Fișiere:** `src/components/EuropeLiveMap.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`48/48 🟢 VERDE`, `tsc -b && vite build` + `node --check` `0` erori); `verify_weather_hud.mjs` (inspectat vizual `verify_weather_hud_desktop_wide.png`, `verify_weather_hud_light.png`, `verify_weather_hud_mobile.png`), `verify_tenant_tahoe_theme.mjs` și `verify_reports_and_dashboard_charts.mjs` trecute cu exit code `0`.

### 2026-11-27 17:30 — Unificare completă fundal, borduri (`var(--ui-separator)`) și colț Header / Sidebar Light & Dark
- **Autor:** Antigravity
- **Ce s-a făcut:** Unificate complet suprafețele, separatoarele și colțul de joncțiune dintre `<aside>`, `.tps-brand-bar` și `<header>`: (1) aliniate `--ui-glass-bar` și `--ui-glass-sidebar` la exact același token (`#FFFFFF` în Light Mode / `#18181A` în Dark Mode, inclusiv în `@media (prefers-reduced-transparency: reduce)` și în bara mobilă `.tps-top-header`); (2) eliminat efectul `backdrop-filter`, umbrele suprapuse `box-shadow` și gradientul `.tps-navy-header::after` care întunecau diferit marginea la 76px; (3) înlocuit `border-white/10` cu `border-[var(--ui-separator)]` pe `<aside>`, `.tps-brand-bar` și `<header>` și eliminat halo-ul `drop-shadow` inactiv de pe `.bts-dynamic-logo`.
- **Fișiere:** `src/index.css`, `src/App.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`48/48 🟢 VERDE`, `tsc -b && vite build` + `node --check` `0` erori); verificare E2E și pixeli Retina (`verify_tenant_tahoe_theme.mjs`, `verify_dynamic_island.mjs`, `verify_multitenant_module.mjs`): `brand_corner`/`sidebar_nav`/`header_near` pixel-exact `(255,255,255)` Light (`border 235,235,235`) și `(24,24,26)` Dark (`border 45,45,47`), `0` erori.

### 2026-11-27 15:35 — Modul Multi-Tenant SaaS complet (Hub Companii, White-Label & Izolare Backend/RBAC)
- **Autor:** Antigravity
- **Ce s-a făcut:** Construit modulul Multi-Tenant SaaS complet pentru onboarding și izolare strictă pe companii: (1) tab dedicat `Companii SaaS` în `Utilizatori` (`src/components/TenantsManagementView.tsx`) cu formular de onboarding în 30s, modal nativ `<dialog closedby="any">` de editare/branding și ștergere sigură, alegere mod inițializare (`Spațiu Curat (Producție Client Real)` vs `Date Demo Complete`), 8 preseturi cromatice + hex picker și comutator rapid în antet (`header-tenant-switcher`); (2) branding dinamic white-label în `DynamicBrandLogo.tsx` (monogramă `--tenant-accent`, nume companie și slogan propriu pentru companiile noi, păstrând identitatea Blue Trans intactă pe `'blue-trans'`); (3) scoping per-user `tenantId` (`'all'` vs slug companie) în `authServer.mjs` & `UsersAdminView.tsx` + filtrare/crud `PATCH`/`DELETE /api/tms/tenants/:id`, inițializare profil legal și blocare cross-tenant `403` în `tmsServer.mjs`; (4) protecție anti-crash pentru spații curate cu flotă goală (`trailers === []`) în `DriverPortalView.tsx`, `planningRouteSync.ts` și `App.tsx`.
- **Fișiere:** `authServer.mjs`, `tmsServer.mjs`, `src/data/authClient.ts`, `src/data/tmsSyncClient.ts`, `src/components/DynamicBrandLogo.tsx`, `src/components/TenantsManagementView.tsx`, `src/components/UsersAdminView.tsx`, `src/components/DriverPortalView.tsx`, `src/utils/planningRouteSync.ts`, `src/App.tsx`, `src/i18n/i18n.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`48/48 🟢 VERDE`, `tsc -b && vite build` + `node --check` `0` erori); E2E complet cu exit code `0`: `verify_multitenant_module.mjs` (onboarding `#E11D48` `Spațiu Curat`, branding white-label Dark, izolare user + `403` cross-tenant, `0px` overflow `390px`), `verify_wave1_security_tax.mjs` (`7/7`), `verify_sparc_upgrades.mjs` (`6/6`), `verify_waves23_e2e.mjs` (`7/7`), `verify_tenant_tahoe_theme.mjs`, `verify_reports_and_dashboard_charts.mjs` și `audit_cap_coada_system.mjs` (`0` erori console/page/HTTP).

### 2026-11-27 15:12 — Instalare & integrare `apple-tahoe-tenant-design` (suprafețe neutre & motor `--tenant-accent`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Instalat skill-ul `.agents/skills/apple-tahoe-tenant-design/SKILL.md` și creat motorul dinamic `src/utils/tenantTheme.ts` (`applyTenantTheme`), conectat în `src/App.tsx` la `activeTenant?.primaryColor` și sincronizat cu `html.dark` + `[data-theme="light"]`. Neutralizate suprafețele structurale din `src/index.css` și `index.html` pe Apple Charcoal pur în Dark Mode (`#0C0C0E` fundal / `#1C1C1E` carduri / `#18181A` sidebar-header fără tentă albăstruie + neutralizare scară `--color-slate-*`) și alabastru pur în Light Mode (`#F2F2F4` / `#FFFFFF`), cu butoane `.tahoe-btn-primary`, row-uri active în sidebar, inele focus, hover-uri tabele și seria primară din graficele `ControlCenterView` & `ReportsView` derivate din `--tenant-accent` / `--tenant-accent-fg` + `@media (prefers-reduced-transparency)` & `(prefers-reduced-motion)`.
- **Fișiere:** `.agents/skills/apple-tahoe-tenant-design/SKILL.md`, `src/utils/tenantTheme.ts`, `src/App.tsx`, `src/index.css`, `index.html`, `src/components/ControlCenterView.tsx`, `src/components/ReportsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `npm run build` trecut (`0` erori); test Chrome multi-tenant `verify_tenant_tahoe_theme.mjs` (`#0C0C0E`/`#1C1C1E` Dark, `#F2F2F4`/`#FFFFFF` Light, culori extreme `#0F172A` ratio `17.85`, `#FACC15` cu text `#111113` ratio `12.32`, `#E11D48` ratio `4.70`, `0px` overflow pe `1440/390/375px`, `0` erori); regresie completă `verify_sparc_upgrades.mjs`, `verify_waves23_e2e.mjs`, `verify_dynamic_island.mjs` și `audit_cap_coada_system.mjs` trecută integral.

### 2026-11-27 14:56 — Eliminare bară gri scroll sidebar & compactare ritm vertical
- **Autor:** Antigravity
- **Ce s-a făcut:** Compactată ușor spațierea verticală pe meniul lateral desktop (`px-2.5 py-2 space-y-0.5`, butoane `px-3.5 py-1.5 rounded-[13px]`, card profil `p-2.5 rounded-[18px]`) și aplicată clasa `.no-scrollbar` pe `<nav aria-label="Meniu principal">` în `src/App.tsx`, astfel încât toate cele 10 taburi să încapă fără overflow pe desktop (`1440×900` și `1280×760`) și bara gri nativă de scroll să nu mai apară pe marginea sidebarului nici la ferestre joase.
- **Fișiere:** `src/App.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `npm run build` + `audit-gatekeeper` (`48/48 -> 🟢 VERDE`); verificare Puppeteer pe Chrome Retina (`navScrollHeight == navClientHeight`, `overflowY: 0`, `scrollbarWidth: "none"` atât la `1440×900` cât și la `1280×760`) și inspecție vizuală pe `verify_sidebar_no_scrollbar_light.png`.

### 2026-11-27 14:56 — Eliminare bară gri scroll sidebar & compactare ritm vertical
- **Autor:** Antigravity
- **Ce s-a făcut:** Compactată ușor spațierea verticală pe meniul lateral desktop (`px-2.5 py-2 space-y-0.5`, butoane `px-3.5 py-1.5 rounded-[13px]`, card profil `p-2.5 rounded-[18px]`) și aplicată clasa `.no-scrollbar` pe `<nav aria-label="Meniu principal">` în `src/App.tsx`, astfel încât toate cele 10 taburi să încapă fără overflow pe desktop (`1440×900` și `1280×760`) și bara gri nativă de scroll să nu mai apară pe marginea sidebarului nici la ferestre joase.
- **Fișiere:** `src/App.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `npm run build` + `audit-gatekeeper` (`48/48 -> 🟢 VERDE`); verificare Puppeteer pe Chrome Retina (`navScrollHeight == navClientHeight`, `overflowY: 0`, `scrollbarWidth: "none"` atât la `1440×900` cât și la `1280×760`) și inspecție vizuală pe `verify_sidebar_no_scrollbar_light.png`.

### 2026-11-27 14:52 — Pagină dedicată Rapoarte & grafice de bază pe Dashboard (`Control Center`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Adăugată pagina dedicată **Rapoarte** (`src/components/ReportsView.tsx`) cu 3 sub-taburi Apple Segmented Control (`Prezentare Generală`, `Financiar & Clienți`, `Flotă, LDM & Conformitate`), 4 KPI-uri monocrome (`Venit Total Facturat`, `Profit Net & Marjă`, `Grad Încărcare Flotă`, `Pipeline & Conformitate`), grafic vectorial SVG grupat (Venit / Costuri / Profit Net per cursă + drilldown interactiv), grafic SVG Donut pentru statusul facturilor, utilizare LDM per remorcă, top clienți, sumar deconturi șoferi, expirări acte (45 zile), program condus CE 561 și export `.xlsx` per secțiune. Adăugate pe dashboard-ul **Control Center** (`src/components/ControlCenterView.tsx`) 2 carduri cu grafice live (inel SVG + bare încărcare LDM pe unități și grafic bar venit/costuri/profit + status curse) cu legătură directă către `Rapoarte` și `Facturare`, plus rutare, traduceri (`RO/EN/FR/DE`) și permisiuni (`ADMIN`, `DISPECER`, `FINANCIAR`, exclus `SOFER`) în `src/App.tsx` și `src/i18n/i18n.tsx`.
- **Fișiere:** `src/components/ReportsView.tsx`, `src/components/ControlCenterView.tsx`, `src/App.tsx`, `src/i18n/i18n.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`48/48 -> 🟢 VERDE`, `npm run build` trecut, `0` erori); verificare Puppeteer `verify_reports_and_dashboard_charts.mjs` (`overflowPx: 0`, `smallInputCount: 0`, `smallTargetCount: 0` pe desktop `1440px` și mobil `320px/390px` Light & Dark, `0` erori runtime/HTTP); regresie completă `verify_waves23_e2e.mjs`, `verify_wave1_security_tax.mjs`, `verify_pin_pwa_tripdocs.mjs` și `audit_cap_coada_system.mjs` trecută integral.

### 2026-11-27 14:52 — Pagină dedicată Rapoarte & grafice de bază pe Dashboard (`Control Center`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Adăugată pagina dedicată **Rapoarte** (`src/components/ReportsView.tsx`) cu 3 sub-taburi Apple Segmented Control (`Prezentare Generală`, `Financiar & Clienți`, `Flotă, LDM & Conformitate`), 4 KPI-uri monocrome (`Venit Total Facturat`, `Profit Net & Marjă`, `Grad Încărcare Flotă`, `Pipeline & Conformitate`), grafic vectorial SVG grupat (Venit / Costuri / Profit Net per cursă + drilldown interactiv), grafic SVG Donut pentru statusul facturilor, utilizare LDM per remorcă, top clienți, sumar deconturi șoferi, expirări acte (45 zile), program condus CE 561 și export `.xlsx` per secțiune. Adăugate pe dashboard-ul **Control Center** (`src/components/ControlCenterView.tsx`) 2 carduri cu grafice live (inel SVG + bare încărcare LDM pe unități și grafic bar venit/costuri/profit + status curse) cu legătură directă către `Rapoarte` și `Facturare`, plus rutare, traduceri (`RO/EN/FR/DE`) și permisiuni (`ADMIN`, `DISPECER`, `FINANCIAR`, exclus `SOFER`) în `src/App.tsx` și `src/i18n/i18n.tsx`.
- **Fișiere:** `src/components/ReportsView.tsx`, `src/components/ControlCenterView.tsx`, `src/App.tsx`, `src/i18n/i18n.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`48/48 -> 🟢 VERDE`, `npm run build` trecut, `0` erori); verificare Puppeteer `verify_reports_and_dashboard_charts.mjs` (`overflowPx: 0`, `smallInputCount: 0`, `smallTargetCount: 0` pe desktop `1440px` și mobil `320px/390px` Light & Dark, `0` erori runtime/HTTP); regresie completă `verify_waves23_e2e.mjs`, `verify_wave1_security_tax.mjs`, `verify_pin_pwa_tripdocs.mjs` și `audit_cap_coada_system.mjs` trecută integral.

### 2026-11-27 14:36 — Remediere Apple HIG pe fereastra Documente CIV (`VehiclePdfViewerModal` + `ExpiryCalendarField`) & gardă CTA în `audit-gatekeeper`
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminată competiția de 5 butoane albastre simultane și zgomotul vizual din fereastra de documente flotă: introdus segmented control neutru (`role="tablist"`), un singur CTA primar `#007AFF` activ pe ecran (`Descarcă` în previzualizare, respectiv `Salvează modificările` în editare), înlocuit `<select>` cu `appearance-none` + `ChevronDown` ne-tăiat (`rounded-xl`), aliniat toate cele 4 câmpuri + badge-ul neutru `Fără expirare` + butonul neutru de calendar în `ExpiryCalendarField.tsx`, eliminat dublura `Închide formularul`, și adăugată verificarea anti-CTA-flood & `<select appearance-none>` în Vectorul V6 al `run_prepush_audit.py`.
- **Fișiere:** `src/components/VehiclePdfViewerModal.tsx`, `src/components/ExpiryCalendarField.tsx`, `src/index.css`, `.agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`48/48 -> 🟢 VERDE`, `npm run build` trecut, `0` erori); verificare DOM & vizuală pe `verify_pdf_modal_view_light.png` și `verify_pdf_modal_edit_light.png` (`primaryCountInViewMode: 1`, `primaryCountInEditMode: 1`, `selectPaddingRight: 32px`, `hasFormDuplicateClose: false`).

### 2026-11-27 14:36 — Remediere Apple HIG pe fereastra Documente CIV (`VehiclePdfViewerModal` + `ExpiryCalendarField`) & gardă CTA în `audit-gatekeeper`
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminată competiția de 5 butoane albastre simultane și zgomotul vizual din fereastra de documente flotă: introdus segmented control neutru (`role="tablist"`), un singur CTA primar `#007AFF` activ pe ecran (`Descarcă` în previzualizare, respectiv `Salvează modificările` în editare), înlocuit `<select>` cu `appearance-none` + `ChevronDown` ne-tăiat (`rounded-xl`), aliniat toate cele 4 câmpuri + badge-ul neutru `Fără expirare` + butonul neutru de calendar în `ExpiryCalendarField.tsx`, eliminat dublura `Închide formularul`, și adăugată verificarea anti-CTA-flood & `<select appearance-none>` în Vectorul V6 al `run_prepush_audit.py`.
- **Fișiere:** `src/components/VehiclePdfViewerModal.tsx`, `src/components/ExpiryCalendarField.tsx`, `src/index.css`, `.agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`48/48 -> 🟢 VERDE`, `npm run build` trecut, `0` erori); verificare DOM & vizuală pe `verify_pdf_modal_view_light.png` și `verify_pdf_modal_edit_light.png` (`primaryCountInViewMode: 1`, `primaryCountInEditMode: 1`, `selectPaddingRight: 32px`, `hasFormDuplicateClose: false`).

### 2026-11-27 14:29 — Plăcuțe de înmatriculare cu tricolorul României (unificare `EuroRoPlate`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Înlocuit simbolul `★` (stea/coroană de stele) de pe plăcuțele de înmatriculare cu **tricolorul României (`#002B7F` · `#FCD116` · `#CE1126`)** peste `RO`, și unificat cele 7 implementări duplicate ale plăcuței sub componenta comună `EuroRoPlate` + `RoTricolorFlag` (`size="compact" | "micro" | "xs" | "md" | "sm" | "lg"`), incluzând și markerul Leaflet de pe hartă și textura plăcuței pe camioanele 3D.
- **Fișiere:** `src/components/EuroRoPlate.tsx`, `src/components/DriverAssignedTripModal.tsx`, `src/components/ControlCenterView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/EuropeLiveMap.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/TruckShowroom3D.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`46/46 -> 🟢 VERDE`, `npm run build` trecut, `0` erori); verificare DOM & vizuală pe `verify_ro_tricolor_plates_light.png` (`25/25` plăcuțe pe `Flotă` cu SVG tricolor, `0` simboluri `★`).

### 2026-11-27 14:29 — Plăcuțe de înmatriculare cu tricolorul României (unificare `EuroRoPlate`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Înlocuit simbolul `★` (stea/coroană de stele) de pe plăcuțele de înmatriculare cu **tricolorul României (`#002B7F` · `#FCD116` · `#CE1126`)** peste `RO`, și unificat cele 7 implementări duplicate ale plăcuței sub componenta comună `EuroRoPlate` + `RoTricolorFlag` (`size="compact" | "micro" | "xs" | "md" | "sm" | "lg"`), incluzând și markerul Leaflet de pe hartă și textura plăcuței pe camioanele 3D.
- **Fișiere:** `src/components/EuroRoPlate.tsx`, `src/components/DriverAssignedTripModal.tsx`, `src/components/ControlCenterView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/EuropeLiveMap.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/TruckShowroom3D.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`46/46 -> 🟢 VERDE`, `npm run build` trecut, `0` erori); verificare DOM & vizuală pe `verify_ro_tricolor_plates_light.png` (`25/25` plăcuțe pe `Flotă` cu SVG tricolor, `0` simboluri `★`).

### 2026-11-27 13:37 — Adaptare Apple Maps Liquid Glass Light Mode pe cardul `Vreme pe Coridor` & legenda hărții
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat culorile întunecate hardcodate de pe panoul meteo al hărții (`Vreme pe Coridor` / `Vreme în Zonă`), strip-ul meteo mobil și legenda `Traseu Rutier Camioane · Zi / Noapte Live` în `EuropeLiveMap.tsx`, introducând clase dedicate Dark/Light în `src/index.css` (`.tms-weather-hud-glass`, `.tms-weather-hud-city`, `.tms-weather-hud-desc`, `.tms-weather-hud-temp`, `.tms-map-legend-text`, `.tms-map-legend-daynight`) aliniate vizual cu `.tms-map-glass-pill`.
- **Fișiere:** `src/components/EuropeLiveMap.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`46/46 -> 🟢 VERDE`, `npm run build` trecut, `0` erori); verificare Puppeteer Light & Dark pe `verify_weather_hud_light.png` / `verify_weather_hud_dark.png`.

### 2026-11-27 13:37 — Adaptare Apple Maps Liquid Glass Light Mode pe cardul `Vreme pe Coridor` & legenda hărții
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat culorile întunecate hardcodate de pe panoul meteo al hărții (`Vreme pe Coridor` / `Vreme în Zonă`), strip-ul meteo mobil și legenda `Traseu Rutier Camioane · Zi / Noapte Live` în `EuropeLiveMap.tsx`, introducând clase dedicate Dark/Light în `src/index.css` (`.tms-weather-hud-glass`, `.tms-weather-hud-city`, `.tms-weather-hud-desc`, `.tms-weather-hud-temp`, `.tms-map-legend-text`, `.tms-map-legend-daynight`) aliniate vizual cu `.tms-map-glass-pill`.
- **Fișiere:** `src/components/EuropeLiveMap.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`46/46 -> 🟢 VERDE`, `npm run build` trecut, `0` erori); verificare Puppeteer Light & Dark pe `verify_weather_hud_light.png` / `verify_weather_hud_dark.png`.

### 2026-11-27 13:25 — Pachet complet Skill-uri (`web-design-guidelines`, `webapp-testing`, `apple-hig`, `superpowers`), Audit Gatekeeper în 6 Vectori & Corecții Mobil/iOS
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Adăugare pachet selectiv de skill-uri curate în `.agents/skills/`:** `web-design-guidelines` (`vercel-labs`), `webapp-testing` (adaptat pentru Node `puppeteer-core` pe `320/375/390/430/1440px`), `apple-hig` (ghid web compact Apple HIG / Tahoe Liquid Glass), `verification-before-completion` și `systematic-debugging` (`obra/superpowers`).
  2. **Audit rând-cu-rând și extindere `audit-gatekeeper` (`SKILL.md` + `scripts/run_prepush_audit.py`):** Remediat bug-urile din script (`if not res.errors:` în V2, regex-ul rigid din V3 pe segmente Bi-Temp, textul `: OK.` hardcodat în Faza 3 înlocuit cu verificări reale `QA-X`), extins V4 cu `node --check` pe backend, extins V5 cu scanare securitate Frontend + Backend (`server.mjs`, `authServer.mjs`, `tmsServer.mjs`, `vite.config.ts`: `/acte-flota`, `scrypt`, `timingSafeEqual`, `SOFER` `403`, HMAC `driverToken`, igienă `.gitignore`/`.env`), și adăugat **Vectorul V6 (`Apple HIG & Web/iOS Interface Guidelines`)**.
  3. **Corecții ergonomice mobil & modale (`src/index.css`, `src/components/DriverPortalView.tsx`):** Eliminată restricția `@supports (-webkit-touch-callout: none)` astfel încât inputurile/select-urile `< 640px` folosesc universal `font-size: 16px`, adăugat `overscroll-behavior: contain` direct pe `.modal-backdrop-lock [role="dialog"]`, extins hit-zone-ul butoanelor compacte din antetul mobil (`::after { inset: -7px }`), și mărit la `min-h-[44px]` butoanele/checkbox-urile tactile din `DriverPortalView.tsx` (`Bon / Factură`, selector cabină, `Bifează toate 8`, 8 puncte Pre-Trip).
- **Fișiere:** `src/index.css`, `src/components/DriverPortalView.tsx`, `.agents/skills/audit-gatekeeper/SKILL.md`, `.agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py`, `.agents/skills/web-design-guidelines/SKILL.md`, `.agents/skills/webapp-testing/SKILL.md`, `.agents/skills/apple-hig/SKILL.md`, `.agents/skills/verification-before-completion/SKILL.md`, `.agents/skills/systematic-debugging/SKILL.md`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`46/46 -> 🟢 VERDE`, `npm run build` trecut, `0` erori); `audit_cap_coada_system.mjs` (`0px` overflow și `smallInputCount: 0` pe `320px/375px/390px/430px/1440px`, `dialogOverscroll: contain`, `0` erori runtime/HTTP); regresiile `verify_wave1_security_tax.mjs` (`7/7`), `verify_pin_pwa_tripdocs.mjs` (`6/6`), `verify_waves23_e2e.mjs` (`7/7`).

### 2026-11-27 13:25 — Pachet complet Skill-uri (`web-design-guidelines`, `webapp-testing`, `apple-hig`, `superpowers`), Audit Gatekeeper în 6 Vectori & Corecții Mobil/iOS
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Adăugare pachet selectiv de skill-uri curate în `.agents/skills/`:** `web-design-guidelines` (`vercel-labs`), `webapp-testing` (adaptat pentru Node `puppeteer-core` pe `320/375/390/430/1440px`), `apple-hig` (ghid web compact Apple HIG / Tahoe Liquid Glass), `verification-before-completion` și `systematic-debugging` (`obra/superpowers`).
  2. **Audit rând-cu-rând și extindere `audit-gatekeeper` (`SKILL.md` + `scripts/run_prepush_audit.py`):** Remediat bug-urile din script (`if not res.errors:` în V2, regex-ul rigid din V3 pe segmente Bi-Temp, textul `: OK.` hardcodat în Faza 3 înlocuit cu verificări reale `QA-X`), extins V4 cu `node --check` pe backend, extins V5 cu scanare securitate Frontend + Backend (`server.mjs`, `authServer.mjs`, `tmsServer.mjs`, `vite.config.ts`: `/acte-flota`, `scrypt`, `timingSafeEqual`, `SOFER` `403`, HMAC `driverToken`, igienă `.gitignore`/`.env`), și adăugat **Vectorul V6 (`Apple HIG & Web/iOS Interface Guidelines`)**.
  3. **Corecții ergonomice mobil & modale (`src/index.css`, `src/components/DriverPortalView.tsx`):** Eliminată restricția `@supports (-webkit-touch-callout: none)` astfel încât inputurile/select-urile `< 640px` folosesc universal `font-size: 16px`, adăugat `overscroll-behavior: contain` direct pe `.modal-backdrop-lock [role="dialog"]`, extins hit-zone-ul butoanelor compacte din antetul mobil (`::after { inset: -7px }`), și mărit la `min-h-[44px]` butoanele/checkbox-urile tactile din `DriverPortalView.tsx` (`Bon / Factură`, selector cabină, `Bifează toate 8`, 8 puncte Pre-Trip).
- **Fișiere:** `src/index.css`, `src/components/DriverPortalView.tsx`, `.agents/skills/audit-gatekeeper/SKILL.md`, `.agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py`, `.agents/skills/web-design-guidelines/SKILL.md`, `.agents/skills/webapp-testing/SKILL.md`, `.agents/skills/apple-hig/SKILL.md`, `.agents/skills/verification-before-completion/SKILL.md`, `.agents/skills/systematic-debugging/SKILL.md`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `run_prepush_audit.py` (`46/46 -> 🟢 VERDE`, `npm run build` trecut, `0` erori); `audit_cap_coada_system.mjs` (`0px` overflow și `smallInputCount: 0` pe `320px/375px/390px/430px/1440px`, `dialogOverscroll: contain`, `0` erori runtime/HTTP); regresiile `verify_wave1_security_tax.mjs` (`7/7`), `verify_pin_pwa_tripdocs.mjs` (`6/6`), `verify_waves23_e2e.mjs` (`7/7`).

### 2026-11-23 09:55 — Valurile 1–3 complete: Securitate & e-Factura, Logică TMS `Exemplu TRIP` & Portal Șofer, Contrast Apple HIG Light/Dark
- **Autor:** Antigravity (Orchestrare SPARC & Verificare E2E multi-fază)
- **Ce s-a făcut:**
  1. **Valul 1 — Securitate, Auth/RBAC, SmartBill/ANAF e-Factura & Hardening PWA/Railway:** Protejat `/acte-flota/*` și `/api/acte-flota/*` cu autentificare strictă Bearer/driverToken (`401` neautentificat, inclusiv blocarea servirii statice), mutat hash-ul parolelor la `crypto.scrypt` async + limitare încercări (`429`) + revocare sesiuni + scrieri JSON atomice, fixat `SOFER` RBAC (izolare strictă per camion/remorcă, blocare `trailerId` gol, redare `403` pe operațiuni admin/sync, HMAC `driverToken` pe `/sofer`), aliniat profilul legal unic **SC BLUE TRANS SPEDITION SRL** (`CUI RO31894510`), aplicat cota TVA `RO 19%` vs scutire intracomunitară EU `0% AE` în `eFacturaXml.ts` și adaptorul `smartbill-issue`, și adăugat iconițele PWA `192x192` / `512x512` cu `/sw.js` `no-store` și health check complet (`storageWritable` + `distReady`).
  2. **Valul 2 — Logică TMS & Paritate `Exemplu TRIP.pdf` / Portal Șofer:** Extins modelul de curse/Planning cu `palletType`, `colli`, `tempMin`, `tempMax`, `loadingRef`, `deliveryRef`, `crossingInfo`, `subcontractorInfo`, `sealNumber` (inclusiv în `TripPdfModal` cu 0 € și în `DriverPortalView` cu *Laadlijst / Loslijst* și verificare *8 Puncte Pre-Trip + Nr. Sigiliu*), activat sincronizarea bidirecțională și mutația live la executarea *Trailer Swap* pe `Planning7DaysView`, eliminat plafonul `12.4` din `ClientOffersView` pentru capacitatea reală pe remorca `13.6m` + recomandări clienți 1-click pe coridor, adăugat schemă 2D interactivă pentru peretele despărțitor Bi-Temp, și calcul dinamic al datelor în `SmartGroupageView` fără mențiuni reziduale `Trans.eu`.
  3. **Valul 3 — Polish Apple HIG & Light Mode:** Corectat contrastul pe Light Mode în `AttentionMenu`, `HeaderNotificationsMenu`, tab-urile `SmartGroupageView`, clase `.text-rose-200` / `.bg-[#30D158]` și controalele segmentate, eliminat butoanele duble `Închide` păstrând butoanele unice `X` + `Escape` + scroll-lock, armonizat badge-urile/KPI-urile din `TodayView`, `TmsOperationsView` și `FleetVinAndDossierModal`, eliminat atributul redundant `role="dialog"` de pe `<dialog ref={moveDialogRef}>` când este închis, și înlocuit steagurile emoji / glifele Unicode brute cu coduri ISO și iconițe vectoriale.
- **Fișiere:** `authServer.mjs`, `server.mjs`, `tmsServer.mjs`, `vite.config.ts`, `package.json`, `.gitignore`, `.env.example`, `public/manifest.webmanifest`, `public/sw.js`, `public/icon-192.png`, `public/icon-512.png`, `src/App.tsx`, `src/index.css`, `src/i18n/i18n.tsx`, `src/data/mockData.ts`, `src/data/fleetDocuments.ts`, `src/data/tmsSyncClient.ts`, `src/utils/eFacturaXml.ts`, `src/utils/importSpreadsheet.ts`, `src/utils/smartLogisticsEngine.ts`, `src/utils/tripGrouping.ts`, `src/utils/planningRouteSync.ts`, `src/utils/accuWeatherCanvas.ts`, `src/utils/ecbRates.ts`, `src/utils/euHolidays.ts`, `src/components/AttentionMenu.tsx`, `src/components/AuditLogModal.tsx`, `src/components/BlueTransIcons.tsx`, `src/components/ClientOffersView.tsx`, `src/components/CmrAndInvoiceModal.tsx`, `src/components/ControlCenterView.tsx`, `src/components/DriverAssignedTripModal.tsx`, `src/components/DriverExpensesPanel.tsx`, `src/components/DriverPortalView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/HeaderDynamicIsland.tsx`, `src/components/HeaderNotificationsMenu.tsx`, `src/components/ListViewControls.tsx`, `src/components/OrderDecisionModal.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/PublicClientOfferView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/SpreadsheetImportModal.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/TodayView.tsx`, `src/components/TrailerSwapView.tsx`, `src/components/TripPdfModal.tsx`, `src/components/UsersAdminView.tsx`
- **Ramură / Commit:** `main` (necomis local)
- **Build / Teste:** `node --check` + `npx tsc -b && npx vite build`; trecute integral toate cele 5 suite E2E Puppeteer (`verify_wave1_security_tax.mjs` 7/7, `verify_pin_pwa_tripdocs.mjs` 6/6, `verify_sync_import_alerts.mjs` 6/6, `verify_sparc_upgrades.mjs` 6/6, `verify_waves23_e2e.mjs` 7/7 — 0 erori consolă/pagină/HTTP) + audit `run_prepush_audit.py`.

### 2026-11-22 22:21 — Pregătire Producție SPARC (Adaptor SmartBill, Adrese/Paleți/Ref Complete în Trip PDF & CMR, Reset Mod Producție & Backup, Curățare `transEu`)
- **Autor:** Antigravity (Swarm SPARC: `backend-api`, `trip-orders-ui`, `ops-admin-ui`)
- **Ce s-a făcut:**
  1. **Adaptor HTTP real SmartBill + `dry_run_preview` (`tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/components/TmsOperationsView.tsx`):** Adăugat endpoint `POST /api/tms/integrations/smartbill-issue` (blochează `SOFER` `403`, Basic Auth către `ws.smartbill.ro/SBORO/api/invoice` când credențialele există sau validare JSON curată `dry_run_preview` fără erori când lipsesc) + buton `Trimite SmartBill` și previzualizare JSON în modalul *Detalii Factură*.
  2. **Adrese complete, referință client & paleți exacți (`src/data/mockData.ts`, `src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/TripPdfModal.tsx`, `src/components/CmrAndInvoiceModal.tsx`, `src/App.tsx`):** Extins modelul de comenzi și Planning (`pickupAddress`, `deliveryAddress`, `clientRef`, `pallets`) cu inputuri dedicate opționale la creare/editare și afișare exactă în Foaia Trip PDF (fără prețuri) și în CMR / Comandă Transport; aliniate ambele modale la Apple HIG (segmented controls neutre, un singur CTA `#007AFF` și `X` neutru).
  3. **Mod Producție Curat & Backup Workspace (`tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/components/TmsOperationsView.tsx`, `src/App.tsx`):** Adăugat endpoint `POST /api/tms/workspace/reset-production` (ADMIN only) care păstrează flota reală CIV, conturile și cheile API, golește datele demo, activează `productionMode: true` (ascunzând automat toate badge-urile `DEMO` din aplicație), plus buton de export **Backup Workspace (.json)** și modal intern Apple HIG fără `window.confirm`.
  4. **Curățenie finală `transEu` & `.env.example` (`tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/utils/tripGrouping.ts`, `.env.example`):** Eliminat `transEuApiKey` / `transEuConfigured` / `maskedTransEu` din configurarea backend și client (`TimoCom & 123Cargo`), eliminat movul din `INTERMEDIARA` (`tripGrouping.ts`) și creat șablonul `.env.example` pentru producție Railway/VPS.
- **Fișiere:** `tmsServer.mjs`, `.env.example`, `src/data/tmsSyncClient.ts`, `src/data/mockData.ts`, `src/App.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/TripPdfModal.tsx`, `src/components/CmrAndInvoiceModal.tsx`, `src/utils/tripGrouping.ts`
- **Ramură / Commit:** `main` (bază `ec8464a`, necomis local)
- **Build / Teste:** `npx tsc -b && npx vite build`, `verify_sparc_upgrades.mjs` pe `node server.mjs`, suita E2E completă (`verify_apple_hig_all_pages.mjs` + 15 scripturi regresie) și `run_prepush_audit.py`.

### 2026-11-22 22:00 — Adăugare skill `ruflo-sparc` (metodologie în 5 faze pentru funcții mari)
- **Autor:** Antigravity
- **Ce s-a făcut:** Adăugat selectiv skill-ul [SKILL.md](.agents/skills/ruflo-sparc/SKILL.md) în `.agents/skills/ruflo-sparc/` (Specification → Pseudocode → Architecture → Refinement → Completion cu porți de calitate, integrat cu `karpathy-guidelines`, `audit-gatekeeper` și `paperclip-sync`), fără bloat-ul celorlalte 995+ skill-uri sau runtime extern.
- **Fișiere:** `.agents/skills/ruflo-sparc/SKILL.md`
- **Ramură / Commit:** `main` (bază `ec8464a`, necomis local)
- **Build / Teste:** `python3 .agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py` (`21/21 -> 🟢 VERDE`, `npm run build`).

### 2026-11-22 17:57 — Aplicare reguli și skill `karpathy-guidelines` (`multica-ai/andrej-karpathy-skills`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Instalate în configurația proiectului (`.agents/`) regula permanentă `always_on` `.agents/rules/karpathy-guidelines.md` și skill-ul `.agents/skills/karpathy-guidelines/SKILL.md` conform `multica-ai/andrej-karpathy-skills` (Think Before Coding, Simplicity First, Surgical Changes, Goal-Driven Execution).
- **Fișiere:** `.agents/rules/karpathy-guidelines.md`, `.agents/skills/karpathy-guidelines/SKILL.md`
- **Ramură / Commit:** `main` (bază `ec8464a`, necomis local)
- **Build / Teste:** `run_prepush_audit.py` + `git status --short` (pe lângă compilarea și suita completă de 16 verificări E2E din intrarea `17:48`, fără modificări în `src/` sau `tmsServer.mjs`).

### 2026-11-22 17:48 — Iconițe vectoriale proprii Blue Trans (zero emoji), KPI Control Center monocromi & Apple Maps Liquid Glass pe Hartă
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Zero emoji-uri & iconițe vectoriale proprii (`src/components/BlueTransIcons.tsx`, `src/components/HeaderDynamicIsland.tsx`, `src/components/HeaderNotificationsMenu.tsx`, `src/components/ControlCenterView.tsx`, `src/components/TodayView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/OrderDecisionModal.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/UsersAdminView.tsx`, `src/i18n/i18n.tsx`):** Eliminat toate emoji-urile Unicode și iconițele stock de tip sclipici (`Sparkles`, `Package`, `Receipt`, `CalendarRange`), înlocuindu-le cu setul custom multistrat `BtsCommsIcon`, `BtsFrigoCargoIcon`, `BtsLedgerIcon`, `BtsPlanningGridIcon`, `BtsCorridorNavIcon`, `BtsPriorityTargetIcon`, `BtsLdmRulerIcon`, `BtsTelemetryClockIcon`, `BtsAlertShieldIcon` armonizate în stil Apple SF Symbols (`1.72px` / `1.95px`).
  2. **Control Center KPI bar & badge DEMO neutre (`src/components/ControlCenterView.tsx`, `src/index.css`):** Unificate valorile KPI (`Remorci`, `Cu spațiu liber`, `LDM disponibili`, `Curând libere`, `Curse active`, `Alerte urgente`) într-o ierarhie tipografică monocromă Apple HIG (text `#0f172a` în Light / `#ffffff` în Dark), `.demo-badge` neutru subtil și buton monocrom `Sync GPS Cargo Track`.
  3. **Hartă Live & Full Screen Apple Maps Liquid Glass (`src/components/EuropeLiveMap.tsx`, `src/utils/planningRouteSync.ts`, `src/index.css`):** Eliminat complet movul/rozul (`#7c3aed`, `#8b5cf6`, `#ec4899`) de pe coridoare; curățat portalul Full Screen de efectele Light Mode (`bg-slate-800` și dublura roșie `Închide`); înlocuit separatorii albi `|` și butonul cu punct albastru din bara hărții cu capsule Liquid Glass adaptive Light/Dark (`.tms-map-glass-pill`, `.tms-map-glass-btn`, `.tms-map-glass-divider`) cu controale unitare `Glob` / `Zi / Noapte` / `Vreme` și zoom `+` / `−`.
  4. **Reziliență Open-Meteo `429` (`tmsServer.mjs`, `src/utils/accuWeatherCanvas.ts`):** Adăugat proxy cache `/api/public/weather-europe` pe backend (memorie + `.data/tms-data/_open_meteo_europe_cache.json`, TTL 15 min, cooldown 5 min pe `429` returnând mereu HTTP `200` fără erori de consolă în browser) plus cache persistent `localStorage` și snapshot sinoptic uscat de coridor ca fallback când API-ul extern limitează IP-ul.
- **Fișiere:** `tmsServer.mjs`, `src/components/BlueTransIcons.tsx`, `src/components/EuropeLiveMap.tsx`, `src/utils/accuWeatherCanvas.ts`, `src/utils/planningRouteSync.ts`, `src/components/ControlCenterView.tsx`, `src/components/HeaderDynamicIsland.tsx`, `src/components/HeaderNotificationsMenu.tsx`, `src/components/TodayView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/OrderDecisionModal.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/UsersAdminView.tsx`, `src/i18n/i18n.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (bază `ec8464a`, necomis local)
- **Build / Teste:** `npx tsc -b && npx vite build` + verificări Puppeteer (`verify_apple_hig_all_pages.mjs`, `verify_fullscreen_cities.mjs`, `verify_weather_hud.mjs`, `verify_daynight_globe.mjs`, `verify_real_live_weather.mjs`, `verify_header_refresh_fullscreen.mjs`, `verify_dynamic_island.mjs`, `verify_tab_switch_no_outline.mjs`, `verify_pin_pwa_tripdocs.mjs`, `verify_header_notifications.mjs`, `verify_trips_zoom_logo.mjs`, `verify_eu_holidays_and_ecb.mjs`, `verify_sync_import_alerts.mjs`, `verify_mobile_compact.mjs`, `verify_status_badge_contrast.mjs`, `verify_dark_cards.mjs`) + `run_prepush_audit.py`.

### 2026-11-22 17:24 — Conformitate strictă Apple HIG: accent unic `#007AFF`, Segmented Controls neutre & Modal cursă monocrom
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **O singură culoare de accent Apple System Blue `#007AFF` (`src/index.css`, `src/components/OrdersAndTripsView.tsx`, `src/components/AnalysisAndScenariosView.tsx`, `src/components/DriverExpensesPanel.tsx`):** Eliminat complet movul/indigo-ul (`bg-indigo-*`, `text-indigo-*`) de pe `+ Cursă / Comandă nouă` (acum `.tahoe-btn-primary` `#007AFF`), `Continuă (Pasul 2/3)` (tint Apple `#007AFF`), codurile `LD-9023` (`#0A84FF` / `#007AFF` în Light) și badge-urile secundare.
  2. **Sidebar subtil & Apple Segmented Controls neutre pe toate paginile (`src/index.css`, `src/App.tsx`, `src/components/ListViewControls.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/ControlCenterView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/UsersAdminView.tsx`, `src/components/DriverPortalView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/TmsOperationsView.tsx`):** Item-ul activ din Sidebar și Dock mobil folosește fundal translucid `rgba(0, 122, 255, 0.11)` + text `#007AFF` (fără pastilă albastră solidă); toate `[role="tablist"]`, filtrele (`Toate / Active / Finalizate`), comutatoarele (`Carduri / Listă`), tab-urile secundare și pașii de wizard folosesc segmented control neutru (track gri `rgba(118,118,128,0.12)` + segment activ alb `#ffffff` cu umbră fină și text `#0f172a` în Light Mode), păstrând `#007AFF` solid exclusiv pentru CTA-ul primar al paginii.
  3. **Modal Detalii Cursă (`src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`):** Valorile KPI (`LDM`, temperatură, ansamblu, tarif) sunt acum neutre (`text-white` -> `#0f172a` în Light); butonul `Trimite` are `h-9` (36px) identic cu input-urile, pe un singur rând și cu iconiță paperplane (`Send`); butoanele din footer (`Comandă PDF`, `Printează CMR`, `Printează Factură`) sunt monocrome neutre (`tahoe-btn-secondary`), iar dublarea `X` + `Închide` a fost eliminată (rămâne doar butonul `X` din antet).
- **Fișiere:** `src/index.css`, `src/App.tsx`, `src/components/ListViewControls.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/ControlCenterView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/UsersAdminView.tsx`, `src/components/DriverPortalView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/AnalysisAndScenariosView.tsx`, `src/components/DriverExpensesPanel.tsx`
- **Ramură / Commit:** `main` (bază `ec8464a`, necomis local)
- **Build / Teste:** `npx tsc -b && npx vite build` (✓ built in 2.37s), `verify_apple_hig_all_pages.mjs` (LIGHT HIG AUDIT + ORDER MODAL AUDIT + Retina Dark/Light screenshots), `verify_tab_switch_no_outline.mjs`, `verify_pin_pwa_tripdocs.mjs`, `verify_dynamic_island.mjs`, `verify_status_badge_contrast.mjs`, `verify_dark_cards.mjs`, `verify_eu_holidays_and_ecb.mjs`, `verify_header_notifications.mjs`, `verify_header_refresh_fullscreen.mjs`, `verify_trips_zoom_logo.mjs`, `verify_sync_import_alerts.mjs`, `verify_mobile_compact.mjs` (`ALL_HIG_FIX_E2E_PASSED`), + `run_prepush_audit.py` (`21/21 -> 🟢 VERDE`).

### 2026-11-22 17:04 — Aplicare globală Apple HIG / macOS 26 Tahoe pe toate paginile, iconițele și tabelele
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Toate iconițele (`src/index.css`):** Aliniere optică în stil SF Symbols pentru toate iconițele `svg.lucide` (`stroke-width: 1.72`, `shape-rendering: geometricPrecision`) armonizată cu fontul `Inter`, trecere la `stroke-width: 1.95` pe tab-urile active, butoanele primare și controalele segmentate selectate, plus feedback tactil la apăsare (`scale(0.982)` / `scale(0.94)` pe iconiță) cu selectori `:where(...)` fără conflicte cu Dynamic Island sau comutarea instantă de tab-uri.
  2. **Toate tabelele de listă (`src/components/ListViewControls.tsx`, `src/components/SpreadsheetImportModal.tsx`, `src/index.css`):** Unificate toate tabelele (`Comenzi`, `Flotă`, `Șoferi`, `Clienți`, `Facturare`, `Utilizatori`, `Linkuri Portal Șoferi` și previzualizarea `Import Excel/CSV`) sub `.tps-tahoe-table-wrap` / `.tps-tahoe-table-scroll` / `.tps-tahoe-table-footer`; înlocuite triunghiurile ASCII (`▲` / `▼` / `▲▼`) din `SortableTh` cu iconițe vectoriale `ChevronUp`, `ChevronDown`, `ChevronsUpDown`; adăugate antete Finder translucide (`blur(22px) saturate(185%)`) cu separatoare verticale fine, dungi zebra optimizate și în Light Mode, accent albastru `#0A84FF` pe selecție/hover și bară de paginare translúcidă.
  3. **Toate paginile și formularele (`src/index.css`):** Stil macOS Tahoe pentru comutatoarele segmentate (`tps-segmented-control` Carduri/Listă), inel de focus `#0A84FF` pe inputuri/selectoare/textare (excluzând câmpurile inline `bg-transparent`), elevație speculară pentru cardurile interactive și ferestrele `[role="dialog"]`, valabile integral în Dark Mode și Light Mode.
- **Fișiere:** `src/components/ListViewControls.tsx`, `src/components/SpreadsheetImportModal.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (bază `ec8464a`, necomis local)
- **Build / Teste:** Verificat integral cu `npx tsc -b && npx vite build`, suita multi-pagină `verify_apple_hig_all_pages.mjs` (0 erori consolă/pagină) + toate cele 12 suite E2E de regresie + `run_prepush_audit.py` (`21/21 -> 🟢 VERDE`).

### 2026-11-22 12:24 — Dynamic Island liniștit în repaus (fără mișcare periodică) + centrat pe Header Bar
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminată mișcarea periodică automată (`src/components/HeaderDynamicIsland.tsx`):** Șters `setInterval` care mărea capsula la fiecare 10s; capsula stă acum calmă și compactă (`176px`), extinzându-se fluid (`680ms`) **doar** când sosește o notificare nouă live (`SSE`), la hover sau la click.
  2. **Centrare vizuală pe antet fără suprapunere (`src/App.tsx`, `src/index.css`):** Adăugat compensare echilibrată stânga (`lg:ps-10 xl:ps-[220px] 2xl:ps-[440px]`) și lățime extinsă curată (`428px`) astfel încât chiar și panoul deschis să lase ceasul și data din dreapta 100% vizibile pe laptop `1440px`, `1024px` și `Ultra-Wide`.
- **Fișiere:** `src/components/HeaderDynamicIsland.tsx`, `src/App.tsx`
- **Ramură / Commit:** `main` (bază `ec8464a`, necomis local)
- **Build / Teste:** Verificat integral cu `npm run build`, toate cele 7 suite E2E + `audit-gatekeeper`.

### 2026-11-22 12:16 — Dynamic Island: tranziție mai lentă și fluidă (`680ms`) + fix colțuri rotunjite `26px`
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Animație mai lentă și mai fluidă (`src/index.css`, `src/components/HeaderDynamicIsland.tsx`):** Mărite curbele de tranziție pentru lățime (`680ms`), poziție (`620ms`), rază (`560ms`) și panou interior (`580ms`) cu curbă lină `cubic-bezier(0.22, 1.08, 0.36, 1)`; ciclul automat „peek” stă deschis `4.4s` la fiecare `10s`, iar alerta live `6.5s`.
  2. **Colțuri rotunjite curate în Light & Dark (`src/index.css`):** Eliminată suprapunerea `backdrop-filter` între antet și `.tps-dynamic-island-shell` astfel încât panoul extins să păstreze perfect colțurile rotunjite `26px`.
- **Fișiere:** `src/index.css`, `src/components/HeaderDynamicIsland.tsx`
- **Ramură / Commit:** `main` (bază `ec8464a`, necomis local)
- **Build / Teste:** `npx tsc -b && npm run build`, toate cele 7 suite E2E + `audit-gatekeeper` verificate după editare.

### 2026-11-22 12:02 — Dynamic Island dinamic: capsulă compactă 176px în repaus + mărire fluentă la activitate/notificări și revenire automată
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Comportament autentic compact → mărit → compact (`src/components/HeaderDynamicIsland.tsx`, `src/index.css`):** În repaus, capsula stă mică și curată (`176px`: `Live · 1 cursă · 8`), la hover sau la pulsul periodic (`3.2s` / `8.5s`) se întinde fluid (`336px`) pentru a afișa noutățile, la click/notificare live `SSE` se extinde complet (`468px`, `5.5s`) și apoi se restrânge singură înapoi la `176px`.
  2. **Eliminat chenarul dreptunghiular de focus:** Aplicat `rounded-full` + `outline: none` pe `.tps-dynamic-island-trigger` și focus ring rotunjit pe `.tps-dynamic-island-shell`.
- **Fișiere:** `src/components/HeaderDynamicIsland.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (bază `ec8464a`, necomis local)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ built in 2.40s`), `verify_dynamic_island.mjs` (`compact <=210px -> grow >=420px -> shrink <=210px` + SSE) și toate cele 6 suite E2E existente PASS (`0` erori consolă/HTTP).

### 2026-11-22 11:57 — Dynamic Island Liquid Glass (Light/Dark integrat, animație rotație & morphing unitar)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Armonizare vizuală Light & Dark Mode (`src/index.css`):** Eliminat fundalul negru strident din versiunea inițială; `.tps-dynamic-island-shell` folosește acum sticlă translucentă perlată în Light Mode (`rgba(255, 255, 255, 0.94)` + blur `28px` + contrast ridicat `#0f172a`) și albastru Tahoe translucid în Dark Mode (`rgba(19, 39, 76, 0.88)`).
  2. **Dinamică autentică (`src/components/HeaderDynamicIsland.tsx`):** Capsula compactă rotește automat cu animație lină (la `4.5s`, pauză la hover) între *Azi: 1 cursă · 4.0 LDM · active*, *Oferte & Comenzi* și *Mesaje Șoferi*, iar la click sau notificare live (`SSE`) **se transformă unitar** (width/radius/height morph fără panou rupt separat) respectând inclusiv pragul compact `1024px`.
- **Fișiere:** `src/components/HeaderDynamicIsland.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (bază `ec8464a`, necomis local)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ built in 2.26s`), toate cele 7 suite E2E (`verify_dynamic_island.mjs`, `verify_eu_holidays_and_ecb.mjs` + cele 5 suite de regresie) PASS.

### 2026-11-22 11:51 — Apple Dynamic Island în centrul Header-ului (Mesaje, Oferte/Comenzi, Sumar Azi & Auto-extindere Live)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Capsulă interactivă Dynamic Island (`src/components/HeaderDynamicIsland.tsx` + `src/App.tsx` + `src/index.css`):** Integrată în centrul antetului desktop (`>= lg`, cu RBAC complet: ascunsă pentru `SOFER`) afișând live mesajele necitite de la șoferi, ofertele/comenzile în așteptare și sumarul operativ de azi (`1 cursă · 4.0 LDM · camioane active`), cu design obsidian Apple în Dark și Light Mode.
  2. **Extindere la click & Auto-extindere la notificare nouă live (`SSE`):** La click deschide panoul cu cele 3 carduri rapide (`Mesaje șoferi`, `Oferte & Comenzi`, `Bonuri & Acte`), sumarul operativ pe 4 coloane (`Curse azi`, `Volum azi`, `Camioane`, `Liber flotă`) și scurtături directe; la sosirea unei notificări noi după hidratarea inițială (`>1.5s`), capsula pulsează `LIVE`, se extinde automat 6.5s și permite salt direct cu un click (fără să modifice contorul clopoțelului de notificări).
- **Fișiere:** `src/components/HeaderDynamicIsland.tsx`, `src/App.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (bază `ec8464a`, modificări locale necomise)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ built in 2.37s`), `verify_dynamic_island.mjs` PASS (5/5) + toate cele 6 suite E2E existente PASS (`0` erori consolă/HTTP).

### 2026-11-22 11:41 — Rafinare stilistică Apple Liquid Glass (ierarhie straturi, buget culoare carduri & scroll edge fade)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Disciplină straturi Liquid Glass (`src/index.css`):** Redus efectul duplicat „sticlă peste sticlă” transformând `.tahoe-card-inner` în suprafață calmă satin (`backdrop-filter: none`, `rgba(10, 17, 34, 0.72)`), păstrând efectul Liquid Glass pronunțat pentru barele de navigare, controalele plutitoare și modale (`.tahoe-glass-elevated`, `.tps-navy-header`).
  2. **Header translucid + Scroll Edge Effect (`src/index.css`):** `.tps-navy-header` (Dark & Light Mode) folosește transluciditate `backdrop-filter: blur(26px) saturate(185%)` și gradient fin `14px` la marginea inferioară (`.tps-navy-header::after`) pentru tranziție lină la scroll.
  3. **Buget de culoare pe cardurile din Planning (`src/index.css`):** Temperat fundalul și bordurile secundare pe `.planning-card-header`, `.planning-pill-ldm`, `.planning-pill-tons`, `.planning-card-km`, `.planning-card-temp` și `.planning-driver-chip` în Dark și Light Mode, păstrând contrastul complet pe `.planning-status-badge`.
- **Fișiere:** `src/index.css`
- **Ramură / Commit:** `main` (bază `ec8464a`, necomis local)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ built in 2.44s`), `verify_eu_holidays_and_ecb.mjs` + cele 5 suite de regresie E2E (`verify_trips_zoom_logo`, `verify_header_refresh_fullscreen`, `verify_sync_import_alerts`, `verify_pin_pwa_tripdocs`, `verify_header_notifications`) PASS.

### 2026-11-22 11:08 — Integrare API-uri gratuite Nager.Date (sărbători UE) & Frankfurter BCE (conversie informativă EUR/RON)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Sărbători legale coridor UE (`src/utils/euHolidays.ts` + `src/components/Planning7DaysView.tsx`):** Integrat API-ul public gratuit `Nager.Date` (`date.nager.at/api/v3/PublicHolidays/{year}/{cc}`) cu cache 30 zile în `localStorage` și baseline offline pentru țările de coridor (`RO, HU, AT, DE, NL, DK, SE`). Afișează un badge discret informativ + tooltip cu restricțiile HGV `>7,5t` în antetul zilelor din Planning (și marker discret pe mobil/tabletă), fără a bloca vreodată drag-and-drop sau crearea curselor.
  2. **Conversie valutară oficială BCE (`src/utils/ecbRates.ts`, `src/components/DriverExpensesPanel.tsx`, `src/components/TmsOperationsView.tsx`):** Integrat API-ul `Frankfurter v2` (`api.frankfurter.dev/v2/rates?base=EUR&quotes=RON,HUF,PLN,SEK,CZK,DKK`) cu cache 12h + fallback offline. În **Bonuri & Facturi Șofer** afișează echivalentul live `≈ EUR` la introducere și pe bonurile în `RON/HUF/PLN/SEK/CZK` plus suma unificată `Echiv. BCE` în antet; în modalul **Detalii Factură** afișează echivalentul informativ `≈ RON` păstrând `EUR` și XML `e-Factura` complet neatinse.
- **Fișiere:** `src/utils/euHolidays.ts`, `src/utils/ecbRates.ts`, `src/components/Planning7DaysView.tsx`, `src/components/DriverExpensesPanel.tsx`, `src/components/TmsOperationsView.tsx`
- **Ramură / Commit:** `main` (bază `ec8464a`, necomis încă — include și editul anterior din `src/components/EuropeLiveMap.tsx`)
- **Build / Teste:** `npx tsc -b && npm run build` OK (`✓ built in 2.47s`); `verify_eu_holidays_and_ecb.mjs` PASS (5/5); suitele `verify_trips_zoom_logo.mjs`, `verify_header_refresh_fullscreen.mjs`, `verify_sync_import_alerts.mjs`, `verify_pin_pwa_tripdocs.mjs`, `verify_header_notifications.mjs` PASS (0 erori consolă/HTTP).

### 2026-11-21 12:04 — Protecție hartă împotriva zoom-ului accidental la scroll (activare exclusiv după click)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Restaurare protecție `scrollWheelZoom` în `src/components/EuropeLiveMap.tsx`:** Setat `scrollWheelZoom: isFullScreen` și `doubleClickZoom: isFullScreen` la inițializarea Leaflet (deci oprite implicit pe harta inline din Control Center și din modalele de detalii cursă, ca scroll-ul pe pagină să nu mărească/micșoreze accidental harta).
  2. **Deblocare exclusiv la click & reblocare automată:** Click/pointerdown direct pe zona hărții (`onPointerDown` pe `mapContainerRef`) activează temporar zoom-ul cu rotița (`isMapScrollZoomUnlocked`), iar mutarea cursorului în afara hărții (`onMouseLeave`), click-ul în exterior (`pointerdown` în afara containerului) sau tasta `Escape` blochează automat la loc zoom-ul; butoanele `+` / `−` rămân active la click în permanență, iar la scroll peste harta blocată apare un indiciu discret non-blocant (`[data-testid="map-zoom-status-hint"]`).
- **Fișiere:** `src/components/EuropeLiveMap.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis — local activ pe `http://localhost:3645/`)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `3.53s`); toate cele 5 suite E2E au ieșit cu cod `0`: `verify_trips_zoom_logo.mjs` (`[1/7]`–`[7/7]`, confirmat scroll peste hartă blocat fără click + deblocat la click + reblocat automat la ieșirea cursorului), `verify_header_refresh_fullscreen.mjs` (`[1/5]`–`[5/5]`), `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]`), `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]`) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-19 18:47 — Grile multi-coloană Ultra-Wide pentru Flotă (Mașinile mele) și toate vederile pe carduri
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Flotă · Mașinile mele (`src/components/FleetVinAndDossierModal.tsx`, `src/index.css`):** Adăugat `.tps-uw-fleet-cards-grid` (`repeat(auto-fill, minmax(1020px, 1fr))` cu `.tps-uw-grid-span-full` pe paginare), așezând vehiculele automat în **4 coloane pe `5120×1440`**, **3 coloane pe `3440px`** și **2 coloane pe `2560px`** fără întindere sau trunchiere de conținut; pe ecrane standard (`< 2480px`) și mobil păstrează stivuirea normală `space-y-3`.
  2. **Restul grilelor de carduri (`src/components/TmsOperationsView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/UsersAdminView.tsx`, `src/index.css`):** Adăugat clasele adaptive `.tps-uw-auto-cards-grid` (`minmax(430px, 1fr)`) pe **Șoferi**, **Clienți**, **Facturi**, **Utilizatori**, **Portaluri Șoferi**, **Companii Multi-Tenant**, **Comenzi (`Carduri`)** și **Disponibilități** și `.tps-uw-match-cards-grid` (`minmax(660px, 1fr)`) pe **Grupaje Smart**, **Transferuri** și **Oferte Clienți**, exclusiv sub `@media (min-width: 2480px), (min-width: 2350px) and (min-aspect-ratio: 25/10)`.
- **Fișiere:** `src/index.css`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/UsersAdminView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis — fără push)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `3.67s`); toate cele 5 suite E2E au trecut cu cod `0`: `verify_trips_zoom_logo.mjs` (`[1/7]`–`[7/7]`, confirmat vizual `5120×1440` Flotă pe 4 coloane & Șoferi pe 7 coloane și `1440×900` nemodificat), `verify_header_refresh_fullscreen.mjs` (`[1/5]`–`[5/5]`), `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]`), `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]`) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-19 18:39 — Operațional pe 4 coloane și Comenzi & curse split-screen pe monitoare Ultra-Wide
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Operațional (`src/components/TodayView.tsx`, `src/index.css`):** Regândit layout-ul pe monitoare Ultra-Wide (`>= 2480px` sau `>= 2350px & 25:10`, `.tps-today-ultrawide-grid`) într-un **perete operațional pe 4 coloane alăturate** (*De plasat* · *De răspuns* · *Probleme Acte/Șoferi* · *Flota azi live*), eliminând benzile întinse pe 4800px; Coloana 4 afișează lista live pe fiecare ansamblu activ (`.tps-today-uw-fleet-list` ascunsă pe ecrane normale `< 2480px`).
  2. **Comenzi & curse (`src/components/OrdersAndTripsView.tsx`, `src/index.css`):** Regândit pe Ultra-Wide într-un **split-screen operațional** (`.tps-orders-ultrawide-split`: tabelul `Comenzi Active` compact în stânga + wizard-ul `Cursă nouă` 2×2 sticky în dreapta alături de `.tps-orders-uw-quick-dock`, cu selectoare clickabile pentru coada de comenzi nealocate și potrivirea live `evaluateAllocation` per remorcă). Pe ecrane standard (`< 2480px`) și mobil (`390×844`) interfața rămâne 100% neschimbată.
- **Fișiere:** `src/components/TodayView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis — fără push)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `5.86s`); toate cele 5 suite E2E au ieșit cu cod `0`: `verify_trips_zoom_logo.mjs` (`[1/7]`–`[7/7]`, confirmat vizual `5120×1440` `TodayView` 4-col + `Orders` split-screen și `1440×900` stivuit nemodificat), `verify_header_refresh_fullscreen.mjs` (`[1/5]`–`[5/5]`), `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]`), `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]`) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-19 18:27 — Planificare pe 2 Săptămâni (14 zile) automată pe monitoare Ultra-Wide (fără carduri întinse)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Afișare 14 zile (2 săptămâni side-by-side) pe Ultra-Wide (`src/components/Planning7DaysView.tsx`, `src/utils/romaniaTime.ts`, `src/index.css`):** Pe ecrane Ultra-Wide / Full-Screen lat (`>= 2480px` sau `>= 2350px & 25:10`, ex. `5120×1440`), calendarul din Planificare comută automat pe **14 coloane (Săpt. 1 + Săpt. 2 alăturate)** cu bandă superioară separatoare `SĂPT. 1` / `SĂPT. 2`, separator vertical `2px` la ziua de Luni a Săpt. 2, interval multi-săptămână (`getPlanningHorizonMeta` în `romaniaTime.ts`), drop & creare rapidă pe exact `weekOffset`-ul săptămânii 1 sau 2, contoare dinamice peste ambele săptămâni, grilă multi-coloană pentru dock-ul inferior (`.tps-planning-dock-list`) și comutator `[ 1 săpt. | 2 săpt. (14 zile) ]` vizibil **exclusiv** pe Ultra-Wide. Pe laptopuri/monitoare standard (`< 2480px`) și mobil (`390×844`) rămân automat 7 zile normale fără niciun element extra.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/utils/romaniaTime.ts`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis — fără push)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `3.28s`); toate cele 5 suite E2E au trecut cu cod `0`: `verify_trips_zoom_logo.mjs` (`[1/7]`–`[7/7]`, confirmat `5120×1440` `data-planning-weeks="2"` cu `14` coloane + `0px` overflow și `1440×900` `data-planning-weeks="1"` cu `7` coloane), `verify_header_refresh_fullscreen.mjs` (`[1/5]`–`[5/5]`), `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]`), `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]`) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-19 18:10 — Containere pill cu fundal pentru temperatură și km/tranzit pe cardurile Planificare
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Containere pill dedicate peste harta de fundal (`src/index.css`, `src/components/Planning7DaysView.tsx`):** Adăugat containere pill cu fundal și contur pentru temperatura frig (`.planning-card-temp`, ex. `❄ +4°C` / `❄ -18°/+4°`) și pentru distanța/ruta intermediară (`.planning-card-km`, ex. `1.840 km` / `Via Hamburg`), în acord vizual cu capsulele `LDM` și `Tonaj` în ambele teme (`Dark`: capsule translucide frosted cu `backdrop-filter: blur(4px)`; `Light`: fundal `#e0f2fe`/`#f1f5f9` cu contur `#7dd3fc`/`#cbd5e1` și text `#0369a1`/`#334155`), plus `text-shadow` pe `.planning-card-route` în Dark Mode și suport `@media (forced-colors: active)`. Ajustat rândul aferent din `renderCellCard` și `renderTripGroupCard` la `min-h-[18px] pt-0.5` cu `gap-1.5` și `shrink-0` pe iconița `<ThermometerSnowflake />`.
- **Fișiere:** `src/index.css`, `src/components/Planning7DaysView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis — fără push)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `2.63s`); toate cele 5 suite E2E au ieșit cu cod `0`: `verify_trips_zoom_logo.mjs` (`[1/7]`–`[7/7]`, verificat vizual în Dark & Light Mode), `verify_header_refresh_fullscreen.mjs` (`[1/5]`–`[5/5]`), `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]`), `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]`) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-19 18:02 — Cockpit 5 Coloane 100% Full-Width pe monitoare 32:9 / 5K (zero margini goale)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminare completă margini goale & Cockpit pe 5 coloane (`src/index.css`, `src/components/ControlCenterView.tsx`, `src/components/EuropeLiveMap.tsx`):** Păstrat `.tps-main-workspace` la `max-width: 100%` pe toate rezoluțiile; pe ecrane 21:9/5K (`>= 2050px` sau `21:10`) harta și panourile adiacente umplu `100%` din ecran, iar pe monitoare 32:9 / 5K (`>= 2900px` sau `>= 2350px & 25:10`, ex. `5120×1440`), `.tps-cc-ultrawide-cockpit` așază **toate cele 5 module Control Center** (*Hartă Europa* · *Curse Active/Trecute* · *Opriri & Meteo* · *Smart Planning LDM* · *Propuneri & Grupaje*) pe un singur rând panoramic full-width (`grid-column: auto !important;` peste `xl:col-span-7/5`, cu scroll intern curat per coloană și `0px` margini laterale goale). Pe laptopuri/monitoare standard (`< 2050px`), aspectul normal rămâne 100% neatins.
- **Fișiere:** `src/components/ControlCenterView.tsx`, `src/components/EuropeLiveMap.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis — fără push)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `2.67s`); toate cele 5 suite E2E trecute cu cod `0`: `verify_trips_zoom_logo.mjs` (`[1/7]`–`[7/7]`, confirmat vizual pe `5120×1440` `mainWidth: 4864px` cu toate cele 5 coloane aliniate la vârf fără spații goale și `1440×900` neatins `flex`), `verify_header_refresh_fullscreen.mjs` (`[1/5]`–`[5/5]`), `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]`), `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]` — la reluare, prima rulare având `429` extern temporar) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-19 17:54 — Layout Cockpit Ultra-Wide (≥ 2050px / 21:10) fără a afecta monitoarele normale
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Mod Cockpit exclusiv pentru Ultra-Wide / Full Screen lat (`src/index.css`, `src/App.tsx`, `src/components/EuropeLiveMap.tsx`):** Sub `@media (min-width: 2050px), (min-width: 1700px) and (min-aspect-ratio: 21/10)`, `.tps-main-workspace` se centrează la `2040px`, iar Control Center comută în grilă Cockpit (`7fr : 5fr`) cu harta Europei în stânga (`clamp(500px, 58dvh, 690px)`) și panourile *Curse Active/Trecute* + *Opriri & Telemetrie* alăturate în dreapta. Pe laptopuri și ecrane normale (`< 2050px`, e.g. `1440×900`, `1920×1080`, mobil), interfața rămâne 100% nemodificată (`flex`).
  2. **Re-încadrare inteligentă pe Europa la redimensionare (`src/components/EuropeLiveMap.tsx`):** `ResizeObserver` re-aplică `fitCurrentScopeBounds()` la schimbări majore de dimensiune în modul Coridor (`zoom > 3`), eliminând întinderea pe Alaska/Siberia când se comută pe ecran ultra-lat.
- **Fișiere:** `src/App.tsx`, `src/components/EuropeLiveMap.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis — fără push)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `2.91s`); toate cele 5 suite E2E trecute cu cod `0`: `verify_trips_zoom_logo.mjs` (`[1/7]`–`[7/7]`, verificând atât `display: flex` neatins pe `1440×900`, cât și Cockpit `display: grid` + `0px` overflow pe `3840×1080`), `verify_header_refresh_fullscreen.mjs` (`[1/5]`–`[5/5]`), `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]`), `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]`) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-19 17:46 — Reactivare animație meteo pe hartă (zero bucle API & zero cost Netlify)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Animație meteo 100% client-side din telemetria reală Open-Meteo (`src/utils/accuWeatherCanvas.ts`, `src/components/EuropeLiveMap.tsx`):** Adăugată funcția `startLiveWeatherCanvasAnimation()` peste radarul RainViewer — curenți de vânt (`115` particule interpolate IDW din `windDirDeg` / `windSpeedKmh` reale ale celor 24 de stații Open-Meteo) și picături de ploaie/fulgi (`120` sloturi) exclusiv peste stațiile cu precipitații active (`rain` / `snow` / `precipitationMm > 0`), fără nicio furtună falsă în zonele senine.
  2. **Protecție Zero-Buclă & Zero Cost Netlify (`RADAR_TTL_MS = 10 min`, `WEATHER_TTL_MS = 10 min`):** Randare pe `<canvas data-testid="weather-animation-canvas" />` la ~`30fps` direct din cache-ul RAM local, cu `0` request-uri către Netlify, fără multiplicare de layere RainViewer (`1` singur layer de radar extern) și pauză automată prin `IntersectionObserver`, `document.hidden` și `prefers-reduced-motion: reduce`.
- **Fișiere:** `src/utils/accuWeatherCanvas.ts`, `src/components/EuropeLiveMap.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis — fără push, la cererea utilizatorului)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `2.67s`); toate cele 5 suite E2E trecute cu cod `0`: `verify_trips_zoom_logo.mjs` (`[1/7]`–`[7/7]`, verificând animația efectivă a canvas-ului meteo între frame-uri cu `0` apeluri Open-Meteo/RainViewer/TMS în intervalul de `900ms`), `verify_header_refresh_fullscreen.mjs` (`[1/5]`–`[5/5]`), `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]`), `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]`) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-19 16:28 — Modal dedicat Detalii Remorcă & Ansamblu + Sincronizare șofer/direcție și contrast buton PDF Client
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Modal dedicat `Detalii Remorcă & Ansamblu` la click în `CAMIOANE & REMORCI (ECHIPE)` (`src/components/Planning7DaysView.tsx`):** Click-ul pe o remorcă (`setSelectedTrailerDetailId(t.id)`) deschide acum fereastra dedicată remorcii (plăcuțe Euro-RO, capacitate ocupată/liberă, regim Bi-Temp/Mono-Temp, GPS curent, șofer/tahograf și lista tuturor Trip-urilor alocate cu buton direct `+ Cursă nouă pe ...`), în loc să deschidă aleatoriu o singură cursă; traduse și etichetele `1 MEMBER` / `2 MEMBERS (ECHIPAJ)` în `1 Șofer` / `Echipaj (2 Șoferi)` cu chevron interactiv.
  2. **Sincronizare șofer & regim cursă automat (`src/components/Planning7DaysView.tsx`):** Aliniați șoferii în `INITIAL_HOURLY_CARDS` (`BH 69 STS` -> `Mureșan Dan`, `BH 74 STS` -> `Rus Vasile`, `BH 91 STS` -> `Nemeș Florin`) și în antetul modalului comenzii (`knownDetailTrailer?.driver1?.name`), iar selectorul `Tip Cursă / Regim Trip` folosește `detectTripDirectionFromStops(modalStops)` ca fallback în locul lui `'EXPORT'` fix (astfel `Szolnok → Almere` se afișează corect ca `INTERMEDIARĂ`).
  3. **Contrast buton `Încarcă Comandă PDF Client` pe modul luminos (`src/index.css`, `src/components/Planning7DaysView.tsx`):** Adăugat `.text-amber-200` în maparea `[data-theme="light"]` (`#b45309 !important`) și actualizat butonul la `bg-amber-500/20 border-amber-500/45 text-amber-300` pentru lizibilitate clară atât pe Dark Mode, cât și pe Light Mode.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `2.39s`); toate cele 5 suite E2E trecute cu cod `0`: `verify_trips_zoom_logo.mjs` (`[1/7]`–`[7/7]`, incluzând `[data-testid="trailer-detail-modal"]`, `Mureșan Dan`, `INTERMEDIARA` și contrast `rgb(180, 83, 9)` pe Light Mode), `verify_header_refresh_fullscreen.mjs` (`[1/5]`–`[5/5]`), `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]`), `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]`) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-19 15:58 — Fix @media print Foaie Trip + Scoatere Trans.eu → 123Cargo + Senzor Temp 1 remorcă CargoTrack + Aerisire card Trip
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Izolare completă `@media print` pentru PDF Trip (`src/components/TripPdfModal.tsx`, `src/index.css`):** Randat `TripPdfModal` prin `createPortal(..., document.body)` și adăugat reguli `@media print` (`@page A4 portrait`, `body:has(> .tps-trip-pdf-overlay) > *:not(.tps-trip-pdf-overlay) { display: none !important; }`, desfășurare `.tps-trip-pdf-dialog` / `.tps-trip-pdf-scroller`) astfel încât *Print / Save as PDF* să tipărească exclusiv foaia albă A4 fără Kanban-ul din Planificare în spate.
  2. **Înlocuire completă `Trans.eu` → `123Cargo (BursaTransport)` (`sharedLogisticsCore.mjs`, `tmsServer.mjs`, `src/data/mockData.ts`, `src/components/SmartGroupageView.tsx`, `src/components/AnalysisAndScenariosView.tsx`, `src/i18n/i18n.tsx`):** Actualizat tipurile, ofertele din scanner-ul de burse (`123C-55108`, `123C-55219` `123Cargo Live`), traducerile și badge-urile, cu mapare invers-compatibilă în `SmartGroupageView`.
  3. **Diferențiere vizuală senzor temperatură CargoTrack pe 1 singură semiremorcă (`src/App.tsx`, `src/components/ControlCenterView.tsx`, `src/components/EuropeLiveMap.tsx`):** Propagat `tempSensorTrailerPlate` (implicit `BH 67 STS`) în Control Center & Harta Live — doar acea remorcă afișează badge `Live -18°C / +4°C`, în timp ce restul flotei este marcat clar `Setpoint ...`.
  4. **Aerisire card Trip & plăcuțe Euro-RO (`src/components/Planning7DaysView.tsx`):** Ajustat rândul contorului de clienți/mărfuri pe întreaga lățime (eliminat trunchierea `3 clienți · 3...`), mutat pill-ul direcției (`EXPORT` / `IMPORT` / `NAȚIONAL` / `INTERM.`) pe linia `LDM · Tonaj` și compactat plăcuțele `renderEuroRoPlate(true)` (`h-[14px]`) astfel încât ansamblurile duale să stea aerisit în interiorul cardului.
- **Fișiere:** `src/components/TripPdfModal.tsx`, `src/index.css`, `sharedLogisticsCore.mjs`, `tmsServer.mjs`, `src/data/mockData.ts`, `src/components/SmartGroupageView.tsx`, `src/components/AnalysisAndScenariosView.tsx`, `src/i18n/i18n.tsx`, `src/App.tsx`, `src/components/ControlCenterView.tsx`, `src/components/EuropeLiveMap.tsx`, `src/components/Planning7DaysView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `node --check tmsServer.mjs` (OK), `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `2.51s`); toate cele 5 suite E2E rulate post-editare au trecut cu cod `0`: `verify_trips_zoom_logo.mjs` (`[1/7]`–`[7/7]`, incluzând `@media print`, `0` apariții `Trans.eu`, `[data-temp-sensor="live"]` exclusiv pe `BH 67 STS`, `TRIP-0001` fără trunchiere/clipping), `verify_header_refresh_fullscreen.mjs` (`[1/5]`–`[5/5]`), `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]`), `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]`) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-19 15:50 — Butoane Refresh Live și Ecran Complet în antet (Desktop, Mobil & Portal Șofer)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Control comun `renderHeaderUtilityControls()` după iconița de schimbare temă (`src/App.tsx`):** Adăugat butonul de **Refresh (`RotateCw`)** — care reîmprospătează starea live din server prin `apiGetTmsState` (păstrând modul Ecran Complet activ și cu fallback la `window.location.reload()` în modul public/offline) — urmat imediat de butonul **Full Screen (`Maximize2` / `Minimize2`)** cu sincronizare `fullscreenchange` / `webkitfullscreenchange`, `aria-pressed` și suport atât în antetul principal, cât și în Portalul Șoferului (`/sofer`).
  2. **Responsivitate mobil îngust `<= 480px` (`src/index.css`):** Redimensionat grupul de acțiuni din `.tps-top-header` (`.tps-offers-icon-btn` și butoanele la `1.95rem`) și ascuns wordmark-ul text sub `480px` păstrând emblema sferică `Blue Trans` astfel încât sigla, ceasul, notificările și toate cele 6 acțiuni să încapă pe `390×844` fără suprapuneri (`0px` overflow).
- **Fișiere:** `src/App.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `2.35s`); `verify_header_refresh_fullscreen.mjs` (`[1/5]`–`[5/5]` passed: ordine după temă, click Refresh → `GET /api/tms/state`, toggle Fullscreen on/off, Light Mode `rgb(15, 23, 42)`, Mobil `390×844` `0px` overflow fără coliziune siglă/ceas și Portal Șofer `/sofer/BH-67-STS`); regresii `verify_header_notifications.mjs` (`[1/6]`–`[6/6]` passed) și `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]` passed).

### 2026-11-19 15:22 — Aliniere 1:1 PDF Trip (`Exemplu TRIP.pdf`) + Integrări reale SmartBill, 123Cargo și CargoTrack (1 remorcă)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Aliniere 1:1 Foaie Trip PDF după `Exemplu TRIP.pdf` (`src/components/TripPdfModal.tsx`):** Reconstruită foaia printabilă `Laadlijst / Loslijst · Foaie Trip` 1:1 după modelul clientului — antet în 3 coloane (tabel cheie-valoare `Cursa / Trip`, `Data`, `Autocamion`, `Semiremorcă`, `Șofer`, `Transportator`, `Coridor / Rută`, `Sealnr.`, date operator în centru, sigla oficială `DynamicBrandLogo` `tone="print"` + cod de bare SVG determinist în dreapta), blocuri multi-coloană per comandă cu checkbox rampă și bară paleți/Temp/LDM/Tonaj/Ref, secțiune `Totaluri` + checklist exact de 8 puncte verificare remorcă interior/exterior și semnături dispecer/șofer, strict fără tarife sau sume EUR.
  2. **Aliniere conectori externi la infrastructura reală (`tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/components/TmsOperationsView.tsx`, `src/components/SmartGroupageView.tsx`, `src/App.tsx`):** Actualizat `CargoTrack GPS & Frigo` cu marcaj explicit pentru senzorul de temperatură activ pe o singură semiremorcă (`tempSensorTrailerPlate`, implicit `BH 67 STS`), actualizat bursele de transport la `TimoCom & 123Cargo (BursaTransport)` (`cargo123ApiKey`, `cargo123Configured`) și adăugat integrarea `SmartBill Facturare & e-Factura` (`smartBillEmail`, `smartBillToken`, `smartBillSeries`).
- **Fișiere:** `src/components/TripPdfModal.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/SmartGroupageView.tsx`, `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/App.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `node --check tmsServer.mjs` (OK), `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `2.20s`), `verify_trips_zoom_logo.mjs` (`[1/7]`–`[7/7]` passed), `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]` passed), `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]` passed) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]` passed).

### 2026-11-19 15:08 — Trip-uri grupate în Planificare + Zoom scroll Control Center + Sigla oficială „Always On The Right Way” + Export PDF Trip fără preț + PDF Client pe comandă
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Zoom cu scroll pe harta din Control Center (`EuropeLiveMap.tsx`):** Activat `scrollWheelZoom: true` și `doubleClickZoom: true` inclusiv pe harta inline din Control Center (nu doar în Full Screen).
  2. **Sigla oficială `Blue Trans Spedition — Always On The Right Way` (`DynamicBrandLogo.tsx`, `public/bts-logo.svg`, `public/favicon.svg`, `LoginView.tsx`, `CmrAndInvoiceModal.tsx`, `App.tsx`, `index.css`):** Înlocuit vechiul logo cu emblema sferică cobalt + cele două benzi ascendente, titlul arcuit `Blue Trans Spedition` și sloganul `Always On The Right Way`, adaptată automat în Dark, Light, antet mobil îngust (`compactMobileWordmark`) și PDF printabil.
  3. **Motor & Interfață Trip-uri grupate în Planificare (`src/utils/tripGrouping.ts`, `Planning7DaysView.tsx`, `App.tsx`):** Numerotare automată crescătoare (`TRIP-0001`, `TRIP-0002`, ...) cu `assignAscendingTripNumbers` și grupare implicită (`Trip-uri` / `Curse`) a partidelor de pe același camion/zi (`Unilever Frozen 5.2 + Agrana Fruit AT 4.2 + Danone Fresh RO 3.0 = TRIP-0001 · 12.4 LDM · 19.9 T`). Cardul de Trip afișează `Nr. Trip`, badge `EXPORT` / `IMPORT` / `NAȚIONAL` / `INTERMEDIARĂ`, `ansamblu`, `rută cap-coadă`, `nr. clienți & mărfuri`, total `LDM`/`Tonaj` și `șofer 1` / `echipaj 2 șoferi`. Click pe Trip deschide modalul cu lista tuturor curselor înglobate (`Adaugă cursă în Trip`, `Trip nou` split, editare tip/șofer 2), iar click pe comandă deschide detaliile individuale cu breadcrumb `Înapoi la TRIP-XXXX`.
  4. **Comandă PDF Client & Export PDF Trip fără prețuri (`TripPdfModal.tsx`, `tmsServer.mjs`, `tmsSyncClient.ts`, `OrdersAndTripsView.tsx`, `DriverPortalView.tsx`, `index.css`):** Adăugat suport `'COMANDA_CLIENT'` (`dispatchOnly: true`, blocat strict pentru `SOFER` în payload și prin HTTP `403` la descărcare) cu încărcare/deschidere direct din modalul comenzii individuale și din `OrdersAndTripsView`; adăugat modalul `TripPdfModal` (*Foaie de Parcurs / Trip PDF fără prețuri*) cu sigla oficială, echipaj, rută și tabel comenzi fără coloane de preț/EUR, plus protecție `dedicatedEndpointInFlightRef` / `unsavedLocalSyncRef` în `App.tsx` împotriva coliziunilor `409`/SSE între editări simultane și uploaduri.
- **Fișiere:** `src/utils/tripGrouping.ts`, `src/components/TripPdfModal.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/DynamicBrandLogo.tsx`, `public/bts-logo.svg`, `public/favicon.svg`, `src/components/EuropeLiveMap.tsx`, `src/components/LoginView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/CmrAndInvoiceModal.tsx`, `src/components/DriverPortalView.tsx`, `src/data/tmsSyncClient.ts`, `tmsServer.mjs`, `src/App.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `node --check tmsServer.mjs` (OK), `npx tsc -b && npm run build` (`✓ 1662 modules transformed`, `0` erori, `2.27s`); `verify_trips_zoom_logo.mjs` (`[1/7]`–`[7/7]` passed: siglă login, zoom scroll Control Center, `TRIP-0001` grupat + toggle `Curse`, modal Trip + echipaj 2 șoferi + drill-down comandă + upload `COMANDA_CLIENT` + `403 SOFER`, Export PDF Trip fără preț, Light Mode & Mobil `390×844` cu `0px` overflow); regresii `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]` passed), `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]` passed) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]` passed).

### 2026-11-16 10:08 — Securizare PIN Portal Șofer + PWA + Comandă PDF & Documente Cursă Dispecerat → Șofer + Rollover 16–22 Noi
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Securizare PIN Portal Șofer & PWA instalabil (`tmsServer.mjs`, `tmsSyncClient.ts`, `UsersAdminView.tsx`, `DriverPortalView.tsx`, `App.tsx`, `public/manifest.webmanifest`, `public/sw.js`, `index.html`, `src/main.tsx`):** Adăugat control opțional cu PIN per camion (`driverPortalSecurity` — toggle global `Activează PIN` / `Dezactivează PIN` și generare/re-generare PIN 4 cifre în *Linkuri Portal Șoferi*, validare server `/api/public/driver-verify-pin` și ecran PIN dedicat pe `/sofer/:plate`, cu eliminarea `pinsByTrailer` din payload-ul `SOFER`), manifest PWA + service worker pass-through `/sw.js` și card de instalare iOS/Android în Portal Șofer.
  2. **Documente Cursă Dispecerat → Șofer & Șablon printabil Comandă de Transport (`tmsServer.mjs`, `tmsSyncClient.ts`, `OrdersAndTripsView.tsx`, `CmrAndInvoiceModal.tsx`, `DriverPortalView.tsx`, `App.tsx`):** Flux `tripDocs` (`/api/tms/trip-doc`, `/api/tms/trip-doc-delete`, blocat `403` pentru `SOFER`, izolat pe camion) cu încărcare directă din modalul cursei în *Comenzi & curse*, afișare în Portal Șofer (`Documente Cursă de la Dispecerat` + badge `Acte & Admin`) și notificare live + tab `'ORDER_CONFIRMATION'` (*Comandă de Transport*) printabil/PDF și buton `Comandă PDF` în `OrdersAndTripsView`, cu etichete compacte fără tăiere în bara de tab-uri (`CMR Internațional`, `Comandă Transport`, `Factură (EUR)`).
  3. **Rollover săptămână curentă `16–22 Noi 2026` (`Planning7DaysView.tsx`, `DriverPortalView.tsx`):** Aliniat cursele inițiale (`INITIAL_HOURLY_CARDS`) și migrarea `alignLegacySeedCardsToCurrentWeek` + fallback-ul `activeLoads` la `getDefaultPlanningWeekOffset()` (`weekOffset: 1`), menținând intacte programările reale ale utilizatorilor.
- **Fișiere:** `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `public/manifest.webmanifest`, `public/sw.js`, `index.html`, `src/main.tsx`, `src/components/UsersAdminView.tsx`, `src/components/DriverPortalView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/CmrAndInvoiceModal.tsx`, `src/App.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `node --check tmsServer.mjs` (OK), `npx tsc -b && npm run build` (`✓ 1660 modules transformed`, `0` erori, `2.93s`); E2E `verify_pin_pwa_tripdocs.mjs` (`[1/6]`–`[6/6]` passed: manifest/SW, curse active `16–22 Noi` pe `/sofer/BH-67-STS`, PIN lock `401` + deblocare, upload `tripDocs` + modal `Comandă Transport` fără tăiere de tab-uri verificat în `verify_order_pdf_modal.png`, izolare `403` + `0px` overflow mobil); regresie `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]` passed); regresie `verify_header_notifications.mjs` (`[1/6]`–`[6/6]` passed).

### 2026-11-16 09:57 — Sync Multi-User Server Flotă/Șoferi/Clienți/Facturi + Import nativ Excel (.xlsx)/CSV + Alerte Expirare Acte
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Sincronizare multi-user pe server & SSE (`tmsServer.mjs`, `tmsSyncClient.ts`, `App.tsx`, `TmsOperationsView.tsx`, `FleetVinAndDossierModal.tsx`, `ClientDropdownSelect.tsx`):** Mutate datele de Flotă (`fleetItems`, `deletedFleetPlates`), dosarele tehnice & VIN-uri (`fleetTechMap`, `fleetVinsMap`), documentele șoferilor (`driversDocs`), clienții (`clients`), facturile (`invoices`) și codurile UIT (`uitCodes`) din stocare pur locală în persistența atomică pe server (`tenant_*.json`) + live broadcast SSE între dispeceri/calculatoare, cu mecanism `masterSeeds` (backfill fără rescriere la prima migrare) și izolare strictă server-side pentru rolul `SOFER` (fără date financiare, fără contracte leasing, doar șofer/cabină proprie).
  2. **Import nativ Excel (`.xlsx`) & CSV fără dependențe externe (`importSpreadsheet.ts`, `SpreadsheetImportModal.tsx`, `ListViewControls.tsx`, `OrdersAndTripsView.tsx`):** Cititor OOXML `.xlsx` (ZIP Central Directory + `DecompressionStream('deflate-raw')` + `sharedStrings`/`inlineStr`/date Excel) și CSV/TSV (`UTF-8/UTF-16 BOM`, delimitator automat `,`/`;`/`\t`), auto-mapare coloane RO/EN, politică duplicate (`Actualizează` / `Sari peste`), descărcare șablon `.xlsx` și butoane `Import Excel/CSV` integrate în **Flotă**, **Șoferi**, **Clienți** și **Comenzi & curse**.
  3. **Alerte unificate expirare acte (`docExpiryAlerts.ts`, `HeaderNotificationsMenu.tsx`, `TodayView.tsx`, `index.css`):** Agregare unică pentru polițe (`RCA`, `CASCO`, `CMR`), acte tehnice (`ITP`, `ATP Frigo`, `Tahograf`) și acte șoferi (`Permis C+E`, `Atestat CPI/CPC`, `Card Tahograf`, `Medical / Psiho`) care expiră în `≤ 14 zile` sau sunt expirate, afișate atât în panoul *Operațional → Probleme*, cât și în clopoțelul de notificări (tip `doc_expiry`, cu navigare directă și izolare per cabină pentru `SOFER`).
- **Fișiere:** `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/utils/docExpiryAlerts.ts`, `src/utils/importSpreadsheet.ts`, `src/components/SpreadsheetImportModal.tsx`, `src/components/ListViewControls.tsx`, `src/components/HeaderNotificationsMenu.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/ClientDropdownSelect.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/TodayView.tsx`, `src/App.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `node --check tmsServer.mjs` (OK), `npx tsc -b && npm run build` (`✓ 1660 modules transformed`, `0` erori); suită E2E Puppeteer `verify_sync_import_alerts.mjs` (`[1/6]`–`[6/6]` passed: DEFLATE `.xlsx` Clienți, sync multi-browser Admin ↔ Dispecer + SSE & reload, CSV Flotă/Șoferi/Comenzi cu diacritice, alerte unificate `TodayView` & `HeaderNotificationsMenu` în Dark/Light/Mobil `390×844` cu `0px` overflow, verificare RBAC `SOFER`); regresie `verify_header_notifications.mjs` (`[1/6]`–`[6/6]` passed). *(Notă: `verify_driver_interface.mjs` s-a oprit la linia 377 deoarece folosește un card de test ancorat pe `weekOffset: 0` = săptămâna `9–15 Noi`, în timp ce data curentă este Luni `16 Noi` / `weekOffset: 1` `16–22 Noi`.)*

### 2026-11-13 15:45 — Compactare radicală pe mobil a modalului cursei (antet + bară 4 KPI pe un singur rând + hartă completă pe primul ecran)
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat spațiul irosit din partea de sus a modalelor de cursă (`Planning7DaysView` și `DriverAssignedTripModal`) pe ecrane mobile (`< sm`): ascuns badge-ul redundant și etichetele lungi din antet pe mobil, compactat titlul `Client · Origine → Destinație` și plăcuțele + șofer într-un singur rând aerisit, transformat cele 4 carduri KPI într-o bandă unică compactă (`grid-cols-4 gap-1.5`: `LDM`, `Tonaj`, `Temp.`, `CMR` / `Net Est.`) și comprimat bara de rută / avertizare `Camion 40T · H 4.0m` + butoanele `GPX 40T` / `Google Maps (40T)` astfel încât întreaga hartă Leaflet încape vizibilă pe primul ecran `390×844` fără scroll.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/components/DriverAssignedTripModal.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1657 module, 0 erori); `verify_hgv_truck_routing.mjs` + `verify_sofer_mobile_calin.mjs` (`0px` overflow pe `390×844`, verificat vizual `verify_calin_trip_modal.png` și `verify_hgv_modal_dark.png`); `verify_driver_interface.mjs` (`[8/8]`) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-13 15:35 — Micșorare drastică a cardurilor de oprire și KPI-urilor din modalul cursei (`Planning7DaysView` & `DriverAssignedTripModal`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Înlocuit grila de carduri voluminoase pe 3 rânduri pentru opririle intermediare (`1. München`, `2. Nürnberg`, `3. Viena`) cu o singură bandă compactă de pill-chip-uri inline (`flex-wrap items-center gap-1.5`, `px-2.5 py-1 rounded-full`, ex. `1. München +5°C · 0 km ↗`), păstrând deschiderea directă în Google Maps și tooltip complet pentru starea meteo; redus totodată padding-ul și înălțimea celor 4 carduri KPI din modalele de cursă (`p-2.5 rounded-xl`) în `src/components/Planning7DaysView.tsx` și `src/components/DriverAssignedTripModal.tsx` astfel încât harta să urce mai sus în ecran fără spațiu irosit.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/components/DriverAssignedTripModal.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1657 module, 0 erori); `verify_hgv_truck_routing.mjs` (`0px` overflow pe mobil, inspectat vizual `verify_hgv_modal_dark.png`); `verify_sofer_mobile_calin.mjs`; `verify_driver_interface.mjs` (`[8/8]`) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-13 15:28 — Rutare HGV Camion 40T, calcul Tahograf CE 561 și export GPX Coridor (în loc de calcul autoturism)
- **Autor:** Antigravity
- **Ce s-a făcut:** Actualizat motorul de linkuri și calcul rutier în `src/utils/googleMapsLinks.ts`, `src/utils/planningRouteSync.ts`, `src/components/DriverPortalView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/DriverAssignedTripModal.tsx`, `src/components/OrdersAndTripsView.tsx` și `src/components/EuropeLiveMap.tsx` pentru profil **Camion 40T · H 4.0m · L 16.5m · l 2.55m** în locul rutării generice de autoturism:
  1. Calcul HGV real (`computeHgvRouteMetrics`): viteză medie efectivă `73 km/h` (față de autoturism) + adăugare automată pauze obligatorii CE 561/2006 (`+45m` la fiecare `4h30` condus și repaus zilnic `11h`/`9h` echipaj la >`9h`/`18h`), afișat atât pe harta din Portal Șofer, cât și în `EuropeLiveMap`, modalele de cursă și calculul din `OrdersAndTripsView` / Quick Create.
  2. Rutare Google Maps prin puncte obligatorii de coridor european HGV (`buildHgvCorridorWaypoints`): injectare automată a vămii și centurilor/autostrăzilor `Borș II A3` / `Nădlac II A1`, `Budapesta M0 Centură`, `Nickelsdorf A4`, `Viena S1 / A4`, `Passau A3`, `Köln A3 / A4` / `Frankfurt A3`, `Venlo A67`, `Kolding E45` (cu limitare curată la `<= 8` waypoint-uri), însoțită de avertizarea transparentă că Google Maps public folosește doar profil auto și șoferul trebuie să verifice indicatoarele `>7.5t / H 4.0m`.
  3. Export real `.gpx` 1.1 cu un click (`GPX 40T` — `downloadTruckCorridorGpx`) construit din coordonatele terestre OSRM și checkpoint-urile coridorului aprobat pentru import direct în navigație dedicată de camion (Sygic Truck, TomTom GO Expert, Garmin dēzl, OsmAnd).
- **Fișiere:** `src/utils/googleMapsLinks.ts`, `src/utils/planningRouteSync.ts`, `src/components/DriverPortalView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/DriverAssignedTripModal.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/EuropeLiveMap.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1657 module, 0 erori); E2E `verify_hgv_truck_routing.mjs` (`Borș II A3 Border`, `Budapesta M0 Centură`, `Nickelsdorf A4`, `Viena S1 / A4`, `Passau A3`, `Köln A3 / A4`, `Venlo A67`, export XML GPX 1.1 `3.2 KB`, profil `Camion 40T · H 4.0m`, `73 km/h + pauză CE`, `0px` overflow pe `390×844`); E2E regresie `verify_sofer_mobile_calin.mjs`, `verify_driver_interface.mjs` (`[8/8]`) și `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`).

### 2026-11-13 15:11 — Curse active pe toată săptămâna (inclusiv azi, Vineri 13) în Calendarul Șoferului `BH 67 STS`
- **Autor:** Antigravity
- **Ce s-a făcut:** Adăugat curse Bi-Temp complete pe `BH 67 STS` (`Popa Ioan`) în `INITIAL_HOURLY_CARDS` (`src/components/Planning7DaysView.tsx`) pentru Miercuri (`card-16`: `Royal FloraHolland`, `Rotterdam → Köln`, `+4°C`), Joi (`card-17`: `Dr. Oetker Logistics`, `Köln → München`, `-18°C`), azi Vineri 13 (`card-18`: `Kuehne+Nagel Fresh DE`, `München → Viena`, `-18°C`; `card-19`: `Agrana Fruit Retur`, `Viena → Oradea`, `+4°C`), Sâmbătă (`card-20`: `Kaufland Logistic RO`, `Oradea → Cluj-Napoca`, `+2°C`) și Duminică (`card-21`: `Metro Cash & Carry`, `Cluj-Napoca → Budapesta`, `+4°C`), uniformizând numele șoferului (`Popa Ioan`) și pe `card-1`, `card-2`, `card-5`, `card-8`. Adăugat migrare unică `bluetrans_planning_cards_bh67_seed_v2` în `src/App.tsx` (și actualizat `.data/tms-data/tenant_blue-trans.json` local) astfel încât și telefoanele/browserele care au deschis deja portalul să vadă imediat cursele zilei curente.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/App.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1657 module, 0 erori); E2E `verify_sofer_mobile_calin.mjs` pe `http://127.0.0.1:3645/sofer/BH-67-STS` `390×844` (curse azi pe `VIN 13 AZI`, modal detalii cu hartă + meteo live, migrare `localStorage` existent, `0px` overflow, `0` erori); E2E `verify_header_notifications.mjs` (`[1/6]`–`[6/6]`); E2E `verify_driver_interface.mjs` (`[8/8]` — actualizat selectorul să verifice prima carte vizibilă din calendar pe desktop).

### 2026-11-13 15:03 — Notificări live în header cu mesaje noi reale și dispariția contorului după citire
- **Autor:** Antigravity
- **Ce s-a făcut:** Înlocuit butonul static de clopoțel din antet (care afișa permanent numărul fix al ofertelor `pendingProposalsCount`) cu componenta nouă `HeaderNotificationsMenu` (`src/components/HeaderNotificationsMenu.tsx`). Fluxul de notificări agregă în timp real mesajele noi din cabină (`driverMessages`), bonurile/facturile noi nevalidate (`driverExpenses`), ofertele clienților în așteptare (`proposals`) și comenzile nealocate (`unassignedOrders`), cu izolare strictă pe roluri (`SOFER` și `/sofer` primesc doar mesajele de la Dispecerat și cursele proprii, fără nicio expunere financiară; `FINANCIAR` primește doar bonurile și ofertele; `ADMIN`/`DISPECER` au flux complet cu navigare directă pe camion/modul). Starea de citire (`seenNotificationIds`) persistă per tenant și utilizator/cabină în `localStorage` (`bluetrans_seen_notif_v1:*`): imediat ce utilizatorul deschide clopoțelul sau accesează secțiunea vizată, notificările curente se marchează văzute, badge-ul numeric de pe clopoțel dispare complet (`0` necitite, inclusiv după reload), iar mesajele/evenimentele nou sosite prin SSE incrementează contorul doar cu diferența nouă. Adăugat stiluri cu contrast ridicat în `src/index.css` atât pentru Dark Mode, cât și pentru Light Mode (`0px` overflow pe mobil `390×844`).
- **Fișiere:** `src/components/HeaderNotificationsMenu.tsx`, `src/App.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1657 module, 0 erori); E2E `verify_header_notifications.mjs` (`[1/6]`–`[6/6]` passed: Admin initial `8` -> open `0` fără badge -> reload `0` -> mesaj șofer + bon prin API/SSE -> badge `1`/`2` -> click deschide cabina `BH 67 STS` și revine la `0`; `SOFER` `390×844` mobil `0px` overflow + izolare financiară; Light & Dark screenshots verificate vizual); E2E regresie `verify_driver_interface.mjs` (`[8/8] ALL DRIVER INTERFACE E2E ASSERTIONS PASSED!`).

### 2026-11-13 14:44 — De-aglomerare radicală Portal Șofer & Hartă (stil macOS Tahoe minimal)
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat zgomotul vizual din antetul și harta Portalului Șofer (`DriverPortalView`, `EuropeLiveMap`, `Planning7DaysView`, `App.tsx`): comprimat cardul de cabină de la 4 rânduri/10 pill-uri într-o singură bandă aerisită (`Popa Ioan · BH 67 STS` + telemetrie simplă `-18°/+4°C · 8.2/13.6 LDM · 14.2t` și CTA `+ Bon / Factură`), mutat selectorul de Tahograf (`Conducere | Pauză | Altă muncă`) în tab-ul `Rampe`, fuzionat selectorul de coridor și linkul `Google Maps` direct în cardul unic al hărții (`embeddedInCard`) pe un container mai compact (`h-[210px] sm:h-[260px]`), activat `cleanCompactHud` pe hartă (fără sertarul `VREME ÎN ZONĂ` pe desktop, fără caruselul de jos pe mobil, fără badge-ul de legendă, cu micro-badge-uri meteo exclusiv pe orașele coridorului activ și anti-suprapunere sub butoanele de sus), transformat tab-urile desktop într-un segmented control pe o singură linie (iar pentru `SOFER` eliminat `DemoBadge` redundant) și scos badge-ul duplicat de remorcă pe mobil din `Planning7DaysView`.
- **Fișiere:** `src/components/DriverPortalView.tsx`, `src/components/EuropeLiveMap.tsx`, `src/components/Planning7DaysView.tsx`, `src/App.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1656 module, 0 erori, 3.44s); suită E2E Puppeteer `verify_driver_interface.mjs` (`[8/8] ALL DRIVER INTERFACE E2E ASSERTIONS PASSED!`, 0 erori consolă/pagină/HTTP, 0 dialoguri native); verificat vizual `verify_driver_mobile.png`, `verify_driver_portal_dark.png`, `verify_driver_portal_light.png` + `audit-gatekeeper`.

### 2026-11-13 14:35 — Bară de instrumente fixă jos pe mobil (`.tps-mobile-dock`) pentru Portalul Șofer (Hartă · Bonuri · Rampe · Acte)
- **Autor:** Antigravity
- **Ce s-a făcut:** Adăugat prop-ul `showMobileBottomDock` în `DriverPortalView` și activat din `App.tsx` atât pe ruta dedicată `/sofer` / `/sofer/:plate`, cât și pentru rolul autentificat `SOFER` (înlocuind butonul unic redundant `Șofer` din dock-ul generic). Pe ecrane `< lg` (telefon/tabletă), cele 4 secțiuni ale șoferului (`Hartă`, `Bonuri`, `Rampe`, `Acte`) sunt acum ancorate fix jos cu clasa nativă `.tps-mobile-dock` (cu badge-uri live și scroll automat sus la schimbare), iar rândul duplicat de taburi de sus se ascunde pe mobil (`hidden lg:flex`) pentru un aspect curat și mai mult spațiu pentru hartă.
- **Fișiere:** `src/components/DriverPortalView.tsx`, `src/App.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1656 module, 0 erori, 3.90s); suită E2E Puppeteer `verify_driver_interface.mjs` (`[8/8]` passed, 0 failures, `0` erori consolă/HTTP): verificat dock-ul mobil jos pe `/sofer/BH-67-STS` `390×844` (4 butoane, `dockBottom >= 835`, `0px` overflow), comutare directă pe `Bonuri` din bara de jos către `#driver-expenses-panel`, Light & Dark Mode.

### 2026-11-13 14:30 — Portal Șofer simplificat: Harta sus deasupra Planning-ului, + Bon / Factură la vedere și zero panouri redundante
- **Autor:** Antigravity
- **Ce s-a făcut:** Mutată harta interactivă `EuropeLiveMap` sus în `DriverPortalView` (imediat sub tab-uri, înaintea calendarului `Planning7DaysView`) cu o singură bară compactă `<select>` pentru alegerea coridorului/cursei și buton direct `Google Maps` / `Navighează în Google Maps`, eliminând lista lungă de butoane și panoul duplicat `Active / Trecute` de sub hartă printr-un nou prop `hideRouteDetailsBelow` pe `EuropeLiveMap`. Reduse cele 4 carduri KPI și bannerul juridic lung într-o singură bandă compactă cu chip-uri (`Frigo`, `LDM/Tonaj`, `Tahograf`), adăugat butonul principal `+ Bon / Factură` direct în antet lângă tab-ul redenumit `Bonuri & Facturi`, și deduplicate cursele între `planningCards` și `activeLoads`.
- **Fișiere:** `src/components/DriverPortalView.tsx`, `src/components/EuropeLiveMap.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1656 module, 0 erori, 5.02s); suită E2E Puppeteer `verify_driver_interface.mjs` (`[8/8]` passed, 0 failures, `0` erori consolă/HTTP): confirmat `mapTop < firstCardTop` („harta sus”), deduplicare curse în dropdown, buton `+ Bon / Factură` -> formular `Bonuri & Facturi` (PNG/PDF + reload + lightbox), Light/Dark Mode și mobil `/sofer/BH-67-STS` `390×844` (`0px` overflow).

### 2026-11-13 12:36 — Portal Șofer cu Calendar Planning identic cu Admin (Hartă + Meteo live), text compactat și linkuri directe Google Maps
- **Autor:** Antigravity
- **Ce s-a făcut:** Reutilizat direct calendarul real `Planning7DaysView` în `DriverPortalView` (filtrat strict prin `driverScopeTrailerId` exclusiv pe camionul șoferului, mod read-only cu izolare financiară completă), astfel încât șoferul vede exact aceleași carduri vizuale și același modal complet de detalii (`selectedCardDetail`) cu `EuropeLiveMap`, checkpoint-uri cu vreme meteo live (`resolveLiveCheckpointWeather`), vizualizare `CMR` (`hideInvoice={true}`) și buton rapid spre încărcarea bonurilor (`Atașează Bon / Cheltuială`). Simplificate cardurile KPI de sus într-o bandă compactă pe 4 coloane și tab-uri focusate (`Planning & Hartă`, `Rampe & Google Maps`, `Bonuri & Cheltuieli`, `Admin & Acte`, implicit `Planning & Hartă`) pentru eliminarea aglomerării de text. Creat `src/utils/googleMapsLinks.ts` și transformate toate adresele/orașele (carduri Planning, antet și checkpoint-uri modal, coridor/segmente rampe, poziție GPS și parcare swap) în linkuri directe către Google Maps, corectând totodată parsarea temperaturilor din `activeLoads` (pentru a nu concatena cifrele zonei `Z1`/`Z2` la temperatură).
- **Fișiere:** `src/utils/googleMapsLinks.ts`, `src/components/Planning7DaysView.tsx`, `src/components/DriverPortalView.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1656 module, 0 erori, 6.30s); suită E2E Puppeteer `verify_driver_interface.mjs` (`[8/8]` passed, 0 failures): `Planning7DaysView` `.planning-trip-card` cu linkuri Google Maps și izolare financiară, modal `Test Lidl Frigo` cu hartă interactivă + Meteo live + Google Maps + `CMR` fără `Factură`, încărcare & reload bon PNG/PDF cu previzualizare imagine, Light Mode, mobil `/sofer/BH-67-STS` `390×844` (`0px` overflow) și validare/ștergere inline Admin în `Facturare`.

### 2026-11-13 11:09 — Interfață dedicată Portal Șofer (Curse live din Planning fără factură, hartă traseu, bonuri/cheltuieli cu foto/PDF)
- **Autor:** Antigravity
- **Ce s-a făcut:** Construită interfața dedicată șoferului (`DriverPortalView`, `DriverAssignedTripModal`, `DriverExpensesPanel` și ruta `/sofer/:plate` / rol `SOFER`), prin care șoferul primește și vede cursele atribuite camionului său direct din `Planning7DaysView` (`planningCards` + `activeLoads`) cu aceleași detalii operaționale ca Admin-ul (LDM, tonaj, paleți, regim termic, coridor & opriri HGV, hartă interactivă `EuropeLiveMap` și navigație Google Maps, vizualizare/print CMR), dar cu izolare financiară strictă server-side și UI (`toClientWorkspacePayload(ws, 'SOFER')` goleşte `invoices`/`proposals`/`clients`/`exchangeMatches`/`outbox` și elimină câmpurile de venit/cost/profit/marjă, iar `CmrAndInvoiceModal` ascunde complet fila `Factură` când `hideInvoice={true}`). Adăugate încărcarea și previzualizarea bonurilor de carburant/cheltuieli (`FUEL`, `ADBLUE`, `TOLL`, `PARKING`, `SERVICE`, `OTHER` cu atașament foto/cameră/PDF max 12 MB via `POST /api/tms/driver/expense`, `GET/HEAD /api/tms/driver/expense-file/...`, `POST /api/tms/driver/expense-status`, `POST /api/tms/driver/expense-delete`), plus panou de verificare/validare Admin în secțiunea `Facturare`.
- **Fișiere:** `tmsServer.mjs`, `src/data/tmsSyncClient.ts`, `src/components/CmrAndInvoiceModal.tsx`, `src/components/DriverAssignedTripModal.tsx`, `src/components/DriverExpensesPanel.tsx`, `src/components/DriverPortalView.tsx`, `src/components/TmsOperationsView.tsx`, `src/App.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `node --check tmsServer.mjs` (OK), `npx tsc -b && npm run build` (✓ 1656 module, 0 erori, 7.95s); suită E2E Puppeteer `verify_driver_interface.mjs` pe server izolat (`:3699`) cu cont Admin + cont `SOFER` (`BH 67 STS`): redacting financiar server-side & RBAC `403` verificate, cursă Planning afișată identic fără prețuri/`Factură`, modal detalii + hartă traseu + `CMR` fără fila `Factură`, încărcare + persistență reload + previzualizare bon PNG și taxă PDF, verificare Dark & Light Mode, rută standalone `/sofer/BH-67-STS` pe mobil `390×844` (`0px` overflow), validare și ștergere inline Admin în `Facturare` (`0` dialoguri native, `0` erori consolă/pagină/HTTP).

### 2026-11-13 09:53 — Butoane exclusiv cu iconițe monocrome fără text redundant în tabele (`Clienți`, `Șoferi`, `Utilizatori`, `Portal Șoferi`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat textul redundant „Editează” și „Copiază” de pe butoanele cu iconițe evidente (`<Edit3 />`, `<Copy />`, `<Trash2 />`, `<Eye />`) din `Clienți`, `Șoferi`, `Utilizatori` și `Linkuri Portal Șoferi` (atât în `Listă`, cât și în `Carduri`), uniformizând stilul monocrom business `.tahoe-btn-secondary` cu `title` și `aria-label` accesibile.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `src/components/UsersAdminView.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1654 module, 0 erori, 4.85s); Playwright `verify_icons.py` pe toate cele 7 tabele în Light Mode (`1440×900`) și mobil (`390×844`): `0px` tăiere, rânduri exact `48px`, zero etichete redundante, stil monocrom `.tahoe-btn-secondary`, modalele de editare Clienți/Șoferi funcționale, Export Excel funcțional, `0` erori consolă/pagină (`0 failures`).

### 2026-11-13 09:47 — Acțiuni de tabel monocrome business (`Facturare`, `Comenzi & curse`, `Șoferi`, `Clienți`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat stilurile policrome (albastru/verde/portocaliu/cyan), textul „Factură” de pe butonul de printare și butoanele `Emite` și `XML` din rândurile tabelului și cardurilor din `Facturare` (`[👁] [CMR] [🖨️] [UIT ✓/+ UIT]` aliniate vertical pe stil uniform monocrom macOS Finder `.tahoe-btn-secondary`). Mutat butonul `Emite Document` lângă `e-Factura XML`, `Printează` și `Cod UIT RO e-Transport` în modalul de detalii factură (`viewingInvoice`), și uniformizat pe același stil business monocrom și acțiunile din `Comenzi & curse` (`[👁] [CMR] [🖨️]`), `Șoferi` și `Clienți`.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `src/components/OrdersAndTripsView.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1654 module, 0 erori, 4.89s); Playwright `verify_clean_business.py` (Dark & Light Mode `1440×900`): `Facturare`, `Comenzi`, `Flotă`, `Clienți`, `Șoferi` `0px` tăiere și rânduri `48px` exact, fără cuvântul `Factură` / `Emite` / `XML` în rândurile tabelului, `Emite Document` + `e-Factura XML` + `Printează` verificate în modal, Export Excel & Bulk Delete trecute, `0` console/page/dialog errors (`0 failures`).

### 2026-11-13 00:25 — Eliminare blocaje vizuale Facturare (UIT & acțiuni pe 1 linie) și zero tăiere pe desktop `1440×900` în toate cele 7 tabele
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat câmpul inline `<input placeholder="Cod UIT...">`, linkurile POD și butoanele stivuite pe mai multe rânduri din celula `Documente & Acțiuni` a tabelului `Facturare` (mutând introducerea codului UIT RO e-Transport și secțiunea POD în modalul de detalii factură, iar în tabel păstrând o singură linie compactă `👁 · CMR · Factură · Emite · XML · UIT ✓/+ UIT` cu lățime maximă redusă și combinarea coloanei `Venit (Grupaj)`). Compactate coloanele și padding-ul antetelor (`SortableTh`/`CheckboxTh` și celule `48px` exact fără `py-2` sau wrap-uri multi-linie) și în `Șoferi & Tahograf`, `Clienți`, `Comenzi & curse`, `Flotă` (plus persistare ștergeri seed `bluetrans_masinile_mele_deleted_v1`), `Utilizatori (STAFF + Portal Șoferi)` și `Light Mode` (`color-scheme: light`), obținând `0px` tăiere orizontală la `1440×900` și exact `48px` înălțime pe fiecare rând în toate cele 7 tabele.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/UsersAdminView.tsx`, `src/components/ListViewControls.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1654 module, 0 erori, 3.02s); suita Playwright `verify_v2.py` + `verify_full_e2e.py` (desktop `1440×900` Dark/Light, split-screen `900×900`, mobil `390×844`): toate cele 7 tabele `clipped=0px`, toate rândurile `48px` exact, `border-collapse: separate`, sticky blur header, paginare `5/10/25/50/Toate`, sortare, Carduri↔Listă cu checkbox-uri, Export Excel `.xlsx`, Bulk Edit, Bulk Delete, modal UIT și persistență reload (`0 failures`, `0` dialoguri native, `0` erori consolă/pagină).

### 2026-11-13 00:10 — Standardizare strictă macOS Tahoe / Finder + Bulk Select, Bulk Edit & Bulk Delete pe toate tabelele
- **Autor:** Antigravity
- **Ce s-a făcut:** Unificate toate cele 7 tabele de date din aplicație (`Flotă`, `Clienți`, `Șoferi`, `Facturare`, `Comenzi & curse`, `Utilizatori`, `Linkuri Portal Șoferi`) pe regulile stricte macOS Tahoe / Finder (`TAHOE_TABLE_WRAPPER_CLASS`, `TAHOE_TABLE_SCROLL_CLASS` `max-h-[70vh] overflow-y-auto`, `borderCollapse: separate`, `fontSize: 13`, `tabular-nums`, antet sticky `.fleet-list-th` cu blur, coloană checkbox + `#`, rânduri compacte uniforme de exact `48px` inclusiv pe Șoferi/Facturare/Clienți/Comenzi/Utilizatori, paginare `5 / 10 / 25 / 50 / Toate`, scroll orizontal curat și pe mobil). Adăugate primitivele comune `useTableSelection`, `BulkCheckbox` (Listă & Carduri), `CheckboxTh`, `BulkActionBar` (.tahoe-bulk-bar Dark/Light) și `BulkDeleteConfirmModal` (înlocuind complet dialogurile native), plus modale dedicate de `Editare în masă` și `Ștergere în masă` / `Excel (N)` / `Copiază linkuri (N)` în toate modulele (inclusiv fix persistență edit/delete în `loadPersistedFleetItems()` pentru Flotă și protecție auto-ștergere/retrogradare pentru administratorul curent în Utilizatori).
- **Fișiere:** `src/index.css`, `src/components/ListViewControls.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/UsersAdminView.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1654 module, 0 erori); suită completă Playwright pe server izolat across toate cele 7 tabele (desktop `1480x960` Dark + Light Mode + mobil `390x844`): rânduri exact `48px`, `border-collapse: separate`, antet sticky blur, `5/10/25/50/Toate`, sortare, bifare fără deschidere modal, persistență Carduri↔Listă, Export Excel `.xlsx`, Bulk Edit, Bulk Delete (`0` dialoguri native, `0` ruperi `€`, `0` overflow, `0` console/page errors — `SUMMARY: 0 failures`).

### 2026-11-12 23:44 — Blocare rupere rând la semnul Euro (€) și optimizare coloane Comenzi & curse
- **Autor:** Antigravity
- **Ce s-a făcut:** Adăugat `whitespace-nowrap` și spațiu neîntreruptibil (`&#160;€`) pe celulele și cardurile de tarife/profit în Euro în Comenzi & curse, Facturare, Clienți, Oferte clienți, Smart Groupage, Control Center și Operațional; optimizate padding-ul și lățimile coloanelor din tabelul Comenzi & curse pentru încadrare completă pe desktop.
- **Fișiere:** `src/components/OrdersAndTripsView.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/ControlCenterView.tsx`, `src/components/TodayView.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1654 module, 0 erori); Playwright desktop `1480x960` + mobil `390x844` pe `57` elemente Euro (`0` ruperi pe rând separat, `0` console/page errors)

### 2026-11-12 23:39 — Export Excel nativ (.xlsx) pentru Clienți, Flotă, Șoferi, Curse și Facturare
- **Autor:** Antigravity
- **Ce s-a făcut:** Creat generatorul nativ OOXML `.xlsx` fără dependențe externe (`src/utils/exportExcel.ts`: arhivă ZIP STORE cu CRC32 exact, antet înghețat Blue Trans, AutoFilter, lățimi automate, diacritice UTF-8, celule numerice) și componenta reutilizabilă `ExportExcelButton` (`ListViewControls.tsx`). Integrat în Clienți (`BlueTrans_Clienti_*.xlsx`), Flotă (`BlueTrans_Flota_*.xlsx`, respectând filtrele/sortarea activă), Șoferi (`BlueTrans_Soferi_*.xlsx`), Comenzi & curse (`BlueTrans_Curse_*.xlsx`) și Facturare (`BlueTrans_Facturare_*.xlsx`), exportând toate înregistrările filtrate/sortate indiferent de pagina curentă.
- **Fișiere:** `src/utils/exportExcel.ts`, `src/components/ListViewControls.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/OrdersAndTripsView.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1654 module, 0 erori); Playwright + Python `zipfile`/`xml.etree.ElementTree` verificat CRC32 + XML + rânduri complete pe Flotă (47 toate / 23 filtrat tractoare), Clienți (13 cu paginare 5), Șoferi (7), Curse (4 desktop + mobil) și Facturare (4), `0` erori consolă/pagină.

### 2026-11-12 23:32 — Mod Carduri | Listă + # + Sortare + Paginare + Detalii în toate modulele
- **Autor:** Antigravity
- **Ce s-a făcut:** Extras primitivele comune `ListViewControls.tsx` (`ViewModeToggle` „Carduri | Listă” persistat în `localStorage`, `SortableTh`, `ListPaginationBar` cu `Rânduri pe pagină` `5/10/25/50/Toate`, `paginateItems`, `toggleSortState`) și aplicat uniform în toate modulele: Șoferi (căutare, filtru status, sortare, `#`, paginare, modal `viewingDriver`), Clienți (refactorizat pe componentele comune + paginare 1-indexată), Facturare (căutare, filtru status, sortare, `#`, paginare, modal `viewingInvoice`), Comenzi & curse (desktop + mobil unificat pe Carduri/Listă, sortare, `#`, paginare, modal `viewingOrder`) și Utilizatori (ambele taburi: `Utilizatori` + `Linkuri Portal Șoferi`).
- **Fișiere:** `src/components/ListViewControls.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/UsersAdminView.tsx`
- **Ramură / Commit:** `main` (necomis — așteaptă acord utilizator)
- **Build / Teste:** `npx tsc -b && npm run build` (✓ 1653 module, 0 erori); Playwright desktop `1480x960` + mobil `390x844` pe Șoferi, Clienți, Facturare, Comenzi & curse și Utilizatori (`0` console errors, `0` page errors)

### 2026-11-12 23:20 — Mutare Clienți, Șoferi și Facturare în Sidebar (+ Fix unmount Leaflet)
- **Autor:** Antigravity
- **Ce s-a făcut:** S-au scos **Clienți**, **Șoferi** (`tacho`) și **Facturare** (`invoicing`) din bara de tab-uri a modulului Flotă și s-au promovat ca rute de nivel principal direct în Sidebar-ul desktop și în meniul mobil `•••` (păstrând accesul pentru `ADMIN`, `DISPECER`, `FINANCIAR`). `Flotă` a rămas dedicată camioanelor (fără tab bar pentru dispeceri/financiar și doar cu `[Flotă | Integrări & SaaS]` pentru `ADMIN`). Suplimentar, s-a eliminat eroarea asincronă Leaflet `_leaflet_pos` la navigarea rapidă de pe `Control Center` spre rutele noi din Sidebar și s-au adăugat traducerile aferente în `i18n.tsx`.
- **Fișiere:** `src/App.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/EuropeLiveMap.tsx`, `src/i18n/i18n.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis încă, în așteptarea aprobării pentru commit & push)
- **Build / Teste:** `npx tsc -b && npm run build` PASS (`1652` module, `4.57s`); Playwright (`ADMIN`, `DISPECER`, `FINANCIAR`, desktop `1480x960` + mobil `390x844`) PASS (`0` erori consolă/pagină, `0` overflow mobil)

### 2026-11-12 23:12 — Upgrade Clienți & Contracte (Modal Detalii Client, Carduri/Listă, Sortare, # și Paginare Selectabilă)
- **Autor:** Antigravity
- **Ce s-a făcut:** În `Flotă → Clienți` s-a adăugat modalul complet de detalii la click pe orice client (date firmă, CUI/VAT, țară, coridor + estimare km HGV, parametri LDM/tonaj/paleți/temperatură, tarife contractuale, contact `mailto:`/`tel:`, alocări active pe remorci și facturi asociate, cu acțiuni de Ștergere și Editare), comutatorul `Carduri | Listă` aliniat cu `Flotă` (implicit `Listă`), coloană numerică `#`, filtre după țară, sortare pe coloane, selecție `Rânduri pe pagină` (`5`, `10`, `25`, `50`, `Toate`) cu paginare și câmpuri editabile pentru categorie marfă și persoană de contact / e-mail / telefon.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (necomis încă, în așteptarea aprobării pentru commit & push)
- **Build / Teste:** `npx tsc -b && npm run build` PASS (`1652 modules`, `0` erori); verificare Playwright Desktop (`1480x960`, tabel `1190/1190px` fără overflow) + Mobile (`390x844`) PASS (`0` erori consolă/pagină)

### 2026-11-12 23:01 — Implementare completă a celor 6 piloni Smart TMS (Sync Multi-User SSE & Soft-Lock Atomic, Motor Grupaj 8 criterii, Trailer Swap Live, Portal Public Client `/ofertare/:token`, Cargo Track GPS / TimoCom / POD / RO e-Factura UBL 2.1 XML & UIT, Multi-Tenant SaaS & Seif API)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Persistență Multi-User, SSE Live & Soft-Lock Atomic (`authServer.mjs`, `tmsServer.mjs`, `server.mjs`, `vite.config.ts`, `tmsSyncClient.ts`, `App.tsx`)**:
     - Store atomic per organizație (`.data/tms-data`), endpoint-uri `/api/tms/state`, `/api/tms/bootstrap` cu blocare optimistă (`expectedRev` → `409 Conflict`), stream real-time SSE `/api/tms/events` cu închidere curată la `SIGTERM`/`SIGINT`, și endpoint atomic `POST /api/tms/proposals/accept` anti-double-booking (`409`).
  2. **Motor Complet Smart Groupage & Costuri (`sharedLogisticsCore.mjs`, `smartLogisticsEngine.ts`, `ldmEngine.ts`, `OrderDecisionModal.tsx`, `Planning7DaysView.tsx`, `SmartGroupageView.tsx`)**:
     - Evaluare extinsă LIFO, încărcare pe axe %, paleți stivuibili / schimb Euro-paleți, ocol coridor, defalcare costuri HGV EU Maut + motorină, sugestie automată mutare Bulkhead pe 1 click, verificare ore Tahograf CE 561/2006, comparator dinamic pe 8 criterii + Cross-Dock fezabil + scanare burse (`Scanează Burse`) cu mutații reale în flotă.
  3. **Smart Trailer Swap Live ↔ Portal Șofer ↔ Planning (`TrailerSwapView.tsx`, `DriverPortalView.tsx`, `App.tsx`)**:
     - Scanner dinamic `Scanează Flota`, execuție reală cu transfer tractor/șofer și protecție dublă confirmare șoferi, plus check-in rampă, status tahograf, chat dispecer și upload real fișiere CMR/POD (`PDF`/`JPG`/`PNG`/`WEBP`) cu descărcare autentificată.
  4. **Portal Public Ofertare Client `/ofertare/:token` & Notificări (`PublicClientOfferView.tsx`, `ClientOffersView.tsx`)**:
     - Rută publică neautentificată `/ofertare/:token` în Teme Dark/Light cu validare LDM strictă (`0.4–13.6`), evaluare dinamică de coridor/cost și trimitere directă în fluxul dispeceratului, plus copiere clipboard și trimitere E-mail / WhatsApp cu fallback `mailto:`/`wa.me`.
  5. **Cargo Track GPS, Burse, ANAF e-Factura UBL 2.1 XML, UIT & KPI Dinamici (`eFacturaXml.ts`, `ControlCenterView.tsx`, `EuropeLiveMap.tsx`, `TmsOperationsView.tsx`)**:
     - Sincronizare telemetrie Cargo Track GPS / Tahograf G2V2 către hartă (`liveFleetPositions`) și KPI dinamici în Control Center; descărcare XML ANAF CIUS-RO UBL 2.1 per factură + editare cod UIT RO e-Transport + atașare POD-uri încărcate de șoferi.
  6. **Arhitectură Multi-Tenant SaaS & Seif API Server-Side (`TmsOperationsView.tsx`, `tmsServer.mjs`, `App.tsx`)**:
     - Secțiunea ADMIN `Integrări & SaaS` (și `SaaS` pe mobil fără trunchiere) cu creare/comutare organizații izolate (`blue-trans`, `scandexpres`, + companii noi) și stocare mascată a cheilor API pe server.
- **Fișiere:** `authServer.mjs`, `sharedLogisticsCore.mjs`, `tmsServer.mjs`, `server.mjs`, `vite.config.ts`, `src/App.tsx`, `src/data/ldmEngine.ts`, `src/data/tmsSyncClient.ts`, `src/utils/smartLogisticsEngine.ts`, `src/utils/eFacturaXml.ts`, `src/components/PublicClientOfferView.tsx`, `src/components/OrderDecisionModal.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/TrailerSwapView.tsx`, `src/components/DriverPortalView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/ControlCenterView.tsx`, `src/components/EuropeLiveMap.tsx`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (salvat local fără commit/push — așteaptă confirmarea utilizatorului)
- **Build / Teste:** `npx tsc -b && npm run build` OK (`✓ 1652 modules transformed`) · `node --check` OK · E2E Backend Suite 11/11 OK (incl. Soft-Lock `409`, `/ofertare`, upload/download POD, izolare tenant, SSE + `SIGTERM` exit `0`) · Playwright Desktop (`1480×960`) & Mobil (`390×844`) 0 erori consolă / 0 overflow / 0 trunchiere · audit `audit-gatekeeper` rulat final

### 2026-11-12 22:21 — Umbră astronomică Zi / Noapte în timp real pe Glob (Terminator Solar Live), vedere rapidă `Glob / Coridor` și iconițe Lună `🌙` pe orașele aflate în întuneric (`solarTerminator.ts`, `EuropeLiveMap.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Motor astronomic în timp real pentru Umbra Pământului / Terminatorul Solar (`src/utils/solarTerminator.ts`)**:
     - Calcul astronomic exact (NOAA / Jean Meeus: Data Iuliană, declinație solară, timp sideral Greenwich, punct subsolar și altitudinea Soarelui în grade la orice coordonată `[lat, lng]`, actualizat automat la fiecare `60s`).
     - Strat Leaflet `L.GridLayer` pe `<canvas>` cu interpolare biliniară în panoul `solarTerminatorShadePane` (`zIndex: 225`, deasupra hărții de bază și sub radarul meteo RainViewer, rute și camioane), care afișează trecerea naturală de la **Zi** → **orizont auriu de apus/răsărit** → **crepuscul civil (`-0.833°..-6°`)** → **crepuscul nautic (`-6°..-12°`)** → **crepuscul astronomic (`-12°..-18°`)** → **noapte astronomică**, împreună cu **curba aurie a terminatorului** și zenitul solar `☀️`.
  2. **Vedere pe tot Globul (`minZoom: 2` + buton `🌍 Glob / Coridor`) & Comutator `🌗` Zi/Noapte (`src/components/EuropeLiveMap.tsx`)**:
     - Extins zoom-ul hărții până la `minZoom: 2` (cu `worldCopyJump: true`) și adăugat butonul rapid **`🌍 Glob` / `Coridor`** + comutatorul **`🌗`** în bara de controale (aliniate pe un singur rând atât pe PC, cât și pe Mobil `390px`), cu afișare curată a rutelor pe glob fără suprapunerea etichetelor la `zoom <= 3`.
  3. **Iconițe Lună `🌙` / Lună cu nor `🌙☁️` în loc de Soare `☀️` acolo unde este deja noapte (`src/components/EuropeLiveMap.tsx`)**:
     - Orașele de pe hartă, din containerul semitransparent `Vreme pe Coridor` și din lista punctelor de rută folosesc `isNightAtCoords(lat, lng)` și afișează semilună `🌙` pentru `Senin` / `Parțial noros` imediat ce Soarele a coborât sub orizont în acel oraș.
- **Fișiere:** `src/utils/solarTerminator.ts`, `src/components/EuropeLiveMap.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live prin HMR pe `http://localhost:3645` și `https://macbook-pro-m5.tail27c775.ts.net:8443/`, fără push)
- **Build / Teste:** `tsc -b` OK · `vite build` OK (0 avertismente) · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual pe Glob, Coridor, Apus în Europa și Mobil (`390×844`)

### 2026-11-12 19:40 — Eliminare fals-pozitiv Railway `"Deploy Crashed!"` la `SIGTERM` + eliminare linie roșie `npm warn` și avertismente Railpack/Vite, salvat local fără push (`railway.json`, `server.mjs`, `.dockerignore`, `package.json`, `vite.config.ts`, `ExpiryCalendarField.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Rulare directă `node server.mjs` și Healthcheck `/api/health` pe Railway (`railway.json`)**:
     - Creat `railway.json` cu `"startCommand": "node server.mjs"` și `"healthcheckPath": "/api/health"`, eliminând wrapperul `npm run start` (`sh -c node server.mjs`) care la pornire scria pe `stderr` `npm warn config production Use '--omit=dev' instead.` (afișat cu roșu în Railway), iar la oprirea containerului vechi pentru mutarea volumului `/data` trata semnalul `SIGTERM` ca eroare (`npm error signal SIGTERM`), declanșând fals-pozitiv emailul `"Deploy Crashed!"`.
  2. **Oprire instantanee și curată (`exit 0` în `6ms`) la `SIGTERM` / `SIGINT` (`server.mjs`)**:
     - Adăugat gardă `isShuttingDown`, `server.closeIdleConnections()` și `server.closeAllConnections()` în `shutdown()`, astfel încât conexiunile HTTP `keep-alive` să fie închise pe loc, volumul `/data` să fie eliberat instant și procesul să iasă garantat cu cod `0` și `0 bytes` pe `stderr`.
  3. **Curățare completă avertismente Railpack & Vite Build (`.dockerignore`, `package.json`, `vite.config.ts`, `src/components/ExpiryCalendarField.tsx`)**:
     - Adăugat `.dockerignore` și `"packageManager": "npm@11.6.2"` + `"engines": { "node": ">=20.17.0" }` în `package.json` (eliminând avertismentele Railpack la build).
     - Aliniat importul static `temporal-polyfill` în `src/components/ExpiryCalendarField.tsx` și separat pachetele mari în chunk-uri dedicate (`vendor-react`, `vendor-three`, `vendor-leaflet`, `vendor-temporal`, `vendor-icons`) în `vite.config.ts`, obținând `npm run build` cu **0 avertismente**.
- **Fișiere:** `railway.json`, `server.mjs`, `.dockerignore`, `package.json`, `vite.config.ts`, `src/components/ExpiryCalendarField.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (modificări salvate **strict local, fără commit / fără push**, conform cerinței)
- **Build / Teste:** `tsc -b` OK · `vite build` OK (0 avertismente) · test `SIGTERM` cu `NPM_CONFIG_PRODUCTION=true` + socket `keep-alive` (`exit code 0` în `6ms`, `stderr: 0 bytes`) · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`)

### 2026-11-12 19:07 — Optimizare radicală a spațiului vertical DOAR pe Mobil (`< 640px`): eliminare texte explicative inutile, filtre grupate câte 2 pe rând și antete pe un singur rând, păstrând PC-ul 100% neschimbat (`FleetVinAndDossierModal.tsx`, `TmsOperationsView.tsx`, `OrdersAndTripsView.tsx`, `SmartGroupageView.tsx`, `TrailerSwapView.tsx`, `ClientOffersView.tsx`, `TodayView.tsx`, `UsersAdminView.tsx`, `App.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **`Flotă → Mașinile mele` pe Mobil (`< 640px`, `src/components/FleetVinAndDossierModal.tsx`)**:
     - Scos complet pe mobil (`hidden sm:block`) paragraful explicativ pe 4 rânduri (`Click pe Acte sau + Adaugă act...`) și eticheta `DEMO · ilustrații studio` care ocupau un rând separat.
     - Adunat pe **un singur rând** titlul `Mașinile mele`, contorul `47/47` și filtrul rapid `43 acte`.
     - Pus filtrele `⇅ Sortează: Implicit` și `Toate (47)` **câte 2 pe același rând** (`grid-cols-2`), iar `▤ Compact` + `Carduri / Listă` pe **un singur rând compact** (economisind peste `230px` de înălțime pe iPhone, astfel încât cardul primului camion și al doilea camion se văd direct fără scroll; pe PC `>= 640px` layoutul rămâne 100% identic).
  2. **Toate celelalte ecrane pe Mobil (`< 640px`) fără texte inutile și fără rânduri pierdute (`TmsOperationsView.tsx`, `OrdersAndTripsView.tsx`, `SmartGroupageView.tsx`, `TrailerSwapView.tsx`, `ClientOffersView.tsx`, `TodayView.tsx`, `UsersAdminView.tsx`, `App.tsx`)**:
     - **Șoferi, Clienți, Facturi (`TmsOperationsView.tsx`)**: eliminat descrierile lungi pe mobil (`hidden sm:block`), pus titlul + butonul `+ Șofer nou` / `+ Client nou` pe un singur rând și compactat cardurile KPI de jos câte 2 pe rând (`grid-cols-2`).
     - **Comenzi & curse (`OrdersAndTripsView.tsx`)**: eliminat pe mobil caseta dublată de titlu `Comenzi & curse` și pus butonul `+ Comandă` direct pe același rând cu căutarea; în wizardul de alocare, pus pașii pe un singur rând (`grid-cols-3`) și câmpurile câte 2 pe rând (`grid-cols-2`).
     - **Grupaje, Schimburi, Oferte, Operațional & Utilizatori**: eliminat textele descriptive de umplutură pe mobil, pus filtrele și cardurile de selecție câte 2 pe rând (`grid-cols-2`), cele 3 contoare din `Operațional` pe un singur rând (`grid-cols-3`), filtrele de rol din `Utilizatori` pe un singur rând (`grid-cols-5`) și ascuns rândurile standalone `DEMO` pe mobil.
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/TrailerSwapView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/TodayView.tsx`, `src/components/UsersAdminView.tsx`, `src/App.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live prin HMR pe `http://localhost:3645` și `https://macbook-pro-m5.tail27c775.ts.net:8443/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual pe Mobil (`390×844`) și Desktop (`1480×960` — 100% neschimbat)

### 2026-11-12 18:54 — Container meteo semitransparent (frosted-glass) pe hartă cu orașe, iconițe SVG, stare meteo și temperatură live când modul Meteo este activ (`EuropeLiveMap.tsx`, `accuWeatherCanvas.ts`, `index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Container semitransparent frosted-glass (`.tms-weather-hud-glass`) activat automat odată cu comutatorul Meteo (`showWeatherRadar`) (`src/components/EuropeLiveMap.tsx`, `src/index.css`)**:
     - Afișat direct pe hartă (atât în fereastra normală din `Control Center`, cât și în modul `Full Screen`), cu fundal bleumarin semitransparent (`rgba(12, 31, 61, 0.72)` → `rgba(9, 23, 46, 0.78)` + `backdrop-filter: blur(14px) saturate(165%)`) prin care se vede discret harta dedesubt, pe care apar **orașele**, **iconițele SVG meteo dedicate** (`Senin`, `Parțial noros`, `Noros`, `Ceață`, `Burniță / Ploaie`, `Ninsoare`, `Vânt`), **starea vremii** și **temperatura live (`°C`)**.
     - Pe **PC / Tabletă (`>= 640px`)**: panou pliabil în colțul dreapta-sus sub butoanele hărții (`Vreme pe Coridor` la vedere largă peste Europa cu hub-urile `Oradea`, `Cluj-Napoca`, `Budapesta`, `Viena`, `München`, `Köln`, `Rotterdam`, `Malmö`, `Stockholm`, și adaptare automată `Vreme în Zonă` la `zoom >= 6` cu orașele din zona vizibilă — ex. `Cluj-Napoca`, `Oradea`, `Szolnok`, `Szeged`, `Budapesta`, `București`). Click pe orice oraș centrează harta direct pe el; când modul Meteo este oprit, containerul se ascunde automat.
     - Pe **Mobil (`< 640px`)**: bandă orizontală compactă semitransparentă în partea de jos a hărții (`bottom-5`, deasupra barei de atribuire), cu iconiță + oraș + stare meteo + temperatură pe fiecare capsulă.
  2. **Etichete geografice regionale pe hartă la zoom apropiat (`src/utils/accuWeatherCanvas.ts`)**:
     - Activat `pillAnchor` + `minZoomForPill` pentru `Cluj-Napoca` (`zoom >= 6`) și `Szeged` (`zoom >= 7`), astfel încât la zoom pe România/Transilvania apare și pilula meteo direct pe poziția geografică a orașului.
- **Fișiere:** `src/components/EuropeLiveMap.tsx`, `src/utils/accuWeatherCanvas.ts`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live prin HMR pe `http://localhost:3645` și `https://macbook-pro-m5.tail27c775.ts.net:8443/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual pe Desktop (vedere largă & zoom pe Cluj/România, Dark & Light Mode) și Mobil (`390×844`)

### 2026-11-12 18:43 — Aliniere 1:1 pe aceeași nuanță Dark Navy a fundalului paginii (`#0b1e3b`) pentru Sidebar, Header, Header Bar-ul din Planificare și bara mobilă (`index.css`, `App.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Înlocuit albastrul cobalt deschis (`#173573` / `#132c60`) de pe **Sidebar** (`.tps-navy-sidebar`), **Header-ul de sus** (`.tps-navy-header` + `.tps-top-header` pe mobil), **Header Bar-ul din Planificare** (`.planning-toolbar-header`) și **bara mobilă fixă de jos** (`.tps-mobile-dock` + `.tps-mobile-dock::after`) cu **exact aceeași nuanță de bleumarin închis ca fundalul paginii** (`.tahoe-wallpaper`: `#0c2244` → `#0b1e3b` → `#09172e`) și borduri discrete `border-white/10`, obținând o suprafață unitară pe tot Modul Dark (nici neagră, nici albastru aprins).
- **Fișiere:** `src/index.css`, `src/App.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live prin HMR pe `http://localhost:3645` și `https://macbook-pro-m5.tail27c775.ts.net:8443/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual pe Desktop (`Control Center` & `Planificare`, `1480×960`) și Mobil (`390×844`)

### 2026-11-12 18:29 — Plăcuțe de înmatriculare DRPCIV 3D ultra-realiste din aluminiu ambutisat (`RO | BH 46 STS` pe Dark și `RO | BH 56 STS` pe Light) pe rezoluție Retina `2560×1440` (`LoginView.tsx`, `public/login/highway-*-desktop-*.webp`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Eliminat complet dreptunghiul alb plat lipit anterior peste bară și reconstruit ambele plăcuțe de înmatriculare pornind de la fotografiile master brute ridicate la rezoluție **`2560×1440` (`2x` QHD Retina)**:
    1. **Model 3D fizic DRPCIV România (`SR 13078` / `DIN 1451`) randat la `2080×480 px` (`4×` supersampling)**: suport negru mat din plastic ABS turnat în locașul barei Scania, ramă interioară ștanțată, bandă UE albastră cu cercul celor 12 stele aurii + **`RO`**, capace discrete de prindere și caractere embosate în relief din aluminiu cu umbră de ștanțare și reflexie metalică pe muchia superioară (**`BH 46 STS`** pe Modul Dark și **`BH 56 STS`** pe Modul Light).
    2. **Proiecție omografică 3D exactă pe curbura barei Scania + calibrare optică DSLR**: aliniere la sub-pixel pe cele 4 colțuri reale ale locașului din bară (inclusiv panta de perspectivă 3/4 de pe camionul de noapte), umbră fizică de contact sub buza superioară a barei, temperatură de culoare calibrată pe expunerea reală (argintiu-albăstrui de noapte `[162, 174, 200]` pe Dark vs aluminiu reflectorizant de zi `[222, 226, 231]` pe Light) și granulație identică senzorului foto.
  - Actualizat `src/components/LoginView.tsx` cu dimensiunile native `2560×1440` și cache-bust `?v=drpciv5` pe ambele teme.
- **Fișiere:** `src/components/LoginView.tsx`, `public/login/highway-dark-desktop-1x.webp`, `public/login/highway-dark-desktop-2x.webp`, `public/login/highway-light-desktop-1x.webp`, `public/login/highway-light-desktop-2x.webp`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live prin HMR pe `http://localhost:3645` și `https://macbook-pro-m5.tail27c775.ts.net:8443/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat la zoom 400% Retina și în ecran complet (`1260×950`) pe Dark & Light Mode

### 2026-11-12 18:18 — Readucere peisaj alpin vibrant cu munți înzăpeziți și pădure deasă de brazi pe Modul Deschis la Autentificare, păstrând 100% camionul Scania `BH 56 STS` (`LoginView.tsx`, `public/login/highway-light-desktop-*.webp`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Păstrat neschimbat camionul Scania R 500 Highline în unghi 3/4 din față (`SCANIA`, agregat `THERMO KING`, număr real de flotă **`RO | BH 56 STS`** și semiremorcă frigorifică **`<<< BLUE TRANS SPEDITION · INTERNATIONAL FRIGO & BI-TEMP LOGISTICS`**) și readus integral fundalul alpin inițial cu **pădure deasă de brazi verzi** pe ambele laturi ale autostrăzii, **munți stâncoși înzăpeziți** luminați de soare atât în stânga deasupra brazilor, cât și pe valea din dreapta, cer albastru limpede fără ceață lăptoasă și autostradă curată fără panouri metalice.
  - Calibrat `md:object-[36%_50%]` + dimensiuni intrinseci `width={1920} height={1080}` și cache-bust `?v=alpine4` în `src/components/LoginView.tsx`, astfel încât atât pe ferestre `4:3` (`1260×950`), cât și pe ecrane `16:9` (`1520×920`), brazii din stânga, vârfurile înzăpezite, cabina `BH 56 STS` și inscripția `BLUE TRANS SPEDITION` sunt 100% vizibile și neacoperite de cardul de autentificare.
- **Fișiere:** `src/components/LoginView.tsx`, `public/login/highway-light-desktop-1x.webp`, `public/login/highway-light-desktop-2x.webp`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live prin HMR pe `http://localhost:3645` și `https://macbook-pro-m5.tail27c775.ts.net:8443/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual la `1260×950` și `1520×920`

### 2026-11-12 18:05 — Eliminare 100% linii canvas sintetice și ploaie falsă pe orașe cu `0.0 mm` precipitații + verificare încrucișată meteo live (`accuWeatherCanvas.ts`, `EuropeLiveMap.tsx`, `planningRouteSync.ts`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminare completă a liniilor diagonale și picăturilor desenate pe `<canvas>` (`src/utils/accuWeatherCanvas.ts`, `src/components/EuropeLiveMap.tsx`)**:
     - Scos complet `startAccuWeatherCanvasAnimation` și elementele `<canvas>` suprapuse peste hartă care desenau 84 de dungi diagonale albastru-alb peste toată Europa (inclusiv peste țări uscate precum Germania, Olanda, Polonia și Marea Britanie) și păreau ploaie artificială permanentă.
     - Pe hartă rămâne **exclusiv** stratul radar Doppler real de la **RainViewer** (`https://api.rainviewer.com/public/weather-maps.json`), care este 100% transparent peste zonele uscate și afișează ecouri radar doar acolo unde radarele meteorologice naționale detectează efectiv precipitații în timp real.
  2. **Regulă meteorologică strictă pe cantitatea reală măsurată (`precipitation / rain / showers / snowfall > 0`) (`src/utils/accuWeatherCanvas.ts`)**:
     - Corectat `mapWmoCodeToWeather` + `fetchLiveEuropeanWeather` (cu `rain`, `showers`, `snowfall` și `cloud_cover` din `api.open-meteo.com`) astfel încât niciun oraș să nu mai fie afișat cu `Ploaie` / `Burniță` când precipitațiile reale măsurate în acel moment sunt `0.0 mm` (ex. `Viena`, `München`, `Stuttgart`, `Bratislava` aveau cod sinoptic rezidual `WMO 61`, dar `precipitation: 0 mm` și `MET Norway: cloudy, 0 mm` — acum afișează corect `Noros`).
     - Acolo unde plouă cu adevărat acum (verificat încrucișat pe `Open-Meteo` + `MET Norway ECMWF` + `RainViewer`: ex. `Oradea` `0.2 mm`, `Szeged` `0.5 mm`, `Stockholm` `0.1 mm`, `Göteborg` `0.3 mm`, `Milano` `0.3 mm`), eticheta afișează precipitația reală împreună cu milimetrii măsurați (`Burniță (0.2 mm)`).
  3. **Eliminare completă a valorilor statice de tip `'rain'` / `'snow'` din `CORRIDOR_ROUTES` și din lista de puncte de rută (`src/utils/planningRouteSync.ts`, `src/components/EuropeLiveMap.tsx`)**.
- **Fișiere:** `src/utils/accuWeatherCanvas.ts`, `src/components/EuropeLiveMap.tsx`, `src/utils/planningRouteSync.ts`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live prin HMR pe `http://localhost:3645` și `https://macbook-pro-m5.tail27c775.ts.net:8443/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat încrucișat live cu `api.open-meteo.com`, `api.met.no` și `api.rainviewer.com`

### 2026-11-12 17:54 — Aerisire și reorganizare completă a zonei de sus din Planificare + mutare control perete despărțitor Bi-Temp exclusiv în fereastra de detaliu a cursei/remorcii (`Planning7DaysView.tsx`, `index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminare buton `Bi-Temp 13.6m (...)` și sertar global din ecranul principal de Planificare (`src/components/Planning7DaysView.tsx`)**:
     - Scos complet din headerul calendarului butonul `Bi-Temp 13.6m (BH 67 STS)`, sertarul global `showBiTempInspector` și pilula lungă de instrucțiuni (`Ordinea comenzilor pe zile · Click pt. Creare Rapidă · Drag & Drop cu confirmare`) care aglomerau partea de sus a paginii și forțau împărțirea pe două rânduri pe rezoluții medii.
  2. **Header ordonat pe un singur rând pe PC (`61px`) și compact pe 2 rânduri curate pe Mobil (`src/components/Planning7DaysView.tsx`, `src/index.css`)**:
     - **Stânga:** titlul lunii (`NOIEMBRIE 2026`) + selectorul de săptămână (`< 9 – 15 Noi 2026 >`) așezat firesc lângă lună (și buton `Săpt. curentă` doar când ești pe altă săptămână); pe mobil (`< 640px`), butonul `+ Cursă` stă aliniat pe același prim rând în dreapta.
     - **Dreapta:** filtrul segmentat `Toate / Active / Trecute` + butonul principal `+ Cursă nouă`.
     - Înlocuit gradientul mov-albastru încărcat cu bara `.planning-toolbar-header` în nuanță Marine Navy pe Dark Mode și alb/slate curat pe Light Mode, plus antet compact pe 2 linii (`LUN 9` + tonaj/LDM) pentru coloanele celor 7 zile.
  3. **Mutare reglaj perete despărțitor Bi-Temp (`Zona 1 / Zona 2`) exclusiv în fereastra de detaliu a cursei/remorcii (`selectedCardDetail`)**:
     - Adăugat panoul pliabil la cerere (`<details class="planning-bitemp-disclosure">`) în secțiunea `TRASEUL COMPLET AL CURSEI & HARTA RUTIERĂ LIVE` a ferestrei modale de detaliu cursă/remorcă, cu slider nativ `.bitemp-range-slider` (`accent-color` + fallback `@supports not`) și sumar LDM pe segmente pentru remorca respectivă.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live prin HMR pe `http://localhost:3645` și `https://macbook-pro-m5.tail27c775.ts.net:8443/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual pe Desktop (`1480×960` și `1280×900`), Mobil (`390×844`) și în fereastra de detaliu cursă

### 2026-11-12 17:41 — Încadrare 3/4 din față complet vizibilă pe Modul Deschis + numere reale de flotă Bihor (`BH 56 STS` / `BH 46 STS`) pe ambele teme de Autentificare (`LoginView.tsx`, `public/login/highway-light-desktop-*.webp`, `public/login/highway-dark-desktop-*.webp`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Regenerată fotografia de zi (**Modul Deschis**) pe același unghi 3/4 din față ca pe **Modul Închis** (cu toată grila frontală `SCANIA`, ambele faruri, agregatul `THERMO KING` și întreaga semiremorcă `<<< BLUE TRANS SPEDITION · INTERNATIONAL FRIGO & BI-TEMP LOGISTICS` vizibile complet chiar și pe ferestre mai înguste `1260×950`) și număr real din flota Blue Trans cu `BH`: **`RO | BH 56 STS`** pe Modul Deschis și **`RO | BH 46 STS`** pe Modul Închis.
  - Calibrat `object-position` în `src/components/LoginView.tsx` (`md:object-[46%_50%]` pe Light și `md:object-[55%_52%]` pe Dark) ca nici partea din față a cabinei și nici inscripția de pe remorcă să nu fie tăiate pe nicio rezoluție desktop.
- **Fișiere:** `src/components/LoginView.tsx`, `public/login/highway-light-desktop-1x.webp`, `public/login/highway-light-desktop-2x.webp`, `public/login/highway-dark-desktop-1x.webp`, `public/login/highway-dark-desktop-2x.webp`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live pe `http://localhost:3645` și `https://macbook-pro-m5.tail27c775.ts.net:8443/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual la `1260×950` și `1520×920` pe Light și Dark Mode

### 2026-11-12 17:32 — Sidebar, Header și bara mobilă de jos trecute pe Navy Blue autentic (`#173573` → `#132c60`), eliminând nuanța neagră `#080d1a` (`App.tsx`, `index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Înlocuit fundalul aproape negru (`bg-[#080d1a]/95` / `#060913`) de pe **Sidebar-ul stâng** (`<aside>`), **Header-ul superior** (`<header>` în aplicația principală și în Portal Șoferi) și **bara mobilă fixă de jos** (`.tps-mobile-dock` + `.tps-mobile-dock::after`) cu o nuanță autentică de **Navy Blue corporativ** (`.tps-navy-sidebar` și `.tps-navy-header`: `#173573` → `#132c60` → `#0f2450`, borduri discrete `sky-300/20` și card de profil în ton bleumarin), păstrând 100% intactă varianta albă pe **Modul Deschis (`[data-theme="light"]`)**.
- **Fișiere:** `src/App.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live prin HMR pe `http://localhost:3645` și `https://macbook-pro-m5.tail27c775.ts.net:8443/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual pe Desktop (`1480×960`) și Mobil (`390×844`)

### 2026-11-12 17:22 — Fundal foto realist de autostradă (Noapte pe Modul Dark / Zi pe Modul Deschis) pe ecranul de Autentificare, cu camioane inscripționate `BLUE TRANS SPEDITION` ca în simularea 3D (`LoginView.tsx`, `index.css`, `public/login/*.webp`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Scene fotografice comerciale realiste de autostradă europeană pentru Dark Mode și Light Mode (`public/login/*.webp`)**:
     - **Modul Dark (Noapte / Blue-Hour Autobahn)**: cap tractor Scania NextGen albastru metalizat (`B 500 BTS`) + agregat `THERMO KING` + semiremorcă frigorifică albă inscripționată clar **`BLUE TRANS SPEDITION · INTERNATIONAL FRIGO & BI-TEMP LOGISTICS`** (identic cu simularea 3D din `TruckShowroom3D.tsx`) pe autostrada udă iluminată noaptea, plus variantă dedicată de mobil (`9:16`) cu camionul `BLUE TRANS SPEDITION` pe viaductul iluminat (`Linz / Vienna`).
     - **Modul Deschis (Zi / Autostradă Alpină însorită)**: cap tractor Scania Highline albastru metalizat + semiremorcă frigorifică albă inscripționată **`/// BLUE TRANS SPEDITION · INTERNATIONAL FRIGO & BI-TEMP LOGISTICS`** în plină zi pe autostrada alpină (`A1 / A2`), plus variantă dedicată de mobil (`9:16`) cu viaductul montan însorit.
     - Livrate ca seturi responsive `.webp` (`1x` și `2x`, `91–233 KB`) prin `<picture>` nativ cu `fetchPriority="high"` pe tema activă și `fetchPriority="low"` + `loading="lazy"` pe tema inactivă pentru comutare instantanee fără flicker.
  2. **Încadrare dedicată PC + Mobil + uniformizare autofill în cardul glass (`src/components/LoginView.tsx`, `src/index.css`)**:
     - Pe **PC (`>= 768px`)**, cardul frosted-glass de **Autentificare** este poziționat elegant pe dreapta, lăsând camionul și inscripția **`BLUE TRANS SPEDITION`** 100% vizibile și neacoperite în jumătatea stângă.
     - Pe **Mobil (`< 768px`)**, cardul este ancorat ergonomic în jumătatea inferioară, lăsând camionul **`BLUE TRANS SPEDITION`** de pe viaduct 100% vizibil deasupra cardului.
     - Uniformizat stilul `input:-webkit-autofill` în `.login-auth-glass` pentru Dark Mode și Light Mode.
- **Fișiere:** `src/components/LoginView.tsx`, `src/index.css`, `public/login/highway-dark-desktop-1x.webp`, `public/login/highway-dark-desktop-2x.webp`, `public/login/highway-dark-mobile-1x.webp`, `public/login/highway-dark-mobile-2x.webp`, `public/login/highway-light-desktop-1x.webp`, `public/login/highway-light-desktop-2x.webp`, `public/login/highway-light-mobile-1x.webp`, `public/login/highway-light-mobile-2x.webp`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live prin HMR pe `https://macbook-pro-m5.tail27c775.ts.net:8443/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual pe Desktop (`1480×920`) și Mobil (`390×844`) în Dark Mode și Light Mode

### 2026-11-12 17:08 — Eliminare fundal alb de la camioane, semiremorci și utilitare în Dark Mode + decupaje de studio transparente `.webp` și fundal showroom întunecat (`FleetVinAndDossierModal.tsx`, `index.css`, `public/fleet/*.webp`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Decupare transparentă 1:1 a tuturor celor 17 fotografii de studio din flotă (`public/fleet/*.webp`)**:
     - Generate decupaje `.webp` cu canal alpha curat (prin `VNGenerateForegroundInstanceMaskRequest` pe rezoluția nativă `1200×896`) pentru toate cele 17 modele din `public/fleet/` (capete tractor Scania & Volvo în toate culorile OEM, semiremorci frigorifice Schmitz Cargobull & Krone albe/albastre, Mercedes Sprinter Frigo și autoturisme Dacia Logan / Mercedes C250), eliminând 100% peretele și podeaua albă din JPEG-urile originale și păstrând alinierea exactă la pixel a inscripționărilor `BLUE TRANS SPEDITION` și `SCANDEXPRES` (`TrailerPhotoWithLivery`), reducând totodată dimensiunea totală a imaginilor de ~6 ori (`~8.7 MB` → `~1.4 MB`).
  2. **Fundal showroom întunecat (`.fleet-studio-thumb` + `.fleet-studio-cutout`) pe carduri și în fereastra Dosar (`Poză`)**:
     - Eliminat `style={{ backgroundColor: '#ffffff' }}` de pe miniaturile cardurilor din **Flotă → Mașinile mele → Carduri** și `bg-white` din `TrailerPhotoWithLivery` (`mode="dossier"`) + `VehicleStudioRender` (`src/components/FleetVinAndDossierModal.tsx`).
     - Adăugat în `src/index.css` clasa `.fleet-studio-thumb` (gradient radial de showroom bleumarin întunecat în Dark Mode și studio luminos curat în `[data-theme="light"]`), izolare de blending (`isolation: isolate`) pentru logo-urile aplicate în perspectivă pe semiremorci și umbră de contact sub roți (`filter: drop-shadow(...)` pe `.fleet-studio-cutout`).
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`, `src/index.css`, `public/fleet/*.webp` (17 fișiere noi), `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live prin HMR pe `https://macbook-pro-m5.tail27c775.ts.net:8443/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual pe Mobil (`390×844`) și Desktop (`1480×1080`) în Dark Mode și Light Mode (camioane + semiremorci + vedere `Poză` din dosar, `brokenImages = []`)

### 2026-11-12 16:45 — Toate barele de taburi de sus afișate integral pe un singur rând pe mobil (`< 640px`), fără scroll orizontal și fără trunchiere, cu păstrarea 100% intactă a variantei de PC (`FleetVinAndDossierModal.tsx`, `TmsOperationsView.tsx`, `App.tsx`, `Planning7DaysView.tsx`, `OrdersAndTripsView.tsx`, `SmartGroupageView.tsx`, `CmrAndInvoiceModal.tsx`, `UsersAdminView.tsx`, `DemoBadge.tsx`, `index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Dosarul tehnic al camionului & semiremorcii (`VehicleDossierModal` în `src/components/FleetVinAndDossierModal.tsx`)**:
     - Transformarea barei de sus cu cele 4 taburi pe mobil (`< 640px`) într-un singur rând fix (`grid-cols-4` / `grid-cols-3` pentru utilitare singulare) cu iconiță + etichetă completă fără trunchiere (**`Tractor`** · **`Remorcă`** · **`Ansamblu`** · **`Editare`**), întrucât numerele de înmatriculare (`IF 96 STS + Semiremorcă BH 75 STS`) sunt deja afișate chiar deasupra în titlul ferestrei; pe `sm:` (`>= 640px`, PC/tabletă) rămân neschimbate etichetele complete (`Cap tractor (...)`, `Semiremorcă (...)`, `Ansamblu, anvelope & acte`, `Editează VIN & date`).
     - Adaptat pe un singur rând (`grid-cols-2`) și comutatorul `Tractor / Remorcă` din tabul de editare polițe.
  2. **Toate celelalte bare de taburi superioare din aplicație pe mobil (`< 640px`)**:
     - **Flotă (`src/components/TmsOperationsView.tsx` + `src/components/DemoBadge.tsx`)**: toate cele 4 secțiuni (**`Flotă`** · **`Șoferi`** · **`Clienți`** · **`Facturi`**) încap integral pe un singur rând (`grid-cols-4`, `overflowPx = 0`).
     - **Planificare & Comenzi (`src/App.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/SmartGroupageView.tsx`)**: cele 4 sub-taburi din Planificare (**`Calendar`** · **`Grupaje`** · **`Schimburi`** · **`Oferte`**), bara celor 7 zile ale săptămânii (**`LUN`..`DUM`** pe `grid-cols-7`), filtrul `Toate / Active / Trecute`, sub-taburile `Comenzi & curse / Vedere șofer`, filtrele `Toate / În tranzit / Finalizate` și filtrele de grupaj încap 100% pe un singur rând fără scroll orizontal.
     - **Fereastra CMR / Factură (`src/components/CmrAndInvoiceModal.tsx`) & Utilizatori (`src/components/UsersAdminView.tsx`)**: taburile `CMR / Factură` + butonul `PDF` + `✕` și taburile `Utilizatori / Portal Șoferi` încap complet pe un singur rând pe ecrane de `360px`–`430px`.
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`, `src/components/TmsOperationsView.tsx`, `src/App.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/CmrAndInvoiceModal.tsx`, `src/components/UsersAdminView.tsx`, `src/components/DemoBadge.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (activ live prin HMR pe `https://macbook-pro-m5.tail27c775.ts.net:8443/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat în Chrome la `390×844`, `360×800` și `1480×1080` (`overflowPx = 0`, `singleRow = true`, `truncatedSpans = []` pe toate barele de taburi)

### 2026-11-12 15:49 — Fix ascultare IPv4 (`0.0.0.0:3645`) + `allowedHosts: true` pentru acces de pe iPhone prin Wi-Fi / `.local` / Tailscale (`vite.config.ts`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Schimbat `server.host` din `true` (care pe macOS deschidea socket `IPv6`) în `'0.0.0.0'` (socket `IPv4` pur `*:3645`) și adăugat `server.allowedHosts: true` în `vite.config.ts`, permițând accesul de pe iPhone atât prin IP local (`http://192.168.2.57:3645` / `http://MacBook-Pro-M5.local:3645`), cât și direct prin Tailscale (`http://100.79.113.57:3645` / `http://macbook-pro-m5:3645`).
- **Fișiere:** `vite.config.ts`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (server repornit pe IPv4 `0.0.0.0:3645`)
- **Build / Teste:** `lsof` confirmat `IPv4 TCP *:3645 (LISTEN)` · `HTTP 200` pe LAN și Tailscale

### 2026-11-12 15:36 — Aliniere geografică 1:1 (eroare 0 px) a orașelor meteo și a punctelor de rută în Full Screen și la orice nivel de zoom (`accuWeatherCanvas.ts`, `EuropeLiveMap.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminare completă a offset-urilor în grade (`badgeCoords`) și ancorare 100% pe coordonatele reale `[lat, lng]` (`src/utils/accuWeatherCanvas.ts`, `src/components/EuropeLiveMap.tsx`)**:
     - Eliminat `badgeCoords` care deplasa artificial bulinele meteo în alte țări la deschiderea în **Full Screen** / zoom (`Rotterdam` în Anglia, `Köln` în Franța, `Viena` în Polonia, `Oradea` spre Ucraina/Moldova, `Malmö` în vestul Danemarcei).
     - Fiecare stație meteo este acum plasată prin `L.marker([st.lat, st.lng])` exact în centrul geografic al orașului (`Oradea`, `Viena`, `Köln`, `Rotterdam`, `Malmö`, `Stockholm`, plus hub-urile secundare `Berlin`, `Varșovia`, `Göteborg`, `Milano`, `București`, `Budapesta`, `München`, `Frankfurt`, `Hamburg` la zoom apropiat), cu un punct luminos de ancorare de `7px` chiar pe oraș (`0.0 px` abatere față de proiecția OpenStreetMap) și tijă scurtă în pixeli de ecran (`pillAnchor` cu protecție la marginile ecranului pe mobil).
  2. **Centrare matematică exactă pe `cp.coords` pentru punctele de control de pe rută (`custom-cp-dot`) + re-încadrare automată în Full Screen (`src/components/EuropeLiveMap.tsx`)**:
     - Centrat cercul de `10px × 10px` al fiecărui oraș de pe rută la `left: -5px; top: -5px` pe `cp.coords` (cu eticheta orașului poziționată separat dedesubt), eliminând deviația verticală de `~8.5px` produsă anterior de `translate(-50%, -50%)` pe containerul combinat.
     - Adăugat `fitCurrentScopeBounds()` responsiv (PC + Mobil) după `map.invalidateSize()` la intrarea/ieșirea din **Full Screen** și activat `scrollWheelZoom` / `doubleClickZoom` exclusiv în **Full Screen**.
- **Fișiere:** `src/utils/accuWeatherCanvas.ts`, `src/components/EuropeLiveMap.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (verificat local; activ imediat și pe link-ul local Wi-Fi `http://192.168.2.57:3645/`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat în Chrome Desktop Full Screen, Zoom in și Mobil Full Screen (`cpDotDeltaPx = 0` pe toate orașele)

### 2026-11-12 15:18 — Activare acces local din rețeaua Wi-Fi pentru testare directă de pe telefon (`vite.config.ts`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Adăugat `server.host: true` în `vite.config.ts` și repornit serverul local pe portul `3645` cu expunere în rețeaua LAN (`http://192.168.2.57:3645/`), astfel încât aplicația poate fi deschisă direct de pe telefon pe același Wi-Fi înainte de push.
- **Fișiere:** `vite.config.ts`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (verificat local)
- **Build / Teste:** `http://192.168.2.57:3645/` activ și accesibil în LAN

### 2026-11-12 15:16 — Vizibilitate și contrast ridicat pe etichetele de status ale cardurilor din Planificare (`✓ TRECUTĂ`, `● ACTIVĂ`, `◷ PLAN`) în Light Mode și Dark Mode (`Planning7DaysView.tsx`, `index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Înlocuit clasele inline `bg-emerald-950/55 text-emerald-200`, `bg-amber-950/55 text-amber-200`, `bg-sky-950/55 text-sky-100` (care în Light Mode produceau un fundal gri-închis tulbure combinat cu text verde/albastru închis, cu contrast slab ~`1.4:1`) cu clasa dedicată **`.planning-status-badge`** (`data-status="active" | "planned" | "past"`).
  - Mărit dimensiunea textului de la `8.5px` la `9.5px`, eliminat estomparea `opacity-80` de pe cardurile trecute și setat palete opace de contrast înalt (`> 7.3:1` WCAG AAA atât în Light Mode, cât și în Dark Mode, plus fallback `@media (forced-colors: active)`):
    - **`● Activă`**: `#e0f2fe` fundal + `#0c4a6e` text + `#38bdf8` contur în Light Mode (`rgba(7,37,64,0.90)` + `#e0f2fe` în Dark Mode).
    - **`◷ Plan`**: `#fef3c7` fundal + `#78350f` text + `#f59e0b` contur în Light Mode (`rgba(69,26,3,0.88)` + `#fef3c7` în Dark Mode).
    - **`✓ Trecută`**: `#dcfce7` fundal + `#065f46` text + `#34d399` contur în Light Mode (`rgba(6,78,59,0.90)` + `#d1fae5` în Dark Mode).
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (verificat local; pregătit pentru commit & push la confirmare)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat în Chrome pe Light Mode și Dark Mode (`verify_status_badges_light.png`, `verify_status_badges_dark.png`)

### 2026-11-12 15:11 — Popup nativ în aplicație de confirmare la mutarea comenzilor și planificare bazată pe ordinea comenzilor pe zi, fără restricție de oră (`Planning7DaysView.tsx`, `romaniaTime.ts`, `planningRouteSync.ts`, `OrdersAndTripsView.tsx`, `index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Planificare după zi + ordinea comenzilor (`Ordinea #1..#11`), fără blocare pe ore (`src/utils/romaniaTime.ts`, `src/utils/planningRouteSync.ts`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`)**:
     - Eliminat blocarea pe oră pe ziua curentă (**`AZI`**) și pe toate zilele următoare: toate pozițiile **`Ordinea #1`..`Ordinea #11`** de pe **`AZI`** rămân 100% deschise indiferent de ora ceasului (inclusiv poziția `#1` din capul coloanei `AZI`).
     - Înlocuit etichetele orare (`Ora 08:00`, `Ora / Rând calendar`, `oră trecută`) cu **`Ordinea #1`..`Ordinea #11`** în grila de 7 zile, în lista de mobil, în fereastra **Cursă nouă / Creare rapidă**, în **Detalii Cursă**, în **Comenzi & curse** și pe etichetele scurte din **Control Center** (`VIN · #1`).
  2. **Popup în aplicație (`<dialog class="tps-confirm-dialog">`) la fiecare mutare sau reordonare de comandă (`src/components/Planning7DaysView.tsx`, `src/index.css`)**:
     - La tragerea (Drag & Drop) unui card pe orice celulă sau peste alt card (inclusiv schimb de ordine `#1 ↔ #2` în aceeași zi, mutare pe **`AZI`** sau pe altă zi), precum și la schimbarea zilei/ordinii din fereastra de detalii, se deschide fereastra modală din aplicație **`Ești sigur că vrei să muți această comandă?`** cu sumarul comenzii, comparația **`Poziție actuală` → `Noua poziție`** și butoanele **`Nu, păstrează`** / **`Da, mută comanda`**.
     - Implementat cu `<dialog>` nativ deschis prin `showModal()`, `closedby="any"` + fallback `pointerdown`/`pointerup` pe coordonate și izolare de scroll prin `overscroll-behavior: contain` pe `dialog:modal` și `overflow: hidden; overscroll-behavior: contain` pe `dialog::backdrop` (0 apeluri `window.confirm()` / `alert()`).
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/utils/romaniaTime.ts`, `src/utils/planningRouteSync.ts`, `src/components/OrdersAndTripsView.tsx`, `src/index.css`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (verificat local; pregătit pentru commit & push la confirmare)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat interactiv în Chrome pe Light Mode, Dark Mode și Mobil (`verify_move_confirm_popup_light.png`, `verify_move_confirm_popup_dark.png`, `verify_move_confirmed_result.png`, `verify_move_swap_popup_light.png`)

### 2026-11-12 14:46 — Bară de jos mobilă ancorată 100% fix (fără fundal vizibil dedesubt la scroll), adăugare „Flotă” + buton compact „•••” și optimizări de confort pe mobil (`App.tsx`, `index.css`, `Planning7DaysView.tsx`, `OrdersAndTripsView.tsx`, `TmsOperationsView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **„Flotă” direct în bara de jos + înlocuire „Mai mult / Meniu” cu buton icon-only `•••` (`src/App.tsx`)**:
     - Toate cele 5 secțiuni operaționale principale (**`Hartă`**, **`Plan`**, **`Operațional`** cu badge live, **`Comenzi`**, **`Flotă`**) sunt acum afișate direct pe bara de jos pe mobil (fără trunchiere pe `360px–430px`), iar textul `Mai mult` / `Meniu` a fost eliminat și înlocuit cu butonul compact cu trei puncte **`•••`** (`aria-label="Meniu opțiuni secundare"`), care deschide sertarul secundar (`Utilizatori`, `Jurnal Audit Operațional` și cardul contului activ + versiune).
  2. **Bară de jos ancorată etanș la bază (`bottom: 0; left: 0; right: 0;`) — zero fundal scrollat dedesubt (`src/App.tsx`, `src/index.css`)**:
     - Eliminat spațiul plutitor `bottom-3 rounded-full` prin care se vedeau cardurile scrollate sub bară; ancorat `.tps-mobile-dock` pe toată lățimea la `bottom: 0` cu suprafață opacă `98%+`, padding `env(safe-area-inset-bottom)` și scut `::after` sub `top: 100%` pentru tranzițiile barei browserului mobil și overscroll.
     - Înlocuit `overflow-x: hidden` pe `html, body` cu **`overflow-x: clip`** și setat `background-attachment: scroll` + `transform: translateZ(0)` pe `< 1024px`, rezolvând comportamentul nativ `sticky` / `fixed` în timpul scrollului pe iOS Safari și Chrome Android.
  3. **Optimizări suplimentare de confort pe mobil (`< 1024px`, 0 modificări pe PC)**:
     - În **Planificare** pe mobil (`Planning7DaysView.tsx`), intervalele orare trecute fără curse sunt grupate automat într-o linie compactă pliabilă (`N intervale trecute fără curse · Afișează`), aducând cursele active și `+ Creare rapidă` imediat în partea de sus a ecranului.
     - La schimbarea tabului se sare instantaneu la `top: 0` (iar re-apăsarea tabului deja activ derulează lin înapoi sus), `touch-action: manipulation` elimină întârzierea la atingere, `scroll-snap-type: x proximity` fluidizează filtrele orizontale, iar `@supports (-webkit-touch-callout: none)` previne auto-zoom-ul nedorit pe iOS la atingerea câmpurilor de căutare.
- **Fișiere:** `src/App.tsx`, `src/index.css`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/TmsOperationsView.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (verificat local; pregătit pentru commit & push la confirmare)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat în Chrome pe Mobil (`390×844` & `360×800`, Light/Dark, `gapBelowDockPx: 0`, `truncated: false`, `offenders: []`) și Desktop (`1480×1080` neschimbat)

### 2026-11-12 09:49 — Vreme 100% reală în timp real (Open-Meteo + RainViewer) și eliminare completă încetinire browser (< 0.2ms/cadru) (`accuWeatherCanvas.ts`, `EuropeLiveMap.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **100% Vreme Reală Live pe Hartă și pe Etapele Curselor (`src/utils/accuWeatherCanvas.ts`, `src/components/EuropeLiveMap.tsx`)**:
     - Eliminat complet toate fronturile ciclonice simulate (`SYNOPTIC_FRONTS`), dârele false de ploaie/ninsoare și pastilele meteo hardcodate (`+7°C · Ploaie`, `+8°C · Averse`, `+4°C · 42 km/h`, `+1°C · Ninsoare`).
     - Conectat fluxul meteo real **Open-Meteo API** (`api.open-meteo.com/v1/forecast`, 24 de hub-uri rutiere europene într-un singur apel batch cu cache de 10 minute) + radarul real **RainViewer** (`api.rainviewer.com/public/weather-maps.json`), astfel încât harta afișează precipitații **exclusiv** acolo unde plouă sau ninge în realitate în acel moment în Europa.
     - Pastilele meteo de pe hartă (`Oradea`, `Viena`, `Köln`, `Rotterdam`, `Malmö`, `Stockholm`) și toate etapele curselor (`resolveLiveCheckpointWeather`) afișează temperatura reală la 2m, codul meteo WMO real (`Senin`, `Parțial noros`, `Noros`, `Ceață`, `Burniță`, `Ploaie`, `Ninsoare`) și viteza/direcția reală a vântului la 10m.
  2. **Optimizare extremă CPU/GPU (~98% reducere consum — zero alerte de încetinire browser)**:
     - Înlocuit cele 7 straturi simultane `L.tileLayer` și timerul de opacitate la `0.95s` cu **1 singur strat** `L.tileLayer` pe cadrul curent RainViewer (actualizat la 5 minute).
     - Eliminat toate apelurile `map.latLngToContainerPoint()`, `getBoundingClientRect()` și `createLinearGradient` / `createRadialGradient` din bucla `requestAnimationFrame`: câmpul real de vânt Open-Meteo este pre-proiectat într-o grilă ecran `16×10` (`Float32Array`) doar la `ResizeObserver` / `moveend` / `zoomend`, iar toți curenții de vânt se desenează în doar **3 apeluri batch `ctx.stroke()`** la `24 fps` (`dpr = 1`, durată de desenare măsurată `0.1ms/cadru`, `0` Long Tasks `> 50ms`), cu pauză automată în timpul tragerii hărții și când harta iese din ecran (`IntersectionObserver` + `contain: layout style paint`).
- **Fișiere:** `src/utils/accuWeatherCanvas.ts`, `src/components/EuropeLiveMap.tsx`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (modificări locale verificate; fără alte modificări în afara vremii)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat în Chrome (`lastFrameDrawMs: 0.1ms`, `longTasksOver50ms: []`, `0` erori runtime, `verify_real_weather_light.png`, `verify_real_weather_dark.png`)

### 2026-11-11 18:50 — Hartă panoramică pe rând complet cu cele 2 carduri dedesubt + optimizare completă pentru mobil fără regresii pe PC (`EuropeLiveMap.tsx`, `App.tsx`, `OrdersAndTripsView.tsx`, `FleetVinAndDossierModal.tsx`, `i18n.tsx`, `index.css`, `index.html`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Layout Hartă pe Rândul 1 + Celelalte 2 Carduri sub Hartă (`src/components/EuropeLiveMap.tsx`)**: harta live ocupă acum 100% din lățimea containerului pe un rând propriu (`lg:h-[500px]`), iar cele două carduri (`Active / Trecute` — `lg:col-span-5` și detaliile/etapele cursei `TR-4821` — `lg:col-span-7`) sunt așezate curat unul lângă altul dedesubt pe PC și stivuite vertical pe mobil.
  2. **Optimizare completă pentru Mobil (`360px–430px`) cu 0 modificări pe PC (`>= 1024px`)**:
     - **Header mobil fără suprapuneri (`App.tsx`, `i18n.tsx`, `index.css`)**: eliminat coliziunea dintre sigla `BLUE TRANS SPEDITION` și ceasul/data din `<header>` pe ecrane înguste (`60px` spațiu liber la `390px`, `30px` la `360px`), cu suport `viewport-fit=cover` și `env(safe-area-inset-top)`.
     - **Dock plutitor mobil echilibrat (`App.tsx`, `index.css`)**: eliminat depășirea marginii drepte pe butonul `Mai mult` (`5` butoane egale `flex-1 min-w-0 min-h-[46px]` cu `env(safe-area-inset-bottom)` și `0` elemente ieșite din ecran).
     - **Controale hartă & Full Screen `100dvh` (`EuropeLiveMap.tsx`)**: păstrat toate cele 4 butoane (`🌧️💨`, `+`, `−`, `Full Screen`) pe un singur rând pe mobil fără frângerea textului pe 2 linii.
     - **Carduri mobile în `Comenzi & curse` și `Flotă` (`OrdersAndTripsView.tsx`, `FleetVinAndDossierModal.tsx`)**: adăugat vizualizare tip card nativ pe mobil (`md:hidden`) în **Comenzi & curse** (păstrând tabelul desktop `hidden md:block` neschimbat), stivuit fotografia de studio a camionului pe mobil (`< 640px`) și făcut vizibilă iconița de căutare în Light Mode.
- **Fișiere:** `index.html`, `src/App.tsx`, `src/components/EuropeLiveMap.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/i18n/i18n.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (commit & push pe GitHub / Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat pe Desktop (`1480×1080` Light/Dark) și Mobil (`390×844` & `360×800`, `offenders: []`, `0` erori runtime)

### 2026-11-11 18:37 — Animație meteo live stil AccuWeather / Windy (radar Doppler ploi, curenți de vânt animați 60fps și precipitații) pe harta din Control Center (`accuWeatherCanvas.ts`, `EuropeLiveMap.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Radar Doppler live multi-cadru (`attachLiveRainViewerRadar` în `src/utils/accuWeatherCanvas.ts`)**: conectat fluxul public RainViewer (`api.rainviewer.com/public/weather-maps.json`) pe un pane Leaflet dedicat (`zIndex: 245`, sub traseele și pinii camioanelor), rulând în buclă cadrele reale de precipitații Doppler peste toată Europa.
  2. **Overlay `<canvas>` geografic High-DPI la 60fps (`startAccuWeatherCanvasAnimation` în `src/utils/accuWeatherCanvas.ts` + `src/components/EuropeLiveMap.tsx`)**: înlocuit vechile cercuri statice `L.circle` cu animație continuă sincronizată `1:1` cu coordonatele geografice Leaflet (`latLngToContainerPoint`), atât în modul normal, cât și în **Full Screen**:
     - **Fronturi ciclonice Doppler în mișcare** (nuclee de ploaie verde → galben → portocaliu în Benelux/Marea Nordului, Valea Rinului și strâmtoarea Øresund + front de ninsoare cyan → indigo → violet pe coridorul scandinav `E4`).
     - **175 de curenți de vânt curbați animați** (panglici fluide cu contur ocean-blue + miez luminos cyan-alb pentru contrast ridicat atât pe harta Light OSM, cât și pe Dark Mode, modelând Westerlies `V → E`, rafalele de `42 km/h` din Danemarca/Øresund și canalizarea `NV → SE` pe culoarul Dunării).
     - ** Dâre înclinate de ploaie și fulgi de ninsoare în cădere** în interiorul celulelor active, plus conservare automată CPU/baterie când harta iese din ecran (`content-visibility: auto` + `contentvisibilityautostatechange`, fallback `IntersectionObserver` și `prefers-reduced-motion: reduce`).
- **Fișiere:** `src/utils/accuWeatherCanvas.ts`, `src/components/EuropeLiveMap.tsx`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual și animat în Chrome (`animated: true`, `0` erori runtime, `verify_accuweather_map_light.png`, `verify_accuweather_map_dark.png`)

### 2026-11-11 18:26 — Eliminare fundal iconiță vreme și rezolvare suprapunere text pe etapele cursei (`EuropeLiveMap.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Eliminat complet caseta de fundal și bordura (`bg-white/[0.06] border border-white/10 rounded-lg`) din jurul iconițelor de vreme și temperaturii (`+11°`, `+10°`, `+9°`, `+7°`, `+8°`) din cardul etapelor cursei (`src/components/EuropeLiveMap.tsx`).
  - Rezolvat suprapunerea textului distanței/orei (`Azi 14:30 · 540 km`, `Mâine 08:30 · 1.310 km`) peste iconița de vreme prin aplicarea `flex-1 min-w-0` și `truncate` pe coloana stângă a fiecărui checkpoint (înlocuind `whitespace-nowrap` neîncadrat care ieșea din container) și afișarea compactă a km pe cardul lateral de `340px`.
- **Fișiere:** `src/components/EuropeLiveMap.tsx`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual pe Light Mode și Dark Mode (`verify_weather_nobg_light.png`, `verify_weather_nobg_dark.png`)

### 2026-11-11 18:18 — Sincronizare completă Planificare ↔ Control Center și separare clară Active / Trecute (`planningRouteSync.ts`, `EuropeLiveMap.tsx`, `ControlCenterView.tsx`, `Planning7DaysView.tsx`, `App.tsx`, `index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Sincronizare rutieră între Planificare și Control Center (`src/utils/planningRouteSync.ts`, `src/App.tsx`)**: toate cursele din **Planificare** (`planningCards` — inclusiv cursele de retur precum `Stockholm → Oradea`, cursele nou create precum `București → Rotterdam` și cursele alocate pe oricare dintre cele 47 de vehicule din flotă) generează automat coridorul terestru de autostrăzi europene + geometria rutieră OSRM și apar pe harta și în lista din **Control Center**, fără dublarea partidelor de grupaj deja aflate pe cele 7 coridoare live.
  2. **Separare strictă `Active` vs `Trecute` pe hartă, în listă și în calendar (`EuropeLiveMap.tsx`, `ControlCenterView.tsx`, `Planning7DaysView.tsx`, `index.css`)**:
     - În **Control Center** (atât în panoul din dreapta hărții, cât și în lista de sub hartă și cardul KPI `Curse active`): comutator sincronizat **`Active (N)`** (`În tranzit` + `Planificate`, cu traseu punctat și pin `◷` la origine pentru plecările viitoare) vs **`Trecute (M)`** (cursele finalizate/expirate cu pin `✓` la destinație și istoric curat, fără amestec cu flota activă).
     - În **Planificare** (`Calendar 7 zile`): badge-uri explicite pe fiecare card (`● Activă`, `◷ Plan`, `✓ Trecută` + contur punctat pe cursele trecute), filtru rapid **`Toate | Active | Trecute`** în antetul calendarului și hartă dedicată per cursă în fereastra **Detalii Cursă** (`buildSingleCardMapTrip`, afișând exact ruta cardului selectat, ex. `București → Rotterdam · 2.205 km`).
- **Fișiere:** `src/utils/planningRouteSync.ts`, `src/components/EuropeLiveMap.tsx`, `src/components/ControlCenterView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/GoogleMapsAddressInput.tsx`, `src/App.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`) · verificat vizual și interactiv în Chrome pe Light Mode și Dark Mode

### 2026-11-11 17:42 — Simplificare pastilă stânga-jos pe hartă la „Traseu Rutier Camioane” (`EuropeLiveMap.tsx`, `i18n.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Păstrat exclusiv indicatorul **`🔵 Traseu Rutier Camioane`** în pastila din stânga-jos a hărții (`src/components/EuropeLiveMap.tsx`, atât în **Control Center**, cât și în fereastra **Detalii Cursă**), eliminând textul `(OSRM HGV)`, `Autohof Swap` și butonul `Zoom Scroll: ACTIV / OPRIT`.
- **Fișiere:** `src/components/EuropeLiveMap.tsx`, `src/i18n/i18n.tsx`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`)

### 2026-11-11 17:39 — Eliminare contur fantomă la schimbarea taburilor și itemilor din meniu (`App.tsx`, `TmsOperationsView.tsx`, `UsersAdminView.tsx`, `index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Rezolvat conturul tranzitoriu care apărea pentru ~`200ms` pe tabul precedent la comutare (cauzat de `transition-all duration-200` / `transition` aplicat simultan cu dispariția instantanee a `background-image: linear-gradient(...)` în timp ce `border-width: 1px -> 0px`, `border-color`, `outline-color` și `box-shadow` încă se animau pe o pastilă deja transparentă).
  - Unificat `border: 1px solid transparent` pe itemii inactivi din meniu și setat `transition: none !important; outline: none;` pe `.tps-nav-tab-btn`, `aside nav button`, `[role="tab"]` și `[role="group"] > button` (păstrând `:focus-visible` doar la navigarea din tastatură), astfel încât comutarea între taburi este instantanee și curată pe Light Mode și Dark Mode.
- **Fișiere:** `src/App.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/UsersAdminView.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat la `t = 10ms` în Chrome pe Light Mode și Dark Mode (`transitionDuration: 0s`, `borderColor: rgba(0,0,0,0)`, `outlineStyle: none`, `boxShadow: none`)

### 2026-11-11 17:35 — Eliminare card gol de titlu „Control Center” din partea de sus a paginii (`ControlCenterView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Eliminat banda/cardul lat gol cu textul `Control Center` din partea de sus a `src/components/ControlCenterView.tsx` (păstrând doar `<h1 className="sr-only">Control Center</h1>` pentru accesibilitate), astfel încât pagina începe direct cu cele 6 carduri KPI și harta live.
- **Fișiere:** `src/components/ControlCenterView.tsx`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`)

### 2026-11-11 17:33 — Redenumire „Dashboard” în „Operațional” și reordonare completă a meniului (`App.tsx`, `TodayView.tsx`, `i18n.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Redenumit **`Dashboard`** în **`Operațional`** atât în meniul principal/mobil (`src/App.tsx`), cât și în titlul paginii `<h1>` (`src/components/TodayView.tsx`), plus intrările de traducere (`RO | EN | FR | DE`) în `src/i18n/i18n.tsx`.
  - Reordonat meniul în `allNavItems` exact în ordinea cerută: **1. Control Center**, **2. Planificare**, **3. Operațional**, **4. Comenzi & curse**, **5. Flotă**, **6. Utilizatori**, cu **Control Center** ca pagină implicită la intrare și la click pe logo.
- **Fișiere:** `src/App.tsx`, `src/components/TodayView.tsx`, `src/i18n/i18n.tsx`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`)

### 2026-11-11 17:30 — Eliminare câmp de căutare globală din `<header>` (`src/App.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Eliminat complet câmpul de căutare `Caută remorcă (BH 67 STS), șofer, oraș...` (și butonul/sertarul echivalent de mobil) din bara `<header>` în `src/App.tsx`, păstrând headerul curat doar cu ceasul/data și butoanele de acțiune din dreapta.
- **Fișiere:** `src/App.tsx`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`)

### 2026-11-11 17:28 — Mărire cu 25% a cardurilor de status polițe/leasing („RCA | CASCO | CMR | Leasing”) în Flotă (`FleetVinAndDossierModal.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Mărit cu **25%** blocul cu cele 4 carduri colorate `RCA | CASCO | CMR | Leasing` din lista de carduri vehicule (`MasinileMeleFleetBoard` în `src/components/FleetVinAndDossierModal.tsx`): lățime mărită de la `235px` la `18.5rem` (`296px`), înălțime minimă la `3.5rem` (`~66px` cu conținut), rază `18px`, plus scalarea proporțională cu +25% a tuturor fonturilor în `rem` (`RCA/CASCO/CMR/Leasing`: `0.625rem`, zile: `1.1rem`, text leasing: `0.7rem`, asigurător: `0.5875rem`) și a spațierii interioare (`py-1.5 px-1.5 gap-0.5`).
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat vizual în Chrome (`verify_fleet_status_cards_25pct.png`)

### 2026-11-11 17:24 — Afișare pe 2 rânduri a ceasului din `<header>` (ora deasupra datei, font redus pentru dată) (`RomaniaLiveClock.tsx`, `index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Reorganizat `<RomaniaLiveClock />` (`src/components/RomaniaLiveClock.tsx`, `src/index.css`) pe **2 rânduri aliniate la dreapta** (`flex-col items-end text-end`): **ora** sus (`0.9rem`, `line-height: 1.15`, `font-extrabold`) și **data** dedesubt cu font mai mic (`0.6875rem`, `line-height: 1.2`, `font-medium`), fără separatorul vertical `|`, încadrându-se la milimetru (`31.75px` înălțime totală) în headerul de `76px` atât pe Dark Mode, cât și pe Light Mode.
- **Fișiere:** `src/components/RomaniaLiveClock.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat vizual pe Dark Mode și Light Mode (`verify_stacked_clock_dark.png`, `verify_stacked_clock_light.png`)

### 2026-11-11 17:21 — Mutare „Control Center” imediat sub „Dashboard” în meniu (`src/App.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Mutat itemul **`Control Center`** (`id: 'control'`) pe poziția a doua în `allNavItems` din `src/App.tsx`, imediat sub **`Dashboard`** (`Dashboard` → `Control Center` → `Planificare` → `Comenzi & curse` → `Flotă` → `Utilizatori`), sincronizând atât sidebarul desktop, cât și dock-ul mobil, și adăugat `aria-current="page"` pe itemul activ din `<nav>`.
- **Fișiere:** `src/App.tsx`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `audit-gatekeeper` `🟢 VERDE — 100% SIGUR PENTRU PUSH` (`21/21`)

### 2026-11-11 17:18 — Cardurile sumare KPI din Dashboard („de plasat”, „de răspuns”, „probleme”) făcute clickabile cu navigare directă la subiect
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Carduri KPI interactive în `TodayView.tsx` + `src/index.css`**: transformat cele 3 carduri din dreapta-sus (`de plasat`, `de răspuns`, `probleme`) din `<div>` statice în butoane `<button type="button" className="today-kpi-shortcut">` cu micro-indicator `ChevronRight`, efect tactil la hover/press, contur `:focus-visible` și `aria-label` descriptiv.
  2. **Navigare directă la subiect (`App.tsx`, `OrdersAndTripsView.tsx`, `TmsOperationsView.tsx`, `FleetVinAndDossierModal.tsx`)**:
     - **`de plasat`** → deschide **Comenzi & curse** și derulează lin + focalizează (`preventScroll: true`) + evidențiază panoul de alocare comenzi (`#orders-allocation-wizard`).
     - **`de răspuns`** → deschide direct **Planificare › Oferte clienți**.
     - **`probleme`** → deschide **Flotă** pre-filtrată automat pe **`Expiră curând (≤ 14 zile)`** și sortată după urgența RCA (`BH 49 STS`, `BH 46 STS`, `BH 56 STS`), aliniind filtrul `expiring` din `MasinileMeleFleetBoard` cu `getFleetDocAlerts(14)` (`RCA`, `CASCO`, `CMR` pe vehicule active), iar clickul pe fiecare alertă punctuală caută direct numărul de înmatriculare în Flotă.
- **Fișiere:** `src/components/TodayView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/App.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat vizual și interactiv în Chrome pe Light Mode și Dark Mode (`verify_today_kpi_light.png`, `verify_today_kpi_dark.png`, `verify_probleme_fleet_filtered.png`)

### 2026-11-11 16:55 — Buton „Oferte” transformat în iconiță cu badge numeric și selector de limbă tip droplist Tahoe (`src/App.tsx`, `src/i18n/i18n.tsx`, `src/index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - **Oferte ca iconiță (`src/App.tsx`, `src/index.css`)**: înlocuit pastila lată `🔔 3 Oferte` din `<header>` cu un buton rotund compact `36×36` (`.tps-offers-icon-btn`, aliniat cu butoanele de temă și deconectare) cu clopoțel și badge numeric portocaliu în colț (`.tps-offers-badge`).
  - **Limbi ca droplist Tahoe (`src/i18n/i18n.tsx`, `src/index.css`)**: înlocuit bara cu 4 butoane din `<LanguageToggleBar />` cu un droplist compact (`h-9`, `[🇷🇴 RO ▾]`) și meniu flotant Tahoe Glass (`.tps-lang-menu`) cu `Română`, `English`, `Français` și `Deutsch`, bifă pe limba activă, navigare cu săgeți + `Escape` și adaptare completă pe Light Mode și Dark Mode (inclusiv în Login și Portal Șoferi).
- **Fișiere:** `src/App.tsx`, `src/i18n/i18n.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat vizual și interactiv pe Light Mode și Dark Mode (`verify_header_lang_bell_light.png`, `verify_header_lang_bell_dark.png`)

### 2026-11-11 16:45 — Fundal de hartă rutieră clar vizibil pe cardurile de curse în Dark Mode (`src/index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Readus în prim-plan fundalul cartografic OpenStreetMap pe cardurile din **Calendar 7 zile** pe **Dark Mode** (`.planning-card-map-tile` cu `opacity: 0.76`, `mix-blend-mode: normal`, `invert(0.92) hue-rotate(196deg) saturate(0.92) brightness(1.05) contrast(1.16)` și mască gradată deschisă spre dreapta `.planning-card-map-mask` până la `0.22`), astfel încât autostrăzile, apele și orașele (`Hilversum`, `Wien`, `Lübeck`, `München`, `Frankfurt`) se văd clar în stil Dark Navigation, fără să murdărească suprafața cardului.
  - Întărit contrastul pastilelor `.planning-pill-ldm`, `.planning-pill-tons` și `.planning-driver-chip` cu `backdrop-filter: blur(4px)` deasupra hărții vizibile.
- **Fișiere:** `src/index.css`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat vizual pe Dark Mode și Light Mode (`verify_dark_map_cards_closeup.png`, `verify_light_map_cards_closeup.png`)

### 2026-11-11 16:38 — Favicon rotund pe fundal alb cu camionul Blue Trans Spedition (`public/favicon.svg`, `public/favicon.png`, `public/apple-touch-icon.png`, `index.html`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Refăcut `public/favicon.svg` pe **disc rotund perfect cu fundal alb (`#ffffff`)** și contur fin (`#cbd5e1`), cu silueta camionului **Blue Trans Spedition** în albastru intens cu contrast ridicat (`#004aad` → `#0284c7` → `#0ea5e9`).
  - Regenerat `public/favicon.png` (`64×64` cu exterior transparent) și `public/apple-touch-icon.png` (`180×180`), plus `?v=2` în `index.html` pentru reîmprospătarea imediată a iconiței în tabul browserului.
- **Fișiere:** `public/favicon.svg`, `public/favicon.png`, `public/apple-touch-icon.png`, `index.html`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat vizual la `16px`, `20px`, `32px` și `64px` pe bară de taburi închisă și luminoasă

### 2026-11-11 16:34 — Afișare automată versiune și data build-ului jos în sidebar (`vite.config.ts`, `package.json`, `App.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Adăugat `computeBuildMetadata()` în `vite.config.ts` (citește versiunea din `package.json` — `v1.1.0` — și generează automat data/ora build-ului pe fusul `Europe/Bucharest`, ex. `11.11.2026 · 16:32`, injectate la compilare prin `__APP_VERSION__`, `__APP_BUILD_DATE_RO__`, `__APP_BUILD_ISO__`).
  - Afișat în partea de jos a meniului lateral (`<aside>` în `src/App.tsx`, sub cardul utilizatorului) `v1.1.0` și `<time>Build: DD.MM.YYYY · HH:MM</time>`.
- **Fișiere:** `vite.config.ts`, `package.json`, `src/App.tsx`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat vizual pe Dark Mode și Light Mode

### 2026-11-11 16:30 — Aliniere la milimetru (`76px`) între antetul din sidebar (logo) și `<header>` (`App.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Egalizat înălțimea antetului cu logo din meniul lateral (`.tps-brand-bar`, `h-[76px]`, fără `mx-3`) și a barei principale `<header>` (`.tps-top-header`, `h-[76px] sticky top-0 z-30`), astfel încât linia orizontală inferioară este continuă cap-coadă (`deltaPx: 0`) atât pe Light Mode, cât și pe Dark Mode.
- **Fișiere:** `src/App.tsx`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat geometric și vizual în Chrome (`sidebarBrandHeight: 76`, `topHeaderHeight: 76`, `deltaPx: 0`)

### 2026-11-11 16:27 — Ceas și dată fără ramă/fundal și fără „RO”, aliniate în dreapta în `<header>` (`RomaniaLiveClock.tsx`, `App.tsx`, `index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Curățat `<RomaniaLiveClock />` (`src/components/RomaniaLiveClock.tsx`, `src/index.css`)**:
     - Eliminat complet steagul/textul `RO` și eliminat cadrul cu fundal (`.ro-live-clock-pill`), lăsând ora și data României (`16:27:08 | Miercuri, 11 Noiembrie 2026`) afișate curat direct pe bara de sus, atât pe Light Mode, cât și pe Dark Mode.
  2. **Aliniat ceasul cu data în partea dreaptă a headerului (`src/App.tsx`)**:
     - Mutat `<RomaniaLiveClock />` în grupul aliniat la dreapta (`ms-auto`) din `<header>` (atât în aplicația principală, cât și în Portalul Șoferi `/sofer`), lăsând câmpul de căutare pe stânga și păstrând logo-ul **Blue Trans Spedition** curat (fără niciun text sub el).
- **Fișiere:** `src/components/RomaniaLiveClock.tsx`, `src/App.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat vizual pe Light Mode și Dark Mode

### 2026-11-11 16:21 — Redesign complet al cardurilor de curse pe Dark Mode în „Calendar 7 zile” (`Planning7DaysView.tsx`, `index.css`, `index.html`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminat aspectul șters / murdar al hărții OpenStreetMap pe Dark Mode (`.planning-trip-card`, `.planning-card-map-tile`, `.planning-card-map-mask` în `src/index.css`)**:
     - Creat suprafața dedicată Dark Tahoe Glass (`linear-gradient(165deg, #131f38 0%, #0d1629 56%, #09101f 100%)` cu iluminare interioară discretă și umbre profunde) și transformat textura cartografică OSM pe Dark Mode în plan rutier dark-navy discret (`invert(0.92) hue-rotate(188deg)`, `mix-blend-mode: screen`, `opacity: 0.22`) cu mască gradată închisă, păstrând totodată harta luminoasă naturală pe Light Mode.
  2. **Înlocuit pastilele albe stridente și culorile fără contrast de pe carduri (`src/components/Planning7DaysView.tsx` — `renderCellCard`)**:
     - Structurat semantic cardul cu `<article className="planning-trip-card">` (`container-type: inline-size`), `<header className="planning-card-header">` (cu punct luminos de status `blue` / `green` / `amber` / `purple` și degradeuri curate fără nuanțe maronii șterse) și `<footer>`.
     - Înlocuit stilurile inline albe (`#ffffff`) de pe `LDM` și `T` cu pastile adaptate temei (`.planning-pill-ldm` albastru-gheață `#bae6fd` și `.planning-pill-tons` auriu `#fde68a` pe Dark Mode; `#f0f9ff` / `#fff7ed` pe Light Mode) și înlocuit movul strident `#d946ef` al kilometrilor și albastrul închis `#0284c7` al temperaturii cu nuanțe cu contrast ridicat WCAG AA/AAA (`#cbd5e1` și `#7dd3fc` pe Dark Mode), plus `<meta name="color-scheme" content="light dark" />` în `index.html` și suport `@media (forced-colors: active)`.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/index.css`, `index.html`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat vizual și în DOM în Chrome pe Dark Mode și Light Mode (`15` carduri uniforme `196px`, `0` erori consolă)

### 2026-11-11 16:11 — Favicon cu logo-ul camionului Blue Trans Spedition și eliminarea completă a textelor „SFERLE TMS PRO” din aplicație
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Favicon oficial cu camionul Blue Trans Spedition (`public/favicon.svg`, `public/favicon.png`, `public/apple-touch-icon.png`, `index.html`, `server.mjs`)**:
     - Creat faviconul vectorial `public/favicon.svg` (plus variantele raster `64×64` și `180×180` și ruta `/favicon.ico` în `server.mjs`) folosind silueta vectorială originală a camionului **Blue Trans Spedition**, și actualizat `<title>` în `index.html` la **`Blue Trans Spedition`**.
  2. **Eliminat complet textul și insigna `SFERLE TMS` / `PRO` din întreaga aplicație (`src/App.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/UsersAdminView.tsx`, `src/components/AnalysisAndScenariosView.tsx`, `src/i18n/i18n.tsx`, `src/index.css`)**:
     - Păstrat exclusiv logo-ul **Blue Trans Spedition** în antetul meniului lateral și curățat toate titlurile de ferestre, dicționarul de traduceri și șabloanele de email.
- **Fișiere:** `public/favicon.svg` (nou), `public/favicon.png` (nou), `public/apple-touch-icon.png` (nou), `index.html`, `src/App.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/UsersAdminView.tsx`, `src/components/AnalysisAndScenariosView.tsx`, `src/i18n/i18n.tsx`, `src/index.css`, `server.mjs`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat vizual și în DOM în Chrome (`Document title: Blue Trans Spedition`, `Any SFERLE text in DOM: false`, favicon `/favicon.svg` + `/favicon.png` încărcate cu `200 OK`)

### 2026-11-11 16:02 — Pagină clasică de autentificare (Email/Utilizator + Parolă cu ochi + Ține-mă minte), tabel Admin de utilizatori & invitații pe roluri și link separat fără parolă pentru Portalul Șoferilor (`/sofer`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Pagină de autentificare clasică și curată (`src/components/LoginView.tsx`)**:
     - Eliminat 100% vechiul ecran demo pe două coloane, cardurile presetate și textele explicative.
     - Card central compact conform sistemului grafic Tahoe (Dark Mode + Light Mode): **Logo Blue Trans Spedition**, **`Autentificare`**, **`Email sau utilizator`** (`autocomplete="username"`), **`Parolă`** cu buton **ochi** (`Eye` / `EyeOff`, `aria-pressed`), bifă **`Ține-mă minte`** (`localStorage` vs `sessionStorage`) și buton capsulă **`Intră în cont`**, plus fluxul **`Activare cont`** la accesarea unui link `?invite=<token>`.
  2. **Backend de autentificare și invitații persistente pe roluri (`authServer.mjs`, `server.mjs`, `vite.config.ts`, `src/data/authClient.ts`, `src/components/UsersAdminView.tsx`)**:
     - Parolă criptată cu sare (`crypto.scryptSync` + `crypto.timingSafeEqual`), sesiuni și tokenuri de invitație salvate persistent pe volumul Railway (`/data/auth-users.json`) și local (`.data/auth-users.json`, ignorat în `.gitignore`).
     - Meniu nou **`Utilizatori`** (vizibil pentru `ADMIN`): tabel semantic responsiv cu căutare, filtrare pe roluri (`Administrator`, `Dispecer`, `Financiar`, `Invitați`), fereastră **`+ Invită utilizator`** (`<dialog closedby="any">` cu generare link de invitație sau setare directă a parolei), editare rol/status/parolă și ștergere inline.
  3. **Link separat pentru Portalul Șoferilor (`/sofer` și `/sofer/:camion`, fără parolă momentan pentru test — `src/App.tsx`, `src/components/DriverPortalView.tsx`, `src/components/UsersAdminView.tsx`)**:
     - Accesarea `/sofer` deschide direct **Portalul Șoferilor** fără parolă (cu selector de cabină pentru testare), iar `/sofer/BH-67-STS` (sau oricare dintre cele 7 camioane din tabul `Linkuri Portal Șoferi`) deschide direct cabina camionului respectiv restricționată la propria cursă (`DRIVER_PORTAL_AUTH_MODE = 'OPEN_TEST'`, pregătit pentru viitoarea autentificare cu Cod + PIN).
- **Fișiere:** `authServer.mjs` (nou), `server.mjs`, `vite.config.ts`, `.gitignore`, `src/data/authClient.ts` (nou), `src/components/LoginView.tsx`, `src/components/UsersAdminView.tsx` (nou), `src/components/DriverPortalView.tsx`, `src/App.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (pregătit pentru commit & push pe Railway)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · verificat end-to-end și vizual în Chrome pe Dark Mode și Light Mode (autentificare clasică, comutator ochi parolă, invitație utilizator nou + activare cont pe `?invite=...`, linkuri directe `/sofer` și `/sofer/BH-69-STS` fără parolă)

### 2026-11-11 15:25 — Server de producție Node.js (`server.mjs`) cu volum persistent pentru cele 43 cărți CIV + Taloane/RCA și conectare remote `https://github.com/jeka7ro/bluetrans`
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Creat serverul de producție zero-dependențe `server.mjs`** (pentru Railway / cloud deployment):
     - Servește aplicația compilată din `dist/` cu fallback SPA (`dist/index.html`) și cache imutabil pentru bundle-urile Vite (`/assets/*`).
     - Detectează automat volumul persistent (`process.env.ACTE_FLOTA_DIR` sau `process.env.RAILWAY_VOLUME_MOUNT_PATH/acte-flota`, cu fallback la `public/acte-flota`) și populează automat la prima pornire (`seedPersistentActeFlotaDir()`) toate cele **43 PDF-uri CIV** din `public/acte-flota/`, fără a suprascrie sau recrea actele editate/șterse ulterior.
     - Expune în producție toate endpoint-urile de gestionare acte vehicule (`GET /api/health`, `GET /acte-flota/index.json`, `GET|HEAD /acte-flota/:fileName` cu suport `206 Partial Content` `Range`, `POST /api/acte-flota/upload`, `POST /api/acte-flota/update`, `POST /api/acte-flota/delete`) pentru adăugarea, editarea, înlocuirea și ștergerea live de **Taloane, RCA, CASCO, CMR, ITP, Roviniete, ATP, Leasing** (PDF & imagini).
  2. **Actualizat `package.json` & `.gitignore`**: adăugat `"start": "node server.mjs"` și `"engines": { "node": ">=20" }` (astfel încât Railpack/Railway detectează automat serviciul Node.js) și ignorat `**/.DS_Store`.
  3. **Configurat Git remote `origin`**: conectat la `https://github.com/jeka7ro/bluetrans.git` și rulat protocolul complet Pre-Push `audit-gatekeeper`.
- **Fișiere:** `server.mjs` (nou), `package.json`, `.gitignore`
- **Ramură / Commit:** `main` · `2e3029b` (`origin/main` pe `https://github.com/jeka7ro/bluetrans` + live Railway `https://bluetrans-production.up.railway.app`)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit Pre-Push `🟢 VERDE — 100% SIGUR PENTRU PUSH` (21/21) · deploy Railway `SUCCESS` (`fa472bfd`) cu volum persistent `/data` (`bluetrans-volume`, 5 GB) · testat live pe HTTPS (`documentsCount: 43` → upload `Talon` `44` → delete `43`)

### 2026-11-11 15:18 — Reconstrucție completă 3D sculptată (caroserie unibody cu dublă curbură, habitaclu 3D complet și faruri/grile conforme) pentru `Dacia Logan III` (`B 102 STS`, `B 196 STS`) și `Mercedes-Benz C 250 CDI W204` (`BH 01 STS`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminat complet geometria veche prismatică (`ExtrudeGeometry`) și creat motorul dedicat de suprafețe auto 3D cu dublă curbură în `src/components/SedanMeshBuilder3D.ts`**:
     - Construit `buildLoftedUnibodyGeometry` (104 stații longitudinale cu interpolare spline Hermite `evalSpline1D`, bot și spate rotunjite în plan orizontal prin eșantionare cosinusoidală fără muchii plate, pasaje de roată circulare netede `smoothMax` cu contraaripi interioare închise, praguri retrase, portiere bombate 3D, capotă și portbagaj bombate cu nervuri longitudinale și normale simetrizate `enforceRingSymmetryNormals` fără cusătură pe axa `z = 0`).
     - Construit `buildGreenhouseAndInterior`: plafon bombat 3D, arc continuu vopsit `A-pillar → cantrail → C-pillar` + panou triunghiular vopsit `C-pillar sail panel`, parbriz, lunetă și geamuri laterale curbate (`tumblehome`) din sticlă auto transparentă verzuie (`MeshPhysicalMaterial`) și **interior 3D complet vizibil prin geamuri** (bord sculptat, ceasuri de bord, ecran multimedia, consolă centrală, volan pe stânga, scaune față profilate cu tetiere, banchetă spate cu 3 tetiere, poliță lunetă și oglindă retrovizoare centrală).
  2. **Model 3D autentic `2024 Dacia Logan III TCe 90` (`B 102 STS`, `B 196 STS` — `buildSculptedDaciaLogan3`)**:
     - Culoare oficială **Albastru Iron Metalizat (`RQH` · `#173773`)** aliniată cu CIV RAR (`Albastru`) și cu fotografia de studio `/fleet/dacia-logan-2024-blue.jpg`.
     - Grilă frontală curbată conformă **Dacia Link 2024 (`=== DC ===`)**, faruri conice alungite pe aripi cu semnătura luminoasă LED albă orizontală în **`Y`** sub lentile clare, priză inferioară trapezoidală fagure + radar ADAS + proiectoare ceață în casete negre, semnalizatoare ovale pe aripi, jante pe 16" cu 5 spițe late în V, portbagaj înalt 528L cu inscripția spațiată **`D A C I A`** și stopuri spate rubinii cu semnătură dublă LED în **`Y`**.
  3. **Model 3D autentic `2012 Mercedes-Benz C 250 CDI W204 Facelift Avantgarde` (`BH 01 STS` — `buildSculptedMercedesW204`)**:
     - Vopsea PBR **Negru Obsidian (`#0c1018`, `clearcoat: 1.0`, `clearcoatRoughness: 0.03`)** cu reflexii profunde de lac auto (eliminând aspectul gri metalizat șters anterior).
     - Proporții autentice de berlină executivă cu tracțiune spate (capotă lungă cu emblemă rotundă Mercedes pe vârf, console față scurte, portbagaj clasic 3-box), grilă trapezoidală cromată **Avantgarde** cu 2 lamele 3D și **Steaua Mercedes 3D** centrală, faruri swept Bi-Xenon cu lupă cromată și sprânceană LED albă în formă de **`C`**, bară față sport cu DRL-uri LED orizontale + ornamente cromate, ramă completă cromată în jurul geamurilor + baghetă cromată pe praguri, oglinzi cu dublă bandă LED, jante **Avantgarde 17" în 5 spițe duble**, spate cu Steaua 3D, baghetă cromată, inscripții **`C 250` / `CDI`**, stopuri rubinii cu bare orizontale LED și evacuare dublă cromată pe stânga.
- **Fișiere:** `src/components/SedanMeshBuilder3D.ts` (nou), `src/components/TruckShowroom3D.tsx`, `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat vizual în Chrome pe toate unghiurile (`Față`, `Profil`, `Spate`) pentru `B 102 STS` (`Dacia Logan III`) și `BH 01 STS` (`Mercedes-Benz C 250 CDI W204`), 0 erori runtime

### 2026-11-11 14:23 — Ceas live și data oficială a României pe prima poziție în header + blocare completă date/ore din trecut la „Cursă nouă” + Localizare GPS Live („Identifică unde sunt”) + Showroom 3D 360° pentru autoturisme (`B 102 STS`, `B 196 STS`, `BH 01 STS`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Ceas oficial live și data României (`Europe/Bucharest`) pe poziția #1 în `<header>` (`src/utils/romaniaTime.ts`, `src/components/RomaniaLiveClock.tsx`, `src/App.tsx`, `src/index.css`)**:
     - Creat motorul de fus orar `romaniaTime.ts` bazat pe `Temporal` (`temporal-polyfill`, `Europe/Bucharest`, `disambiguation: 'compatible'`) și componenta capsulă `<RomaniaLiveClock />` plasată ca **primul element din bara de sus** (`🇷🇴 · RO · HH:MM:SS | Miercuri, 11 Noiembrie 2026`), cu actualizare la secundă (`tabular-nums`), atribut semantic `<time dateTime={...}>` și contrast adaptat pentru Light Mode și Dark Mode.
  2. **Interzicerea propunerii și salvării curselor pe zile sau ore din trecut (`Planning7DaysView.tsx`, `OrdersAndTripsView.tsx`, `App.tsx`)**:
     - Eliminat definitiv propunerea implicită în trecut (ex. `Luni (9 Noi) · Ora 15:00` sau `2026-11-10T08:00`): `findFirstFuturePlanningSlot()` propune automat primul interval liber strict în viitor față de ora României (ex. `Miercuri (11 Noi) · Ora 15:00` la ora `14:21`), avansând automat la a doua zi `08:00` după ora `18:00` sau la săptămâna următoare (`< 9 – 15 Noi 2026 >`).
     - Marcat coloana zilei curente cu insigna **`AZI`**, dezactivat click-ul de creare și Drag & Drop-ul pe celulele din zilele trecute (`LUN 9`, `MAR 10`), dezactivat opțiunile de zile trecute (`· trecut`) și ore trecute (`· oră trecută`) în selectoarele din `Cursă nouă` și `Cursă / Comandă nouă`, adăugat atributul `min` și validare strictă în Wizard-ul din `Comenzi & curse`, plus protecție suplimentară în `handleCreateOrder`, `handleAssignOrderToTrailer` și `handleAcceptProposal` din `App.tsx`.
  3. **Localizare GPS Live („Identifică unde sunt”) în „Cursă nouă” și pe câmpurile de adresă (`GoogleMapsAddressInput.tsx`, `Planning7DaysView.tsx`, `OrdersAndTripsView.tsx`)**:
     - Adăugat `detectCurrentUserGpsPlace()` cu `navigator.geolocation.getCurrentPosition` declanșat la click explicit + geocodare inversă în limba română (OpenStreetMap Nominatim → Photon Komoot → fallback cel mai apropiat hub + coordonate exacte) și înregistrare automată a coordonatelor reale în `LEARNED_PLACE_COORDS` pentru recalcularea instantanee a kilometrilor rutieri și a tarifului recomandat.
     - Adăugat bara dedicată **`Identifică unde sunt (GPS Live)`** în ambele modale de creare cursă (cu card verde `📍 Localizat: ...`, acțiuni `Pune la Încărcare` / `Pune la Descărcare` / `Hartă GPS` și pastilă rapidă cu poziția GPS a camionului selectat), precum și butonul capsulă **`Unde sunt`** și pictograma `<LocateFixed />` direct pe fiecare câmp `GoogleMapsAddressInput`.
  4. **Modele 3D WebGL 360° interactive + Fotografii reale de studio pentru autoturismele M1 (`TruckShowroom3D.tsx`, `FleetVinAndDossierModal.tsx`)**:
     - Construit modelele 3D dedicate `buildDaciaLogan3Sedan` (`B 102 STS`, `B 196 STS` — Dacia Logan III TCe 90 cu semnătura LED în `Y`, sigla nouă `DC` Dacia Link, jante aliaj 16", stopuri spate în `Y` și antenă shark-fin) și `buildMercedesC250W204Sedan` (`BH 01 STS` — Mercedes-Benz C 250 CDI W204 Facelift cu grilă Avantgarde cromată cu steaua 3D, faruri Bi-Xenon `C-shape`, DRL orizontale în bară, jante twin-spoke 17", stopuri LED rubinii și evacuare dublă cromată), alături de fotografiile reale `/fleet/dacia-logan-3-blue.jpg` și `/fleet/mercedes-c250-w204-black.jpg`.
- **Fișiere:** `src/utils/romaniaTime.ts` (nou), `src/components/RomaniaLiveClock.tsx` (nou), `src/index.css`, `src/App.tsx`, `src/components/GoogleMapsAddressInput.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/TruckShowroom3D.tsx`, `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat end-to-end în Chrome (ceas RO #1 în header pe Light/Dark Mode, propunere automată în viitor `Miercuri (11 Noi) · Ora 15:00`, localizare GPS live `Oradea (±12m)` cu recalculare automată km rutieri, Showroom 3D 360° Față/Spate pentru `B 102 STS` și `BH 01 STS`, 0 erori runtime)

### 2026-11-11 11:33 — Gestionare completă (Adăugare · Editare · Înlocuire · Ștergere) pentru toate actele vehiculelor (`CIV`, `Talon`, `RCA`, `CASCO`, `CMR`, `ITP`, `Rovinietă`, `ATP`, `Licență ARR`, `Leasing` — PDF & Imagini)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Backend local de sincronizare în `vite.config.ts` (`acteFlotaSyncPlugin`)**: extins suportul pentru `.pdf`, `.jpg`, `.jpeg`, `.png` și `.webp` cu validare magic-bytes, protecție path-traversal, deduplicare automată fără suprascrierea actelor existente (`pickUniqueFileName`), persistență metadate în `public/acte-flota/meta.json` (`docKind`, `customTitle`, `expiryDate`, `note`, `plate`, `updatedAt`), streaming direct pe `GET /acte-flota/*` fără cache `sirv` învechit și fără full-page reload la salvarea/ștergerea documentelor, plus endpoint-urile `POST /api/acte-flota/{upload,update,delete}`.
  2. **Catalog reactiv și CRUD complet în `src/data/fleetDocuments.ts`**: adăugat tipurile `CIV`, `TALON`, `RCA`, `CASCO`, `CMR`, `ITP`, `ROVINIETA`, `ATP`, `LICENTA`, `LEASING`, `ACT` (`FLEET_DOC_KIND_OPTIONS`), funcțiile `uploadVehiclePdfDocument`, `updateVehiclePdfDocument` (cu redenumire pe disc la schimbarea categoriei și înlocuire fișier), `deleteVehiclePdfDocument` (cu sincronizare autoritativă pe disc fără re-apariția fișierelor șterse + fallback `localStorage` pentru rulări statice) și `summarizeVehicleDocsLabel`.
  3. **Interfață completă de Adăugare / Editare / Înlocuire / Ștergere în `src/components/VehiclePdfViewerModal.tsx`**:
     - Pastile capsulă (`rounded-full`) pentru toate documentele atașate mașinii, cu insignă live de zile rămase până la expirare.
     - Formular inline **`+ Adaugă document`** și **`Editează`** cu selector categorie act, etichetă personalizată, calendar `<ExpiryCalendarField />` (cu calcul live al zilelor rămase), număr poliță / observații și încărcare sau înlocuire fișier PDF / Poză.
     - Bară inline de confirmare la **`Șterge`** (`Da, șterge definitiv` / `Anulează`, zero `window.confirm()`), previzualizare nativă atât pentru PDF (`<iframe>`), cât și pentru poze scanate (`<img>`), dimensiune constantă a ferestrei (`1120 × 860 px`) și buton `X` ancorat strict în dreapta-sus.
  4. **Butoane rapide în `FleetVinAndDossierModal.tsx` și `DriverPortalView.tsx`**: adăugat butonul **`+ Adaugă act`** direct pe fiecare card și în tabelul `Listă` din `Mașinile mele`, actualizat etichetele dinamice (`Acte (2): CIV · RCA`), extins secțiunea de acte din `VehicleDossierModal` (Cap tractor / Autoutilitară / Autoturism + Semiremorcă) și adăugat buton direct de atașare/vizualizare poliță în fereastra rapidă `RCA / CASCO / CMR / Leasing`.
- **Fișiere:** `vite.config.ts`, `src/data/fleetDocuments.ts`, `src/components/VehiclePdfViewerModal.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/DriverPortalView.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat end-to-end în Chrome (Adăugare PDF `Talon` → Editare în `RCA` + Înlocuire cu imagine `.png` → Persistență după `page.reload()` → Ștergere definitivă cu păstrarea intactă a tuturor celor 43 cărți CIV originale)

### 2026-11-11 11:13 — Fotografii reale de studio pe 100% din cardurile „Mașinile mele” (`IF 58 STS`, `IF 71 STS`, `IF 02 XTS`, `BH 30 STS` aliniate pe generația RAR CIV `N320 Streamline` + eliminare completă ilustrații 2D SVG)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Aliniat generația exactă din Cărțile de Identitate RAR CIV (`D.2 Tip: N320`, `e4*2007/46*0030*...`, motor `DC 13.147`) pentru `IF 58 STS`, `IF 71 STS`, `IF 02 XTS` și `BH 30 STS`**: toate patru sunt acum identificate drept **`Scania R 450 Streamline Highline A4x2NA`** (`Cabină CR19H Streamline Highline`) în `Alb Polar OEM (Alb)` și afișează fotografia reală de studio `/fleet/scania-r-streamline-white.jpg` atât în `Mașinile mele`, cât și în Dosarul Tehnic (`Poză`).
  2. **Eliminat definitiv miniaturile caricaturale 2D SVG din `Mașinile mele` (`FleetVinAndDossierModal.tsx`)**: adăugat `getFleetCardPhoto(decoded)` care garantează o fotografie reală de studio (`/fleet/*.jpg`) pentru toate cele **47/47 vehicule** din flotă și pentru orice serie VIN nouă sau editată (inclusiv suport decodare dinamică `UU1` Dacia Logan III și `WDD` Mercedes-Benz C-Class), și șters complet funcțiile 2D SVG vechi (`renderThreeQuarterTractorSvg`, `renderThreeQuarterSchmitzTrailerSvg`, `renderThreeQuarterCarSvg`).
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat în Chrome pe toate cele 47 carduri din `Mașinile mele` (`Cards missing studio photo: 0`)

### 2026-11-11 10:55 — Fotografie studio reală cu colantare în perspectivă + Showroom 3D 360° dedicat pentru Mercedes-Benz Sprinter 316 CDI Frigo BA04 (`BH 81 STS`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminat complet desenul 2D caricatural vechi și activat atât modul `Poză` (implicit la deschidere), cât și `Showroom 3D · 360°` pentru `Mercedes-Benz Sprinter 316 CDI Frigo BA04` (`BH 81 STS`)**:
     - În `src/components/FleetVinAndDossierModal.tsx`: extins `TrailerPhotoWithLivery` (`variant="sprinter"`) astfel încât fotografia reală de studio `/fleet/sprinter-frigo-black.jpg` (în culoarea **Negru Obsidian** conform CIV RAR `BH 81 STS`) afișează colantarea corporativă **`BLUE TRANS SPEDITION · EXPRESS FRIGO 3.5T`** în perspectivă pe peretele dubei frigorifice albe, atât în Dosarul Tehnic, cât și pe cardul din `Mașinile mele`.
     - În `src/components/TruckShowroom3D.tsx`: construit modelul 3D WebGL dedicat `buildMercedesSprinterFrigo` la scara exactă din Cartea de Identitate RAR `CIV - BH 81 STS.pdf` (`6.50 m` lungime, `2.36 m` lățime, ampatament `3.665 mm`, roți comerciale pe 16" `195/75 R16C` cu jante din oțel ventilate, cabină semi-capotată Mercedes-Benz Sprinter W906 cu capotă înclinată și prize de aer, grilă cu 3 lamele și steaua Mercedes 3D cromată, faruri alungite, bară față neagră mată cu proiectoare ceață și plăcuță `BH 81 STS`, geamuri laterale în treaptă cu oglinzi duble pe brațe extinse, caroserie izotermă albă `BA04` cu profile de aluminiu anodizat, uși spate duble cu bare de închidere din inox și agregat frontal **Thermo King C-250e** deasupra cabinei).
  2. **Auto-vindecare date `localStorage` și etichete corecte de Autoutilitară N1 (fără „Cap tractor” / „Semiremorcă”)**:
     - `loadPersistedFleetItems()` și `VehicleDossierModal` sincronizează automat câmpurile oficiale din CIV RAR (`vin`, `colorHex`, `colorName`, `model`, `year`, `kind`) peste eventuale date vechi din `localStorage` (ex. `Verde Smarald`), păstrând intacte datele editate de utilizator pentru RCA / CASCO / CMR / ITP / Leasing.
     - Toate titlurile, taburile și câmpurile din `VehicleDossierModal` pentru `BH 81 STS` afișează acum corect **`Autoutilitară (BH 81 STS)`**, **`DOSAR TEHNIC COMPLET AUTOUTILITARĂ FRIGO 3.5T (CONFORM CIV RAR & VIN)`**, `Euro 5`, consum `10,8 L/100km`, anvelope `195/75 R16C` și baterie `12V`, ascunzând câmpurile de semiremorcă în Tab 4 (`Editează VIN & date`).
- **Fișiere:** `src/components/TruckShowroom3D.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/TmsOperationsView.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat vizual în Chrome (`Poză` + `3D 360°` Față / Profil / Uși spate + card `Mașinile mele` + dimensiune fixă modal `1024 × 845 px` pe toate cele 3 taburi)

### 2026-11-11 10:15 — Fixat butonul de închidere `X` strict în colțul dreapta-sus pe toate ferestrele modale (`VehiclePdfViewerModal.tsx` și toate celelalte modale)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Vizualizator PDF Carte de Identitate / Acte (`src/components/VehiclePdfViewerModal.tsx`)**: separat antetul în **Rândul 1 (Titlebar fereastră)** cu `flex flex-nowrap items-start justify-between` (plăcuța RO + titlu document + capsulă `PDF Original` în stânga, și butonul circular `<X />` `w-9 h-9 rounded-full shrink-0` ancorat permanent în **colțul dreapta-sus**) și **Rândul 2 (Toolbar acțiuni)** pe un singur rând (`CIV / + Adaugă PDF` în stânga, `Filă nouă` + `Descarcă PDF` în dreapta). Îmbunătățit totodată fallback-ul `<dialog closedby="any">` cu verificare `pointerdown` + `pointerup` în afara dreptunghiului dialogului și adăugate regulile `dialog:modal` / `dialog::backdrop` (`overscroll-behavior: contain`) în `src/index.css`.
  2. **Standardizare globală pe toate ferestrele și modalele aplicației**: eliminat `flex-wrap` / `flex-col` pe antetele ferestrelor și standardizat butonul `<X className="w-4 h-4" />` (`w-9 h-9 rounded-full shrink-0`, `type="button"`, `aria-label`) fixat în colțul dreapta-sus în `CmrAndInvoiceModal.tsx`, `FleetVinAndDossierModal.tsx` (`VehicleDossierModal` + modalul rapid `RCA / CASCO / CMR / Leasing`), `EuropeLiveMap.tsx` (modul ecran complet), `Planning7DaysView.tsx` (2 modale), `OrdersAndTripsView.tsx`, `TmsOperationsView.tsx` (3 modale), `ClientOffersView.tsx`, `OrderDecisionModal.tsx` și `AuditLogModal.tsx`.
- **Fișiere:** `src/components/VehiclePdfViewerModal.tsx`, `src/components/CmrAndInvoiceModal.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/EuropeLiveMap.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/OrderDecisionModal.tsx`, `src/components/AuditLogModal.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat geometric și vizual în Chrome pe desktop (`1512px`) și ecran îngust (`560px`/`640px`): `rightGap=21px, topGap=21px` în `VehiclePdfViewerModal`

### 2026-11-11 09:57 — Salvare permanentă în `localStorage` și sincronizare bidirecțională pentru toate cursele și comenzile create (`App.tsx`, `Planning7DaysView.tsx`, `OrdersAndTripsView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminat pierderea curselor la schimbarea paginii, refresh sau HMR (`usePersistentState` în `src/App.tsx`)**:
     - Ridicat și salvat sincron în `localStorage` (atât direct în setter, cât și prin `useEffect`) toate stările operaționale: `planningCards` (`bluetrans_planning_cards_v1`), `activeLoads` (`bluetrans_active_loads_v1`), `trailers` (`bluetrans_trailers_state_v1`), `unassignedOrders` (`bluetrans_unassigned_orders_v1`) și `proposals` (`bluetrans_proposals_v1`). Anterior, `cards` din `Planning7DaysView.tsx` și `activeLoads` din `OrdersAndTripsView.tsx` erau în `useState` local și se ștergeau la fiecare comutare pe alt meniu (`Flotă`, `Comenzi & curse`, `Dashboard`) sau la reîncărcarea paginii.
  2. **Sincronizare bidirecțională 1:1 între `Planificare` (`Calendar 7 zile`) și `Comenzi & curse`**:
     - Crearea unei curse din `Planificare` (prin noul buton capsulă **`+ Cursă nouă`** din bara `NOIEMBRIE 2026`, prin click pe celulă liberă sau prin `+ Adaugă cursă` pe celulele deja ocupate) o salvează permanent în calendar, o adaugă automat în tabelul `Comenzi & curse` (`activeLoads`) și actualizează LDM-ul și tonajul remorcii.
     - Crearea unei curse din `Comenzi & curse` (`+ Cursă / Comandă nouă` cu opțiunea implicită **`Alocă direct în Calendar 7 zile`**, sau prin Wizard-ul în 3 pași `Confirmă & Trimite în Planning 7 Zile`, unde a fost remediat și bug-ul de desincronizare a `selectedOrderForTrip` la a doua alocare) o salvează simultan atât în tabelul `Comenzi & curse`, cât și direct pe ziua și ora aleasă în `Calendar 7 zile`.
  3. **Accesibilitate și formulare rotunjite (`rounded-full`)**: asociat `<label htmlFor>` + `id` + `name` pe controale, adăugat `<fieldset>` + `<legend>` cu butoane radio vizibile pentru modul de planificare, `type="button"` pe toate butoanele secundare și `role="status" aria-live="polite"` pe confirmările de salvare.
- **Fișiere:** `src/App.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/OrdersAndTripsView.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat end-to-end în Chrome (creare cursă în `Planificare` + creare cursă în `Comenzi & curse` + comutare taburi `Flotă`/`Comenzi`/`Planificare` + `page.reload()` complet: ambele curse persistă 100%)

### 2026-11-10 23:51 — Dimensiune și poziție 100% fixe ale ferestrelor modale la comutarea între taburi (`FleetVinAndDossierModal.tsx`, `CmrAndInvoiceModal.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Dosarul Tehnic 3D (`VehicleDossierModal` din `src/components/FleetVinAndDossierModal.tsx`)**: blocat dimensiunea exterioară a ferestrei la `w-[min(96vw,1024px)] h-[min(91dvh,845px)] flex flex-col overflow-clip`, cu antetul și bara celor 4 taburi fixate sus (`shrink-0`), zona de conținut `role="tabpanel"` internă derulabilă stabil (`flex-1 min-h-0 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]`) și subsol unificat fixat jos (`shrink-0`, asociat prin `form={...}` cu formularul din Tab 4). Dimensiunea și coordonatele ferestrei rămân identice la pixel (`1024 × 837 px`, `top: 41 px`, `tablistTop: 149 px`) pe toate cele 4 taburi.
  2. **Fereastra CMR / Factură (`CmrAndInvoiceModal` din `src/components/CmrAndInvoiceModal.tsx`)**: fixat similar carcasa exterioară la `w-[min(96vw,896px)] h-[min(90dvh,760px)] flex flex-col overflow-clip` (cu `print:w-full print:h-auto print:overflow-visible` la tipărire) pentru zero variație de înălțime între taburile `Scrisoare CMR Internațional` și `Factură Proformă / Fiscală (EUR)`.
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`, `src/components/CmrAndInvoiceModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat în Chrome (`allDossierHeightsEqual: true`, `allDossierTopsEqual: true`, `allDossierTablistTopsEqual: true`, `allCmrHeightsEqual: true`, 0 erori consolă)

### 2026-11-10 23:39 — Selectoare reale de calendar + calcul automat live al zilelor rămase pentru RCA, CASCO, CMR, ITP, ATP și Tahograf (`ExpiryCalendarField.tsx`, `FleetVinAndDossierModal.tsx`, `TmsOperationsView.tsx`, `index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Componentă reutilizabilă de calendar capsulă cu contor live de zile rămase (`src/components/ExpiryCalendarField.tsx` + `temporal-polyfill`)**:
     - Creat `<ExpiryCalendarField />` cu `<input type="date" autoComplete="off">`, buton explicit `type="button"` cu pictograma `<Calendar />` (`showPicker()`), buton opțional de golire (`×` pentru „Fără CASCO” / „Fără CMR”) și insignă capsulă `rounded-full` (`role="status" aria-live="polite"`) care afișează în timp real `X zile rămase`, `Expiră azi!`, `Expirat (X zile)` sau `Fără CASCO`, cu pictograme semantice (`CheckCircle2`, `AlertTriangle`, `AlertCircle`, `Clock`) și tooltip localizat prin `Temporal.PlainDate` / `Intl.DurationFormat('ro-RO')`.
  2. **Dosar Tehnic 3D (`VehicleDossierModal` din `src/components/FleetVinAndDossierModal.tsx`)**:
     - **Tab 4 (`Editează VIN & date`)**: înlocuit câmpurile text libere cu un `<fieldset>` + `<legend>` cu comutator capsulă `Cap tractor` / `Semiremorcă` și 6 selectoare reale de calendar (**Expirare RCA**, **Expirare CASCO**, **Expirare CMR**, **Expirare ITP**, **Certificat Frigo ATP**, **Verificare Tahograf G2V2**); dezactivat AutoFill/autocorrect pe câmpurile de înmatriculare și VIN (`autoComplete="off" autoCorrect="off" spellCheck={false}`).
     - **Tab 1, Tab 2 și Tab 3**: adăugate insigne capsulă colorate cu numărul exact de zile rămase lângă `RCA`, `CASCO`, `CMR`, `ITP`, `ATP` și `Tahograf`.
  3. **Sincronizare instantanee în „Mașinile mele” și fereastra rapidă `RCA / CASCO / CMR / Leasing` (`MasinileMeleFleetBoard`)**:
     - Click pe oricare celulă `RCA`, `CASCO`, `CMR` sau `Leasing` deschide fereastra poliței cu selector de calendar interactiv + recalculare în timp real a zilelor rămase + salvare în `localStorage` (`bluetrans_masinile_mele_v6`) și actualizare instantanee pe carduri, în tabelul `Listă` și în alertele din Dashboard (`getFleetDocAlerts`).
  4. **Modale de editare Flotă & Șoferi (`src/components/TmsOperationsView.tsx` + `src/index.css`)**:
     - Înlocuite câmpurile text pentru `Expirare ITP`, `RCA / CMR`, `Certificat ATP`, `Expirare Card Tahograf` și `Expirare Atestat CPI/CPC` cu `<ExpiryCalendarField />` și adăugată clasa `.tms-calendar-input` în `src/index.css` pentru contrast optim în Light Mode și Dark Mode.
- **Fișiere:** `src/components/ExpiryCalendarField.tsx` (nou), `src/components/FleetVinAndDossierModal.tsx`, `src/components/TmsOperationsView.tsx`, `src/index.css`, `package.json`, `package-lock.json`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat vizual și funcțional în Chrome (`Tab 4` + `Tab 1` + modal `CASCO` + salvare live `RCA 71 zile` pe cardul `IF 96 STS`)

### 2026-11-10 23:17 — Eliminat butonul redundant `⋮` (3 puncte) din cardurile și tabelul „Mașinile mele” (`FleetVinAndDossierModal.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Eliminat butonul `⋮` din dreapta blocului `RCA | CASCO | CMR | Leasing` pe cardurile din `Carduri` și coloana `⋮` din tabelul `Listă` în `MasinileMeleFleetBoard` (`src/components/FleetVinAndDossierModal.tsx`), întrucât click oriunde pe rând/card deschide deja direct dosarul vehiculului.
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat vizual în Chrome (`Carduri` + `Listă`, 0 `⋮` pe pagină)

### 2026-11-10 23:14 — Toate taburile, sub-taburile, comutatoarele și butoanele din aplicație rotunjite complet stil capsulă (`rounded-full`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Stilizare globală capsulă (`border-radius: 9999px` / `rounded-full`)** în `src/index.css` pe clasele `.tahoe-btn-primary`, `.tahoe-btn-secondary` și `[role="tab"]`, cu indicator de selecție sincronizat direct pe `[role="tab"][aria-selected="true"]` + subliniere accesibilă `::after` (`border-block-end` vizibilă inclusiv în `forced-colors`) și contrast complet atât în Light Mode, cât și în Dark Mode.
  2. **Toate barele de taburi și sub-taburi pe un singur rând (`flex-nowrap overflow-x-auto no-scrollbar`) și complet rotunjite (`rounded-full`)**:
     - `TmsOperationsView.tsx`: bara celor 4 taburi (`Flotă`, `Șoferi & Tahograf`, `Clienți`, `Facturare`) + containerul capsulă exterior + toate butoanele din Șoferi, Clienți, Facturare și modale.
     - `App.tsx`: meniul lateral desktop, bara de sub-taburi de sus (`Calendar 7 zile · Grupaje & disponibilități · Schimburi de remorci · Oferte clienți`, `Comenzi & curse · Vedere șofer`), dock-ul mobil și meniul mobil.
     - `FleetVinAndDossierModal.tsx`, `TruckShowroom3D.tsx`, `VehiclePdfViewerModal.tsx`: cele 4 taburi din Dosarul Tehnic, etichetele `VIN / Euro / Culoare`, comutatorul `3D 360° | Poză`, unghiurile `Față | Profil | Spate`, `Rotire`, `Vezi CIV PDF`, bara de filtre `Mașinile mele`, comutatorul `Carduri | Listă`, `Compact`, `CIV PDF` și toate butoanele din modale.
     - `OrdersAndTripsView.tsx`, `Planning7DaysView.tsx`, `TrailerSwapView.tsx`, `ClientOffersView.tsx`, `CmrAndInvoiceModal.tsx`, `DriverPortalView.tsx`, `EuropeLiveMap.tsx`, `LoginView.tsx`, `TodayView.tsx`, `SmartGroupageView.tsx`, `ControlCenterView.tsx`, `OrderDecisionModal.tsx`, `ClientDropdownSelect.tsx`, `GoogleMapsAddressInput.tsx`: toate butoanele de acțiune, filtrele, pașii wizard și controalele de pe hartă trecute pe `rounded-full`.
- **Fișiere:** `src/index.css`, `src/App.tsx`, `src/components/TmsOperationsView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/TruckShowroom3D.tsx`, `src/components/VehiclePdfViewerModal.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/TrailerSwapView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/CmrAndInvoiceModal.tsx`, `src/components/DriverPortalView.tsx`, `src/components/EuropeLiveMap.tsx`, `src/components/LoginView.tsx`, `src/components/TodayView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/ControlCenterView.tsx`, `src/components/OrderDecisionModal.tsx`, `src/components/ClientDropdownSelect.tsx`, `src/components/GoogleMapsAddressInput.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat vizual în Chrome (Light + Dark, `Flotă`, `Dosar 3D`, `Planificare`, `Comenzi & curse`, `Login`, 0 erori consolă)

### 2026-11-10 22:39 — Aliniere 100% culori oficiale, motorizări, rezervoare și ani de fabricație din toate cele 43 de Cărți de Identitate RAR CIV (`FleetVinAndDossierModal.tsx`, `TruckShowroom3D.tsx`, `public/fleet/`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Verificat toate cele 43 de PDF-uri RAR CIV scanate din `public/acte-flota/`** (rubricile `R. Culoare` / `18 Culoarea`, `D.2 / D.3`, `P.2`, `52 Capacitatea rezervorului`, `2. An fabricație`) și eliminat orice culoare pusă din oficiu în `KNOWN_VIN_CATALOG`, `FLEET_VIN_DATABASE` și `INITIAL_MASINILE_MELE` (`localStorage` migrat la `bluetrans_masinile_mele_v6`):
     - **10 culori corectate conform CIV RAR**: `B 166 STS` (`ALB`), `B 871 STS` (`ALB`), `BH 12 STS` (`ALB`), `BH 30 STS` (`ALB`), `BH 49 STS` (`ALB`), `BH 72 STS` (`ALB`), `IF 20 STS` (`ALB`), `IF 12 STS` (`GRI`), `BH 81 STS` Sprinter Frigo (`NEGRU`) și semiremorca `BH 33 STS` (`ALBASTRU`).
     - **Motorizări / modele și ani CIV aliniați**: `B 166 STS` & `B 871 STS` (`Scania R 460`, `338 kW`, `615+570 L`), `B 560 STS` (`Scania S 560`, `412 kW`), `IF 12 STS` (`Scania R 450`, `331 kW`), `IF 30 BTS` (`Scania S 450`, `331 kW`), `BH 49 STS` (`Volvo FH 460`, `345 kW`), `BH 46 STS` (`2024`, `405 kW`), plus anii reali din CIV pe cele 10 semiremorci cu caracterul 10 `0` în VIN (`BH 75 STS` `2015`, `BH 67 STS` `2018`, `BH 69 STS` `2009`, `BH 74 STS` `2012`, `BH 91 STS` `2018`, `BH 45 STS` `2013`, `BH 06 XTS` `2017`, `BH 33 STS` `2011`, `BH 47 STS` `2006`, `BH 52 STS` `2009`).
  2. **9 fotografii OEM de studio noi în `public/fleet/`** potrivite 1:1 pe model + culoarea din CIV (`scania-r-nextgen-white.jpg`, `scania-s-nextgen-white.jpg`, `scania-r-nextgen-grey.jpg`, `scania-r-streamline-white.jpg`, `volvo-fh-white.jpg`, `sprinter-frigo-black.jpg`, `dacia-logan-2024-blue.jpg`, `mercedes-c250-w204-black.jpg`, `schmitz-reefer-blue.jpg`), cu colantare albă `BLUE TRANS SPEDITION` pe `BH 33 STS` atât în modul `Poză`, cât și în Showroom-ul 3D 360° (`trailerOemHex`) și pe ansamblul cuplat 16.5m, plus ecuson grilă dinamic (`R 460`, `R 450`, `S 450`, `S 560`, `FH 460`, `FH 540`) în `TruckShowroom3D.tsx`.
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`, `src/components/TruckShowroom3D.tsx`, `public/fleet/*.jpg` (9 imagini noi)
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat vizual în Chrome (Light + Dark, `B 871 STS` Alb `R 460`, `IF 12 STS` Gri `R 450`, `BH 33 STS` Albastru `2011`, `BH 81 STS` Negru, `B 102 STS` Albastru, `BH 01 STS` Negru, 0 imagini rupte, 0 erori consolă)

### 2026-11-10 22:04 — Colantare corporativă denumire companie pe semiremorci în Showroom 3D 360°, fotografii de studio și carduri Flotă (`TruckShowroom3D.tsx`, `FleetVinAndDossierModal.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Showroom 3D 360° (`src/components/TruckShowroom3D.tsx`)**: adăugat inscripționarea corporativă pe ambele pereți laterali de 13.6m (`createReeferSideTexture`, calibrată la raportul UV 12.65m × 2.66m și filtrare anizotropică `16x`) și pe ușile duble din spate (`createReeferRearDoorsTexture`, plăci corporative sub tijele de închidere din inox), atât pe **Tab 2 (`Semiremorcă`)**, cât și pe **Tab 3 (`Ansamblu, anvelope & acte`)** (ansamblul cuplat 16.5m):
     - pentru semiremorcile **BLUE TRANS SPEDITION**: **`BLUE TRANS SPEDITION`** cu chevroane aerodinamice și banda `INTERNATIONAL FRIGO & BI-TEMP LOGISTICS · ROMÂNIA`;
     - pentru semiremorcile **SCANDEXPRES** (ex. `BH 75 STS`, `BH 05 XTS`, `BH 02 XTS`, `BH 03 XTS`): **`SCANDEXPRES`** cu banda `BLUE TRANS SPEDITION GROUP · FRIGO & BI-TEMP LOGISTICS`.
  2. **Fotografii de studio (`Poză`) & Carduri Flotă (`src/components/FleetVinAndDossierModal.tsx`)**: creat componenta `TrailerPhotoWithLivery` care aplică colantarea în perspectivă reală (`mix-blend-mode: multiply`, păstrând reflexiile și îmbinările panourilor Ferroplast/Duoplex) peste fotografiile Schmitz Cargobull și Krone Cool Liner (în Dosar și pe miniaturile cardurilor din **Flotă → Mașinile mele**), actualizat randările 2D SVG de rezervă și adăugat insigna companiei în antetul și caseta `Companie & Producător` din fișa tehnică a semiremorcii.
- **Fișiere:** `src/components/TruckShowroom3D.tsx`, `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat vizual în Chrome (Light + Dark, Showroom 3D lateral + uși spate + ansamblu 16.5m + mod `Poză` Schmitz/Krone + carduri `Mașinile mele`)

### 2026-11-10 21:43 — Integrare completă a celor 43 de Cărți de Identitate (CIV PDF) pe număr de înmatriculare (`fleetDocuments.ts`, `VehiclePdfViewerModal.tsx`, `FleetVinAndDossierModal.tsx`, `DriverPortalView.tsx`, `vite.config.ts`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Catalog dinamic PDF (`src/data/fleetDocuments.ts` + pluginul `acteFlotaSyncPlugin` din `vite.config.ts`)**: conectat toate cele **43 de fișiere `.pdf` reale** din `public/acte-flota/` pe număr de înmatriculare (inclusiv fișierele cu spații duble gen `CIV - B 506  STS.pdf` sau fără spații gen `CIV-B166STS.pdf`, `CIV-B871STS.pdf`), generat automat `public/acte-flota/index.json` la pornire și la cerere, plus endpoint local `POST /api/acte-flota/upload` pentru încărcarea de PDF-uri noi direct din aplicație în `public/acte-flota/`.
  2. **Vizualizator PDF integrat în aplicație (`src/components/VehiclePdfViewerModal.tsx`)**: fereastră modală nativă `<dialog closedby="any">` deschisă cu `showModal()` (cu fallback click-outside pe coordonate pentru browsere fără `closedBy`), previzualizare PDF nativă în pagină (`#view=FitH`), deschidere în filă nouă, descărcare PDF originală și buton `+ Adaugă PDF` (CIV / Talon / ITP / RCA / CASCO / ATP / Licență).
  3. **Acces în 1 click peste tot în aplicație**:
     - În **Flotă → Mașinile mele** (`MasinileMeleFleetBoard`): filtru dedicat `43 cărți CIV (PDF)`, buton `CIV PDF` pe fiecare card și în tabelul `Listă`, precum și în fereastra de detalii `RCA / CASCO / CMR / Leasing`.
     - În **Dosarul Tehnic 3D (`VehicleDossierModal`)**: bară `Vezi CIV PDF` + descărcare rapidă pe Tab 1 (`Cap tractor` / `Autoturism` / `Autoutilitară 3.5t`), Tab 2 (`Semiremorcă`) și Tab 3 (`Ansamblu, anvelope & acte`), păstrând strict pe un singur rând toate cele 4 taburi și etichetele VIN/Euro/Culoare.
     - În **Portal Șofer (`DriverPortalView.tsx`)**: butoane rapide `CIV Cap Tractor` și `CIV Semiremorcă` pe cardul camionului alocat.
  4. **Aliniere 1:1 cu datele reale din cărțile RAR CIV scanate** (păstrând neschimbate totalurile operaționale `20 capete tractor` și `16 semiremorci` din `getRealFleet()`): adăugate cele 3 autoturisme M1 (`B 102 STS`, `B 196 STS` Dacia Logan III 2024, `BH 01 STS` Mercedes C 250 CDI), actualizate `BH 81 STS` (`Mercedes-Benz Sprinter 316 CDI Frigo 3.5t`, VIN `WDB9061531N496201`) și `BH 41 STS` (`Volvo FH 460 EEV`, VIN `YV2AG20A3EB683074`) conform CIV-urilor reale, și înregistrate separat `IF 58 STS`, `IF 71 STS`, `IF 02 XTS`, `IF 78 STS` și `BH 03 XTS` cu seriile lor reale de șasiu.
- **Fișiere:** `vite.config.ts`, `src/data/fleetDocuments.ts` (nou), `src/components/VehiclePdfViewerModal.tsx` (nou), `src/components/FleetVinAndDossierModal.tsx`, `src/components/DriverPortalView.tsx`, `src/index.css`, `public/acte-flota/index.json` (generat automat)
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat vizual în Chrome (Light + Dark, Carduri + Listă + Dosar 3D + previzualizare PDF real scanat)

### 2026-11-10 20:59 — Showroom 3D interactiv 360° (Three.js + WebGL + suport .glb) în Dosarul vehiculului (`TruckShowroom3D.tsx`, `FleetVinAndDossierModal.tsx`, `public/models/`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. Construit vizualizatorul **Showroom 3D 360°** (`src/components/TruckShowroom3D.tsx`) cu `Three.js` (`OrbitControls`, `RoomEnvironment` PBR metallic clearcoat, platou rotativ de showroom cu inel LED, jante Alcoa 22.5", roți duble pe puntea motoare, șa de cuplare Jost, furtunuri spiralate aer/EBS în spatele cabinei, plăcuțe 3D `RO` cu numărul real al mașinii și vopsea metalizată sincronizată live cu seria VIN):
     - **Tab 1 (`Cap tractor`)**: modele 3D dedicate pentru **Scania NextGen Highline (R/S)** și **Volvo FH Globetrotter XL** (configurații `4x2` și `6x2`), cu unghiuri rapide (`Față`, `Profil`, `Spate / Șa`) și buton `Rotire / Pauză`.
     - **Tab 2 (`Semiremorcă`)**: semiremorcă frigorifică Bi-Temp 13.6m (**Schmitz Cargobull S.KO Cool** / **Krone Cool Liner**) cu agregat 3D Thermo King, ladă de paleți, picioare de calare, 3 axe și uși duble spate cu 4 tije din inox (`Uși spate`).
     - **Tab 3 (`Ansamblu, anvelope & acte`)**: ansamblul complet cuplat 16.5m (cap tractor + semiremorcă pe șaua de cuplare) rotativ 360°.
  2. Adăugat comutatorul instant **`3D 360° | Poză`** în colțul din dreapta-sus al scenei (fără a afecta barele pe un singur rând) + suport nativ `GLTFLoader` prin `public/models/manifest.json` dacă se adaugă ulterior fișiere CAD `.glb` externe în `public/models/`.
- **Fișiere:** `src/components/TruckShowroom3D.tsx` (nou), `src/components/FleetVinAndDossierModal.tsx`, `public/models/manifest.json` (nou), `public/models/README.txt` (nou), `package.json`, `package-lock.json`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat vizual în Chrome (Light + Dark, Scania + Volvo + Semiremorcă + Ansamblu 16.5m + comutator `3D 360° / Poză`)

### 2026-11-10 20:26 — Toate barele din Dosarul vehiculului (cele 4 taburi + etichetele VIN/Euro/Culoare din ambele secțiuni + titlul ferestrei) pe un singur rând (`FleetVinAndDossierModal.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Trecut pe un singur rând (`flex-nowrap` + denumirea românească curată a culorii fără dublura în engleză): (1) bara celor 4 taburi (`Cap tractor` · `Semiremorcă` · `Ansamblu, anvelope & acte` · `Editează VIN & date`), (2) bara cu cele 3 etichete de deasupra pozei (`VIN: ...` · `Euro 6d · 2018` · `🔵 Albastru Metalizat`) atât în secțiunea **Cap tractor**, cât și în secțiunea **Semiremorcă**, (3) bara de sub poză și (4) titlul ferestrei modale (fără ruperea lui `STS` pe rândul 2).
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit `🟢 VERDE` (21/21) · verificat în browser pe ambele taburi (Cap tractor + Semiremorcă)

### 2026-11-10 20:20 — Cele 4 taburi din Dosarul vehiculului pe un singur rând (`FleetVinAndDossierModal.tsx`, `i18n.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Scurtat etichetele celor 4 taburi din fereastra Dosarului tehnic (`Cap tractor (IF 96 STS)` · `Semiremorcă (BH 75 STS)` · `Ansamblu, anvelope & acte` · `Editează VIN & date`) și trecut containerul pe `flex-nowrap` ca să încapă toate pe un singur rând fără să mai sară pe rândul 2.
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`, `src/i18n/i18n.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit `🟢 VERDE` (21/21) · verificat în browser (Light Mode)

### 2026-11-10 20:15 — Calcul real distanță rutieră fără „680 km (+14 km)” fals + refacere completă a paginii „Schimburi de remorci” (`Planning7DaysView.tsx`, `GoogleMapsAddressInput.tsx`, `OrdersAndTripsView.tsx`, `EuropeLiveMap.tsx`, `TrailerSwapView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminat „680 km (+14 km)” fals și clarificat ocolul de grupaj:** „Groningen” lipsea din lista de 30 de orașe, motiv pentru care codul cădea pe un fallback fix `680 km`, iar pentru orice comandă `< 10 LDM` adăuga mecanic `(+14 km)` fără să existe ocol și fără să scrie ce înseamnă. Acum dicționarul are peste 170 de orașe europene + coordonatele GPS învățate live din căutarea Google Maps / Photon (`lookupLearnedPlaceCoords`), `Groningen → Rotterdam` calculează distanța reală (**255 km** până în portul Waalhaven, fără ocol inventat), câmpurile necompletate afișează `—` (nu `680 km`), iar acolo unde există efectiv un ocol de la autostradă se afișează explicit `540 km · ocol 14 km` (fără `+` criptic și fără tăiere cu `...`). Pe harta live (`EuropeLiveMap.tsx`), etapele afișează `540 km (etapă 245 km)` în loc de `(+245 km)`.
  2. **Refăcut complet pagina „Schimburi de remorci” (`TrailerSwapView.tsx`) pe un singur ecran:** scoase codurile robotice (`SWAP-RO-DE-01` etc.) și paragrafele lungi duplicate; cele 4 propuneri au titluri simple în română (`Schimb reciproc de remorci`, `Tractor liber preia remorca`, `Echipaj 2 șoferi preia cursa`, `Lăsare remorcă la rampă`), plăcuțe românești reale (`EuroRoPlate`) și încap integral pe ecran alături de fluxul în 3 coloane (**Camion 1 ↔ Punctul de întâlnire + Ce remorci preiau + Butonul „Aprobă schimbul de remorci” ↔ Camion 2**), cu confirmarea ambilor șoferi și opțiunile post-schimb clare atât în Light Mode, cât și în Dark Mode.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/components/GoogleMapsAddressInput.tsx`, `src/components/OrdersAndTripsView.tsx`, `src/components/EuropeLiveMap.tsx`, `src/components/TrailerSwapView.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `vite build` OK · audit `🟢 VERDE` (21/21) · verificat vizual în browser (Light + Dark: `Groningen → Rotterdam = 255 km`, `Schimburi de remorci` pe un singur ecran)

### 2026-11-10 19:57 — Logo vectorial dinamic Blue Trans Spedition + denumirea aplicației „SFERLE TMS PRO” conform e-mailului lui Călin (`DynamicBrandLogo.tsx`, `App.tsx`, `LoginView.tsx`, `index.css`, `index.html`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. Verificat e-mailul oficial de la Călin Sferle / Blue Trans Spedition și cele 5 capturi anexate: denumirea cerută explicit este **„SFERLE TMS PRO”** (*„Vă contactăm din partea BLUE TRANS SPEDITION în legătură cu SFERLE TMS PRO, un proiect de software propriu pentru transporturi rutiere...”*). Actualizat titlul aplicației în meniul lateral, ecranul de login, `<title>` din `index.html`, modale și traducerile `i18n.tsx`.
  2. Creat componenta vectorială `DynamicBrandLogo.tsx` direct din curbele originale ale logo-ului Blue Trans Spedition (`bts-logo.svg`), fără chenarul alb lipit peste fundal: puls aerodinamic secvențial pe cele 4 linii de viteză ale semiremorcii, reflexie de lumină (sheen) peste cabină, linie de rulare pe autostradă, micro-suspensie și adaptare automată Light Mode (`#004aad`) / Dark Mode (`#e2e8f0`).
  3. Readus bara de sus la `64px` și trecut `<nav>` din sidebar pe `flex-1 min-h-0` pentru a nu tăia niciodată itemii din meniu.
- **Fișiere:** `src/components/DynamicBrandLogo.tsx` (nou), `src/App.tsx`, `src/components/LoginView.tsx`, `src/index.css`, `index.html`, `src/components/OrdersAndTripsView.tsx`, `src/components/AnalysisAndScenariosView.tsx`, `src/i18n/i18n.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit `🟢 VERDE` (21/21) · verificat vizual în browser (Light + Dark, Dashboard + Login)

### 2026-11-10 22:25 — Logo mai mare în aplicație (`App.tsx`, `LoginView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Logo-ul Blue Trans Spedition din meniul lateral are acum 70 px înălțime (înainte 46); bara de sus pe desktop și antetul meniului au 88 px ca să rămână aliniate. Pe mobil logo-ul are 44 px (înainte 36), iar pe pagina de login 80 px (înainte 52).
- **Fișiere:** `src/App.tsx`, `src/components/LoginView.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · captură în browser (mod luminos) verificată

### 2026-11-10 22:15 — Pagina de start redenumită „Dashboard” (`App.tsx`, `TodayView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** La cererea utilizatorului, „Start” a devenit „Dashboard” în meniu (sub-titlu „De făcut azi”) și în titlul paginii. Conținutul nu s-a schimbat.
- **Fișiere:** `src/App.tsx`, `src/components/TodayView.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK

### 2026-11-10 22:10 — Redenumit „Ce am de făcut azi” în „Start” (`App.tsx`, `TodayView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Numele paginii de start era lung și neclar. În meniu și în titlul paginii se numește acum „Start”, cu sub-titlul „De făcut azi”. Conținutul paginii nu s-a schimbat.
- **Fișiere:** `src/App.tsx`, `src/components/TodayView.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK

### 2026-11-10 22:00 — Pagina de start „Ce am de făcut azi”, meniu redus de la 8 la 5 pagini, etichete DEMO (`TodayView.tsx`, `DemoBadge.tsx`, `App.tsx`, `FleetVinAndDossierModal.tsx`, `TmsOperationsView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. Pagină nouă de start **„Ce am de făcut azi”** (prima din meniu, implicită la login/refresh nou): 3 contoare (de plasat / de răspuns / probleme), lista „De plasat” cu recomandare + „Unde o pun?” (motorul LDM), lista „De răspuns” cu Acceptă / Contraofertă / Refuză (aceleași handler-e din App), „Probleme” (RCA/CASCO/CMR reale expirate sau ≤14 zile + șoferi sub 2 h de condus) și „Flota azi” (16 remorci / 20 capete tractor reale).
  2. Meniul are acum 5 pagini: Ce am de făcut azi · Planificare · Comenzi & curse · Flotă · Control Center. Grupaje, Swap și Oferte clienți sunt file în Planificare; „Vedere șofer” e filă în Comenzi & curse; Clienți e deja filă în Flotă. ID-urile vechi de tab (`groupage`, `swap`, `offers`, `clients`, `driver`) merg în continuare. Rolul FINANCIAR intră pe „Oferte clienți”; rolul ȘOFER vede doar Portal Șofer.
  3. Etichetă **DEMO** (pastilă galbenă, ambele teme) pe tot ce e date de test: comenzi, oferte, calendar/curse, grupaje, swap, KPI-uri și GPS din Control Center, portal șofer, filele Șoferi & Tahograf / Clienți / Facturare, culorile și pozele camioanelor. Datele reale (plăcuțe, VIN, RCA/CASCO/CMR/leasing, 16+20) nu au etichetă.
  Notă: „Unde o pun?” din pagina Azi actualizează capacitatea remorcii, dar nu creează card în calendar (cardul se creează doar din Planificare).
- **Fișiere:** `src/components/TodayView.tsx` (nou), `src/components/DemoBadge.tsx` (nou), `src/App.tsx`, `src/components/FleetVinAndDossierModal.tsx` (`getFleetDocAlerts`, badge DEMO), `src/components/TmsOperationsView.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde 21/21 · test în browser (dark + light, toate paginile; plasare comandă, accept/contraofertă, file, refresh, roluri FINANCIAR și ȘOFER). Eroare veche non-fatală în consolă pe Portal Șofer: `_leaflet_pos` (harta din `EuropeLiveMap`).

### 2026-11-10 21:10 — Toată flota reală în Planning: 16 remorci + 20 capete tractor, alese independent (`Planning7DaysView.tsx`, `FleetVinAndDossierModal.tsx`, `ControlCenterView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. În „Creare rapidă în celulă” dropdown-ul „Ansamblu” avea doar cele 7 ansambluri din date demo. Acum sunt două câmpuri: **Remorcă** (toate cele 16 remorci active din flota reală: 7 cu șofer și curse în plan + 9 „fără cursă alocată”) și **Cap tractor** (toate cele 20: 7 cu șofer în plan + 13 libere). Nu s-au inventat perechi sau șoferi pentru restul flotei.
  2. Cardul din calendar păstrează capul tractor ales (`tractorPlate`) și arată cele două plăcuțe.
  3. În panoul „Camioane & Remorci” a apărut secțiunea „Restul flotei · fără cursă alocată” cu plăcuțele celor 9 remorci și 13 capete tractor rămase.
  4. Pentru o remorcă fără traseu GPS în sistem, fereastra de detalii nu mai împrumută harta și traseul altei remorci (înainte afișa traseul TR-4821 al lui BH 67 STS); arată un mesaj și ascunde tahograful inventat.
  5. Control Center: „Remorci” arată acum 16 (flota reală activă) și „20 capete tractor”, în loc de 25 inventat.
  Notă: perechile cap tractor + remorcă și șoferii pentru restul flotei nu sunt în tabelul Google Sheet folosit; până se primesc, rămân alese manual la creare.
- **Fișiere:** `src/components/Planning7DaysView.tsx`, `src/components/FleetVinAndDossierModal.tsx`, `src/components/ControlCenterView.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · test în browser: dropdown-uri 16 / 20 opțiuni, card BH 49 STS + BH 59 STS creat, fereastra de detalii se deschide fără erori

### 2026-11-10 20:50 — Câmpul de adresă: lista de sugestii nu mai e tăiată de fereastră, doar locuri din Europa, etichete pe un rând, iconița de pin vizibilă (`GoogleMapsAddressInput.tsx`, `ClientOffersView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. Lista „Sugestii adrese & hub-uri” se afișează acum deasupra ferestrei (portal, poziție fixă sub câmp), nu mai e tăiată de marginea ferestrei și nu mai acoperă câmpurile LDM / Temp / Preț. Se închide la click în afară.
  2. Căutarea live (Photon) este limitată la Europa (casetă geografică + coduri de țară europene), ca să nu mai apară rezultate precum „Altamira, Brazilia”. Hub-urile proprii apar primele.
  3. Etichetele „Încărcare” / „Descărcare” sunt scurte, iar linkul „Google Maps” rămâne pe un rând (înainte se rupea pe 2–3 rânduri).
  4. Iconița de pin roșu din câmp era acoperită de câmpul de text; acum se vede.
  Modificarea se aplică peste tot unde se folosește câmpul de adresă (fereastra „Simulează ofertă”, Planning, Comenzi & curse).
- **Fișiere:** `src/components/GoogleMapsAddressInput.tsx`, `src/components/ClientOffersView.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · test în browser (Mod Luminos): tastat „Vien” → Viena (hub propriu) apare primul, apoi doar locuri europene; lista nu e tăiată

### 2026-11-10 20:35 — Header-ul nu mai stă deasupra ferestrelor modale (`App.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Header-ul avea `z-[1100]` (adăugat pentru meniul „Atenție”, scos între timp), așa că rămânea luminos, deasupra fundalului întunecat al ferestrelor modale (ex. „Submit Your Shipment & Offer Your Rate” la „Simulează ofertă nouă de la client”). S-a scos `z-[1100]`; acum fundalul modal acoperă și header-ul.
- **Fișiere:** `src/App.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · verificat în browser (Mod Luminos, fereastra „Simulează ofertă”)

### 2026-11-10 20:25 — Scos butonul „+ Comandă” din header (`App.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** La cererea utilizatorului s-a scos butonul „+ Comandă” din bara de sus. Comenzile noi se creează în continuare din pagina „Comenzi & curse” (butonul „Comandă nouă”) și din „Comenzi în așteptare” din Planning.
- **Fișiere:** `src/App.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · verificat în browser

### 2026-11-10 20:15 — Scoase butoanele „Atenție” și „Istoric” din header (`App.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** La cererea utilizatorului (header aglomerat) s-au scos din bara de sus butoanele „Atenție” și „Istoric”, adăugate anterior fără să fi fost cerute (eticheta „Atenție” era și invizibilă în Mod Luminos). Rămân în header: căutare, „Oferte”, „+ Comandă”, limbă, temă, deconectare. Înregistrarea modificărilor continuă în fundal (`bluetrans_audit_v1`), dar nu mai există buton pentru a o deschide; componentele `AttentionMenu` și `AuditLogModal` au rămas în cod.
- **Fișiere:** `src/App.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde

### 2026-11-10 20:05 — Plăcuță de înmatriculare românească (bandă UE „RO” + număr) în „Mașinile mele” (`EuroRoPlate.tsx`, `FleetVinAndDossierModal.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Numărul vehiculului din cardurile „Mașinile mele” și din rândurile vederii Listă apare acum ca plăcuță de înmatriculare românească (bandă albastră cu stea și „RO”, număr pe fond alb), în aceeași formă ca în Planning, Control Center și hartă. Componentă nouă reutilizabilă: `src/components/EuroRoPlate.tsx` (mărimi `lg` pentru carduri, `sm` pentru tabel).
- **Fișiere:** `src/components/EuroRoPlate.tsx`, `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · verificat în browser (carduri și listă, mod întunecat și luminos)

### 2026-11-10 19:55 — Poză realistă a modelului, în culoarea decodată din VIN, la fiecare vehicul (`FleetVinAndDossierModal.tsx`, `public/fleet/*.jpg`)
- **Autor:** Antigravity
- **Ce s-a făcut:** În „Mașinile mele” (carduri) și în Dosarul vehiculului, desenul generic de camion a fost înlocuit cu o imagine realistă a modelului, aleasă automat din VIN (`getFleetPhoto`): modelul decodat + culoarea decodată → imaginea potrivită. Imagini în `public/fleet/`: `scania-r-streamline-blue`, `scania-r-nextgen-blue`, `scania-s-nextgen-blue`, `volvo-fh-2013-silver`, `volvo-fh-2018-navy`, `volvo-fh-2025-blue`, `schmitz-reefer-white`, `krone-reefer-white` (imagini generate, 3/4 față-stânga, fundal de studio). Dacă pentru o combinație model + culoare nu există imagine (ex. un VIN nou introdus), rămâne randarea SVG în culoarea din VIN. Miniatura din card a fost mărită la 132×92 px.
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`, `public/fleet/*.jpg`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · verificat în browser (Scania R/S, Volvo albastru / bleumarin / argintiu, Schmitz; Dosar vehicul)

### 2026-11-10 19:35 — Curățenie în antetele tuturor paginilor: mai puțin text, fără butoane dublate (`ControlCenterView`, `SmartGroupageView`, `ClientOffersView`, `OrdersAndTripsView`, `TrailerSwapView`, `DriverPortalView`, `TmsOperationsView`, `EuropeLiveMap`)
- **Autor:** Antigravity
- **Ce s-a făcut:** La cererea utilizatorului (text care nu se mai termină, butoane și informații dublate) s-au scos din antetele paginilor etichetele-pastilă și paragrafele explicative, iar titlurile au fost scurtate: Control Center, Grupaje & disponibilități, Oferte clienți, Comenzi & curse, Schimburi de remorci, Clienți & contracte. În Control Center s-au scos cele 3 butoane care repetau meniul din stânga (Planning 7 Zile, Trailer Swap, Oferte Clienți), titlul lung „Trasee rutiere… Coridoare rutiere reale: M35 → …” de deasupra hărții și textul „Direcție planificată și descărcări pe traseu” repetat pe fiecare remorcă. În Portalul Șofer s-a scos doar paragraful explicativ. La „Comandă nouă” s-a scos „+” dublat (era și iconiță, și text). Nicio funcție nu a fost scoasă.
- **Fișiere:** `src/components/ControlCenterView.tsx`, `SmartGroupageView.tsx`, `ClientOffersView.tsx`, `OrdersAndTripsView.tsx`, `TrailerSwapView.tsx`, `DriverPortalView.tsx`, `TmsOperationsView.tsx`, `EuropeLiveMap.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · capturi verificate pe toate paginile (Control Center, Groupage, Swap, Portal Șofer, Oferte, Comenzi, Clienți)

### 2026-11-10 19:15 — Pagina Flotă pusă în ordine: scoase duplicatele, mai puțin text (`TmsOperationsView.tsx`, `FleetVinAndDossierModal.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** La cererea utilizatorului (informații și butoane dublate, text prea mult):
  1. Scos din pagina Flotă tabelul „Fișa Tehnică a Flotei” (Norma Euro, VIN, culoare, kilometraj, ITP/RCA/ATP, senzori frigo, cu butoanele „Fișă Camion / Fișă Remorcă / Editează”): toate datele sunt în Dosarul vehiculului (click pe vehicul în „Mașinile mele”).
  2. Scos din pagina Flotă widgetul „Decodor serie șasiu (VIN)”: modelul și culoarea se iau deja automat din VIN în „Mașinile mele” și în Dosar.
  3. Antetul paginii: scos titlul lung și rândul de text; rămân doar cele 4 taburi cu nume scurte: Flotă · Șoferi & Tahograf · Clienți (N) · Facturare.
  4. Subtitlul „Mașinile mele” scurtat la o singură propoziție.
  Codul componentelor scoase a rămas în fișiere, nelegat de pagină.
- **Fișiere:** `src/components/TmsOperationsView.tsx`, `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · verificat în browser (pagina Flotă și Dosarul vehiculului se deschid, fără erori)

### 2026-11-10 19:05 — Scos panoul „Adaugă mașină” din pagina Flotă; „Mașinile mele” pe toată lățimea (`FleetVinAndDossierModal.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** La cererea utilizatorului („toate mizeriile astea de aici”) s-a scos panoul „Adaugă mașină” (număr + serie VIN + „Verifică & Adaugă”), alături de cardul „Evidența flotei” scos anterior. „Mașinile mele” ocupă acum toată lățimea în ambele moduri (Carduri / Listă). Codul funcției de adăugare (`handleAddVehicleByPlateOrVin`) a rămas în fișier, nelegat de interfață.
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · verificat în browser (vederea Listă pe toată lățimea, fără erori)

### 2026-11-10 18:55 — Scoasă cardul „Evidența flotei”; lizibilitate în Mod Luminos pentru elementele noi; CASCO „Activ” corect (`FleetVinAndDossierModal.tsx`, `AttentionMenu.tsx`, `OrderDecisionModal.tsx`, `index.css`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. La cererea utilizatorului s-a scos cardul „Evidența flotei” (sub „Adaugă mașină”).
  2. Comutatorul Carduri / Listă: eticheta „Listă” era alb pe alb în Mod Luminos; acum folosește același stil ca butonul „Compact” (vizibil în ambele moduri).
  3. Antetul tabelului din vederea Listă și caseta de avertisment din „Unde pun comanda?” au culori separate pentru Mod Luminos (clase în `index.css`).
  4. Meniul „Atenție” se închide la click în afara lui sau la Esc (overlay-ul fix nu acoperea pagina din cauza `backdrop-filter` pe header).
  5. **Bug CASCO:** polițele marcate „26.09.2023-Activ” erau tratate ca expirate („-1141 zile” roșu); acum arată „Activ” (verde), fiindcă data din text e începutul, nu sfârșitul.
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`, `src/components/AttentionMenu.tsx`, `src/components/OrderDecisionModal.tsx`, `src/index.css`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · capturi în Mod Luminos verificate (listă, modal, istoric, meniu Atenție)

### 2026-11-10 18:45 — „Mașinile mele”: comutator Carduri / Listă (tabel clasic stil macOS Tahoe) cu rânduri pe pagină selectabile și total (`FleetVinAndDossierModal.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** În toolbar-ul „Mașinile mele” s-a adăugat comutatorul **Carduri | Listă** (alegerea se păstrează după refresh). Vederea **Listă** este un tabel în stil Finder / macOS Tahoe: antet fix cu blur, rânduri de 48 px cu fundal alternativ, hover albastru discret, cifre tabulare, coloană `#` cu numărul rândului, coloane sortabile (Număr, Tip, An, RCA, CASCO, CMR) cu săgeți ▲▼, chip-uri colorate RCA / CASCO / CMR / Leasing (click deschide detaliile poliței), click pe rând deschide fișa vehiculului. Subsol: **Rânduri pe pagină** (10 / 25 / 50 / Toate), **„1–10 din 39”** (cu totalul flotei când sunt filtre) și navigare ‹ ›. În modul Listă tabelul ocupă toată lățimea, iar „Adaugă mașină” și „Evidența flotei” trec dedesubt. Vederea Carduri e neschimbată.
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · test în browser (headless): comutator, 10 rânduri pe pagină, „1–10 din 39”, sortare după RCA — fără erori

### 2026-11-10 18:30 — „Atenție” (alerte în aplicație), Istoric modificări, oferte acceptate în calendar, disponibilitate 1/3/7 zile cu stări (`attention.ts`, `AttentionMenu.tsx`, `AuditLogModal.tsx`, `App.tsx`, `Planning7DaysView.tsx`, `SmartGroupageView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Buton „Atenție” în header:** listă scurtă (max 8) cu ce cere o decizie, cele mai grave primele: comenzi care nu încap nicăieri, oferte în așteptare (cu conflict de capacitate), șoferi cu mai puțin de 2 h de condus, remorci cu ≥ 4 LDM liberi. Click pe un rând duce la pagina unde se rezolvă. Sunt alerte în aplicație, nu notificări push.
  2. **Buton „Istoric” în header:** înregistrează cine, ce și când (comenzi alocate, oferte acceptate / contraofertate / refuzate / primite, schimburi de remorci, grupaje acceptate). Salvat în `localStorage` (`bluetrans_audit_v1`), ultimele 200.
  3. **Oferta acceptată apare ca card violet în calendarul Planning** (înainte se actualiza doar LDM).
  4. **Disponibilități viitoare:** filtru 1 / 3 / 7 zile și etichete de stare Confirmat / Estimat / Simulat (derivate din starea existentă a sloturilor: grupaj parțial → Confirmat, liberă după descărcare → Estimat, eliberată prin swap → Simulat).
  5. Header-ul are `z-[1100]` ca meniul „Atenție” să stea deasupra conținutului.
- **Fișiere:** `src/data/attention.ts`, `src/components/AttentionMenu.tsx`, `src/components/AuditLogModal.tsx`, `src/App.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/SmartGroupageView.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · test în browser (headless): meniul Atenție, acceptare ofertă → card în calendar, Istoric cu intrare, filtru 1 zi la disponibilitate — fără erori

### 2026-11-10 18:15 — Planning: „Unde o pun?” cu recomandare și simulare A/B/C, alocare pe segmentele corecte, comandă demo Viena→Köln (`ldmEngine.ts`, `OrderDecisionModal.tsx`, `Planning7DaysView.tsx`, `App.tsx`, `mockData.ts`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Motor LDM (`src/data/ldmEngine.ts`, funcții pure):** verifică pe fiecare segment al traseului comenzii LDM total, LDM în zona termică potrivită, greutate; Soft-Lock-ul unei oferte în așteptare dă doar avertisment, nu blochează.
  2. **Fereastra „Unde pun comanda?” (`OrderDecisionModal.tsx`):** buton „Unde o pun?” pe fiecare comandă în așteptare; arată până la 3 variante (A/B/C) cu „Recomandat”, capacitate înainte → după pe segmente, venit − cost = câștig estimat și motivele pentru remorcile care nu merg. Simularea nu modifică planul; doar „Confirmă” îl modifică (adaugă card în calendar + actualizează LDM).
  3. **Rând de recomandare** pe fiecare comandă din „Comenzi în așteptare” (ex. „✓ Încape pe BH 67 STS”).
  4. **Corecturi:** drag & drop din calendar alege acum cea mai bună remorcă (înainte punea mereu pe prima) și refuză cu motiv dacă nu încape nicăieri; alocarea (`handleAssignOrderToTrailer`) pune LDM pe segmentele traseului comenzii (înainte: ultimele 2); acceptarea unei oferte folosește traseul ofertei (înainte: segmente cu Viena/Köln scrise fix).
  5. **Comandă demo `CMD-950`** (3 LDM, Viena → Köln, +4°C) conform scenariului obligatoriu din brief.
- **Fișiere:** `src/data/ldmEngine.ts`, `src/components/OrderDecisionModal.tsx`, `src/components/Planning7DaysView.tsx`, `src/App.tsx`, `src/data/mockData.ts`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · test în browser (headless): fereastra se deschide, „Confirmă” adaugă comanda și arată mesajul; acceptarea unei oferte rulează fără erori

### 2026-11-10 18:10 — Logo original Blue Trans Spedition (întreg, cu text) în sidebar, header mobil și login (`App.tsx`, `LoginView.tsx`, `public/bts-logo.svg`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Logo-ul original `bts_logo_sv.svg` de pe bluetranspedition.com (camion + „BLUE TRANS SPEDITION”) este pus întreg, pe card alb, în locul iconiței camion. Desenul nu e modificat, doar `viewBox`-ul e tăiat pe conținut (fără spațiul alb din jur). În sidebar apare logo-ul + „TMS”.
- **Fișiere:** `public/bts-logo.svg`, `src/App.tsx`, `src/components/LoginView.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde · verificat vizual pe ecranul de login

### 2026-11-10 18:05 — Scoase definitiv liniile albastre întrerupte (curenți de vânt) de pe hartă (`EuropeLiveMap.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Liniile întrerupte (`windStreams`) au fost repuse anterior din greșeală, fără cerere; acum sunt scoase complet. Rămân pe stratul de vreme doar pastilele cu iconiță + temperatură și zonele de ploaie. Nu s-a adăugat nicio vizualizare nouă de vânt.
- **Fișiere:** `src/components/EuropeLiveMap.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde

### 2026-11-10 18:00 — Carduri colorate RCA/CASCO/CMR/Leasing cu 50% mai mici (`FleetVinAndDossierModal.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** La alegerea utilizatorului, blocul de 4 carduri a fost redus la jumătate: lățime 470px → 235px, înălțime 82px → 44px, fonturi reduse proporțional (zile pe un singur rând cu „zile”).
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde

### 2026-11-10 17:55 — Scoase informațiile duplicate din rândurile „Mașinile mele” (`FleetVinAndDossierModal.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** În stânga rândului s-au scos textele care se repetau cu cardurile colorate: `· RCA: <asigurător>`, firma de leasing și `(SCANDEXPRES)` / `(BLUE TRANS SPEDITION)` din numele modelului (firma rămâne o singură dată, ca pastilă). Rămân doar cardurile colorate `RCA | CASCO | CMR | Leasing`.
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde

### 2026-11-10 17:50 — Scoasă pagina duplicat „Urmărire Live” + restul flotei reale pe hartă (poziții de test) (`App.tsx`, `EuropeLiveMap.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** La confirmarea utilizatorului, pagina „Urmărire Live” (identică cu harta din Control Center) a fost scoasă din meniu și din randare; o sesiune salvată pe `live-tracking` se mută automat pe `control`. Pe hartă s-au adăugat cele 13 capete tractor reale care nu erau în curse (`BH 50 STS`, `IF 74 STS`, `BH 49 STS`, `BH 12 STS`, `BH 30 STS`, `BH 72 STS`, `BH 81 STS`, `BH 07 XTS`, `IF 12 STS`, `IF 20 STS`, `IF 30 BTS`, `BH 41 STS`, `B 166 STS`) cu poziții de TEST (`MOCK_FLEET_POSITIONS`), până la conectarea GPS-ului real.
- **Fișiere:** `src/App.tsx`, `src/components/EuropeLiveMap.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde

### 2026-11-10 17:45 — Scos logo-ul (revenit iconița camion) + Vremea rămâne ON după pornire (`App.tsx`, `LoginView.tsx`, `EuropeLiveMap.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** La cererea utilizatorului s-a scos logo-ul adăugat anterior (sidebar, header mobil, login) și fișierul `public/bts-logo.svg`; a revenit iconița camion. Comutatorul de vreme de pe hartă își păstrează starea (`bluetrans_map_weather_on_v1`), deci dacă e ON rămâne ON.
- **Fișiere:** `src/App.tsx`, `src/components/LoginView.tsx`, `src/components/EuropeLiveMap.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde

### 2026-11-10 17:40 — Logo real Blue Trans Spedition (de pe bluetranspedition.com) în sidebar, header mobil și login
- **Autor:** Antigravity
- **Ce s-a făcut:** Descărcat `bts_logo_sv.svg` de pe site, salvat ca `public/bts-logo.svg` și folosit (camionul albastru, pe fundal alb) în locul iconiței generice `Truck` în sidebar, header mobil și ecranul de login.
- **Fișiere:** `public/bts-logo.svg`, `src/App.tsx`, `src/components/LoginView.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde

### 2026-11-10 17:35 — La refresh rămâne pe aceeași secțiune din Flotă (`TmsOperationsView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Secțiunea activă din pagina Flotă (Flotă / Tahograf / Facturare) se salvează în `localStorage` (`bluetrans_tms_section_v1`) și se restaurează la refresh. Tab-ul principal era deja salvat în `App.tsx`.
- **Fișiere:** `src/components/TmsOperationsView.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · audit verde

### 2026-11-10 17:31 — Eliminat etoll.ro / ROV / ITP / Licență din „Mașinile mele”; înlocuite cu RCA · CASCO · CMR · Leasing reale din Google Sheet (`FleetVinAndDossierModal.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:** Scos `ROV etoll.ro`, `ITP`, `Licență`, butonul `+ PLĂTEȘTE / PRELUNGEȘTE`, cardul `Notificări RAR & e-Toll` și popup-ul etoll. Rândurile au acum 4 căsuțe: `RCA | CASCO | CMR | Leasing`, cu zilele rămase calculate din datele reale (poliță, perioadă, firmă, contract). Popup-ul arată compania, nr. poliță/contract și perioada. Cheia localStorage a fost mutată pe `bluetrans_masinile_mele_v4`.
- **Fișiere:** `src/components/FleetVinAndDossierModal.tsx`
- **Ramură / Commit:** `main` (fără commit)
- **Build / Teste:** `tsc -b` OK · `run_prepush_audit.py` 21/21 — 🟢 VERDE

### 2026-11-10 16:59 — Înlocuire Completă Flotă cu cele 39 Vehicule Reale din Google Sheet (`BLUE TRANS SPEDITION` & `SCANDEXPRES`) + Decodare Automată Model & Culoare OEM din Serie VIN + Eliminare Dubluri Segmente în Detalii Cursă (`Planning7DaysView.tsx`, `FleetVinAndDossierModal.tsx`, `mockData.ts`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Înlocuirea tuturor vehiculelor fictive (mock) din întreaga aplicație cu flota 100% reală din Google Sheet (`BLUE TRANS SPEDITION` — 17 capete tractor + 16 semiremorci și `SCANDEXPRES` — 3 capete tractor + 3 semiremorci = 39 vehicule reale)**:
     - Ansamblurile active în toată aplicația sunt acum: `BH 46 STS + BH 67 STS`, `BH 56 STS + BH 69 STS`, `IF 96 STS + BH 75 STS`, `B 506 STS + BH 74 STS`, `B 507 STS + BH 91 STS`, `B 560 STS + BH 23 STS` și `B 871 STS + BH 31 STS`.
     - În [`src/components/FleetVinAndDossierModal.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/FleetVinAndDossierModal.tsx), `KNOWN_VIN_CATALOG` și `INITIAL_MASINILE_MELE` conțin toate cele **39 serii VIN reale** (`YS2S4X200S5783001` ... `WSM00000003243505`), polițele reale RCA (`Alliantz`, `GRAWE`, `HD INSURANCE PLC NICOSIA`, `GENERALI`, `OMNIASIG`, `AXERIA`, `INTERAMERICAN`, `EASY`), CASCO (`GROUPAMA`, `OMNIASIG`, `FLEXICASCO`, `LUTZ`), CMR (`LUTZ W17 3531 12` / `W17 5657 12`) și contractele de credit/leasing (`SCANIA CREDIT`, `VFS INT ROMANIA IFN`, `BT LEASING`, `BCR LEASING`, `UNICREDIT LEASING`).
  2. **Decodare automată Model & Culoare OEM direct din numărul VIN**:
     - Orice modificare a seriei VIN actualizează automat marca, modelul, anul fabricației și culoarea caroseriei OEM fără selector manual de culoare.
  3. **Eliminarea cardurilor de segmente dublate din fereastra „Detalii Cursă” ([`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx))**:
     - S-a eliminat al doilea rând de carduri (`Oradea → Budapesta`, `Budapesta → Viena`, `Viena → Köln`, `Köln → Rotterdam`) de sub `<EuropeLiveMap singleTripMode />`, păstrând un singur card curat de traseu + harta rutieră live.
- **Fișiere:**
  - `src/data/mockData.ts`
  - `src/components/FleetVinAndDossierModal.tsx`
  - `src/components/Planning7DaysView.tsx`
  - `src/components/EuropeLiveMap.tsx`
  - `src/data/highwayGeometries.ts`
  - `src/components/TmsOperationsView.tsx`
  - `src/components/OrdersAndTripsView.tsx`
  - `src/components/DriverPortalView.tsx`
  - `src/components/LoginView.tsx`
  - `src/components/AnalysisAndScenariosView.tsx`
  - `src/i18n/i18n.tsx`
  - `.agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.08s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 15:12 — Modulul „Mașinile mele” (`ITP / ROV / RCA / Licență`) cu Randări 3/4 Camion & Semiremorcă Schmitz + Fereastră Verificare RAR & Adăugare Mașină (`FleetVinAndDossierModal.tsx`, `TmsOperationsView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Interfața „Mașinile mele” în pagina de Flotă ([`src/components/FleetVinAndDossierModal.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/FleetVinAndDossierModal.tsx), [`src/components/TmsOperationsView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/TmsOperationsView.tsx))**:
     - Fiecare camion (`IF 96 STS`, `BH 50 STS`, `BH 56 STS`, `IF 74 STS`, `BH 101 BTS`, `BH 104 BTS`, `BH 108 BTS`, `BH 112 BTS`, `BH 119 BTS`) și semiremorcă frigorifică (`BH 59 STS`, `BH 61 STS`, `BH 75 STS`, `BH 67 STS`, `BH 71 STS`, `BH 82 BTS`, `BH 91 BTS`) este afișat cu **randare studio 3/4** (cap tractor în culoarea reală / semiremorcă albă Schmitz Cargobull / Krone cu agregat frigo), anul fabricației, seria VIN și blocul cu cele 4 rubrici colorate: **`ITP` | `ROV` (`etoll.ro` / `Semiremorcă`) | `RCA` | `Licență`**.
  2. **Fereastră modală interactivă pentru `ITP`, `ROV`, `RCA` și `Licență`**:
     - Click pe oricare din cele 4 căsuțe (`ITP`, `ROV`, `RCA`, `Licență`) deschide fereastra cu **zilele rămase** (ex. `136 zile rămase`), data expirării (`Expiră pe 25.03.2027` + buton `+ Prelungește 1 An`), butonul **`Găsește o stație ITP / Reînnoiește`** și butonul **`Setări mașină`** (care deschide Dosarul Tehnic Complet & VIN).
  3. **Panou lateral „Adaugă mașină” după număr de înmatriculare și serie VIN**:
     - Permite introducerea numărului (`RO | Număr`) și a seriei VIN, decodând automat marca, modelul și culoarea și adăugând vehiculul în lista „Mașinile mele”.
- **Fișiere:**
  - `src/components/FleetVinAndDossierModal.tsx`
  - `src/components/TmsOperationsView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.39s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 15:02 — Eliminare Texte Suprapuse pe Hartă & Carduri + Iconițe Vreme cu Toggle Switch + Full Screen 100% prin Portal & Card Traseu Dedesubt în Detalii Cursă (`EuropeLiveMap.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminare completă texte suprapuse (`Toate Cursele (7)`, `TR-4821` și Hartă) în [`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx)**:
     - S-a eliminat textul `{rDef.totalTechKm} km` din butoanele înguste ale cardului `Toate Cursele (7)` care se suprapunea peste numerele de înmatriculare (`BH 67 STS`).
     - În cardul de traseu (`TR-4821`), la fiecare oraș (`Oradea`, `Budapesta`, `Viena`, `Köln`, `Rotterdam`) s-a eliminat textul lung de vreme (`Parțial noros`, `Ploaie ușoară`, `Vânt de coastă`) care tăia kilometrii din stânga, păstrând **doar iconița Apple Weather + temperatura (`☀️ +11°`, `🌤️ +10°`, `🌧️ +7°`, `💨 +8°`)** lângă `LDM`.
     - S-a eliminat tile-layer-ul extern `tilecache.rainviewer.com` (care afișa tile-uri gri cu `"Zoom Level Not Supported"`) și textele lungi de pe fronturile meteo de pe hartă, înlocuindu-le cu pastile compacte `inline-flex width:max-content` doar cu iconița meteo SVG + temperatura.
  2. **Iconițe de Vreme cu Toggle Switch pe Hartă (`renderMapControlsBar`)**:
     - În colțul din dreapta-sus al hărții, butonul lung de text `"Vreme (Ploi & Vânt): ON"` și bara mare de legendă au fost înlocuite cu un **buton compact cu iconițele meteo (`🌧️` + `💨`) și un comutator vizual (toggle switch iOS)**.
  3. **Full Screen 100% real (`createPortal` în `document.body`) doar cu Harta și Traseul + Card Traseu Dedesubt în Detalii Cursă (`singleTripMode`) + Blocare Zoom Accidental**:
     - La click pe **Full Screen**, harta se deschide prin `createPortal(..., document.body)` pe tot ecranul (`100vw × 100vh`), fără să mai fie tăiată de fereastra modală și fără carduri laterale — afișând 100% doar harta și traseul.
     - În fereastra **Detalii Cursă (`singleTripMode`)**, cardul de traseu este poziționat **dedesubtul hărții (`flex-col`)**, lăsând harta pe toată lățimea.
     - Zoom-ul accidental din scroll / trackpad este strict oprit (`scrollWheelZoom: false`, `doubleClickZoom: false`).
- **Fișiere:**
  - `src/components/EuropeLiveMap.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `4.03s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 14:02 — Dosar Tehnic Complet Camion & Semiremorcă + Decodor VIN cu Randare Studio Model & Culoare OEM + Eliminare Tab Teoretic „Analiză & Scenarii” (`FleetVinAndDossierModal.tsx`, `TmsOperationsView.tsx`, `App.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminat tab-ul teoretic „Analiză & Scenarii” din meniul aplicației ([`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx))**:
     - S-a scos complet din bara laterală și din meniul mobil pagina de text teoretic/documentație (`AnalysisAndScenariosView`), redirecționând automat sesiunea spre modulul operațional **Flotă, Șoferi & Facturi**.
  2. **Dosar Tehnic Complet pe fiecare Camion și Semiremorcă ([`src/components/FleetVinAndDossierModal.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/FleetVinAndDossierModal.tsx), [`src/components/TmsOperationsView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/TmsOperationsView.tsx))**:
     - Click pe **orice rând** din tabelul Flotei (sau direct pe plăcuța de înmatriculare a **Capului Tractor** `BH 101 BTS` / **Semiremorcii** `BH 67 STS`, ori pe butoanele dedicate **`Fișă Camion`** și **`Fișă Remorcă`**) deschide acum **Dosarul Tehnic Complet (`VehicleDossierModal`)** împărțit pe 4 tab-uri:
       - `1. Fișa Cap Tractor` (VIN, culoare OEM, motorizare, cutie viteze, kilometraj CAN-Bus, revizie, consum)
       - `2. Fișa Semiremorcă Frigo` (VIN remorcă Schmitz/Krone, agregat Thermo King/Carrier, temperaturi Zona 1/Zona 2, axe/frâne, certificat ATP)
       - `3. Ansamblu Cuplat (16.5m), Anvelope & Acte` (vedere ansamblu complet cuplat, TPMS presiune anvelope pe punți, ITP/RCA/CMR/Tahograf)
       - `4. Editează Fișa, VIN & Culoarea`
  3. **Decodor Serie Șasiu (VIN ISO 3779) cu Afișarea Imaginii Modelului și a Culorii OEM (`VinLookupWidget` + `VehicleStudioRender`)**:
     - Căutarea după **VIN (17 caractere)** identifică automat producătorul, modelul (`Volvo FH 500`, `Scania R500`, `Mercedes Actros L 1848`, `DAF XG 480`, `Volvo FH 540`, `Schmitz S.KO Cool`, `Krone Cool Liner`, `Mercedes Sprinter 319`, `MAN TGL`), anul, uzina și **afișează randarea studio a modelului în culoarea exactă a camionului** (cu selector interactiv de culori OEM).
- **Fișiere:**
  - `src/components/FleetVinAndDossierModal.tsx`
  - `src/components/TmsOperationsView.tsx`
  - `src/App.tsx`
  - `src/i18n/i18n.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.28s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 13:35 — Suport Multi-Limbă Complet (`🇷🇴 RO | 🇬🇧 EN | 🇫🇷 FR | 🇩🇪 DE`) cu Selector cu Steaguri în Header și Terminologie Profesională TMS / Transport Frigorific (`i18n.tsx`, `App.tsx`, `LoginView.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Comutator de limbă cu steaguri în bara de sus (`🇷🇴 RO | 🇬🇧 EN | 🇫🇷 FR | 🇩🇪 DE`) pe toate ecranele ([`src/i18n/i18n.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/i18n/i18n.tsx), [`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx), [`src/components/LoginView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/LoginView.tsx))**:
     - Adăugat `<LanguageToggleBar />` în bara superioară a aplicației (lângă comutatorul de temă) și pe ecranul de autentificare (`LoginView`), cu persistență în `localStorage` (`bluetrans_tms_lang`).
  2. **Traducere profesională de expediții rutiere și lanț frigorific în Engleză, Franceză și Germană (`RAW_DICTIONARY` + `WORD_REPLACEMENTS` + `MutationObserver`)**:
     - Traduce instantaneu și reversibil toate meniurile, KPI-urile, harta live (inclusiv radarul meteo AccuWeather și ferestrele de tranzit), Planning 7 Zile, motorul Smart Groupage (8 criterii), Smart Trailer Swap (4 scenarii), Portalul Șoferului, Ofertele Clienți (Soft-Lock), Comenzile & CMR/Facturile, Fișa Tehnică a Flotei și Scenariile de Analiză folosind terminologie autentică de transport internațional (*Loading Meters / Mètres de plancher / Lademeter*, *Tractor Unit / Tracteur routier / Sattelzugmaschine*, *Semi-Trailer / Semi-remorque / Sattelauflieger*, *Driver CPC / FIMO-FCO / Schlüsselzahl 95*, *Consignment Note CMR / Lettre de voiture CMR / CMR-Frachtbrief* etc.).
- **Fișiere:**
  - `src/i18n/i18n.tsx`
  - `src/App.tsx`
  - `src/components/LoginView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `4.04s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 13:22 — Radar Meteo Stil AccuWeather (`Vreme: ON / OFF`) pe Hartă cu Fronturi de Ploaie, Lapoviță și Curenți de Vânt Animați (`EuropeLiveMap`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Buton `Vreme (Ploi & Vânt): ON / OFF` direct pe hartă + activare automată la intrarea în Full Screen ([`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx), [`src/index.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/index.css))**:
     - Când activezi `Vreme: ON` (sau intri în **Full Screen**), pe hartă se suprapun:
       - **Radarul global de precipitații RainViewer** + **fronturile sinoptice AccuWeather** de ploaie (`A3/A61`, `Marea Nordului A1/A12`), vânt de pod (`Øresund E20`) și lapoviță/ninsoare (`Suedia E4`).
       - **Curenții de vânt animați** (`.accuweather-wind-stream`) cu direcția și viteza rafalelor în `km/h` + legenda radar AccuWeather în colțul din dreapta-sus.
- **Fișiere:**
  - `src/components/EuropeLiveMap.tsx`
  - `src/index.css`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `6.78s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 13:18 — Adăugare Distanțe Tehnice (`km`) pe Traseu & Segmente + Prognoză Meteo cu Iconițe Stil Apple Weather (`EuropeLiveMap`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Distanțe tehnice în km (total coridor, km parcurși, km rămași și km pe fiecare oprire) + Perioada de Tranzit ([`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx))**:
     - Fiecare cursă afișează acum caseta tehnică cu distanța totală HGV (`1.580 km`, `1.460 km` etc.), kilometrii parcurși, kilometrii rămași cu durata de conducere estimată și perioada de tranzit (`9 Noi 05:00 → 10 Noi 16:30`), plus kilometrajul tehnic pe fiecare oprire (`0 km (Start)`, `490 km (+490 km)`, `880 km (+390 km)`, `1.460 km (+580 km)`).
  2. **Prognoză Meteo pe Coridor pentru Perioada de Tranzit cu Iconițe Stil Apple Weather (`renderAppleWeatherIcon`)**:
     - Pe fiecare punct de tranzit se afișează vremea estimată în fereastra orară în care ajunge camionul, cu iconițe colorate stil Apple Weather (Soare ☀️, Parțial noros ⛅, Ploaie 🌧️, Vânt de pod 🌬️, Lapoviță/Ninsoare ❄️), temperatura exterioară (`+11°C`, `+7°C`, `+4°C`, `+1°C`) și starea drumului (`Senin · Uscat`, `Ploaie ușoară`, `Vânt 42 km/h`, `Lapoviță · E4`).
- **Fișiere:**
  - `src/components/EuropeLiveMap.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `4.61s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 13:12 — Afișare Unul Sub Altul (`Stacked`) în Full Screen pentru Cele Două Carduri din Dreapta Hărții (`EuropeLiveMap`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Stivuire verticală (`unul sub altul`) în modul Full Screen ([`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx))**:
     - Când deschizi harta în **Full Screen**, cardul cu lista de curse (`Toate Cursele (7)`) și cardul cu detaliile cursei selectate (`TR-4821`) se așază acum **unul sub altul** într-o singură coloană pe dreapta (`xl:w-[330px]`), eliminând spațiile goale și lăsând harta Full Screen mult mai lată și mai clară.
- **Fișiere:**
  - `src/components/EuropeLiveMap.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.82s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 13:10 — Înălțime Identică (`xl:h-[452px]`) pentru Toate Cele 3 Carduri din Modulul Hărții (`EuropeLiveMap`) + `ResizeObserver`
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Egalizarea înălțimii tuturor celor 3 carduri alăturate din modulul hărții ([`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx))**:
     - Harta din stânga, cardul vertical cu lista de curse din mijloc (`Toate Cursele (7)`) și cardul de detalii cursă din dreapta (`TR-4821`) au acum **exact aceeași înălțime (`xl:h-[452px]`)**, aliniate la milimetru atât sus cât și jos.
     - S-a adăugat `ResizeObserver` pe containerul Leaflet pentru redimensionarea automată a hărții și contrast ridicat pe eticheta din stânga-jos în Light Mode.
- **Fișiere:**
  - `src/components/EuropeLiveMap.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `4.41s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 13:07 — Mutare Coloană Verticală Curse în Partea Dreaptă, Imediat După Hartă (`EuropeLiveMap`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Mutarea coloanei verticale de curse în dreapta hărții ([`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx))**:
     - Ordinea este acum: **Harta Rutieră Interactivă** în stânga, urmată în dreapta de **Coloana Verticală de Curse (`Toate Cursele (7)` + cele 7 ansambluri)** și **Panoul de Detalii ale Cursei Selectate**.
- **Fișiere:**
  - `src/components/EuropeLiveMap.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `4.31s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 13:05 — Afișare Verticală a Listei de Curse în Stânga Hărții (`EuropeLiveMap`) pentru Eliminarea Tăierii Orizontale
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Coloană verticală dedicată pentru selecția curselor în stânga hărții ([`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx))**:
     - S-a mutat bara de selecție a curselor (`Toate Cursele (7)` + cele 7 ansambluri cu plăcuțe Euro-RO și `LDM`) dintr-un rând orizontal care tăia ultimul camion în dreapta într-o **coloană verticală ordonată în stânga hărții** (`w-full xl:w-[274px]`), astfel încât toate cursele și numerele de înmatriculare să fie 100% vizibile pe verticală alături de hartă și de panoul de detalii din dreapta.
- **Fișiere:**
  - `src/components/EuropeLiveMap.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.42s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 13:03 — Oprire Zoom Accidental pe Hartă la Scroll: Activare Zoom din Mouse / Trackpad Doar După Click pe Hartă (`EuropeLiveMap`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Dezactivare implicită `scrollWheelZoom: false` și activare exclusiv la click pe hartă ([`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx))**:
     - Când derulezi pagina cu rotița mouse-ului sau din trackpad, harta nu mai interceptează accidental scroll-ul.
     - Când dai **click pe hartă** (`onMouseDown` / `map.on('click')`), zoom-ul din mouse / trackpad devine activ (`● Zoom mouse / trackpad activ`), iar când scoți cursorul în afara hărții (`onMouseLeave`), se blochează automat la loc pentru a nu încurca derularea paginii.
- **Fișiere:**
  - `src/components/EuropeLiveMap.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.73s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 13:01 — Afișare Hartă Rutieră Interactivă la Deschiderea Oricărei Curse în Modalul de Detalii (`Planning7DaysView` + `EuropeLiveMap`) & Curățare Coloană Calendar
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Hartă rutieră interactivă (`EuropeLiveMap` în mod `singleTripMode`) integrată direct în modalul „DETALII COMPLETE PARTIDĂ MARFĂ & CURSĂ” ([`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx), [`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx))**:
     - Când deschizi orice cursă / card din calendarul **Planning 7 Zile**, în secțiunea **„TRASEUL COMPLET AL CURSEI & HARTA RUTIERĂ LIVE”** se încarcă automat harta interactivă cu traseul rutier complet al acelui ansamblu (`Oradea → Budapesta → Viena → Köln → Rotterdam` etc.), centrată automat pe coridorul cursei, cu punctele de oprire + steaguri de țară, poziția GPS live a camionului și controalele `+`, `−` și `Full Screen`.
     - Dacă schimbi ansamblul din selectorul rapid („Ansamblu Cap Tractor + Remorcă”), harta se actualizează instant pe noul traseu.
  2. **Eliminare fundal roșu și etichetă `VÂRF EXPORT` de pe coloana Miercuri (`MIE 11`) în [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx)**:
     - Coloana `MIE 11` are acum același aspect curat și uniform ca restul zilelor din calendar.
- **Fișiere:**
  - `src/components/EuropeLiveMap.tsx`
  - `src/components/Planning7DaysView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `4.96s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 12:54 — Eliminare Dubluri Butoane Zoom & Full Screen: Păstrată O Singură Bară de Control Direct pe Hartă (`+`, `−`, `Full Screen`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminarea butoanelor duplicate din antetul cardului și a controlului nativ Leaflet din stânga-sus ([`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx), [`src/index.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/index.css))**:
     - S-au scos butoanele duplicate `Zoom +`, `Zoom −`, `Vedere Europa` și `Full Screen` din antetul de deasupra hărții.
     - S-a dezactivat controlul nativ Leaflet din stânga-sus (`zoomControl: false` + `.leaflet-control-zoom { display: none !important; }`).
     - A rămas **un singur set de butoane direct pe hartă** (în colțul din dreapta-sus al hărții): **`+`**, **`−`** și **`Full Screen`**.
- **Fișiere:**
  - `src/components/EuropeLiveMap.tsx`
  - `src/index.css`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `4.13s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 12:50 — Afișare Steag Țară + Cod Țară (`(🇷🇴 RO)`, `(🇭🇺 HU)`, `(🇦🇹 AT)`, `(🇩🇪 DE)`, `(🇳🇱 NL)`, `(🇸🇪 SE)`, `(🇩🇰 DK)`) peste tot în Aplicație
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Steagul Țării alături de Codul de Țară (`formatCountryBadge`) în toate modulele ([`src/data/mockData.ts`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/data/mockData.ts), [`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx), [`src/components/OrdersAndTripsView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/OrdersAndTripsView.tsx), [`src/components/SmartGroupageView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/SmartGroupageView.tsx), [`src/components/DriverPortalView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/DriverPortalView.tsx), [`src/components/ClientDropdownSelect.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/ClientDropdownSelect.tsx), [`src/components/GoogleMapsAddressInput.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/GoogleMapsAddressInput.tsx), [`src/components/TmsOperationsView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/TmsOperationsView.tsx))**:
     - Peste tot unde apare țara în paranteze sau în badge-uri se afișează acum steagul + codul țării: ex. `Szolnok (🇭🇺 HU)`, `München (🇩🇪 DE)`, `Frankfurt (🇩🇪 DE)`, `Almere (🇳🇱 NL)`, `Oradea (🇷🇴 RO)`, `Viena (🇦🇹 AT)`, `Stockholm (🇸🇪 SE)`, `Kolding (🇩🇰 DK)`.
     - De asemenea, în cardul lateral al hărții (`EuropeLiveMap.tsx`) s-a înlocuit dublarea numărului de cap tractor sub plăcuță cu modelul tractorului (`Scania R500 · Șofer: Mureșan Dan`).
- **Fișiere:**
  - `src/data/mockData.ts`
  - `src/components/EuropeLiveMap.tsx`
  - `src/components/OrdersAndTripsView.tsx`
  - `src/components/SmartGroupageView.tsx`
  - `src/components/DriverPortalView.tsx`
  - `src/components/ClientDropdownSelect.tsx`
  - `src/components/GoogleMapsAddressInput.tsx`
  - `src/components/TmsOperationsView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.51s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 12:40 — Fix Contrast Text Negru pe Plăcuțele de Înmatriculare Euro-RO când Butonul este Selectat (`bg-[#0A84FF]`) în Light Mode
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Protecție CSS pentru Plăcuțele de Înmatriculare Euro-RO (`.euro-ro-plate-num`, `.euro-ro-plate-star`) în [`src/index.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/index.css) și toate componentele cu plăcuțe**:
     - Regula globală `[data-theme="light"] .bg-[#0A84FF] * { color: #ffffff !important; }` suprascria textul negru (`#0f172a`) din interiorul plăcuței albe atunci când butonul vehiculului era selectat.
     - S-a adăugat clasa dedicată `.euro-ro-plate-num` cu `background-color: #ffffff !important; color: #0f172a !important;` (și `.euro-ro-plate-star` cu `color: #ffcc00 !important;`) astfel încât numărul de înmatriculare rămâne negru intens și perfect vizibil și când butonul este selectat pe albastru.
- **Fișiere:**
  - `src/index.css`
  - `src/components/EuropeLiveMap.tsx`
  - `src/components/Planning7DaysView.tsx`
  - `src/components/ControlCenterView.tsx`
  - `src/components/OrdersAndTripsView.tsx`
  - `src/components/TmsOperationsView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `4.00s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 12:36 — Butoane Full Screen + Zoom In (`+`) & Zoom Out (`−`) pentru Harta Live (`EuropeLiveMap.tsx`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Mod Full Screen & Butoane `Zoom +`, `Zoom −`, `Vedere Europa` și `Full Screen` în [`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx)**:
     - Adăugate butoane explicite **`Zoom +`**, **`Zoom −`**, **`Vedere Europa`** și **`Full Screen` / `Ieșire Full Screen`** atât în bara de sus a hărții, cât și direct în colțul din dreapta-sus al hărții.
     - La activarea **Full Screen**, harta se extinde pe tot ecranul (`fixed inset-0 z-[9999]`), recalculează automat dimensiunea Leaflet (`map.invalidateSize()`) și blochează scroll-ul paginii din spate (cu suport pentru tasta `Escape`).
- **Fișiere:**
  - `src/components/EuropeLiveMap.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `4.94s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 12:33 — Egalizare Înălțime Header Sidebar ↔ Header Principal (`h-[64px]`) și Eliminare Buline/Badge-uri `LIVE` și Titlu Duplicat în Header
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminare buline roșu-galben-verde și badge `LIVE` de deasupra logo-ului `BLUE TRANS TMS` ([`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx))**:
     - S-a șters rândul cu cele 3 buline și pastila `LIVE` de deasupra logo-ului din sidebar.
  2. **Egalizare la pixel a liniei de separare dintre Sidebar și Headerul de sus (`h-[64px]`) + Eliminare titlu și `Live` duplicat în `<header>` ([`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx))**:
     - Atât antetul logo-ului din sidebar, cât și `<header>`-ul din dreapta au acum exact **`h-[64px]`**, astfel încât linia orizontală este continuă; din `<header>` pe desktop s-au eliminat titlul secțiunii și pastila `Live` duplicate.
- **Fișiere:**
  - `src/App.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.19s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 12:30 — Uniformizare Dimensiuni Carduri în Calendarul Planning 7 Zile (`h-[196px]` Fix și Rânduri Interne Aliniate)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Dimensiuni 100% Identice pentru Toate Cardurile din Calendar ([`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx))**:
     - Fiecare card din calendar are acum înălțime fixă **`h-[196px] w-full`** și rânduri interne cu înălțimi fixe (`h-[36px]` antet client, `h-[26px]` descriere marfă, `h-[20px]` badge-uri `LDM` + `T`, `h-[16px]` rută, `h-[16px]` distanță km + temperatură pe un singur rând fără împărțire pe 2 linii, `h-[17px]` ambele plăcuțe Euro-RO pe un singur rând și `h-[18px]` șofer).
- **Fișiere:**
  - `src/components/Planning7DaysView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `4.40s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 12:27 — Plăcuțe de Înmatriculare Euro-RO (`[★ RO | Cap Tractor] + [★ RO | Remorcă]`) și Unitate Explicită `LDM` pe Harta Live, Control Center și Tabelul de Comenzi
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Plăcuțe de Înmatriculare Euro-România (`[★ RO | BH 101 BTS] + [★ RO | BH 67 STS]`) și Unitate Explicită `LDM` în [`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx)**:
     - Bara de filtre de deasupra hărții (`Toate Cursele (7) | ...`), cardul lateral de rută/checkpoint-uri și markerul GPS de pe hartă afișează acum plăcuțele autentice de înmatriculare Euro-RO pentru **Cap Tractor + Semiremorcă** (`[★ RO | BH 101 BTS] + [★ RO | BH 67 STS]`) și spațiul liber cu unitate explicită **`5.4 LDM`** (în loc de `5.4m`).
  2. **Plăcuțe Euro-RO în [`src/components/ControlCenterView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/ControlCenterView.tsx) și [`src/components/OrdersAndTripsView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/OrdersAndTripsView.tsx)**:
     - Cardurile „Remorci active, trasee și LDM liberi” din Control Center și coloana „Remorcă Alocată” din tabelul de comenzi afișează de asemenea ambele plăcuțe Euro-RO (`Cap Tractor + Semiremorcă`).
- **Fișiere:**
  - `src/components/EuropeLiveMap.tsx`
  - `src/components/ControlCenterView.tsx`
  - `src/components/OrdersAndTripsView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `5.27s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 12:19 — Implementare Completă a celor 5 Puncte Aprobate: (1) Fișa Tehnică Extinsă Flotă (Norma Euro, Kilometraj, ITP/RCA/ATP), (2) Gestiune Șoferi & Documente, (3) Pagină Dedicată „Clienți & Contracte” CRUD, (4) Calcul Automat Distanță & Cost la Comandă Nouă și (5) Generare/Printare CMR & Factură
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Fișa Tehnică Extinsă a Flotei (`Norma Euro`, `Kilometraj la bord`, `ITP`, `RCA/CMR`, `Certificat Frigo ATP`, `Revizii & Consum`) în [`src/components/TmsOperationsView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/TmsOperationsView.tsx)**:
     - Tabel complet cu ambele numere Euro-RO (`Cap Tractor + Semiremorcă`), norma de poluare (`Euro 6e / Euro 6d` + clasa CO2 Maut), kilometrajul actual la bord (`km`), pragul următoarei revizii, consumul mediu (`L/100km` + `AdBlue %`), expirările ITP, RCA/CMR și Certificat Frigo ATP + modal de **Editare Fișă Tehnică** salvat în `localStorage`.
  2. **Gestiune Șoferi & Documente Profesionale (`Permis C+E`, `Atestat CPI/CPC`, `Card Tahograf G2V2`, `Aviz Medical/Psiho`, `Disponibilitate`) în [`src/components/TmsOperationsView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/TmsOperationsView.tsx)**:
     - Tabel dedicat pentru toți șoferii (inclusiv echipajele duble), cu date de expirare pentru permis, atestat, card tahograf și aviz medical + buton **`+ Adaugă Șofer Nou`** și modal de editare.
  3. **Pagină & Tab Dedicat „Clienți & Contracte” (Tabel CRUD Complet sincronizat cu Drop-Listul) în [`src/components/TmsOperationsView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/TmsOperationsView.tsx), [`src/components/ClientDropdownSelect.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/ClientDropdownSelect.tsx) și [`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx)**:
     - Adăugat în meniul principal din stânga (`Clienți & Contracte`) și în taburile operaționale; permite căutare, adăugare (`+ Adaugă Client & Contract`), editare și ștergere clienți (CUI/VAT, țară, coridor implicit, LDM/tonaj/temperatură, tarif `€/km` și `€/LDM`, termen de plată), sincronizat în timp real cu drop-listul din toate formularele.
  4. **Calcul Automat de Distanță Rutieră Reală, Timp de Condus & Cost/Tarif Estimat în Formularul de Comandă Nouă ([`src/components/OrdersAndTripsView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/OrdersAndTripsView.tsx), [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx))**:
     - Pe măsură ce selectezi adresele din Google Maps sau schimbi LDM-ul, formularul calculează automat distanța reală pe șosea (`km` + ocol grupaj), orele estimate de condus HGV (`72 km/h`), costul direct și tariful recomandat (`Aplică Tarif`).
  5. **Generare & Printare Document CMR Internațional (Rubricile 1–24) și Factură Proformă / Fiscală ([`src/components/CmrAndInvoiceModal.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/CmrAndInvoiceModal.tsx))**:
     - Integrat în **Planning 7 Zile** (`Detalii Complete Cursă`), **Comenzi & Curse** și **Flotă, Șoferi & Facturi**, cu buton **`Printează / Export PDF`**.
- **Fișiere:**
  - `src/components/CmrAndInvoiceModal.tsx` (nou)
  - `src/components/TmsOperationsView.tsx`
  - `src/components/ClientDropdownSelect.tsx`
  - `src/components/OrdersAndTripsView.tsx`
  - `src/components/Planning7DaysView.tsx`
  - `src/App.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `2.96s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 12:02 — Afișare Nume Client 100% Întreg în Antetul Cardului & Badge Explicit `LDM` (`6.8 LDM`) în Corpul Cardului
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - În [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx), s-a eliminat `truncate` și pilula `6.8m` din antetul cardului (care tăia numele clientului la `...ORA`) și s-a lăsat antetul dedicat 100% **numelui întreg al clientului** (`leading-snug break-words`).
  - Pilula de spațiu ocupat a fost mutată în corpul cardului lângă tonaj (`6.8 LDM` · `9.4 T`) și afișează explicit unitatea **`LDM`** (*Loading Meters* — metri liniari de podea ocupați din cei `13.6m` ai semiremorcii).
- **Fișiere:**
  - `src/components/Planning7DaysView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.56s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 12:00 — Blocare Scroll Pagină în Spatele Ferestrelor Modale (`modal-scroll-locked`), Calcul Dinamic Distanță Rutieră Reală + Ocol Grupaj (`540 km (+14 km)`) & Afișare Ansamblu (`Cap Tractor + Remorcă`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Blocare completă a scroll-ului paginii din spatele oricărei ferestre modale deschise ([`src/index.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/index.css), [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx), [`src/components/OrdersAndTripsView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/OrdersAndTripsView.tsx), [`src/components/ClientOffersView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/ClientOffersView.tsx))**:
     - S-a adăugat `useEffect` (`document.body.style.overflow = 'hidden'`, clasa `modal-scroll-locked`) + regula CSS nativă `html:has(.modal-backdrop-lock), body:has(.modal-backdrop-lock) { overflow: hidden !important; overscroll-behavior: none !important; }` și `overscroll-contain` pe toate ferestrele modale (`Detalii Complete Cursă`, `Creare Rapidă în Celulă`, `Adaugă Comandă`, `Simulează Ofertă Client`), oprind definitiv mișcarea paginii din spate la scroll.
  2. **Calcul dinamic al distanței rutiere reale + ocolul de grupaj (`buildRoadDistanceWithDetourLabel`) în [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx)**:
     - S-au înlocuit cifrele copiate din macheta Davide Chape (`45 km`, `+ 137 km`) cu **distanța rutieră reală pe coridor + ocolul de grupaj doar acolo unde există abatere de la autostradă** (`1.580 km`, `540 km (+14 km)`, `920 km`, `1.440 km (+24 km)`, `1.040 km`, `1.840 km`), atât pe cardurile inițiale, cât și la crearea rapidă sau tragerea unei comenzi în calendar.
     - În selectoarele din modale (`Ansamblu Cap Tractor + Remorcă`), opțiunile afișează ambele numere de înmatriculare (`BH 101 BTS + BH 67 STS — Popa Mircea`).
- **Fișiere:**
  - `src/index.css`
  - `src/components/Planning7DaysView.tsx`
  - `src/components/OrdersAndTripsView.tsx`
  - `src/components/ClientOffersView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.56s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 11:48 — Bază de Clienți Salvați cu Selecție prin Drop-List (`ClientDropdownSelect.tsx`) și Pre-completare Automată
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - S-a creat componenta reutilizabilă [`src/components/ClientDropdownSelect.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/ClientDropdownSelect.tsx) conectată la baza de clienți salvați (`localStorage: bluetrans_tms_saved_clients_v1`, 13 clienți pre-configurați cu CUI/VAT, țară, rută implicită, LDM, tonaj și regim termic + buton **`+ Client nou`** pentru salvarea oricărui client nou direct în bază).
  - Integrată în **Planning 7 Zile** (`Creare Rapidă în Celulă` din [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx)), în **Comenzi & Curse** (`Adaugă Comandă` din [`src/components/OrdersAndTripsView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/OrdersAndTripsView.tsx)) și în **Oferte Clienți** (`Simulează Ofertă Nouă` din [`src/components/ClientOffersView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/ClientOffersView.tsx)).
- **Fișiere:**
  - `src/components/ClientDropdownSelect.tsx` (nou)
  - `src/components/Planning7DaysView.tsx`
  - `src/components/OrdersAndTripsView.tsx`
  - `src/components/ClientOffersView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.18s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 11:44 — Eliminare Glifă Coruptă pe Litera „e” (Cauzată de Fontul Local `"SF Pro Text"` / `"SF Pro Display"` în Chrome macOS)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - În [`index.html`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/index.html), [`src/index.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/index.css) și [`src/tahoe-skin.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/tahoe-skin.css), s-au eliminat referințele explicite la `"SF Pro Text"` / `"SF Pro Display"` și `-apple-system` (care în Chrome pe macOS încărcau o variantă locală cu ligaturi SF Symbols corupte pe litera `e` la `font-bold`) și s-a setat exclusiv webfontul curat `"Inter", "Helvetica Neue", Helvetica, Arial, sans-serif` cu `font-feature-settings: "liga" 0, "clig" 0, "calt" 0`.
- **Fișiere:**
  - `index.html`
  - `src/index.css`
  - `src/tahoe-skin.css`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.55s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 11:41 — Corectare Contrast Text pe Bara Albastră de Notificare și Butonul `OK` în Modul Luminos
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - În [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx) și [`src/index.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/index.css), s-a corectat contrastul barei de notificare (toast) și al butonului `OK` pe Modul Luminos, astfel încât textul din bară rămâne alb clar (`#ffffff`) pe fundalul albastru (`#0A84FF`), iar butonul `OK` are fundal alb (`#ffffff`) cu text albastru-închis (`#0369a1`) perfect lizibil.
- **Fișiere:**
  - `src/components/Planning7DaysView.tsx`
  - `src/index.css`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.43s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 11:39 — Afișare Dublă Plăcuță Euro-RO (`Cap Tractor + Remorcă`) pe Cardurile din `Planning 7 Zile`, în Lista de Camioane și în Modalul de Detalii
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - În [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx), s-au afișat **ambele plăcuțe de înmatriculare Euro-Românești** (`[★ RO | BH 101 BTS] + [★ RO | BH 67 STS]`, `[★ RO | BH 108 BTS] + [★ RO | BH 75 STS]` etc., adică **Cap Tractor + Remorcă**) atât pe fiecare card din tabelul **Planning 7 Zile** (cu numele complet al șoferului dedesubt), cât și în panoul **Camioane & Remorci (Echipe)** și în antetul modalului **Detalii Complete Partidă Marfă & Cursă**.
- **Fișiere:**
  - `src/components/Planning7DaysView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.04s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 11:36 — „+ Creare rapidă” Exclusiv pe Celulele Libere & Integrare Google Maps Autocomplete pe Toate Câmpurile de Adresă
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **„+ Creare rapidă” exclusiv pe celulele libere (`cellCards.length === 0`) în [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx)**:
     - S-a eliminat butonul `+ Creare rapidă` și acțiunea de click pe celulele deja ocupate de un card; acum `+ Creare rapidă` apare **doar** pe celulele goale.
     - S-a corectat contrastul pe rândul 1 al cardului (`card.cargoSpec`: `Frigo Z1: 16 pal`, `Descărcare Viena`) în Modul Luminos (`#0f172a`) în [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx) și [`src/index.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/index.css).
  2. **Componentă reutilizabilă Google Maps Address & Hub Autocomplete ([`src/components/GoogleMapsAddressInput.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/GoogleMapsAddressInput.tsx)) integrată peste tot**:
     - Sugestii instant cu adrese stradale complete, coduri poștale, ieșiri de autostradă HGV și coordonate GPS pentru hub-urile europene (RO, HU, AT, DE, NL, BE, SE) + geocodare live pentru orice stradă/adresă și link direct „Google Maps ↗”.
     - Integrată în **Planning 7 Zile** (`Creare Rapidă`), **Comenzi & Curse** (`+ Comandă nouă` + link direct de rută Google Maps în Wizard-ul `Cursă nouă`) și **Oferte Clienți** (`Simulează Ofertă Nouă`).
- **Fișiere:**
  - `src/components/GoogleMapsAddressInput.tsx` (nou)
  - `src/components/Planning7DaysView.tsx`
  - `src/components/OrdersAndTripsView.tsx`
  - `src/components/ClientOffersView.tsx`
  - `src/index.css`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.49s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 11:27 — Carduri Mai Înalte și Mai Late în `Planning 7 Zile` (`min-h-[168px]`, Tabel Full-Width `min-w-[1280px]`) pentru Vizibilitate Completă a Textelor
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Carduri mai înalte (`min-h-[168px]`, `p-2.5 space-y-2`) în [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx)**:
     - S-a mărit înălțimea cardurilor și a celulelor (`min-h-[188px]`) și s-a separat ruta (`Oradea → Rotterdam`, `Viena → Rotterdam`, `Stockholm → Oradea`) pe propriul rând dedicat, deasupra liniei cu distanța (`45 km`, `+ 137 km`) și temperatura (`-18°C`, `+4°C`), iar jos s-a afișat plăcuța Euro-RO (`[★ RO | BH 67 STS]`) și numele complet al șoferului (`Popa Mircea`, `Kovács Attila`).
  2. **Carduri mai late (Calendar pe 100% din lățimea paginii, `min-w-[1280px]`)**:
     - S-a extins containerul principal din [`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx) la `max-w-full`, iar în `Planning7DaysView.tsx` tabelul pe 7 zile ocupă acum 100% din lățime (cu panourile `Comenzi în Așteptare` și `Camioane & Remorci` așezate într-un dock pe 2 coloane dedesubt), astfel încât numele clienților, rutele și șoferii sunt complet vizibile.
- **Fișiere:**
  - `src/components/Planning7DaysView.tsx`
  - `src/App.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `2.97s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 11:17 — Fundal Real de Hartă OpenStreetMap pe Cardurile din `Planning 7 Zile` (Exact ca în Modelul de Referință)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - Cardurile din [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx) folosesc acum pe fundal tile-uri cartografice reale OpenStreetMap (`https://tile.openstreetmap.org/8/...`) corespunzătoare coridorului fiecărei curse (Viena, Rotterdam, München, Frankfurt/Köln, Hamburg/Stockholm), cu mască de lizibilitate de la stânga la dreapta (`.planning-card-map-mask` în [`src/index.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/index.css)), linie dublă de separare sub antetul colorat, pilulă albă LDM, badge portocaliu pentru tonaj (`9.8T`), distanță în magenta (`+ 137 km`), temperatură și plăcuța Euro-Românească (`[★ RO | BH 67 STS]`).
- **Fișiere:**
  - `src/components/Planning7DaysView.tsx`
  - `src/index.css`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `5.09s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 11:15 — Eliminare Completă Fonturi Monospace / Robotizate (`index.html`, `EuropeLiveMap.tsx`, `tahoe-skin.css`) & Curățare Padding Forțat pe Tabele în `index.html`
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Eliminare `font-family: monospace` rămas în [`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx)**:
     - S-a eliminat `font-family:monospace` din eticheta markerelor de camion și s-a impus familia nativă Apple SF Pro / Inter pe toate elementele (`*`, `::before`, `::after`) în [`index.html`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/index.html) și [`src/tahoe-skin.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/tahoe-skin.css).
  2. **Curățare `tbody td { padding: 7px 12px !important; }` din [`index.html`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/index.html)**:
     - S-a eliminat regula inline din `index.html` care forța `12px` padding lateral pe fiecare celulă de tabel și îngusta cardurile din `Planning 7 Zile`.
- **Fișiere:**
  - `index.html`
  - `src/components/EuropeLiveMap.tsx`
  - `src/tahoe-skin.css`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.19s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 11:12 — Eliminare Coloană `ORĂ` din Tabelul `Planning 7 Zile` pentru Lățime Maximă pe Cele 7 Zile
- **Autor:** Antigravity
- **Ce s-a făcut:**
  - S-a eliminat coloana stângă `ORĂ` (`08:00`, `09:00` etc.) din tabelul `Planning 7 Zile` și din lista mobilă în [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx), lăsând întregul spațiu orizontal dedicat exclusiv celor 7 zile (`LUN 9` → `DUM 15`). Ora rămâne doar informativă în fereastra de detalii a cursei.
- **Fișiere:**
  - `src/components/Planning7DaysView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `5.87s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 11:10 — Carduri `Planning 7 Zile` stil Davide Chape cu Hartă Cartografică Semitransparentă pe Fundal, Text Lizibil pe Lățime Maximă & Plăcuțe de Înmatriculare Euro-Românești (`[★ RO | BH 67 STS]`)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Lățime extinsă pentru celulele și cardurile din `Planning 7 Zile` ([`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx))**:
     - S-a lărgit tabelul de 7 zile (`flex-1 min-w-0` + coloană dreapta compactă de `270px` + padding redus `p-1` pe celulele zilelor și `w-11` pe coloana `ORĂ`), astfel încât numele clienților, specificațiile mărfii și rutele se văd clar fără trunchiere la 1–2 litere.
  2. **Hartă Cartografică Semitransparentă pe Fundalul Cardurilor (stil Davide Chape) ([`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx))**:
     - Fiecare card din celulele de planning are pe fundal o hartă cartografică semitransparentă (poligoane verzi de relief, curs de apă albastru, grilă stradală și coridor principal de autostradă în galben/portocaliu cu noduri de rută).
  3. **Plăcuță de Înmatriculare Euro-Românească (`[★ RO | BH 67 STS]`) pe un singur rând ([`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx))**:
     - Numărul mașinii este afișat în format autentic de plăcuță de înmatriculare Euro-Românească (bandă albastră UE `#003399` în stânga cu steluță galbenă `★` și `RO` + corp alb cu număr negru bold `BH 67 STS` pe un singur rând `whitespace-nowrap`, fără rupere pe 3 rânduri), atât în cardurile din tabel, cât și în lista `CAMIOANE & REMORCI (ECHIPE)` din dreapta.
- **Fișiere:**
  - `src/components/Planning7DaysView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `4.12s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 11:05 — Pagină Separată `Urmărire Live` sub `Planning 7 Zile`, Butoane Icon-Only (Fără Dubluri) pentru Temă & Deconectare, și Mod Luminos în `Analiză & Scenarii`
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Pagină separată `Urmărire Live` (`live-tracking`) în meniul din stânga, imediat sub `Planning 7 Zile` ([`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx), [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx))**:
     - S-a mutat modulul `URMĂRIRE LIVE` (`EuropeLiveMap` cu trasee rutiere OSRM camioane) din subsolul tabelului `Planning 7 Zile` într-o **pagină separată dedicată (`Urmărire Live`)**, plasată în Sidebar exact sub `Planning 7 Zile`.
  2. **Eliminare dubluri butoane Temă / Deconectare și transformare în butoane Icon-Only ([`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx))**:
     - S-au eliminat butoanele dublate din cardul de profil din Sidebar.
     - În Header (dreapta-sus), butoanele de schimbare temă (`Sun` / `Moon`) și `Deconectare` (`LogOut`) sunt acum exclusiv **iconițe rotunde** (`w-9 h-9 rounded-full`), fără text.
  3. **Mod Luminos complet în `Analiză & Scenarii` ([`src/components/AnalysisAndScenariosView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/AnalysisAndScenariosView.tsx))**:
     - Toate cardurile din `Analiză & Scenarii` folosesc acum `tahoe-glass` și `tahoe-card-inner`, afișându-se curat pe alb în Modul Luminos.
- **Fișiere:**
  - `src/App.tsx`
  - `src/components/Planning7DaysView.tsx`
  - `src/components/AnalysisAndScenariosView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.16s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 10:34 — Reparare Completă Mod Luminos (Eliminare Casete Gri Murdar & Texte Galbene Ilizibile) + Persistență în `localStorage` a Modului și Sesiunii Alese de User
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Reparare completă Mod Luminos (`[data-theme="light"]` în [`src/index.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/index.css))**:
     - S-au eliminat casetele gri murdar (`bg-black/30`, `bg-black/35`, `bg-black/40`, `bg-black/50`) din interiorul cardurilor (precum tabelul celor 8 criterii și casetele Cross-Dock din `SmartGroupageView.tsx`), care pe fundal alb deveneau gri-ciment (`#b3b3b3`); acum pe Modul Luminos au suprafață curată `#f8fafc` cu chenar discret `#e2e8f0`.
     - S-au corectat textele pastelate/galbene (`text-[#FFD60A]`, `text-[#FF9F0A]`, `text-amber-300`, `text-emerald-200/300`, `text-sky-200/300`, `text-indigo-300`, `text-purple-300`) care erau ilizibile pe fundal deschis, înlocuindu-le automat pe Modul Luminos cu nuanțe cu contrast ridicat (`#b45309`, `#047857`, `#0369a1`, `#1d4ed8`, `#4338ca`, `#6d28d9`).
     - S-au eliminat regulile duplicate de tabel adăugate la finalul `src/index.css`.
  2. **Persistență în `localStorage` a modului ales (`Mod Luminos` / `Mod Întunecat`) și a sesiunii utilizatorului ([`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx))**:
     - Modul ales de utilizator (`dark` sau `light`) se salvează automat în `localStorage` (`bluetrans_tms_theme`) și pe `document.documentElement[data-theme]`, rămânând memorat la refresh sau reîncărcare.
     - Sesiunea utilizatorului logat (rolul, contul, camionul șoferului și tabul activ) este de asemenea memorată în `localStorage` (`bluetrans_tms_auth_v1`) până când utilizatorul apasă explicit pe `Deconectare`.
- **Fișiere:**
  - `src/index.css`
  - `src/App.tsx`
  - `src/components/TmsOperationsView.tsx`
  - `src/components/OrdersAndTripsView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `2.62s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 10:08 — Portal de Autentificare Full-Screen (`LoginView.tsx`), Modal Detalii Complete Cursă/Comandă în Planning 7 Zile & Sincronizare Modificări Externe (Paperclip)
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Verificare & Păstrare Modificări Externe (Paperclip)**:
     - S-au verificat și păstrat modificările făcute din extern (Paperclip): cele 2 camionete express (`BH 24 EXP` — 3.5T Oradea → Viena, 4.2 LDM; și `BH 35 EXP` — 7.5T Bi-Temp Szeged → Bratislava → Viena, 6.2 LDM), al 4-lea scenariu de Smart Trailer Swap în [`src/data/mockData.ts`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/data/mockData.ts) și fișierul [`src/tahoe-skin.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/tahoe-skin.css).
  2. **Pagină de Autentificare Full-Screen Reală ([`src/components/LoginView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/LoginView.tsx), [`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx))**:
     - S-a eliminat butonul de schimbare rol din Header și s-a implementat o pagină reală de **Login Full-Screen** la intrarea în aplicație (`isAuthenticated = false`), cu două moduri de autentificare:
       - **Personal Birou & Dispecerat (Email + Parolă)** pentru:
         - `Administrator General` (`admin@bluetrans.ro`) — acces total la toate cele 8 module;
         - `Dispecer / Admin Cursă` (`elena.munteanu@bluetrans.ro` — Coridor Vest, `radu.cristea@bluetrans.ro` — Coridor Nord) — acces pe operațiuni, planning, grupaj și coordonare șoferi;
         - `Departament Financiar` (`anca.marinescu@bluetrans.ro`) — acces la Control Center, Comenzi & CMR, Flotă & Facturi.
       - **Șofer Camion / Cabină (Număr Înmatriculare + PIN Cabină)** pentru oricare din cele 7 vehicule (`BH 67 STS`, `BH 71 STS`, `BH 75 STS`, `BH 82 BTS`, `BH 91 BTS`, `BH 24 EXP`, `BH 35 EXP`), care deschide direct **Portalul Șoferului (`DriverPortalView.tsx`)** restricționat strict la cursa atribuită lui, fișa tehnică a camionului și **Adminul Cursei (Dispecerul Coordonator)**.
     - S-a adăugat buton de **`Deconectare` (Logout)** în Sidebar și în Header care readuce utilizatorul în ecranul de Login.
  3. **Modal Detalii Complete Partidă Marfă & Cursă la Click în [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx)**:
     - Orice click pe un card din tabelul `Planning 7 Zile` deschide fereastra detaliată cu toți parametrii comenzii și ai cursei (client, rută, LDM, tonaj, temperatură, zonă Bi-Temp, șofer, remorcă, venit/profit și acțiuni directe).
- **Fișiere:**
  - `src/components/LoginView.tsx` (nou)
  - `src/App.tsx`
  - `src/components/Planning7DaysView.tsx`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `3.82s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 09:35 — Mod Luminos / Mod Întunecat Complet, Unificare Stilistică Planning 7 Zile, Logare pe Grade de Roluri (RBAC) & Portal Dedicat Șoferi + Adminul Cursei
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Stilistică Unificată macOS Tahoe în [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx)**:
     - S-a înlocuit caseta albă discordantă cu suprafețele native `tahoe-glass` și `tahoe-card-inner` ale aplicației, astfel încât tabelul de Planning pe 7 zile + ore, panoul `COMENZI ÎN AȘTEPTARE` și panoul `CAMIOANE & REMORCI (ECHIPE)` respectă 100% designul aplicației atât în **Mod Întunecat (`🌙`)**, cât și în **Mod Luminos (`☀️`)**.
     - S-a reparat afișarea numelor clienților în cardurile din celule (fără trunchiere la 1–2 litere).
  2. **Versiune Completă pe Modul Luminos (`☀️ Mod Luminos`) & Modul Întunecat (`🌙 Mod Întunecat`) ([`src/index.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/index.css), [`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx))**:
     - S-a adăugat buton de comutare instantă `Mod Luminos / Mod Întunecat` în Header Bar și în Sidebar, cu suport complet `[data-theme="light"]` pentru întreaga aplicație.
  3. **Logare pe Diferite Grade de Roluri (`ADMIN`, `DISPECER / ADMIN CURSĂ`, `FINANCIAR`, `ȘOFER CAMION`) & Modul Dedicat pentru Șoferi ([`src/components/DriverPortalView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/DriverPortalView.tsx), [`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx))**:
     - Când un **Șofer** se autentifică (pentru oricare din cele 7 camioane: `BH 67 STS`, `BH 71 STS`, `BH 75 STS`, `BH 82 BTS`, `BH 91 BTS`, `BH 24 EXP`, `BH 35 EXP`), interfața este restricționată automat doar la cursa atribuită lui.
     - Șoferul vede: (a) **Ruta atribuită step-by-step** + harta rutieră OSRM doar cu traseul său, (b) **Fișa tehnică a camionului și semiremorcii** (temperaturi Bi-Temp Z1/Z2, poziție perete Bulkhead, agregat frigo, tonaj util & masă totală, sarcină pe axa motrică, nivel motorină/AdBlue, sigiliu), (c) **Tahograf digital & confirmare Smart Trailer Swap din cabină**, și (d) **Adminul acelei curse (Dispecerul Coordonator)** cu date de contact, instrucțiuni obligatorii pe cursă și chat în timp real Șofer ↔ Admin Cursă.
- **Fișiere:**
  - `src/components/DriverPortalView.tsx` (nou)
  - `src/components/Planning7DaysView.tsx`
  - `src/App.tsx`
  - `src/index.css`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `4.43s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-10 09:26 — Audit Complet al Tuturor Taskurilor, Curățare CSS Tabele (`index.css`), Reparare Header Bar & Butoane Modale + Rute OSRM 100% Camioane + Branding BLUE TRANS TMS
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Curățare CSS conflictual în [`src/index.css`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/index.css)**: S-au eliminat regulile globale `!important` pe `table`, `thead th` (`position: sticky`), `tbody td` (`vertical-align: middle !important`) care suprascriau alinierea celulelor din tabelul de Planning 7 Zile.
  2. **Header Bar & Sidebar ([`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx))**: S-a eliminat poziționarea flotantă (`sticky lg:top-4 lg:mx-4 lg:rounded-[22px]`) care lăsa spațiu deasupra și se suprapunea peste carduri la scroll; acum bara superioară este lipită sus (`w-full border-b`) și se derulează natural la scroll.
  3. **Restaurare pictograme butoane de închidere (`×`) și markere Swap (`⇄`)** care fuseseră golite accidental în [`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx), [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx), [`src/components/ClientOffersView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/ClientOffersView.tsx), [`src/components/OrdersAndTripsView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/OrdersAndTripsView.tsx) și [`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx).
  4. **Trasee Rutiere Reale Camioane (Zero Linii Aeriene) ([`src/data/highwayGeometries.ts`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/data/highwayGeometries.ts), [`src/components/EuropeLiveMap.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/EuropeLiveMap.tsx))**: ~560 puncte OSRM reale per coridor pentru toate cele **7 vehicule** (`BH 67 STS`, `BH 71 STS`, `BH 75 STS`, `BH 82 BTS`, `BH 91 BTS`, `BH 24 EXP`, `BH 35 EXP`), pe tile-uri OpenStreetMap 100% gratuite (fără API key).
  5. **Branding 100% `BLUE TRANS TMS — Blue Trans Spedition`**: Zero referințe la `SFERLE` în întreaga aplicație.
- **Fișiere:**
  - `src/index.css`
  - `src/App.tsx`
  - `src/data/highwayGeometries.ts`
  - `src/data/mockData.ts`
  - `src/components/EuropeLiveMap.tsx`
  - `src/components/Planning7DaysView.tsx`
  - `src/components/ControlCenterView.tsx`
  - `src/components/ClientOffersView.tsx`
  - `src/components/OrdersAndTripsView.tsx`
  - `src/components/AnalysisAndScenariosView.tsx`
  - `index.html`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `2.90s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-09 23:19 — Redesign macOS Tahoe + Grilă Planning Orară (08:00–15:00 × 7 Zile) cu Creare Rapidă pe Celulă, Drag & Drop 3-Way și Hartă OpenStreetMap Fără API Key
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. **Planning 7 Zile (`src/components/Planning7DaysView.tsx`)**: Reconstruit exact pe structura din captura de referință:
     - Grilă orară pe 7 zile (`LUN 9` .. `DUM 15` × `08:00` .. `15:00`) cu totaluri zilnice de tonaj și LDM (`T | LDM`) sub fiecare zi.
     - Carduri detaliate în celule cu textură de hartă în fundal, header colorat, badge LDM, tonaj portocaliu (`T`), distanță magenta (`km`), temperatură (`°C`) și camion alocat.
     - **Creare rapidă pe orice celulă**: Click pe orice celulă `(Zi, Oră)` deschide instant modalul de adăugare rapidă pre-completat cu ziua și ora celulei.
     - **Drag & Drop în 3 direcții**: (a) mutare carduri între oricare două celule `(Zi, Oră)`, (b) tragere comenzi din panoul lateral **`COMENZI ÎN AȘTEPTARE`** direct pe orice celulă din calendar, (c) tragere camioane/remorci din panoul lateral **`CAMIOANE & REMORCI (ECHIPE)`** direct peste o cursă din calendar pentru alocarea camionului.
     - Secțiunea **`((o)) URMĂRIRE LIVE`** integrată direct sub tabelul de planning.
  2. **Hartă Live OpenStreetMap 100% Gratuită, Fără API Key (`src/components/EuropeLiveMap.tsx`)**:
     - Înlocuit tile-urile Carto (care cereau API key) cu tile-urile oficiale gratuite **OpenStreetMap (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`)** — zero chei API, rezoluție nativă, markere de camion fără suprapunere, coridoare luminate și puncte Smart Trailer Swap.
  3. **Design macOS Tahoe (Liquid Glass) & Optimizare Mobil (`src/index.css`, `src/App.tsx`, `src/components/ControlCenterView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/TrailerSwapView.tsx`, `src/components/SmartGroupageView.tsx`)**:
     - Sidebar flotant macOS Tahoe pe desktop și dock flotant iOS/Tahoe în partea de jos pe mobil, selector de zile pe mobil și componente tactile.
- **Fișiere:**
  - `src/index.css`
  - `src/App.tsx`
  - `src/components/EuropeLiveMap.tsx`
  - `src/components/Planning7DaysView.tsx`
  - `src/components/ControlCenterView.tsx`
  - `src/components/ClientOffersView.tsx`
  - `src/components/TrailerSwapView.tsx`
  - `src/components/SmartGroupageView.tsx`
  - `package.json`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `2.57s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-09 21:05 — Configurare și pornire server pe portul 3645 (http://localhost:3645)
- **Autor:** Antigravity
- **Ce s-a făcut:** S-a configurat portul implicit `3645` în `vite.config.ts`, s-a pornit serverul de dezvoltare Vite pe `http://localhost:3645/` și s-a deschis aplicația în browser.
- **Fișiere:** `vite.config.ts`, `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** Server dev activ pe `http://localhost:3645/` (`200 OK`).

### 2026-11-09 19:23 — Implementare Completă Smart Groupage (8 Criterii, Comparator Multi-Variantă & Transfer Marfă între Remorci) + Drag & Drop Remorci
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. S-a implementat integral specificația **Smart Groupage – optimizarea grupajelor** în [`src/components/SmartGroupageView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/SmartGroupageView.tsx) și [`src/data/mockData.ts`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/data/mockData.ts):
     - Evaluarea automată a remorcilor compatibile la introducerea unei comenzi noi pe baza celor **8 criterii obligatorii**: (1) Traseu existent, (2) Capacitate LDM pe segmente, (3) Temperatura solicitată, (4) Ore de încărcare și descărcare, (5) Kilometri suplimentari, (6) Timp suplimentar, (7) Cost incremental, (8) Venit și profit estimat.
     - **Comparator Multi-Variantă (`Varianta 1 — Recomandată AI` vs `Varianta 2 — Alternativă Directă` vs `Varianta 3 — Cu Transfer Marfă în Hub`)** pentru ca dispecerul să compare mai multe variante înainte de confirmare.
     - **Identificarea oportunităților de transfer de marfă între remorci (`CARGO_TRANSFER_OPPORTUNITIES`)** în puncte unde transferul este permis contractual și fezabil tehnic (fără sigiliu vamal blocat, cu rampă frigo controlată și stivuitor, ex. Hub Frankfurt și Baza Oradea).
  2. S-a extins **Drag & Drop-ul din [`src/components/Planning7DaysView.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/components/Planning7DaysView.tsx)** astfel încât dispecerul să poată trage cu mouse-ul atât **comenzile**, cât și **remorcile** (pentru interschimbarea rapidă a capetelor tractor/șoferilor direct în tabelul pe 7 zile).
  3. S-a extins Vectorul 3 din [`run_prepush_audit.py`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/.agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py) cu verificarea automată a celor 8 criterii Smart Groupage și a modulului de transfer marfă între remorci (`21/21` teste promovate).
- **Fișiere:**
  - `src/data/mockData.ts`
  - `src/components/SmartGroupageView.tsx`
  - `src/components/Planning7DaysView.tsx`
  - `src/App.tsx`
  - `.agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py`
  - `.agents/CHANGELOG.md`
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`21/21` verificări promovate în `2.82s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-09 19:17 — Adăugare Modul Comenzi & Curse (Wizard 3 Pași), Tahograf Digital & Facturare/Profitabilitate
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. S-a adăugat modulul complet **`Comenzi & Curse`** (`src/components/OrdersAndTripsView.tsx`), conform designului desktop TMS din captura clientului: tabel filtrabil de comenzi cu status documente CMR, modal de creare `+ Comandă nouă` (cu sanitizare numerică rezilientă la virgulă/punct și validare LDM `0.4–13.6`, tonaj `<= 22t`, temperatură `-25..+25°C`) și **Wizard-ul „Cursă nouă” în 3 pași (`1. Detalii Comandă -> 2. Alocare Vehicul & Șofer -> 3. Confirmare & LDM`)** care trimite comanda direct în Planning-ul pe 7 zile.
  2. S-a extins modulul **`Flotă, Tahograf & Facturi`** (`src/components/TmsOperationsView.tsx`) cu 3 sub-secțiuni interactive: (a) Telemetrie GPS Cargo Track & senzori agregat frigo Bi-Temp, (b) Monitorizarea timpilor legali din Tahograful Digital (Reg. CE 561/2006 — ore zilnice și săptămânale rămase, eligibilitate Smart Swap), (c) Tabelul de Facturare, Costuri Directe, Bonus Grupaj și Marjă Netă pe cursă/remorcă, cu emitere 1-click a facturii.
  3. S-a conectat căutarea globală din headerul [`src/App.tsx`](file:///Users/eugeniucazmal/Downloads/dev_office/Blue%20Trans/src/App.tsx) pentru filtrarea instantanee după număr remorcă, tractor, șofer sau oraș de pe rută.
- **Fișiere:**
  - `src/components/OrdersAndTripsView.tsx` (nou)
  - `src/components/TmsOperationsView.tsx` (extins)
  - `src/App.tsx` (actualizat cu noul tab `Comenzi & Curse` și căutare globală live)
- **Ramură / Commit:** `main` (fără commit nou)
- **Build / Teste:** `npm run build` OK (0 erori) · `run_prepush_audit.py` OK (`20/20` verificări promovate în `2.28s` — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).

### 2026-11-09 18:35 — Inițializare SFERLE TMS PRO (Blue Trans Spedition), Audit Gatekeeper & Sincronizare Paperclip
- **Autor:** Antigravity
- **Ce s-a făcut:**
  1. Construirea aplicației web interactive **SFERLE TMS PRO — Blue Trans Spedition** (React 19 + TypeScript + Tailwind CSS + Vite) cu toate cele 8 cerințe și cele 5 ecrane de referință: Control Center, Planning pe 7 Zile cu Drag & Drop și calcul LDM/Tonaj pe segmente + Bi-Temp (Zona 1 / Zona 2), Smart Groupage & Alerte Spațiu Neutilizat + Disponibilități Viitoare, modulul diferențiator **Smart Trailer Swap** (cele 4 scenarii obligatorii + cele 4 opțiuni post-swap per tractor + dublă confirmare șoferi + Cargo Track API & Tahograf), Oferte Automate către Clienți cu e-mail comercial, link portal și **Regula Obligatorie Soft-Lock** (`3.0 LDM` din `4.2 LDM`), plus tab-ul și documentul cu răspunsurile analitice pentru Călin Sferle.
  2. Implementarea sistemului automat de verificare Pre-Push în 6 faze **`audit-gatekeeper`** (`.agents/skills/audit-gatekeeper/SKILL.md` și `.agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py`).
  3. Configurarea regulilor de sincronizare continuă **Antigravity ↔ Paperclip** (`.agents/rules/paperclip-sync.md`, `.agents/AGENTS.md`, `.agents/CHANGELOG.md`) și inițializarea depozitului Git local.
- **Fișiere:**
  - `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`
  - `src/main.tsx`, `src/index.css`, `src/App.tsx`, `src/data/mockData.ts`
  - `src/components/ControlCenterView.tsx`, `src/components/Planning7DaysView.tsx`, `src/components/SmartGroupageView.tsx`, `src/components/TrailerSwapView.tsx`, `src/components/ClientOffersView.tsx`, `src/components/AnalysisAndScenariosView.tsx`, `src/components/TmsOperationsView.tsx`
  - `ANALIZA_SI_SCENARII_BLUE_TRANS.md`
  - `.agents/skills/audit-gatekeeper/SKILL.md`, `.agents/skills/audit-gatekeeper/scripts/run_prepush_audit.py`
  - `.agents/rules/paperclip-sync.md`, `.agents/rules/audit-gatekeeper.md`, `.agents/AGENTS.md`, `.agents/CHANGELOG.md`
- **Ramură / Commit:**
  - Ramură: `main` (depozit proaspăt inițializat, fără commit încă — `git log -1 --oneline`: niciun commit efectuat încă)
  - Stare `git status --short`:
    `?? .agents/`, `?? .gitignore`, `?? ANALIZA_SI_SCENARII_BLUE_TRANS.md`, `?? index.html`, `?? package-lock.json`, `?? package.json`, `?? src/`, `?? tsconfig.json`, `?? vite.config.ts`
- **Build / Teste:** `npm run build` (`tsc -b && vite build`) OK (0 erori) · `run_prepush_audit.py` OK (`20/20` verificări promovate — `🟢 VERDE — 100% SIGUR PENTRU PUSH`).
