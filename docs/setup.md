# SETUP — Entorno de desarrollo (Windows nativo + Docker Desktop)

> **Estado:** Aprobado — guía de instalación del entorno local. **v2 — todo corre nativo en Windows; WSL2 solo existe por debajo como motor de Docker Desktop, nunca lo operas directamente.** Reemplaza la versión anterior (todo dentro de una distro Ubuntu de WSL2).
> Público: tú (José), configurando tu máquina antes de empezar a mandarle tareas a cualquier agente. No es para que el agente lo ejecute — el agente asume que esto ya está listo.

---

## 1. Versiones fijadas (referencia — el detalle y el porqué están en `architecture.md` §1 y §1.3)

| Herramienta | Versión |
|---|---|
| Node.js | 24.x LTS ("Krypton") |
| Gestor de paquetes | pnpm |
| PostgreSQL | 16.x (corre solo dentro de Docker, nunca instalado nativo) |
| Docker Desktop | backend WSL2 (requisito técnico de Docker en Windows, transparente para ti) |

---

## 2. Docker Desktop (con backend WSL2)

Docker en Windows necesita WSL2 para funcionar por dentro — pero con esta configuración, tú **nunca abres una terminal de Ubuntu ni instalas nada ahí**. Docker Desktop se encarga de todo eso solo.

1. Descarga Docker Desktop desde [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/) e instálalo. Si no tienes WSL2 instalado todavía, el instalador te lo pide y lo resuelve automáticamente (o te da un enlace con instrucciones de un solo comando: `wsl --install`, desde PowerShell como administrador, si hace falta hacerlo a mano).
2. Abre Docker Desktop → **Settings → General** → confirma que "Use the WSL 2 based engine" esté activado (viene así por defecto en instalaciones nuevas).
3. **No hace falta** activar ningún switch de "WSL Integration" con una distro específica — eso solo es necesario si vas a correr el comando `docker` *desde dentro* de una terminal Linux, que no es tu caso.
4. Verifica desde **PowerShell** (no CMD antiguo, PowerShell):

```powershell
docker --version
docker compose version
```

Si estos comandos no responden, reinicia Docker Desktop y vuelve a intentar.

---

## 3. Git para Windows

