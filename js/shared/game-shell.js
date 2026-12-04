/**
 * EMS SIMULATOR v0.4 — Núcleo compartido de simulación clínica
 * Incluye:
 *  1. Configurador clínico por categoría (múltiples lesiones).
 *  2. Panel superior izquierdo: Datos del paciente y bloc de notas personales.
 *  3. Panel superior derecho: Protocolo estrictamente de tratamiento.
 *  4. Panel inferior izquierdo: Mapa corporal multilesión con ropa cortable, capas visuales
 *     de material aplicado e inspector en vivo de la zona seleccionada.
 *  5. Panel inferior derecho: Material filtrado estrictamente por categoría clínica.
 */
class EMSGameShell {
  constructor(categoryKey, categoryHandler) {
    this.categoryKey = categoryKey;
    this.categoryData = window.EMS_DATA.categories[categoryKey];
    this.handler = categoryHandler || {};

    // Estado del caso configurado
    this.patientInfo = {
      name: "Paciente 001",
      age: "35 años",
      consciousness: "Alerta (orientado)",
      environment: "Vía pública · Segura",
      notes: ""
    };
    this.draftInjuries = [];
    this.injuries = [];
    this.selectedInjuryId = null;
    this.inspectedZone = "torso";

    // Estado de ropa por zona ('intact' | 'cut')
    this.clothingState = {
      torso: "intact",
      right_arm: "intact",
      left_arm: "intact",
      right_leg: "intact",
      left_leg: "intact"
    };

    // Material aplicado por cada zona anatómica: { [zone]: [{ toolId, toolName, visualType }] }
    this.zoneTreatments = {
      head: [],
      torso: [],
      right_arm: [],
      left_arm: [],
      right_leg: [],
      left_leg: []
    };

    // Estado de interfaz y herramientas
    this.currentStep = 0;
    this.activeInventoryTab = window.EMS_DATA.inventorySections[0].id;
    this.selectedTool = null;
    this.allCollapsed = false;

    this.cacheDOM();
    this.renderInjuryForm(this.setupInjuryFormContainer, "setup");
    this.renderInjuryForm(this.hotAddFormContainer, "hot");
    this.bindEvents();
    this.renderDraftInjuries();
  }

  cacheDOM() {
    this.setupScreen = document.getElementById("scenarioSetupScreen");
    this.gameScreen = document.getElementById("gameScreen");
    this.topbarCaseBadge = document.getElementById("topbarCaseBadge");
    this.topbarCaseLabel = document.getElementById("topbarCaseLabel");

    // Configurador inicial
    this.cfgPatientName = document.getElementById("cfgPatientName");
    this.cfgPatientAge = document.getElementById("cfgPatientAge");
    this.cfgConsciousness = document.getElementById("cfgConsciousness");
    this.cfgEnvironment = document.getElementById("cfgEnvironment");
    this.cfgInitialNotes = document.getElementById("cfgInitialNotes");

    this.setupInjuryFormContainer = document.getElementById("setupInjuryFormContainer");
    this.addSetupInjuryBtn = document.getElementById("addSetupInjuryBtn");
    this.setupInjuryList = document.getElementById("setupInjuryList");
    this.setupInjuryCount = document.getElementById("setupInjuryCount");
    this.setupValidationMsg = document.getElementById("setupValidationMsg");
    this.loadPresetBtn = document.getElementById("loadPresetBtn");
    this.startSimulationBtn = document.getElementById("startSimulationBtn");

    // Cabecera de simulación
    this.backToSetupBtn = document.getElementById("backToSetupBtn");
    this.gameTitle = document.getElementById("gameTitle");
    this.gameSubtitle = document.getElementById("gameSubtitle");
    this.toggleAllPanelsBtn = document.getElementById("toggleAllPanelsBtn");

    // Panel superior izquierdo: Notas personales y paciente
    this.notesPanel = document.getElementById("notesPanel");
    this.toggleNotesBtn = document.getElementById("toggleNotesBtn");
    this.patientCardSummary = document.getElementById("patientCardSummary");
    this.livePersonalNotes = document.getElementById("livePersonalNotes");
    this.notesSavedTag = document.getElementById("notesSavedTag");

    // Panel superior derecho: Protocolo
    this.protocolPanel = document.getElementById("protocolPanel");
    this.toggleProtocolBtn = document.getElementById("toggleProtocolBtn");
    this.stepCounter = document.getElementById("stepCounter");
    this.stepTitle = document.getElementById("stepTitle");
    this.stepDescription = document.getElementById("stepDescription");
    this.progressBar = document.getElementById("progressBar");
    this.stepList = document.getElementById("stepList");

    // Panel inferior izquierdo: Mapa corporal multilesión + Inspector de zona + Hot-add
    this.bodyPanel = document.getElementById("bodyPanel");
    this.toggleBodyBtn = document.getElementById("toggleBodyBtn");
    this.bodyInjuryCounterBadge = document.getElementById("bodyInjuryCounterBadge");
    this.bodyMap = document.getElementById("bodyMap");
    this.bodyMapTreatments = document.getElementById("bodyMapTreatments");
    this.zoneInspectorBox = document.getElementById("zoneInspectorBox");
    this.activeInjuriesList = document.getElementById("activeInjuriesList");
    this.openHotAddInjuryBtn = document.getElementById("openHotAddInjuryBtn");

    // Modal añadir lesión en caliente
    this.hotAddModal = document.getElementById("hotAddModal");
    this.hotAddFormContainer = document.getElementById("hotAddFormContainer");
    this.closeHotAddModal = document.getElementById("closeHotAddModal");
    this.cancelHotAddBtn = document.getElementById("cancelHotAddBtn");
    this.confirmHotAddBtn = document.getElementById("confirmHotAddBtn");

    // Panel inferior derecho: Material disponible por apartados
    this.inventoryPanel = document.getElementById("inventoryPanel");
    this.toggleInventoryBtn = document.getElementById("toggleInventoryBtn");
    this.selectedToolPill = document.getElementById("selectedToolPill");
    this.inventoryTabs = document.getElementById("inventoryTabs");
    this.toolList = document.getElementById("toolList");

    // Escenario central del paciente 2D
    this.patientStage = document.getElementById("patientStage");
    this.patientSvg = document.getElementById("patientSvg");
    this.patientHitZones = document.getElementById("patientHitZones");
    this.patientTreatmentOverlays = document.getElementById("patientTreatmentOverlays");
    this.patientInjuryMarkers = document.getElementById("patientInjuryMarkers");

    // Dock de intervención con herramienta
    this.minigameDock = document.getElementById("minigameDock");
    this.minigameBadge = document.getElementById("minigameBadge");
    this.minigameTitle = document.getElementById("minigameTitle");
    this.minigameDescription = document.getElementById("minigameDescription");
    this.minigameStageSlot = document.getElementById("minigameStageSlot");
    this.minigameFooter = document.getElementById("minigameFooter");
    this.closeMinigameDockBtn = document.getElementById("closeMinigameDock");

    // Barra inferior
    this.feedbackText = document.getElementById("feedbackText");
    this.continueButton = document.getElementById("continueButton");
  }

