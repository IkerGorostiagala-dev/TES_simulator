/**
 * EMS SIMULATOR — MINIJUEGO DESFIBRILADOR
 */

class AEDMinigame {
  constructor(options = {}) {
    this.zone = options.zone || "torso";
    this.zoneLabel = options.zoneLabel || "Tórax";

    this.onComplete = options.onComplete;
    this.onCancel = options.onCancel;

    this.language = "esp";
    this.state = "pads";
    this.powered = false;

    this.padsPlaced = { pad1: false, pad2: false };
    this.selectedPad = null;

    this.pulseSelected = false;
    this.pulseMenuOpen = false;
    this.pulseType = "asystole";
    this.currentPulse = null;

    this.chargeOptions = [0, 10, 25, 50, 75, 100, 125, 150, 175, 200];
    this.selectedCharge = 0;
    this.targetCharge = 0;
    this.chargeAccuracy = 0;

    // BPN: valor de energía recomendado para este episodio.
    this.bpnValue = 150;

    // Progreso especial del ritmo sin pulso.
    this.pulseProgress = 0;
    this.stablePulse = false;

    this.chargeLights = 0;
    this.chargeStartedAt = null;
    this.chargeTimers = [];
    this.charging = false;

    this.charged = false;
    this.completed = false;
    this.destroyed = false;
    this.result = null;

    this.ecgPhase = 0;
    this.elapsed = 0;

    this.pulseOptions = [
      {
        id: "asystole",
        name: "Sin pulso",
        shockable: true,
        target: 150,
        rate: 0
      },
      {
        id: "vfib",
        name: "Mucho pulso sin sentido - Fibrilación ventricular",
        shockable: true,
        target: 150,
        rate: 0
      },
      {
        id: "vt",
        name: "Mucho pulso con sentido - Taquicardia ventricular",
        shockable: true,
        target: 175,
        rate: 0
      }
    ];

    this.targets = {
      pad1: { x: 265, y: 235, r: 55, label: "1" },
      pad2: { x: 405, y: 435, r: 55, label: "2" }
    };

    this.canvasWidth = 1500;
    this.canvasHeight = 760;

    this.rafId = null;
    this.resultTimer = null;

    this.buildModal();
    this.bindEvents();
    this.updateButtons();
    this.startLoop();
  }

  //Tercer parametro sin "", numero entero
  playSound(lang, fileName, volume = 0.65) {
    return new Promise((resolve) => {
      try {
        const folders = {
          esp: "spanish",
          ingl: "english",
          com: "common"
        };

        let soundPath = "default.mp3";

        if (lang && fileName && folders[lang]) {
          const cleanName = String(fileName).replace(/\.mp3$/i, "");
          soundPath = `../../multimedia/sounds/minigames/soporte-vital/desfibrilador/${folders[lang]}/${cleanName}.mp3`;
        }

        const audio = new Audio(soundPath);
        audio.volume = typeof volume === "number"
          ? Math.max(0, Math.min(1, volume))
          : 0.65;

        audio.addEventListener("ended", resolve, { once: true });
        audio.addEventListener("error", resolve, { once: true });
        audio.play().catch(resolve);
      } catch (error) {
        resolve();
      }
    });
  }

  toggleLanguage() {
    this.language = this.language === "esp" ? "ingl" : "esp";

    if (this.languageBtn) {
      this.languageBtn.textContent = this.language === "esp" ? "🇪🇸" : "🇺🇸";
      this.languageBtn.style.background =
        this.language === "esp" ? "#075985" : "#854d0e";
      this.languageBtn.style.borderColor =
        this.language === "esp" ? "#38bdf8" : "#facc15";
    }
  }

  escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  getPadsCount() {
    return Number(this.padsPlaced.pad1) + Number(this.padsPlaced.pad2);
  }

  getPadsReady() {
    return this.padsPlaced.pad1 && this.padsPlaced.pad2;
  }

  getSelectedPulse() {
    return this.pulseOptions.find(pulse => pulse.id === this.pulseType);
  }

  // =====================================================
  // INTERFAZ
  // =====================================================

