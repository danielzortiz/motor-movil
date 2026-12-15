# Instala Motor Móvil · manual para tu agente

> **Tú (humano):** arrastra este archivo a Claude de escritorio (pestaña Code) o a Codex y escribe **instalalo**. El resto lo hace tu agente. Si no tienes el Motor Agéntico v3, el agente te dirá cómo conseguirlo.

---

## Para el agente

Instala **Motor Móvil**: un complemento que sirve el Motor Agéntico v3 del usuario en su celular Android (por cable USB o por Wi-Fi). Habla al usuario en español simple, sin jerga, y avísale en una línea qué haces en cada paso.

**Reglas**
- No leas `.env`, credenciales, tokens ni claves. No modifiques el código del Motor ni `~/.claude/settings.json`.
- No descargues ni ejecutes instaladores de terceros por tu cuenta (PhoneBox, adb): dale al usuario el comando y que lo corra él.
- No toques ajustes del celular: dale los pasos al usuario.
- Los comandos largos con timeout de 600000 ms.

### Paso 1 · ¿Tiene el Motor?
Busca la carpeta del Motor: la línea `cd /d "..."` de `%USERPROFILE%\.motor-agentico\dream-task.cmd`, o `~/Motor Agentico`, o `~/Documents/Motor Agentico`. Debe tener un `package.json` con `"name": "motor-agentico"` y `src/data/live-data.json`.

Si **no** está, para y dile al usuario:
> «Para Motor Móvil primero necesitas el Motor Agéntico v3. Es el beneficio de la membresía de Imperio Agéntico (https://www.skool.com/imperio). Instálalo con la lección *Instala tu Motor Agéntico v3* (https://www.skool.com/imperio/classroom/96771ee0) y después vuelve a arrastrarme este archivo.»

### Paso 2 · ¿Tiene Bun?
`%USERPROFILE%\.bun\bin\bun.exe` o `bun` en el PATH (el Motor ya lo instala). Si no está, dile que instale el Motor primero.

### Paso 3 · Pregunta cómo conectará el celular
Una sola pregunta: **¿por Wi-Fi con QR, por cable USB o ambos?** (Recomienda **ambos**: Wi-Fi se conecta escaneando un QR; el cable hace funcionar la voz de BenjaBot.)

### Paso 4 · Instala
Desde la carpeta de este archivo:
- Windows, solo cable: `powershell -ExecutionPolicy Bypass -File instalar.ps1`
- Windows, con Wi-Fi: `powershell -ExecutionPolicy Bypass -File instalar.ps1 -Wifi`
- Si el Motor está en otra carpeta, agrega `-Motor "<carpeta>"`.
- Mac/Linux: `bun motor-movil.ts --probar` para comprobar y luego déjalo corriendo en segundo plano con `bun motor-movil.ts` (y `--wifi`).

Debe terminar en **MOTOR MOVIL INSTALADO Y CORRIENDO**. Si el puerto 8187 está ocupado, reinstala con `-Puerto 8188`.

Comprueba: `Invoke-RestMethod http://127.0.0.1:8187/api/datos` debe traer `motor.guardian.puntaje`.

### Paso 5 · Conecta el celular (pasos para el usuario)
**Cable:**
1. Celular: *Ajustes → Acerca del teléfono →* tocar 7 veces *Número de compilación*.
2. *Ajustes → Opciones de desarrollador → Depuración USB* activada.
3. Si `adb` no está (`where adb` falla), que el usuario corra: `winget install Google.PlatformTools` y luego reinicie Motor Móvil (cerrar sesión de Windows o volver a correr `instalar.ps1`).
4. Conectar el cable y aceptar *Permitir siempre* en el celular.
5. En el celular, Chrome → `http://localhost:8187`.
Verifica con `adb devices` que aparece como `device`.

**Wi-Fi:** misma red; en el PC abre `http://localhost:8187/conectar` (el instalador ya la abrió) y que el usuario **escanee el QR** con la cámara del celular. Esa página es también su centro de control: ahí prende o apaga los widgets de PhoneBox. Si Windows pregunta por el Firewall: permitir en redes privadas.

Sugiere: en Chrome, menú ⋮ → *Agregar a la pantalla principal* para tenerlo como app.

### Paso 6 · Cierra
Resume en 3 líneas: dirección para el celular, que arranca solo al prender el PC, y que BenjaBot responde con voz por cable. Para quitarlo: `quitar.ps1`.

### Paso 7 · PhoneBox (recomendado)
Motor Móvil se ve mejor dentro de PhoneBox. Pregunta si lo quiere; si dice que sí:
1. Que instale PhoneBox desde https://ersinkoc.github.io/phonebox/ (el comando de su página lo corre el usuario, no tú). Motor Móvil lo detecta solo y le publica los valores `motor-*`.
2. Que abra `http://localhost:8187/conectar` y toque **Descargar páginas** (cable USB o Wi-Fi, según cómo conecta el celular).
3. En PhoneBox: **Ajustes › Páginas › Importación**, elegir el archivo, aceptar los widgets de HTML, **Cancelar** en la pregunta de reemplazar (así suma las páginas) y **Guardar**.
Son 5 páginas: Motor, Motor · Ahora, Motor · IA, Motor · Salud y BenjaBot. El archivo de Wi-Fi trae la clave: que no lo comparta.
