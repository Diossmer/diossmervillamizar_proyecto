// ============================================================================
// PASO 2: CONFIGURACIÓN DE LA API DE INTELIGENCIA ARTIFICIAL
// Obtén tu API Key gratuita en Google AI Studio: https://aistudio.google.com/apikey
// ============================================================================
const API_KEY = "AQ.Ab8RN6KOb1a6as0Di4uxiHHQuTlnT5zXLvsLhx9O7-FTcjIIsw";
const API_KEY_PLACEHOLDER = "TU_API_KEY" + "_AQUI";
const GEMINI_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash"
];
const STORAGE_KEY = "uneti_gemini_api_key";

let activeModel = GEMINI_MODELS[0];

const SYSTEM_PROMPT =
  "Eres un asistente virtual amable, claro y conciso. Responde siempre en español.";

// Referencias a los elementos del DOM (Paso 1)
const chatMessages = document.getElementById("chat-messages");
const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const clearBtn = document.getElementById("clear-btn");
const toggleKeyBtn = document.getElementById("toggle-key-btn");
const apiKeyPanel = document.getElementById("api-key-panel");
const apiKeyInput = document.getElementById("api-key-input");
const saveKeyBtn = document.getElementById("save-key-btn");
const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const quickPromptButtons = document.querySelectorAll(".chip-btn");

// Historial para mantener el contexto de la conversación (alternando user y model)
const conversationHistory = [];

let isSending = false;
let currentAbortController = null;

/**
 * Obtiene la API Key desde la constante API_KEY o desde localStorage.
 */
function getActiveApiKey() {
  const savedKey = (localStorage.getItem(STORAGE_KEY) || "").trim();
  if (savedKey) return savedKey;

  if (API_KEY && API_KEY !== API_KEY_PLACEHOLDER && API_KEY.trim() !== "") {
    return API_KEY.trim();
  }
  return "";
}

/**
 * Actualiza el indicador de estado en el encabezado.
 */
function updateStatusIndicator(state, message) {
  statusDot.className = "status-dot";
  if (state === "warning") statusDot.classList.add("warning");
  if (state === "busy") statusDot.classList.add("busy");
  statusText.textContent = message;
}

/**
 * Escapa caracteres HTML peligrosos y aplica formato ligero seguro.
 */
function formatMessageHtml(text) {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  return escaped
    .replace(/```(?:\w+)?\n?([\s\S]*?)```/g, "<pre><code>$1</code></pre>")
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
}

/**
 * Dibuja un nuevo mensaje dentro del div #chat-messages y hace scroll al final.
 */
