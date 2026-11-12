# Documentación Técnica y Funcional: Asistente IA a Medida

## 1. Descripción General del Proyecto
Este proyecto consiste en el desarrollo a medida de una aplicación web tipo **chatbot con Inteligencia Artificial**, construida íntegramente con tecnologías web estándar (**HTML5, CSS3 y JavaScript puro**), sin utilizar herramientas de arrastrar y soltar ni widgets prefabricados (como Dialogflow).

El sistema permite que un usuario escriba preguntas en una interfaz gráfica propia, envíe las peticiones de forma asíncrona mediante la API nativa `fetch()` hacia la **API REST de Google Gemini**, mantenga el contexto de la conversación multi-turno y visualice las respuestas generadas directamente en pantalla.

**Visualización del proyecto en línea (Vercel):** `https://diossmervillamizarproyecto.vercel.app/`

---

## 2. Estructura de Archivos del Proyecto

| Archivo | Función principal |
| :--- | :--- |
| `index.html` | Define la estructura semántica de la interfaz (encabezado, panel de clave, contenedor de conversación, botones rápidos y formulario de entrada). |
| `styles.css` | Implementa el diseño visual personalizado: paleta de colores en tema oscuro, disposición Flexbox, burbujas diferenciadas, animaciones y adaptabilidad móvil. |
| `app.js` | Contiene toda la lógica de negocio: manejo de eventos del DOM, gestión de la API Key, historial de conversación, peticiones asíncronas con `fetch()`, respaldo automático entre modelos y renderizado seguro. |
| `README.md` | Guía rápida de instalación y ejecución local del proyecto. |

---

## 3. Desarrollo por Pasos (Cumplimiento de Requisitos)

### Paso 1: Diseño de la Interfaz (HTML y CSS)
En `index.html` se construyó una estructura limpia dentro de una tarjeta principal (`<main class="chat-card">`) que incluye:
- **Encabezado (`.chat-header`)**: Muestra el ícono SVG propio, el título *"Asistente IA Personalizado"*, un indicador visual de estado (`#status-dot` y `#status-text`) y dos botones de control: **API Key** (`#toggle-key-btn`) y **Limpiar** (`#clear-btn`).
- **Panel configurable de clave (`#api-key-panel`)**: Sección desplegable opcional con un campo de contraseña (`#api-key-input`) y botón **Guardar** (`#save-key-btn`) para ingresar la API Key desde la interfaz web.
- **Área de conversación (`#chat-messages`)**: Elemento `<div>` con `role="log"` y `aria-live="polite"` donde se dibujan dinámicamente los mensajes del usuario y las respuestas de la IA.
- **Sugerencias rápidas (`.quick-prompts`)**: Botones (`button.chip-btn`) con preguntas de ejemplo predefinidas para probar el asistente con un solo clic.
- **Zona de entrada (`#chat-form`)**: Contiene un `<textarea id="user-input">` con autoajuste de altura para redactar mensajes y un `<button type="button" id="send-btn">` para enviarlos.

En `styles.css` se definió una apariencia original mediante variables CSS (`:root`):
- Tema oscuro (`--bg-canvas: #0b1120`, `--surface-card: #111827`) con brillos radiales sutiles.
- Burbujas diferenciadas: degradado verde azulado para el usuario (`.message.user`) y tono pizarra oscuro con borde sutil para la IA (`.message.assistant`), además de un estilo de alerta roja (`.message.error`) para errores.
- Animaciones CSS (`@keyframes fadeSlideUp`, `bounceDot` para el indicador de escritura y `pulseDot` para el estado activo) y reglas `@media (max-width: 640px)` para pantallas móviles.

---

### Paso 2: Integración con la API de IA (Google Gemini)
En lugar de un conector prefabricado, el sistema se comunica directamente con el servicio REST de **Google Gemini** (`https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent`).

La obtención de la credencial en `app.js` se gestiona mediante la función `getActiveApiKey()`:
1. Verifica primero si existe una clave guardada en el navegador mediante `localStorage` (`STORAGE_KEY = "uneti_gemini_api_key"`).
2. Si no existe en `localStorage`, utiliza la constante `API_KEY` definida al inicio de `app.js` (siempre que sea distinta al marcador de plantilla).

Para mayor disponibilidad en el nivel gratuito, se configuró un arreglo ordenado de modelos (`GEMINI_MODELS`):
1. `gemini-3.5-flash-lite` (modelo principal, rápido y de menor saturación)
2. `gemini-3.6-flash`
3. `gemini-3.1-flash-lite`
4. `gemini-3.8-flash`

---

### Paso 3: Lógica y Proceso de Ejecución en JavaScript (`app.js`)

Cuando el usuario interactúa con el asistente, el proceso sigue esta secuencia paso a paso:

1. **Inicialización (`initApp`)**:
   Al cargar la página, comprueba con `getActiveApiKey()` si hay una clave configurada. Si existe, muestra el estado `"Listo · gemini-3.5-flash-lite"`; de lo contrario, muestra una advertencia y despliega automáticamente `#api-key-panel`.

