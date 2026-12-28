# Validation and Error Handling

This document describes the validation rules implemented in
`src/utils/validation.js`, the error message keys they return, and how the UI
presents loading, empty, error and confirmation states.

## 1. Validation model

Each validator returns a uniform result object:

```js
{ valid: boolean, errors: { [field]: messageKey }, firstError: string|null }
```

- `errors[field]` is a **translation key**, resolved by the caller as `t(errors[field])`.
- `firstError` is the first key in insertion order, used when only one message is
  shown.
- `required(value)` treats `null`, `undefined` and whitespace-only strings as missing.
- Numeric checks use `isPositiveNumber` / `toSafeNumber` from `utils/number.js`.

The message keys resolve to English text as follows (from `src/locales/en.js`):

| Message key | English text |
| --- | --- |
| `validation.cropNameRequired` | Please enter a crop name. |
| `validation.seasonRequired` | Please select a season. |
| `validation.areaRequired` | Enter a valid area in acres. |
| `validation.areaTooLarge` | Area looks too large. Please check the value. |
| `validation.sowingDateRequired` | Please select a sowing date. |
| `validation.harvestBeforeSowing` | Expected harvest cannot be before the sowing date. |
| `validation.statusRequired` | Please select a crop status. |
| `validation.dateInvalid` | Enter a valid date. |
| `validation.cropRequired` | Please select a crop. |
| `validation.categoryRequired` | Please select a category. |
| `validation.descriptionRequired` | Please enter a description. |
| `validation.amountRequired` | Enter a valid amount greater than zero. |
| `validation.amountTooLarge` | Amount looks unusually large. Please check the value. |
| `validation.dateRequired` | Please select a date. |
| `validation.quantityRequired` | Enter a valid quantity greater than zero. |
| `validation.unitRequired` | Please select a unit. |
| `validation.priceRequired` | Enter a valid price greater than zero. |
| `validation.commodityRequired` | Please select a commodity. |
| `validation.mandiRequired` | Please enter a mandi name. |
| `validation.conditionRequired` | Please select a condition. |
| `validation.targetPriceRequired` | Enter a valid target price. |
| `validation.modalPriceRequired` | Enter a valid modal price. |
| `validation.priceInvalid` | Enter a valid price. |
| `validation.maxLessThanMin` | Maximum price must be greater than or equal to minimum price. |
| `validation.nameRequired` | Please enter a name. |
| `validation.emailInvalid` | Enter a valid email address. |
| `validation.mobileInvalid` | Enter a valid mobile number. |
| `validation.landRequired` | Enter a valid land size in acres. |

## 2. Per-form validation rules

### 2.1 Crop (`validateCrop`)

| Field | Rule | Error key |
| --- | --- | --- |
| `name` | required | `validation.cropNameRequired` |
| `season` | required | `validation.seasonRequired` |
| `areaAcres` | positive number | `validation.areaRequired` |
| `areaAcres` | `≤ 1000` | `validation.areaTooLarge` |
| `sowingDate` | required | `validation.sowingDateRequired` |
| `sowingDate` | parses to a valid date | `validation.dateInvalid` |
| `expectedHarvestDate` | if provided, valid date | `validation.dateInvalid` |
| `expectedHarvestDate` | if provided, not before sowing | `validation.harvestBeforeSowing` |
| `cultivationStatus` | required | `validation.statusRequired` |

### 2.2 Expense (`validateExpense`)

| Field | Rule | Error key |
| --- | --- | --- |
| `cropId` | required | `validation.cropRequired` |
| `categoryId` | required | `validation.categoryRequired` |
| `description` | required | `validation.descriptionRequired` |
| `amount` | positive | `validation.amountRequired` |
| `amount` | `≤ 100,000,000` | `validation.amountTooLarge` |
| `date` | required | `validation.dateRequired` |
| `date` | valid date | `validation.dateInvalid` |

### 2.3 Sale (`validateSale`)

| Field | Rule | Error key |
| --- | --- | --- |
| `cropId` | required | `validation.cropRequired` |
| `quantity` | positive | `validation.quantityRequired` |
| `unit` | required | `validation.unitRequired` |
| `pricePerUnit` | positive | `validation.priceRequired` |
| `date` | required | `validation.dateRequired` |
| `date` | valid date | `validation.dateInvalid` |

### 2.4 Price alert (`validateAlert`)

| Field | Rule | Error key |
| --- | --- | --- |
| `cropName` | required | `validation.commodityRequired` |
| `mandi` | required | `validation.mandiRequired` |
| `condition` | required | `validation.conditionRequired` |
| `targetPrice` | positive | `validation.targetPriceRequired` |

### 2.5 Mandi price (`validateMandiPrice`)

| Field | Rule | Error key |
| --- | --- | --- |
| `mandi` | required | `validation.mandiRequired` |
| `commodity` | required | `validation.commodityRequired` |
| `modalPrice` | positive | `validation.modalPriceRequired` |
| `minPrice` | if provided, positive | `validation.priceInvalid` |
| `maxPrice` | if provided, positive | `validation.priceInvalid` |
| `maxPrice` | `≥ minPrice` when both present | `validation.maxLessThanMin` |

### 2.6 Profile (`validateProfile`)

| Field | Rule | Error key |
| --- | --- | --- |
| `name` | required | `validation.nameRequired` |
| `email` | if provided, matches `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` | `validation.emailInvalid` |
| `mobile` | if provided, matches `/^[+0-9\s-]{7,}$/` | `validation.mobileInvalid` |
| `totalLandAcres` | if provided, positive | `validation.landRequired` |