function appendMessage(text, sender, isError = false) {
  const wrapper = document.createElement("div");
  wrapper.classList.add("message", sender);
  if (isError) wrapper.classList.add("error");

  const meta = document.createElement("div");
  meta.classList.add("message-meta");
  meta.textContent = sender === "user" ? "Tú" : "Asistente IA";

  const bubble = document.createElement("div");
  bubble.classList.add("message-bubble");
  bubble.innerHTML = formatMessageHtml(text);

  wrapper.appendChild(meta);
  wrapper.appendChild(bubble);
  chatMessages.appendChild(wrapper);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

/**
 * Muestra un indicador visual mientras la IA procesa la solicitud.
 */
function showTypingIndicator() {
  const indicator = document.createElement("div");
  indicator.id = "typing-indicator";
  indicator.classList.add("message", "assistant");

  const meta = document.createElement("div");
  meta.classList.add("message-meta");
  meta.textContent = "Asistente IA";

  const bubble = document.createElement("div");
  bubble.classList.add("message-bubble");
  bubble.innerHTML =
    '<div class="typing-dots" aria-label="Escribiendo"><span></span><span></span><span></span></div>';

  indicator.appendChild(meta);
  indicator.appendChild(bubble);
  chatMessages.appendChild(indicator);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

/**
 * Elimina el indicador de escritura cuando llega la respuesta.
 */
function removeTypingIndicator() {
  const indicator = document.getElementById("typing-indicator");
  if (indicator) indicator.remove();
}

/**
 * Habilita o deshabilita el estado de envío en la interfaz.
 */
function setSendingState(sending) {
  isSending = sending;
  sendBtn.disabled = sending;
  userInput.disabled = sending;

  if (sending) {
    updateStatusIndicator("busy", `Consultando a ${activeModel}...`);
  } else if (getActiveApiKey()) {
    updateStatusIndicator("ready", `Listo · ${activeModel}`);
  } else {
    updateStatusIndicator("warning", "Falta configurar API Key");
  }
}

// ============================================================================
// PASO 3: PETICIÓN ASÍNCRONA DE RED USANDO fetch()
// ============================================================================

const RETRYABLE_STATUS_CODES = new Set([404, 429, 503]);

/**
 * Ejecuta una petición POST con fetch() contra un modelo específico de Gemini.
 */
async function requestModelCompletion(modelName, apiKey, requestBody, signal) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(requestBody),
    signal
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data?.error?.message || `Error HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }

  const replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!replyText) {
    throw new Error("La API no devolvió texto en la respuesta.");
  }

  return replyText;
}

/**
 * Envía el historial actual a Gemini y cambia automáticamente de modelo ante saturación (503/429).
 */
async function fetchAIResponse(apiKey, signal) {
  const requestBody = {
    system_instruction: {
      parts: [{ text: SYSTEM_PROMPT }]
    },
    contents: conversationHistory
  };

  let lastError = null;

  for (let i = 0; i < GEMINI_MODELS.length; i++) {
    const modelName = GEMINI_MODELS[i];
    updateStatusIndicator("busy", `Consultando a ${modelName}...`);

    try {
      const replyText = await requestModelCompletion(modelName, apiKey, requestBody, signal);
      activeModel = modelName;
      return replyText;
    } catch (error) {
      lastError = error;
      if (error.name === "AbortError" || !RETRYABLE_STATUS_CODES.has(error.status)) {
        throw error;
      }
    }
  }

  throw lastError;
}

/**
 * Maneja el envío de un mensaje: captura el texto, lo dibuja, llama a la API y muestra la respuesta.
 */
async function handleSendMessage() {
  if (isSending) return;

  const userText = userInput.value.trim();
  if (!userText) return;

  const apiKey = getActiveApiKey();
  if (!apiKey) {
    apiKeyPanel.hidden = false;
    apiKeyInput.focus();
    appendMessage(
      `Antes de chatear, configura tu API Key arriba (botón 'API Key') o reemplaza '${API_KEY_PLACEHOLDER}' en app.js.`,
      "assistant",
      true
    );
    return;
  }

  // 1. Mostrar el mensaje del usuario en el div de conversación
  appendMessage(userText, "user");
  userInput.value = "";
  autoResizeTextarea();

  // 2. Guardar turno del usuario en el historial
  conversationHistory.push({
    role: "user",
    parts: [{ text: userText }]
  });

  setSendingState(true);
  showTypingIndicator();
  currentAbortController = new AbortController();

  try {
    // 3. Petición de red asíncrona con fetch()
    const botReply = await fetchAIResponse(apiKey, currentAbortController.signal);

    // 4. Guardar turno del modelo y dibujarlo en el div
    conversationHistory.push({
      role: "model",
      parts: [{ text: botReply }]
    });

    removeTypingIndicator();
    appendMessage(botReply, "assistant");
  } catch (error) {
    removeTypingIndicator();

    // Revertir el último turno de usuario para mantener el historial consistente
    if (conversationHistory.length > 0 && conversationHistory[conversationHistory.length - 1].role === "user") {
      conversationHistory.pop();
    }

    if (error.name !== "AbortError") {
      appendMessage(`No se pudo obtener respuesta de la API: ${error.message}`, "assistant", true);
    }
  } finally {
    currentAbortController = null;
    setSendingState(false);
    userInput.focus();
  }
}

/**
 * Ajusta automáticamente la altura del textarea según el texto escrito.
 */
function autoResizeTextarea() {
  userInput.style.height = "auto";
  userInput.style.height = `${Math.min(userInput.scrollHeight, 140)}px`;
}

/**
 * Reinicia la conversación actual y limpia el div de mensajes.
 */
function clearChat() {
  if (currentAbortController) {
    currentAbortController.abort();
  }

  conversationHistory.length = 0;
  chatMessages.innerHTML = "";
  appendMessage(
    "Conversación reiniciada. Escribe una nueva pregunta para continuar.",
    "assistant"
  );
  userInput.focus();
}

/**
 * Guarda la API Key introducida en el panel superior.
 */
function handleSaveApiKey() {
  const key = apiKeyInput.value.trim();
  if (!key) {
    localStorage.removeItem(STORAGE_KEY);
    if (getActiveApiKey()) {
      apiKeyPanel.hidden = true;
      updateStatusIndicator("ready", `Listo · ${activeModel}`);
    } else {
      updateStatusIndicator("warning", "Falta configurar API Key");
    }
    return;
  }

  localStorage.setItem(STORAGE_KEY, key);
  apiKeyPanel.hidden = true;
  updateStatusIndicator("ready", `Listo · ${activeModel}`);
  userInput.focus();
}

// ============================================================================
// MANEJADORES DE EVENTOS (Click del botón, teclado y sugerencias)
// ============================================================================
sendBtn.addEventListener("click", handleSendMessage);

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  handleSendMessage();
});

userInput.addEventListener("input", autoResizeTextarea);

userInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    handleSendMessage();
  }
});

clearBtn.addEventListener("click", clearChat);

toggleKeyBtn.addEventListener("click", () => {
  apiKeyPanel.hidden = !apiKeyPanel.hidden;
  if (!apiKeyPanel.hidden) {
    apiKeyInput.value = getActiveApiKey();
    apiKeyInput.focus();
  }
});

saveKeyBtn.addEventListener("click", handleSaveApiKey);

apiKeyInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    handleSaveApiKey();
  }
});

quickPromptButtons.forEach((button) => {
  button.addEventListener("click", () => {
    userInput.value = button.dataset.prompt || "";
    autoResizeTextarea();
    handleSendMessage();
  });
});

// Inicialización al cargar la página
(function initApp() {
  const existingKey = getActiveApiKey();
  if (existingKey) {
    updateStatusIndicator("ready", `Listo · ${activeModel}`);
  } else {
    updateStatusIndicator("warning", "Falta configurar API Key");
    apiKeyPanel.hidden = false;
  }
})();
