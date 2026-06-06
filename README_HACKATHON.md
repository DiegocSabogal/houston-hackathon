# 🚀 Houston AI — Hackathon 2026

> Plataforma web de agentes de inteligencia artificial, disponible en la nube sin instalación del lado del usuario.

🌐 **Live demo:** [houston-hackathon-app.vercel.app](https://houston-hackathon-app.vercel.app)

---

## 🔥 El Problema

Las herramientas de agentes IA actuales tienen una barrera enorme de adopción:

- El usuario debe **instalar software** localmente (CLIs, dependencias, binarios)
- Requieren **configuración técnica** — claves de API, variables de entorno, terminales
- Solo funcionan en la máquina donde están instalados — **no son accesibles desde cualquier lugar**
- Los equipos y clientes no técnicos **quedan excluidos**

**¿Cómo le das acceso a un agente poderoso a cualquier persona, desde cualquier dispositivo, sin instalar nada?**

---

## 💡 La Solución

Houston AI corre el motor del agente en una **VPS (servidor en la nube)**, siempre encendido, y lo expone mediante una **interfaz web con HTTPS**. El usuario solo necesita un navegador y un link.

```
Usuario (browser) ──HTTPS──▶ Vercel CDN ──▶ Cloudflare Tunnel ──▶ VPS Engine (Docker)
                                                                          │
                                                                   Claude / OpenAI
                                                                   Composio Tools
```

---

## 🛠️ Stack Tecnológico

### Frontend (creado en este hackathon)
| Tecnología | Uso |
|---|---|
| **React 19** | UI framework |
| **TypeScript** | Tipado estático |
| **Vite 6** | Build tool |
| **Tailwind CSS 4** | Estilos |
| **TanStack Query** | Estado servidor / cache |
| **Lucide React** | Íconos |
| **@houston-ai/engine-client** | Cliente TypeScript del engine |

### Backend (VPS)
| Tecnología | Uso |
|---|---|
| **Houston Engine** (Rust/Axum) | Motor de agentes |
| **Docker + docker-compose** | Contenedor del engine |
| **Cloudflare Tunnel** | HTTPS público sin abrir puertos |
| **Claude (Anthropic)** | LLM principal del agente |
| **Composio** | Integraciones con apps externas |

### Infraestructura
| Servicio | Rol |
|---|---|
| **Vercel** | Hosting del frontend (CDN global, HTTPS automático) |
| **RackNerd VPS** | Servidor Linux 24/7 con el engine |
| **GitHub** | Control de versiones |

### Desarrollado con
| Herramienta | Uso |
|---|---|
| **Claude Code (Anthropic)** | IDE de IA — toda la implementación del frontend fue desarrollada aquí |

---

## 📁 Archivos Creados en el Hackathon

Todo el directorio `web/` fue construido desde cero durante el hackathon:

```
web/
├── index.html
├── vite.config.ts
├── tsconfig.json
├── package.json
└── src/
    ├── main.tsx                          # Entrypoint React
    ├── index.css                         # Estilos globales Tailwind
    ├── App.tsx                           # Boot + conexión al engine
    ├── lib/
    │   └── engine.ts                     # Cliente singleton del engine (HTTP + WebSocket)
    └── components/
        ├── shell.tsx                     # Layout principal + sidebar de agentes
        ├── agent-panel.tsx               # Panel con tabs por agente
        ├── chat-tab.tsx                  # Chat en tiempo real con el agente
        ├── instructions-tab.tsx          # Editor de CLAUDE.md del agente
        ├── skills-tab.tsx          ★ NEW # Gestión de skills + browser comunidad
        ├── integrations-tab.tsx    ★ NEW # Galería de integraciones Composio
        └── settings-tab.tsx              # Conexión de proveedores AI (Claude/OpenAI/Gemini)
```

### Componentes destacados

#### `skills-tab.tsx` — Skills del Agente
Módulo completo para gestionar capacidades reutilizables del agente:
- Lista de skills instalados con edición y eliminación
- Editor de código con template por defecto
- Browser de skills de la comunidad con búsqueda e instalación

#### `integrations-tab.tsx` — Integraciones Composio
Galería de más de 1000 aplicaciones conectables:
- Preview de apps featured sin necesidad de login
- Banner de autenticación no bloqueante
- Secciones de apps conectadas vs disponibles
- Búsqueda y filtro por categoría

#### `chat-tab.tsx` — Chat en Tiempo Real
Interfaz de conversación con el agente:
- Mensajes via WebSocket en tiempo real
- Soporte para `assistant_text`, `tool_call`, `tool_result`
- Deduplicación de mensajes streamed
- Creación de chats con nombre personalizado

#### `settings-tab.tsx` — Proveedores AI
Conexión de modelos de lenguaje:
- Claude: OAuth de dos pasos (abrir URL → pegar código)
- OpenAI: Device auth flow con código visual
- Gemini: API key directa

---

## ⚙️ Configuración en la VPS

### Variables de entorno (`/opt/houston/always-on/.env`)
```env
HOUSTON_ENGINE_TOKEN=<token>
ANTHROPIC_API_KEY=<key>
OPENAI_API_KEY=<key>
```

### docker-compose.yml — environment section
```yaml
services:
  engine:
    environment:
      HOUSTON_ENGINE_TOKEN: "${HOUSTON_ENGINE_TOKEN}"
      ANTHROPIC_API_KEY: "${ANTHROPIC_API_KEY}"
      OPENAI_API_KEY: "${OPENAI_API_KEY}"
```

### Cloudflare Tunnel como servicio systemd
```bash
# /etc/systemd/system/cloudflared.service
ExecStart=/usr/local/bin/cloudflared tunnel --url http://localhost:7777
Restart=always
```

---

## 🚀 Deploy

### Frontend → Vercel
```
Repo: github.com/DiegocSabogal/houston-hackathon
Root Directory: web
Framework: Vite

Env vars:
  VITE_ENGINE_URL   = https://<tunnel>.trycloudflare.com
  VITE_ENGINE_TOKEN = <houston_engine_token>
```

### Backend → VPS
```bash
cd /opt/houston/always-on
docker compose up -d
systemctl start cloudflared
```

---

## 🔄 Flujo completo de una tarea

```
1. Usuario abre la URL de Vercel en su browser
2. Frontend conecta al engine via HTTPS + WebSocket (Cloudflare Tunnel)
3. Usuario selecciona un agente y abre el Chat
4. Escribe una instrucción: "Envíame un resumen del día por Gmail"
5. El engine ejecuta Claude con el contexto del agente
6. Claude usa Composio para llamar a GMAIL_SEND_EMAIL
7. El correo llega. El usuario ve el resultado en el chat.
```

---

## 📊 Lo que se resolvió

| Problema | Solución implementada |
|---|---|
| Engine en HTTP, Vercel en HTTPS | Cloudflare Tunnel (HTTPS + WSS automático) |
| API keys no llegaban al container | Sección `environment:` explícita en docker-compose |
| Mensajes duplicados en chat | `dedupeMessages()` + `final_result` siempre null |
| Composio MCP URL fallando | Usar `composio execute` directo via bash |
| Claude OAuth en servidor headless | Flujo de dos pasos: URL → código → stdin del CLI |

---

## 👤 Desarrollado por

**Diego Sabogal** — [@DiegocSabogal](https://github.com/DiegocSabogal)

Hackathon 2026 · Desarrollado con [Claude Code](https://claude.ai/code) de Anthropic
