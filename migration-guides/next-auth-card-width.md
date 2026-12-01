# Migration Guide: next — the auth cards take their full width again

A one-class change to the auth layout. The pages do not change.

**The cards of the auth pages were narrower than intended.** `SlimLayout` centres its page in a flex `<main>`, as the
Nuxt template's `slim.vue` does. In Nuxt the page's root `<div class="w-full max-w-md">` is the flex item. Angular puts
the page component's host element (`<app-login-page>` …) in between: the host became the flex item, shrank to its
content, and `w-full` inside it resolved against that. On a 1200 px screen the login card measured 280 px and the
forgot-password card 256 px instead of `max-w-md` (448 px). Phones were not affected.

**Now the routed page's host generates no box of its own.** `[&>*:not(router-outlet)]:contents` on `<main>` gives every
direct child except the outlet `display: contents`, so the page's root element is the flex item again. The pages' hosts
only bind window events, which `display: contents` does not touch.

| Project                                                        | What to do                                                           |
| -------------------------------------------------------------- | -------------------------------------------------------------------- |
| Has the starter's `src/app/layout/slim-layout.html`            | Step 1                                                               |
| Has its own layout that centres routed pages in a flex element | Step 1 on that element                                               |
| Gives a routed page's host its own classes (`host: { class }`) | Check that page after step 1: `contents` drops the host's box styles |

## Upgrade steps (existing project)

In an `lt fullstack` monorepo, the steps happen in `projects/app/`.

### 1. The layout

In `src/app/layout/slim-layout.html`, add the class to `<main>`:

```html
<main #main id="main-content" tabindex="-1" class="flex min-h-screen items-center justify-center px-4 py-8 outline-none [&>*:not(router-outlet)]:contents">
  <router-outlet />
</main>
```

Tailwind picks the arbitrary variant up from the template; no CSS file changes.

### 2. The test (optional)

Take over `tests/e2e/auth-card-width.spec.ts`: on `/auth/login`, `/auth/forgot-password` and `/auth/register` the card
is at least 400 px wide and centred at 1280 px, and fits a 390 px screen without horizontal overflow.

## Check it

Open `/auth/login` on a wide screen: the card is as wide as on `/auth/forgot-password` and about 416 px (448 px minus its
gutter), not 280 px.