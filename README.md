# FUELREIMBURSE

A standalone fuel reimbursement calculator built with HTML, CSS, and JavaScript.

## Use

Open `index.html` in a browser. No installation or server is required.

1. Select **KBJC** or **OTHER** for each receipt.
2. Enter total gallons with up to three decimal places and price per gallon with up to six decimal places. The receipt total is calculated automatically.
3. For OTHER, adjust the maximum reimbursement per gallon if needed (maximum and default: $6.00).
4. Use the sticky buttons at the top to copy the reimbursement amount or comment.
5. Click **Next receipt** to clear the receipt and location while keeping the per-gallon limit.

## Reimbursement rules

- **KBJC:** Reimburse the full receipt amount.
- **OTHER:** Reimburse the lesser of the receipt amount or gallons multiplied by the per-gallon limit.
- No location is selected by default. A location is required before calculating or copying.
- Comments use `X.XXX Gallons @ $X.XXX = $X.XX Total`.
- Totals are rounded to cents using fixed-point arithmetic. Gallons in comments show three decimal places. Per-gallon rates preserve up to six decimal places, and calculations use the full entered rate. Totals and copied amounts round to the nearest cent (for example, 360.479 becomes 360.48).

Copy amount returns a number with two decimal places and no dollar sign.

All calculations run locally in your browser.

## Card-processing fees

An optional total card-processing fee can be entered with up to two decimal places. A blank fee is treated as zero. KBJC reimburses fuel plus fees in full. OTHER reimburses the lesser of fuel plus fees or gallons multiplied by the selected cap. Comments include any fee, the receipt total, and the reimbursement amount. Next receipt clears the fee.

## Faster entry and manual totals

Price per gallon inserts a decimal after the first digit: `725` becomes `7.25`. Gallons retain manual decimal entry. Use the pencil beside the reimbursement total to apply a manual amount. The copied amount, comment, effective rate, and unreimbursed amount update together. OTHER still enforces the selected per-gallon cap. Receipt input changes reset the manual amount; Use calculated total restores the calculated reimbursement.

## Additional fees

Use **Add another fee** below card processing to enter additional fee amounts. Each row can be removed. All fees are included in the receipt total and comment and follow the same rules: full reimbursement for KBJC, or the selected per-gallon cap for OTHER. Next receipt clears all additional fees.

## Price decimal position

Price entry defaults to one digit before the decimal. Use the decimal-position button to switch to two digits for fuel priced at $10 or more per gallon, or switch back. Next receipt restores the one-digit default. The OTHER reimbursement cap is $6.00 per gallon and can only be lowered.

Press Tab after entering a valid card-processing or additional fee amount to focus the next fee, creating one if needed. Tab from an empty or invalid fee and Shift+Tab retain normal keyboard navigation.

## Browser extension

The `extension/` folder contains the Chrome/Edge floating calculator. Load that folder with Load unpacked on the browser Extensions page. On app.flightschedulepro.com, open a reimbursement form and click Fill FSP to populate amount and comment without submitting. Comments must fit the 250-character limit. See extension/README.md for installation and updating instructions. The extension uses a direct, source-checked message channel between the calculator frame and overlay; the user confirmed successful FSP autofill.
