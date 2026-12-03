/**
 * EMS SIMULATOR v0.7+ — Minijuego de Gasas, Apósitos y Esparadrapo
 * Mecánica:
 *  - Usa la misma representación anatómica de herida que el minijuego de suero fisiológico.
 *  - Arrastra gasas estériles sobre la herida hasta cubrir el 100 % de su superficie.
 *  - Las gasas inferiores absorben sangre; cuantas más capas de gasas apiles sobre la herida,
 *    mayor es la probabilidad de que las gasas finales permanezcan limpias.
 *  - Cuando la herida esté totalmente cubierta y las gasas superiores estén limpias,
 *    fija el apósito con 4 tiras de esparadrapo.
 */
class GauzeMinigame {
  constructor(options) {
    this.zone = options.zone;
    this.zoneLabel = options.zoneLabel || "Zona afectada";
    this.woundType = options.woundType || "Laceración / Corte inciso";
    this.onComplete = options.onComplete;
    this.onCancel = options.onCancel;

    this.width = 760;
    this.height = 370;

    this.phase = "GAUZE"; // 'GAUZE' | 'TAPE'
    this.gauzes = [];
    this.tapes = [];
    this.coveragePoints = [];
    this.woundGeometry = null;

    this.isDragging = false;
    this.dragGauze = null;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;

    this.mouseX = this.width * 0.5;
    this.mouseY = this.height * 0.5;

    this.coveragePct = 0;
    this.topGauzesClean = false;
    this.completed = false;
    this.rafId = null;

    this.dispenser = {
      x: this.width - 115,
      y: 26,
      w: 92,
      h: 92
    };

    this.buildModal();
    this.initWoundAndCoverage();
    this.bindEvents();
    this.startLoop();
  }

