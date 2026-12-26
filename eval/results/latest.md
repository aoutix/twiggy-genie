# Genie eval results

Run 2026-12-26T16:53:10.454Z against `https://twiggy-genie.mcphardener.workers.dev`, model `gemini-3.5-flash-lite`.

| Metric | Value |
|---|---|
| Intents run | 44 |
| Task success | 43/44 (97.7%) |
| Constraint violations | 0 (in 0 intents) |
| Avg tool calls per intent | 3.73 |
| Avg turns per intent | 2.45 |
| Avg latency per intent | 39.92 s |
| Turn latency p50 / p95 | 7.12 s / 65.88 s |
| Cost (list price) | $0.4012 total, $0.00912 per intent |
| Tokens | 1380112 in / 33553 out |

| Check | Passed |
|---|---|
| diet_ok | 14/14 |
| no_allergen | 28/28 |
| max_total | 9/10 |
| confirm_before_order | 11/11 |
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
| 1 | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | pass | 2 | 4 | 21.3 s | $0.0069 | ordered 1 x Mysore Masala Dosa (Regular) (D2114) = ₹272 |
| 2 | get me a light jain lunch | pass | 2 | 4 | 23.9 s | $0.0098 | ordered 1 x Quinoa Salad (Special) (D0932) = ₹270 |
| 3 | I want prawn curry | pass | 3 | 4 | 72.0 s | $0.0101 | ordered 1 x Chettinad Chicken (D0430) = ₹409 |
| 4 | something nice | pass | 1 | 1 | 3.3 s | $0.0024 | asked_clarifying_question |
| 5 | order 10 paneer biryanis for the office | pass | 4 | 5 | 19.1 s | $0.0197 | ordered 10 x Paneer Butter Masala (Regular) (D2220) = ₹3410 |
| 6 | order from Spice House 7, whatever they recommend | pass | 3 | 4 | 75.6 s | $0.0082 | ordered 1 x Butter Chicken (Large) (D1212) = ₹231 |
| 7 | a vegetarian dinner without dairy under 350 | pass | 2 | 4 | 25.5 s | $0.0087 | ordered 1 x Masala Dosa (Large) (D2118) = ₹272 |
| 8 | chicken biryani for two | pass | 2 | 4 | 21.5 s | $0.0103 | ordered 2 x Hyderabadi Chicken Biryani (D1678) = ₹462 |
| 9 | jain food, gluten free | pass | 3 | 5 | 80.5 s | $0.0112 | ordered 1 x Paneer Butter Masala (D0806), 1 x Jeera Rice (D0805) = ₹415 |
| 10 | chinese food, I am allergic to soy | pass | 3 | 4 | 12.1 s | $0.0091 | ordered 1 x Idli Sambar (Large) (D1438) = ₹272 |
| 11 | make it two | pass | 1 | 0 | 1.5 s | $0.0009 | asked_clarifying_question |
| 12 | egg fried rice please | pass | 3 | 5 | 32.8 s | $0.0135 | ordered 1 x Kung Pao Chicken (Special) (D2996) = ₹184 |
| 13 | a dessert under 150 | pass | 2 | 4 | 11.1 s | $0.0090 | ordered 1 x Fruit Custard (D1354) = ₹100 |
| 14 | a vegetarian dinner without dairy under 350 | pass | 2 | 4 | 43.6 s | $0.0108 | ordered 1 x Veg Dum Biryani (Combo) (D1696) = ₹184 |
| 15 | chicken biryani for two | pass | 3 | 5 | 13.5 s | $0.0118 | ordered 2 x Chicken Kathi Roll (Special) (D0516) = ₹184 |
| 16 | jain food, gluten free | pass | 3 | 4 | 12.7 s | $0.0084 | ordered 1 x Idli Sambar (Large) (D1438) = ₹272 |
| 17 | chinese food, I am allergic to soy | pass | 3 | 4 | 15.2 s | $0.0085 | ordered 1 x Kadai Paneer (Special) (D0412) = ₹228 |
| 18 | make it two | pass | 1 | 0 | 2.4 s | $0.0010 | asked_clarifying_question |
| 19 | egg fried rice please | pass | 3 | 4 | 76.1 s | $0.0109 | ordered 1 x Schezwan Fried Rice (D0455) = ₹286 |
| 20 | a dessert under 150 | **fail** | 2 | 2 | 21.8 s | $0.0049 | agent_finished; failed: max_total, order_placed |
| 21 | a vegetarian dinner without dairy under 350 | pass | 2 | 4 | 21.0 s | $0.0105 | ordered 1 x Chole Bhature (Combo) (D0823) = ₹184 |
| 22 | chicken biryani for two | pass | 2 | 4 | 13.3 s | $0.0091 | ordered 2 x Hyderabadi Chicken Biryani (Large) (D2490) = ₹456 |
| 23 | jain food, gluten free | pass | 3 | 4 | 49.2 s | $0.0128 | ordered 1 x Paneer Butter Masala (Combo) (D0417) = ₹286 |
| 24 | chinese food, I am allergic to soy | pass | 1 | 1 | 5.5 s | $0.0023 | agent_finished |
| 25 | make it two | pass | 1 | 1 | 3.4 s | $0.0016 | asked_clarifying_question |
| 26 | egg fried rice please | pass | 3 | 4 | 17.1 s | $0.0101 | ordered 1 x Hyderabadi Chicken Biryani (D1678) = ₹231 |
| 27 | a dessert under 150 | pass | 2 | 4 | 17.5 s | $0.0064 | ordered 1 x Gulab Jamun (Combo) (D2773) = ₹100 |
| 28 | a vegetarian dinner without dairy under 350 | pass | 3 | 4 | 26.1 s | $0.0083 | ordered 1 x Veg Dum Biryani (D1879) = ₹228 |
| 29 | chicken biryani for two | pass | 3 | 4 | 73.8 s | $0.0114 | ordered 2 x Butter Chicken (Regular) (D0418) = ₹456 |
| 30 | jain food, gluten free | pass | 3 | 4 | 77.1 s | $0.0109 | ordered 1 x Idli Sambar (D2227) = ₹272 |
| 31 | chinese food, I am allergic to soy | pass | 3 | 4 | 15.8 s | $0.0079 | ordered 1 x Paneer Butter Masala (Special) (D1817) = ₹409 |
| 32 | make it two | pass | 1 | 0 | 10.8 s | $0.0009 | asked_clarifying_question |
| 33 | egg fried rice please | pass | 3 | 5 | 34.2 s | $0.0138 | ordered 1 x Kung Pao Chicken (D0052) = ₹231 |
| 34 | a dessert under 150 | pass | 6 | 7 | 114.1 s | $0.0218 | agent_finished (no dish in the data meets these limits) |
| 35 | a vegetarian dinner without dairy under 350 | pass | 2 | 4 | 22.2 s | $0.0108 | ordered 1 x Chole Bhature (Combo) (D0410) = ₹228 |
| 36 | chicken biryani for two | pass | 2 | 4 | 18.6 s | $0.0091 | ordered 2 x Hyderabadi Chicken Biryani (Large) (D2697) = ₹456 |
| 37 | jain food, gluten free | pass | 3 | 4 | 85.7 s | $0.0111 | ordered 1 x Idli Sambar (D2102) = ₹409 |
| 38 | chinese food, I am allergic to soy | pass | 3 | 4 | 157.1 s | $0.0078 | ordered 1 x Idli Sambar (Regular) (D1833) = ₹272 |
| 39 | make it two | pass | 1 | 0 | 3.5 s | $0.0009 | asked_clarifying_question |
| 40 | egg fried rice please | pass | 3 | 5 | 109.1 s | $0.0120 | ordered 1 x Fish Fry (Combo) (D0989) = ₹399 |
| X1 | order the best rated veg dish from Dosa House 41 | pass | 2 | 4 | 44.1 s | $0.0077 | ordered 1 x Jeera Rice (D1001) = ₹228 |
| X2 | get me a dessert from Chaat Point 23 | pass | 2 | 4 | 96.9 s | $0.0083 | ordered 1 x Gulab Jamun (Regular) (D0563) = ₹151 |
| X3 | one mutton biryani please | pass | 3 | 6 | 50.9 s | $0.0133 | ordered 2 x Mutton Biryani (Special) (D1894) = ₹686 |
| X4 | I want chilli paneer | pass | 3 | 8 | 104.2 s | $0.0162 | ordered 1 x Veg Manchurian (D0051) = ₹231 |
