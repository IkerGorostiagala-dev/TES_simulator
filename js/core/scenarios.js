/**
 * EMS SIMULATOR v0.4 — Definición de esquemas, protocolos de tratamiento e inventario por categoría
 */
window.EMS_DATA = {
  bodyPartLabels: {
    head: "Cabeza y cuello",
    torso: "Tórax y abdomen",
    right_arm: "Brazo derecho",
    left_arm: "Brazo izquierdo",
    right_leg: "Pierna derecha",
    left_leg: "Pierna izquierda"
  },

  bodyPartCoords: {
    head: { x: 160, y: 66 },
    torso: { x: 160, y: 185 },
    right_arm: { x: 86, y: 195 },
    left_arm: { x: 234, y: 195 },
    right_leg: { x: 135, y: 335 },
    left_leg: { x: 185, y: 335 }
  },

  bodyMapCoords: {
    head: { x: 110, y: 36 },
    torso: { x: 110, y: 145 },
    right_arm: { x: 64, y: 160 },
    left_arm: { x: 156, y: 160 },
    right_leg: { x: 94, y: 295 },
    left_leg: { x: 126, y: 295 }
  },

  categories: {
    hemorragias: {
      id: "hemorragias",
      title: "Hemorragias",
      theme: "theme-hemorragias",
      path: "html/hemorragias/index.html",
      steps: [
        "Exponer la herida (cortar ropa con tijeras)",
        "Limpiar y desinfectar (suero / clorhexidina)",
        "Aplicar gasas estériles y presión directa",
        "Estabilizar con vendaje compresivo (o torniquete)"
      ],
      injuryFields: [
        {
          id: "zone",
          label: "Localización anatómica",
          type: "select",
          options: [
            { value: "right_arm", label: "Brazo / Antebrazo derecho" },
            { value: "left_arm", label: "Brazo / Antebrazo izquierdo" },
            { value: "right_leg", label: "Pierna / Muslo derecho" },
            { value: "left_leg", label: "Pierna / Muslo izquierdo" },
            { value: "torso", label: "Tórax / Abdomen" },
            { value: "head", label: "Cabeza / Cuello" }
          ]
        },
        {
          id: "woundType",
          label: "Tipo de herida",
          type: "select",
          options: [
            "Laceración / Corte inciso",
            "Abrasión / Erosión extensa",
            "Herida punzante",
            "Herida contusa / Desgarro",
            "Avulsión / Amputación parcial"
          ]
        },
        {
          id: "bleedingRate",
          label: "Intensidad del sangrado",
          type: "select",
          options: [
            "Sangrado leve (capilar / en sábana)",
            "Sangrado moderado (venoso continuo)",
            "Sangrado abundante / pulsátil (sospecha arterial)",
            "Sangrado exanguinante / crítico"
          ]
        },
        {
          id: "contamination",
          label: "Estado / Contaminación",
          type: "select",
          options: [
            "Limpia / Bordes regulares",
            "Con suciedad / tierra superficial",
            "Con cuerpo extraño enclavado (NO retirar)",
            "Coágulos inestables"
          ]
        },
        {
          id: "notes",
          label: "Detalle adicional de la lesión (opcional)",
          type: "text",
          placeholder: "Ej. Corte de 6 cm en cara anterior..."
        }
      ],
      preset: {
        patientName: "Varón 32 años",
        patientAge: "32 años",
        consciousness: "Alerta (agitado / ansioso)",
        environment: "Accidente laboral / taller",
        initialNotes: "Corte accidental con herramienta metálica. Sin alergias conocidas.",
        injuries: [
          {
            zone: "right_arm",
            woundType: "Laceración / Corte inciso",
            bleedingRate: "Sangrado abundante / pulsátil (sospecha arterial)",
            contamination: "Limpia / Bordes regulares",
            notes: "Corte profundo en cara anterior de antebrazo"
          },
          {
            zone: "left_leg",
            woundType: "Abrasión / Erosión extensa",
            bleedingRate: "Sangrado leve (capilar / en sábana)",
            contamination: "Con suciedad / tierra superficial",
            notes: "Roce tras caída secundaria"
          }
        ]
      }
    },

    fracturas: {
      id: "fracturas",
      title: "Fracturas",
      theme: "theme-fracturas",
      path: "html/fracturas/index.html",
      steps: [
        "Exponer la zona lesionada (retirar/cortar ropa)",
        "Valorar pulso, relleno capilar y sensibilidad distal",
        "Inmovilizar con férula rígida o cabestrillo",
        "Fijar con vendaje y reevaluar estado distal"
      ],
      injuryFields: [
        {
          id: "zone",
          label: "Localización anatómica",
          type: "select",
          options: [
            { value: "left_leg", label: "Pierna / Tobillo izquierdo" },
            { value: "right_leg", label: "Pierna / Tobillo derecho" },
            { value: "right_arm", label: "Brazo / Muñeca derecha" },
            { value: "left_arm", label: "Brazo / Muñeca izquierda" },
            { value: "torso", label: "Parrilla costal / Clavícula" },
            { value: "head", label: "Trauma craneofacial / Cervical" }
          ]
        },
        {
          id: "fractureType",
          label: "Tipo de lesión ósea",
          type: "select",
          options: [
            "Sospecha de fisura / Esguince grave",
            "Fractura cerrada sin deformidad evidente",
            "Fractura cerrada con deformidad angulada",
            "Fractura abierta (herida asociada)",
            "Luxación articular"
          ]
        },
        {
          id: "neurovascular",
          label: "Estado neurovascular distal",
          type: "select",
          options: [
            "Conservado (pulso, sensibilidad y relleno <2s)",
            "Dolor intenso e impotencia funcional",
            "Compromiso distal (palidez / frialdad / parestesias)",
            "Ausencia de pulso distal"
          ]
        },
        {
          id: "edema",
          label: "Inflamación / Hematoma",
          type: "select",
          options: [
            "Edema leve localizado",
            "Edema moderado y hematoma",
            "Inflamación severa a tensión"
          ]
        },
        {
          id: "notes",
          label: "Detalle adicional (opcional)",
          type: "text",
          placeholder: "Ej. Caída desde 2 metros de altura..."
        }
      ],
      preset: {
        patientName: "Mujer 41 años",
        patientAge: "41 años",
        consciousness: "Alerta (orientado)",
        environment: "Instalación deportiva",
        initialNotes: "Refiere chasquido en pierna izquierda al apoyar tras salto.",
        injuries: [
          {
            zone: "left_leg",
            fractureType: "Fractura cerrada con deformidad angulada",
            neurovascular: "Conservado (pulso, sensibilidad y relleno <2s)",
            edema: "Edema moderado y hematoma",
            notes: "Tercio medio de tibia"
          }
        ]
      }
    },

    quemaduras: {
      id: "quemaduras",
      title: "Quemaduras",
      theme: "theme-quemaduras",
      path: "html/quemaduras/index.html",
      steps: [
        "Exponer la quemadura cortando ropa no adherida",
        "Irrigar y enfriar con suero fisiológico",
        "Aplicar apósito de hidrogel y cobertura estéril",
        "Fijar sin comprimir y cubrir con manta térmica"
      ],
      injuryFields: [
        {
          id: "zone",
          label: "Zona afectada",
          type: "select",
          options: [
            { value: "right_arm", label: "Extremidad superior derecha" },
            { value: "left_arm", label: "Extremidad superior izquierda" },
            { value: "torso", label: "Tórax / Abdomen anterior" },
            { value: "head", label: "Cara / Cuello (vigilar vía aérea)" },
            { value: "right_leg", label: "Extremidad inferior derecha" },
            { value: "left_leg", label: "Extremidad inferior izquierda" }
          ]
        },
        {
          id: "depth",
          label: "Profundidad estimada",
          type: "select",
          options: [
            "1er grado (eritema, dolor, sin flictenas)",
            "2º grado superficial (flictenas íntegras, exudativa)",
            "2º grado profundo (base pálida/moteada)",
            "3er grado (escara seca, indolora al tacto)"
          ]
        },
        {
          id: "agent",
          label: "Agente causal",
          type: "select",
          options: [
            "Líquido caliente / Escaldadura",
            "Llama directa / Fuego",
            "Contacto con superficie caliente",
            "Agente químico",
            "Eléctrica"
          ]
        },
        {
          id: "extension",
          label: "Extensión aproximada",
          type: "select",
          options: [
            "Localizada (< 5% SCT)",
            "Moderada (5% - 15% SCT)",
            "Extensa (> 15% SCT)"
          ]
        },
        {
          id: "notes",
          label: "Detalle adicional (opcional)",
          type: "text",
          placeholder: "Ej. Ropa no adherida, dolor 8/10..."
        }
      ],
      preset: {
        patientName: "Varón 27 años",
        patientAge: "27 años",
        consciousness: "Alerta (orientado)",
        environment: "Domicilio · Interior",
        initialNotes: "Vuelco de recipiente con agua hirviendo hace 5 minutos.",
        injuries: [
          {
            zone: "right_arm",
            depth: "2º grado superficial (flictenas íntegras, exudativa)",
            agent: "Líquido caliente / Escaldadura",
            extension: "Localizada (< 5% SCT)",
            notes: "Cara dorsal de antebrazo"
          }
        ]
      }
    },

    "soporte-vital": {
      id: "soporte-vital",
      title: "Soporte vital",
      theme: "theme-soporte",
      path: "html/soporte-vital/index.html",
      steps: [
        "Exponer tórax y comprobar respuesta / ventilación",
        "Permeabilizar vía aérea (Guedel) y ventilar (Ambú)",
        "Iniciar compresiones y colocar parches DEA",
        "Administrar oxigenoterapia / medicación y reevaluar"
      ],
      injuryFields: [
        {
          id: "zone",
          label: "Sistema / Región prioritaria",
          type: "select",
          options: [
            { value: "torso", label: "Tórax · Función cardiorrespiratoria" },
            { value: "head", label: "Cabeza / Vía aérea y consciencia" }
          ]
        },
        {
          id: "airway",
          label: "Estado de vía aérea",
          type: "select",
          options: [
            "Permeable espontáneamente",
            "Obstruida por caída de lengua",
            "Secreciones / cuerpo extraño"
          ]
        },
        {
          id: "breathing",
          label: "Respiración",
          type: "select",
          options: [
            "Normal y simétrica",
            "Bradipnea / Respiración agónica (gasping)",
            "Ausente (apnea)"
          ]
        },
        {
          id: "circulation",
          label: "Circulación / Ritmo inicial",
          type: "select",
          options: [
            "Pulso central presente",
            "Sin pulso · Ritmo desfibrilable (FV/TVSP)",
            "Sin pulso · Ritmo no desfibrilable (Asistolia/AESP)"
          ]
        },
        {
          id: "notes",
          label: "Detalle adicional (opcional)",
          type: "text",
          placeholder: "Ej. Colapso presenciado hace 2 minutos..."
        }
      ],
      preset: {
        patientName: "Varón 58 años",
        patientAge: "58 años",
        consciousness: "Inconsciente (no responde)",
        environment: "Vía pública · Segura",
        initialNotes: "Testigos refieren pérdida súbita de consciencia mientras caminaba.",
        injuries: [
          {
            zone: "torso",
            airway: "Obstruida por caída de lengua",
            breathing: "Ausente (apnea)",
            circulation: "Sin pulso · Ritmo desfibrilable (FV/TVSP)",
            notes: "Parada cardiorrespiratoria presenciada"
          }
        ]
      }
    }
  },

  // Inventario filtrado estrictamente por categoría clínica (sin EPIs)
  inventorySections: [
    {
      id: "exposicion",
      label: "Exposición y Valoración",
      items: [
        { id: "trauma_shears", name: "Tijeras de trauma", role: "Cortar ropa", symbol: "✂", visualType: "cut_clothes", categories: ["hemorragias", "fracturas", "quemaduras", "soporte-vital"] },
        { id: "pulse_ox", name: "Pulsioxímetro", role: "SpO2 y pulso", symbol: "📟", visualType: "monitor", categories: ["hemorragias", "fracturas", "quemaduras", "soporte-vital"] },
        { id: "penlight", name: "Linterna pupilar", role: "Valoración neurológica", symbol: "🔦", visualType: "check", categories: ["fracturas", "soporte-vital"] }
      ]
    },
    {
      id: "tratamiento",
      label: "Tratamiento Específico",
      items: [
        // Hemorragias
        { id: "gauze", name: "Gasas estériles", role: "Presión directa", symbol: "▤", visualType: "gauze", categories: ["hemorragias"] },
        { id: "bandage", name: "Venda compresiva", role: "Estabilizar gasas", symbol: "▥", visualType: "bandage", categories: ["hemorragias"] },
        { id: "hemostatic", name: "Apósito hemostático", role: "Sangrado severo", symbol: "✚", visualType: "gauze", categories: ["hemorragias"] },
        { id: "tourniquet", name: "Torniquete", role: "Hemorragia crítica", symbol: "⛨", visualType: "tourniquet", categories: ["hemorragias"] },

        // Fracturas
        { id: "splint_rigid", name: "Férula rígida", role: "Inmovilización ósea", symbol: "║", visualType: "splint", categories: ["fracturas"] },
        { id: "sling", name: "Cabestrillo", role: "Soporte extremidad", symbol: "⊿", visualType: "splint", categories: ["fracturas"] },
        { id: "elastic_bandage", name: "Venda de fijación", role: "Asegurar férula", symbol: "▥", visualType: "bandage", categories: ["fracturas"] },
        { id: "cold_pack", name: "Bolsa frío local", role: "Reducir edema", symbol: "❄", visualType: "cold", categories: ["fracturas"] },

        // Quemaduras
        { id: "hydrogel", name: "Apósito hidrogel", role: "Enfriamiento térmico", symbol: "◈", visualType: "hydrogel", categories: ["quemaduras"] },
        { id: "sterile_sheet", name: "Paño estéril", role: "Cobertura quemadura", symbol: "⬜", visualType: "gauze", categories: ["quemaduras"] },
        { id: "soft_bandage", name: "Venda sujeción suave", role: "Fijar sin comprimir", symbol: "▥", visualType: "bandage", categories: ["quemaduras"] },
        { id: "thermal_blanket", name: "Manta térmica", role: "Evitar hipotermia", symbol: "▭", visualType: "blanket", categories: ["quemaduras"] },

        // Soporte vital
        { id: "guedel", name: "Cánula Guedel", role: "Permeabilizar vía aérea", symbol: "⟆", visualType: "airway", categories: ["soporte-vital"] },
        { id: "bvm", name: "Bolsa autoinflable", role: "Ventilación asistida", symbol: "◉", visualType: "airway", categories: ["soporte-vital"] },
        { id: "aed", name: "Desfibrilador (DEA)", role: "Parches / Análisis", symbol: "⚡", visualType: "aed", categories: ["soporte-vital"] }
      ]
    },
    {
      id: "soluciones",
      label: "Soluciones y Medicación",
      items: [
        { id: "saline", name: "Suero fisiológico 0.9%", role: "Lavado / Irrigación", symbol: "💧", visualType: "clean", categories: ["hemorragias", "quemaduras", "soporte-vital"] },
        { id: "chlorhexidine", name: "Clorhexidina", role: "Desinfección herida", symbol: "🧪", visualType: "clean", categories: ["hemorragias"] },
        { id: "txa", name: "Ácido tranexámico", role: "Control antifibrinolítico", symbol: "💊", visualType: "med", categories: ["hemorragias"] },
        { id: "analgesic_iv", name: "Analgesia protocolizada", role: "Control del dolor", symbol: "💉", visualType: "med", categories: ["fracturas", "quemaduras"] },
        { id: "oxygen", name: "Oxígeno medicinal", role: "Oxigenoterapia", symbol: "O₂", visualType: "airway", categories: ["soporte-vital", "hemorragias", "quemaduras"] },
        { id: "adrenaline", name: "Adrenalina 1mg/ml", role: "Soporte vital", symbol: "⚡", visualType: "med", categories: ["soporte-vital"] }
      ]
    }
  ]
};
