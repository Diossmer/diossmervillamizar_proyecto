# Chatbot IA a Medida (HTML + CSS + JavaScript)

Proyecto desarrollado sin widgets de arrastrar y soltar, cumpliendo los 3 pasos solicitados:

1. **Diseño de la Interfaz (`index.html` y `styles.css`)**
   - Diseño propio con tema oscuro personalizado, burbujas diferenciadas y diseño adaptable.
   - Contiene un `div#chat-messages` para mostrar la conversación, un `textarea#user-input` para escribir y un `button#send-btn` para enviar.

2. **Integración de la API de IA (Google Gemini)**
   - Crea una cuenta o inicia sesión en [Google AI Studio](https://aistudio.google.com/apikey) y genera una **API Key**.
   - Pega tu API Key en la constante `API_KEY` dentro de `app.js` **o** ingrésala directamente en el botón **API Key** dentro de la interfaz web.

3. **Lógica de la Aplicación (`app.js`)**
   - Maneja eventos de clic (`sendBtn.addEventListener("click", ...)`) y teclado (`Enter`).
   - Realiza peticiones HTTP `POST` asíncronas con `fetch()` hacia el endpoint REST de Gemini (`gemini-3.5-flash-lite`, con respaldo automático ante saturación), espera la respuesta JSON y la dibuja en el `div#chat-messages`.

## Cómo probarlo
1. Abre `index.html` directamente en tu navegador (doble clic) o usando un servidor local (por ejemplo, `python3 -m http.server 8000`).
2. Configura tu API Key de Gemini.
3. Escribe un mensaje y presiona **Enviar**.

