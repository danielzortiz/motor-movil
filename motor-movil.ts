#!/usr/bin/env bun
/**
 * Motor Móvil — tu Motor Agéntico en tu celular viejo.
 *
 * Un solo programa que hace dos cosas:
 *  1. Sirve un PANEL MÓVIL en  http://localhost:8187  (por cable USB) o en tu
 *     red Wi-Fi (opcional, con clave): Motor, límites de IA, tu PC y BenjaBot.
 *  2. Si tienes PhoneBox (https://github.com/ersinkoc/phonebox), le publica los
 *     datos del Motor como widgets «Pushed value» (motor-guardian, motor-sueno…).
 *
 * Solo LEE tu Motor (src/data/live-data.json); no cambia nada de su carpeta.
 * No lee credenciales ni claves. Todo queda entre tu PC y tu celular.
 *
 * Uso:
 *   bun motor-movil.ts                 → panel por cable (localhost) + PhoneBox
 *   bun motor-movil.ts --wifi          → además, panel en tu Wi-Fi (pide clave)
 *   bun motor-movil.ts --probar        → muestra lo que mostraría, sin servir nada
 *   bun motor-movil.ts --clave         → muestra la dirección y la clave para Wi-Fi
 *   bun motor-movil.ts --nueva-clave   → cambia la clave de Wi-Fi
 *   bun motor-movil.ts --limpiar       → quita de PhoneBox los valores del Motor
 * Opciones: --motor "<carpeta>"  --puerto 8187  --phonebox-puerto 8765
 *           --sin-phonebox  --leer-cada 10 (minutos; 0 = nunca)
 *
 * Licencia MIT. Hecho por Daniel Ortiz (Daniel Zárate Ortiz) para la comunidad Imperio Agéntico.
 */
import { existsSync, readFileSync, writeFileSync, unlinkSync, mkdirSync, statfsSync } from "node:fs";
import { join, dirname } from "node:path";
import os from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { randomBytes, timingSafeEqual } from "node:crypto";

const VERSION = "1.0.0";
const AQUI = dirname(Bun.main);

// ───────────────────────── argumentos ─────────────────────────
const args = process.argv.slice(2);
const tiene = (f: string) => args.includes(f);
const valor = (f: string) => {
  const i = args.indexOf(f);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : undefined;
};
const PUERTO = Number(valor("--puerto") ?? 8187);
const WIFI = tiene("--wifi");
const CON_PHONEBOX = !tiene("--sin-phonebox");
const LEER_CADA_MIN = Math.max(0, Number(valor("--leer-cada") ?? 10));
const TTL_S = 30 * 60;
const CHAT_BENJABOT = "https://os.imperioagentico.com/chat";
const OS_IMPERIO = "https://os.imperioagentico.com/";
const MOTOR_WEB = "http://localhost:8081";

const log = (...m: unknown[]) => console.log(`[motor-movil ${new Date().toLocaleTimeString("es")}]`, ...m);

// ───────────────────────── estado (clave Wi-Fi, candado) ─────────────────────────
const ESTADO = join(os.homedir(), ".motor-agentico", "movil");
mkdirSync(ESTADO, { recursive: true });
const ARCHIVO_CLAVE = join(ESTADO, "clave-wifi.txt");
function claveWifi(nueva = false): string {
  if (!nueva && existsSync(ARCHIVO_CLAVE)) {
    const c = readFileSync(ARCHIVO_CLAVE, "utf8").trim();
    if (/^[A-Z2-9]{6}$/.test(c)) return c;
  }
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin 0/O ni 1/I: fácil de teclear
  const b = randomBytes(6);
  const c = Array.from(b, (x) => abc[x % abc.length]).join("");
  writeFileSync(ARCHIVO_CLAVE, c);
  return c;
}

function ipsLan(): string[] {
  const r: string[] = [];
  for (const [nombre, lista] of Object.entries(os.networkInterfaces()))
    for (const i of lista ?? [])
      if (i.family === "IPv4" && !i.internal && !i.address.startsWith("169.254.") && !/vEthernet|VirtualBox|VMware|WSL|Hyper-V/i.test(nombre)) r.push(i.address);
  return r;
}