  renderInjuryForm(container, prefix) {
    if (!container || !this.categoryData) return;
    const fields = this.categoryData.injuryFields || [];

    container.innerHTML = `<div class="form-grid-2">
      ${fields
        .map((field) => {
          const inputId = `${prefix}_field_${field.id}`;
          const fullClass = field.type === "text" ? "full-width" : "";
          if (field.type === "select") {
            const optsHtml = field.options
              .map((opt) => {
                if (typeof opt === "string") {
                  return `<option value="${opt}">${opt}</option>`;
                }
                return `<option value="${opt.value}">${opt.label}</option>`;
              })
              .join("");
            return `
              <label class="form-field ${fullClass}">
                <span>${field.label}</span>
                <select id="${inputId}" data-field-id="${field.id}">${optsHtml}</select>
              </label>
            `;
          }
          return `
            <label class="form-field ${fullClass}">
              <span>${field.label}</span>
              <input type="text" id="${inputId}" data-field-id="${field.id}" placeholder="${field.placeholder || ""}">
            </label>
          `;
        })
        .join("")}
    </div>`;
  }

  readInjuryFormValues(prefix) {
    const fields = this.categoryData.injuryFields || [];
    const data = {};
    fields.forEach((f) => {
      const el = document.getElementById(`${prefix}_field_${f.id}`);
      data[f.id] = el ? el.value.trim() : "";
    });
    return data;
  }

  clearInjuryFormText(prefix) {
    const fields = this.categoryData.injuryFields || [];
    fields.forEach((f) => {
      if (f.type === "text") {
        const el = document.getElementById(`${prefix}_field_${f.id}`);
        if (el) el.value = "";
      }
    });
  }

  createInjuryObject(rawValues) {
    const zone = rawValues.zone || "right_arm";
    const baseCoords = window.EMS_DATA.bodyPartCoords[zone] || { x: 160, y: 185 };
    const existingSameZone = [...this.draftInjuries, ...this.injuries].filter((i) => i.zone === zone).length;
    const offsetX = existingSameZone === 0 ? 0 : existingSameZone % 2 === 1 ? -11 : 11;
    const offsetY = existingSameZone * 14;

    const details = [];
    (this.categoryData.injuryFields || []).forEach((f) => {
      if (f.id !== "zone" && f.id !== "notes" && rawValues[f.id]) {
        details.push(rawValues[f.id]);
      }
    });

    return {
      id: "inj_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
      zone,
      zoneLabel: this.getBodyPartName(zone),
      attributes: rawValues,
      summary: details.join(" · "),
      notes: rawValues.notes || "",
      treated: false,
      appliedTools: [],
      coords: {
        x: baseCoords.x + offsetX,
        y: baseCoords.y + offsetY
      }
    };
  }

