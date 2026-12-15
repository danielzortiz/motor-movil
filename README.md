# 👑 Motor Móvil

**by Daniel Ortiz** · desarrollador IA · México

**Tu Motor Agéntico en tu Android viejo.** Conecta el celular por cable o por Wi-Fi y ve en tu bolsillo tu Guardián, tu Sueño, tu racha, el valor de tu semana, los límites de Claude, Codex y Grok, cómo va tu computadora… y pregúntale todo a **BenjaBot** con la voz.

![Motor Móvil en horizontal](capturas/portada.png)

**[▶ Pruébalo ahora en tu celular (demo con datos de ejemplo)](https://danielzortiz.github.io/motor-movil/panel/?demo)**

> Complemento de la comunidad para el **Motor Agéntico v3** de [Imperio Agéntico](https://www.skool.com/imperio). No es un producto oficial. Hecho en México por [Daniel Ortiz](https://github.com/danielzortiz).

---

## Qué ves en el celular

En vertical:

| 👑 Motor | ⚡ Límites IA | 🖥 Mi PC | 🤖 BenjaBot |
|---|---|---|---|
| ![](capturas/motor.png) | ![](capturas/ia.png) | ![](capturas/pc.png) | ![](capturas/bot.png) |
| Guardián Imperial, días seguidos con IA, valor de 7 días, las mejoras del Sueño, tu actividad y tus proyectos. | Cuánto llevas de tus ventanas de Claude, Codex/ChatGPT y Grok, y cuándo se reinician. | CPU, RAM, disco y red de tu computadora, en vivo. | Le hablas o escribes. Te responde con tus datos y te da dos botones: **Ver aquí** (en el celular) o **Abrir en la computadora**. Lo que no sabe, te lo lleva al chat de OS Agéntico. |

- **Pensado para horizontal:** gira el celular y las tarjetas se acomodan en 2 o 3 columnas, con el menú a la izquierda. Ideal para dejarlo parado junto al monitor. En vertical también funciona.
- **Funciona en celulares viejos:** Android 5 en adelante, con el navegador que traiga (mejor Chrome).
- **Por cable o por Wi-Fi.** Por cable no necesitas internet ni clave.
- **Se instala como app:** en Chrome, menú ⋮ → *Agregar a la pantalla principal*.
- **Privado:** todo queda entre tu PC y tu celular. Solo **lee** los datos de tu Motor; no cambia nada ni lee tus claves.
- **Con [PhoneBox](https://github.com/ersinkoc/phonebox) (opcional):** además manda tus números del Motor a sus widgets y muestra el % oficial de tus límites.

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

Tu agente revisa que tengas el Motor, instala Motor Móvil, lo deja arrancando solo cuando prendes el PC y te dice cómo conectar el celular. Unos 3 minutos.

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

### Opción B · Por Wi-Fi (sin cable)

1. Instálalo con `-Wifi` (o pídeselo a tu agente: *«déjalo también por Wi-Fi»*).
2. El PC y el celular deben estar **en la misma red Wi-Fi**.
3. En el celular abre la dirección que te mostró el instalador, por ejemplo `http://192.168.0.10:8187`, y escribe la **clave de 6 letras**. Para verla otra vez:
   ```powershell
   bun "$env:USERPROFILE\.motor-agentico\movil\app\motor-movil.ts" --clave
   ```
4. Si Windows pregunta por el Firewall, permite **redes privadas**.

> Por Wi-Fi la voz de BenjaBot no funciona (los navegadores solo prestan el micrófono en `localhost` o `https`). Escríbele: responde igual.

---

## BenjaBot

- **Pregúntale con la voz** (🎙) o escribiendo: *«¿cómo va mi Guardián?»*, *«¿cuánto me queda de Claude?»*, *«¿cómo está mi PC?»*, *«abre el Motor»*.
- Te contesta **en voz alta** con tus datos (puedes apagar la voz).
- Cada respuesta trae **👁 Ver aquí** (abre la pantalla en el celular) y **🖥 Abrir en la computadora** (la abre en tu PC).
- **OS Agéntico:** toca *Inicia sesión en OS Agéntico*, entra con tu cuenta de la comunidad y vuelve. Lo que BenjaBot no sabe de tu Motor, te lo lleva al chat de [os.imperioagentico.com](https://os.imperioagentico.com) con la pregunta lista (en el PC te la deja copiada para pegar).

Por seguridad, *Abrir en la computadora* solo abre tu Motor (`localhost:8081`), OS Agéntico y la comunidad en Skool. Nada más.

---

## Con PhoneBox (opcional)

[PhoneBox](https://ersinkoc.github.io/phonebox/) convierte el celular en un tablero fijo con widgets. Si lo tienes abierto en el PC, Motor Móvil le manda 7 valores (`motor-guardian`, `motor-sueno`, `motor-racha`, `motor-valor`, `motor-actividad`, `motor-memoria`, `motor-estado`) para que los pongas con el widget **Pushed value**, y lee el **% oficial** de tus límites de IA (widget *AI quotas*). Instálalo desde su página oficial; Motor Móvil lo detecta solo.

---

## Preguntas rápidas

**¿Necesito tener el PC prendido?** Sí. El celular muestra lo que tu PC le sirve.
**¿Sirve con un iPhone?** Por Wi-Fi sí (escribiendo). Por cable, no.
**¿Se actualiza solo?** Sí: cada 20 segundos (Mi PC cada 5) y relee tu Motor cada 10 minutos.
**¿Cómo lo quito?** `powershell -ExecutionPolicy Bypass -File quitar.ps1`. Tu Motor queda igual.
**No abre en el celular.** Revisa que el PC muestre algo en `http://localhost:8187`. Por cable: depuración USB activa y `adb devices` lista tu celular. Por Wi-Fi: misma red y Firewall en *redes privadas*.

---

## Para desarrolladores

Un solo archivo, sin dependencias: [`motor-movil.ts`](motor-movil.ts) (Bun) sirve [`panel/index.html`](panel/index.html) (HTML + ES5, sin frameworks, para que corra en navegadores viejos).

| Ruta | Qué hace |
|---|---|
| `GET /api/datos` | Motor, límites de IA, PC y estado de la conexión (JSON) |
| `POST /api/abrir` | Abre en el PC el Motor, BenjaBot u OS Agéntico (exige la cabecera `X-Motor: 1`) |
| `POST /api/releer` | Pide al Motor una lectura nueva (`bun run aggregate`) |

Seguridad: escucha solo en `127.0.0.1` salvo con `--wifi`; desde fuera pide la clave (cookie `HttpOnly`, `SameSite=Strict`); rechaza un `Host` ajeno (anti DNS-rebinding); las acciones exigen una cabecera propia y una lista fija de destinos.

Opciones: `--wifi`, `--puerto 8187`, `--motor "<carpeta>"`, `--sin-phonebox`, `--leer-cada 10`, `--probar`, `--clave`, `--nueva-clave`, `--limpiar`.

¿Ideas o mejoras? Abre un *issue* o un *pull request*: está hecho para que la comunidad lo lleve más lejos.

---

## Créditos

- **[Daniel Ortiz](https://github.com/danielzortiz)** (Daniel Zárate Ortiz), desarrollador IA y miembro de [Imperio Agéntico](https://www.skool.com/imperio), desde México.
- El **Motor Agéntico** es de Imperio Agéntico (Benjamin Cordero y equipo). Motor Móvil no incluye ni redistribuye su código: solo lee los datos que tu Motor ya genera en tu computadora.
- **[PhoneBox](https://github.com/ersinkoc/phonebox)** es de Ersin Koç (MIT).
- BenjaBot y OS Agéntico pertenecen a Imperio Agéntico; aquí solo se enlazan.

Licencia [MIT](LICENSE).