  buildModal() {
    document.getElementById("gauzeMinigameOverlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "gauzeMinigameOverlay";
    overlay.className = "minigame-modal-overlay";
    overlay.style.cssText =
      "position:fixed;inset:0;background:rgba(2,6,23,0.84);z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px);";

    overlay.innerHTML = `
      <div class="minigame-modal-card solution-modal" style="background:#0f172a;border:1px solid #334155;border-radius:12px;max-width:800px;width:95%;overflow:hidden;color:#f8fafc;">
        <div class="mg-modal-header" style="padding:14px 20px;background:#1e293b;border-bottom:1px solid #334155;display:flex;justify-content:space-between;align-items:center;">
          <div>
            <span class="minigame-badge">MINIJUEGO · HEMOSTASIA Y CURA</span>
            <h2 id="mgGauzeTitle" style="margin:4px 0 0;font-size:16px;">Colocación de Gasas Estériles (1/2) — ${this.zoneLabel}</h2>
          </div>
          <button type="button" class="dock-close-btn" id="mgGauzeCloseBtn" title="Cancelar">×</button>
        </div>

        <div class="mg-instructions-strip" style="padding:10px 20px;background:#0f172a;border-bottom:1px solid #1e293b;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div class="mg-instruction-step" id="mgGauzeInstruction" style="font-size:13px;color:#cbd5e1;">
            Arrastra gasas desde el paquete hasta <b>tapar la herida entera</b>. Añade varias capas para que las <b>gasas finales queden limpias</b>.
          </div>
          <div class="mg-scissors-metrics" style="display:flex;gap:8px;align-items:center;">
            <span class="mg-pill" id="mgGauzeCoverPill">Cubierta: 0%</span>
            <span class="mg-pill accent" id="mgGauzeCleanPill">Gasas finales: Sin cubrir</span>
          </div>
        </div>

        <div class="scissors-canvas-wrapper" style="padding:12px 20px;background:#020617;">
          <canvas id="gauzeGameCanvas" width="${this.width}" height="${this.height}" style="display:block;width:100%;border-radius:8px;border:1px solid #334155;"></canvas>
          <div class="scissors-stroke-meter" style="margin-top:8px;display:flex;align-items:center;gap:10px;font-size:12px;color:#94a3b8;">
            <span>Cobertura de herida:</span>
            <div class="stroke-meter-track" style="flex:1;height:8px;background:#1e293b;border-radius:999px;overflow:hidden;">
              <div class="stroke-meter-fill" id="gauzeCoverFill" style="width:0%;height:100%;background:#38bdf8;transition:width 0.15s;"></div>
            </div>
            <span class="stroke-meter-status" id="gauzeStatusText">Coge gasas del paquete derecho</span>
          </div>
        </div>

        <div class="mg-modal-footer" style="padding:12px 20px;background:#1e293b;border-top:1px solid #334155;display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:12px;color:#94a3b8;" id="mgGauzeLayersText">Capas sobre la herida: 0</span>
          <button type="button" class="secondary-btn" id="mgGauzeCancelBtn">Cancelar</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.overlay = overlay;
    this.canvas = document.getElementById("gauzeGameCanvas");
    this.ctx = this.canvas.getContext("2d");
    this.titleEl = document.getElementById("mgGauzeTitle");
    this.instructionEl = document.getElementById("mgGauzeInstruction");
    this.coverPillEl = document.getElementById("mgGauzeCoverPill");
    this.cleanPillEl = document.getElementById("mgGauzeCleanPill");
    this.coverFillEl = document.getElementById("gauzeCoverFill");
    this.statusTextEl = document.getElementById("gauzeStatusText");
    this.layersTextEl = document.getElementById("mgGauzeLayersText");
  }

  getWoundShapeProfile() {
    const wt = (this.woundType || "").toLowerCase();
    if (wt.includes("punzante")) return "puncture";
    if (wt.includes("abrasi") || wt.includes("erosi") || wt.includes("quemadura") || wt.includes("grado")) return "abrasion";
    if (wt.includes("desgarro") || wt.includes("contusa") || wt.includes("avulsi")) return "tear";
    return "incision";
  }

  initWoundAndCoverage() {
    const cx = this.width * 0.44;
    const cy = this.height * 0.52;
    const profile = this.getWoundShapeProfile();
    this.woundGeometry = { cx, cy, profile };

    this.coveragePoints = [];
    const step = 12;

    if (profile === "incision") {
      for (let dx = -120; dx <= 120; dx += step) {
        const curveY = cy + Math.sin(dx * 0.012) * -4;
        for (let dy = -10; dy <= 10; dy += 10) {
          this.coveragePoints.push({ x: cx + dx, y: curveY + dy });
        }
      }
    } else if (profile === "puncture") {
      for (let dx = -26; dx <= 26; dx += 8) {
        for (let dy = -22; dy <= 22; dy += 8) {
          if ((dx * dx) / (26 * 26) + (dy * dy) / (22 * 22) <= 1) {
            this.coveragePoints.push({ x: cx + dx, y: cy + dy });
          }
        }
      }
    } else if (profile === "abrasion") {
      for (let dx = -122; dx <= 122; dx += step) {
        for (let dy = -62; dy <= 62; dy += step) {
          if ((dx * dx) / (122 * 122) + (dy * dy) / (62 * 62) <= 1) {
            this.coveragePoints.push({ x: cx + dx, y: cy + dy });
          }
        }
      }
    } else {
      // Desgarro / avulsión
      for (let dx = -126; dx <= 126; dx += step) {
        for (let dy = -42; dy <= 42; dy += step) {
          if ((dx * dx) / (126 * 126) + (dy * dy) / (42 * 42) <= 1) {
            this.coveragePoints.push({ x: cx + dx, y: cy + dy });
          }
        }
      }
    }
  }

  getCanvasCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  bindEvents() {
    this._onMouseMove = (e) => {
      const pos = this.getCanvasCoords(e);
      this.mouseX = pos.x;
      this.mouseY = pos.y;

      if (this.isDragging && this.dragGauze) {
        this.dragGauze.x = Math.max(45, Math.min(this.width - 45, this.mouseX - this.dragOffsetX));
        this.dragGauze.y = Math.max(45, Math.min(this.height - 45, this.mouseY - this.dragOffsetY));
      }
    };

    this._onMouseDown = (e) => {
      if (e.button !== 0 || this.completed) return;
      const pos = this.getCanvasCoords(e);
      this.mouseX = pos.x;
      this.mouseY = pos.y;

      if (this.phase === "GAUZE") {
        // 1. Comprobar si hace clic en el paquete dispensador de gasas estériles
        const d = this.dispenser;
        if (
          this.mouseX >= d.x &&
          this.mouseX <= d.x + d.w &&
          this.mouseY >= d.y &&
          this.mouseY <= d.y + d.h
        ) {
          const newGauze = {
            id: Date.now() + Math.random(),
            x: this.mouseX,
            y: this.mouseY,
            w: 96,
            h: 96,
            angle: (Math.random() - 0.5) * 0.14,
            bloodLevel: 0,
            maxBloodTarget: 0,
            bleedSpeed: 0,
            settledTime: 0,
            placed: false
          };
          this.gauzes.push(newGauze);
          this.dragGauze = newGauze;
          this.dragOffsetX = 0;
          this.dragOffsetY = 0;
          this.isDragging = true;
          return;
        }

        // 2. Permitir recolocar una gasa ya soltada si quiere ajustar cobertura
        for (let i = this.gauzes.length - 1; i >= 0; i--) {
          const g = this.gauzes[i];
          if (
            Math.abs(this.mouseX - g.x) <= g.w * 0.5 &&
            Math.abs(this.mouseY - g.y) <= g.h * 0.5
          ) {
            this.gauzes.splice(i, 1);
            this.gauzes.push(g);
            this.dragGauze = g;
            this.dragOffsetX = this.mouseX - g.x;
            this.dragOffsetY = this.mouseY - g.y;
            this.isDragging = true;
            g.placed = false;
            g.settledTime = 0;
            break;
          }
        }
      } else if (this.phase === "TAPE") {
        // Colocar tira de esparadrapo para fijar el apósito limpio
        this.tapes.push({
          x: this.mouseX,
          y: this.mouseY,
          w: 112,
          h: 22,
          angle: (Math.random() - 0.5) * 0.22
        });

        const remaining = Math.max(0, 4 - this.tapes.length);
        if (this.statusTextEl) {
          this.statusTextEl.textContent =
            remaining > 0
              ? `Tiras de esparadrapo restantes: ${remaining}`
              : "¡Apósito estéril fijado correctamente!";
        }

        if (this.tapes.length >= 4) {
          this.completed = true;
          if (this.titleEl) {
            this.titleEl.textContent = "CURA Y FIJACIÓN COMPLETADAS";
            this.titleEl.style.color = "#4ade80";
          }
          setTimeout(() => {
            this.destroy();
            if (typeof this.onComplete === "function") this.onComplete();
          }, 650);
        }
      }
    };

    this._onMouseUp = () => {
      if (this.isDragging && this.dragGauze) {
        const g = this.dragGauze;
        g.placed = true;
        g.settledTime = 0;

        // Calcular cuántas gasas ya están cubriendo la zona donde cae esta gasa
        const layersBelow = this.countGauzesUnder(g);
        const totalLayersHere = layersBelow + 1;

        // A mayor número de gasas apiladas, mayor probabilidad de NO ensuciarse
        // Capa 1: ~5% limpia | Capa 2: ~22% | Capa 3: ~48% | Capa 4: ~75% | Capa 5+: ~92%
        const stayCleanProb = Math.min(0.94, 0.05 + Math.pow(layersBelow, 1.35) * 0.17);
        const staysClean = Math.random() < stayCleanProb;

        if (staysClean) {
          g.maxBloodTarget = Math.random() * 0.08; // Prácticamente blanca y limpia
          g.bleedSpeed = 0.08;
        } else {
          const intensity = Math.max(0.28, 0.96 - layersBelow * 0.16);
          g.maxBloodTarget = Math.min(1, intensity * (0.8 + Math.random() * 0.25));
          g.bleedSpeed = Math.max(0.22, 0.65 - totalLayersHere * 0.08);
        }
      }

      this.isDragging = false;
      this.dragGauze = null;
    };

    this.canvas.addEventListener("mousemove", this._onMouseMove);
    this.canvas.addEventListener("mousedown", this._onMouseDown);
    window.addEventListener("mouseup", this._onMouseUp);

    const cancelHandler = () => {
      this.destroy();
      if (typeof this.onCancel === "function") this.onCancel();
    };
    document.getElementById("mgGauzeCloseBtn")?.addEventListener("click", cancelHandler);
    document.getElementById("mgGauzeCancelBtn")?.addEventListener("click", cancelHandler);
  }

  isPointInsideGauze(px, py, g) {
    return (
      px >= g.x - g.w * 0.5 &&
      px <= g.x + g.w * 0.5 &&
      py >= g.y - g.h * 0.5 &&
      py <= g.y + g.h * 0.5
    );
  }

  countGauzesUnder(targetGauze) {
    let count = 0;
    for (const other of this.gauzes) {
      if (other === targetGauze || !other.placed) continue;
      const overlapX = Math.abs(other.x - targetGauze.x) < targetGauze.w * 0.65;
      const overlapY = Math.abs(other.y - targetGauze.y) < targetGauze.h * 0.65;
      if (overlapX && overlapY) count++;
    }
    return count;
  }

  evaluateDressingState() {
    const placedGauzes = this.gauzes.filter((g) => g.placed);
    if (this.coveragePoints.length === 0) {
      return { pct: 100, allTopClean: true, maxLayers: placedGauzes.length };
    }

    let coveredCount = 0;
    const topGauzesSet = new Set();
    let maxLayers = 0;

    for (const pt of this.coveragePoints) {
      let topGauze = null;
      let layersAtPt = 0;

      for (let i = 0; i < placedGauzes.length; i++) {
        const g = placedGauzes[i];
        if (this.isPointInsideGauze(pt.x, pt.y, g)) {
          topGauze = g;
          layersAtPt++;
        }
      }

      if (layersAtPt > maxLayers) maxLayers = layersAtPt;

      if (topGauze) {
        coveredCount++;
        topGauzesSet.add(topGauze);
      }
    }

    const pct = Math.round((coveredCount / this.coveragePoints.length) * 100);
    const topGauzes = Array.from(topGauzesSet);

    // Todas las gasas finales (superiores) que tapan la herida deben estar limpias y asentadas
    const allTopClean =
      topGauzes.length > 0 &&
      topGauzes.every((g) => g.settledTime >= 0.45 && g.bloodLevel < 0.22 && g.maxBloodTarget < 0.22);

    return { pct, allTopClean, maxLayers };
  }

  update(dt) {
    if (this.completed) return;

    // Actualizar absorción de sangre en cada gasa colocada
    for (const g of this.gauzes) {
      if (!g.placed) continue;
      g.settledTime += dt;
      if (g.bloodLevel < g.maxBloodTarget) {
        g.bloodLevel = Math.min(g.maxBloodTarget, g.bloodLevel + g.bleedSpeed * dt);
      }
    }

    if (this.phase === "GAUZE") {
      const { pct, allTopClean, maxLayers } = this.evaluateDressingState();
      this.coveragePct = pct;
      this.topGauzesClean = allTopClean;

      if (this.coverPillEl) this.coverPillEl.textContent = `Cubierta: ${pct}%`;
      if (this.coverFillEl) this.coverFillEl.style.width = `${pct}%`;
      if (this.layersTextEl) this.layersTextEl.textContent = `Capas máximas sobre herida: ${maxLayers}`;

      if (this.cleanPillEl) {
        if (pct === 0) {
          this.cleanPillEl.textContent = "Gasas finales: Sin cubrir";
        } else if (allTopClean) {
          this.cleanPillEl.textContent = "Gasas finales: Limpias ✓";
        } else {
          this.cleanPillEl.textContent = "Gasas finales: Manchadas (añade más capas)";
        }
      }

      if (this.statusTextEl && !this.isDragging) {
        if (pct < 100) {
          this.statusTextEl.textContent = `Falta cubrir el ${100 - pct}% de la herida con gasas`;
        } else if (!allTopClean) {
          this.statusTextEl.textContent = "Herida tapada, pero la sangre traspasa: coloca gasas limpias encima";
        } else {
          this.statusTextEl.textContent = "¡Herida tapada con gasas limpias! Pasando a fijación...";
        }
      }

      if (pct === 100 && allTopClean && !this.isDragging) {
        this.phase = "TAPE";
        if (this.titleEl) {
          this.titleEl.textContent = "Fijación con Esparadrapo (2/2) — Haz clic para colocar 4 tiras";
        }
        if (this.instructionEl) {
          this.instructionEl.innerHTML =
            "<b>¡Gasas limpias colocadas!</b> Ahora haz <b>clic izquierdo (4 veces)</b> sobre los bordes de las gasas para fijarlas con esparadrapo.";
        }
        if (this.statusTextEl) {
          this.statusTextEl.textContent = "Haz clic alrededor del apósito para fijar (0/4)";
        }
      }
    }
  }

  drawSkinAndWound() {
    const ctx = this.ctx;
    const { cx, cy, profile } = this.woundGeometry;

    // Fondo de piel ampliada (idéntico al minijuego de suero fisiológico)
    const skinGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    skinGrad.addColorStop(0, "#e5b695");
    skinGrad.addColorStop(0.5, "#dfa984");
    skinGrad.addColorStop(1, "#d49973");
    ctx.fillStyle = skinGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Textura sutil de poros de piel
    ctx.fillStyle = "rgba(165, 108, 72, 0.14)";
    for (let x = 24; x < this.width; x += 36) {
      for (let y = 22; y < this.height; y += 34) {
        ctx.beginPath();
        ctx.arc(x + ((y % 68) * 0.2), y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dibujo anatómico de la herida según su tipo (idéntico a saline-minigame.js)
    ctx.save();
    if (profile === "incision") {
      ctx.strokeStyle = "rgba(185, 28, 28, 0.35)";
      ctx.lineWidth = 24;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 125, cy + 4);
      ctx.quadraticCurveTo(cx, cy - 10, cx + 125, cy + 5);
      ctx.stroke();

      ctx.fillStyle = "#881337";
      ctx.strokeStyle = "#4c0519";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 122, cy + 4);
      ctx.quadraticCurveTo(cx, cy - 15, cx + 122, cy + 5);
      ctx.quadraticCurveTo(cx, cy + 8, cx - 122, cy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (profile === "puncture") {
      const halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, 58);
      halo.addColorStop(0, "rgba(153, 27, 27, 0.55)");
      halo.addColorStop(1, "rgba(153, 27, 27, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, 58, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#4c0519";
      ctx.strokeStyle = "#9f1239";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 24, 19, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (profile === "abrasion") {
      ctx.fillStyle = "rgba(190, 18, 60, 0.34)";
      ctx.strokeStyle = "rgba(159, 18, 57, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 128, 66, 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(136, 19, 55, 0.42)";
      ctx.lineWidth = 2;
      for (let k = -42; k <= 42; k += 14) {
        ctx.beginPath();
        ctx.moveTo(cx - 95 + Math.abs(k) * 0.4, cy + k);
        ctx.lineTo(cx + 95 - Math.abs(k) * 0.4, cy + k + 5);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "rgba(153, 27, 27, 0.3)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 148, 68, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#7f1d1d";
      ctx.strokeStyle = "#450a0a";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 130, cy - 8);
      ctx.lineTo(cx - 85, cy - 36);
      ctx.lineTo(cx - 32, cy - 22);
      ctx.lineTo(cx + 18, cy - 44);
      ctx.lineTo(cx + 78, cy - 25);
      ctx.lineTo(cx + 132, cy - 4);
      ctx.lineTo(cx + 96, cy + 32);
      ctx.lineTo(cx + 36, cy + 44);
      ctx.lineTo(cx - 24, cy + 30);
      ctx.lineTo(cx - 88, cy + 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#b91c1c";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 74, 20, -0.06, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawGauzeDispenser() {
    if (this.phase !== "GAUZE") return;
    const ctx = this.ctx;
    const d = this.dispenser;

    ctx.save();
    // Sombra del paquete
    ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
    ctx.beginPath();
    ctx.roundRect(d.x + 4, d.y + 5, d.w, d.h, 10);
    ctx.fill();

    // Paquete estéril
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#0284c7";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(d.x, d.y, d.w, d.h, 10);
    ctx.fill();
    ctx.stroke();

    // Trama de gasa en el icono
    ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
    ctx.lineWidth = 1;
    for (let i = 14; i < d.w - 10; i += 10) {
      ctx.beginPath();
      ctx.moveTo(d.x + i, d.y + 12);
      ctx.lineTo(d.x + i, d.y + d.h - 26);
      ctx.stroke();
    }

    ctx.fillStyle = "#0369a1";
    ctx.font = "bold 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("GASAS ESTÉRILES", d.x + d.w / 2, d.y + d.h - 14);
    ctx.fillStyle = "#475569";
    ctx.font = "9px Segoe UI, sans-serif";
    ctx.fillText("(Arrastrar)", d.x + d.w / 2, d.y + d.h - 4);
    ctx.restore();
  }

  drawGauzes() {
    const ctx = this.ctx;
    for (const g of this.gauzes) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);

      // Sombra suave
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
      ctx.fillRect(-g.w / 2 + 3, -g.h / 2 + 4, g.w, g.h);

      // Tejido blanco de gasa
      ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
      ctx.fillRect(-g.w / 2, -g.h / 2, g.w, g.h);

      // Trama textil cuadriculada
      ctx.strokeStyle = "rgba(203, 213, 225, 0.55)";
      ctx.lineWidth = 1;
      for (let offset = -g.w / 2 + 12; offset < g.w / 2; offset += 12) {
        ctx.beginPath();
        ctx.moveTo(offset, -g.h / 2);
        ctx.lineTo(offset, g.h / 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-g.w / 2, offset);
        ctx.lineTo(g.w / 2, offset);
        ctx.stroke();
      }

      // Mancha de sangre absorbida
      if (g.bloodLevel > 0.01) {
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, g.w * 0.48 * Math.max(0.35, g.bloodLevel));
        grad.addColorStop(0, `rgba(127, 29, 29, ${Math.min(0.92, g.bloodLevel * 1.15)})`);
        grad.addColorStop(0.65, `rgba(153, 27, 27, ${g.bloodLevel * 0.78})`);
        grad.addColorStop(1, "rgba(185, 28, 28, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, g.w * 0.46, 0, Math.PI * 2);
        ctx.fill();
      }

      // Borde de la gasa (verde si está limpia y asentada, gris si no)
      const isClean = g.placed && g.settledTime >= 0.45 && g.bloodLevel < 0.22;
      ctx.strokeStyle = isClean ? "#22c55e" : "#94a3b8";
      ctx.lineWidth = isClean ? 1.8 : 1.2;
      ctx.strokeRect(-g.w / 2, -g.h / 2, g.w, g.h);

      ctx.restore();
    }
  }

  drawTapes() {
    const ctx = this.ctx;
    for (const t of this.tapes) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.angle);

      ctx.fillStyle = "rgba(15, 23, 42, 0.15)";
      ctx.fillRect(-t.w / 2 + 2, -t.h / 2 + 3, t.w, t.h);

      ctx.fillStyle = "rgba(254, 249, 235, 0.94)";
      ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);

      ctx.strokeStyle = "#d6d3d1";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-t.w / 2, -t.h / 2, t.w, t.h);
      ctx.restore();
    }
  }

  draw() {
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.drawSkinAndWound();
    this.drawGauzeDispenser();
    this.drawGauzes();
    this.drawTapes();
  }

  startLoop() {
    let lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      this.update(dt);
      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.canvas?.removeEventListener("mousemove", this._onMouseMove);
    this.canvas?.removeEventListener("mousedown", this._onMouseDown);
    window.removeEventListener("mouseup", this._onMouseUp);
    this.overlay?.remove();
  }
}

window.GauzeMinigame = GauzeMinigame;