# Samay — Time Management App

Course ke 5 modules aur Excel activities ko roz karne layak app: Rule of 3, 24 ghante ka time log
aur auto Urgent–Important report, Pomodoro, distraction tracker, SMART goals, weekly schedule,
lessons, procrastination check, 4-energy check aur techniques. Hinglish / English, Student /
Professional.

## Chalana

Zaroorat: Node.js 24 ya naya (SQLite Node ke andar hi hai). Koi API key ya account nahi chahiye.

```powershell
npm install
```

Development (server 8787 + web 5173, code badalte hi reload):

```powershell
npm run dev
```

Kholo: http://localhost:5173

Production (ek hi port):

```powershell
npm run build
```

```powershell
npm start
```

Kholo: http://localhost:8787

## Login (demo mode)

Default `APP_MODE=mock`: email nahi jaata, 6-digit code login screen par hi dikhta hai.
`GET /api/health` batata hai kaunsa mode chal raha hai.

Asli email bhejne ke liye `.env.example` ko `.env` banao, `APP_MODE=live` aur SMTP values bharo.
`.env` kabhi git mein nahi jaata.

## Phone par

- Phone aur laptop same Wi-Fi par hon, phir phone mein `http://<laptop-ka-IP>:8787` kholo.
  Windows Firewall pehli baar permission maang sakta hai.
- **Install ("Add to Home screen" app ki tarah), offline shell aur notifications ke liye HTTPS
  chahiye.** LAN IP par plain http mein app chalega, par yeh teen features sirf `localhost` ya
  HTTPS hosting par milenge.
- Mock mode mein code screen par dikhta hai, isliye mock mode ko internet par public mat karo.
  Public hosting se pehle `APP_MODE=live` karo.

## Data

SQLite file `server/data/samay.db` (git mein nahi). Backup ke liye server band karke yeh file copy karo.

## GitHub Pages version (bina server)

`main` par push hote hi `.github/workflows/pages.yml` app ko GitHub Pages par daalta hai
(repo Settings → Pages → Source: **GitHub Actions** chuna hona chahiye). Is version mein login
aur email nahi hai; data sirf us device ke browser mein rehta hai. Phone par link kholo aur
"Install app" / "Add to Home screen" dabao; ek baar khulne ke baad offline bhi chalta hai.

Local build:

```powershell
npm run build:pages -w web
```

## Tests

```powershell
npm test
```

```powershell
npm run typecheck
```

## Folder

| Path | Kya hai |
|---|---|
| `server/src` | Hono API, SQLite schema, OTP login, mailer (mock / SMTP) |
| `web/src` | React app; `content/` mein course ka text, `screens/` mein har screen |
| `web/scripts/make-icons.mjs` | App icons banata hai |
| `docs/design/Main.dc.html` | Original design demo |
