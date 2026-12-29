# Implementation Notes

## 1. What I changed

- Fixed `diffCompute()` so a matching SKU is marked as changed when its quantity, unit price, or description differs.
- Fixed the issue where selecting a CR in the list did not display that CR’s details in the detail component.
- Added CR filtering to the `cr-list` component.
- Made the Approve and Reject buttons available only to users with an approval policy. The buttons are hidden otherwise.
- Implemented the Approve and Reject methods (`approve()` and `reject()`) so they call the mock API. Added an in-progress indicator, displayed authorization, network, and API errors, and guarded against duplicate submissions.
- Required a non-empty rejection reason and rejected reasons containing only spaces.
- Made users select a CR from the list before viewing its details. Approving or rejecting a CR also updates its status in the list automatically.

## 2. Component and state model

- The web app has three components: `AppComponent`, `CrListComponent`, and `CrDetailComponent`. `AppComponent` is the parent of the list and detail components. It connects them by listening for their events and updating their inputs. It also handles user switching.
- `CrListComponent` calls `listChangeRequests()` on the mock API with the current user’s session and stores the returned summaries. It represents loading, error, and empty states. Once loaded, it displays the CR summaries; selecting one emits that CR’s ID.
- `CrDetailComponent` calls `getChangeRequest()` on the mock API for the selected CR using the current user’s session. It displays the CR diff, chronological timeline, and formatted totals. When a CR is `PENDING_APPROVAL` and the user has an approval policy, Approve and Reject are available. These actions call the mock API and display loading, error, and success states. Reject requires a reason.

## 3. Invariants I keep

| Invariant | How / where |
|---|---|
| Approve and Reject require a pending CR and an approval policy; otherwise, the actions are hidden. | `canApprove` and `canReject` getters in `CrDetailComponent`, plus template conditions |
| A second submission cannot start while one is in progress. | `approve()` and `reject()` in `CrDetailComponent` |
| A rejection reason cannot be blank or whitespace-only, and it is trimmed before submission. | Form validators in `CrDetailComponent` and a guard in `reject()` |
| A successful action updates the detail and its list row. | `approve()` / `reject()` update `CrDetailComponent.state.data` and emit `crStatusChanged`; `AppComponent.onCrStatusChange()` passes the event to `CrListComponent`, whose `ngOnChanges()` updates the matching summary. |
| Switching users clears the selected CR and returns the detail area to the selection prompt. | `switchUser()` in `AppComponent` |

## 4. Testing strategy

- There are 21 tests in total, 14 of them new. The only pure tests are for `diffCompute()`; the rest check list filtering, timeline ordering, action permissions, action success and failure, rejection validation, duplicate submissions, and visible action errors. `MsLatency` and `failNext` are set at runtime to check handling of various loading and error states. There are also tests to check whether the CR list updates after approval or rejection.
- Due to time constraints, I did not write detailed tests for failures that might occur when switching users. I repeatedly tried switching users by hand and did not encounter any failures.

## 5. Assumptions

- **Initial selection:** The app starts with no CR selected and displays a prompt. The scaffold previously selected CR-1 by default.
- **List update after an action:** After an approval or rejection succeeds, the app automatically updates the corresponding CR’s status in the list. The scaffold did not do this previously.
- **Selecting a CR:** Previously, clicking a row in the CR list did not display that CR’s details. The assessment did not state that this behavior was missing or needed to be fixed. I treated it as a bug because each row already had a click handler.
- **Rejection text:** A rejection reason containing only whitespace is invalid.
- **User switching:** Switching users previously caused an error in CR Detail because the selected CR remained selected. The assessment did not identify this as a bug or require a fix. I decided to clear `selectedId` whenever the user changes.
- **Repository files:** I added a `.gitignore` that excludes `node_modules/` and `.angular/` from version control.

## 6. Where I used AI

- I used AI to explore the codebase, understand its structure and the provided APIs, and identify problems and ambiguities. I also asked AI to review my work for possible bugs. I wrote the application logic, component, and template code myself; AI made a small guard adjustment during our test work, which I reviewed.
- AI helped write tests for the added features and bug fixes. I reviewed the tests to make sure I understood and agreed with their behavior.
- I also used AI to gather information for these implementation notes and proofread my draft. I fact-checked information from AI before including it.

## 7. What I’d improve with more time

- Beyond the testing gaps mentioned above, I would improve the app’s visual design. The assessment does not require styling changes, and a comment in `styles.css` says that visual polish is not part of the exercise, but I would still add a simple, more polished UI.
