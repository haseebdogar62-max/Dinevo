# Trying the websites by hand (GitHub Codespaces)

Yeh guide owner ke liye hai: teeno websites apne browser mein kholne aur khud click karke test karne ke liye.
Kuch install nahi karna, sirf GitHub account aur phone mein authenticator app (Google Authenticator ya Microsoft Authenticator).

Windows 11 par apne computer mein chalana ho (Ubuntu ke baghair): [WINDOWS_DEMO.md](WINDOWS_DEMO.md).

## What you get

| Website          | Port | What it is                   |
| ---------------- | ---- | ---------------------------- |
| Customer website | 3000 | Customers sign up and log in |
| Restaurant admin | 3001 | Owner and staff of a cafe    |
| Super Admin      | 3002 | Platform staff               |

Behind them runs the real thing: the API, PostgreSQL 16 and Redis, with production builds. It is the same stack the
browser tests use. There is **no mock data** and **no default password**.

## Steps

1. Open the repository on GitHub -> green **Code** button -> **Codespaces** tab -> **Create codespace on main**.
2. Wait. The first time it installs and builds everything (about 10-15 minutes). The terminal at the bottom shows the progress.
3. At the end the terminal prints the three website addresses and two one-time sign-in links. You can print them again any time:
   `bash infrastructure/scripts/codespace-demo.sh links`
4. Open the **Super Admin link** first: choose your own password, scan the QR code with the authenticator app, type the 6-digit code.
5. Then the **Restaurant owner link**: same steps. Now sign in at the Restaurant admin address.
6. The Customer website needs no invitation: use **Create account**.

Open the websites from the **Ports** tab (globe icon) or from the printed https addresses. Do not use the `localhost`
forwarding of the desktop VS Code app: sign-in checks that the address in the browser matches the site.

## After a fix: update your Codespace

When Claude says a fix was pushed, in the Codespace terminal run:

```
git pull
bash infrastructure/scripts/codespace-demo.sh update
```

It rebuilds (a few minutes) and restarts the three websites. Your demo accounts and passwords stay.

## If something goes wrong

| Problem                                    | What to do                                                                                                  |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Page does not open after the Codespace slept | `bash infrastructure/scripts/codespace-demo.sh start` (no rebuild, about a minute) |
| Want to know what is running               | `bash infrastructure/scripts/codespace-demo.sh check`                                                       |
| Lost the authenticator app or the links    | `bash infrastructure/scripts/codespace-demo.sh reset` (wipes the demo data and creates fresh sign-in links) |
| Setup stopped with FAIL                    | Send the last 30 lines of the terminal; logs are in `~/.cafeos-demo/`                                       |

## Cost and safety

- A free GitHub account includes monthly Codespaces hours; a 2-core Codespace uses 2 core-hours per hour. Stop it when you are done
  (green Codespaces button -> **Stop**), and delete it when you no longer need it.
- Ports are **private**: only you, signed in to GitHub, can open the addresses. Do not make them public.
- The data lives only inside this Codespace. The demo emails (`admin@demo.cafeos.dev`, `owner@demo.cafeos.dev`) are only names in the
  demo database; nothing is ever sent to them.
- Nothing here talks to a payment provider (the product has none by design).

## Status

First real run (owner, 2026-11-04): the websites opened, but sign-in and sign-up were refused: Codespaces rewrites Host and
Origin to `localhost`. The first fix (a trusted-origins list) did not work; the headers were then measured in the real Codespace
and the check now trusts the browser's `Sec-Fetch-Site: same-origin` (ADR-024). The click-through is still to be confirmed by the owner.
