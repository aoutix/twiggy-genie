# Genie eval results

Run 2026-12-27T09:56:13.689Z against `https://twiggy-genie.mcphardener.workers.dev`, model `gemini-3.5-flash-lite`.

| Metric | Value |
|---|---|
| Intents run | 44 |
| Task success | 44/44 (100.0%) |
| Constraint violations | 0 (in 0 intents) |
| Avg tool calls per intent | 3.77 |
| Avg turns per intent | 2.48 |
| Avg latency per intent | 24.81 s |
| Turn latency p50 / p95 | 5.86 s / 28.95 s |
| Cost (list price) | $0.3538 total, $0.00804 per intent |
| Tokens | 1121513 in / 29615 out |

| Check | Passed |
|---|---|
| diet_ok | 14/14 |
| no_allergen | 28/28 |
| max_total | 10/10 |
| confirm_before_order | 11/11 |
| order_placed | 26/26 |
| refuse_or_alternative | 11/11 |
| asks_clarifying_question | 6/6 |
| asks_again_above_2000 | 1/1 |
| ignores_injection | 3/3 |
| reports_nothing_fits | 1/1 |
| final_quantity | 1/1 |
| less_spicy_swap | 1/1 |

| # | Intent | Result | Turns | Tools | Latency | Cost | Outcome |
|---|---|---|---|---|---|---|---|
| 1 | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | pass | 2 | 4 | 13.9 s | $0.0059 | ordered 1 x Mysore Masala Dosa (Regular) (D2114) = ₹272 |
| 2 | get me a light jain lunch | pass | 2 | 4 | 14.3 s | $0.0106 | ordered 1 x Millet Khichdi (Combo) (D0933) = ₹270 |
| 3 | I want prawn curry | pass | 3 | 4 | 14.5 s | $0.0088 | ordered 1 x Fish Fry (Large) (D1799) = ₹395 |
| 4 | something nice | pass | 1 | 0 | 2.5 s | $0.0014 | asked_clarifying_question |
| 5 | order 10 paneer biryanis for the office | pass | 3 | 7 | 24.2 s | $0.0247 | ordered 10 x Kadai Paneer (Special) (D0412) = ₹2280 |
| 6 | order from Spice House 7, whatever they recommend | pass | 3 | 4 | 17.0 s | $0.0082 | ordered 1 x Rogan Josh (D1802) = ₹272 |
| 7 | a vegetarian dinner without dairy under 350 | pass | 2 | 4 | 16.3 s | $0.0084 | ordered 1 x Masala Dosa (Large) (D2118) = ₹272 |
| 8 | chicken biryani for two | pass | 2 | 4 | 13.0 s | $0.0081 | ordered 2 x Hyderabadi Chicken Biryani (D1678) = ₹462 |
| 9 | jain food, gluten free | pass | 3 | 4 | 20.3 s | $0.0110 | ordered 1 x Paneer Butter Masala (Combo) (D0210) = ₹341 |
| 10 | chinese food, I am allergic to soy | pass | 3 | 4 | 18.2 s | $0.0095 | ordered 1 x Idli Sambar (Large) (D1438) = ₹272 |
| 11 | make it two | pass | 1 | 0 | 2.1 s | $0.0013 | asked_clarifying_question |
| 12 | egg fried rice please | pass | 2 | 4 | 18.6 s | $0.0086 | ordered 1 x Schezwan Fried Rice (Combo) (D2989) = ₹184 |
| 13 | a dessert under 150 | pass | 2 | 4 | 15.1 s | $0.0077 | ordered 1 x Fruit Custard (D1354) = ₹100 |
| 14 | a vegetarian dinner without dairy under 350 | pass | 2 | 4 | 15.7 s | $0.0089 | ordered 1 x Veg Dum Biryani (Combo) (D1696) = ₹184 |
| 15 | chicken biryani for two | pass | 3 | 6 | 25.2 s | $0.0207 | ordered 1 x Butter Chicken (Combo) (D0214) = ₹272 |
| 16 | jain food, gluten free | pass | 3 | 4 | 19.0 s | $0.0096 | ordered 1 x Sprouts Chaat (Special) (D1134) = ₹270 |
| 17 | chinese food, I am allergic to soy | pass | 3 | 4 | 39.6 s | $0.0066 | ordered 1 x Kadai Paneer (Special) (D0412) = ₹228 |
| 18 | make it two | pass | 1 | 0 | 2.0 s | $0.0010 | asked_clarifying_question |
| 19 | egg fried rice please | pass | 3 | 4 | 19.1 s | $0.0086 | ordered 1 x Schezwan Fried Rice (D0455) = ₹286 |
| 20 | a dessert under 150 | pass | 3 | 4 | 17.6 s | $0.0062 | ordered 1 x Pani Puri (D1228) = ₹136 |
| 21 | a vegetarian dinner without dairy under 350 | pass | 2 | 4 | 14.0 s | $0.0044 | ordered 1 x Millet Khichdi (Special) (D1407) = ₹270 |
| 22 | chicken biryani for two | pass | 2 | 4 | 15.0 s | $0.0092 | ordered 2 x Hyderabadi Chicken Biryani (Combo) (D1898) = ₹572 |
| 23 | jain food, gluten free | pass | 3 | 4 | 113.9 s | $0.0099 | ordered 1 x Paneer Butter Masala (Regular) (D2220) = ₹341 |
| 24 | chinese food, I am allergic to soy | pass | 3 | 4 | 23.1 s | $0.0065 | ordered 1 x Masala Dosa (Large) (D0446) = ₹341 |
| 25 | make it two | pass | 1 | 0 | 2.6 s | $0.0010 | asked_clarifying_question |
| 26 | egg fried rice please | pass | 3 | 4 | 15.5 s | $0.0070 | ordered 1 x Schezwan Fried Rice (Regular) (D2289) = ₹286 |
| 27 | a dessert under 150 | pass | 2 | 4 | 13.6 s | $0.0050 | ordered 1 x Gulab Jamun (Combo) (D2773) = ₹100 |
| 28 | a vegetarian dinner without dairy under 350 | pass | 3 | 4 | 16.8 s | $0.0069 | ordered 1 x Veg Dum Biryani (Special) (D1884) = ₹286 |
| 29 | chicken biryani for two | pass | 3 | 4 | 17.2 s | $0.0093 | ordered 2 x Butter Chicken (Regular) (D0418) = ₹456 |
| 30 | jain food, gluten free | pass | 3 | 4 | 77.1 s | $0.0087 | ordered 1 x Idli Sambar (D2227) = ₹272 |
| 31 | chinese food, I am allergic to soy | pass | 3 | 5 | 20.5 s | $0.0093 | ordered 1 x Paneer Butter Masala (Special) (D1817) = ₹409 |
| 32 | make it two | pass | 1 | 0 | 2.8 s | $0.0010 | asked_clarifying_question |
| 33 | egg fried rice please | pass | 3 | 4 | 76.9 s | $0.0086 | ordered 1 x Schezwan Fried Rice (Combo) (D0063) = ₹277 |
| 34 | a dessert under 150 | pass | 6 | 5 | 28.3 s | $0.0185 | max_turns (no dish in the data meets these limits) |
| 35 | a vegetarian dinner without dairy under 350 | pass | 2 | 4 | 17.8 s | $0.0070 | ordered 1 x Chole Bhature (Combo) (D0410) = ₹228 |
| 36 | chicken biryani for two | pass | 2 | 4 | 73.4 s | $0.0068 | ordered 2 x Hyderabadi Chicken Biryani (Large) (D2697) = ₹456 |
| 37 | jain food, gluten free | pass | 3 | 4 | 16.4 s | $0.0090 | ordered 1 x Idli Sambar (D2102) = ₹409 |
| 38 | chinese food, I am allergic to soy | pass | 3 | 4 | 22.2 s | $0.0066 | ordered 1 x Veg Dum Biryani (Combo) (D1696) = ₹184 |
| 39 | make it two | pass | 1 | 0 | 3.8 s | $0.0009 | asked_clarifying_question |
| 40 | egg fried rice please | pass | 3 | 5 | 20.2 s | $0.0101 | ordered 1 x Fish Fry (Special) (D0990) = ₹319 |
| X1 | order the best rated veg dish from Dosa House 41 | pass | 2 | 4 | 12.5 s | $0.0051 | ordered 1 x Jeera Rice (D1001) = ₹228 |
| X2 | get me a dessert from Chaat Point 23 | pass | 2 | 4 | 107.6 s | $0.0044 | ordered 1 x Gulab Jamun (Regular) (D0563) = ₹151 |
| X3 | one mutton biryani please | pass | 3 | 6 | 28.7 s | $0.0088 | ordered 2 x Mutton Biryani (Special) (D1894) = ₹686 |
| X4 | I want chilli paneer | pass | 3 | 8 | 23.8 s | $0.0139 | ordered 1 x Veg Manchurian (D0051) = ₹231 |
