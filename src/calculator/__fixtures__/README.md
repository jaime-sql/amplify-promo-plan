# Calculator test fixtures

**Synthetic test fixtures only. These are not real promotions. Do not load them into the app as production data.** Every case and promotion has `fixture_only: true`; source URLs are intentionally null.

`calculator_cases.json` contains 31 independent input → expected-output cases. Each case has promotions, a sequence of purchases processed in order, expected results for every promotion, the selected promotion, total savings, and the arithmetic. The Python scripts rebuild and verify the file: `python3 fixtures/build_fixtures.py && python3 fixtures/verify_fixtures.py`. Any language can consume the JSON.

Semantics, based on the approved v4 design:
- Savings = purchase amount × `percent` / 100, limited by the remaining cap. `percent` is 20 for 20%.
- If a minimum exists, the original purchase amount must be **greater than or equal to** it. Otherwise savings are $0.
- `days`: ISO weekdays, Monday=1 through Sunday=7; `null` means any day. Wrong day → $0.
- Dates are local El Salvador dates. `valid_from` and `valid_to` are inclusive; null means no stated bound. Outside the range → $0.
- A required prior step that is not listed in `completed_prior_steps` gives $0 and must still be displayed. `conditional_savings_usd` shows what completing it would yield. The prototype displays planned steps separately; these fixtures test the conservative case where an unfinished step has not yet earned savings.
- Multiple promotions: choose the single promotion with the greatest actual savings. Do not stack. Ties go to the first promotion in input order. Return null if no promotion gives positive savings. Only the chosen promotion consumes its cap.
- Caps: `transaction` applies independently; `day` and `month` use the local calendar; `week` is Monday–Sunday; `promotion` lasts for the whole promotion. An `unspecified` cap needs human verification before shipping.
- Round the raw savings to cents using decimal **half-up**, then apply the cap. The prototype specifies cents but not a tie rule; decimal half-up is the convention defined here. Use decimal arithmetic or integer cents to avoid binary floating-point errors.
- Null cap and null minimum mean no stated restriction. All promotions in a fixture are assumed to match the purchase's merchant, category, and card; exclusion lists are empty.
- Checks are applied in this order: validity, weekday, minimum, cap, prior step.
