# Migration Guide: the AI prompt form asks before unsaved input is lost

A click on a link, the back button, "Abmelden" or the pencil of another prompt threw away what was typed into the form on
`/app/settings/ai-prompts`, without a word.

**Now the page asks** (stay, discard, save) with `injectLtUnsavedChanges()` from `@lenne.tech/ng-base` 22.3.5. A reload and
a closed tab show the browser's own question.

## Upgrade steps (existing project)

Needs `@lenne.tech/ng-base` 22.3.5 or newer. In an `lt fullstack` monorepo, the steps happen in `projects/app/`.

1. `src/app/app.config.ts`: add
   `withRouterConfig({ canceledNavigationResolution: 'computed' })` to `provideRouter()`. Without it, "stay" after the back
   button drops an entry from the browser history.
2. `src/app/layout/default-layout.ts`: take over `signOut()`. It asks before the session ends; the guard alone would ask
   afterwards, when "save" is refused. Another button of your own that signs out needs the same question.
3. `src/app/settings/ai-prompts-page.ts`: take over `edit()`, `save()`, `saveBeforeLeaving()`, `store()`, `reset()` and
   `unsaved`. An app that removed the page skips this step and the next one.
4. `src/app/app.routes.ts`: add `canDeactivate: [ltUnsavedChangesGuard]` to the route `settings/ai-prompts`, on that route
   itself: on a parent the router skips it between the pages below.
5. The tests: `ai-prompts-page.spec.ts`, `default-layout.spec.ts` and `tests/e2e/ai-prompts-unsaved-changes.spec.ts`. An E2E
   test of your own that leaves the page with text in the form has to answer the question.

## Your own forms

Steps 1 and 2 serve every form. Each page then needs `injectLtUnsavedChanges()` and the guard on its route; call
`markSaved()` after loading a record and after saving it ("Unsaved changes" in ng-base's `docs/5.ui.md`).