# Architecture overview

## Layout

```
apps/
  admin-web/          React + Vite. Feature folders under src/features/.
  admin-desktop/      Tauri 2 shell (src-tauri/). Loads admin-web; no second copy of the UI.
  customer-web/       React + Vite.
  customer-android/   Flutter. lib/app, lib/core, lib/features.
packages/
  design-tokens/      tokens.json -> generated CSS / TS / Dart
  ui/                 shared React components and preference store
  shared-types/  validation/  api-contracts/
backend/supabase/     migrations/ functions/ seed/   (Phase 2)
docs/  scripts/  tests/
```

## Decisions (simple Roman Urdu)

1. **Desktop app alag UI nahi banata.** Tauri sirf `admin-web` ko ek Windows window mein chalata hai.
   Is se web aur EXE hamesha same rehte hain aur kaam double nahi hota. Printer aur SQLite jaisi
   cheezen baad mein Rust commands ke through add hongi.
2. **Rang ek hi jagah se aate hain.** `tokens.json` badlo, `pnpm tokens:build` chalao - web, desktop
   aur Android teeno update. CI check karta hai ke generated files purani to nahi.
3. **Button ke text ka rang khud calculate hota hai.** Har action colour par safed ya dark text mein
   se jo zyada parhne layak ho wo chuna jata hai (WCAG AA 4.5:1, test se verify). Isi wajah se Print
   ke liye palette ka gehra purple `#6C4CF1` use hua - `#8B5CF6` par koi text 4.5:1 pass nahi karta.
4. **`packages/ui` extra package hai** (original list mein nahi tha). Dono web apps same buttons aur
   theme/language controls use karte hain, is liye unhein ek jagah rakha.
5. **shadcn/ui pattern, haath se.** Components shadcn ke tareeqe par hain (Radix Slot + cva +
   tailwind-merge), lekin shadcn CLI is environment se registry tak nahi pohanch saka, is liye files
   CLI se generate nahi hui. Aap ki machine par `npx shadcn@latest add ...` baad mein chal sakta hai.
6. **Router: React Router 7.** Spec mein web router ka naam nahi tha; ye free aur standard hai.
7. **Flutter mein abhi sirf Riverpod + GoRouter.** Drift, Dio, Freezed aur Secure Storage us phase mein
   add honge jahan pehli dafa use hon (Phase 2: local database aur API), taake har dependency ke saath
   uska test bhi aaye.
8. **Preferences.** Web par theme/zaban/animation ki setting `localStorage` mein save hoti hai aur
   parhte waqt Zod se validate hoti hai. Android par Phase 1 mein sirf memory mein hai; device par
   save hona Phase 2 ke local database ke saath aayega.

## Planned data flow (from Phase 2)

Apps -> Supabase (Auth, PostgreSQL with Row Level Security, Realtime, Storage, Edge Functions).
POS and desktop write to local SQLite first, then a sync queue pushes UUID-keyed, idempotent
operations to the server. Tenant isolation is enforced in the database, not only in the UI.
