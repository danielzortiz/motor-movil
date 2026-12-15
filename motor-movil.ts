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
import { existsSync, readFileSync, writeFileSync, unlinkSync, mkdirSync, statfsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import os from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { randomBytes, timingSafeEqual } from "node:crypto";

const VERSION = "1.1.0";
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
    // Igual que la página de uso de Claude: «Sesión actual» (5 h) y «Todos los modelos» (semana).
    // El % oficial solo existe si el Motor tiene activada su integración «Tus límites oficiales de Claude».
    const oficial = (id: string) => (d.usageWindows ?? []).find((w: any) => w.account === "anthropic" && w.limitId === id &&
      w.source === "statusline-claude" && w.vigencia === "vigente" && typeof w.usedPercent?.v === "number");
    const ses = oficial("five_hour"), sem = oficial("seven_day"), cuenta = cw?.windows ?? [];
    const conPct = !!(ses || sem);
    cuentas.push({
      nombre: "Claude",
      plan: d.subscriptions?.claude?.plan ?? cw?.plan ?? null,
      estilo: "claude",
      ventanas: [
        { tipo: "sesion", etiqueta: "Sesión actual", pct: ses ? ses.usedPercent.v : null, reiniciaMs: ses?.resetsAtMs ?? null, usado: cuenta[0]?.used ?? null, unidad: "respuestas" },
        { tipo: "semana", etiqueta: "Todos los modelos", pct: sem ? sem.usedPercent.v : null, reiniciaMs: sem?.resetsAtMs ?? null, usado: cuenta[1]?.used ?? null, unidad: "respuestas" },
      ],
      oficial: conPct,
      nota: conPct ? null : lc.capa?.estado === "activa"
        ? "Esperando la primera lectura: aparece cuando uses Claude Code en la terminal."
        : "Para ver el % igual que en Claude, activa en el Motor «Tus límites oficiales de Claude».",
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

// ── Páginas del Motor para PhoneBox: Ajustes › Páginas › Importación. Usan widgets oficiales de PhoneBox
// (Pushed value, AI sessions, AI quotas) y el panel del Motor dentro de un Custom HTML por su dirección.
function paginasPhoneBox(wifi: boolean) {
  const ip = wifi && WIFI ? ipsLan()[0] : null;
  const base = ip ? `http://${ip}:${PUERTO}/` : `http://localhost:${PUERTO}/`;
  const panel = (t: string) => `${base}?solo&tab=${t}${ip ? `&clave=${CLAVE}` : ""}`;
  const push = (clave: string, x: number, y: number, w: number, h: number, extra: Record<string, any> = {}) =>
    ({ type: "push", x, y, w, h, options: { key: `motor-${clave}`, title: CATALOGO_WIDGETS.find((c) => c.clave === clave)?.nombre ?? "", initialValue: "—", style: "auto", unit: "", min: 0, max: 100, ...extra } });
  const web = (t: string) => ({ type: "html", x: 0, y: 0, w: 12, h: 6, options: { html: "", url: panel(t), transparent: true, swipe: false } });
  const pagina = (title: string, icon: string, widgets: any[]) => ({ id: "", title, icon, enabled: true, widgets });
  return {
    phonebox: "pages", version: 1, exported: new Date().toISOString(),
    pages: [
      pagina("Motor", "🚀", [
        push("ahora", 0, 0, 6, 4, { style: "list" }),
        push("te-necesita", 6, 0, 3, 2), push("cache", 9, 0, 3, 2),
        { type: "quotaring", x: 6, y: 2, w: 3, h: 2, options: { provider: "claude", limit: "0" } },
        push("hoy", 9, 2, 3, 2, { style: "big" }),
        push("racha", 0, 4, 3, 2), push("valor", 3, 4, 3, 2), push("guardian", 6, 4, 3, 2, { style: "gauge" }), push("sueno", 9, 4, 3, 2, { style: "big" }),
      ]),
      pagina("Motor · Ahora", "📡", [web("ahora")]),
      pagina("Motor · IA", "🤖", [
        { type: "sessions", x: 0, y: 0, w: 7, h: 6, options: { layout: "list" } },
        { type: "quotas", x: 7, y: 0, w: 5, h: 3, options: { providers: ["claude", "codex"], rotate: true, pageSize: 1, rotateInterval: 8, sessionDetails: false } },
        push("hoy", 7, 3, 5, 3, { style: "list" }),
      ]),
      pagina("Motor · Salud", "🛡️", [
        push("guardian", 0, 0, 6, 6, { style: "list" }),
        push("sueno", 6, 0, 6, 3, { style: "list" }),
        push("memoria", 6, 3, 3, 3), push("estado", 9, 3, 3, 3),
      ]),
      pagina("BenjaBot", "💬", [web("bot")]),
    ],
  };
}

// ── Catálogo de widgets para el home (PhoneBox). Cada quien prende o apaga los suyos en /conectar.
const CATALOGO_WIDGETS = [
  { clave: "ahora", nombre: "Ahora con IA", que: "Cuántas sesiones trabajan y cuáles te esperan.", vivo: true },
  { clave: "te-necesita", nombre: "Te necesita", que: "Sesiones que piden permiso, preguntan o chocaron con el límite.", vivo: true },
  { clave: "cache", nombre: "Caché lista", que: "Minutos para responder y aprovechar la caché (más barato).", vivo: true },
  { clave: "hoy", nombre: "Hoy con IA", que: "Lo que llevas hoy si pagaras por uso, por modelo.", vivo: false },
  { clave: "claude", nombre: "Límite de Claude", que: "Cuánto usaste de tu ventana de Claude.", vivo: false },
  { clave: "guardian", nombre: "Guardián", que: "Puntaje de seguridad y lo que hay que revisar.", vivo: false },
  { clave: "sueno", nombre: "Sueño", que: "Las mejoras que te dejó el Sueño de hoy.", vivo: false },
  { clave: "racha", nombre: "Días seguidos", que: "Tu racha trabajando con IA.", vivo: false },
  { clave: "valor", nombre: "Valor 7 días", que: "Cuánto valor le sacaste a tu plan esta semana.", vivo: false },
  { clave: "actividad", nombre: "Actividad", que: "Sesiones, turnos y tus últimos proyectos.", vivo: false },
  { clave: "memoria", nombre: "Memoria", que: "Notas de memoria por revisar.", vivo: false },
  { clave: "estado", nombre: "Estado del Motor", que: "Cuándo leyó tus datos y a qué hora sueña.", vivo: false },
];
const ARCHIVO_WIDGETS = join(ESTADO, "widgets.json");
const widgetsApagados = new Set<string>(
  (() => { try { return JSON.parse(readFileSync(ARCHIVO_WIDGETS, "utf8")).apagados ?? []; } catch { return []; } })(),
);
function guardarWidgets() {
  try { writeFileSync(ARCHIVO_WIDGETS, JSON.stringify({ apagados: [...widgetsApagados] }, null, 2)); } catch {}
}

function widgetsExtra(x: { vivo: any; hoy: any; ia: any }) {
  const out: Record<string, any> = {}, ttl = TTL_S;
  const s: any[] = x.vivo?.sesiones ?? [];
  const n: Record<string, number> = { te_necesita: 0, frenada: 0, trabajando: 0, lista: 0 };
  for (const q of s) n[q.estado] = (n[q.estado] ?? 0) + 1;
  const ETQ: Record<string, string> = { te_necesita: "te necesita", frenada: "frenada", trabajando: "trabajando", lista: "lista para ti" };
  const MOT: Record<string, string> = { permiso: "pide permiso", pregunta: "te preguntó algo", limite: "chocó con el límite", sesion_vencida: "sesión vencida" };
  const urge = (q: any) => q.estado === "te_necesita" || q.estado === "frenada";
  out.ahora = x.vivo?.motorAbierto
    ? { title: "Ahora con IA", value: String(n.trabajando), unit: "trabajando", sub: `${n.te_necesita} te necesitan · ${n.lista} listas para ti`,
        level: n.te_necesita || n.frenada ? "warn" : "ok", items: s.slice(0, 6).map((q) => ({ label: q.proyecto, value: ETQ[q.estado], level: urge(q) ? "warn" : "ok" })), ttl }
    : { title: "Ahora con IA", value: "—", sub: "abre el Motor en tu computadora", level: "warn", ttl };
  const u = s.filter(urge);
  out["te-necesita"] = { title: "Te necesita", value: String(u.length), unit: u.length === 1 ? "sesión" : "sesiones",
    sub: u[0] ? `${u[0].proyecto}: ${MOT[u[0].motivo] ?? ETQ[u[0].estado]}` : "nada te bloquea", level: u.length ? "warn" : "ok",
    items: u.slice(0, 5).map((q) => ({ label: q.proyecto, value: MOT[q.motivo] ?? ETQ[q.estado], level: "warn" })), ttl };
  const c = s.filter((q) => q.cacheHastaMs).sort((a, b) => a.cacheHastaMs - b.cacheHastaMs);
  const min = (q: any) => Math.max(1, Math.round((q.cacheHastaMs - Date.now()) / 60000));
  out.cache = { title: "Caché lista", value: c[0] ? String(min(c[0])) : "—", unit: c[0] ? "min" : "",
    sub: c[0] ? `responde a «${c[0].proyecto}» antes y te sale más barato` : "ninguna caché caliente ahora", level: "ok",
    items: c.slice(0, 4).map((q) => ({ label: q.proyecto, value: `${min(q)} min` })), ttl };
  if (x.hoy)
    out.hoy = { title: "Hoy con IA", value: dinero(x.hoy.costo),
      sub: `si pagaras por uso · ${entero(x.hoy.mensajes)} mensajes${x.hoy.cachePct != null ? ` · ${x.hoy.cachePct} % caché` : ""}`, level: "ok",
      items: x.hoy.modelos.map((m: any) => ({ label: m.nombre, value: dinero(m.costo) })), ttl };
  const cl = x.ia?.cuentas?.find((k: any) => k.nombre === "Claude"), w0 = cl?.ventanas?.[0];
  if (cl)
    out.claude = { title: "Claude · sesión actual",
      value: w0?.pct != null ? String(Math.round(w0.pct)) : "—",
      unit: w0?.pct != null ? "% usado" : "", progress: w0?.pct ?? undefined,
      sub: w0?.pct != null ? textoReinicio(w0.reiniciaMs) : `sin lectura oficial · ${entero(w0?.usado ?? 0)} respuestas contadas`,
      level: (w0?.pct ?? 0) >= 85 ? "warn" : "ok",
      items: (cl.ventanas ?? []).slice(1).map((v: any) => ({ label: v.etiqueta, value: v.pct != null ? `${Math.round(v.pct)} % usado` : "sin lectura" })), ttl };
  return out;
}
// «Se restablece en 2 h 10 min» o «Se restablece lun 9:00», como en Claude.
function textoReinicio(ms: number | null | undefined): string {
  if (!ms) return "";
  const dif = ms - Date.now();
  if (dif <= 60000) return "Se restablece en un momento";
  if (dif < 86400000) { const t = Math.ceil(dif / 60000), h = Math.floor(t / 60), m = t % 60; return "Se restablece en " + (h ? h + " h" : "") + (h && m ? " " : "") + (m || !h ? m + " min" : ""); }
  const f = new Date(ms);
  return "Se restablece " + ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"][f.getDay()] + " " + f.getHours() + ":" + String(f.getMinutes()).padStart(2, "0");
}
async function widgetsActuales(): Promise<Record<string, any>> {
  const d = leerDatos();
  if (!d) return {};
  return { ...widgetsPhoneBox(modeloMotor(d)), ...widgetsExtra({ vivo: modeloVivo(await leerVivo(), d), hoy: modeloHoy(d), ia: modeloIA(d, null) }) };
}

const enviados = new Map<string, { json: string; t: number }>();
async function quitarDePhoneBox(k: string) {
  enviados.delete(k);
  try { await pb(`/api/push/motor-${k}`, { method: "DELETE" }); } catch {}
}
async function publicarPhoneBox(todos: Record<string, any>) {
  let ok = 0;
  for (const [k, w] of Object.entries(todos)) {
    if (!w || widgetsApagados.has(k)) continue;
    const json = JSON.stringify(w), antes = enviados.get(k);
    if (antes && antes.json === json && Date.now() - antes.t < 5 * 60_000) continue; // sin cambios: no molesto
    try {
      const r = await pb(`/api/push/motor-${k}?ttl=${TTL_S}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: json });
      if (r.ok) { ok++; enviados.set(k, { json, t: Date.now() }); }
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
let ultimoMtime = 0;
function leerDatos() {
  if (!MOTOR) return ultimo;
  try {
    const archivo = join(MOTOR, "src", "data", "live-data.json");
    const mt = statSync(archivo).mtimeMs;
    if (ultimo && mt === ultimoMtime) return ultimo;
    ultimo = JSON.parse(readFileSync(archivo, "utf8"));
    ultimoMtime = mt;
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
const PERMITIDAS = [/^claude:\/\/$/, /^http:\/\/localhost:8081(\/|$)/, /^https:\/\/os\.imperioagentico\.com(\/|$)/, /^https:\/\/www\.skool\.com\/imperio(\/|$|\?)/];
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

// ───────────────────────── QR sin dependencias (modo byte, corrección M, versiones 1–10) ─────────────────────────
// Basado en el algoritmo público de Project Nayuki (MIT). Suficiente para direcciones como http://192.168.0.10:8187/?clave=ABC123
const QR_ECC_M = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const QR_BLOQUES_M = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
function qrModulosCrudos(v: number) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) {
    const n = Math.floor(v / 7) + 2;
    r -= (25 * n - 10) * n - 55;
    if (v >= 7) r -= 36;
  }
  return r;
}
function qrMul(x: number, y: number) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}
function qrDivisor(grado: number) {
  const r = new Array(grado).fill(0);
  r[grado - 1] = 1;
  let raiz = 1;
  for (let i = 0; i < grado; i++) {
    for (let j = 0; j < grado; j++) {
      r[j] = qrMul(r[j], raiz);
      if (j + 1 < grado) r[j] ^= r[j + 1];
    }
    raiz = qrMul(raiz, 0x02);
  }
  return r;
}
function qrResto(datos: number[], div: number[]) {
  const r = new Array(div.length).fill(0);
  for (const b of datos) {
    const f = b ^ (r.shift() as number);
    r.push(0);
    div.forEach((c, i) => (r[i] ^= qrMul(c, f)));
  }
  return r;
}
function qrMatriz(texto: string): boolean[][] {
  const bytes = [...Buffer.from(texto, "utf8")];
  let v = 1;
  for (; v <= 10; v++) {
    const cap = Math.floor(qrModulosCrudos(v) / 8) - QR_ECC_M[v] * QR_BLOQUES_M[v];
    if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= cap * 8) break;
  }
  if (v > 10) throw new Error("texto demasiado largo para el QR");
  const capBytes = Math.floor(qrModulosCrudos(v) / 8) - QR_ECC_M[v] * QR_BLOQUES_M[v];
  const bits: number[] = [];
  const poner = (val: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  poner(4, 4);
  poner(bytes.length, v < 10 ? 8 : 16);
  bytes.forEach((b) => poner(b, 8));
  poner(0, Math.min(4, capBytes * 8 - bits.length));
  poner(0, (8 - (bits.length % 8)) % 8);
  for (let p = 0xec; bits.length < capBytes * 8; p ^= 0xec ^ 0x11) poner(p, 8);
  const datos: number[] = [];
  for (let i = 0; i < bits.length; i += 8) datos.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  // bloques + corrección + intercalado
  const nb = QR_BLOQUES_M[v], ecc = QR_ECC_M[v], crudos = Math.floor(qrModulosCrudos(v) / 8);
  const cortos = nb - (crudos % nb), largoCorto = Math.floor(crudos / nb), div = qrDivisor(ecc);
  const bloques: number[][] = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const d = datos.slice(k, k + largoCorto - ecc + (i < cortos ? 0 : 1));
    k += d.length;
    const e = qrResto(d, div);
    if (i < cortos) d.push(0);
    bloques.push(d.concat(e));
  }
  const final: number[] = [];
  for (let i = 0; i < bloques[0].length; i++)
    for (let j = 0; j < bloques.length; j++) if (i !== largoCorto - ecc || j >= cortos) final.push(bloques[j][i]);
  // matriz
  const n = v * 4 + 17;
  const m: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));
  const fija: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));
  const set = (x: number, y: number, on: boolean) => { m[y][x] = on; fija[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]])
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
        if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4);
      }
  if (v > 1) {
    const na = Math.floor(v / 7) + 2, paso = Math.ceil((v * 4 + 4) / (na * 2 - 2)) * 2, pos = [6];
    for (let p = n - 7; pos.length < na; p -= paso) pos.splice(1, 0, p);
    for (let i = 0; i < na; i++)
      for (let j = 0; j < na; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
  }
  const formato = (mascara: number) => {
    const dat = (0 << 3) | mascara; // corrección M = 0
    let r = dat;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((dat << 10) | r) ^ 0x5412, bit = (i: number) => ((b >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
    set(8, n - 8, true);
  };
  formato(0);
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) {
      const on = ((b >>> i) & 1) !== 0, a = n - 11 + (i % 3), c = Math.floor(i / 3);
      set(a, c, on); set(c, a, on);
    }
  }
  let i = 0;
  for (let der = n - 1; der >= 1; der -= 2) {
    if (der === 6) der = 5;
    for (let vert = 0; vert < n; vert++)
      for (let j = 0; j < 2; j++) {
        const x = der - j, arriba = ((der + 1) & 2) === 0, y = arriba ? n - 1 - vert : vert;
        if (!fija[y][x] && i < final.length * 8) { m[y][x] = ((final[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0; i++; }
      }
  }
  const MASCARA = 2; // x % 3 === 0
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fija[y][x] && x % 3 === 0) m[y][x] = !m[y][x];
  formato(MASCARA);
  return m;
}
function qrSvg(texto: string, claro = "#f7f2ec", oscuro = "#090706") {
  const m = qrMatriz(texto), n = m.length, b = 4;
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) d += `M${x + b} ${y + b}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * b} ${n + 2 * b}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${claro}"/><path d="${d}" fill="${oscuro}"/></svg>`;
}

// ───────────────────────── en vivo: lo que el Motor ve ahora (solo lectura de /__live_sessions) ─────────────────────────
let vivoCache: { t: number; v: any } = { t: 0, v: null };
async function leerVivo() {
  if (Date.now() - vivoCache.t < 3000) return vivoCache.v;
  let v: any = null;
  try {
    const r = await fetch(`${MOTOR_WEB}/__live_sessions`, { signal: AbortSignal.timeout(2500) });
    if (r.ok) v = await r.json();
  } catch {}
  vivoCache = { t: Date.now(), v };
  return v;
}
function nombreModelo(id: string, d: any) {
  const m = (d?.modelosPorVentana?.hoy ?? []).find((x: any) => x.id === id);
  if (m?.nombre) return String(m.nombre).replace(/^Claude /, "");
  const k = /(opus|sonnet|haiku|fable)-(\d+)-?(\d+)?/i.exec(id ?? "");
  return k ? k[1][0].toUpperCase() + k[1].slice(1) + " " + k[2] + (k[3] ? "." + k[3] : "") : id || "";
}
const AGENTES: Record<string, string> = { "claude-code": "Claude", codex: "Codex", "grok-bot": "Grok", hermes: "Hermes", openclaw: "OpenClaw" };
function modeloVivo(live: any, d: any) {
  if (!live || !Array.isArray(live.sessions)) return { motorAbierto: false, sesiones: [] as any[] };
  const nombres = new Map<string, string>(), costos = new Map<string, number>();
  for (const s of d?.sessionsRecent ?? []) {
    if (s.projectHash && s.projectName) nombres.set(s.projectHash, s.projectName);
    if (typeof s.hoy?.costo?.v === "number") costos.set(s.id, s.hoy.costo.v);
  }
  const ahora = Date.now();
  const orden: Record<string, number> = { te_necesita: 0, frenada: 1, trabajando: 2, lista: 3 };
  const sesiones = live.sessions
    .filter((s: any) => !s.parentId && ["generando", "herramienta", "esperando_permiso", "esperando_input"].includes(s.state))
    .map((s: any) => {
      const clase = s.atencion?.clase;
      const estado =
        s.state === "esperando_permiso" || clase === "bloquea" ? "te_necesita" : clase === "frenada" ? "frenada" : s.state === "esperando_input" ? "lista" : "trabajando";
      return {
        id: String(s.id ?? ""),
        estado,
        motivo: s.atencion?.motivo ?? (s.state === "herramienta" ? "herramienta" : s.state === "generando" ? "escribiendo" : null),
        proyecto: nombres.get(s.projectHash) ?? "Proyecto sin nombre",
        agente: AGENTES[s.agent] ?? s.agent,
        modelo: nombreModelo(s.model, d),
        esfuerzo: s.effort ?? null,
        desdeMs: s.stateSinceMs ?? s.lastEventMs ?? null,
        cacheHastaMs: estado === "lista" && s.cacheTibiaHastaMs > ahora ? s.cacheTibiaHastaMs : null,
        ayudantes: s.subagentsActive ?? 0,
        contextoTokens: s.context?.tokens ?? null,
        costoHoy: costos.get(s.id) ?? null,
      };
    })
    .filter((s: any) => s.estado !== "lista" || ahora - (s.desdeMs ?? 0) < 12 * 3600_000)
    .sort((a: any, b: any) => orden[a.estado] - orden[b.estado] || (b.desdeMs ?? 0) - (a.desdeMs ?? 0))
    .slice(0, 12);
  return { motorAbierto: true, sesiones };
}
function modeloHoy(d: any) {
  const lista = d?.modelosPorVentana?.hoy ?? [];
  if (!lista.length) return null;
  const suma = (f: (m: any) => number) => lista.reduce((a: number, m: any) => a + (f(m) || 0), 0);
  const costo = suma((m) => m.costo), entrada = suma((m) => m.cache?.entrada);
  return {
    costo,
    tokens: suma((m) => m.tokens),
    mensajes: suma((m) => m.mensajes),
    cachePct: entrada > 0 ? Math.round((suma((m) => m.cache?.lectura) / entrada) * 100) : null,
    modelos: lista
      .map((m: any) => ({ nombre: String(m.nombre ?? m.id).replace(/^Claude /, ""), costo: m.costo ?? 0, pct: costo > 0 ? Math.round(((m.costo ?? 0) / costo) * 100) : 0 }))
      .sort((a: any, b: any) => b.costo - a.costo)
      .slice(0, 5),
  };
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

const CORONA = `<svg viewBox="0 0 48 38" width="30" height="24" aria-hidden="true"><defs><linearGradient id="oroG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE29A"/><stop offset=".55" stop-color="#F5B301"/><stop offset="1" stop-color="#C98E00"/></linearGradient></defs><path d="M2 4h8v10h4V8h6v8h4V2h6v14h4V8h6v6h4V4h4v26H2z" fill="url(#oroG)"/><rect x="2" y="32" width="44" height="5" rx="1" fill="url(#oroG)"/></svg>`;
const ESTILO_BASE = `body{margin:0;background:#090706;color:#f7f2ec;font-family:"Mona Sans Variable",-apple-system,"Segoe UI",Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased;
background-image:radial-gradient(ellipse at 70% -10%,rgba(255,122,61,.12),rgba(9,7,6,0) 55%),radial-gradient(rgba(255,236,220,.07) 1px,rgba(9,7,6,0) 1.4px);background-size:100% 100%,22px 22px}
.marca{display:flex;align-items:center;gap:10px;font-weight:600;font-size:17px}.t2{color:rgba(247,242,236,.7)}.t3{color:rgba(247,242,236,.56)}
.tarjeta{background:rgba(17,13,11,.94);border-radius:20px;padding:22px;box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 0 0 1px rgba(255,236,220,.10),0 24px 48px -12px rgba(0,0,0,.6)}
.boton{display:inline-block;border:0;border-radius:999px;padding:13px 26px;font:600 16px inherit;font-family:inherit;background:#f5b301;color:#1a1205;box-shadow:inset 0 1px 0 #ffe29a;cursor:pointer;text-decoration:none}`;
const FUENTE_CSS = `@font-face{font-family:"Mona Sans Variable";font-weight:200 900;src:url(/fuentes/mona-sans.woff2) format("woff2")}`;

function paginaClave(error = false) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#090706"><title>Motor Móvil · clave</title><style>${ESTILO_BASE}
body{text-align:center;padding:48px 20px}.tarjeta{max-width:360px;margin:26px auto 0}.marca{justify-content:center}
input{font:600 34px inherit;font-family:inherit;letter-spacing:10px;text-align:center;width:230px;padding:12px;border-radius:16px;border:0;background:rgba(255,240,228,.06);box-shadow:inset 0 0 0 1px rgba(255,236,220,.18);color:#f7f2ec;text-transform:uppercase;outline:0}
input:focus{box-shadow:inset 0 0 0 2px #f5b301}.boton{margin-top:18px}.e{color:#f5b301}</style></head>
<body><div class="marca">${CORONA}Motor Móvil</div><div class="tarjeta"><p class="t2" style="margin-top:0">Escribe la clave de 6 letras que muestra tu computadora.<br><span class="t3">La ves en <b>http://localhost:${PUERTO}/conectar</b> o con <b>bun motor-movil.ts --clave</b>.</span></p>
${error ? '<p class="e">Esa clave no es. Prueba otra vez.</p>' : ""}
<form method="get" action="/"><input name="clave" maxlength="6" autocomplete="off" autofocus aria-label="Clave"><br><button class="boton">Entrar</button></form></div></body></html>`;
}

// Centro de control (solo en esta computadora): QR para conectar el celular + widgets del home en PhoneBox.
function paginaConectar() {
  const ips = ipsLan();
  const urls = WIFI ? ips.map((ip) => `http://${ip}:${PUERTO}/?clave=${CLAVE}`) : [];
  const principal = urls[0];
  const sinClave = (u: string) => u.replace(/\?clave=.*/, "");
  const otras = urls.slice(1).map((u) => `<div class="t3 chico">¿Otra red? <b>${sinClave(u)}</b></div>`).join("");
  const conectar = principal
    ? `<div class="qr" role="img" aria-label="Código QR para abrir Motor Móvil en el celular">${qrSvg(principal, "#f7f2ec", "#090706")}</div>
       <div class="texto"><h1>Tu Motor,<br>en tu celular</h1><p class="t2">Escanea el código con tu celular y listo.</p>
       <ol class="pasos"><li>Conecta el celular a la <b>misma red Wi-Fi</b> que esta computadora.</li>
       <li>Abre la <b>cámara</b> (o Google Lens) y apunta al código.</li><li>Toca el enlace: entras directo, sin escribir nada.</li>
       <li>En Chrome, menú ⋮ → <b>Agregar a la pantalla principal</b>. Queda como una app.</li></ol>
       <div class="t3 chico">¿Tu cámara no lee QR? Escribe <b>${sinClave(principal)}</b> y la clave <b class="clave">${CLAVE}</b>.</div>${otras}</div>`
    : `<div class="texto"><h1>Tu Motor,<br>en tu celular</h1><p class="t2">El Wi-Fi está apagado, así que no hay código para escanear. Para activarlo, en la carpeta de Motor Móvil ejecuta:</p>
       <pre>powershell -ExecutionPolicy Bypass -File instalar.ps1 -Wifi</pre>
       <p class="t3">Por cable USB no necesitas QR: activa la depuración USB, conecta el celular y abre <b>http://localhost:${PUERTO}</b> en su navegador.</p></div>`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#090706"><title>Motor Móvil · centro de control</title><style>${FUENTE_CSS}${ESTILO_BASE}
html,body{min-height:100%}body{padding:22px 24px 40px;box-sizing:border-box;min-height:100vh}.envoltura{max-width:1080px;margin:0 auto}
.barra{display:flex;align-items:center;gap:18px;flex-wrap:wrap}.barra nav{margin-left:auto;display:flex;gap:6px}
.barra nav a{color:rgba(247,242,236,.7);text-decoration:none;font-size:14px;font-weight:500;padding:7px 14px;border-radius:999px}
.barra nav a:hover{color:#f7f2ec;background:rgba(255,240,228,.09);box-shadow:inset 0 0 0 1px rgba(255,236,220,.15)}
section{margin-top:34px}.cuerpo{display:flex;gap:34px;align-items:center;flex-wrap:wrap}
.qr{width:290px;height:290px;padding:14px;background:#f7f2ec;border-radius:24px;box-shadow:0 0 0 1px rgba(255,236,220,.2),0 30px 80px -20px rgba(255,122,61,.45);flex:none}
.qr svg{width:100%;height:100%;display:block}
h1,h2{font-weight:300;letter-spacing:-2.4px;line-height:1;margin:0 0 12px;background:linear-gradient(#fff 8%,#e9e1d9 55%,#bdb2a8);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
h1{font-size:56px}h2{font-size:40px;letter-spacing:-1.6px}.pasos{padding-left:20px;line-height:1.6;color:rgba(247,242,236,.7);margin:14px 0}.pasos b{color:#f7f2ec}
.texto{flex:1;min-width:280px}.chico{font-size:13px;margin-top:4px}.clave{color:#f5b301;letter-spacing:2px}
pre{background:rgba(255,240,228,.06);padding:12px 14px;border-radius:12px;white-space:pre-wrap;font-size:13px}a{color:#f7f2ec}
.cabeza{display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap}.cabeza .t2{max-width:620px;margin:0}
.pill{display:inline-flex;align-items:center;gap:8px;border-radius:999px;padding:6px 13px;font-size:13px;box-shadow:inset 0 0 0 1px rgba(255,236,220,.15)}
.pill i{width:7px;height:7px;border-radius:50%;background:rgba(247,242,236,.4)}.pill.ok i{background:#36d98a;box-shadow:0 0 0 3px rgba(54,217,138,.18)}
.acciones{margin-left:auto;display:flex;gap:8px}.acciones button{border:0;border-radius:999px;padding:8px 14px;font:500 13px inherit;font-family:inherit;color:#f7f2ec;background:rgba(255,240,228,.06);box-shadow:inset 0 0 0 1px rgba(255,236,220,.15);cursor:pointer}
.rejilla{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px;margin-top:18px}
.w{position:relative;padding:16px 16px 14px;border-radius:20px;background:rgba(17,13,11,.94);box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 0 0 1px rgba(255,236,220,.10),0 24px 48px -12px rgba(0,0,0,.6);transition:opacity .2s}
.w.apagado{opacity:.45}.w.warn{box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 0 0 1px rgba(245,179,1,.38),0 24px 48px -12px rgba(0,0,0,.6)}
.w .t{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600}.w .vivo{font-size:11px;font-weight:600;color:#ff7a3d;border-radius:999px;padding:1px 8px;box-shadow:inset 0 0 0 1px rgba(255,122,61,.4)}
.w .v{font-size:40px;font-weight:300;letter-spacing:-1.4px;margin:10px 0 2px;line-height:1;background:linear-gradient(#fff 30%,#d9d0c8);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.w .v small{font-size:15px;letter-spacing:0;font-weight:500}.w .s{font-size:12.5px;color:rgba(247,242,236,.7);min-height:34px}
.w .q{font-size:12px;color:rgba(247,242,236,.56);margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,236,220,.08)}
.w code{font-family:"Geist Mono Variable",ui-monospace,Consolas,monospace;font-size:12px;color:#f7f2ec;background:rgba(255,240,228,.07);padding:2px 7px;border-radius:6px;cursor:copy}
.sw{margin-left:auto;width:42px;height:26px;border-radius:13px;border:0;position:relative;background:rgba(255,236,220,.14);cursor:pointer;flex:none}
.sw:after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#f7f2ec;transition:transform .2s}
.sw.on{background:#f5b301}.sw.on:after{transform:translateX(16px);background:#1a1205}
.combos{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;margin-top:14px}
.paquete{margin:0 0 16px;text-align:left}.paquete>b{font-size:17px}.paquete .acciones{display:flex;gap:10px;flex-wrap:wrap}.paquete .boton{padding:11px 20px;font-size:14.5px}.combos .tarjeta{padding:18px}.combos b{display:block;font-size:15px;margin-bottom:6px}.combos p{margin:0;font-size:13.5px;line-height:1.5}
.pie{margin-top:34px;font-size:13px}button:focus-visible,a:focus-visible{outline:2px solid rgba(245,179,1,.7);outline-offset:2px}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}</style></head>
<body><div class="envoltura">
<div class="barra"><div class="marca">${CORONA}Motor Móvil <span class="t3" style="font-weight:500;font-size:13px">v${VERSION} · by <a href="https://www.skool.com/@daniel-ortiz-7398?g=imperio" target="_blank" rel="noopener">Daniel Ortiz</a></span></div>
<nav><a href="#conectar">Conectar celular</a><a href="#home">Widgets del home</a><a href="/">Ver el panel</a></nav></div>

<section id="conectar"><div class="cuerpo">${conectar}</div></section>

<section id="home"><div class="cabeza"><div><h2>Arma tu home</h2>
<p class="t2">Con <a href="https://ersinkoc.github.io/phonebox/" target="_blank" rel="noopener">PhoneBox</a> pones widgets en la pantalla del celular. Prende los del Motor que quieras: los apagados dejan de enviarse. Lo más rápido es importar las páginas del Motor (abajo); si prefieres armarlo a mano, agrega un widget <b>Pushed value</b> y escribe su clave (toca la clave para copiarla).</p></div>
<div class="acciones"><span id="pb" class="pill"><i></i>buscando PhoneBox…</span><button data-todos="1">Prender todos</button><button data-todos="0">Apagar todos</button></div></div>
<div class="tarjeta paquete"><b>Las páginas del Motor, listas para PhoneBox</b>
<p class="t2">Cinco páginas: <b>Motor</b> (tus widgets del Motor junto al anillo de Claude), <b>Motor · Ahora</b>, <b>Motor · IA</b> (sesiones y límites de PhoneBox), <b>Motor · Salud</b> y <b>BenjaBot</b>.</p>
<ol class="pasos"><li>Descarga el archivo.</li><li>En PhoneBox abre <b>Ajustes › Páginas › Importación</b> y elígelo. Te pregunta por los widgets de HTML: son las pantallas del Motor, acéptalos. Luego elige <b>Cancelar</b> para sumarlas a tus páginas sin borrar las tuyas.</li><li>Toca <b>Guardar</b>.</li></ol>
<div class="acciones"><a class="boton" href="/phonebox-paginas.json" download>Descargar páginas (cable USB)</a>${WIFI ? '<a class="boton" href="/phonebox-paginas.json?wifi" download>Descargar páginas (Wi-Fi)</a>' : ""}</div>
<p class="t3">La versión Wi-Fi trae tu clave dentro: no compartas ese archivo.</p></div>
<div id="rejilla" class="rejilla" aria-live="polite"></div>
<div class="combos">
<div class="tarjeta"><b>Escritorio de desarrollo</b><p class="t2">Ahora con IA, Te necesita y Caché lista arriba; Límite de Claude y Hoy con IA abajo. Suma el reproductor de PhoneBox para ver lo que suena en tu PC.</p></div>
<div class="tarjeta"><b>Solo lo urgente</b><p class="t2">Te necesita en grande y Límite de Claude. Deja el celular en un soporte con la pantalla encendida (se activa en la pestaña Ahora del panel).</p></div>
<div class="tarjeta"><b>Resumen del día</b><p class="t2">Días seguidos, Valor 7 días, Sueño y Guardián. Ideal para mirarlo con el café antes de empezar.</p></div>
</div></section>

<div class="pie t3">El código QR trae tu clave: no lo compartas fuera de casa. Para cambiarla: <b>bun motor-movil.ts --nueva-clave</b>. · 100 % local · nada sale de tu equipo</div></div>
<script>
var rej = document.getElementById("rejilla"), datos = null;
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function pintar(){
  var pb = document.getElementById("pb");
  pb.className = "pill" + (datos.phonebox ? " ok" : "");
  pb.innerHTML = "<i></i>" + (datos.phonebox ? "PhoneBox conectado" : datos.conPhoneBox ? "PhoneBox no está abierto" : "PhoneBox apagado (--sin-phonebox)");
  rej.innerHTML = datos.widgets.map(function(w){
    var v = w.vista || {};
    return '<div class="w' + (w.activo ? "" : " apagado") + (v.level === "warn" && w.activo ? " warn" : "") + '"><div class="t">' + esc(w.nombre) +
      (w.vivo ? '<span class="vivo">en vivo</span>' : "") + '<button class="sw' + (w.activo ? " on" : "") + '" data-clave="' + w.clave +
      '" aria-pressed="' + w.activo + '" aria-label="' + (w.activo ? "Apagar " : "Prender ") + esc(w.nombre) + '"></button></div>' +
      '<div class="v">' + esc(v.value || "—") + (v.unit ? " <small>" + esc(v.unit) + "</small>" : "") + '</div><div class="s">' + esc(v.sub || "sin datos todavía") + "</div>" +
      '<div class="q">' + esc(w.que) + '<br><code title="Copiar clave">' + w.clavePush + "</code></div></div>";
  }).join("");
}
function cargar(){ fetch("/api/widgets",{cache:"no-store"}).then(function(r){return r.json()}).then(function(j){datos=j;pintar()}).catch(function(){}); }
function cambiar(clave, activo){
  fetch("/api/widgets",{method:"POST",headers:{"Content-Type":"application/json","X-Motor":"1"},body:JSON.stringify({clave:clave,activo:activo})}).then(cargar);
}
document.addEventListener("click", function(e){
  var t = e.target;
  if (t.getAttribute("data-clave")) cambiar(t.getAttribute("data-clave"), t.getAttribute("aria-pressed") !== "true");
  else if (t.getAttribute("data-todos")) cambiar("*", t.getAttribute("data-todos") === "1");
  else if (t.tagName === "CODE") { navigator.clipboard && navigator.clipboard.writeText(t.textContent); t.textContent = "¡copiada!"; setTimeout(cargar, 900); }
});
cargar(); setInterval(cargar, 15000);
</script></body></html>`;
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
        // Dentro de un widget de PhoneBox la cookie no viaja (está en un marco): el panel manda la clave en X-Clave.
        const hc = (req.headers.get("x-clave") ?? "").toUpperCase().trim();
        if (c && igual(c, CLAVE)) autorizado = true;
        else if (hc && igual(hc, CLAVE)) autorizado = true;
        else if (/^\/(?:panel\/)?fuentes\/[a-z0-9-]+\.woff2$/.test(url.pathname)) autorizado = true; // fuentes OFL públicas
        else if (q && url.searchParams.has("solo") && igual(q, CLAVE)) autorizado = true;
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
      // Fuentes del panel (Mona Sans y Geist Mono, licencia OFL), solo nombres conocidos.
      const fuente = /^\/(?:panel\/)?fuentes\/([a-z0-9-]+\.woff2)$/.exec(url.pathname);
      if (req.method === "GET" && fuente) {
        const archivo = join(AQUI, "panel", "fuentes", fuente[1]);
        if (!existsSync(archivo)) return new Response("No encontrado", { status: 404 });
        return new Response(Bun.file(archivo), { headers: { "Content-Type": "font/woff2", "Cache-Control": "max-age=604800" } });
      }
      // Página del QR: solo en esta computadora (o el celular por cable), porque muestra la clave.
      if (req.method === "GET" && url.pathname === "/conectar") {
        if (!local) return new Response("Sin permiso", { status: 403 });
        return new Response(paginaConectar(), { headers: { "Content-Type": "text/html; charset=utf-8", ...sinCache } });
      }
      // Páginas del Motor para importarlas en PhoneBox: solo desde esta computadora (la de Wi-Fi trae la clave).
      if (req.method === "GET" && url.pathname === "/phonebox-paginas.json") {
        if (!local) return new Response("Sin permiso", { status: 403 });
        const wifi = url.searchParams.has("wifi");
        return new Response(JSON.stringify(paginasPhoneBox(wifi), null, 2), {
          headers: { "Content-Type": "application/json; charset=utf-8", ...sinCache,
            "Content-Disposition": `attachment; filename="motor-movil-phonebox${wifi ? "-wifi" : ""}.json"` },
        });
      }
      // Widgets del home: solo desde esta computadora.
      if (url.pathname === "/api/widgets") {
        if (!local) return new Response("Sin permiso", { status: 403 });
        if (req.method === "POST" && req.headers.get("x-motor") === "1") {
          let b: any = {};
          try { b = await req.json(); } catch {}
          const claves = CATALOGO_WIDGETS.map((w) => w.clave);
          const lista = b.clave === "*" ? claves : claves.includes(b.clave) ? [b.clave] : [];
          for (const k of lista) {
            if (b.activo) widgetsApagados.delete(k);
            else { widgetsApagados.add(k); await quitarDePhoneBox(k); }
          }
          guardarWidgets();
          if (CON_PHONEBOX) void publicarPhoneBox(await widgetsActuales());
          return Response.json({ ok: lista.length > 0 });
        }
        if (req.method === "GET") {
          const w = await widgetsActuales();
          return Response.json(
            { phonebox: phoneboxVisto, conPhoneBox: CON_PHONEBOX, base: BASE_PB,
              widgets: CATALOGO_WIDGETS.map((c) => ({ ...c, activo: !widgetsApagados.has(c.clave), clavePush: `motor-${c.clave}`, vista: w[c.clave] ?? null })) },
            { headers: sinCache },
          );
        }
      }
      if (req.method === "GET" && url.pathname === "/api/vivo") {
        ultimaVisita = Date.now();
        const d = leerDatos();
        return Response.json({ ahoraMs: Date.now(), vivo: modeloVivo(await leerVivo(), d) }, { headers: sinCache });
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html"))
        return new Response(panelHTML(), { headers: { "Content-Type": "text/html; charset=utf-8", ...sinCache } });

      if (req.method === "GET" && url.pathname === "/manifest.json")
        return Response.json({
          name: "Motor Móvil",
          short_name: "Motor",
          start_url: "/",
          display: "standalone",
          orientation: "any",
          background_color: "#090706",
          theme_color: "#090706",
          icons: [{ src: "/icono.svg", sizes: "any", type: "image/svg+xml" }],
        });
      if (req.method === "GET" && url.pathname === "/icono.svg")
        return new Response(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE29A"/><stop offset=".55" stop-color="#F5B301"/><stop offset="1" stop-color="#C98E00"/></linearGradient></defs><rect width="96" height="96" rx="22" fill="#090706"/><path d="M20 26h7v14h4v-8h6v10h4V20h6v22h4V32h6v8h4V26h7v36H20z" fill="url(#g)"/><rect x="20" y="66" width="56" height="7" rx="2" fill="url(#g)"/></svg>`,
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
            vivo: modeloVivo(await leerVivo(), d),
            hoy: d ? modeloHoy(d) : null,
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
          const destino = b.que === "claude" ? "claude://" : b.que === "motor" ? MOTOR_WEB : b.que === "benjabot" ? CHAT_BENJABOT : b.que === "os" ? OS_IMPERIO : String(b.url ?? "");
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
  console.log(`  Clave Wi-Fi:    ${CLAVE}`);
  console.log(`  QR para entrar: http://localhost:${PUERTO}/conectar  (ábrelo en esta computadora)\n`);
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
    for (const k of CATALOGO_WIDGETS.map((w) => w.clave))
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
    if (CON_PHONEBOX) await publicarPhoneBox(await widgetsActuales());
  };
  await vuelta();
  setInterval(vuelta, 15_000);
  setInterval(reenviarCable, 15_000); // conecta rápido el celular al enchufarlo
}

main();
