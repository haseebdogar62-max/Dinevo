# Trying the websites on Windows 11 (without Ubuntu, WSL or Docker)

Yeh guide owner ke liye hai: apne Windows 11 computer par teeno websites chalane ke liye. Ubuntu ya WSL nahi chahiye.
Agar kuch install nahi karna chahte to [Codespaces wala tareeqa](CODESPACES_DEMO.md) aasan hai.

**Status (honest):** `infrastructure/scripts/demo.mjs` ko maine Linux par shuru se aakhir tak chala kar dekha hai (setup, stop, start, reset,
galat-port aur busy-port ke messages, password ka hidden prompt). **Windows 11 par abhi chala kar nahi dekha.** Windows ke kuch hisse
(process band karna, `pnpm`/`npm` ka chalna) wahan pehli baar chalenge. Koi error aaye to terminal ke aakhri 30 lines bhej dein.

## Kya chahiye

| Cheez                  | Kyun                                      | Kaise                                                                          |
| ---------------------- | ----------------------------------------- | ------------------------------------------------------------------------------ |
| Git                    | project download karne ke liye            | `winget install Git.Git`                                                       |
| Node.js 22             | project chalane ke liye                   | `winget install OpenJS.NodeJS.22`                                              |
| Memurai Developer      | Redis ka Windows version (free)           | `winget install Memurai.MemuraiDeveloper` (khud service ban kar chalta hai)    |
| PostgreSQL 16          | database                                  | nechay dekhein                                                                 |
| Jagah aur RAM          | build bhari hai                           | kam az kam 8 GB RAM aur 6 GB khali disk                                        |

**PostgreSQL 16:** [postgresql.org/download/windows](https://www.postgresql.org/download/windows/) se installer download karein
("Download the installer", version 16). Install karte waqt:

- `postgres` user ka **password** poochhega: koi password rakhein aur **yaad rakhein** (script setup ke waqt poochhega).
- Port **5432** rehne dein.
- "Stack Builder" ka option khatam par band kar dein.

Sab install hone ke baad **PowerShell band karke naya kholein** (taake naye programs mil jayein).

## Pehli baar

PowerShell mein (Administrator zaroori nahi):

```powershell
git clone -c core.autocrlf=false https://github.com/haseebdogar62-max/cafeos.git C:\cafeos
cd C:\cafeos
node infrastructure\scripts\demo.mjs setup
```

- Project ko **chhote raste** par rakhein (jaise `C:\cafeos`). Bohat lambe folder naam se Windows "path too long" ka error de sakta hai.
- Agar repository private hai to `git clone` GitHub login ki window kholega: apne GitHub account se sign in karein.
- Script `postgres` ka password poochhega (likhte waqt kuch nazar nahi aata, yeh theek hai). Phir 10-15 minute build chalta hai.
- Windows Firewall poochhe ("node.exe ko allow karein?") to **Cancel** dabayein. Sirf apne computer se kholna hai, uske liye zaroori nahi.
- Aakhir mein script teeno addresses aur do pehli-baar-ke links print karta hai.

## Websites kholna aur pehla sign-in

| Website          | Address                       |
| ---------------- | ----------------------------- |
| Customer website | http://localhost:3000         |
| Restaurant admin | http://localhost:3001/login   |
| Super Admin      | http://localhost:3002/login   |

1. **Super Admin link** pehle kholein: apna password banayein, phone ki authenticator app (Google ya Microsoft Authenticator) se QR scan karein, 6-digit code dalein.
2. Phir **Restaurant owner link**: wahi tareeqa. Uske baad `http://localhost:3001/login` par `owner@demo.cafeos.dev` aur apna password.
3. Super Admin ka email `admin@demo.cafeos.dev` hai.
4. Customer website par link nahi: **Create an account** se khud account banayein.

Koi default password nahi hota: password aap khud banate hain. Har link sirf ek baar chalta hai.

## Roz ka istemal

| Kaam                                              | Command (folder `C:\cafeos` mein)                      |
| ------------------------------------------------- | ------------------------------------------------------ |
| Computer restart ke baad dobara chalana           | `node infrastructure\scripts\demo.mjs start`          |
| Band karna (PostgreSQL aur Redis chalte rehte hain) | `node infrastructure\scripts\demo.mjs stop`          |
| Links dobara dekhna                               | `node infrastructure\scripts\demo.mjs links`          |
| Sab theek hai ya nahi                             | `node infrastructure\scripts\demo.mjs check`          |
| Naya code aaya (build dobara)                     | `git pull` phir `node infrastructure\scripts\demo.mjs update` |
| Authenticator kho gaya / sab saaf karna           | `node infrastructure\scripts\demo.mjs reset`          |

## Agar kuch masla aaye

| Masla                                                        | Kya karein                                                                                       |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `node` / `git` / `pnpm` "is not recognized"                  | PowerShell band karke naya kholein. Phir bhi na chale to us program ko dobara install karein.   |
| "PostgreSQL port 5432 par nahi chal raha"                    | Windows Services mein `postgresql-x64-16` chalayein (Start). Doosra port ho to `$env:CAFEOS_PG_PORT="5433"` set karein. |
| "Redis port 6379 par nahi chal raha"                         | Windows Services mein `Memurai` chalayein.                                                       |
| Database nahi bana / password error                          | `postgres` ka password galat hoga. Dobara chalayein aur sahi password dalein.                    |
| "Port 3000 (ya 3001, 3002, 4000) par pehle se koi program hai" | Pehle `stop` chalayein. Phir bhi na chale to Task Manager mein "Node.js JavaScript Runtime" band karein ya computer restart karein. |
| "path too long" jaisa error                                  | Project `C:\cafeos` jaisi chhoti jagah par rakhein.                                              |
| Website nahi khulti                                          | `check` chalayein. Logs `C:\Users\<aap ka naam>\.cafeos-demo\` mein hain (`api.err.log`, `admin-web.err.log` ...). |

## Settings (zaroorat ho to)

Yeh sab optional hain. PowerShell mein `$env:NAAM="value"` likh kar set karein, phir script chalayein:
`CAFEOS_PG_PORT` (5432), `CAFEOS_REDIS_PORT` (6379), `CAFEOS_DB_NAME` (`cafeos_demo`), `CAFEOS_PG_PASSWORD` (warna script poochhta hai),
`CAFEOS_DEV_DIR` (state aur logs ki jagah, default `C:\Users\<naam>\.cafeos-demo`).

## Hifazat

- Script PostgreSQL ka `postgres` password sirf us ek command ke liye istemal karta hai jo database banata hai; woh kahin save nahi hota.
- Script apne liye alag roles banata hai (`cafeos_owner`, `cafeos_app`, `cafeos_auth`, `cafeos_platform`) aur unke random passwords `.cafeos-demo\api.env` mein rakhta hai.
  Yeh roles poore PostgreSQL server ke hote hain: agar aap ke PostgreSQL mein pehle se is naam ke roles hain, to unke password badal jayenge.
  Is liye is PostgreSQL ko kisi aur zaroori kaam ke liye na rakhein, ya sirf demo ke liye alag rakhein.
- Demo mein rate limit band hai (jaisa browser tests mein hota hai); yeh asli server ke liye nahi hai.
- Websites sirf `localhost` se kholni hain. API (port 4000) ko Windows Firewall ke "allow" par na dabayein.
- Koi payment provider kahin nahi hai (product mein hai hi nahi).