## 3. Validation summary table

| Form | Validator | Required fields | Numeric bounds | Date rules | Cross-field rules |
| --- | --- | --- | --- | --- | --- |
| Crop | `validateCrop` | name, season, area, sowingDate, status | area > 0, ≤ 1000 | sowing required & valid; harvest valid | harvest ≥ sowing |
| Expense | `validateExpense` | crop, category, description, amount, date | amount > 0, ≤ 1e8 | date required & valid | — |
| Sale | `validateSale` | crop, quantity, unit, price, date | quantity > 0, price > 0 | date required & valid | amount derived = qty × price |
| Alert | `validateAlert` | cropName, mandi, condition, targetPrice | targetPrice > 0 | — | — |
| Mandi price | `validateMandiPrice` | mandi, commodity, modalPrice | prices > 0 | — | max ≥ min |
| Profile | `validateProfile` | name | land > 0 (if given) | — | email/mobile format |

## 4. What is not validated

- **Duplicate transactions**: there is no duplicate detection. Two identical expense
  or sale rows can be saved.
- **Future dates**: dates are checked for validity but not restricted to the past or
  present.
- **Cross-record consistency**: e.g. a sale's date is not checked against the crop's
  harvest date.
- **Uniqueness of alert** (same crop + mandi + condition): not enforced.
- No maximum length is enforced on description/name fields.

These gaps should be closed server-side (see [API_REQUIREMENTS.md](./API_REQUIREMENTS.md)).

## 5. Loading, empty and error states

`src/components/common/StateViews.jsx` provides three reusable views:

| Component | Rendered when | Content |
| --- | --- | --- |
| `LoadingState` | a context `status === 'loading'` | spinner/placeholder |
| `ErrorState` | `status === 'error'` | message + retry affordance |
| `EmptyState` | a list is genuinely empty | guidance to add data |

Provider status flow:

```mermaid
stateDiagram-v2
    [*] --> loading
    loading --> ready: data resolved
    loading --> error: promise rejected
    error --> loading: retry / reload
    ready --> ready: mutations update state
```

Specific empty states in the app:

| Screen | Empty condition | View |
| --- | --- | --- |
| Dashboard chart | no transactions | `FinancialChart` renders `EmptyState` |
| My Crops | no crops match filters | `EmptyState` |
| Crop Diary | no transactions match filters | `EmptyState` |
| Mandi Prices | no rates match filters | `EmptyState` |
| Profit Analysis | no data at all (`hasData` false) | `EmptyState` |
| Price Alerts | no alerts | `EmptyState` |

## 6. Confirmation dialogs

Destructive actions use `ConfirmDialog` (`role="alertdialog"`) with a `tone` (for
styling) and a `busy` flag while the action is in flight.

| Action | Dialog title key | Triggered from |
| --- | --- | --- |
| Delete crop | `confirm.title` | My Crops |
| Delete transaction | `confirm.title` | Crop Diary |
| Delete alert | `confirm.title` | Price Alerts |
| Delete manual mandi price | `confirm.title` | Mandi Prices |
| Reset demo data | `settings.resetConfirmTitle` | Settings |

Default button labels: `confirm.cancel`, `confirm.confirm`, `confirm.delete`.

## 7. Toast feedback

`ToastContext` shows transient messages. Success/failure toasts per action:

| Action | Success key | Failure |
| --- | --- | --- |
| Add crop | `toast.cropAdded` | `toast.error` |
| Update crop | `toast.cropUpdated` | `toast.error` |
| Delete crop | `toast.cropDeleted` | `toast.error` |
| Add expense | `toast.expenseAdded` | `toast.error` |
| Add sale | `toast.saleAdded` | `toast.error` |
| Update transaction | `toast.entryUpdated` | `toast.error` |
| Delete transaction | `toast.entryDeleted` | `toast.error` |
| Add mandi price | `toast.priceAdded` | `toast.error` |
| Create alert | `toast.alertCreated` | `toast.error` |
| Update alert | `toast.alertUpdated` | `toast.error` |
| Delete alert | `toast.alertDeleted` | `toast.error` |
| Save profile | `toast.profileSaved` / `settings.savedSuccess` | `toast.error` |
| Reset demo data | `settings.resetSuccess` | `toast.error` |

## 8. API error handling preparation

`apiClient` throws `ApiError` (`{ status, code, details, cause }`) with these codes:

| Code | Meaning | Frontend reaction |
| --- | --- | --- |
| `NO_BASE_URL` | base URL not configured | surfaced as error state/toast |
| `HTTP_ERROR` | non-2xx response | error state; `details` may map to field errors |
| `TIMEOUT` | request exceeded `VITE_API_TIMEOUT_MS` | treated as a network error |
| `NETWORK_ERROR` | fetch rejected | treated as a network error |

`ApiError.isNetworkError` is `true` for `NETWORK_ERROR` and `TIMEOUT`, which lets the
UI distinguish "cannot reach server" from "server rejected the request". Contexts
capture the thrown error into their `error` field, which pages render as
`ErrorState`. The Express backend is implemented, and the app uses the HTTP provider
by default, so this path is exercised against the real API.

## 9. Known limitations

- Validation runs on both sides: client-side form validation plus Zod validation in
  the backend (`src/middleware/validate.js`), which returns `{ error: { code, message,
  details } }` (400 BAD_REQUEST) on invalid input.
- The frontend keeps field-level errors keyed to the same field names the backend
  returns, so `details` can be surfaced inline.
- No debounce/rate-limit handling exists for repeated submissions.
- Confirmations are modal-only; there is no undo.
