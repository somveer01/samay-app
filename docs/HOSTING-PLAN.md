# Samay — Hosting Plan (30 Nov 2026)

Maqsad: app internet par HTTPS ke saath chale, phone par install ho, aur login code asli email se aaye.
Abhi kuch deploy nahi hua hai. Rates web search se liye hain; kharidne se pehle official page par dobara dekho.

## Meri salah
**Render (paid Starter) + 1 GB disk + Brevo email (free) + apna ek domain.**

| Cheez | Kharcha |
|---|---|
| Render Starter web service | $7 / mahina |
| Persistent disk 1 GB (SQLite ke liye) | $0.25 / mahina |
| Brevo email, 300 mail/din | free |
| Domain (email bhejne ke liye) | lagbhag ₹800–1000 / saal (andaaza) |

Kyun: GitHub se seedha deploy, HTTPS apne aap, disk par database bacha rehta hai, aur paid instance par
SMTP port 587 khula hai, yaani app ka maujooda mailer bina badle chalega. Region: Singapore
(India ke paas; wahan ka alag rate confirm nahi hua).

## Doosre raaste

| Option | Kharcha | Dikkat |
|---|---|---|
| Render free | $0 | Disk nahi, restart par **saara data mit jaata hai**; SMTP band. Use mat karo |
| Railway Hobby | $5 / mahina (usage shamil) | SMTP band, email ke liye HTTPS API mailer likhna padega |
| Fly.io | ~$2.2 / mahina + disk $0.15/GB (Mumbai rate confirm nahi) | Dockerfile aur command-line setup |
| Cloudflare quick tunnel (apne laptop se) | $0 | Sirf demo: laptop chalu rehna chahiye, URL har baar badalta hai |

**Quick tunnel ki chetavani:** mock mode mein login code screen par dikhta hai, isliye link jiske paas ho
woh kisi bhi email se login kar sakta hai. Sirf dummy data ke saath, thodi der ke liye.

## Domain kyun chahiye
Brevo Gmail jaise free address ko authenticate nahi karta aur sender ka domain badal deta hai.
Login code bharose se pahunche, iske liye apna domain lo aur uske SPF/DKIM/DMARC records lagao.

## Deploy se pehle code mein 5 kaam (main karunga)
1. **Secure cookie:** Render HTTPS ko aage hi khatam karta hai, isliye abhi cookie par `Secure` flag nahi
   lagega (`server/src/auth/session.ts`). Proxy header / live mode se tay karna.
2. **OTP rate limit:** abhi limit sirf per-email hai. Per-IP aur roz ki kul limit jodni hai, warna koi bhi
   email quota khatam kar sakta hai.
3. **Mock mode guard:** public server par mock mode mein app start hi na ho.
4. **Deploy config:** `engines` (Node 24+), `render.yaml` (build, start, disk, health check `/api/health`).
   Lockfile Windows par bani hai, isliye Linux build pehli baar check karna.
5. **Backup:** database ki roz copy banane wala script.

## Kadam

| # | Kaam | Kaun |
|---|---|---|
| 1 | Upar ke 5 code kaam, tests, commit | Main |
| 2 | GitHub par **private** repo, code push | Aapki haan ke baad |
| 3 | Domain kharidna | Aap |
| 4 | Brevo account, domain verify, SMTP key banana | Aap |
| 5 | Render account, repo jodna, payment | Aap |
| 6 | Env values Render dashboard mein: `APP_MODE=live`, `DB_PATH`, `SMTP_*`, `MAIL_FROM` | Aap (key chat ya git mein nahi) |
| 7 | Domain ko Render se jodna (DNS) | Aap, main saath mein |
| 8 | Live check: health, asli email login, phone par install, offline, restart ke baad data | Dono |

Code ka kaam abhi ho sakta hai; domain, accounts aur payment aapke haath mein hain.

## Sources
- Render pricing: https://render.com/pricing
- Render free ki limits: https://render.com/docs/free
- Render free par SMTP band: https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports
- Railway plans: https://docs.railway.com/pricing/plans
- Railway SMTP (community thread): https://station.railway.com/questions/smtp-outbound-traffic-blocked-on-railway-680661c7
- Fly.io pricing: https://fly.io/pricing-update/
- Brevo free limits: https://help.brevo.com/hc/en-us/articles/208580669
- Brevo sender rules: https://help.brevo.com/hc/en-us/articles/14925263522578
- Cloudflare Tunnel: https://developers.cloudflare.com/tunnel/concepts/