  bindEvents() {
    this.addSetupInjuryBtn?.addEventListener("click", () => {
      const values = this.readInjuryFormValues("setup");
      const injuryObj = this.createInjuryObject(values);
      this.draftInjuries.push(injuryObj);
      this.clearInjuryFormText("setup");
      this.renderDraftInjuries();
    });

    this.loadPresetBtn?.addEventListener("click", () => {
      const preset = this.categoryData.preset;
      if (!preset) return;
      this.cfgPatientName.value = preset.patientName;
      this.cfgPatientAge.value = preset.patientAge;
      this.cfgConsciousness.value = preset.consciousness;
      this.cfgEnvironment.value = preset.environment;
      this.cfgInitialNotes.value = preset.initialNotes;
      this.draftInjuries = [];
      preset.injuries.forEach((raw) => {
        this.draftInjuries.push(this.createInjuryObject(raw));
      });
      this.renderDraftInjuries();
    });

    this.startSimulationBtn?.addEventListener("click", () => {
      if (this.draftInjuries.length === 0) {
        const currentValues = this.readInjuryFormValues("setup");
        this.draftInjuries.push(this.createInjuryObject(currentValues));
      }
      this.launchSimulation();
    });

    this.backToSetupBtn?.addEventListener("click", () => {
      this.closeMinigame();
      this.gameScreen.classList.add("hidden");
      this.setupScreen.classList.remove("hidden");
      this.topbarCaseBadge?.classList.add("hidden");
    });

    this.toggleNotesBtn?.addEventListener("click", () => this.togglePanel(this.notesPanel));
    this.toggleProtocolBtn?.addEventListener("click", () => this.togglePanel(this.protocolPanel));
    this.toggleBodyBtn?.addEventListener("click", () => this.togglePanel(this.bodyPanel));
    this.toggleInventoryBtn?.addEventListener("click", () => this.togglePanel(this.inventoryPanel));

    this.toggleAllPanelsBtn?.addEventListener("click", () => {
      this.allCollapsed = !this.allCollapsed;
      [this.notesPanel, this.protocolPanel, this.bodyPanel, this.inventoryPanel].forEach((p) => {
        if (p) p.dataset.collapsed = String(this.allCollapsed);
      });
    });

    this.livePersonalNotes?.addEventListener("input", () => {
      this.patientInfo.notes = this.livePersonalNotes.value;
      if (this.notesSavedTag) {
        this.notesSavedTag.textContent = "Actualizado";
        clearTimeout(this._noteTimer);
        this._noteTimer = setTimeout(() => {
          this.notesSavedTag.textContent = "Guardado local";
        }, 700);
      }
    });

    // Modal añadir lesión en caliente
    this.openHotAddInjuryBtn?.addEventListener("click", () => {
      this.hotAddModal?.classList.remove("hidden");
    });
    const closeHotModal = () => this.hotAddModal?.classList.add("hidden");
    this.closeHotAddModal?.addEventListener("click", closeHotModal);
    this.cancelHotAddBtn?.addEventListener("click", closeHotModal);
    this.hotAddModal?.addEventListener("click", (e) => {
      if (e.target === this.hotAddModal) closeHotModal();
    });

    this.confirmHotAddBtn?.addEventListener("click", () => {
      const values = this.readInjuryFormValues("hot");
      const newInjury = this.createInjuryObject(values);
      this.injuries.push(newInjury);
      this.selectedInjuryId = newInjury.id;
      this.inspectedZone = newInjury.zone;
      this.clearInjuryFormText("hot");
      closeHotModal();
      this.refreshBodyAndMarkers();
      this.setFeedback(`Nueva lesión añadida en caliente: ${newInjury.zoneLabel} (${newInjury.summary}).`, false);
    });

    this.closeMinigameDockBtn?.addEventListener("click", () => this.closeMinigame());

    // Drag & Drop y clic en el escenario del paciente 2D
    this.patientStage?.addEventListener("dragover", (e) => {
      e.preventDefault();
      this.patientStage.classList.add("drag-over");
    });

    this.patientStage?.addEventListener("dragleave", (e) => {
      if (!this.patientStage.contains(e.relatedTarget)) {
        this.patientStage.classList.remove("drag-over");
      }
    });

    this.patientStage?.addEventListener("drop", (e) => {
      e.preventDefault();
      this.patientStage.classList.remove("drag-over");
      const toolId = e.dataTransfer.getData("text/plain") || this.selectedTool;
      if (!toolId) return;
      const zoneEl = e.target.closest("[data-zone]");
      const droppedZone = zoneEl ? zoneEl.dataset.zone : null;
      if (droppedZone) {
        this.inspectedZone = droppedZone;
      }
      this.openToolInteraction(toolId, droppedZone);
    });

    // Clic sobre cualquier parte del muñeco central
    this.patientHitZones?.querySelectorAll("[data-zone]").forEach((zoneEl) => {
      zoneEl.addEventListener("click", () => {
        const zone = zoneEl.dataset.zone;
        this.inspectedZone = zone;
        const zoneInjuries = this.injuries.filter((inj) => inj.zone === zone);
        if (zoneInjuries.length > 0) {
          this.selectedInjuryId = zoneInjuries[0].id;
        }

        if (this.selectedTool) {
          this.openToolInteraction(this.selectedTool, zone);
        } else {
          this.refreshBodyAndMarkers();
          const applied = this.zoneTreatments[zone] || [];
          const appliedText = applied.length > 0
            ? `Material aplicado: ${applied.map((a) => a.toolName).join(", ")}.`
            : "Sin material aplicado todavía.";
          this.setFeedback(`${this.getBodyPartName(zone)} · ${appliedText}`);
        }
      });
    });

    // Clic en silueta del mapa corporal inferior izquierdo
    this.bodyMap?.querySelectorAll("[data-part]").forEach((partEl) => {
      partEl.addEventListener("click", () => {
        const part = partEl.dataset.part;
        this.inspectedZone = part;
        const found = this.injuries.find((i) => i.zone === part);
        if (found) {
          this.selectedInjuryId = found.id;
        }
        this.refreshBodyAndMarkers();
        const applied = this.zoneTreatments[part] || [];
        const appliedText = applied.length > 0
          ? `Material aplicado: ${applied.map((a) => a.toolName).join(", ")}.`
          : "Sin material aplicado.";
        this.setFeedback(`Inspección de ${this.getBodyPartName(part)}: ${appliedText}`);
      });
    });

    // Avance de pasos del protocolo
    this.continueButton?.addEventListener("click", () => {
      const steps = this.categoryData.steps || [];
      if (this.currentStep < steps.length - 1) {
        this.currentStep++;
        this.renderSteps();
        this.setFeedback(`Paso ${this.currentStep + 1}: ${steps[this.currentStep]}.`, false);
      } else {
        this.progressBar.style.width = "100%";
        this.setFeedback("Protocolo de tratamiento completado.", false);
      }
    });
  }

  togglePanel(panel) {
    if (!panel) return;
    panel.dataset.collapsed = String(panel.dataset.collapsed !== "true");
  }

