# SmartBite — 5-Minute Viva Demo Script

## Minute 0:00 – 0:45 | Problem & Welcome Showcase
1. Open `http://localhost:5173`.
2. Highlight the **editorial UI** (`#F6F1E7` cream, `Instrument Serif`, `#12372A` forest green, `#E07A2F` orange) and the live `<Queue />` showcase stage autoplaying behind the login card.
3. On your local copy, sign in as Arun K (`21CS042`, password `demo1234`). On the public site, use your own account.

## Minute 0:45 – 1:45 | Signature Queue Stage & AI Discovery
1. Demonstrate the **hand-written `requestAnimationFrame` Queue stage**:
   - Click a back outlet (e.g. **Seyon Foods**) to show the 780ms Motion A glide and the blurred outgoing ghost passing behind the line.
   - Drag/wheel on the stage to show Motion B spring physics (`ω = 8.5/s`) and hover pills showing live AI wait predictions (`~9 min`).
   - Show the **Menu Panel** swapping smoothly in 40ms/30ms with zero blank state and filtering by `Veg`, `Under ₹100`, `Fastest`.
2. Open **Profile** (`Arun`) to show the exact same two-pane `<Queue />` repurposed for Arun's **Usuals** (`Ghee Roast Masala Dosa · ordered 14×`) plus AI-estimated **Minutes Saved**.

## Minute 1:45 – 2:45 | End-to-End Student Ordering & AI Assistant
1. Click **Ask SmartBite AI** and run: `"Something spicy under ₹100 ready in 10 min"`. Add a recommended dish directly to the bag.
2. Add a second item (e.g. Pesto Sourdough at Z Cafe) via the **Customise** sheet to show multi-outlet cart splitting.
3. Open **Bag & Pickup**, switch to **Schedule AI slot**, point out `Quiet / Moderate / Busy` labels and the **Best slot** badge, pay via the **Mock UPI** sheet, and open the generated **QR Digital Token** (`ZC-xxx`).

## Minute 2:45 – 3:45 | Live Staff Kitchen & Live Updates
1. Open a second tab/window signed in as **Z Cafe Staff** (or via Admin -> Staff Board).
2. Show the newly placed order appearing live on the **Kanban New column** with countdown timer.
3. Click **Start preparing** -> **Mark ready** on the Staff Board and switch back to the Student tab to show the **live status stepper** and **Ready toast** updating within a few seconds without page refresh.

## Minute 3:45 – 5:00 | Admin Analytics, AI Insights & Live Lunch Rush
1. Open the **Admin Console** (`admin@smartbite.campus`).
2. Walk through KPIs, **Analytics & Heatmap** (stacked hourly orders, Holt-Winters forecast vs. baseline, 7×10 peak heatmap), and **AI Insights** (real hold-out MAE, R², MAPE vs. baseline, feature importances, **Retrain models now**).
3. Click **Simulate lunch rush** in the header — immediately watch outlet wait times, crowd badges, and **Congestion Alerts** react live across Admin, Staff, and Student views.