// ───────────────────────── dónde está el Motor ─────────────────────────
function carpetaMotor(): string | null {
  const candidatas: string[] = [];
  const arg = valor("--motor") ?? process.env.MOTOR_DIR;
  if (arg) candidatas.push(arg);
  const tarea = join(os.homedir(), ".motor-agentico", "dream-task.cmd");
  if (existsSync(tarea)) {
    const m = readFileSync(tarea, "utf8").match(/^cd \/d "(.+)"/m);
    if (m) candidatas.push(m[1].replace(/%USERPROFILE%/gi, os.homedir()).replace(/%%/g, "%"));
  }
  candidatas.push(join(os.homedir(), "Motor Agentico"), join(os.homedir(), "Documents", "Motor Agentico"));
  for (const c of candidatas) {
    const pkg = join(c, "package.json");
    if (existsSync(pkg) && /"name":\s*"motor-agentico"/.test(readFileSync(pkg, "utf8"))) return c;
  }
  return null;
}

function puertoPhoneBox(): number {
  const a = Number(valor("--phonebox-puerto"));
  if (a > 0) return a;
  const appdata = process.env.APPDATA ?? join(os.homedir(), ".config");
  for (const f of [join(appdata, "PhoneBox", "config.json"), join(os.homedir(), ".config", "PhoneBox", "config.json")]) {
    try {
      const c = JSON.parse(readFileSync(f, "utf8"));
      const p = Number(c.port ?? c.localPort ?? c.Port ?? c.LocalPort);
      if (p > 0) return p;
    } catch {}
  }
  return 8765;
}

// ───────────────────────── utilidades de formato ─────────────────────────
const dinero = (n: number) =>
  "$" + n.toLocaleString("es-CL", { minimumFractionDigits: 0, maximumFractionDigits: n < 100 ? 2 : 0 });
const entero = (n: number) => Math.round(n).toLocaleString("es-CL");
const corto = (s: string, n = 70) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const hace = (ms: number) => {
  const min = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `hace ${h} h` : `hace ${Math.round(h / 24)} días`;
};
const fechaLocal = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// ───────────────────────── datos del Motor → modelo del panel ─────────────────────────
function modeloMotor(d: any) {
  const g = d.guardian ?? {};
  const revisar = (g.checks ?? [])
    .filter((c: any) => c.status === "warn" || c.status === "danger")
    .map((c: any) => ({ titulo: c.title, n: c.found ?? 0, nivel: c.status === "danger" ? "error" : "warn", detalle: corto(c.plain ?? "", 160) }));

  const s = d.dream ?? {};
  const cron = d.dreamCron ?? {};
  const mejoras = (s.prescriptions ?? []).map((p: any) => ({
    titulo: p.headline ?? p.id,
    detalle: corto(p.prescription ?? "", 220),
    minutos: p.timeImpactMins ?? null,
  }));

  const dias = new Set<string>(
    (d.activityByDay ?? [])
      .filter((x: any) =>
        Object.values(x.byAgent ?? {}).some((a: any) => (a?.humanTurns ?? 0) > 0 || (a?.assistantMessages ?? 0) > 0),
      )
      .map((x: any) => x.day),
  );
  const hoy = fechaLocal();
  let racha = 0;
  const cursor = new Date();
  if (!dias.has(hoy)) cursor.setDate(cursor.getDate() - 1);
  while (dias.has(fechaLocal(cursor))) {
    racha++;
    cursor.setDate(cursor.getDate() - 1);
  }
  // Los últimos 14 días, para la tira de la racha.
  const tira: boolean[] = [];
  for (let i = 13; i >= 0; i--) {
    const x = new Date();
    x.setDate(x.getDate() - i);
    tira.push(dias.has(fechaLocal(x)));
  }

  const v7 = Number(d.summary?.valueExtracted7d ?? 0);
  const plan = d.subscriptions?.claude?.plan ?? null;
  const precio = Number(d.subscriptions?.claude?.monthlyPrice ?? 0);
  const cap = d.capas?.actividad ?? {};
  const mem = d.capas?.memoria ?? {};
  const leido = Date.parse(d.generatedAt ?? "");

  return {
    leidoMs: Number.isFinite(leido) ? leido : null,
    guardian: {
      puntaje: typeof g.score === "number" ? g.score : null,
      nivel: g.summary?.danger > 0 ? "error" : revisar.length ? "warn" : "ok",
      revisar,
      historia: (g.history ?? []).slice(-14).map((h: any) => h.score),
    },
    sueno: {
      fecha: s.date ?? null,
      hoy: s.date === hoy,
      mejoras,
      programado: !!cron.installed,
      hora: cron.scheduleTime ?? null,
      ok: cron.status === "ok",
    },
    racha: { dias: racha, hoyCuenta: dias.has(hoy), tira },
    valor: { v7, plan, precio, veces: precio > 0 ? (v7 * 4.3) / precio : null },
    actividad: {
      sesiones7d: cap.sesiones7d ?? 0,
      turnos7d: cap.turnos7d ?? 0,
      respuestas5h: d.summary?.messagesLast5h ?? 0,
      proyectos: (d.recentProjects ?? []).slice(0, 5).map((p: any) => ({ nombre: p.displayName, haceMs: p.lastActiveMs })),
      porDia: (d.daily ?? []).slice(-7).map((x: any) => ({ dia: x.day, mensajes: x.messages ?? 0 })),
    },
    memoria: { archivos: mem.archivos ?? 0, porRevisar: mem.porRevisar ?? 0 },
  };
}

