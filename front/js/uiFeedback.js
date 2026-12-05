import { ESTADO_LABELS } from "./config.js";

const SVG_NS = "http://www.w3.org/2000/svg";

const ICON_DEFINITIONS = Object.freeze({
    edit: [
        { tag: "path", attrs: { d: "M12 20h9" } },
        { tag: "path", attrs: { d: "M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" } },
    ],
    userX: [
        { tag: "path", attrs: { d: "M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" } },
        { tag: "circle", attrs: { cx: "8.5", cy: "7", r: "4" } },
        { tag: "line", attrs: { x1: "18", y1: "8", x2: "23", y2: "13" } },
        { tag: "line", attrs: { x1: "23", y1: "8", x2: "18", y2: "13" } },
    ],
    userCheck: [
        { tag: "path", attrs: { d: "M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" } },
        { tag: "circle", attrs: { cx: "8.5", cy: "7", r: "4" } },
        { tag: "polyline", attrs: { points: "17 11 19 13 23 9" } },
    ],
    checkCircle: [
        { tag: "path", attrs: { d: "M22 11.08V12a10 10 0 1 1-5.93-9.14" } },
        { tag: "polyline", attrs: { points: "22 4 12 14.01 9 11.01" } },
    ],
    history: [
        { tag: "polyline", attrs: { points: "1 4 1 10 7 10" } },
        { tag: "path", attrs: { d: "M3.51 15a9 9 0 1 0 2.13-9.36L1 10" } },
        { tag: "polyline", attrs: { points: "12 7 12 12 15 14" } },
    ],
});

export function createSvgIcon(iconName) {
    const svgElement = document.createElementNS(SVG_NS, "svg");
    svgElement.setAttribute("viewBox", "0 0 24 24");
    svgElement.setAttribute("fill", "none");
    svgElement.setAttribute("stroke", "currentColor");
    svgElement.setAttribute("stroke-width", "2");
    svgElement.setAttribute("stroke-linecap", "round");
    svgElement.setAttribute("stroke-linejoin", "round");
    svgElement.setAttribute("aria-hidden", "true");

    const shapes = ICON_DEFINITIONS[iconName] || [];
    shapes.forEach(({ tag, attrs }) => {
        const shapeElement = document.createElementNS(SVG_NS, tag);
        Object.entries(attrs).forEach(([attrName, attrValue]) => {
            shapeElement.setAttribute(attrName, attrValue);
        });
        svgElement.appendChild(shapeElement);
    });

    return svgElement;
}

export function getInitials(firstName = "", lastName = "") {
    const firstLetter = String(firstName || "").trim().charAt(0);
    const secondLetter = String(lastName || "").trim().charAt(0);
    const initials = `${firstLetter}${secondLetter}`.toUpperCase();
    return initials || "US";
}

export function createAvatarElement(initials, isInactive = false) {
    const avatarSpan = document.createElement("span");
    avatarSpan.className = isInactive
        ? "avatar-initials avatar-initials-inactive"
        : "avatar-initials";
    avatarSpan.textContent = initials;
    avatarSpan.setAttribute("aria-hidden", "true");
    return avatarSpan;
}

export function debounce(callback, delayMilliseconds = 250) {
    let timerHandle = null;
    return (...args) => {
        if (timerHandle !== null) {
            window.clearTimeout(timerHandle);
        }
        timerHandle = window.setTimeout(() => {
            callback(...args);
        }, delayMilliseconds);
    };
}

export function clearAlert(container) {
    if (!container) {
        return;
    }

    container.textContent = "";
    container.className = "alert is-hidden";
}

export function showAlert(container, message, type = "info", fieldErrors = null) {
    if (!container) {
        return;
    }

    container.textContent = "";
    container.className = `alert alert-${type}`;

    const messageParagraph = document.createElement("p");
    messageParagraph.textContent = message;
    container.appendChild(messageParagraph);

    if (fieldErrors && typeof fieldErrors === "object") {
        const errorEntries = Object.values(fieldErrors).filter(Boolean);
        if (errorEntries.length > 0) {
            const listElement = document.createElement("ul");
            listElement.className = "alert-error-list";

            errorEntries.forEach((detailMessage) => {
                const listItem = document.createElement("li");
                listItem.textContent = String(detailMessage);
                listElement.appendChild(listItem);
            });

            container.appendChild(listElement);
        }
    }
}

export function createStatusBadge(statusValue) {
    const normalizedStatus = String(statusValue || "").toLowerCase();
    const badgeElement = document.createElement("span");
    badgeElement.className = `badge badge-${normalizedStatus}`;
    badgeElement.textContent = ESTADO_LABELS[normalizedStatus] || statusValue || "-";
    return badgeElement;
}

export function openModal(modalElement) {
    if (!modalElement) {
        return;
    }
    modalElement.classList.add("is-open");
    modalElement.setAttribute("aria-hidden", "false");
}

export function closeModal(modalElement) {
    if (!modalElement) {
        return;
    }
    modalElement.classList.remove("is-open");
    modalElement.setAttribute("aria-hidden", "true");
}

export function getTodayIsoDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}
