# 👑 Motor Móvil

**by [Daniel Ortiz](https://www.skool.com/@daniel-ortiz-7398?g=imperio)** · desarrollador IA · México

**Tu Motor Agéntico en tu Android viejo, dentro de [PhoneBox](https://ersinkoc.github.io/phonebox/).** PhoneBox convierte el celular en un panel de escritorio con 163 widgets y páginas que pasas deslizando; Motor Móvil le suma las páginas y los widgets del Motor. También funciona solo, sin PhoneBox: escanea un QR y el celular se vuelve el control remoto del Motor que tienes abierto en la computadora: qué sesiones de IA están trabajando y cuál te necesita (con aviso y vibración), cuánto llevas hoy, tus límites de Claude, Codex y Grok, tu Guardián, tu Sueño, tu PC… y **BenjaBot** para preguntarle con la voz o dictarle algo a Claude. Con el mismo diseño del Motor.

![Motor Móvil en horizontal](capturas/portada.png)

**[▶ Pruébalo ahora en tu celular (demo con datos de ejemplo)](https://danielzortiz.github.io/motor-movil/panel/?demo)**

> Complemento de la comunidad para el **Motor Agéntico v3** de [Imperio Agéntico](https://www.skool.com/imperio). No es un producto oficial. Hecho en México por [Daniel Ortiz](https://github.com/danielzortiz).

---

## Motor Móvil sobre PhoneBox (recomendado)

Usas el **PhoneBox oficial** tal cual (sus widgets, su editor de páginas, sus actualizaciones) y le agregas **cinco páginas del Motor**:

| Página | Qué trae |
|---|---|
| 🚀 **Motor** | Ahora con IA, Te necesita, Caché lista, el anillo de tu sesión de Claude, Hoy con IA, Días seguidos, Valor 7 días, Guardián y Sueño |
| 📡 **Motor · Ahora** | La pantalla *Ahora* de Motor Móvil completa: sesiones en vivo con avisos |
| 🤖 **Motor · IA** | Las sesiones de IA y los límites oficiales de PhoneBox, más lo que llevas hoy por modelo |
| 🛡️ **Motor · Salud** | Guardián, mejoras del Sueño, memoria por revisar y estado del Motor |
| 💬 **BenjaBot** | BenjaBot dentro de PhoneBox: pregúntale con la voz o díctale a Claude |

Cómo armarlo:

1. Instala Motor Móvil (abajo) y [PhoneBox](https://ersinkoc.github.io/phonebox/) desde su página oficial. Motor Móvil detecta PhoneBox solo y le manda tus datos.
2. En el **centro de control** (`http://localhost:8187/conectar`) toca **Descargar páginas** (hay versión para cable USB y para Wi-Fi). También está en este repo: [`phonebox/motor-movil-paginas.json`](phonebox/motor-movil-paginas.json) (cable USB).
3. En PhoneBox abre **Ajustes › Páginas › Importación** y elige el archivo. Acepta los widgets de HTML (son las pantallas del Motor) y elige **Cancelar** cuando pregunte si reemplazas tus páginas, para sumarlas a las tuyas. Toca **Guardar**.

Después las mueves, cambias de tamaño o mezclas con cualquier widget de PhoneBox en su editor, como cualquier otra página. Funciona por cable USB o por Wi-Fi; desde fuera de casa, con Tailscale (PhoneBox no usa la nube).

## Qué ves en el celular

En vertical:

| 📡 Ahora | 👑 Motor | ⚡ Límites IA | 🖥 Mi PC | 🤖 BenjaBot |
|---|---|---|---|---|
| ![](capturas/ahora.png) | ![](capturas/motor.png) | ![](capturas/ia.png) | ![](capturas/pc.png) | ![](capturas/bot.png) |
| Tus sesiones en vivo: cuál trabaja, cuál **te necesita** (permiso, pregunta, límite) y cuál terminó. Minutos de **caché lista** para responder más barato, lo que llevas **hoy** por modelo, y avisos con vibración. | Guardián Imperial, días seguidos con IA, valor de 7 días, las mejoras del Sueño, tu actividad y tus proyectos. | Cuánto llevas de tus ventanas de Claude, Codex/ChatGPT y Grok, y cuándo se reinician. | CPU, RAM, disco y red de tu computadora, en vivo. | Le hablas o escribes y te responde con tus datos. **Díctale a Claude** y te lo deja listo aquí o en tu PC. |

- **Desliza para cambiar de pantalla**, como en PhoneBox (o toca el menú). Cada pantalla también se abre sola dentro de un widget de PhoneBox (`?solo&tab=ahora`).
- **Pensado para horizontal:** gira el celular y las tarjetas se acomodan en 2 o 3 columnas; el menú se vuelve una tira de íconos arriba para dejar todo el ancho a tus datos. Ideal para dejarlo parado junto al monitor. En vertical también funciona.
- **Funciona en celulares viejos:** Android 5 en adelante, con el navegador que traiga (mejor Chrome).
- **Por cable o por Wi-Fi.** Por cable no necesitas internet ni clave.
- **Se instala como app:** en Chrome, menú ⋮ → *Agregar a la pantalla principal*.
- **Privado:** todo queda entre tu PC y tu celular. Solo **lee** los datos de tu Motor; no cambia nada ni lee tus claves.
- **Avisos:** vibra y suena cuando una sesión termina o te necesita. Puedes dejar la pantalla siempre encendida (ideal en un soporte junto al monitor).
- **Centro de control en tu PC** (`http://localhost:8187/conectar`): el QR para entrar y los widgets de tu home.
- **Dentro de [PhoneBox](https://github.com/ersinkoc/phonebox):** 5 páginas listas para importar y 12 widgets del Motor que prendes o apagas con un clic.

---

## Antes de empezar (si partes desde cero)

Necesitas 4 cosas. Si ya tienes el Motor funcionando, salta al paso 5.

1. **Ser miembro de Imperio Agéntico.** El Motor Agéntico es el beneficio de la membresía: [skool.com/imperio](https://www.skool.com/imperio).
2. **Claude de escritorio (pestaña Code) o Codex** en tu computadora: [claude.ai/download](https://claude.ai/download). Si nunca lo usaste, en el Classroom de la comunidad están los cursos de Claude Code y Codex desde cero.
3. **El Motor Agéntico v3 instalado.** Sigue la lección [Instala tu Motor Agéntico v3](https://www.skool.com/imperio/classroom/96771ee0) (descargas el ZIP, arrastras `INSTALAR.md` a Claude y escribes *instalalo*). Comprueba que abre en `http://localhost:8081`.
4. **Un celular Android** (sirve el viejo del cajón) y, si lo quieres por cable, **su cable USB de datos**.

> El Motor ya trae **Bun**, que es lo que hace correr Motor Móvil. No tienes que instalar nada más.

---

## Instalación fácil (tu agente lo hace por ti)

5. Descarga este proyecto: botón verde **Code → Download ZIP** ([descarga directa](https://github.com/danielzortiz/motor-movil/archive/refs/heads/main.zip)) y descomprímelo.
6. Abre Claude de escritorio (pestaña **Code**) o Codex.
7. **Arrastra el archivo `INSTALAR.md`** de la carpeta al chat y escribe: **instalalo**

Tu agente revisa que tengas el Motor, instala Motor Móvil, lo deja arrancando solo cuando prendes el PC y te abre el **centro de control con el QR** para conectar el celular. Unos 3 minutos.

<details>
<summary><b>Prefiero hacerlo yo (3 comandos)</b></summary>

En PowerShell, dentro de la carpeta descomprimida:

```powershell
powershell -ExecutionPolicy Bypass -File instalar.ps1
```

Para usarlo también por Wi-Fi (con clave):

```powershell
powershell -ExecutionPolicy Bypass -File instalar.ps1 -Wifi
```

Si tu Motor está en otra carpeta: agrega `-Motor "C:\ruta\a\Motor Agentico"`.
En Mac o Linux: `bun motor-movil.ts` (y `--wifi` si quieres).
</details>

---

## Conecta tu celular

### Opción A · Por cable USB (recomendada: funciona la voz y no pide clave)

1. **Activa las opciones de desarrollador** en el celular: *Ajustes → Acerca del teléfono →* toca **7 veces** *Número de compilación*.
2. **Activa la depuración USB:** *Ajustes → Opciones de desarrollador → Depuración USB*.
3. **Instala adb en el PC** (una sola vez). En PowerShell:
   ```powershell
   winget install Google.PlatformTools
   ```
   (Si usas PhoneBox, ya lo trae.)
4. **Conecta el cable** y en el celular acepta *¿Permitir depuración USB?* → **Permitir siempre**.
5. En el celular abre Chrome en **`http://localhost:8187`**

Motor Móvil enlaza el celular solo cada vez que lo conectas (cada 15 segundos revisa). Si no abre, desconecta y vuelve a conectar el cable.

### Opción B · Por Wi-Fi con QR (sin cable, la más fácil)

1. Instálalo con `-Wifi` (o pídeselo a tu agente: *«déjalo también por Wi-Fi»*).
2. El PC y el celular deben estar **en la misma red Wi-Fi**.
3. En el PC abre **`http://localhost:8187/conectar`** (el instalador te la abre sola) y **escanea el QR** con la cámara del celular. Entras directo, sin escribir la clave.
4. ¿Tu cámara no lee QR? La misma página te muestra la dirección (por ejemplo `http://192.168.0.10:8187`) y la **clave de 6 letras**.
5. Si Windows pregunta por el Firewall, permite **redes privadas**.

> Por Wi-Fi la voz de BenjaBot no funciona (los navegadores solo prestan el micrófono en `localhost` o `https`). Escríbele: responde igual.

---

## BenjaBot

- **Pregúntale con la voz** (🎙) o escribiendo: *«¿qué sesiones me esperan?»*, *«¿cuánto llevo hoy?»*, *«¿cómo va mi Guardián?»*, *«¿cuánto me queda de Claude?»*, *«abre el Motor»*.
- **Díctale a Claude:** toca *Díctale a Claude* (o empieza con *«dile a Claude…»*). Te da dos botones: **Abrir Claude aquí** (claude.ai en el celular, con tu texto puesto) o **Mandar a Claude en la PC** (lo copia en tu computadora y abre la app de Claude: solo pegas con Ctrl+V).
- Te contesta **en voz alta** con tus datos (puedes apagar la voz).
- Cada respuesta trae **👁 Ver aquí** (abre la pantalla en el celular) y **🖥 Abrir en la computadora** (la abre en tu PC).
- **OS Agéntico:** toca *Inicia sesión en OS Agéntico*, entra con tu cuenta de la comunidad y vuelve. Lo que BenjaBot no sabe de tu Motor, te lo lleva al chat de [os.imperioagentico.com](https://os.imperioagentico.com) con la pregunta lista (en el PC te la deja copiada para pegar).

Por seguridad, *Abrir en la computadora* solo abre tu Motor (`localhost:8081`), la app de Claude, OS Agéntico y la comunidad en Skool. Nada más.

---

## Los widgets del Motor en PhoneBox

Las páginas importadas ya los traen. Si prefieres armar tu página a mano, en PhoneBox agrega un widget **Pushed value** y escribe su clave. En el **centro de control** (`http://localhost:8187/conectar`) ves cada widget con su valor real y lo **prendes o apagas** con un clic.

| Widget | Clave | Qué muestra |
|---|---|---|
| Ahora con IA 🔴 | `motor-ahora` | Sesiones trabajando y cuáles te esperan |
| Te necesita 🔴 | `motor-te-necesita` | Sesiones que piden permiso, preguntan o chocaron con el límite |
| Caché lista 🔴 | `motor-cache` | Minutos para responder y aprovechar la caché |
| Hoy con IA | `motor-hoy` | Lo que llevas hoy si pagaras por uso, por modelo |
| Límite de Claude | `motor-claude` | Cuánto usaste de tu ventana de Claude |
| Guardián | `motor-guardian` | Puntaje de seguridad y lo que hay que revisar |
| Sueño | `motor-sueno` | Las mejoras del Sueño de hoy |
| Días seguidos | `motor-racha` | Tu racha con IA |
| Valor 7 días | `motor-valor` | El valor que le sacaste a tu plan |
| Actividad | `motor-actividad` | Sesiones, turnos y últimos proyectos |
| Memoria | `motor-memoria` | Notas de memoria por revisar |
| Estado del Motor | `motor-estado` | Cuándo leyó tus datos y a qué hora sueña |

🔴 = en vivo (se actualiza cada 15 segundos, solo cuando cambia). Combínalos con los widgets propios de PhoneBox, como el **reproductor de lo que suena en tu PC** o *AI quotas* (el % oficial de tus límites, que Motor Móvil también lee). Instala PhoneBox desde su página oficial; Motor Móvil lo detecta solo.

---

## Preguntas rápidas

**¿Necesito tener el PC prendido?** Sí. El celular muestra lo que tu PC le sirve.
**¿Sirve con un iPhone?** Por Wi-Fi sí (escribiendo). Por cable, no.
**¿Se actualiza solo?** Sí: las sesiones en vivo cada 6 segundos, el resto cada 20 (Mi PC cada 5), y relee tu Motor cada 10 minutos.
**¿Necesito el Motor abierto?** Para la pestaña *Ahora* sí (lee su canal en vivo). Lo demás funciona aunque esté cerrado.
**¿Cómo lo quito?** `powershell -ExecutionPolicy Bypass -File quitar.ps1`. Tu Motor queda igual.
**No abre en el celular.** Revisa que el PC muestre algo en `http://localhost:8187`. Por cable: depuración USB activa y `adb devices` lista tu celular. Por Wi-Fi: misma red y Firewall en *redes privadas*.

---

## Para desarrolladores

Un solo archivo, sin dependencias: [`motor-movil.ts`](motor-movil.ts) (Bun) sirve [`panel/index.html`](panel/index.html) (HTML + ES5, sin frameworks, para que corra en navegadores viejos). El QR se genera ahí mismo, sin librerías.

| Ruta | Qué hace |
|---|---|
| `GET /api/datos` | Motor, sesiones en vivo, hoy, límites de IA, PC y estado de la conexión (JSON) |
| `GET /api/vivo` | Solo las sesiones en vivo (lee `/__live_sessions` del Motor, sin token, solo lectura) |
| `GET /conectar` | Centro de control con el QR y los widgets (solo desde el PC) |
| `GET`/`POST /api/widgets` | Lista y prende/apaga los widgets de PhoneBox (solo desde el PC) |
| `GET /phonebox-paginas.json` | Las 5 páginas del Motor para importarlas en PhoneBox (`?wifi` para la versión con tu IP y clave; solo desde el PC) |
| `GET /?solo&tab=<pantalla>` | Una sola pantalla, sin menú, para meterla en un widget *Custom HTML* de PhoneBox |
| `POST /api/abrir` | Abre en el PC el Motor, la app de Claude, BenjaBot u OS Agéntico (exige la cabecera `X-Motor: 1`) |
| `POST /api/releer` | Pide al Motor una lectura nueva (`bun run aggregate`) |

Seguridad: escucha solo en `127.0.0.1` salvo con `--wifi`; desde fuera pide la clave (cookie `HttpOnly`, `SameSite=Strict`, o la cabecera `X-Clave` dentro de un widget de PhoneBox); rechaza un `Host` ajeno (anti DNS-rebinding); las acciones exigen una cabecera propia y una lista fija de destinos.

Opciones: `--wifi`, `--puerto 8187`, `--motor "<carpeta>"`, `--sin-phonebox`, `--leer-cada 10`, `--probar`, `--clave`, `--nueva-clave`, `--limpiar`.

¿Ideas o mejoras? Abre un *issue* o un *pull request*: está hecho para que la comunidad lo lleve más lejos.

---

## Créditos

- **[Daniel Ortiz](https://github.com/danielzortiz)** (Daniel Zárate Ortiz), desarrollador IA y miembro de [Imperio Agéntico](https://www.skool.com/imperio), desde México.
- El **Motor Agéntico** es de Imperio Agéntico (Benjamin Cordero y equipo). Motor Móvil no incluye ni redistribuye su código: solo lee los datos que tu Motor ya genera en tu computadora.
- **[PhoneBox](https://github.com/ersinkoc/phonebox)** es de Ersin Koç (MIT).
- Tipografías **Mona Sans** (GitHub) y **Geist Mono** (Vercel), licencia SIL OFL 1.1 (en [`panel/fuentes`](panel/fuentes)), las mismas del Motor.
- BenjaBot y OS Agéntico pertenecen a Imperio Agéntico; aquí solo se enlazan.

Licencia [MIT](LICENSE).
