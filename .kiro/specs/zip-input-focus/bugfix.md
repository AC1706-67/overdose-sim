# Bugfix Requirements Document

## Introduction

On the `/report` page, the ZIP code input loses focus after every digit the user types. This makes the form unusable on mobile: the keyboard dismisses after each keystroke, forcing the user to re-tap the field five times to enter a 5-digit ZIP. The root cause is that `StepWrapper` is defined as a function component inside the `Report` component body. Each keystroke triggers a state update, React sees a new component type at that tree position, and remounts the DOM node — stealing focus from the input.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN the user types a digit into the ZIP code input on `/report` THEN the system loses focus on the input field after each keystroke, dismissing the keyboard on mobile devices.

1.2 WHEN any state update (such as `zipInput` or `zipError`) occurs inside `Report` THEN the system remounts `StepWrapper` and all its DOM children because `StepWrapper` is redefined as a new function reference on every render.

### Expected Behavior (Correct)

2.1 WHEN the user types a digit into the ZIP code input THEN the system SHALL retain focus on the input field so the user can type all five digits without re-tapping.

2.2 WHEN state updates occur inside `Report` THEN the system SHALL NOT remount the `StepWrapper` DOM subtree; it SHALL update it in place, preserving focus on any focused child element.

### Unchanged Behavior (Regression Prevention)

3.1 WHEN the user completes a valid 5-digit ZIP code THEN the system SHALL CONTINUE TO validate it against the loaded ZIP code list and show the matched label or error message.

3.2 WHEN the user navigates between report steps THEN the system SHALL CONTINUE TO show the progress bar, step counter, and back button with correct values.

3.3 WHEN the user submits a report at the `optional_intro` or `knows_good_samaritan` step THEN the system SHALL CONTINUE TO call `submitReport` and navigate to the thank-you screen on success.

3.4 WHEN the ZIP code service is unavailable THEN the system SHALL CONTINUE TO show an error screen with a retry button.

3.5 WHEN the user switches the UI language THEN the system SHALL CONTINUE TO display all report step labels, navigation buttons, and error messages in the selected language.