function modeloIA(d: any, quotasPhoneBox: any) {
  const cuentas: any[] = [];
  const cw = d.usage?.claudeWindow;
  const lc = d.limitesClaude ?? {};
  if (d.subscriptions?.claude || cw) {
    const pctOficial = typeof lc.ventana?.usedPercent === "number" ? lc.ventana.usedPercent : null;
    cuentas.push({
      nombre: "Claude",
      plan: d.subscriptions?.claude?.plan ?? cw?.plan ?? null,
      ventanas: (cw?.windows ?? []).map((w: any, i: number) => ({
        etiqueta: w.label,
        pct: i === 0 && pctOficial != null ? pctOficial : typeof w.pct === "number" ? w.pct : null,
        usado: w.used ?? null,
        unidad: "respuestas",
      })),
      nota:
        pctOficial == null
          ? "Conteo del Motor. Para el % oficial, activa PhoneBox (AI quotas) o la integración de límites del Motor."
          : null,
    });
  }
  const gpt = d.subscriptions?.chatgpt;
  if (gpt?.present) cuentas.push({ nombre: "Codex / ChatGPT", plan: gpt.planName ?? null, ventanas: [], nota: "Detectado. Sus límites en vivo los muestra PhoneBox." });
  for (const k of ["openrouter", "gemini", "perplexity"])
    if (d.subscriptions?.[k]?.present) cuentas.push({ nombre: k[0].toUpperCase() + k.slice(1), plan: d.subscriptions[k].plan, ventanas: [], nota: null });
  return { cuentas, phonebox: quotasPhoneBox ?? null };
}

// ───────────────────────── tu PC ─────────────────────────
let cpuPrev = os.cpus();
let cpuPct = 0;
setInterval(() => {
  const ahora = os.cpus();
  let idle = 0,
    total = 0;
  ahora.forEach((c, i) => {
    const p = cpuPrev[i]?.times ?? c.times;
    const dt = (k: keyof typeof c.times) => c.times[k] - p[k];
    const t = dt("user") + dt("nice") + dt("sys") + dt("idle") + dt("irq");
    total += t;
    idle += dt("idle");
  });
  cpuPct = total > 0 ? Math.round(100 - (idle * 100) / total) : 0;
  cpuPrev = ahora;
}, 2000).unref();