2. **Captura de eventos de entrada**:
   - Clic en el botón **Enviar** (`sendBtn.addEventListener("click", handleSendMessage)`).
   - Envío del formulario (`chatForm.addEventListener("submit", ...)`).
   - Tecla `Enter` sin `Shift` dentro del `<textarea>` (`userInput.addEventListener("keydown", ...)`).
   - Clic en cualquier botón de sugerencia rápida (`.chip-btn`), que rellena el campo y dispara el envío.

3. **Validación y preparación (`handleSendMessage`)**:
   - Evita envíos simultáneos comprobando la bandera `isSending`.
   - Limpia espacios del texto (`userInput.value.trim()`) y verifica que no esté vacío.
   - Valida que exista una API Key activa; si falta, abre el panel de configuración y muestra un mensaje orientativo.

4. **Actualización inmediata de la interfaz**:
   - Dibuja el mensaje del usuario dentro de `#chat-messages` usando `appendMessage(userText, "user")`.
   - Limpia y reajusta el `<textarea>` (`autoResizeTextarea()`).
   - Agrega el turno al arreglo `conversationHistory` con el formato requerido por Gemini (`{ role: "user", parts: [{ text: userText }] }`).
   - Deshabilita temporalmente los controles (`setSendingState(true)`), muestra la animación de tres puntos (`showTypingIndicator()`) e instancia un `AbortController` para poder cancelar la petición si el usuario reinicia el chat.

5. **Petición de red asíncrona con `fetch()` (`fetchAIResponse` y `requestModelCompletion`)**:
   - Construye el cuerpo JSON con la instrucción de sistema (`system_instruction` para responder siempre en español) y el historial completo (`contents: conversationHistory`) para mantener memoria conversacional.
   - Ejecuta `await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(requestBody), signal })`.
   - Si el modelo responde con error temporal de saturación o cuota (`HTTP 404`, `429` o `503`, definidos en `RETRYABLE_STATUS_CODES`), `fetchAIResponse()` pasa automáticamente al siguiente modelo de `GEMINI_MODELS` y actualiza el indicador de estado.

6. **Procesamiento de la respuesta y renderizado seguro**:
   - Extrae el texto generado de `data.candidates[0].content.parts[0].text`.
   - Guarda la respuesta en `conversationHistory` con `role: "model"` para conservar el contexto en futuras preguntas.
   - Elimina el indicador de escritura (`removeTypingIndicator()`).
   - Formatea y sanitiza el texto mediante `formatMessageHtml(text)` —escapando etiquetas HTML peligrosas para prevenir ataques XSS y convirtiendo bloques de código (triple comilla invertida) y negritas (`**`)— y lo dibuja en `#chat-messages`.

7. **Manejo de errores y reinicio (`clearChat`)**:
   - Si todas las llamadas fallan o ocurre un error de red, el bloque `catch` revierte el último turno `"user"` de `conversationHistory` (garantizando la alternancia estricta `user` -> `model`) y muestra un mensaje descriptivo en estilo de error.
   - El botón **Limpiar** ejecuta `clearChat()`, abortando cualquier petición en curso (`currentAbortController.abort()`), vaciando `conversationHistory` y restaurando el mensaje inicial.

---

## 4. Diagrama de Flujo del Proceso

```text
[Usuario escribe mensaje y pulsa "Enviar" o Enter]
                        │
                        ▼
      [Validar texto no vacío y API Key activa]
                        │
                        ▼
   [Dibujar mensaje del usuario en #chat-messages]
   [Guardar turno "user" en conversationHistory]
   [Mostrar indicador de escritura y bloquear envío]
                        │
                        ▼
  [Petición POST asíncrona con fetch() a Gemini API]
                        │
           ┌────────────┴────────────┐
           ▼                         ▼
   [Respuesta 200 OK]       [Error 404 / 429 / 503]
           │                         │
           │                         ▼
           │          [Reintentar con siguiente modelo]
           │                 (si todos fallan)
           │                         │
           ▼                         ▼
[Guardar turno "model"]    [Revertir turno "user"]
[Sanitizar HTML (XSS)]     [Mostrar mensaje de error]
[Dibujar respuesta en div]           │
           └────────────┬────────────┘
                        ▼
     [Desbloquear controles y enfocar textarea]
```

---

## 5. Cómo Visualizar, Ejecutar y Probar el Proyecto
1. **Visualización en línea (Vercel):** Ingresa directamente a `https://diossmervillamizarproyecto.vercel.app/` desde cualquier navegador web para ver y probar la aplicación desplegada en producción.
2. **Ejecución en local (opcional):** Abre la carpeta del proyecto y sirve los archivos localmente (por ejemplo con `python3 -m http.server 8000` o abriendo `index.html` directamente en el navegador).
3. Asegúrate de tener configurada una API Key válida de Google AI Studio (`https://aistudio.google.com/apikey`), ya sea en `app.js` o desde el botón **API Key** en la interfaz. *(Nota de seguridad: antes de publicar o entregar el código en repositorios públicos, no dejes tu clave real escrita en el archivo fuente).*
4. Escribe una consulta o selecciona una sugerencia rápida y verifica en la pestaña **Red (Network)** del navegador la petición `POST` asíncrona y la respuesta dibujada en `#chat-messages`.

