# Outbound Restrictions (dt-callflows submodule)

This submodule adds an **Outbound Restrictions** entity type to the **dt-callflows** app.  
It lets admins define rules that match outbound dialed numbers (either by **explicit number list** or by **regex/pattern**) and apply one of these actions:

- **Block calls** (plays a “blocked” media prompt and terminates)
- **Require PIN** (routes the call into a menu that asks for a PIN; valid PINs bypass)
- **Allow calls** (override — lets matching calls through)

Optionally, a restriction can be **time-based** by attaching a **Temporal Rule/Set** (Time of Day), so the rule only applies during configured time windows.

---

## What it does

### Matching
- **Number List**: manage a list of numbers (each on its own line in the UI). Supports bulk paste and **CSV upload**.
- **Regex Pattern**: define a regex for matching dialed numbers (with helper buttons for common patterns).

### Actions
- **Block**: uses a response node with a TTS/Media announcement (auto-created if missing).
- **PIN**: uses a menu node with a greeting media (auto-created if missing) and children keyed by PIN.
- **Allow**: routes to `no_match` callflow (existing “no match” callflow id is discovered).

### Time-based restriction
- Optional toggle to enable a temporal route.
- Dropdown includes both **Temporal Rules** and **Temporal Sets** (grouped).
- Create/Edit links open the dt-callflows Time-of-Day editors in a popup.

---

## Install / Wiring into dt-callflows

> These instructions assume you are integrating into the **dt-callflows** repository/app.

### 1) Copy the submodule folder
Copy the whole submodule directory into:

- `submodules/outboundrestrictions/`

The folder should contain at least:
- `outboundrestrictions.js`
- `outboundrestrictions.css`
- `views/edit.html`
- any other template/asset files used by the submodule

### 2) Load the submodule CSS
In `css/app.css` add this import (near the other submodule imports):

```css
@import url('../submodules/outboundrestrictions/outboundrestrictions.css');
```

### 3) Add icons styling (Material Symbols icons for list rows)
In `css/fonts.css` add:

```css
/* outbound restrictions icons */
.material-symbols-restriction-icon {
    font-family: 'Material Symbols Outlined';
    font-size: 14px;
    vertical-align: middle;
}

.material-symbols-restriction-icon.icon-deny-list {
    color: #ff3d24;
}
.material-symbols-restriction-icon.icon-allow-list {
    color: #33db24;
}
.material-symbols-restriction-icon.icon-pin-list {
    color: #fc3;
}
.material-symbols-restriction-icon.icon-time-based {
    color: #2297ff;
}

.selected-element .material-symbols-restriction-icon  {
    color: #ffffff;
}
```

### 4) Add i18n strings
In `i18n/en-US.json` add this block **under** the existing `callflows` section:

```json
"outbound_restrictions": {
  "title": "Restrictions",
  "menuTitle": "Restrictions",
  "addRestriction": "Add Restriction",
  "noRestrictions": "No restrictions configured yet. Click 'Add Restriction' to create your first one.",
  "restrictionName": "Restriction Name",
  "namePlaceholder": "Enter restriction name",
  "matchingCriteria": "Matching Criteria",
  "matchType": "Match Type",
  "numberList": "Number List",
  "regexPattern": "Regex Pattern",
  "numbers": "Numbers",
  "numbersPlaceholder": "Enter numbers separated by commas (e.g. +12125551234, +14155559876)",
  "numbersHelper": "Enter phone numbers separated by commas, or upload a CSV file",
  "uploadCSV": "Upload CSV File",
  "csvHelper": "Upload a CSV file containing phone numbers. Numbers will be added to the list above.",
  "regexPlaceholder": "Enter regex pattern (e.g. ^\\+1 for US numbers)",
  "regexHelper": "Use regex patterns to match number ranges. Click helper buttons below for common patterns.",
  "timeBasedRestriction": "Time-Based Restriction (Optional)",
  "enableTimeRestriction": "Enable time-based restriction",
  "selectTemporalRule": "Select Temporal Rule",
  "temporalRuleHelper": "Select an existing time rule, or create a new one. Restrictions will only apply during the time windows defined in the rule.",
  "createNewRule": "Create New Time Rule",
  "restrictionAction": "Restriction Action",
  "actionType": "Action Type",
  "blockAction": "Block Calls",
  "pinAction": "Require PIN",
  "addNumber": "Add Number(s)",
  "numbersAdded": "Numbers added successfully!",
  "noNumbersToAdd": "No numbers to add",
  "numberRemoved": "Number removed successfully!",
  "invalidCSV": "Invalid CSV file. Please upload a valid CSV containing phone numbers.",
  "commonRegex": "Common Regex Patterns",
  "usNumbers": "US Numbers (^\\+1)",
  "ukNumbers": "UK Numbers (^\\+44)",
  "canadaNumbers": "Canada Numbers (^\\+1)",
  "allowAction": "Allow Calls (Override Restriction)",
  "temporalSetsLabel": "Temporal Sets",
  "temporalSetOption": "Set",
  "temporalRulesLabel": "Temporal Rules",
  "blockHelper": "Calls matching the criteria will be blocked.",
  "pins": "PINs",
  "pinPlaceholder": "Enter PIN (up to 6 digits)",
  "pinHelper": "Up to 10 PINs allowed. Callers can enter any of these PINs to bypass the restriction.",
  "addPin": "Add Another PIN",
  "maxPinsReached": "Maximum of 10 PINs reached",
  "type": "Type",
  "action": "Action",
  "timeRestricted": "Time Restricted",
  "view": "View",
  "edit": "Edit",
  "delete": "Delete",
  "save": "Save",
  "cancel": "Cancel",
  "yes": "Yes",
  "no": "No",
  "pinsHidden": "Hidden (Admin Only)",
  "addTitle": "Add Outbound Restriction",
  "editTitle": "Edit Outbound Restriction",
  "viewTitle": "View Restriction Details",
  "matchValue": "Match Value",
  "timeRestriction": "Time Restriction",
  "blockedMessage": "This call is blocked by your administrator",
  "invalidPinMessage": "Invalid PIN. This call cannot be completed.",
  "confirmDelete": "Are you sure you want to delete the restriction '{{name}}'? This action cannot be undone.",
  "createSuccess": "Restriction created successfully!",
  "updateSuccess": "Restriction updated successfully!",
  "deleteSuccess": "Restriction deleted successfully!",
  "temporalRuleCreated": "Time rule created successfully! Please add time windows to it via the Time-Based Routing app.",
  "createTemporalSet": "Create Time Set",
  "addNumbers": "Add Numbers",
  "addPins": "Add PINs",
  "validation": {
    "nameRequired": "Restriction name is required",
    "numbersRequired": "Please enter at least one phone number",
    "regexRequired": "Please enter a regex pattern",
    "temporalRuleRequired": "Please select or create a temporal rule",
    "pinsRequired": "Please enter at least one PIN"
  },
  "errors": {
    "listFailed": "Failed to load restrictions",
    "loadFailed": "Failed to load restriction details",
    "createFailed": "Failed to create restriction",
    "updateFailed": "Failed to update restriction",
    "deleteFailed": "Failed to delete restriction",
    "temporalRuleCreateFailed": "Failed to create time rule",
    "mediaCreateFailed": "Failed to create media prompt",
    "menuCreateFailed": "Failed to create PIN menu"
  },
  "csvUploaded": "{{count}} numbers uploaded from CSV",
  "createTemporalRule": "Create Time Rule",
  "search": "Search",
  "add": "Add",
  "create": "Create"
}
```

