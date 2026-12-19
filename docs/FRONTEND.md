# Frontend conventions

The frontend follows the care-management reference project's Next.js App Router, React, TypeScript, Tailwind 4 and shared Radix/shadcn-style component pattern. RoomKhojo owns its teal/emerald palette and room-rental workflows. Framework patches may be newer than the reference to resolve reported security issues.

```text
frontend/
  app/
    (marketplace)/page.tsx
    (auth)/account/page.tsx
    (workspace)/list-room/page.tsx
    (workspace)/profile/page.tsx
    globals.css                 # shared semantic colours and theme tokens
    layout.tsx
    loading.tsx
    error.tsx
    not-found.tsx
  components/
    ui/                         # reusable controls, Radix dialog/select/checkbox
    shell/                      # brand, workspace header, page header
    shared/                     # room cards/images and empty states
    features/                   # discovery, auth, owner and profile screens
  hooks/                        # account, discovery and listing state
  lib/
    api.ts                      # HTTP client and session refresh coordination
    auth/auth-api.ts
    rooms/room-api.ts
    utils.ts
    format.ts
  config/room-options.ts
  types/index.ts
  tests/marketplace.spec.ts
```

Keep route pages small and server-rendered. Put interactive feature components under `components/features`, stateful reusable logic in `hooks`, API calls in `lib`, shared domain types in `types`, and option lists in `config`. Use `@/` imports. Do not add empty folders or placeholder services.

Use the shared `Button`, `Input`, `Field`, `Textarea`, `Checkbox`, `SelectField`, `Card`, `Dialog` and `Alert` components. Feature code uses Tailwind utilities and semantic tokens; colours belong in `app/globals.css`. There are no page-specific stylesheets. Keep the monthly budget editable in one input with preset suggestions. Keep owner listing on one screen and profile focused on the owner's photo cards.

Formatting uses two spaces, double quotes, no semicolons and an 80-character print width. Prettier sorts Tailwind classes. ESLint checks Next.js/TypeScript and prevents native form controls in feature components when shared controls exist.

## Checks

Run `npm run lint`, `npm run typecheck`, `npm run format:check` and `npm run build` in `frontend`. `npm test` runs a headless Edge workflow against the production build on port 3100 and the local backend on 8080. The local MySQL setup from `scripts/start-local.ps1` must be running. The test creates two unique accounts and removes only their records and photos afterward. Test screenshots and traces go to `test-results`.

The HTTP client keeps access tokens in memory and uses an HttpOnly refresh cookie. Parallel authenticated requests share one refresh request. Earlier browser-only demo accounts and listings are not used.