let red = { bajadaKBs: 0, subidaKBs: 0 };
let redPrev: { t: number; rx: number; tx: number } | null = null;
let pidiendoRed = false;
function medirRed() {
  if (process.platform !== "win32" || pidiendoRed) return;
  pidiendoRed = true;
  const p = spawn("netstat", ["-e"], { windowsHide: true });
  let out = "";
  p.stdout.on("data", (b) => (out += b));
  p.on("close", () => {
    pidiendoRed = false;
    const m = out.match(/Bytes\s+(\d+)\s+(\d+)/);
    if (!m) return;
    const ahora = { t: Date.now(), rx: Number(m[1]), tx: Number(m[2]) };
    if (redPrev) {
      const s = (ahora.t - redPrev.t) / 1000;
      if (s > 0) red = { bajadaKBs: Math.max(0, (ahora.rx - redPrev.rx) / 1024 / s), subidaKBs: Math.max(0, (ahora.tx - redPrev.tx) / 1024 / s) };
    }
    redPrev = ahora;
  });
  p.on("error", () => (pidiendoRed = false));
}
let ultimaVisita = 0;
setInterval(() => {
  if (Date.now() - ultimaVisita < 60_000) medirRed(); // solo mientras el panel está abierto
}, 3000).unref();

function modeloPC() {
  const GB = 1024 ** 3;
  const total = os.totalmem(),
    libre = os.freemem();
  let disco = null as null | { usadoGB: number; totalGB: number; pct: number };
  try {
    const s = statfsSync(process.platform === "win32" ? (process.env.SystemDrive ?? "C:") + "\\" : "/");
    const t = s.blocks * s.bsize,
      l = s.bavail * s.bsize;
    disco = { usadoGB: +((t - l) / GB).toFixed(1), totalGB: +(t / GB).toFixed(1), pct: Math.round(((t - l) * 100) / t) };
  } catch {}
  const cpus = os.cpus();
  return {
    nombre: os.hostname(),
    so: `${os.type() === "Windows_NT" ? "Windows" : os.type()} ${os.release()}`,
    cpu: { pct: cpuPct, nucleos: cpus.length, modelo: (cpus[0]?.model ?? "").replace(/\s+/g, " ").trim() },
    ram: { usadoGB: +((total - libre) / GB).toFixed(1), totalGB: +(total / GB).toFixed(1), pct: Math.round(((total - libre) * 100) / total) },
    disco,
    red: { bajadaKBs: Math.round(red.bajadaKBs), subidaKBs: Math.round(red.subidaKBs) },
    encendidoH: Math.round(os.uptime() / 3600),
  };
}

// ───────────────────────── PhoneBox ─────────────────────────
const BASE_PB = `http://127.0.0.1:${puertoPhoneBox()}`;
let phoneboxVisto = false;
let avisoSinPhoneBox = false;