  renderDraftInjuries() {
    if (!this.setupInjuryList) return;
    if (this.setupInjuryCount) {
      this.setupInjuryCount.textContent = String(this.draftInjuries.length);
    }

    if (this.draftInjuries.length === 0) {
      this.setupInjuryList.innerHTML = `<div class="empty-injuries-msg">Aún no has añadido ninguna lesión. Configura una arriba y pulsa "Añadir lesión".</div>`;
      if (this.setupValidationMsg) {
        this.setupValidationMsg.textContent = "Puedes añadir varias lesiones o pulsar Iniciar simulación directamente con la lesión actual.";
      }
      return;
    }

    if (this.setupValidationMsg) {
      this.setupValidationMsg.textContent = `${this.draftInjuries.length} lesión(es) lista(s) para la simulación.`;
    }

    this.setupInjuryList.innerHTML = this.draftInjuries
      .map(
        (inj, idx) => `
        <div class="draft-injury-item">
          <div class="draft-injury-info">
            <div class="draft-injury-top">
              <span class="injury-index">#${idx + 1}</span>
              <strong>${inj.zoneLabel}</strong>
            </div>
            <span class="draft-injury-meta">${inj.summary}</span>
            ${inj.notes ? `<small class="draft-injury-note">Nota: ${inj.notes}</small>` : ""}
          </div>
          <button type="button" class="remove-injury-btn" data-remove-draft="${inj.id}" title="Eliminar lesión">✕</button>
        </div>
      `
      )
      .join("");

    this.setupInjuryList.querySelectorAll("[data-remove-draft]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.removeDraft;
        this.draftInjuries = this.draftInjuries.filter((item) => item.id !== id);
        this.renderDraftInjuries();
      });
    });
  }

  launchSimulation() {
    this.patientInfo = {
      name: this.cfgPatientName?.value.trim() || "Paciente 001",
      age: this.cfgPatientAge?.value.trim() || "Edad no especificada",
      consciousness: this.cfgConsciousness?.value || "Alerta",
      environment: this.cfgEnvironment?.value || "Vía pública",
      notes: this.cfgInitialNotes?.value.trim() || ""
    };

    // Reiniciar estado de ropa y tratamientos aplicados por zona
    this.clothingState = {
      torso: "intact",
      right_arm: "intact",
      left_arm: "intact",
      right_leg: "intact",
      left_leg: "intact"
    };
    this.zoneTreatments = {
      head: [],
      torso: [],
      right_arm: [],
      left_arm: [],
      right_leg: [],
      left_leg: []
    };

    this.injuries = this.draftInjuries.map((item) => ({ ...item, appliedTools: [] }));
    this.selectedInjuryId = this.injuries[0]?.id || null;
    this.inspectedZone = this.injuries[0]?.zone || "torso";
    this.currentStep = 0;
    this.selectedTool = null;
    this.closeMinigame();

    this.gameTitle.textContent = `${this.categoryData.title} · ${this.patientInfo.name}`;
    this.gameSubtitle.textContent = `${this.patientInfo.age} · ${this.patientInfo.consciousness} · ${this.patientInfo.environment}`;
    if (this.topbarCaseBadge && this.topbarCaseLabel) {
      this.topbarCaseBadge.classList.remove("hidden");
      this.topbarCaseLabel.textContent = `${this.injuries.length} ${this.injuries.length === 1 ? "LESIÓN" : "LESIONES"}`;
    }

    this.renderPatientAndNotesPanel();
    this.renderInventoryTabs();
    this.renderInventoryTools();
    this.updateSelectedToolUI();
    this.refreshBodyAndMarkers();
    this.renderSteps();

    this.setupScreen.classList.add("hidden");
    this.gameScreen.classList.remove("hidden");
    this.setFeedback("Simulación iniciada. Usa las tijeras para cortar la ropa sobre la zona afectada y aplica el tratamiento.");
  }

  renderPatientAndNotesPanel() {
    if (this.patientCardSummary) {
      this.patientCardSummary.innerHTML = `
        <div class="patient-summary-row">
          <strong>${this.patientInfo.name}</strong>
          <span class="patient-age-tag">${this.patientInfo.age}</span>
        </div>
        <div class="patient-meta-tags">
          <span>🧠 ${this.patientInfo.consciousness}</span>
          <span>📍 ${this.patientInfo.environment}</span>
        </div>
      `;
    }
    if (this.livePersonalNotes) {
      this.livePersonalNotes.value = this.patientInfo.notes;
    }
  }

  /**
   * Devuelve los ítems de una pestaña filtrados estrictamente para la categoría actual
   */
  getSectionItemsForCategory(section) {
    if (!section || !Array.isArray(section.items)) return [];
    return section.items.filter(
      (item) => item.categories.includes(this.categoryKey) || item.categories.includes("all")
    );
  }

  renderInventoryTabs() {
    if (!this.inventoryTabs) return;
    const sections = (window.EMS_DATA.inventorySections || []).filter(
      (sec) => this.getSectionItemsForCategory(sec).length > 0
    );

    if (!sections.some((s) => s.id === this.activeInventoryTab) && sections.length > 0) {
      this.activeInventoryTab = sections[0].id;
    }

    this.inventoryTabs.innerHTML = sections
      .map(
        (sec) => `
        <button type="button" class="inv-tab-btn ${sec.id === this.activeInventoryTab ? "active" : ""}" data-inv-tab="${sec.id}">
          ${sec.label}
        </button>
      `
      )
      .join("");

    this.inventoryTabs.querySelectorAll("[data-inv-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.activeInventoryTab = btn.dataset.invTab;
        this.renderInventoryTabs();
        this.renderInventoryTools();
      });
    });
  }

  getAllToolsForCategory() {
    const all = [];
    (window.EMS_DATA.inventorySections || []).forEach((sec) => {
      this.getSectionItemsForCategory(sec).forEach((item) => {
        all.push({ ...item, sectionId: sec.id, sectionLabel: sec.label });
      });
    });
    return all;
  }

  renderInventoryTools() {
    if (!this.toolList) return;
    const section = (window.EMS_DATA.inventorySections || []).find((s) => s.id === this.activeInventoryTab);
    const items = this.getSectionItemsForCategory(section);

    this.toolList.innerHTML = items
      .map(
        (t) => `
        <button type="button" class="tool ${this.selectedTool === t.id ? "selected" : ""}" draggable="true" data-tool="${t.id}" title="${t.name} — ${t.role}">
          <span class="tool-visual">${t.symbol}</span>
          <b>${t.name}</b>
          <small>${t.role}</small>
        </button>
      `
      )
      .join("");

    this.toolList.querySelectorAll(".tool").forEach((btn) => {
      btn.addEventListener("click", () => {
        const toolId = btn.dataset.tool;
        if (this.selectedTool === toolId) {
          this.selectedTool = null;
          this.updateSelectedToolUI();
          this.setFeedback("Herramienta deseleccionada.");
        } else {
          this.selectedTool = toolId;
          this.updateSelectedToolUI();
          const toolObj = this.getAllToolsForCategory().find((x) => x.id === toolId);
          this.setFeedback(`${toolObj?.name || toolId} seleccionado. Haz clic o arrástralo sobre una zona del paciente.`);
        }
      });

      btn.addEventListener("dragstart", (e) => {
        const toolId = btn.dataset.tool;
        this.selectedTool = toolId;
        this.updateSelectedToolUI();
        e.dataTransfer.setData("text/plain", toolId);
        e.dataTransfer.effectAllowed = "copy";
      });
    });
  }

  updateSelectedToolUI() {
    this.toolList?.querySelectorAll(".tool").forEach((el) => {
      el.classList.toggle("selected", el.dataset.tool === this.selectedTool);
    });

    if (this.selectedToolPill) {
      if (!this.selectedTool) {
        this.selectedToolPill.classList.add("hidden");
        this.selectedToolPill.textContent = "Ninguno";
      } else {
        const toolObj = this.getAllToolsForCategory().find((x) => x.id === this.selectedTool);
        this.selectedToolPill.classList.remove("hidden");
        this.selectedToolPill.textContent = `Activo: ${toolObj?.name || this.selectedTool} ✕`;
      }
    }
  }

  /**
   * Actualiza visualmente la ropa del paciente (íntegra vs cortada con tijeras)
   */
  renderClothingState() {
    if (!this.patientSvg) return;
    Object.keys(this.clothingState).forEach((zone) => {
      const isCut = this.clothingState[zone] === "cut";
      const intactEl = this.patientSvg.querySelector(`[data-clothing-intact="${zone}"]`);
      const cutEl = this.patientSvg.querySelector(`[data-clothing-cut="${zone}"]`);
      if (intactEl) intactEl.classList.toggle("hidden", isCut);
      if (cutEl) cutEl.classList.toggle("hidden", !isCut);
    });
  }

  /**
   * Dibuja gráficamente los materiales aplicados tanto en el paciente 2D como en el mapa corporal
   */
  renderVisualTreatments() {
    const coordsMain = window.EMS_DATA.bodyPartCoords;
    const coordsMap = window.EMS_DATA.bodyMapCoords;

    // 1. Overlays en paciente central 2D
    if (this.patientTreatmentOverlays) {
      let svgHtml = "";
      Object.entries(this.zoneTreatments).forEach(([zone, items]) => {
        if (!items || items.length === 0) return;
        const c = coordsMain[zone] || { x: 160, y: 185 };
        const types = new Set(items.map((i) => i.visualType));

        if (types.has("clean")) {
          svgHtml += `<circle cx="${c.x}" cy="${c.y}" r="22" class="vis-clean-halo"></circle>`;
        }
        if (types.has("gauze")) {
          svgHtml += `<rect x="${c.x - 15}" y="${c.y - 10}" width="30" height="20" rx="4" class="vis-gauze"></rect>`;
        }
        if (types.has("hydrogel")) {
          svgHtml += `<rect x="${c.x - 16}" y="${c.y - 11}" width="32" height="22" rx="5" class="vis-hydrogel"></rect>`;
        }
        if (types.has("bandage")) {
          svgHtml += `
            <g transform="translate(${c.x}, ${c.y})">
              <rect x="-18" y="-8" width="36" height="16" rx="3" class="vis-bandage"></rect>
              <line x1="-16" y1="-6" x2="16" y2="6" class="vis-bandage-stripe"></line>
              <line x1="-16" y1="6" x2="16" y2="-6" class="vis-bandage-stripe"></line>
            </g>
          `;
        }
        if (types.has("tourniquet")) {
          const ty = zone.includes("leg") ? c.y - 45 : c.y - 34;
          svgHtml += `
            <g transform="translate(${c.x}, ${ty})">
              <rect x="-19" y="-5" width="38" height="10" rx="2" class="vis-tourniquet"></rect>
              <rect x="-4" y="-7" width="8" height="14" rx="1.5" class="vis-tourniquet-buckle"></rect>
            </g>
          `;
        }
        if (types.has("splint")) {
          svgHtml += `
            <g transform="translate(${c.x}, ${c.y})">
              <rect x="-21" y="-34" width="6" height="68" rx="2" class="vis-splint"></rect>
              <rect x="15" y="-34" width="6" height="68" rx="2" class="vis-splint"></rect>
              <line x1="-21" y1="-16" x2="21" y2="-16" class="vis-splint-strap"></line>
              <line x1="-21" y1="16" x2="21" y2="16" class="vis-splint-strap"></line>
            </g>
          `;
        }
        if (types.has("aed")) {
          svgHtml += `
            <rect x="124" y="138" width="22" height="28" rx="3" class="vis-aed-pad"></rect>
            <rect x="174" y="196" width="22" height="28" rx="3" class="vis-aed-pad"></rect>
          `;
        }
        if (types.has("blanket")) {
          svgHtml += `<rect x="108" y="140" width="104" height="190" rx="10" class="vis-blanket"></rect>`;
        }
      });
      this.patientTreatmentOverlays.innerHTML = svgHtml;
    }

    // 2. Overlays en el mapa corporal pequeño (esquina inferior izquierda)
    if (this.bodyMapTreatments) {
      let mapHtml = "";
      Object.entries(this.zoneTreatments).forEach(([zone, items]) => {
        if (!items || items.length === 0) return;
        const c = coordsMap[zone] || { x: 110, y: 145 };
        const types = new Set(items.map((i) => i.visualType));

        if (types.has("bandage") || types.has("gauze") || types.has("hydrogel")) {
          mapHtml += `<rect x="${c.x - 11}" y="${c.y - 6}" width="22" height="12" rx="2.5" class="map-vis-wrap"></rect>`;
        }
        if (types.has("splint")) {
          mapHtml += `<rect x="${c.x - 13}" y="${c.y - 18}" width="26" height="36" rx="3" class="map-vis-splint"></rect>`;
        }
        if (types.has("tourniquet")) {
          mapHtml += `<rect x="${c.x - 12}" y="${c.y - 24}" width="24" height="6" rx="1.5" class="map-vis-tq"></rect>`;
        }
        if (types.has("aed")) {
          mapHtml += `<circle cx="${c.x}" cy="${c.y}" r="10" class="map-vis-aed"></circle>`;
        }
      });
      this.bodyMapTreatments.innerHTML = mapHtml;
    }
  }

  /**
   * Actualiza simultáneamente ropa, capas visuales, silueta, marcadores, inspector de zona y lista de lesiones
   */
  refreshBodyAndMarkers() {
    this.renderClothingState();
    this.renderVisualTreatments();

    if (this.bodyInjuryCounterBadge) {
      this.bodyInjuryCounterBadge.textContent = `${this.injuries.length} ${this.injuries.length === 1 ? "LESIÓN" : "LESIONES"}`;
    }
    if (this.topbarCaseLabel) {
      this.topbarCaseLabel.textContent = `${this.injuries.length} ${this.injuries.length === 1 ? "LESIÓN" : "LESIONES"}`;
    }

    // 1. Silueta del mapa corporal (colores de lesión y selección)
    this.bodyMap?.querySelectorAll("[data-part]").forEach((partEl) => {
      const zone = partEl.dataset.part;
      const zoneInjuries = this.injuries.filter((i) => i.zone === zone);
      partEl.classList.remove("injured", "treated", "inspected");
      if (zoneInjuries.length > 0) {
        const allTreated = zoneInjuries.every((i) => i.treated);
        partEl.classList.add(allTreated ? "treated" : "injured");
      }
      if (zone === this.inspectedZone) {
        partEl.classList.add("inspected");
      }
    });

    // 2. Zonas interactivas del paciente 2D
    this.patientHitZones?.querySelectorAll("[data-zone]").forEach((zoneEl) => {
      const zone = zoneEl.dataset.zone;
      const hasActive = this.injuries.some((i) => i.zone === zone && !i.treated);
      zoneEl.classList.toggle("zone-injured", hasActive);
      zoneEl.classList.toggle("zone-inspected", zone === this.inspectedZone);
    });

    // 3. Marcadores sobre el paciente 2D
    if (this.patientInjuryMarkers) {
      this.patientInjuryMarkers.innerHTML = this.injuries
        .map(
          (inj, idx) => `
          <g class="injury-pulse-group ${inj.treated ? "is-treated" : ""} ${inj.id === this.selectedInjuryId ? "is-selected" : ""}" transform="translate(${inj.coords.x}, ${inj.coords.y})">
            <circle r="16" class="injury-ring"></circle>
            <circle r="8.5" class="injury-core"></circle>
            <text y="3.5" text-anchor="middle" class="injury-num-label">${idx + 1}</text>
          </g>
        `
        )
        .join("");
    }

    // 4. Inspector en vivo de la zona seleccionada (ropa + material aplicado actual)
    this.renderZoneInspector();

    // 5. Lista de lesiones debajo del mapa corporal
    if (this.activeInjuriesList) {
      if (this.injuries.length === 0) {
        this.activeInjuriesList.innerHTML = `<div class="empty-list-small">Sin lesiones registradas. Pulsa "+ Añadir lesión".</div>`;
        return;
      }

      this.activeInjuriesList.innerHTML = this.injuries
        .map(
          (inj, idx) => `
          <div class="active-injury-card ${inj.id === this.selectedInjuryId ? "selected" : ""} ${inj.treated ? "treated" : ""}" data-select-injury="${inj.id}">
            <div class="active-injury-head">
              <span class="injury-pill-num">#${idx + 1}</span>
              <strong>${inj.zoneLabel}</strong>
              <span class="injury-state-tag ${inj.treated ? "ok" : "pending"}">${inj.treated ? "Tratada" : "Activa"}</span>
            </div>
            <p class="active-injury-desc">${inj.summary}</p>
            ${inj.appliedTools.length > 0 ? `<small class="applied-tools-line">Tratamiento: ${inj.appliedTools.join(" → ")}</small>` : ""}
          </div>
        `
        )
        .join("");

      this.activeInjuriesList.querySelectorAll("[data-select-injury]").forEach((card) => {
        card.addEventListener("click", () => {
          this.selectedInjuryId = card.dataset.selectInjury;
          const chosen = this.injuries.find((i) => i.id === this.selectedInjuryId);
          if (chosen) {
            this.inspectedZone = chosen.zone;
            this.refreshBodyAndMarkers();
            this.setFeedback(`Lesión #${this.injuries.indexOf(chosen) + 1} (${chosen.zoneLabel}) seleccionada.`);
          }
        });
      });
    }
  }

  /**
   * Renderiza en el panel inferior izquierdo lo que tiene actualmente la zona seleccionada
   */
  renderZoneInspector() {
    if (!this.zoneInspectorBox) return;
    const zone = this.inspectedZone || "torso";
    const zoneLabel = this.getBodyPartName(zone);
    const hasClothing = Object.prototype.hasOwnProperty.call(this.clothingState, zone);
    const clothText = !hasClothing
      ? "Sin prenda"
      : this.clothingState[zone] === "cut"
        ? "✂ Cortada / Expuesta"
        : "👕 Íntegra (cubierta)";

    const treatments = this.zoneTreatments[zone] || [];
    const zoneInjuries = this.injuries.filter((i) => i.zone === zone);

    this.zoneInspectorBox.innerHTML = `
      <div class="zone-inspector-head">
        <strong>📍 ${zoneLabel}</strong>
        <span class="cloth-badge ${this.clothingState[zone] === "cut" ? "cut" : ""}">${clothText}</span>
      </div>
      <div class="zone-inspector-body">
        <div class="zone-inspector-row">
          <span>Estado clínico:</span>
          <b>${zoneInjuries.length > 0 ? `${zoneInjuries.length} lesión(es)` : "Sin lesiones"}</b>
        </div>
        <div class="zone-inspector-row">
          <span>Material actual:</span>
          ${
            treatments.length > 0
              ? `<div class="applied-chips">${treatments.map((t) => `<span class="applied-chip">${t.toolName}</span>`).join("")}</div>`
              : `<span class="muted">Ningún material aplicado</span>`
          }
        </div>
      </div>
    `;
  }

  /**
   * Registra una herramienta o acción sobre una zona anatómica
   */
  applyToolToZone(tool, zone, targetInjury, markTreated) {
    this.inspectedZone = zone;

    // Acción especial de tijeras: cortar ropa de esa zona
    if (tool.id === "trauma_shears") {
      if (Object.prototype.hasOwnProperty.call(this.clothingState, zone)) {
        this.clothingState[zone] = "cut";
      }
    }

    // Registrar en el historial visual de la zona (evitando duplicados exactos consecutivos)
    if (!this.zoneTreatments[zone]) {
      this.zoneTreatments[zone] = [];
    }
    if (!this.zoneTreatments[zone].some((item) => item.toolId === tool.id)) {
      this.zoneTreatments[zone].push({
        toolId: tool.id,
        toolName: tool.name,
        visualType: tool.visualType || "gauze"
      });
    }

    // Registrar en la lesión concreta si existe
    if (targetInjury) {
      if (!targetInjury.appliedTools.includes(tool.name)) {
        targetInjury.appliedTools.push(tool.name);
      }
      if (markTreated) {
        targetInjury.treated = true;
      }
    }

    this.refreshBodyAndMarkers();
  }

  launchScissorsMinigame(tool, zone, zoneLabel, targetInjury) {
    this.closeMinigame();
    if (typeof window.ScissorsMinigame === "function") {
      new window.ScissorsMinigame({
        zone,
        zoneLabel,
        onComplete: () => {
          this.applyToolToZone(tool, zone, targetInjury, false);
          this.setFeedback(
            `Prenda cortada en ${zoneLabel}. Zona expuesta lista para aplicar tratamiento.`,
            true
          );
        },
        onCancel: () => {
          this.setFeedback(`Corte cancelado en ${zoneLabel}.`);
        }
      });
    } else {
      this.applyToolToZone(tool, zone, targetInjury, false);
    }
  }

  openToolInteraction(toolId, targetZone) {
    const tool = this.getAllToolsForCategory().find((t) => t.id === toolId);
    if (!tool) return;

    const zone = targetZone || this.inspectedZone || this.injuries.find((i) => i.id === this.selectedInjuryId)?.zone || "torso";
    const zoneLabel = this.getBodyPartName(zone);
    const matchingInjuries = this.injuries.filter((i) => i.zone === zone);
    const targetInjury = matchingInjuries[0] || null;

    const isShears = tool.id === "trauma_shears";
    const hasClothing = Object.prototype.hasOwnProperty.call(this.clothingState, zone);
    const clothIntact = hasClothing && this.clothingState[zone] === "intact";

    // 1. Tijeras de trauma sobre ropa íntegra -> Minijuego de corte
    if (isShears && clothIntact) {
      this.launchScissorsMinigame(tool, zone, zoneLabel, targetInjury);
      return;
    }

    // 2. Suero fisiológico -> Minijuego de irrigación y arrastre hacia abajo
    if (tool.id === "saline" && typeof window.SalineMinigame === "function") {
      this.closeMinigame();
      const woundType = targetInjury?.attributes?.woundType ||
                        (this.categoryKey === "quemaduras" ? "Quemadura / Erosión extensa" : "Laceración / Corte inciso");
      const contamination = targetInjury?.attributes?.contamination || "Con suciedad / tierra superficial";
      new window.SalineMinigame({
        zone,
        zoneLabel,
        woundType,
        contamination,
        onComplete: () => {
          this.applyToolToZone(tool, zone, targetInjury, false);
          this.setFeedback(
            `Lavado con suero fisiológico completado en ${zoneLabel}. Suciedad arrastrada y herida limpia.`,
            true
          );
        },
        onCancel: () => {
          this.setFeedback(`Irrigación con suero cancelada en ${zoneLabel}.`);
        }
      });
      return;
    }

    // 3. Clorhexidina -> Minijuego de pulverización orgánica por cargas
    if (tool.id === "chlorhexidine" && typeof window.ChlorhexidineMinigame === "function") {
      this.closeMinigame();
      const woundType = targetInjury?.attributes?.woundType || "Laceración / Corte inciso";
      new window.ChlorhexidineMinigame({
        zone,
        zoneLabel,
        woundType,
        onComplete: () => {
          this.applyToolToZone(tool, zone, targetInjury, false);
          this.setFeedback(
            `Desinfección con clorhexidina completada en ${zoneLabel}. Carga bacteriana eliminada.`,
            true
          );
        },
        onCancel: () => {
          this.setFeedback(`Desinfección con clorhexidina cancelada en ${zoneLabel}.`);
        }
      });
      return;
    }

    // 4. Gasas y apósitos -> Minijuego de absorción y fijación con esparadrapo
    if (tool.visualType === "gauze" && typeof window.GauzeMinigame === "function") {
      this.closeMinigame();
      const woundType =
        targetInjury?.attributes?.woundType ||
        (this.categoryKey === "quemaduras"
          ? "Quemadura / Erosión extensa"
          : "Laceración / Corte inciso");
      new window.GauzeMinigame({
        zone,
        zoneLabel,
        woundType,
        onComplete: () => {
          this.applyToolToZone(tool, zone, targetInjury, false);
          this.setFeedback(
            `Colocación y fijación de ${tool.name.toLowerCase()} completada en ${zoneLabel}.`,
            true
          );
        },
        onCancel: () => {
          this.setFeedback(`Aplicación de ${tool.name.toLowerCase()} cancelada en ${zoneLabel}.`);
        }
      });
      return;
    }

    // 5. Vendajes -> Minijuego de vendaje compresivo / fijación circular
    if (tool.visualType === "bandage" && typeof window.BandageMinigame === "function") {
      this.closeMinigame();
      new window.BandageMinigame({
        zone,
        zoneLabel,
        onComplete: () => {
          this.applyToolToZone(tool, zone, targetInjury, true);
          this.setFeedback(
            `Vendaje con ${tool.name.toLowerCase()} completado en ${zoneLabel}. Lesión estabilizada.`,
            true
          );
        },
        onCancel: () => {
          this.setFeedback(`Vendaje cancelado en ${zoneLabel}.`);
        }
      });
      return;
    }

    // 6. Medicación inyectable -> Minijuego de punción e inyección estable
    if (["txa", "analgesic_iv", "adrenaline"].includes(tool.id) && typeof window.InjectionMinigame === "function") {
      this.closeMinigame();
      new window.InjectionMinigame({
        zone: zoneLabel,
        onComplete: () => {
          this.applyToolToZone(tool, zone, targetInjury, false);
          this.setFeedback(
            `Administración de ${tool.name} completada en ${zoneLabel}.`,
            true
          );
        },
        onCancel: () => {
          this.setFeedback(`Administración de ${tool.name} cancelada en ${zoneLabel}.`);
        }
      });
      return;
    }

    // 7. Torniquete -> Tu nuevo minijuego
    if (tool.id === "tourniquet" && typeof window.TourniquetMinigame === "function") {
      this.closeMinigame();
      new window.TourniquetMinigame({
        zone,
        zoneLabel,
        onComplete: () => {
          this.applyToolToZone(tool, zone, targetInjury, true);
          this.setFeedback(
            `Torniquete aplicado correctamente en ${zoneLabel}. Hemorragia controlada.`,
            true
          );
        },
        onCancel: () => {
          this.setFeedback(`Aplicación de torniquete cancelada en ${zoneLabel}.`);
        }
      });
      return;
    }

    // 8. Desfibrilador (DEA) -> Minijuego de colocación de parches, análisis ECG y descarga
    if (tool.id === "aed" && typeof window.AEDMinigame === "function") {
      if (hasClothing && clothIntact) {
        this.setFeedback(
          `Debes cortar primero la camiseta en ${zoneLabel} con las tijeras de trauma para colocar los parches del DEA.`,
          false
        );
        return;
      }

      this.closeMinigame();
      const circulation =
        targetInjury?.attributes?.circulation || "Sin pulso · Ritmo desfibrilable (FV/TVSP)";

      new window.AEDMinigame({
        zone,
        zoneLabel,
        circulation,
        onComplete: () => {
          this.applyToolToZone(tool, zone, targetInjury, true);
          this.setFeedback(
            `Desfibrilador (DEA) aplicado en ${zoneLabel}. Parches colocados y ritmo analizado.`,
            true
          );
        },
        onCancel: () => {
          this.setFeedback(`Uso del DEA cancelado en ${zoneLabel}.`);
        }
      });
      return;
    }

    // 9. Linterna pupilar -> Minijuego de valoración neurológica
    if (tool.id === "penlight" && typeof window.PupillaryLightMinigame === "function") {
      this.closeMinigame();

      new window.PupillaryLightMinigame({
        onComplete: () => {
          this.setFeedback(
            `Valoración pupilar completada en ${zoneLabel}.`,
            true
          );
        },
        onCancel: () => {
          this.setFeedback(
            `Valoración pupilar cancelada en ${zoneLabel}.`
          );
        }
      });
      return;
    }

    this.minigameBadge.textContent = `${tool.sectionLabel.toUpperCase()} · ACCIÓN CLÍNICA`;
    this.minigameTitle.textContent = isShears
      ? `Cortar ropa en ${zoneLabel}`
      : `Aplicar ${tool.name} en ${zoneLabel}`;
    this.minigameDescription.textContent = isShears
      ? (clothIntact
          ? `Exponer ${zoneLabel} cortando la prenda con tijeras de trauma para visualizar y tratar la lesión.`
          : `La ropa en ${zoneLabel} ya ha sido cortada y la zona está expuesta.`)
      : targetInjury
        ? `Lesión en ${zoneLabel}: ${targetInjury.summary}`
        : `Aplicación sobre ${zoneLabel}.`;

    if (typeof this.handler.renderProcedure === "function") {
      this.handler.renderProcedure({
        shell: this,
        tool,
        zone,
        zoneLabel,
        targetInjury,
        stageSlot: this.minigameStageSlot,
        footerSlot: this.minigameFooter
      });
    } else {
      this.renderDefaultProcedure(tool, zone, zoneLabel, targetInjury);
    }

    this.minigameDock.classList.remove("hidden");
  }

  renderDefaultProcedure(tool, zone, zoneLabel, targetInjury) {
    const isShears = tool.id === "trauma_shears";
    const clothWarning = !isShears && this.clothingState[zone] === "intact"
      ? `<div class="cloth-warning-note">💡 Consejo: La ropa en <b>${zoneLabel}</b> sigue íntegra. Puedes cortarla primero con las <b>Tijeras de trauma</b>.</div>`
      : "";

    this.minigameStageSlot.innerHTML = `
      <div class="procedure-box">
        <div class="placeholder-icon">${tool.symbol}</div>
        <strong>${tool.name} · ${tool.role}</strong>
        <span>Zona de aplicación: <b>${zoneLabel}</b></span>
        ${clothWarning}
        ${
          targetInjury && !isShears
            ? `<div class="target-injury-detail">${targetInjury.summary}</div>
               <label class="checkbox-treat-row">
                 <input type="checkbox" id="markInjuryTreatedChk" ${targetInjury.treated ? "checked" : ""}>
                 <span>Marcar lesión como estabilizada / tratada</span>
               </label>`
            : ""
        }
      </div>
    `;

    this.minigameFooter.innerHTML = `
      <button type="button" class="secondary-btn" id="procCancelBtn">Cancelar</button>
      <button type="button" class="primary-button" id="procConfirmBtn">${isShears ? "Cortar ropa ✂" : "Aplicar material ✓"}</button>
    `;

    document.getElementById("procCancelBtn")?.addEventListener("click", () => this.closeMinigame());
    document.getElementById("procConfirmBtn")?.addEventListener("click", () => {
      if (isShears && Object.prototype.hasOwnProperty.call(this.clothingState, zone)) {
        this.launchScissorsMinigame(tool, zone, zoneLabel, targetInjury);
        return;
      }
      const chk = document.getElementById("markInjuryTreatedChk");
      this.applyToolToZone(tool, zone, targetInjury, Boolean(chk && chk.checked));
      this.closeMinigame();
      this.setFeedback(
        isShears
          ? `Ropa cortada en ${zoneLabel}. Zona expuesta lista para tratamiento.`
          : `${tool.name} aplicado en ${zoneLabel}.`,
        true
      );
    });
  }

  closeMinigame() {
    this.minigameDock?.classList.add("hidden");
  }

  renderSteps() {
    const steps = this.categoryData.steps || [];
    this.stepCounter.textContent = `${String(this.currentStep + 1).padStart(2, "0")} / ${String(steps.length).padStart(2, "0")}`;
    this.stepTitle.textContent = steps[this.currentStep] || "Tratamiento";
    this.stepDescription.textContent =
      "Sigue la secuencia de tratamiento sobre la zona lesionada usando el material específico de la categoría.";

    const pct = steps.length > 0 ? (this.currentStep / steps.length) * 100 : 0;
    this.progressBar.style.width = `${pct}%`;

    this.stepList.innerHTML = steps
      .map(
        (stepText, index) => `
        <div class="step-item ${index === this.currentStep ? "active" : index < this.currentStep ? "done" : ""}">
          <span class="step-number">${index < this.currentStep ? "✓" : index + 1}</span>
          <span>${stepText}</span>
        </div>
      `
      )
      .join("");
  }

  setFeedback(message, showContinue = false) {
    if (this.feedbackText) this.feedbackText.textContent = message;
    if (this.continueButton) {
      this.continueButton.classList.toggle("hidden", !showContinue);
    }
  }

  getBodyPartName(partKey) {
    return window.EMS_DATA?.bodyPartLabels?.[partKey] || partKey;
  }
}

window.EMSGameShell = EMSGameShell;