  buildModal() {
    document.getElementById("aedMinigameOverlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "aedMinigameOverlay";

    overlay.style.cssText = `
      position:fixed;
      inset:0;
      z-index:99999;
      background:rgba(0,0,0,.96);
      display:flex;
      align-items:center;
      justify-content:center;
      padding:6px;
      box-sizing:border-box;
      font-family:Arial,sans-serif;
      color:#e5e7eb;
      user-select:none;
    `;

    overlay.innerHTML = `
      <div id="aedMainWindow" style="
        width:99vw;
        height:98vh;
        max-width:2200px;
        background:#101820;
        border:2px solid #344454;
        border-radius:10px;
        overflow:hidden;
        display:flex;
        flex-direction:column;
        box-sizing:border-box;
        box-shadow:0 20px 100px #000;
      ">

        <div style="
          min-height:58px;
          padding:8px 18px;
          background:#1b2732;
          border-bottom:1px solid #394957;
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:12px;
          flex-shrink:0;
          box-sizing:border-box;
        ">
          <div>
            <div style="color:#7dd3fc;font-size:10px;letter-spacing:2px;font-weight:bold;">
              EMS SIMULATOR / SOPORTE VITAL
            </div>
            <div style="font-size:19px;font-weight:bold;margin-top:4px;">
              DESFIBRILADOR EXTERNO
            </div>
            <div style="font-size:11px;color:#94a3b8;margin-top:2px;">
              Zona: ${this.escapeHTML(this.zoneLabel)}
            </div>
          </div>

          <button id="aedCloseBtn" style="
            width:38px;height:38px;display:flex;align-items:center;
            justify-content:center;padding:0;background:#334155;
            border:1px solid #64748b;border-radius:5px;color:white;
            font-size:23px;line-height:1;cursor:pointer;flex-shrink:0;
          ">×</button>
        </div>

        <div style="
          display:flex;justify-content:space-between;align-items:center;
          flex-wrap:wrap;gap:8px;padding:8px 16px;background:#131e28;
          border-bottom:1px solid #34404c;flex-shrink:0;box-sizing:border-box;
        ">
          <div id="aedInstruction" style="
            flex:1;min-width:220px;font-size:12px;color:#cbd5e1;line-height:1.4;
          ">
            PASO 1 — Selecciona el parche 1 y colócalo en la zona 1.
          </div>

          <div style="display:flex;gap:8px;align-items:center;flex-shrink:0;">
            <div id="aedPadsCounter" style="
              padding:7px 10px;border-radius:4px;background:#263747;
              color:#7dd3fc;font-size:11px;font-weight:bold;white-space:nowrap;
            ">PARCHES: 0 / 2</div>

            <div id="aedStatus" style="
              padding:7px 10px;border-radius:4px;background:#3a2525;
              color:#fca5a5;font-size:11px;font-weight:bold;white-space:nowrap;
            ">APAGADO</div>
          </div>
        </div>

        <div style="
          flex:1;min-height:0;padding:6px;background:#080d12;
          display:flex;overflow:hidden;box-sizing:border-box;
        ">
          <div id="aedCanvasWrap" style="
            position:relative;flex:1;min-width:0;min-height:0;
            overflow:hidden;background:#101820;border-radius:6px;
          ">
            <canvas id="aedGameCanvas"
              width="1500" height="760"
              style="
                display:block;width:100%;height:100%;background:#101820;
                cursor:pointer;touch-action:manipulation;
              ">
            </canvas>

            <button id="aedLanguageBtn" style="
              position:absolute;left:50%;top:6.5%;height:3%;
              min-width:55px;padding:0 12px;display:flex;
              align-items:center;justify-content:center;
              border:2px solid #38bdf8;background:#075985;color:white;
              font-size:clamp(10px,0.9vw,13px);font-weight:bold;
              border-radius:4px;cursor:pointer;box-shadow:0 2px 5px #000;
              z-index:6;
            ">🇪🇸</button>

            <div style="
              position:absolute;left:70.5%;top:4.7%;width:25%;height:5.5%;
              display:flex;gap:6px;align-items:center;justify-content:flex-end;
              pointer-events:none;
            ">
              <button id="aedPulseBtn" style="
                pointer-events:auto;height:82%;padding:0 10px;
                display:flex;align-items:center;justify-content:center;
                border:2px solid #a3a3a3;background:#202a32;color:#e5e7eb;
                font-size:clamp(9px,0.85vw,12px);font-weight:bold;
                white-space:nowrap;border-radius:4px;cursor:pointer;
                box-shadow:0 2px 5px #000;
              ">SET PULSE ▾</button>

              <button id="aedPowerBtn" style="
                pointer-events:auto;height:82%;aspect-ratio:1/1;min-width:30px;
                padding:0;display:flex;align-items:center;justify-content:center;
                border:2px solid #16a34a;background:#166534;color:white;
                font-size:clamp(12px,1.1vw,18px);font-weight:bold;
                border-radius:4px;cursor:pointer;box-shadow:0 2px 5px #000;
              ">𝐎𝐍</button>
            </div>

            <div id="aedPulseForm" style="
              display:none;position:absolute;left:78%;top:11.5%;width:19%;
              padding:10px;box-sizing:border-box;background:#101820;
              border:2px solid #94a3b8;border-radius:5px;z-index:5;
              box-shadow:0 5px 20px #000;
            ">
              <div style="
                font-size:11px;color:#7dd3fc;font-weight:bold;margin-bottom:7px;
              ">SELECCIONAR RITMO</div>

              <select id="aedPulseSelect" style="
                width:100%;padding:8px;background:#020617;color:white;
                border:1px solid #64748b;border-radius:3px;font-size:12px;
                box-sizing:border-box;
              ">
                ${this.pulseOptions.map(pulse => `
                  <option value="${pulse.id}">${pulse.name}</option>
                `).join("")}
              </select>

              <button id="aedPulseApply" style="
                width:100%;margin-top:7px;padding:8px;background:#075985;
                color:white;border:1px solid #38bdf8;border-radius:3px;
                font-weight:bold;font-size:11px;cursor:pointer;
              ">CONFIRMAR RITMO</button>
            </div>

            <div style="
              position:absolute;left:68%;top:71%;width:29%;height:19%;
              display:flex;align-items:center;justify-content:center;
              gap:15%;pointer-events:none;
            ">
              <button id="aedChargeBtn" disabled style="
                pointer-events:auto;width:23%;height:67%;padding:7px;
                display:flex;flex-direction:column;align-items:center;
                justify-content:center;line-height:1.15;
                border:3px solid #64748b;background:#26323d;color:#94a3b8;
                font-weight:bold;border-radius:10px;cursor:not-allowed;
                font-size:clamp(10px,1.2vw,17px);box-shadow:0 3px 7px #000;
              ">🗲<br></button>

              <button id="aedShockBtn" disabled style="
                pointer-events:auto;width:23%;height:67%;padding:7px;
                display:flex;flex-direction:column;align-items:center;
                justify-content:center;line-height:1.15;
                border:3px solid #c59e00;background:#fcca01;color:#fca5a5;
                font-weight:bold;border-radius:10px;cursor:not-allowed;
                font-size:clamp(10px,1.2vw,17px);box-shadow:0 3px 7px #000;
              ">⚡<br>SHOCK</button>
            </div>
          </div>
        </div>

        <div style="
          display:flex;justify-content:flex-end;align-items:center;
          padding:6px 16px;background:#17222c;
          border-top:1px solid #34404c;flex-shrink:0;box-sizing:border-box;
        ">
          <div style="font-size:10px;color:#94a3b8;margin-right:auto;">
            EMS SIMULATOR · ENTRENAMIENTO DE DESFIBRILACIÓN
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    this.overlay = overlay;
    this.canvas = overlay.querySelector("#aedGameCanvas");
    this.ctx = this.canvas.getContext("2d");

    this.instructionEl = overlay.querySelector("#aedInstruction");
    this.statusEl = overlay.querySelector("#aedStatus");
    this.padsCounterEl = overlay.querySelector("#aedPadsCounter");

    this.powerBtn = overlay.querySelector("#aedPowerBtn");
    this.pulseBtn = overlay.querySelector("#aedPulseBtn");
    this.chargeBtn = overlay.querySelector("#aedChargeBtn");
    this.shockBtn = overlay.querySelector("#aedShockBtn");

    this.languageBtn = overlay.querySelector("#aedLanguageBtn");

    this.pulseForm = overlay.querySelector("#aedPulseForm");
    this.pulseSelect = overlay.querySelector("#aedPulseSelect");
    this.pulseApply = overlay.querySelector("#aedPulseApply");
  }

  // =====================================================
  // EVENTOS
  // =====================================================

  bindEvents() {
    this.languageBtn.onclick = () => this.toggleLanguage();

    this.overlay.querySelector("#aedCloseBtn").onclick = () => {
      this.playSound(this.language);
      this.destroy(true);
    };

    this.powerBtn.onclick = () => {
      this.playSound("com", "btn_on_off", 0.3);

      if (this.completed || !this.getPadsReady()) {
        this.setInstruction("Primero coloca correctamente los dos parches.");
        return;
      }

      if (this.powered) {
        this.chargeTimers.forEach(timer => clearTimeout(timer));
        this.chargeTimers = [];

        this.charging = false;
        this.chargeLights = 0;
        this.chargeStartedAt = null;

        this.powered = false;
        this.pulseSelected = false;
        this.currentPulse = null;
        this.charged = false;
        this.state = "pads";

        this.powerBtn.style.background = "#166534";
        this.powerBtn.style.borderColor = "#16a34a";

        this.statusEl.textContent = "APAGADO";
        this.statusEl.style.background = "#3a2525";
        this.statusEl.style.color = "#fca5a5";

        this.pulseForm.style.display = "none";
        this.pulseMenuOpen = false;
        this.pulseBtn.textContent = "SET PULSE ▾";

        this.setInstruction(
          "Equipo apagado. Puedes volver a encenderlo cuando quieras. El progreso del paciente se conserva."
        );
      } else {
        this.powered = true;
        this.state = "powered";

        this.powerBtn.style.background = "#991b1b";
        this.powerBtn.style.borderColor = "#ef4444";

        this.statusEl.textContent = "ENCENDIDO";
        this.statusEl.style.background = "#14532d";
        this.statusEl.style.color = "#86efac";

        this.setInstruction(
          "Equipo encendido. Pulsa SET PULSE para seleccionar el ritmo."
        );
      }

      this.updateButtons();
    };

    this.pulseBtn.onclick = () => {
      this.playSound(this.language);

      if (!this.powered || !this.getPadsReady() || this.completed) {
        this.setInstruction(
          "Coloca los dos parches y enciende el equipo antes de configurar el ritmo."
        );
        return;
      }

      this.pulseMenuOpen = !this.pulseMenuOpen;
      this.pulseForm.style.display = this.pulseMenuOpen ? "block" : "none";
      this.pulseBtn.textContent = this.pulseMenuOpen ? "SET PULSE ▴" : "SET PULSE ▾";
    };

    this.pulseApply.onclick = () => {
      if (!this.powered || !this.getPadsReady() || this.completed) return;

      if (this.language === "esp") {
        this.playSound(this.language, "analizando_el_ritmo_cardiaco")
          .then(() => this.playSound(this.language, "no_toque_al_paciente"));
      } else {
        this.playSound(this.language, "analyzing_now_stand_clear");
      }

      this.chargeTimers.forEach(timer => clearTimeout(timer));
      this.chargeTimers = [];

      this.charging = false;
      this.chargeLights = 0;
      this.chargeStartedAt = null;
      this.charged = false;

      const previousPulse = this.pulseType;
      this.pulseType = this.pulseSelect.value;
      this.currentPulse = this.getSelectedPulse();
      this.pulseSelected = true;
      this.selectedCharge = 0;

      // Opciones específicas de carga para cada tipo de ritmo.
      // En sin pulso se limita la ruleta a 75 para favorecer
      // una recuperación progresiva y evitar cargas excesivas.
      this.chargeOptions = [0, 10, 25, 50, 75, 100, 125, 150, 175, 200];
      // BPM aleatorios según el ritmo seleccionado.
      if (this.pulseType === "vfib") {
        this.currentPulse.rate = 180 + Math.floor(Math.random() * 121);
      } else if (this.pulseType === "vt") {
        this.currentPulse.rate = 150 + Math.floor(Math.random() * 71);
      } else {
        this.currentPulse.rate = 0;
      }

      // Al entrar por primera vez en sin pulso empieza desde cero.
      // Si se vuelve a seleccionar durante la misma sesión, conserva el progreso.
      if (this.pulseType === "asystole" && previousPulse !== "asystole") {
        this.pulseProgress = 0;
        this.stablePulse = false;
      }

      // Valor de energía recomendado que muestra el apartado BPN.
      this.bpnValue = 110 + Math.floor(Math.random() * 76);

      const offset = Math.random() < 0.5 ? -1 : 1;

      this.targetCharge = Math.max(
        1,
        Math.min(
          199,
          this.currentPulse.target + offset * (3 + Math.floor(Math.random() * 8))
        )
      );

      this.pulseForm.style.display = "none";
      this.pulseMenuOpen = false;
      this.pulseBtn.textContent = "SET PULSE ▾";

      this.statusEl.textContent = "RITMO CONFIGURADO";
      this.statusEl.style.background = "#164e63";
      this.statusEl.style.color = "#7dd3fc";

      if (this.pulseType === "asystole") {
        this.setInstruction(
          `Sin pulso detectado. El objetivo es recuperar progresivamente un ritmo estable. Progreso actual: ${Math.round(this.pulseProgress)}%.`
        );
      } else {
        this.setInstruction(
          `Ritmo seleccionado: ${this.currentPulse.name}. Ajusta la ruleta y pulsa CHARGE.`
        );
      }

      this.updateButtons();
    };

    // =====================================================
    // CARGA
    // =====================================================

    this.chargeBtn.onclick = () => {
      if (
        !this.powered ||
        !this.pulseSelected ||
        this.charged ||
        this.charging ||
        this.completed ||
        !this.getPadsReady()
      ) return;

      this.calculateAccuracy();

      if (this.language === "esp") {
        this.playSound(this.language, "se_carga_el_aparato")
          .then(() => this.playSound("com", "charging1"))
          .then(() => this.playSound(this.language, "de_una_descarga_ahora"));
      } else {
        this.playSound("com", "charging1")
          .then(() => this.playSound(this.language, "stand_clear_push_to_shock"));
      }

      this.chargeLights = 0;
      this.chargeStartedAt = Date.now();
      this.charging = true;
      this.charged = false;
      this.state = "charging";

      this.statusEl.textContent = "CARGANDO...";
      this.statusEl.style.background = "#78350f";
      this.statusEl.style.color = "#fcd34d";

      this.setInstruction("Cargando equipo. Espera a que se enciendan todas las luces.");
      this.updateButtons();

      this.chargeTimers = [];

      for (let i = 1; i <= 5; i++) {
        const timer = setTimeout(() => {
          if (this.destroyed || !this.charging) return;

          this.chargeLights = i;

          if (i === 5) {
            this.charging = false;
            this.charged = true;
            this.state = "charged";

            this.statusEl.textContent = "CARGA LISTA";
            this.statusEl.style.background = "#14532d";
            this.statusEl.style.color = "#86efac";

            this.setInstruction(
              "Equipo cargado. Comprueba el entorno y pulsa SHOCK para administrar la descarga."
            );

            this.updateButtons();
          }
        }, i * 2000);

        this.chargeTimers.push(timer);
      }
    };

    this.shockBtn.onclick = async () => {
    if (!this.charged || this.completed) return;

    // Reproducir el sonido de la descarga y esperar a que termine
    // Si está en español, reproducir primero el aviso de descarga
    if (this.language === "esp") {
      await this.playSound(this.language, "mantengase_alejado_del_paciente");
    }

    // Reproducir el sonido de la descarga y esperar a que termine
    await this.playSound("com", "shock1");

    // Ejecutar el resultado de la descarga (éxito o fallo)
    this.performShock();

    // Después del resultado, anunciar que se ha administrado la descarga
    if (this.language === "esp") {
      await this.playSound(this.language, "se_dio_una_descarga");
    }
    // Mostrar el resultado: éxito o fallo
    this.performShock();
    };

    this._onCanvasClick = (event) => {
      if (this.completed || this.destroyed) return;

      const rect = this.canvas.getBoundingClientRect();
      const mx = (event.clientX - rect.left) * (this.canvasWidth / rect.width);
      const my = (event.clientY - rect.top) * (this.canvasHeight / rect.height);

      if (
        this.pulseSelected &&
        this.powered &&
        !this.charged &&
        !this.charging &&
        this.isInsideDial(mx, my)
      ) {
        this.playSound("com", "btn_ruleta", 0.3);
        this.nextChargeOption();
        return;
      }

      if (this.getPadsReady() || this.powered) return;

      if (
        !this.padsPlaced.pad1 &&
        mx >= 530 && mx <= 650 &&
        my >= 170 && my <= 330
      ) {
        this.selectedPad = "pad1";
        this.playSound("com","velcro1",0.1);
        this.setInstruction(
          "Parche 1 seleccionado. Ahora pulsa en el círculo 1 del pecho."
        );
        return;
      }

      if (
        !this.padsPlaced.pad2 &&
        mx >= 530 && mx <= 650 &&
        my >= 385 && my <= 545
      ) {
        this.selectedPad = "pad2";
        this.playSound("com","velcro1",0.1);
        this.setInstruction(
          "Parche 2 seleccionado. Ahora pulsa en el círculo 2 del pecho."
        );
        return;
      }

      if (!this.selectedPad) {
        this.setInstruction(
          "Selecciona primero el parche 1 o el parche 2 que aparece a la derecha del pecho."
        );
        return;
      }

      const target = this.targets[this.selectedPad];
      const distance = Math.hypot(mx - target.x, my - target.y);

      if (distance > target.r + 25) {
        this.setInstruction(
          this.selectedPad === "pad1"
            ? "Coloca el parche 1 dentro del círculo marcado con el número 1."
            : "Coloca el parche 2 dentro del círculo marcado con el número 2."
        );
        return;
      }

      const placedKey = this.selectedPad;
      this.padsPlaced[placedKey] = true;
      this.selectedPad = null;

      this.playSound(this.language);

      const count = this.getPadsCount();
      this.padsCounterEl.textContent = `PARCHES: ${count} / 2`;

      if (count === 1) {
        this.setInstruction(
          "Primer parche colocado. Selecciona el otro parche y colócalo en su zona numerada."
        );
      } else {
        this.setInstruction(
          "¡LOS DOS PARCHES ESTÁN COLOCADOS! Enciende el equipo para continuar."
        );

        this.statusEl.textContent = "PARCHES CONECTADOS";
        this.statusEl.style.background = "#164e63";
        this.statusEl.style.color = "#7dd3fc";
      }

      this.updateButtons();
    };

    this.canvas.addEventListener("click", this._onCanvasClick);
  }

  // =====================================================
  // RULETA
  // =====================================================

  isInsideDial(x, y) {
    return Math.hypot(x - 900, y - 500) <= 125;
  }

  nextChargeOption() {
    const currentIndex = this.chargeOptions.indexOf(this.selectedCharge);
    const nextIndex = (currentIndex + 1) % this.chargeOptions.length;

    this.selectedCharge = this.chargeOptions[nextIndex];
    this.updateChargeUI();
  }

  // =====================================================
  // BOTONES Y ESTADOS
  // =====================================================

  updateButtons() {
    const padsReady = this.getPadsReady();

    this.pulseBtn.disabled = !this.powered || !padsReady || this.completed;
    this.pulseBtn.style.opacity = this.pulseBtn.disabled ? "0.4" : "1";
    this.pulseBtn.style.cursor = this.pulseBtn.disabled ? "not-allowed" : "pointer";

    this.chargeBtn.disabled =
      !this.powered ||
      !padsReady ||
      !this.pulseSelected ||
      this.charged ||
      this.charging ||
      this.completed;

    this.chargeBtn.style.opacity = this.chargeBtn.disabled ? "0.4" : "1";
    this.chargeBtn.style.cursor = this.chargeBtn.disabled ? "not-allowed" : "pointer";
    this.chargeBtn.style.background = this.charged ? "#14532d" : "#0f1214";
    this.chargeBtn.style.borderColor = this.charged ? "#4ade80" : "#fff";
    this.chargeBtn.style.color = this.charged ? "#86efac" : "#fff";

    if (this.charging) {
      this.chargeBtn.innerHTML = "🗲<br>cargar";
    } else {
      this.chargeBtn.innerHTML = this.charged ? "🗲<br>cargar" : "🗲<br>cargar";
    }

    this.shockBtn.disabled = !this.charged || this.completed;
    this.shockBtn.style.opacity = this.shockBtn.disabled ? "0.4" : "1";
    this.shockBtn.style.cursor = this.shockBtn.disabled ? "not-allowed" : "pointer";
    this.shockBtn.style.background = "#fcca01";
    this.shockBtn.style.borderColor = "#cfa600";
    this.shockBtn.style.color = "#fff";
  }

  setInstruction(message) {
    if (this.instructionEl) {
      this.instructionEl.textContent = message;
    }
  }

  // =====================================================
  // PRECISIÓN Y PROBABILIDAD
  // =====================================================

  calculateAccuracy() {
    if (!this.currentPulse) {
      this.chargeAccuracy = 0;
      return;
    }

    const difference = Math.abs(this.selectedCharge - this.targetCharge);
    this.chargeAccuracy = Math.max(0, 100 - difference * 1.1);

    this.updateChargeUI();
  }

  getBpnAccuracy() {
    const difference = Math.abs(this.selectedCharge - this.bpnValue);

    // La precisión BPN cae progresivamente al alejarse del valor recomendado.
    return Math.max(0, 100 - difference * 1.25);
  }

  getCombinedAccuracy() {
    const rhythmAccuracy = this.chargeAccuracy;
    const bpnAccuracy = this.getBpnAccuracy();

    return rhythmAccuracy * 0.55 + bpnAccuracy * 0.45;
  }

  // =====================================================
  // DESCARGA Y MECÁNICA DE SIN PULSO
  // =====================================================

  performShock() {
    if (!this.currentPulse || !this.charged) return;

    this.calculateAccuracy();

    if (this.pulseType === "asystole") {
      this.performAsystoleShock();
      return;
    }

    const combinedAccuracy = this.getCombinedAccuracy();

    // Probabilidad limitada: una descarga bien ajustada ayuda,
    // pero nunca garantiza el éxito.
    const successChance = 0.025 + (combinedAccuracy / 100) * 0.34;
    const equipmentFailed = Math.random() < 0.06;
    const successful = !equipmentFailed && Math.random() < successChance;

    if (successful) {
      this.result = "success";

      this.statusEl.textContent = "DESCARGA EFECTIVA";
      this.statusEl.style.background = "#14532d";
      this.statusEl.style.color = "#86efac";

      this.showShockResult(
        "¡DESCARGA EFECTIVA!",
        "El DEA indica que la descarga ha sido efectiva. Reevalúa al paciente y sigue las indicaciones del protocolo.",
        true
      );
    } else if (equipmentFailed) {
      this.result = "equipment_failure";

      this.statusEl.textContent = "FALLO DEL EQUIPO";
      this.statusEl.style.background = "#7f1d1d";
      this.statusEl.style.color = "#fecaca";

      this.showShockResult(
        "FALLO DEL EQUIPO",
        "El DEA no ha conseguido administrar correctamente la descarga. Comprueba la conexión de los parches y el estado del equipo antes de continuar.",
        false
      );
    } else {
      this.result = "failed";

      this.statusEl.textContent = "DESCARGA NO EFECTIVA";
      this.statusEl.style.background = "#713f12";
      this.statusEl.style.color = "#fde68a";

      this.showShockResult(
        "DESCARGA NO EFECTIVA",
        "El DEA indica que la descarga no ha corregido el ritmo. Reevalúa al paciente y sigue las indicaciones que aparecen en pantalla.",
        false
      );
    }

    this.updateButtons();
  }

  performAsystoleShock() {
    const charge = this.selectedCharge;

    if (charge <= 0) {
      this.showShockResult(
        "ENERGÍA INSUFICIENTE",
        "Selecciona una carga superior a cero antes de administrar la descarga.",
        false
      );
      return;
    }

    /*
     * MECÁNICA DE RECUPERACIÓN:
     *
     * - Cargas pequeñas: probabilidad alta de ganar poco progreso.
     * - Cargas medias: progreso potencial mayor, con más riesgo.
     * - Cargas altas: posibilidad de avanzar mucho, pero también
     *   de perder una parte importante o todo el progreso.
     *
     * En este modo la ruleta está limitada a 75 unidades.
     * El progreso se conserva entre intentos y al apagar el equipo.
     */

    const intensity = charge / 75;

    // Cuanto menor es la carga, más probable es conseguir un avance.
    const gainChance = Math.max(
      0.70,
      Math.min(0.94, 0.94 - intensity * 0.22)
    );

    // Las cargas pequeñas tienen un riesgo de pérdida muy reducido.
    const lossChance = Math.max(
      0.025,
      Math.min(0.22, 0.025 + Math.pow(intensity, 1.5) * 0.195)
    );

    const roll = Math.random();

    let title;
    let message;
    let success = false;

    if (roll < gainChance) {
      const baseGain = 3 + intensity * 13;
      const randomGain = baseGain * (0.65 + Math.random() * 0.7);

      this.pulseProgress = Math.min(100, this.pulseProgress + randomGain);

      title = "MEJORA DEL RITMO";
      message =
        `El DEA detecta una pequeña mejoría en la actividad eléctrica. ` +
        `Progreso hacia un ritmo estable: ${Math.round(this.pulseProgress)}%. ` +
        `Continúa con descargas controladas y reevaluación.`;

      this.result = "asystole_progress";
      success = true;
    } else if (Math.random() < lossChance) {
      const previousProgress = this.pulseProgress;

      // En este modo, incluso una pérdida importante conserva
      // una pequeña parte del progreso salvo en casos excepcionales.
      if (intensity >= 0.9 && Math.random() < 0.12) {
        this.pulseProgress = 0;
      } else {
        const retainedFactor = Math.max(
          0.35,
          0.88 - intensity * 0.48
        );

        this.pulseProgress *= retainedFactor;
      }

      const lost = Math.round(previousProgress - this.pulseProgress);

      title = "EMPEORAMIENTO DEL RITMO";
      message =
        `La energía aplicada ha sido demasiado agresiva para el estado actual. ` +
        `Se ha perdido parte del progreso (${lost}%). ` +
        `Prueba con una carga menor para avanzar de forma más conservadora.`;

      this.result = "asystole_regression";
    } else {
      title = "SIN CAMBIOS SIGNIFICATIVOS";
      message =
        `El DEA no detecta una mejora clara. El progreso se mantiene en ` +
        `${Math.round(this.pulseProgress)}%. ` +
        `Puedes volver a intentarlo con una carga diferente.`;

      this.result = "asystole_no_change";
    }

    if (this.pulseProgress >= 100) {
      this.pulseProgress = 100;
      this.stablePulse = true;

      this.result = "stable_pulse";
      this.statusEl.textContent = "RITMO ESTABLE";
      this.statusEl.style.background = "#14532d";
      this.statusEl.style.color = "#86efac";

      this.showShockResult(
        "¡RITMO ESTABLE CONSEGUIDO!",
        "El DEA detecta una actividad eléctrica estable en esta simulación. Comprueba al paciente y sigue el protocolo de atención posterior.",
        true
      );

      this.updateButtons();
      return;
    }

    this.statusEl.textContent = "RITMO EN RECUPERACIÓN";
    this.statusEl.style.background = success ? "#14532d" : "#713f12";
    this.statusEl.style.color = success ? "#86efac" : "#fde68a";

    this.showShockResult(title, message, success);
    this.updateButtons();
  }

  // =====================================================
  // VENTANA DE RESULTADO DEL SHOCK
  // =====================================================

  showShockResult(title, message, success) {
    this.overlay.querySelector("#aedShockResultModal")?.remove();

    const modal = document.createElement("div");
    modal.id = "aedShockResultModal";

    modal.style.cssText = `
      position:absolute;
      inset:0;
      z-index:100;
      display:flex;
      align-items:center;
      justify-content:center;
      background:rgba(0,0,0,.82);
      padding:20px;
      box-sizing:border-box;
    `;

    modal.innerHTML = `
      <div style="
        width:min(480px, 92%);
        padding:28px;
        background:#17222c;
        border:2px solid ${success ? "#4ade80" : "#f59e0b"};
        border-radius:10px;
        box-shadow:0 15px 50px #000;
        text-align:center;
        box-sizing:border-box;
      ">
        <div style="font-size:42px;margin-bottom:12px;">
          ${success ? "✓" : "⚠"}
        </div>

        <div style="
          color:${success ? "#86efac" : "#fcd34d"};
          font-size:21px;font-weight:bold;margin-bottom:15px;
        ">${this.escapeHTML(title)}</div>

        <div style="
          color:#e2e8f0;font-size:14px;line-height:1.65;margin-bottom:24px;
        ">${this.escapeHTML(message)}</div>

        ${this.pulseType === "asystole" ? `
          <div style="
            margin:-7px 0 20px;padding:10px;background:#0f172a;
            border:1px solid #334155;border-radius:5px;
          ">
            <div style="font-size:11px;color:#94a3b8;margin-bottom:5px;">
              PROGRESO HACIA RITMO ESTABLE
            </div>
            <div style="
              height:12px;background:#334155;border-radius:10px;overflow:hidden;
            ">
              <div style="
                width:${Math.max(0, Math.min(100, this.pulseProgress))}%;
                height:100%;background:#22c55e;transition:width .3s;
              "></div>
            </div>
            <div style="
              margin-top:5px;color:#86efac;font-weight:bold;font-size:13px;
            ">${Math.round(this.pulseProgress)}%</div>
          </div>
        ` : ""}

        <button id="aedShockResultAccept" style="
          width:100%;padding:12px;background:${success ? "#166534" : "#854d0e"};
          border:1px solid ${success ? "#4ade80" : "#fbbf24"};
          border-radius:5px;color:white;font-size:14px;
          font-weight:bold;cursor:pointer;
        ">ACEPTAR</button>
      </div>
    `;

    this.overlay.querySelector("#aedCanvasWrap").appendChild(modal);

    modal.querySelector("#aedShockResultAccept").onclick = () => {
      modal.remove();

      this.chargeTimers.forEach(timer => clearTimeout(timer));
      this.chargeTimers = [];

      this.charging = false;
      this.charged = false;
      this.chargeLights = 0;
      this.chargeStartedAt = null;

      this.state = "powered";

      if (this.stablePulse) {
        this.statusEl.textContent = "RITMO ESTABLE";
        this.statusEl.style.background = "#14532d";
        this.statusEl.style.color = "#86efac";

        this.setInstruction(
          "Ritmo estable conseguido. Reevalúa al paciente y continúa con el protocolo."
        );
      } else if (this.pulseType === "asystole") {
        this.statusEl.textContent = "RITMO EN RECUPERACIÓN";
        this.statusEl.style.background = "#164e63";
        this.statusEl.style.color = "#7dd3fc";

        this.setInstruction(
          `Progreso actual: ${Math.round(this.pulseProgress)}%. Ajusta la energía y vuelve a cargar. Las cargas pequeñas son más conservadoras.`
        );
      } else {
        this.statusEl.textContent = "RITMO CONFIGURADO";
        this.statusEl.style.background = "#164e63";
        this.statusEl.style.color = "#7dd3fc";

        this.setInstruction(
          "Reevalúa el ritmo, ajusta la energía y sigue las indicaciones del DEA."
        );
      }

      this.updateButtons();
      this.draw();
    };
  }

  updateChargeUI() {
    if (!this.currentPulse) return;

    const difference = Math.abs(this.selectedCharge - this.targetCharge);
    this.chargeAccuracy = Math.max(0, 100 - difference * 1.1);
  }

  // =====================================================
  // DIBUJO DEL TÓRAX
  // =====================================================

  drawChest() {
    const ctx = this.ctx;

    ctx.save();

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(35, 40, 440, 665);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 22px Arial";
    ctx.textAlign = "center";
    ctx.fillText("PACIENTE / PARCHES", 255, 75);

    const skin = ctx.createLinearGradient(100, 0, 430, 0);
    skin.addColorStop(0, "#9d6956");
    skin.addColorStop(0.5, "#e4b394");
    skin.addColorStop(1, "#9d6956");

    ctx.fillStyle = skin;

    ctx.beginPath();
    ctx.moveTo(170, 125);
    ctx.lineTo(340, 125);
    ctx.lineTo(390, 175);
    ctx.lineTo(440, 235);
    ctx.lineTo(415, 300);
    ctx.lineTo(400, 635);
    ctx.lineTo(120, 635);
    ctx.lineTo(95, 300);
    ctx.lineTo(70, 235);
    ctx.lineTo(120, 175);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(80,40,30,.3)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(150, 170);
    ctx.quadraticCurveTo(250, 210, 350, 170);
    ctx.stroke();

    ctx.strokeStyle = "rgba(80,40,30,.16)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(250, 190);
    ctx.lineTo(250, 565);
    ctx.stroke();

    for (const [key, target] of Object.entries(this.targets)) {
      const placed = this.padsPlaced[key];
      const selected = this.selectedPad === key;

      ctx.save();

      if (placed) {
        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = "#0284c7";
        ctx.lineWidth = 5;

        ctx.beginPath();
        ctx.roundRect(target.x - 34, target.y - 43, 68, 86, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#0369a1";
        ctx.font = "bold 32px Arial";
        ctx.textAlign = "center";
        ctx.fillText(target.label, target.x, target.y + 11);

        ctx.fillStyle = "#075985";
        ctx.font = "bold 11px Arial";
        ctx.fillText("OK", target.x, target.y + 29);
      } else {
        ctx.fillStyle = selected ? "rgba(56,189,248,.3)" : "rgba(56,189,248,.18)";
        ctx.strokeStyle = selected ? "#facc15" : "#38bdf8";
        ctx.lineWidth = selected ? 5 : 3;
        ctx.setLineDash([9, 6]);

        ctx.beginPath();
        ctx.arc(target.x, target.y, target.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.setLineDash([]);

        ctx.fillStyle = "#e0f2fe";
        ctx.font = "bold 28px Arial";
        ctx.textAlign = "center";
        ctx.fillText(target.label, target.x, target.y + 10);
      }

      ctx.restore();
    }

    ctx.textAlign = "center";
    ctx.font = "bold 13px Arial";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText("1 · SUBCLAVICULAR", 265, 300);
    ctx.fillText("2 · LATERAL IZQUIERDA", 405, 500);

    ctx.restore();
  }

  // =====================================================
  // PARCHES
  // =====================================================

  drawLoosePads() {
    const ctx = this.ctx;

    ctx.save();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 17px Arial";
    ctx.textAlign = "center";
    ctx.fillText("ELECTRODOS", 590, 110);

    const pads = [
      { x: 590, y: 250, number: "1", key: "pad1" },
      { x: 590, y: 465, number: "2", key: "pad2" }
    ];

    for (const pad of pads) {
      const placed = this.padsPlaced[pad.key];
      const selected = this.selectedPad === pad.key;

      ctx.fillStyle = placed ? "#14532d" : selected ? "#0c4a6e" : "#e2e8f0";
      ctx.strokeStyle = placed ? "#4ade80" : selected ? "#facc15" : "#64748b";
      ctx.lineWidth = selected ? 7 : 4;

      ctx.beginPath();
      ctx.roundRect(pad.x - 48, pad.y - 65, 96, 130, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = placed ? "#86efac" : selected ? "#e0f2fe" : "#0369a1";
      ctx.font = "bold 48px Arial";
      ctx.textAlign = "center";
      ctx.fillText(pad.number, pad.x, pad.y + 16);

      ctx.fillStyle = placed ? "#86efac" : selected ? "#e0f2fe" : "#334155";
      ctx.font = "bold 12px Arial";
      ctx.fillText(
        placed ? "COLOCADO" : selected ? "SELECCIONADO" : "SELECCIONAR",
        pad.x,
        pad.y + 45
      );
    }

    ctx.restore();
  }

  // =====================================================
  // DESFIBRILADOR
  // =====================================================

  drawMachine() {
    const ctx = this.ctx;

    ctx.save();

    ctx.fillStyle = "#252e37";
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.roundRect(720, 35, 740, 670, 22);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.strokeRect(740, 55, 700, 630);

    ctx.fillStyle = "#020617";
    ctx.strokeStyle = "#d1d5db";
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.roundRect(770, 80, 640, 260, 5);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(795, 125);
    ctx.lineTo(1385, 125);
    ctx.moveTo(795, 245);
    ctx.lineTo(1385, 245);
    ctx.moveTo(1210, 125);
    ctx.lineTo(1210, 245);
    ctx.stroke();

    ctx.fillStyle = "#a3a3a3";
    ctx.font = "bold 14px monospace";
    ctx.textAlign = "left";
    ctx.fillText("SH", 800, 115);
    ctx.fillText("CHRG", 875, 115);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 30px monospace";
    ctx.fillText(`${this.selectedCharge} / 200`, 930, 115);

    ctx.fillStyle = this.charged ? "#4ade80" : "#facc15";
    ctx.font = "bold 13px monospace";
    ctx.fillText(this.charged ? "CHARGED" : "READY", 1225, 115);

    ctx.fillStyle = this.charged ? "#4ade80" : "#166534";
    ctx.fillRect(1360, 92, 24, 17);
    ctx.strokeStyle = "#cbd5e1";
    ctx.strokeRect(1357, 89, 30, 23);

    if (!this.powered) {
      ctx.fillStyle = "#64748b";
      ctx.font = "bold 24px monospace";
      ctx.textAlign = "center";
      ctx.fillText("EQUIPO APAGADO", 1050, 205);
    } else {
      // Onda superior: ritmo del paciente.
      const patientMode =
        this.pulseType === "asystole" && this.pulseProgress > 0
          ? "vt"
          : this.pulseSelected
            ? this.pulseType
            : "asystole";

      const patientAmplitude =
        this.pulseType === "asystole"
          ? Math.min(1, this.pulseProgress / 100)
          : 1;

      this.drawECG(
        795, 140, 400, 95,
        patientMode,
        "#ef4444",
        1,
        patientAmplitude
      );

      // Nombre del ritmo dividido en dos líneas para que no
      // se salga del espacio disponible en la pantalla.
      ctx.fillStyle = "#86efac";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "left";

      const pulseName = this.currentPulse
        ? this.currentPulse.name.toUpperCase()
        : "ESPERANDO RITMO";

      const nameParts = pulseName.includes(" - ")
        ? pulseName.split(" - ")
        : [pulseName, ""];

      ctx.fillText(nameParts[0] + (nameParts[1] ? " -" : ""), 1225, 147, 170);
      ctx.fillText(nameParts[1] || "", 1225, 163, 170);

      // BPM o porcentaje de recuperación, desplazados ligeramente hacia abajo.
      ctx.fillStyle = "#94a3b8";
      ctx.font = "11px monospace";
      ctx.fillText(
        this.pulseType === "asystole" ? "RECUP." : "BPM",
        1225,
        190
      );

      ctx.fillStyle = "#7dd3fc";
      ctx.font = "bold 30px monospace";
      ctx.fillText(
        this.pulseType === "asystole"
          ? `${Math.round(this.pulseProgress)}%`
          : String(this.currentPulse ? this.currentPulse.rate : "--"),
        1245,
        220
      );

      // BPN: valor objetivo que favorece la selección de energía.
      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 11px monospace";
      ctx.fillText("BPN OBJ.", 1225, 240);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 19px monospace";
      ctx.fillText(String(this.bpnValue), 1320, 240);

      // Onda inferior: representa la energía elegida.
      this.drawECG(
        795,
        250,
        590,
        78,
        this.pulseSelected ? this.pulseType : "asystole",
        "#38bdf8",
        1,
        this.getChargeWaveStrength()
      );
    }

    this.drawDial(900, 500);

    ctx.fillStyle = "#020617";
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.roundRect(1050, 350, 330, 190, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 15px 'Courier New', monospace";
    ctx.textAlign = "left";
    ctx.fillText("ENERGÍA CONFIGURADA", 1075, 380);

    ctx.fillStyle = "#22c55e";
    ctx.font = "bold 52px 'Courier New', monospace";
    ctx.fillText(String(this.selectedCharge), 1075, 435);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px 'Lucida Console', monospace";
    ctx.fillText("UNIDADES DE CARGA", 1075, 460);

    ctx.fillStyle = this.charged ? "#4ade80" : "#fbbf24";
    ctx.font = "bold 13px 'Courier New', monospace";
    ctx.fillText(
      this.charged
        ? "● CARGA COMPLETADA"
        : this.charging
          ? "● CARGANDO..."
          : "○ SIN CARGAR",
      1075,
      495
    );

    const lightPositions = [1100, 1125, 1150, 1175, 1200];

    lightPositions.forEach((x, index) => {
      ctx.fillStyle = index < this.chargeLights
        ? "#4ade80"
        : this.chargeStartedAt
          ? "#f97316"
          : "#ef4444";

      ctx.beginPath();
      ctx.arc(x, 515, 7, 0, Math.PI * 2);
      ctx.fill();
    });

    /*
    // Barra de progreso de recuperación del ritmo.
    // Se conserva el porcentaje de recuperación en la pantalla superior,
    // pero esta barra inferior queda desactivada visualmente.
    */

    ctx.restore();
  }

  // =====================================================
  // ONDAS CARDÍACAS
  // =====================================================

  getChargeWaveStrength() {
    if (!this.pulseSelected || !this.currentPulse || this.selectedCharge <= 0) {
      return 0;
    }

    const chargeLevel = Math.min(
      1,
      this.selectedCharge / Math.max(this.targetCharge, 1)
    );

    const difference = Math.abs(this.selectedCharge - this.targetCharge);
    const similarity = Math.max(0, 1 - difference / 200);

    return Math.min(0.85, chargeLevel * similarity * 0.85);
  }

  drawECG(x, y, width, height, mode, color, alpha = 1, amplitudeScale = 1) {
    const ctx = this.ctx;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#020617";
    ctx.fillRect(x, y, width, height);

    ctx.strokeStyle = "rgba(34,197,94,.12)";
    ctx.lineWidth = 1;

    for (let gx = x; gx < x + width; gx += 20) {
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + height);
      ctx.stroke();
    }

    const center = y + height / 2;

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.8;
    ctx.beginPath();

    for (let i = 0; i <= width; i += 2) {
      let py = center;

      if (mode === "vfib") {
        py = center +
          Math.sin(i * 0.19 + this.ecgPhase * 3) * height * 0.25 * amplitudeScale +
          Math.cos(i * 0.39 - this.ecgPhase * 2) * height * 0.19 * amplitudeScale;
      }

      if (mode === "vt") {
        py = center +
          Math.sin(i * 0.12 + this.ecgPhase * 3) * height * 0.37 * amplitudeScale;
      }

      if (mode === "sinus") {
        const cycle = (i + this.ecgPhase * 25) % 100;

        if (cycle > 40 && cycle < 45) {
          py = center - height * 0.48 * amplitudeScale;
        } else if (cycle >= 45 && cycle < 50) {
          py = center + height * 0.2 * amplitudeScale;
        } else if (cycle > 60 && cycle < 75) {
          py = center - height * 0.12 * amplitudeScale;
        }
      }

      if (mode === "brady") {
        const cycle = (i + this.ecgPhase * 12) % 160;

        if (cycle > 65 && cycle < 72) {
          py = center - height * 0.45 * amplitudeScale;
        } else if (cycle >= 72 && cycle < 78) {
          py = center + height * 0.18 * amplitudeScale;
        }
      }

      if (mode === "tachy") {
        const cycle = (i + this.ecgPhase * 35) % 55;

        if (cycle > 20 && cycle < 24) {
          py = center - height * 0.45 * amplitudeScale;
        } else if (cycle >= 24 && cycle < 28) {
          py = center + height * 0.2 * amplitudeScale;
        }
      }

      if (i === 0) {
        ctx.moveTo(x + i, py);
      } else {
        ctx.lineTo(x + i, py);
      }
    }

    ctx.stroke();
    ctx.restore();
  }

  // =====================================================
  // RULETA VISUAL
  // =====================================================

  drawDial(cx, cy) {
    const ctx = this.ctx;

    ctx.save();

    ctx.fillStyle = "#111820";
    ctx.strokeStyle = "#d1d5db";
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const values = this.chargeOptions;

    values.forEach((value, index) => {
      const angle = Math.PI * 0.8 +
        (index / (values.length - 1)) * Math.PI * 1.4;

      const x1 = cx + Math.cos(angle) * 69;
      const y1 = cy + Math.sin(angle) * 69;
      const x2 = cx + Math.cos(angle) * 80;
      const y2 = cy + Math.sin(angle) * 80;

      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";

      ctx.fillText(
        value,
        cx + Math.cos(angle) * 108,
        cy + Math.sin(angle) * 108 + 4
      );
    });

    const selectedIndex = Math.max(
      0,
      this.chargeOptions.indexOf(this.selectedCharge)
    );

    const needleAngle = Math.PI * 0.8 +
      (selectedIndex / (this.chargeOptions.length - 1)) * Math.PI * 1.4;

    ctx.strokeStyle = "#f87171";
    ctx.lineWidth = 6;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + Math.cos(needleAngle) * 60,
      cy + Math.sin(needleAngle) * 60
    );
    ctx.stroke();

    ctx.fillStyle = "#e5e7eb";
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // =====================================================
  // DIBUJO GENERAL
  // =====================================================

  draw() {
    const ctx = this.ctx;

    ctx.clearRect(0, 0, this.canvasWidth, this.canvasHeight);
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, this.canvasWidth, this.canvasHeight);

    this.drawChest();
    this.drawLoosePads();

    if (this.getPadsReady()) {
      ctx.save();

      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 5;

      ctx.beginPath();
      ctx.moveTo(450, 235);
      ctx.bezierCurveTo(650, 200, 680, 160, 770, 180);

      ctx.moveTo(450, 435);
      ctx.bezierCurveTo(650, 460, 690, 250, 770, 190);

      ctx.stroke();
      ctx.restore();
    }

    this.drawMachine();
  }

  // =====================================================
  // BUCLE
  // =====================================================

  startLoop() {
    let lastTime = performance.now();

    const tick = (now) => {
      if (this.destroyed) return;

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      this.elapsed += dt;
      this.ecgPhase += dt * 5;

      this.draw();

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  // =====================================================
  // CERRAR Y LIMPIAR
  // =====================================================

  destroy(cancelled = false) {
    if (this.destroyed) return;

    this.destroyed = true;

    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.resultTimer) {
      clearTimeout(this.resultTimer);
      this.resultTimer = null;
    }

    this.chargeTimers.forEach(timer => clearTimeout(timer));
    this.chargeTimers = [];

    this.canvas?.removeEventListener("click", this._onCanvasClick);
    this.overlay?.remove();

    if (cancelled && typeof this.onCancel === "function") {
      this.onCancel();
    }
  }
}

window.AEDMinigame = AEDMinigame;