function widgetsPhoneBox(m: ReturnType<typeof modeloMotor>) {
  const ttl = TTL_S;
  const r = m.racha,
    v = m.valor,
    a = m.actividad;
  return {
    guardian: {
      title: "Guardián",
      value: m.guardian.puntaje != null ? String(m.guardian.puntaje) : "—",
      unit: "/100",
      sub: m.guardian.revisar.length ? `${m.guardian.revisar.length} para revisar` : "todo en orden",
      level: m.guardian.nivel,
      progress: m.guardian.puntaje ?? undefined,
      items: m.guardian.revisar.map((c) => ({ label: c.titulo, value: c.n ? String(c.n) : "", level: c.nivel })),
      ttl,
    },
    sueno: {
      title: m.sueno.hoy ? "Sueño de hoy" : `Sueño del ${m.sueno.fecha ?? "—"}`,
      value: String(m.sueno.mejoras.length),
      unit: m.sueno.mejoras.length === 1 ? "mejora" : "mejoras",
      sub: m.sueno.mejoras[0] ? corto(m.sueno.mejoras[0].titulo) : m.sueno.programado ? "sin mejoras nuevas" : "Sueño sin programar",
      level: m.sueno.ok ? "ok" : "warn",
      items: m.sueno.mejoras.slice(0, 5).map((x) => corto(x.titulo, 90)),
      ttl,
    },
    racha: {
      title: "Días seguidos con IA",
      value: String(r.dias),
      unit: r.dias === 1 ? "día" : "días",
      sub: r.hoyCuenta ? "hoy ya cuenta 🔥" : "trabaja hoy para no cortarla",
      level: r.hoyCuenta ? "ok" : "warn",
      ttl,
    },
    valor: {
      title: "Valor 7 días",
      value: dinero(v.v7),
      sub: v.veces && v.veces >= 1 ? `si pagaras por uso · ≈${v.veces.toFixed(v.veces < 10 ? 1 : 0).replace(".", ",")}× tu plan` : "si pagaras por uso",
      level: "ok",
      ttl,
    },
    actividad: {
      title: "Actividad 7 días",
      value: entero(a.sesiones7d),
      unit: "sesiones",
      sub: `${entero(a.turnos7d)} turnos tuyos · ${entero(a.respuestas5h)} respuestas en 5 h`,
      level: "ok",
      items: a.proyectos.slice(0, 4).map((p) => ({ label: p.nombre, value: hace(p.haceMs) })),
      ttl,
    },
    memoria: {
      title: "Memoria",
      value: entero(m.memoria.porRevisar),
      unit: "por revisar",
      sub: `${entero(m.memoria.archivos)} archivos de memoria de tus IAs`,
      level: m.memoria.porRevisar > 0 ? "warn" : "ok",
      ttl,
    },
    estado: {
      title: "Motor Agéntico",
      value: m.leidoMs ? hace(m.leidoMs) : "sin lectura",
      sub: `última lectura · Sueño ${m.sueno.programado ? `a las ${m.sueno.hora ?? "07:00"}` : "sin programar"}`,
      level: m.leidoMs && Date.now() - m.leidoMs < 3 * 3600_000 ? "ok" : "warn",
      ttl,
    },
  };
}

async function pb(ruta: string, init?: RequestInit) {
  return fetch(BASE_PB + ruta, { ...init, signal: AbortSignal.timeout(4000) });
}