Descarga e instala desde [git-scm.com/download/win](https://git-scm.com/download/win) (opciones por defecto del instalador están bien). Verifica:

```powershell
git --version
```

Configura tu identidad:

```powershell
git config --global user.name "José"
git config --global user.email "tu-correo@ejemplo.com"
```

**Antes de tu primer commit en este proyecto**, configura el manejo de finales de línea — es importante porque el código se edita en Windows pero corre en contenedores Linux en producción (`architecture.md` §8):

```powershell
git config --global core.autocrlf input
```

Y en el proyecto, un `.gitattributes` en la raíz (esto lo puede crear el agente como parte de la primera tarea que involucre git — ver la nota al final de este documento) con:
```
* text=auto eol=lf
```
Esto fuerza que todo quede guardado en el repositorio con LF (Linux), sin importar cómo lo edites en Windows — evita errores crípticos al correr scripts dentro de Docker.

---

## 4. Node.js 24 LTS (vía nvm-windows, no el instalador simple de nodejs.org)

Usa [nvm-windows](https://github.com/coreybutler/nvm-windows) en vez del instalador oficial de Node — así puedes cambiar de versión si algún proyecto futuro lo necesita, igual que `nvm` en Linux/Mac.

1. Descarga e instala `nvm-setup.exe` desde la [página de releases de nvm-windows](https://github.com/coreybutler/nvm-windows/releases).
2. Desde PowerShell:

```powershell
nvm install 24
nvm use 24
node -v
npm -v
```

`node -v` debe mostrar `v24.x.x`.

---

## 5. pnpm (vía corepack, incluido en Node 24)

```powershell
corepack enable
corepack prepare pnpm@latest --activate
pnpm --version
```

---

## 6. Cliente de PostgreSQL — no necesitas instalar nada aparte

El servidor de Postgres corre dentro de un contenedor Docker (`docker-compose.yml`, `backlog.md` T-005) — nunca se instala nativo en Windows. Para conectarte y mirar las tablas, tienes dos opciones:

**Opción A — usar el `psql` que ya viene dentro del contenedor (recomendado, cero instalación):**
```powershell
docker exec -it <nombre_del_contenedor_postgres> psql -U <usuario> -d <nombre_db>
```

**Opción B — instalar el cliente nativo en Windows**, si prefieres tenerlo disponible sin pasar por `docker exec` cada vez: descarga el instalador de PostgreSQL para Windows desde [postgresql.org/download/windows](https://www.postgresql.org/download/windows/) — durante la instalación puedes desmarcar el servidor de base de datos y quedarte solo con las herramientas de línea de comandos.

---

## 7. VS Code

Descarga desde [code.visualstudio.com](https://code.visualstudio.com/download) — versión Windows normal. **No hace falta la extensión Remote-WSL** (a diferencia del setup anterior) — el proyecto vive en el sistema de archivos de Windows, VS Code lo abre directo:

```powershell
code .
```

---

## 8. DBeaver (cliente gráfico de PostgreSQL, opcional)

Descarga desde [dbeaver.io](https://dbeaver.io/download/) e instala en Windows. Conecta con host `localhost`, puerto `5432` (el que exponga el `docker-compose`) — Docker Desktop expone el puerto automáticamente a `localhost` en Windows, sin configuración de red adicional.

---

## 9. (Opcional) Cliente de API — Postman o Insomnia

Para probar endpoints a mano sin depender del frontend. Instalación estándar desde su sitio oficial, cualquiera de los dos sirve.

---

## 10. Cuentas necesarias (no son instalaciones, pero bloquean el backlog si faltan)

| Cuenta | Para qué | Bloquea |
|---|---|---|
| Culqi (modo sandbox/test) | Tarjetas de prueba para pagos | Fase 6 del backlog |
| GitHub (u otro hosting de repos) | Control de versiones remoto — todavía no lo has creado, ver nota abajo | Todo el flujo de trabajo en equipo/backup remoto |

**Nota:** al momento de escribir esto, el proyecto todavía no tiene un repositorio git creado ni subido a ningún lado — todo vive solo en tu PC. Es buen momento para crear el repo remoto (GitHub/GitLab) **antes** de acumular más trabajo sin respaldo, aunque técnicamente no bloquea seguir trabajando localmente mientras tanto.

---

## 11. Prueba final de que todo quedó bien

Desde PowerShell:

```powershell
mkdir test-instalacion; cd test-instalacion
git init
node -e "console.log('Node OK')"
pnpm --version
docker run hello-world
cd ..; rm -r -force test-instalacion
```

Si los cuatro comandos corren sin error, el entorno está listo.

---

## 12. Nota sobre la creación del proyecto (monorepo Vue + NestJS)

Sin cambios respecto a antes: el frontend se crea con `pnpm create vue@latest` y el backend con `nest new` (requiere `pnpm add -g @nestjs/cli` primero) — ambos comandos funcionan igual en PowerShell que en una terminal Linux, no hay diferencia por estar en Windows.

---

## 13. Compartir la app local con alguien externo para pedir feedback (Cloudflare Tunnel)

El comando de instalación cambia respecto a la versión anterior (esa era para Linux). En Windows, la forma más simple es con `winget` (el gestor de paquetes que ya viene en Windows 10/11):

```powershell
winget install --id Cloudflare.cloudflared
```

Luego, para exponer la app:

```powershell
cloudflared tunnel --url http://localhost:5173
```

Te da una URL tipo `https://algo-random.trycloudflare.com` al instante. `Ctrl+C` la apaga.

**Reglas al usarlo (sin cambios):**
- Solo mientras estás activamente pidiendo feedback — no lo dejes corriendo de fondo.
- Si prueban el flujo de pago, siempre con llaves de **sandbox** de Culqi.
- La URL cambia cada vez que reinicias el comando.

---

## 14. Por qué ya no hace falta separar "esto va en Linux, esto en Windows"

A diferencia de la v1 de este documento (todo dentro de una distro Ubuntu de WSL2), con este setup **todo** — Node, git, pnpm, el código, VS Code — corre nativo en Windows. Docker Desktop es la única pieza que depende de WSL2 por debajo, y lo hace de forma completamente transparente: nunca necesitas abrir una terminal Linux ni instalar nada ahí a mano.

**Lo único que sí hay que cuidar activamente por trabajar así** (no es "menos seguro", es una diferencia real de compatibilidad, ver `decisions.md` para el registro de esta decisión):
- **Finales de línea (CRLF vs. LF)** — resuelto con `.gitattributes` + `core.autocrlf` (sección 3).
- **Sensibilidad a mayúsculas en rutas de archivo** — Windows no distingue mayúsculas/minúsculas en nombres de archivo, Linux (donde corren los contenedores Docker de producción, `architecture.md` §8) sí. Un `import` con la mayúscula equivocada puede funcionar en tu máquina y fallar recién en Docker/producción, sin avisar antes. Vale la pena que, de tanto en tanto, le pidas al agente que revise esto explícitamente en el código ya escrito.
