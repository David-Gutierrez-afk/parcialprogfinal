import { API_URLS } from "./config.js";
import { HttpClient } from "./httpClient.js";
import { SessionManager } from "./session.js";
import { clearAlert, showAlert } from "./uiFeedback.js";

const loginForm = document.forms.loginForm;
const loginAlert = document.getElementById("loginAlert");
const loginSubmitButton = document.getElementById("loginSubmitButton");
const passwordInput = document.getElementById("contrasena");
const togglePasswordButton = document.getElementById("togglePasswordButton");
const eyeOpenIcon = document.getElementById("eyeOpenIcon");
const eyeClosedIcon = document.getElementById("eyeClosedIcon");
const forgotPasswordLink = document.getElementById("forgotPasswordLink");

async function redirectIfSessionIsValid() {
    if (!SessionManager.isAuthenticated()) {
        return;
    }

    try {
        await HttpClient.get(`${API_URLS.AUTH}/auth/validate`, {
            authenticated: true,
            redirectOnUnauthorized: false,
        });
        window.location.href = "home.html";
    } catch (validationError) {
        SessionManager.clearSession();
    }
}

function validateLoginInputs(identificador, contrasena) {
    const fieldErrors = {};

    if (!identificador) {
        fieldErrors.identificador = "Debe ingresar su usuario o correo electrónico.";
    }

    if (!contrasena) {
        fieldErrors.contrasena = "Debe ingresar su contraseña.";
    }

    return fieldErrors;
}

function handleTogglePasswordVisibility() {
    const isCurrentlyPassword = passwordInput.type === "password";
    passwordInput.type = isCurrentlyPassword ? "text" : "password";

    eyeOpenIcon.classList.toggle("is-hidden", isCurrentlyPassword);
    eyeClosedIcon.classList.toggle("is-hidden", !isCurrentlyPassword);
    togglePasswordButton.setAttribute("aria-pressed", String(isCurrentlyPassword));
    togglePasswordButton.setAttribute(
        "aria-label",
        isCurrentlyPassword ? "Ocultar contraseña" : "Mostrar contraseña"
    );
}

function handleForgotPasswordClick(clickEvent) {
    clickEvent.preventDefault();
    showAlert(
        loginAlert,
        "Para restablecer su contraseña, comuníquese con Administración o Gestión Humana (admin@empresa.com).",
        "info"
    );
}

async function handleLoginSubmit(submitEvent) {
    submitEvent.preventDefault();
    clearAlert(loginAlert);

    const identificador = loginForm.identificador.value.trim();
    const contrasena = loginForm.contrasena.value;

    const clientErrors = validateLoginInputs(identificador, contrasena);
    if (Object.keys(clientErrors).length > 0) {
        showAlert(loginAlert, "Complete los campos obligatorios para continuar.", "error", clientErrors);
        return;
    }

    loginSubmitButton.disabled = true;
    loginSubmitButton.textContent = "Validando...";

    try {
        const responseData = await HttpClient.post(
            `${API_URLS.AUTH}/auth/login`,
            { identificador, contrasena },
            { authenticated: false, redirectOnUnauthorized: false }
        );

        SessionManager.saveSession(responseData.token, responseData.usuario);
        showAlert(loginAlert, "Inicio de sesión exitoso. Redirigiendo...", "success");
        window.location.href = "home.html";
    } catch (loginError) {
        showAlert(
            loginAlert,
            loginError.message || "No fue posible iniciar sesión.",
            "error",
            loginError.fieldErrors
        );
    } finally {
        loginSubmitButton.disabled = false;
        loginSubmitButton.textContent = "Iniciar sesión";
    }
}

togglePasswordButton.addEventListener("click", handleTogglePasswordVisibility);
forgotPasswordLink.addEventListener("click", handleForgotPasswordClick);
loginForm.addEventListener("submit", handleLoginSubmit);

redirectIfSessionIsValid();
