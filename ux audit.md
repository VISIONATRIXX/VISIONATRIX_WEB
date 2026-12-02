UX Production Audit
First scan and understand the entire project — screens, navigation, state management, API flows, authentication, permissions, payments, network handling, and existing UX patterns.
Do NOT modify any code during the audit. Do NOT guess, assume, or generate fake results. Report only what is actually found in the project.
Audit every relevant screen and flow for production readiness, including:
Loading / skeleton states
Empty states / no results
API and unexpected errors
Offline mode / network loss
Slow network / timeout behavior
Retry and recovery flows
Permission denied / permanently denied
Session expired / unauthorized states
Payment success / failure / interruption
Maintenance / service unavailable
Form validation and user feedback
Keyboard handling / overflow
Small screens / responsive layouts
Accessibility: contrast, text scaling, touch targets, semantics
Dark mode / theme consistency
Destructive actions and confirmation/undo
Navigation edge cases / back handling
Duplicate taps / repeated submissions
Crash-prone or dead-end user flows
Output
After the full scan, give:
UX Production Readiness Status
What is implemented
What is missing
Broken or risky UX flows
Critical / High / Medium / Low issues
Exact file/screen/component where each issue exists
Mandatory fixes before production
Recommendations after launch
Separate verified findings from assumptions.
Do not change, delete, refactor, or break any code.
Do not implement fixes.
Only provide the evidence-based audit and a prioritized fix plan based on the actual project.

and fix all things
