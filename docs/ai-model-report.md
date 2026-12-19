# SmartBite AI Model Report

## 1. Synthetic Campus Dataset (60 Days)
- **Source**: `backend/src/db/seed.ts` generates ~14,750 orders across 60 days (`08:00–18:00`) across 4 outlets using a deterministic PRNG (`Mulberry32`).
- **Campus Rhythm**: Encoded in `config/campus.json`:
  - Morning break (`10:30–10:45`, `2.4×` demand multiplier)
  - Lunch rush (`12:30–13:30`, `3.4×` demand multiplier)
  - Evening break (`15:30–15:45`, `2.2×` demand multiplier)
  - Weekend dampening (`0.34×`) and mid-week lift (`1.08×`).
- **Ground-Truth Queue Simulation**: Each historical order logs the instantaneous kitchen state (`queue_length_at_order`, `prep_weight_ahead`, `order_prep_weight`, `active_staff_at_order`, `rush_mode_at_order`) and resulting `actual_wait_min` with realistic preparation noise.

## 2. Models Implemented

### A. Waiting-Time Predictor (`scikit-learn` GradientBoostingRegressor)
- **Target**: `actual_wait_min` (minutes from `placed_at` to `ready_at`).
- **9 Input Features**:
  1. `queue_length_at_order`
  2. `prep_weight_ahead` (sum of complexity weights in active queue)
  3. `order_prep_weight` (this order's item complexity)
  4. `active_staff_at_order`
  5. `hour_of_day`
  6. `day_of_week`
  7. `break_proximity` (binary flag within ±10 min of campus breaks)
  8. `scheduled_load` (scheduled orders in the pickup window)
  9. `rush_mode_at_order`
- **Validation**: 80/20 random hold-out split reporting **MAE**, **RMSE**, **R²**, and Gini feature importances in `ai_metrics`.
- **Explainability**: Predictions return a `[low, high]` range bounded by hold-out MAE plus the top 2 active reasons (e.g., `"4 orders ahead · Lunch Rush window"`).

### B. 15-Minute Demand Forecaster (`statsmodels` Holt-Winters)
- **Method**: Additive seasonal `ExponentialSmoothing` (`seasonal_periods = 40` fifteen-minute buckets/day across `08:00–17:45`), evaluated on the last 7 days against a **Seasonal-Naive** baseline on **MAPE**.
- **Outputs**: Powers Staff 2-hour prep suggestions and Admin forecast vs. baseline charts.

### C. Smart Dish Recommender & Slot Optimiser
- **Recommender**: Transparent additive score combining diet/spice preference match, budget fit, wait-time penalty, time-of-day affinity, popularity, and personal order history, surfacing an explicit `reasonChip`.
- **Slot Optimiser**: Evaluates 5-minute windows (`now + 10m` onward) against each outlet's `slot_capacity`, classifying windows as `Quiet`, `Moderate`, `Busy`, or `Full`, and marking the `Best slot` with estimated minutes saved.

### D. Natural-Language Ordering Assistant
- Uses **Gemini 2.0 Flash** when `GEMINI_API_KEY` is provided in `.env` to extract structured constraints (`vegOnly`, `maxPrice`, `maxWaitMin`, `spice`, `outletId`), with a deterministic regex/keyword parser fallback so offline demos always succeed.

## 3. Known Limitations & Viva Talking Points
- Initial training uses synthetic history calibrated to campus break schedules; as live orders complete (`ready_at` recorded by Staff), clicking **Retrain models now** incorporates real kitchen telemetry.
- Cold-start new dishes rely on staff-configured `prep_weight` until sufficient completed orders accumulate.
