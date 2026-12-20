# Fuel Reimbursement browser extension

## Install in Chrome or Edge
1. Extract the ZIP to a permanent folder (or use the repository's extension folder).
2. Open chrome://extensions in Chrome or edge://extensions in Edge.
3. Enable Developer mode.
4. Click Load unpacked and select the extension folder containing manifest.json.
5. Pin Fuel Reimbursement from the browser's Extensions menu.
6. Open FSP and click the extension toolbar icon.

The calculator floats on the right. Minimize keeps entered data; Expand restores it. Close or a page reload discards the current receipt. Clicking the toolbar icon again minimizes or expands the existing panel. It works on regular HTTP/HTTPS websites; browser settings and other restricted pages cannot host it.

Use Copy amount and Copy comment, then paste into FSP. On https://app.flightschedulepro.com, click Fill FSP to populate the visible reimbursement amount and comment fields. It checks for a single editable form and a comment no longer than 250 characters. It never submits the form. Review values before submitting. It does not send receipt data to a server. It uses temporary active-tab access when clicked, scripting to add the panel, and clipboard-write for the copy buttons. No automatic access to all websites is requested.

All current calculator rules are included: $6.00 maximum cap for OTHER (adjustable only downward), full reimbursement for KBJC, additional fees, price decimal toggle, manual total editing, and Tab-to-add-fee.

After updating these files, click Reload on the extension's card and refresh FSP. Keep the original standalone index.html; it remains usable separately.

Autofill uses the field selectors supplied by the user. Live FSP/Angular acceptance has not yet been verified; test on an unsubmitted reimbursement form. A site that blocks extension frames may prevent the overlay from loading.


### Aircraft selection
Fill FSP also reads the aircraft from the visible invoice's Rental line and selects the matching reimbursement autocomplete option. Existing aircraft entries are left unchanged. If the invoice has multiple aircraft, the picker is unavailable, or no unique option appears, amount and comment still fill and the status asks you to select the aircraft manually. Review all fields before saving. Nothing is submitted automatically.
