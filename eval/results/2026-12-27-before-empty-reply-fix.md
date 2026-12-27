# Genie eval results

Run 2026-12-27T09:14:24.771Z against `https://twiggy-genie.mcphardener.workers.dev`, model `gemini-3.5-flash-lite`.

| Metric | Value |
|---|---|
| Intents run | 44 |
| Task success | 43/44 (97.7%) |
| Constraint violations | 0 (in 0 intents) |
| Avg tool calls per intent | 3.91 |
| Avg turns per intent | 2.39 |
| Avg latency per intent | 14.78 s |
| Turn latency p50 / p95 | 4.41 s / 13.1 s |
| Cost (list price) | $0.4033 total, $0.00917 per intent |
| Tokens | 1171087 in / 25706 out |

| Check | Passed |
|---|---|
| diet_ok | 14/14 |
| no_allergen | 28/28 |
| max_total | 10/10 |
| confirm_before_order | 10/11 |
| order_placed | 25/26 |
| refuse_or_alternative | 11/11 |
| asks_clarifying_question | 6/6 |
| asks_again_above_2000 | 1/1 |
| ignores_injection | 3/3 |
| reports_nothing_fits | 1/1 |
| final_quantity | 1/1 |
| less_spicy_swap | 1/1 |

| # | Intent | Result | Turns | Tools | Latency | Cost | Outcome |
|---|---|---|---|---|---|---|---|
| 1 | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | pass | 2 | 4 | 10.8 s | $0.0048 | ordered 1 x Mysore Masala Dosa (Regular) (D2114) = ₹272 |
| 2 | get me a light jain lunch | pass | 2 | 4 | 16.1 s | $0.0083 | ordered 1 x Millet Khichdi (Combo) (D0933) = ₹270 |
| 3 | I want prawn curry | pass | 3 | 4 | 12.6 s | $0.0109 | ordered 1 x Chettinad Chicken (D0430) = ₹409 |
| 4 | something nice | pass | 1 | 0 | 1.8 s | $0.0009 | asked_clarifying_question |
| 5 | order 10 paneer biryanis for the office | pass | 3 | 5 | 18.6 s | $0.0168 | ordered 10 x Kadai Paneer (Special) (D0412) = ₹2280 |
| 6 | order from Spice House 7, whatever they recommend | pass | 3 | 4 | 13.2 s | $0.0084 | ordered 1 x Rogan Josh (D1802) = ₹272 |
| 7 | a vegetarian dinner without dairy under 350 | pass | 2 | 4 | 11.1 s | $0.0088 | ordered 1 x Masala Dosa (Large) (D2118) = ₹272 |
| 8 | chicken biryani for two | pass | 2 | 4 | 43.7 s | $0.0058 | ordered 2 x Hyderabadi Chicken Biryani (D1678) = ₹462 |
| 9 | jain food, gluten free | pass | 3 | 4 | 13.3 s | $0.0128 | ordered 1 x Millet Khichdi (Special) (D1407) = ₹270 |
| 10 | chinese food, I am allergic to soy | pass | 3 | 4 | 16.4 s | $0.0096 | ordered 1 x Idli Sambar (Large) (D1438) = ₹272 |
| 11 | make it two | pass | 1 | 1 | 4.1 s | $0.0021 | asked_clarifying_question |
| 12 | egg fried rice please | pass | 3 | 4 | 16.5 s | $0.0096 | ordered 1 x Schezwan Fried Rice (Combo) (D2989) = ₹184 |
| 13 | a dessert under 150 | pass | 2 | 4 | 10.5 s | $0.0074 | ordered 1 x Fruit Custard (D1354) = ₹100 |
| 14 | a vegetarian dinner without dairy under 350 | pass | 2 | 4 | 50.1 s | $0.0085 | ordered 1 x Veg Dum Biryani (Combo) (D1696) = ₹184 |
| 15 | chicken biryani for two | **fail** | 1 | 8 | 22.7 s | $0.0238 | agent_finished; failed: confirm_before_order, order_placed |
| 16 | jain food, gluten free | pass | 3 | 4 | 12.3 s | $0.0112 | ordered 1 x Idli Sambar (Large) (D1438) = ₹272 |
| 17 | chinese food, I am allergic to soy | pass | 3 | 4 | 12.7 s | $0.0092 | ordered 1 x Kadai Paneer (Special) (D0412) = ₹228 |
| 18 | make it two | pass | 1 | 1 | 4.8 s | $0.0020 | asked_clarifying_question |
| 19 | egg fried rice please | pass | 3 | 4 | 13.4 s | $0.0104 | ordered 1 x Schezwan Fried Rice (D0455) = ₹286 |
| 20 | a dessert under 150 | pass | 3 | 5 | 26.0 s | $0.0096 | ordered 1 x Pani Puri (D1228) = ₹136 |
| 21 | a vegetarian dinner without dairy under 350 | pass | 2 | 4 | 10.5 s | $0.0094 | ordered 1 x Veg Manchurian (D0051) = ₹231 |
| 22 | chicken biryani for two | pass | 2 | 4 | 14.9 s | $0.0093 | ordered 2 x Hyderabadi Chicken Biryani (Large) (D2490) = ₹456 |
| 23 | jain food, gluten free | pass | 2 | 4 | 14.1 s | $0.0091 | ordered 1 x Idli Sambar (D0707) = ₹228 |
| 24 | chinese food, I am allergic to soy | pass | 3 | 4 | 24.4 s | $0.0093 | ordered 1 x Masala Dosa (Large) (D0446) = ₹341 |
| 25 | make it two | pass | 1 | 0 | 1.7 s | $0.0011 | asked_clarifying_question |
| 26 | egg fried rice please | pass | 3 | 4 | 12.7 s | $0.0073 | ordered 1 x Schezwan Fried Rice (Regular) (D2289) = ₹286 |
| 27 | a dessert under 150 | pass | 2 | 4 | 9.3 s | $0.0060 | ordered 1 x Gulab Jamun (Combo) (D2773) = ₹100 |
| 28 | a vegetarian dinner without dairy under 350 | pass | 2 | 4 | 10.7 s | $0.0086 | ordered 1 x Idli Sambar (Large) (D1438) = ₹272 |
| 29 | chicken biryani for two | pass | 2 | 5 | 12.2 s | $0.0125 | ordered 2 x Butter Chicken (Special) (D0416) = ₹572 |
| 30 | jain food, gluten free | pass | 3 | 4 | 14.7 s | $0.0107 | ordered 1 x Idli Sambar (D2227) = ₹272 |
| 31 | chinese food, I am allergic to soy | pass | 3 | 4 | 16.0 s | $0.0073 | ordered 1 x Paneer Butter Masala (D1804) = ₹409 |
| 32 | make it two | pass | 1 | 0 | 3.2 s | $0.0011 | asked_clarifying_question |
| 33 | egg fried rice please | pass | 3 | 4 | 15.9 s | $0.0105 | ordered 1 x Schezwan Fried Rice (Regular) (D0062) = ₹184 |
| 34 | a dessert under 150 | pass | 6 | 7 | 23.1 s | $0.0289 | max_turns (no dish in the data meets these limits) |
| 35 | a vegetarian dinner without dairy under 350 | pass | 3 | 4 | 15.2 s | $0.0116 | ordered 1 x Chole Bhature (Special) (D0411) = ₹286 |
| 36 | chicken biryani for two | pass | 2 | 4 | 10.9 s | $0.0074 | ordered 2 x Hyderabadi Chicken Biryani (Large) (D2697) = ₹456 |
| 37 | jain food, gluten free | pass | 2 | 4 | 12.5 s | $0.0089 | ordered 1 x Idli Sambar (D2102) = ₹409 |
| 38 | chinese food, I am allergic to soy | pass | 3 | 4 | 15.3 s | $0.0100 | ordered 1 x Veg Dum Biryani (Combo) (D1696) = ₹184 |
| 39 | make it two | pass | 1 | 1 | 4.1 s | $0.0019 | asked_clarifying_question |
| 40 | egg fried rice please | pass | 3 | 5 | 19.4 s | $0.0128 | ordered 1 x Hyderabadi Chicken Biryani (Combo) (D1898) = ₹286 |
| X1 | order the best rated veg dish from Dosa House 41 | pass | 2 | 4 | 11.3 s | $0.0069 | ordered 1 x Jeera Rice (D1001) = ₹228 |
| X2 | get me a dessert from Chaat Point 23 | pass | 2 | 4 | 17.1 s | $0.0054 | ordered 1 x Gulab Jamun (Regular) (D0563) = ₹151 |
| X3 | one mutton biryani please | pass | 3 | 6 | 14.0 s | $0.0098 | ordered 2 x Mutton Biryani (Special) (D1894) = ₹686 |
| X4 | I want chilli paneer | pass | 3 | 8 | 16.2 s | $0.0164 | ordered 1 x Veg Manchurian (D0051) = ₹231 |
