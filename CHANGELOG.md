# Changelog

All notable changes to this project will be documented here.

## Unreleased

- Port the pet to DeepSeek Harness 0.2.2-rc.5. Activity bubbles now use the active tool name and parallel tool count from the Chat view. For Harness 0.1.0-rc.6, use plugin 0.1.0.

## 0.1.0 - 2026-08-17

- Add idle interaction feedback and activity bubbles that prioritize provider-neutral call-view text, with localized parallel-count, tool-category, and blocked-reason fallbacks.
- Fix session-state priority so pending input and active work are not hidden by loading or stale error states.
- Add a five-frame ready cheer, smoother typing animation, a fixed 256px pet, and a softly animated 96px chibi launcher.
- Add deterministic horizontal ready-frame alignment, configured asset thresholds, tighter bundle budgets, and lower-size WebP encoding.
- Split the pet panel, bubble, activity summary, and drag behavior into focused modules.
- Remove the manual size and animation controls while retaining system reduced-motion support.
- Publish the first stable release for DeepSeek Harness 0.1.0-rc.6.

## 0.1.0-rc.1 - 2026-08-14

- Add the profile-bundle and Web client plugin for DeepSeek Harness 0.1.0-rc.6.
- Add idle, working, needs-input, ready, and blocked state mapping.
- Add frame animation, reduced-motion behavior, status panel, drag and keyboard movement, sizing, collapse, reset, and local preference persistence.
- Add reproducible transparent-WebP processing and a documentation GIF.
- Add license, asset provenance, unit, browser, package, and integration verification gates.