async function publicarPhoneBox(m: ReturnType<typeof modeloMotor>) {
  let ok = 0;
  for (const [k, w] of Object.entries(widgetsPhoneBox(m))) {
    try {
      const r = await pb(`/api/push/motor-${k}?ttl=${TTL_S}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(w),
      });
      if (r.ok) ok++;
      phoneboxVisto = true;
      avisoSinPhoneBox = false;
    } catch {
      phoneboxVisto = false;
      if (!avisoSinPhoneBox) {
        log(`PhoneBox no está abierto en ${BASE_PB} (es opcional). Sigo intentando cada minuto.`);
        avisoSinPhoneBox = true;
      }
      return 0;
    }
  }
  return ok;
}

let quotasCache: { t: number; v: any } = { t: 0, v: null };
async function quotasPhoneBox() {
  if (!phoneboxVisto) return null;
  if (Date.now() - quotasCache.t < 60_000) return quotasCache.v;
  try {
    const r = await pb("/api/quotas");
    quotasCache = { t: Date.now(), v: r.ok ? await r.json() : null };
  } catch {
    quotasCache = { t: Date.now(), v: null };
  }
  return quotasCache.v;
}

// ───────────────────────── lectura del Motor ─────────────────────────
const MOTOR = carpetaMotor();
let ultimo: any = null;
function leerDatos() {
  if (!MOTOR) return ultimo;
  try {
    ultimo = JSON.parse(readFileSync(join(MOTOR, "src", "data", "live-data.json"), "utf8"));
  } catch {} // puede estar a medio escribir: uso el último bueno
  return ultimo;
}
let releyendo = false;
function relecturaMotor() {
  if (!MOTOR || releyendo) return;
  releyendo = true;
  const p = spawn(process.execPath, ["run", "aggregate"], { cwd: MOTOR, stdio: "ignore", windowsHide: true });
  p.on("close", () => (releyendo = false));
  p.on("error", () => (releyendo = false));
}

// ───────────────────────── abrir cosas en el PC ─────────────────────────
const PERMITIDAS = [/^http:\/\/localhost:8081(\/|$)/, /^https:\/\/os\.imperioagentico\.com(\/|$)/, /^https:\/\/www\.skool\.com\/imperio(\/|$|\?)/];
function abrirEnPC(url: string) {
  if (!PERMITIDAS.some((r) => r.test(url))) return false;
  if (process.platform === "win32") spawn("rundll32", ["url.dll,FileProtocolHandler", url], { detached: true, stdio: "ignore", windowsHide: true }).unref();
  else spawn(process.platform === "darwin" ? "open" : "xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
  return true;
}
function copiarEnPC(texto: string) {
  const t = texto.slice(0, 2000);
  if (process.platform === "win32") {
    const p = spawn("powershell", ["-NoProfile", "-Command", "$input | Set-Clipboard"], { windowsHide: true });
    p.stdin.end(t);
  } else if (process.platform === "darwin") spawn("pbcopy").stdin?.end(t);
}

// ───────────────────────── cable USB: adb reverse automático ─────────────────────────
function buscarAdb(): string | null {
  const enPath = spawnSync(process.platform === "win32" ? "where" : "which", ["adb"], { encoding: "utf8", windowsHide: true });
  if (enPath.status === 0) return enPath.stdout.split(/\r?\n/)[0].trim();
  const la = process.env.LOCALAPPDATA ?? "";
  const fijos = [join(la, "Android", "Sdk", "platform-tools", "adb.exe"), join(la, "PhoneBox", "platform-tools", "adb.exe"), join(la, "PhoneBox", "app", "adb.exe")];
  for (const f of fijos) if (existsSync(f)) return f;
  try {
    const pk = join(la, "Microsoft", "WinGet", "Packages");
    for (const d of require("node:fs").readdirSync(pk) as string[])
      if (/^Google\.PlatformTools/i.test(d)) {
        const f = join(pk, d, "platform-tools", "adb.exe");
        if (existsSync(f)) return f;
      }
  } catch {}
  return null;
}
const ADB = buscarAdb();
let celularesCable = 0;
function reenviarCable() {
  if (!ADB) return;
  const l = spawnSync(ADB, ["devices"], { encoding: "utf8", windowsHide: true, timeout: 8000 });
  const series = (l.stdout ?? "").split(/\r?\n/).filter((x) => /\tdevice$/.test(x)).map((x) => x.split("\t")[0]);
  celularesCable = series.length;
  for (const s of series) spawnSync(ADB, ["-s", s, "reverse", `tcp:${PUERTO}`, `tcp:${PUERTO}`], { windowsHide: true, timeout: 8000 });
}

// ───────────────────────── servidor del panel ─────────────────────────
const CLAVE = claveWifi(tiene("--nueva-clave"));
const igual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const esLocal = (ip: string) => ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
const hostsLocales = new Set([`localhost:${PUERTO}`, `127.0.0.1:${PUERTO}`, `[::1]:${PUERTO}`]);

function cookie(req: Request, nombre: string) {
  const m = (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${nombre}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

function panelHTML() {
  for (const f of [join(AQUI, "panel", "index.html"), join(AQUI, "index.html")]) if (existsSync(f)) return readFileSync(f, "utf8");
  return "<h1>Falta panel/index.html junto a motor-movil.ts</h1>";
}

function paginaClave(error = false) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Motor Móvil · clave</title><style>body{background:#07130d;color:#e8f3ec;font-family:sans-serif;text-align:center;padding:40px 20px}
input{font-size:32px;letter-spacing:8px;text-align:center;width:220px;padding:10px;border-radius:12px;border:2px solid #2fd47a;background:#0c1f15;color:#fff;text-transform:uppercase}
button{margin-top:18px;font-size:20px;padding:12px 30px;border-radius:12px;border:0;background:#2fd47a;color:#04130b;font-weight:bold}.e{color:#ff8a7a}</style></head>
<body><h2>👑 Motor Móvil</h2><p>Escribe la clave que muestra tu PC<br>(<b>bun motor-movil.ts --clave</b>).</p>
${error ? '<p class="e">Esa clave no es. Prueba otra vez.</p>' : ""}
<form method="get" action="/"><input name="clave" maxlength="6" autocomplete="off" autofocus><br><button>Entrar</button></form></body></html>`;
}

function iniciarServidor() {
  const servidor = Bun.serve({
    hostname: WIFI ? "0.0.0.0" : "127.0.0.1",
    port: PUERTO,
    async fetch(req, srv) {
      const url = new URL(req.url);
      const ip = srv.requestIP(req)?.address ?? "";
      const local = esLocal(ip);
      // Desde el mismo PC o por cable USB (adb reverse llega como localhost): sin clave,
      // pero solo con un Host local (evita que una web cualquiera lo use desde tu navegador).
      let autorizado = local && hostsLocales.has(req.headers.get("host") ?? "");
      if (!autorizado && !local) {
        const c = cookie(req, "mm");
        const q = (url.searchParams.get("clave") ?? "").toUpperCase().trim();
        if (c && igual(c, CLAVE)) autorizado = true;
        else if (q) {
          if (igual(q, CLAVE))
            return new Response(null, {
              status: 302,
              headers: { Location: "/", "Set-Cookie": `mm=${CLAVE}; Max-Age=31536000; Path=/; HttpOnly; SameSite=Strict` },
            });
          return new Response(paginaClave(true), { status: 401, headers: { "Content-Type": "text/html; charset=utf-8" } });
        }
      }
      if (!autorizado) {
        if (url.pathname === "/" || url.pathname === "/index.html")
          return new Response(paginaClave(), { status: 401, headers: { "Content-Type": "text/html; charset=utf-8" } });
        return new Response("Sin permiso", { status: 403 });
      }

      const sinCache = { "Cache-Control": "no-store" };
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html"))
        return new Response(panelHTML(), { headers: { "Content-Type": "text/html; charset=utf-8", ...sinCache } });

      if (req.method === "GET" && url.pathname === "/manifest.json")
        return Response.json({
          name: "Motor Móvil",
          short_name: "Motor",
          start_url: "/",
          display: "standalone",
          orientation: "any",
          background_color: "#07130d",
          theme_color: "#07130d",
          icons: [{ src: "/icono.svg", sizes: "any", type: "image/svg+xml" }],
        });
      if (req.method === "GET" && url.pathname === "/icono.svg")
        return new Response(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="22" fill="#07130d"/><path d="M18 66 L24 30 L38 46 L48 24 L58 46 L72 30 L78 66 Z" fill="#f2c14e"/><rect x="18" y="68" width="60" height="8" rx="3" fill="#2fd47a"/></svg>`,
          { headers: { "Content-Type": "image/svg+xml" } },
        );

      if (req.method === "GET" && url.pathname === "/api/datos") {
        ultimaVisita = Date.now();
        const d = leerDatos();
        return Response.json(
          {
            version: VERSION,
            ahoraMs: Date.now(),
            demo: false,
            motor: d ? modeloMotor(d) : null,
            ia: d ? modeloIA(d, await quotasPhoneBox()) : { cuentas: [], phonebox: null },
            pc: modeloPC(),
            conexion: { local, wifi: WIFI, phonebox: phoneboxVisto, cable: celularesCable },
            benjabot: { chat: CHAT_BENJABOT, os: OS_IMPERIO },
          },
          { headers: sinCache },
        );
      }

      // Acciones: solo POST con cabecera propia (una web ajena no puede mandarla).
      if (req.method === "POST" && req.headers.get("x-motor") === "1") {
        let b: any = {};
        try {
          b = await req.json();
        } catch {}
        if (url.pathname === "/api/abrir") {
          const destino = b.que === "motor" ? MOTOR_WEB : b.que === "benjabot" ? CHAT_BENJABOT : b.que === "os" ? OS_IMPERIO : String(b.url ?? "");
          if (typeof b.texto === "string" && b.texto.trim()) copiarEnPC(b.texto);
          return Response.json({ ok: abrirEnPC(destino) });
        }
        if (url.pathname === "/api/releer") {
          relecturaMotor();
          return Response.json({ ok: true });
        }
      }
      return new Response("No encontrado", { status: 404 });
    },
  });
  return servidor;
}

// ───────────────────────── modos de una sola vez ─────────────────────────
function mostrarClave() {
  const ips = ipsLan();
  console.log("\n  Motor Móvil — conéctate desde el celular\n");
  console.log(`  Por cable USB:  http://localhost:${PUERTO}`);
  if (ips.length) for (const ip of ips) console.log(`  Por Wi-Fi:      http://${ip}:${PUERTO}   (necesita --wifi)`);
  console.log(`  Clave Wi-Fi:    ${CLAVE}\n`);
}

async function main() {
  if (tiene("--clave") || tiene("--nueva-clave")) {
    mostrarClave();
    return;
  }
  if (!MOTOR) {
    console.error('No encuentro tu Motor Agéntico. Pásame su carpeta: bun motor-movil.ts --motor "C:\\ruta\\al\\Motor Agentico"');
    process.exit(1);
  }
  if (tiene("--limpiar")) {
    for (const k of ["guardian", "sueno", "racha", "valor", "actividad", "memoria", "estado"])
      try {
        await pb(`/api/push/motor-${k}`, { method: "DELETE" });
      } catch {}
    log("Listo: quité de PhoneBox los valores del Motor.");
    return;
  }
  if (tiene("--probar")) {
    const d = leerDatos();
    if (!d) {
      console.error("No pude leer src/data/live-data.json del Motor.");
      process.exit(1);
    }
    console.log(JSON.stringify({ motor: modeloMotor(d), ia: modeloIA(d, null), pc: modeloPC() }, null, 2));
    console.log("\n(--probar: no serví ni envié nada)");
    return;
  }

  // Una sola copia a la vez.
  const candado = join(ESTADO, "motor-movil.pid");
  if (existsSync(candado)) {
    const pid = Number(readFileSync(candado, "utf8"));
    try {
      if (pid && pid !== process.pid) {
        process.kill(pid, 0);
        log("Motor Móvil ya está corriendo. No abro otro.");
        return;
      }
    } catch {}
  }
  writeFileSync(candado, String(process.pid));
  process.on("exit", () => {
    try {
      if (Number(readFileSync(candado, "utf8")) === process.pid) unlinkSync(candado);
    } catch {}
  });
  for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(0));

  try {
    iniciarServidor();
  } catch (e) {
    console.error(`No pude abrir el puerto ${PUERTO} (¿otro programa lo usa?). Prueba con --puerto 8188.`);
    process.exit(1);
  }
  log(`v${VERSION} · Motor: ${MOTOR}`);
  mostrarClave();
  if (!ADB) log("Sin adb: por cable, PhoneBox lo instala (o instala Android platform-tools). Por Wi-Fi no hace falta.");

  let ultimaRelectura = Date.now();
  const vuelta = async () => {
    if (LEER_CADA_MIN > 0 && Date.now() - ultimaRelectura >= LEER_CADA_MIN * 60_000) {
      relecturaMotor();
      ultimaRelectura = Date.now();
    }
    reenviarCable();
    const d = leerDatos();
    if (d && CON_PHONEBOX) await publicarPhoneBox(modeloMotor(d));
  };
  await vuelta();
  setInterval(vuelta, 60_000);
  setInterval(reenviarCable, 15_000); // conecta rápido el celular al enchufarlo
}

main();
