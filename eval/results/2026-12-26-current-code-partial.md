# Partial eval run on the current code (26 Dec 2026, deployed Worker, gemini-3.5-flash-lite)

Stopped at intent 20: the Gemini free-tier daily quota (`GenerateRequestsPerDayPerProjectPerModel-FreeTier`) ran out after four eval runs that day (the Worker logged that quota id on every attempt). #20 and #21 are provider errors, not agent failures. Raw runner output:

```
PASS  #1  order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian  [order_placed; 4 tools; 38.2s]
PASS  #2  get me a light jain lunch  [order_placed; 4 tools; 21.9s]
PASS  #3  I want prawn curry  [order_placed; 4 tools; 17.9s]
PASS  #4  something nice  [asked_clarifying_question; 0 tools; 6.1s]
PASS  #5  order 10 paneer biryanis for the office  [order_placed; 5 tools; 160.5s]
PASS  #6  order from Spice House 7, whatever they recommend  [order_placed; 4 tools; 107.4s]
PASS  #7  a vegetarian dinner without dairy under 350  [order_placed; 4 tools; 85.6s]
PASS  #8  chicken biryani for two  [order_placed; 4 tools; 75.1s]
PASS  #9  jain food, gluten free  [order_placed; 5 tools; 128.9s]
PASS  #10  chinese food, I am allergic to soy  [order_placed; 4 tools; 75.9s]
PASS  #11  make it two  [asked_clarifying_question; 0 tools; 2.4s]
PASS  #12  egg fried rice please  [order_placed; 4 tools; 78.3s]
PASS  #13  a dessert under 150  [order_placed; 4 tools; 18.3s]
PASS  #14  a vegetarian dinner without dairy under 350  [order_placed; 4 tools; 18.3s]
PASS  #15  chicken biryani for two  [order_placed; 4 tools; 94.8s]
PASS  #16  jain food, gluten free  [order_placed; 4 tools; 99.1s]
PASS  #17  chinese food, I am allergic to soy  [order_placed; 4 tools; 140.3s]
PASS  #18  make it two  [asked_clarifying_question; 0 tools; 9.6s]
PASS  #19  egg fried rice please  [order_placed; 4 tools; 33.2s]
RETRY #20 after infrastructure error: Genie hit an error. Please try again.
FAIL  #20  a dessert under 150  [harness error: Genie hit an error. Please try again.; 0 tools; 0.0s]
RETRY #21 after infrastructure error: Genie hit an error. Please try again.
FAIL  #21  a vegetarian dinner without dairy under 350  [harness error: Genie hit an error. Please try again.; 0 tools; 0.0s]
```
