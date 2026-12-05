import { API_URLS, TIPO_INCAPACIDAD_LABELS } from "./config.js";
import { HttpClient } from "./httpClient.js";
import {
    clearAlert,
    closeModal,
    createAvatarElement,
    createStatusBadge,
    createSvgIcon,
    debounce,
    getInitials,
    openModal,
    showAlert,
} from "./uiFeedback.js";

function calculateInclusiveDays(fechaInicio, fechaFin) {
    if (!fechaInicio || !fechaFin || fechaFin < fechaInicio) {
        return null;
    }

    const startDate = new Date(`${fechaInicio}T00:00:00Z`);
    const endDate = new Date(`${fechaFin}T00:00:00Z`);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
        return null;
    }

    const millisecondsPerDay = 86400000;
    const differenceDays = Math.round((endDate - startDate) / millisecondsPerDay);
    return differenceDays >= 0 ? differenceDays + 1 : null;
}

export function createIncapacidadesModule(globalAlertContainer, options = {}) {
    const onOpenSeguimiento = typeof options.onOpenSeguimiento === "function"
        ? options.onOpenSeguimiento
        : () => {};

    const filterForm = document.forms.incapacidadesFilterForm;
    const filterEmpleadoInput = document.getElementById("filtroIncapacidadEmpleado");
    const filterEmpleadoDatalist = document.getElementById("empleadosIncapacidadesDatalist");
    const clearFiltersButton = document.getElementById("clearIncapacidadesFiltersButton");
    const refreshButton = document.getElementById("refreshIncapacidadesButton");
    const openCreateButton = document.getElementById("openCreateIncapacidadButton");
    const tableBody = document.getElementById("incapacidadesTableBody");

    const kpiTotal = document.getElementById("kpiIncapacidadesTotal");
    const kpiRevision = document.getElementById("kpiIncapacidadesRevision");
    const kpiAprobadas = document.getElementById("kpiIncapacidadesAprobadas");
    const kpiFinalizadas = document.getElementById("kpiIncapacidadesFinalizadas");

    const incapacidadModal = document.getElementById("incapacidadModal");
    const incapacidadModalTitle = document.getElementById("incapacidadModalTitle");
    const incapacidadModalAlert = document.getElementById("incapacidadModalAlert");
    const incapacidadForm = document.forms.incapacidadForm;
    const incapacidadEmpleadoHidden = document.getElementById("incapacidadEmpleadoId");
    const incapacidadEmpleadoSearchInput = document.getElementById("incapacidadEmpleadoBusqueda");
    const incapacidadFormDatalist = document.getElementById("incapacidadFormEmpleadosDatalist");
    const incapacidadEstadoGroup = document.getElementById("incapacidadEstadoGroup");
    const incapacidadDiasPreview = document.getElementById("incapacidadDiasPreview");
    const saveIncapacidadButton = document.getElementById("saveIncapacidadButton");
    const closeIncapacidadModalButton = document.getElementById("closeIncapacidadModalButton");
    const cancelIncapacidadModalButton = document.getElementById("cancelIncapacidadModalButton");

    const finalizeModal = document.getElementById("finalizarIncapacidadModal");
    const finalizeConfirmMessage = document.getElementById("finalizarIncapacidadConfirmMessage");
    const closeFinalizeModalButton = document.getElementById("closeFinalizarIncapacidadButton");
    const cancelFinalizeModalButton = document.getElementById("cancelFinalizarIncapacidadButton");
    const confirmFinalizeModalButton = document.getElementById("confirmFinalizarIncapacidadButton");

    let empleadosById = new Map();
    let cachedEmpleados = [];
    let pendingFinalizeIncapacidad = null;

    function formatEmpleadoLabel(empleadoId) {
        const empleado = empleadosById.get(Number(empleadoId));
        if (!empleado) {
            return `Empleado #${empleadoId}`;
        }
        return `${empleado.nombres} ${empleado.apellidos} (${empleado.documento})`;
    }

    function populateEmpleadoSelectors(empleadosList) {
        filterEmpleadoDatalist.textContent = "";

        empleadosList.forEach((empleado) => {
            const optionElement = document.createElement("option");
            optionElement.value = `${empleado.nombres} ${empleado.apellidos} (${empleado.documento})`;
            filterEmpleadoDatalist.appendChild(optionElement);
        });
    }

    function formatFormEmpleadoOption(empleado) {
        const inactiveSuffix = empleado.estado === "inactivo" ? " [Inactivo]" : "";
        return `${empleado.nombres} ${empleado.apellidos} — Doc. ${empleado.documento}${inactiveSuffix}`;
    }

    function populateFormEmpleadoDatalist(onlyActive, selectedId = "") {
        incapacidadFormDatalist.textContent = "";

        const sourceList = onlyActive
            ? cachedEmpleados.filter((empleado) => empleado.estado === "activo")
            : cachedEmpleados;

        sourceList.forEach((empleado) => {
            const optionElement = document.createElement("option");
            optionElement.value = formatFormEmpleadoOption(empleado);
            incapacidadFormDatalist.appendChild(optionElement);
        });

        if (selectedId) {
            const selectedEmpleado = empleadosById.get(Number(selectedId));
            incapacidadEmpleadoHidden.value = String(selectedId);
            incapacidadEmpleadoSearchInput.value = selectedEmpleado
                ? formatFormEmpleadoOption(selectedEmpleado)
                : `Empleado #${selectedId}`;
        } else {
            incapacidadEmpleadoHidden.value = "";
            incapacidadEmpleadoSearchInput.value = "";
        }
    }

    function resolveSelectedActiveEmpleadoId(rawInputText) {
        const normalizedText = rawInputText.trim().toLowerCase();
        if (!normalizedText) {
            return 0;
        }

        const activeEmpleados = cachedEmpleados.filter((empleado) => empleado.estado === "activo");

        const exactMatch = activeEmpleados.find((empleado) => {
            const formatted = formatFormEmpleadoOption(empleado).toLowerCase();
            const docOnly = String(empleado.documento || "").toLowerCase();
            const fullName = `${empleado.nombres} ${empleado.apellidos}`.toLowerCase();
            return formatted === normalizedText || docOnly === normalizedText || fullName === normalizedText;
        });

        if (exactMatch) {
            return Number(exactMatch.id);
        }

        const partialMatches = activeEmpleados.filter((empleado) => {
            const fullName = `${empleado.nombres} ${empleado.apellidos}`.toLowerCase();
            const docOnly = String(empleado.documento || "").toLowerCase();
            return fullName.includes(normalizedText) || docOnly.includes(normalizedText);
        });

        return partialMatches.length === 1 ? Number(partialMatches[0].id) : 0;
    }

    async function loadEmpleadosCatalog() {
        try {
            const responseData = await HttpClient.get(`${API_URLS.EMPLEADOS}/empleados`);
            cachedEmpleados = Array.isArray(responseData.data) ? responseData.data : [];
            empleadosById = new Map(
                cachedEmpleados.map((empleado) => [Number(empleado.id), empleado])
            );
            populateEmpleadoSelectors(cachedEmpleados);
        } catch (catalogError) {
            // Si falla la carga auxiliar, se muestran los IDs numéricos sin bloquear el módulo
        }
    }

    function resolveMatchingEmpleadoIds(searchText) {
        const normalizedQuery = searchText.trim().toLowerCase();
        if (!normalizedQuery) {
            return null;
        }

        const exactMatch = cachedEmpleados.find((empleado) => {
            const formattedOption = `${empleado.nombres} ${empleado.apellidos} (${empleado.documento})`.toLowerCase();
            return formattedOption === normalizedQuery || String(empleado.documento).toLowerCase() === normalizedQuery;
        });

        if (exactMatch) {
            return [Number(exactMatch.id)];
        }

        return cachedEmpleados
            .filter((empleado) => {
                const fullName = `${empleado.nombres} ${empleado.apellidos}`.toLowerCase();
                const documento = String(empleado.documento || "").toLowerCase();
                const correo = String(empleado.correo || "").toLowerCase();
                return (
                    fullName.includes(normalizedQuery) ||
                    documento.includes(normalizedQuery) ||
                    correo.includes(normalizedQuery)
                );
            })
            .map((empleado) => Number(empleado.id));
    }

    function buildQueryString(matchingEmpleadoIds) {
        const params = new URLSearchParams();
        const fecha = filterForm.fecha.value.trim();
        const estado = filterForm.estado.value.trim();
        const tipo = filterForm.tipo.value.trim();

        if (Array.isArray(matchingEmpleadoIds) && matchingEmpleadoIds.length === 1) {
            params.set("empleado_id", String(matchingEmpleadoIds[0]));
        }
        if (fecha) {
            params.set("fecha", fecha);
        }
        if (estado) {
            params.set("estado", estado);
        }
        if (tipo) {
            params.set("tipo", tipo);
        }

        const queryText = params.toString();
        return queryText ? `?${queryText}` : "";
    }

    function updateKpis(incapacidadesList) {
        const totalCount = incapacidadesList.length;
        const revisionCount = incapacidadesList.filter((item) => item.estado === "en_revision").length;
        const aprobadasCount = incapacidadesList.filter((item) => item.estado === "aprobada").length;
        const finalizadasCount = incapacidadesList.filter((item) => item.estado === "finalizada").length;

        kpiTotal.textContent = String(totalCount);
        kpiRevision.textContent = String(revisionCount);
        kpiAprobadas.textContent = String(aprobadasCount);
        kpiFinalizadas.textContent = String(finalizadasCount);
    }

    function renderEmptyRow(message) {
        tableBody.textContent = "";
        const emptyRow = document.createElement("tr");
        const emptyCell = document.createElement("td");
        emptyCell.colSpan = 6;
        emptyCell.className = "table-empty-cell";
        emptyCell.textContent = message;
        emptyRow.appendChild(emptyCell);
        tableBody.appendChild(emptyRow);
    }

    function createStackedCell(primaryText, secondaryText) {
        const cell = document.createElement("td");
        const stack = document.createElement("div");
        stack.className = "cell-stack";

        const primarySpan = document.createElement("span");
        primarySpan.className = "cell-primary-text";
        primarySpan.textContent = primaryText || "-";
        stack.appendChild(primarySpan);

        const secondarySpan = document.createElement("span");
        secondarySpan.className = "cell-secondary-text";
        secondarySpan.textContent = secondaryText || "-";
        stack.appendChild(secondarySpan);

        cell.appendChild(stack);
        return cell;
    }

    function createEmpleadoCell(incapacidad) {
        const cell = document.createElement("td");
        const wrapper = document.createElement("div");
        wrapper.className = "user-cell";

        const empleado = empleadosById.get(Number(incapacidad.empleado_id));
        const initials = empleado ? getInitials(empleado.nombres, empleado.apellidos) : "EM";
        const fullName = empleado
            ? `${empleado.nombres} ${empleado.apellidos}`
            : `Empleado #${incapacidad.empleado_id}`;
        const subline = empleado
            ? `#${incapacidad.id} · Doc. ${empleado.documento}`
            : `Incapacidad #${incapacidad.id}`;

        wrapper.appendChild(createAvatarElement(initials, incapacidad.estado === "finalizada"));

        const stack = document.createElement("div");
        stack.className = "cell-stack";

        const nameSpan = document.createElement("span");
        nameSpan.className = "cell-primary-text";
        nameSpan.textContent = fullName;
        stack.appendChild(nameSpan);

        const metaSpan = document.createElement("span");
        metaSpan.className = "cell-secondary-text";
        metaSpan.textContent = subline;
        stack.appendChild(metaSpan);

        wrapper.appendChild(stack);
        cell.appendChild(wrapper);
        return cell;
    }

    function createGhostActionButton(iconName, label, variantClass, disabled, onClick) {
        const actionButton = document.createElement("button");
        actionButton.type = "button";
        actionButton.className = `icon-action-button ${variantClass}`;
        actionButton.title = label;
        actionButton.setAttribute("aria-label", label);
        actionButton.disabled = disabled;
        actionButton.appendChild(createSvgIcon(iconName));
        actionButton.addEventListener("click", onClick);
        return actionButton;
    }

    function renderIncapacidadesTable(incapacidadesList) {
        updateKpis(incapacidadesList);

        if (incapacidadesList.length === 0) {
            renderEmptyRow("No se encontraron incapacidades médicas con los criterios seleccionados.");
            return;
        }

        tableBody.textContent = "";

        incapacidadesList.forEach((incapacidad) => {
            const tableRow = document.createElement("tr");
            const isFinalizada = incapacidad.estado === "finalizada";
            const isRechazada = incapacidad.estado === "rechazada";

            tableRow.appendChild(createEmpleadoCell(incapacidad));
            tableRow.appendChild(
                createStackedCell(
                    TIPO_INCAPACIDAD_LABELS[incapacidad.tipo] || incapacidad.tipo,
                    incapacidad.diagnostico_general
                )
            );
            tableRow.appendChild(
                createStackedCell(
                    `${incapacidad.fecha_inicio} → ${incapacidad.fecha_fin}`,
                    incapacidad.entidad_medica
                )
            );

            const daysCell = document.createElement("td");
            const daysText = document.createElement("span");
            daysText.className = "cell-primary-text";
            daysText.textContent = `${incapacidad.dias_incapacidad} d`;
            daysCell.appendChild(daysText);
            tableRow.appendChild(daysCell);

            const statusCell = document.createElement("td");
            statusCell.appendChild(createStatusBadge(incapacidad.estado));
            tableRow.appendChild(statusCell);

            const actionsCell = document.createElement("td");
            const actionsGroup = document.createElement("div");
            actionsGroup.className = "table-actions-group";

            actionsGroup.appendChild(
                createGhostActionButton(
                    "edit",
                    isFinalizada ? "Incapacidad finalizada (no editable)" : `Editar incapacidad #${incapacidad.id}`,
                    "icon-action-primary",
                    isFinalizada,
                    () => openEditModal(incapacidad)
                )
            );

            actionsGroup.appendChild(
                createGhostActionButton(
                    "checkCircle",
                    isFinalizada || isRechazada
                        ? "No disponible para finalizar"
                        : `Finalizar incapacidad #${incapacidad.id}`,
                    "icon-action-warning",
                    isFinalizada || isRechazada,
                    () => openFinalizeConfirmModal(incapacidad)
                )
            );

            actionsGroup.appendChild(
                createGhostActionButton(
                    "history",
                    `Ver seguimiento de incapacidad #${incapacidad.id}`,
                    "icon-action-primary",
                    false,
                    () => onOpenSeguimiento(incapacidad.id)
                )
            );

            actionsCell.appendChild(actionsGroup);
            tableRow.appendChild(actionsCell);

            tableBody.appendChild(tableRow);
        });
    }

    async function loadIncapacidades() {
        await loadEmpleadosCatalog();

        const searchText = filterEmpleadoInput.value.trim();
        const matchingEmpleadoIds = resolveMatchingEmpleadoIds(searchText);

        if (Array.isArray(matchingEmpleadoIds) && matchingEmpleadoIds.length === 0) {
            renderIncapacidadesTable([]);
            return;
        }

        try {
            const queryString = buildQueryString(matchingEmpleadoIds);
            const responseData = await HttpClient.get(
                `${API_URLS.INCAPACIDADES}/incapacidades${queryString}`
            );
            let incapacidadesList = Array.isArray(responseData.data) ? responseData.data : [];

            if (Array.isArray(matchingEmpleadoIds) && matchingEmpleadoIds.length > 1) {
                const allowedIds = new Set(matchingEmpleadoIds);
                incapacidadesList = incapacidadesList.filter((item) =>
                    allowedIds.has(Number(item.empleado_id))
                );
            }

            renderIncapacidadesTable(incapacidadesList);
        } catch (loadError) {
            renderEmptyRow("Error al consultar las incapacidades.");
            showAlert(
                globalAlertContainer,
                loadError.message || "No fue posible consultar el listado de incapacidades.",
                "error",
                loadError.fieldErrors
            );
        }
    }

    function updateDaysPreview() {
        const fechaInicio = incapacidadForm.fecha_inicio.value.trim();
        const fechaFin = incapacidadForm.fecha_fin.value.trim();

        if (!fechaInicio || !fechaFin) {
            incapacidadDiasPreview.textContent = "0 días";
            return;
        }

        const totalDays = calculateInclusiveDays(fechaInicio, fechaFin);
        if (totalDays === null) {
            incapacidadDiasPreview.textContent = "Rango inválido";
            return;
        }

        incapacidadDiasPreview.textContent = totalDays === 1 ? "1 día" : `${totalDays} días`;
    }

    function openCreateModal() {
        clearAlert(incapacidadModalAlert);
        incapacidadForm.reset();
        incapacidadForm.id.value = "";
        populateFormEmpleadoDatalist(true);
        incapacidadEmpleadoSearchInput.disabled = false;

        incapacidadModalTitle.textContent = "Registrar incapacidad médica";
        saveIncapacidadButton.textContent = "Registrar incapacidad";
        incapacidadEstadoGroup.classList.add("is-hidden");
        updateDaysPreview();
        openModal(incapacidadModal);
    }

    function openEditModal(incapacidad) {
        clearAlert(incapacidadModalAlert);
        incapacidadForm.reset();
        incapacidadForm.id.value = String(incapacidad.id);
        populateFormEmpleadoDatalist(false, incapacidad.empleado_id);
        incapacidadEmpleadoSearchInput.disabled = true;

        incapacidadForm.fecha_inicio.value = incapacidad.fecha_inicio || "";
        incapacidadForm.fecha_fin.value = incapacidad.fecha_fin || "";
        incapacidadForm.tipo.value = incapacidad.tipo || "";
        incapacidadForm.entidad_medica.value = incapacidad.entidad_medica || "";
        incapacidadForm.diagnostico_general.value = incapacidad.diagnostico_general || "";
        incapacidadForm.observaciones.value = incapacidad.observaciones || "";
        incapacidadForm.estado.value = incapacidad.estado || "registrada";

        incapacidadModalTitle.textContent = `Editar incapacidad #${incapacidad.id}`;
        saveIncapacidadButton.textContent = "Guardar cambios";
        incapacidadEstadoGroup.classList.remove("is-hidden");
        updateDaysPreview();
        openModal(incapacidadModal);
    }

    function openFinalizeConfirmModal(incapacidad) {
        pendingFinalizeIncapacidad = incapacidad;
        const empleadoLabel = formatEmpleadoLabel(incapacidad.empleado_id);
        finalizeConfirmMessage.textContent = `¿Desea marcar como FINALIZADA la incapacidad #${incapacidad.id} de ${empleadoLabel} (${incapacidad.fecha_inicio} a ${incapacidad.fecha_fin})? Una vez finalizada no podrá editarse.`;
        openModal(finalizeModal);
    }

    function validateIncapacidadPayload(payload, isEditing) {
        const errors = {};

        if (!isEditing && !payload.empleado_id) {
            errors.empleado_id = "Debe seleccionar un empleado activo.";
        }

        if (!payload.fecha_inicio) {
            errors.fecha_inicio = "La fecha de inicio es obligatoria.";
        }

        if (!payload.fecha_fin) {
            errors.fecha_fin = "La fecha fin es obligatoria.";
        }

        if (payload.fecha_inicio && payload.fecha_fin && payload.fecha_fin < payload.fecha_inicio) {
            errors.fecha_fin = "La fecha fin no puede ser menor a la fecha de inicio.";
        }

        if (!payload.tipo) {
            errors.tipo = "Debe seleccionar un tipo de incapacidad.";
        }

        if (!payload.entidad_medica) {
            errors.entidad_medica = "La entidad médica es obligatoria.";
        }

        if (!payload.diagnostico_general) {
            errors.diagnostico_general = "El diagnóstico general es obligatorio.";
        }

        return errors;
    }

    async function handleIncapacidadSubmit(submitEvent) {
        submitEvent.preventDefault();
        clearAlert(incapacidadModalAlert);
        clearAlert(globalAlertContainer);

        const editingId = incapacidadForm.id.value.trim();
        const isEditing = editingId !== "";

        const payload = {
            fecha_inicio: incapacidadForm.fecha_inicio.value.trim(),
            fecha_fin: incapacidadForm.fecha_fin.value.trim(),
            tipo: incapacidadForm.tipo.value.trim(),
            entidad_medica: incapacidadForm.entidad_medica.value.trim(),
            diagnostico_general: incapacidadForm.diagnostico_general.value.trim(),
            observaciones: incapacidadForm.observaciones.value.trim(),
        };

        if (isEditing) {
            payload.estado = incapacidadForm.estado.value.trim();
        } else {
            const resolvedEmpleadoId = resolveSelectedActiveEmpleadoId(incapacidadEmpleadoSearchInput.value);
            incapacidadEmpleadoHidden.value = resolvedEmpleadoId ? String(resolvedEmpleadoId) : "";
            payload.empleado_id = resolvedEmpleadoId;
        }

        const clientErrors = validateIncapacidadPayload(payload, isEditing);
        if (Object.keys(clientErrors).length > 0) {
            showAlert(
                incapacidadModalAlert,
                "Revise los campos de la incapacidad antes de guardar.",
                "error",
                clientErrors
            );
            return;
        }

        saveIncapacidadButton.disabled = true;

        try {
            const responseData = isEditing
                ? await HttpClient.put(`${API_URLS.INCAPACIDADES}/incapacidades/${editingId}`, payload)
                : await HttpClient.post(`${API_URLS.INCAPACIDADES}/incapacidades`, payload);

            closeModal(incapacidadModal);
            showAlert(
                globalAlertContainer,
                responseData.mensaje || "Operación realizada correctamente.",
                "success"
            );
            await loadIncapacidades();
        } catch (saveError) {
            showAlert(
                incapacidadModalAlert,
                saveError.message || "No fue posible guardar la incapacidad médica.",
                "error",
                saveError.fieldErrors
            );
        } finally {
            saveIncapacidadButton.disabled = false;
        }
    }

    async function handleConfirmFinalize() {
        if (!pendingFinalizeIncapacidad) {
            return;
        }

        clearAlert(globalAlertContainer);
        const incapacidadId = pendingFinalizeIncapacidad.id;
        confirmFinalizeModalButton.disabled = true;

        try {
            const responseData = await HttpClient.patch(
                `${API_URLS.INCAPACIDADES}/incapacidades/${incapacidadId}/finalizar`,
                {}
            );
            closeModal(finalizeModal);
            pendingFinalizeIncapacidad = null;
            showAlert(
                globalAlertContainer,
                responseData.mensaje || "Incapacidad finalizada correctamente.",
                "success"
            );
            await loadIncapacidades();
        } catch (finalizeError) {
            closeModal(finalizeModal);
            showAlert(
                globalAlertContainer,
                finalizeError.message || "No fue posible finalizar la incapacidad.",
                "error",
                finalizeError.fieldErrors
            );
        } finally {
            confirmFinalizeModalButton.disabled = false;
        }
    }

    function bindEvents() {
        const triggerReload = () => {
            clearAlert(globalAlertContainer);
            loadIncapacidades();
        };

        const triggerDebouncedReload = debounce(triggerReload, 250);

        filterForm.addEventListener("submit", (submitEvent) => {
            submitEvent.preventDefault();
            triggerReload();
        });

        filterEmpleadoInput.addEventListener("input", triggerDebouncedReload);
        filterEmpleadoInput.addEventListener("change", triggerReload);
        filterForm.fecha.addEventListener("change", triggerReload);
        filterForm.estado.addEventListener("change", triggerReload);
        filterForm.tipo.addEventListener("change", triggerReload);

        clearFiltersButton.addEventListener("click", () => {
            filterForm.reset();
            triggerReload();
        });

        refreshButton.addEventListener("click", triggerReload);

        openCreateButton.addEventListener("click", openCreateModal);
        closeIncapacidadModalButton.addEventListener("click", () => closeModal(incapacidadModal));
        cancelIncapacidadModalButton.addEventListener("click", () => closeModal(incapacidadModal));
        incapacidadForm.fecha_inicio.addEventListener("change", updateDaysPreview);
        incapacidadForm.fecha_fin.addEventListener("change", updateDaysPreview);
        incapacidadEmpleadoSearchInput.addEventListener("input", () => {
            const resolvedId = resolveSelectedActiveEmpleadoId(incapacidadEmpleadoSearchInput.value);
            incapacidadEmpleadoHidden.value = resolvedId ? String(resolvedId) : "";
        });
        incapacidadForm.addEventListener("submit", handleIncapacidadSubmit);

        closeFinalizeModalButton.addEventListener("click", () => {
            pendingFinalizeIncapacidad = null;
            closeModal(finalizeModal);
        });
        cancelFinalizeModalButton.addEventListener("click", () => {
            pendingFinalizeIncapacidad = null;
            closeModal(finalizeModal);
        });
        confirmFinalizeModalButton.addEventListener("click", handleConfirmFinalize);
    }

    bindEvents();

    return {
        load: loadIncapacidades,
    };
}
