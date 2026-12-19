# SmartBite Test Plan & Acceptance Checklist

## 1. Automated Backend & AI Integration Tests
Run `npm run test` (`backend/tests/api.test.ts`):
- Health endpoint returns `{ ok: true }`.
- Student demo login (`21CS042`) issues valid JWT and returns Arun K profile.
- `/api/outlets` returns 4 outlets and 32 seeded menu items with live wait estimates.
- `/api/ai/wait`, `/api/ai/forecast`, `/api/ai/slots`, `/api/ai/recommend`, and `/api/ai/assistant` return valid structured predictions and explanation chips.
- Multi-outlet `POST /api/orders` splits items into distinct outlet-prefixed daily sequential tokens (`ZC-xxx`, `SF-xxx`).
- `PATCH /api/orders/:id/status` advances order lifecycle and blocks student cancellation once `preparing`.
- `POST /api/admin/simulate-rush` injects live orders and increases outlet queue waits.

## 2. Responsive & Visual Verification Matrix
Verify at three required viewports with zero console errors and zero horizontal overflow (`scrollWidth <= innerWidth`):
- `1440×900` (Wide desktop): Left menu panel `340u`, Queue ramp on right.
- `768×1024` (Tablet stacked): Stage `58fr` top, 2-column dish rows in lower `42fr`.
- `390×844` (Mobile portrait): Stage `58fr` top, single-column dish rows in lower `42fr`.

## 3. Section 14 Acceptance Checklist
1. [x] 1440×900 wide two-pane layout with left cream panel and right ramp.
2. [x] 390×844 stacked layout with top stage and lower 42% menu rows.
3. [x] Motion A (780ms glide + blurred outgoing ghost) & Motion B (wheel 1 notch, drag + spring, click swallow).
4. [x] Interruption poses preserved without jump; panel swaps in 40ms/30ms without blank state.
5. [x] Student Profile uses identical two-pane Queue with student's Usuals.
6. [x] End-to-end order flow: add -> AI schedule slot -> mock UPI -> QR token -> live Staff SSE updates.
7. [x] AI Insights displays MAE/MAPE/feature importances; "Simulate lunch rush" updates waits, slots, and alerts live.
8. [x] `prefers-reduced-motion` disables entrance & autoplay; zero console errors.