### 5) Register the submodule in dt-callflows (`app.js`)
In `app.js` you need **two** updates:

#### A) Add the submodule name to the `submodules` list
Add:

```js
'outboundrestrictions'
```

#### B) Add the additionalInfo formatting for list rows
Inside `formatEntityData` (where other entity types add `additionalInfo` / `description`), add:

```js
isOutboundRestrictions = function (entity) {
    return entityType === 'outboundrestrictions';
},
```

…and then add the formatter block:

```js
isOutboundRestrictions(entity) && (function () {
    let typeHtml = '';
    switch (entity.restriction_type) {
        case 'allow':
            typeHtml = miscSettings.enableGoogleIcons
                ? '<span class="material-symbols-restriction-icon icon-allow-list" title="Allow List">check_circle</span>'
                : '<i class="fa fa-check-circle-o" style="color:green;" title="Allow Calls"></i>';
            break;
        case 'block':
            typeHtml = miscSettings.enableGoogleIcons
                ? '<span class="material-symbols-restriction-icon icon-deny-list" title="Deny List">block</span>'
                : '<i class="fa fa-ban" style="color:red;" title="Block Calls"></i>';
            break;
        case 'pin':
            typeHtml = miscSettings.enableGoogleIcons
                ? '<span class="material-symbols-restriction-icon icon-pin-list" title="PIN List">pin</span>'
                : '<i class="fa fa-thumb-tack" style="color:orange;" title="PIN Required"></i>';
            break;
        default:
            typeHtml = '';
    }

    if (entity.time_based) {
        typeHtml += miscSettings.enableGoogleIcons
            ? ' <span class="material-symbols-restriction-icon icon-time-based" title="Time Based">schedule</span>'
            : ' <i class="fa fa-clock-o" title="Time Based"></i>';
    }

    if (entity.numbers && entity.numbers.length > 0) {
        typeHtml += ' - ' + _(entity.numbers).join(' ');
    }
    if (entity.patterns && entity.patterns.length > 0) {
        typeHtml += ' - ' + _(entity.patterns).join(' ');
    }

    return { additionalInfo: typeHtml };
})(),
```

> Note: This assumes `listEntities()` enriches each entity with:
> - `entity.restriction_type` (`block` / `allow` / `pin`)
> - `entity.time_based` (boolean)

---

## Notes / Behavior

### Admin-only edits
- When the user is not an admin, the edit form disables inputs and hides admin-only actions.

### Preventing menu creation before media exists
- The `outboundRestrictionsEnsureDependencies()` flow must create/resolve **pin media** before it creates the **menu**.  
  In your current version you already added a guard:
  - if `pinMediaId` is missing, it skips menu creation.

### Time-of-Day popup and header buttons
- Opening Time-of-Day editors can overwrite `.entity-header-buttons`.  
  The submodule restores its buttons after TOD popup renders/closes using `outboundRestrictionsRestoreHeaderButtons()`.

---

## Quick sanity check
After installing:

1. Open dt-callflows and find **Restrictions** in the actions list.
2. Create a new restriction:
   - add numbers (paste or CSV), or set regex
   - choose action (Block / PIN / Allow)
   - optional: enable time restriction and select/create a temporal rule/set
3. Save, then verify:
   - list row shows proper icons (block/allow/pin + optional clock)
   - clicking edit shows the saved values correctly

---

## Uninstall
To remove the feature:
1. Delete `submodules/outboundrestrictions/`
2. Remove the CSS import from `css/app.css`
3. Remove the icon CSS from `css/fonts.css`
4. Remove the `callflows.outbound_restrictions` i18n block from `i18n/en-US.json`
5. Remove the submodule registration and formatter block from `app.js`
