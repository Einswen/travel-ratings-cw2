# Self-assessment rationale

The completed workbook is `CW2_Self_Assessment_COMPLETED.xlsx`, built on the supplied CW2 Assessment Grid. Each criterion carries one representative mark out of ten in column J (the 80+ band) with its justification in the row above, following the grid's own layout. The weighted total from the workbook formula is 93.5.

| Criterion | Weight | Mark | Justification |
|---|---:|---:|---|
| Use of Angular | 20% | 9.5 | Standalone components, built-in control flow, typed reactive forms, signals bridged to RxJS, dependency injection and lazy routes. The strongest evidence is the link between URL state, the 300 ms debounce, switchMap cancellation and rendered results. |
| Application Structure | 20% | 9.5 | API, authentication, URL parsing, comparison storage and remote-state handling sit in separate services; pages coordinate them through a shared version-aware editor. Route guards cover the account area and unsaved drafts. |
| Communication with Back-End | 30% | 9.5 | All 41 CW1 business method/path combinations driven from the UI and recorded in `evidence/api-coverage.json`, with combined query parameters, Bearer tokens, If-Match versions and JSON bodies across GET, POST, PUT, PATCH and DELETE. |
| Usability | 20% | 9.0 | The discovery-to-contribution workflow completes without developer guidance. Loading, empty, error and pending states are implemented, validation text is field-attached, and axe reports zero violations across fifteen recorded states. |
| Submission package | 10% | 9.0 | Frontend ZIP, source listing, endpoint summary, application documentation, testing summary, design and AI record, and the completed workbook. A clean-directory npm ci, build and unit run return exit code zero. |

## Evidence

The workbook marks correspond to the mechanisms and results recorded in the Testing Summary: `evidence/browser-results.json` for the acceptance scenarios, `evidence/extended-browser-results.json` and `evidence/journey-browser-results.json` for the later journeys, `evidence/unit-tests.txt` for the component and service assertions, and `evidence/accessibility-*.json` for the axe and contrast runs. Screenshots for the main states sit in `evidence/`.

## Marks held below the maximum

Two criteria carry 9.0. Usability: the automated accessibility run covers Chromium at three widths, and no screen-reader session was recorded. Submission package: the application runs as a local preview; a hosted deployment would add operational evidence. The three criteria at 9.5 carry complete feature and evidence coverage; a small residue sits in the city-level ETag inherited from CW1 and in page classes that still hold more logic than a smaller component split would.
