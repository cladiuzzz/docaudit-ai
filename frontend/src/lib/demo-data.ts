import type {
  ChatCitation,
  CompareResponse,
  DocumentContext,
  QuoteRecord,
  RiskFinding,
} from "@/types/audit";
import { DEFAULT_WEIGHTS, recalculateAuditScores } from "@/lib/scoring";

const DEMO_DOCUMENTS: DocumentContext[] = [
  {
    file_name: "Cotizacion_NetCore_Enterprise_2026.pdf",
    provider_name: "NetCore Solutions S.A.C.",
    pages: [
      {
        page_number: 1,
        text: "COTIZACIÓN FORMAL N° NC-2026-0418 — NetCore Solutions S.A.C. (RUC: 20604182911). Objeto: Renovación de Servidores Rack 2U y Switches Core 10GbE para Data Center Principal. Moneda: Dólares Americanos (USD). Subtotal Neto: USD 74,800.00. IGV (18%): USD 13,464.00. Total incluido IGV: USD 88,264.00. Validez de oferta: 30 días calendario.",
      },
      {
        page_number: 2,
        text: "DETALLE DE PARTIDAS: (1) 2x Servidor Dell PowerEdge R760 Rack 2U Dual Xeon Silver + 256GB RAM + RAID 10 NVMe: USD 21,500.00 c/u (Subtotal USD 43,000.00). (2) 2x Switch Core Cisco Catalyst 9300X 24p 10GbE SFP+: USD 7,900.00 c/u (Subtotal USD 15,800.00). (3) 1x Firewall Perimetral Fortinet FortiGate 200F con UTM 3 años: USD 6,800.00. (4) 1x UPS Online Doble Conversión APC Smart-UPS SRT 10kVA: USD 5,400.00. (5) Servicio de instalación en rack, cableado estructurado certificado, migración VMware y puesta en marcha: USD 3,800.00.",
      },
      {
        page_number: 3,
        text: "CONDICIONES LOGÍSTICAS Y GARANTÍA: Plazo de entrega e implementación llave en mano: 15 días calendario desde la orden de compra (stock local garantizado en Lima). Garantía técnica integral: 36 meses On-Site 24x7 con respuesta NBD (Next Business Day) y reposición de partes críticas en menos de 8 horas. Condiciones de pago: 30% adelanto contra entrega de equipamiento en almacén del cliente, 70% a 30 días calendario tras Acta de Conformidad.",
      },
      {
        page_number: 4,
        text: "PENALIDADES Y EXCLUSIONES: Se acepta penalidad por mora del 0.5% del monto total por cada día calendario de retraso imputable al proveedor, hasta un tope máximo del 10%. Exclusiones explícitas: No incluye obras civiles ni adecuación de tablero eléctrico general en cuarto de servidores. Incluye documentación As-Built, transferencia de conocimiento (8 horas) y póliza SCTR para todo el personal técnico.",
      },
    ],
  },
  {
    file_name: "Propuesta_TechAndina_Infra_v3.pdf",
    provider_name: "TechAndina Sistemas S.A.",
    pages: [
      {
        page_number: 1,
        text: "PROPUESTA ECONÓMICA v3 — TechAndina Sistemas S.A. (RUC: 20519384722). Proyecto: Suministro de Servidores y Equipamiento de Red Core. Moneda: USD. Subtotal sin IGV: USD 68,500.00. IGV (18%): USD 12,330.00. Total con IGV: USD 80,830.00. Validez de la propuesta: 15 días calendario sujetos a variación de tipo de cambio y disponibilidad de fabricante.",
      },
      {
        page_number: 2,
        text: "PARTIDAS COTIZADAS: (1) 2x Servidor HPE ProLiant DL380 Gen11 (configuración base 128GB RAM, discos SAS): USD 19,200.00 c/u (Subtotal USD 38,400.00). (2) 2x Switch Core Aruba CX 6300M 24p SFP+: USD 7,100.00 c/u (Subtotal USD 14,200.00). (3) 1x Firewall FortiGate 200F (solo hardware, suscripción UTM 1 año): USD 5,900.00. (4) 1x UPS Online Eaton 9PX 10kVA: USD 5,100.00. (5) Despacho en almacén del cliente (sin montaje ni configuración): USD 4,900.00.",
      },
      {
        page_number: 3,
        text: "PLAZO, PAGO Y GARANTÍA: Tiempo de entrega estimado: 35 días calendario por importación directa (sujeto a trámites aduaneros). Garantía estándar de fábrica: 12 meses únicamente en centro autorizado (carry-in), sin reemplazo anticipado ni soporte On-Site. Forma de pago: 60% de adelanto irrevocable a la firma de la OC y 40% contra entrega de guía de remisión (antes de pruebas de encendido).",
      },
      {
        page_number: 4,
        text: "EXCLUSIONES Y NOTAS LEGALES: Quedan expresamente excluidos: instalación física en rack, cableado de fibra óptica/patch cords, migración de máquinas virtuales, licenciamiento de hipervisor/sistema operativo y soporte fuera de horario de oficina. Nota: La presente cotización no contempla cláusula de penalidades por retraso en importación ni compromisos de SLA; cualquier retraso portuario se considera fuerza mayor.",
      },
    ],
  },
  {
    file_name: "Oferta_GlobalData_Premier_TDR.pdf",
    provider_name: "GlobalData Corp Perú S.R.L.",
    pages: [
      {
        page_number: 1,
        text: "OFERTA TÉCNICO-COMERCIAL TDR-2026-09 — GlobalData Corp Perú S.R.L. (RUC: 20488291045). Solución Integral Llave en Mano: Renovación Data Center y Core Networking Redundante. Moneda: USD. Subtotal: USD 83,200.00. IGV (18%): USD 14,976.00. Total con IGV: USD 98,176.00. Validez de oferta: 45 días calendario con precio congelado.",
      },
      {
        page_number: 2,
        text: "CUADRO ECONÓMICO: (1) 2x Servidor Dell PowerEdge R760 Dual Xeon Gold + 256GB RAM + NVMe Enterprise: USD 23,800.00 c/u (Subtotal USD 47,600.00). (2) 2x Switch Core Cisco Catalyst 9300X 24p 10GbE + módulos SFP+ incluidos: USD 8,600.00 c/u (Subtotal USD 17,200.00). (3) 1x Firewall FortiGate 200F con licencia UTM Enterprise 5 años: USD 7,900.00. (4) 1x UPS APC Smart-UPS SRT 10kVA con tarjeta SNMP: USD 5,600.00. (5) Implementación llave en mano, migración en ventana nocturna, hardening de seguridad y certificación Fluke: USD 4,900.00.",
      },
      {
        page_number: 3,
        text: "NIVELES DE SERVICIO Y GARANTÍA: Plazo total de entrega e implementación: 22 días calendario. Garantía Premier ProSupport Plus de 60 meses (5 años) 24x7x365 con atención en sitio en 4 horas y equipo de respaldo en préstamo ante falla crítica. Condiciones de pago: 20% adelanto contra carta fianza, 50% contra entrega de hardware y 30% a 45 días tras Acta de Conformidad final.",
      },
      {
        page_number: 4,
        text: "CUMPLIMIENTO CONTRACTUAL Y PENALIDADES: Se acepta penalidad del 0.75% diario por incumplimiento de cronograma (tope 10%) y créditos de servicio por incumplimiento de SLA > 99.95%. No presenta exclusiones técnicas dentro del alcance del TDR; incluye póliza de responsabilidad civil, SCTR, documentación ejecutiva y capacitación certificada de 16 horas.",
      },
    ],
  },
];

const DEMO_FINDINGS: RiskFinding[] = [
  {
    id: "rf-demo-1",
    provider_name: "TechAndina Sistemas S.A.",
    document_name: "Propuesta_TechAndina_Infra_v3.pdf",
    category: "exclusion",
    severity: "high",
    title: "Excluye instalación en rack, cableado y migración VMware",
    description:
      "Aunque presenta el menor precio inicial ($80,830), excluye montaje físico, patch cords de fibra y migración de servidores. Contratar estos servicios aparte sumaría entre $6,500 y $9,000 adicionales.",
    page_ref: 4,
  },
  {
    id: "rf-demo-2",
    provider_name: "TechAndina Sistemas S.A.",
    document_name: "Propuesta_TechAndina_Infra_v3.pdf",
    category: "missing_clause",
    severity: "high",
    title: "Sin cláusula de penalidades ni SLA por retrasos de importación",
    description:
      "La propuesta rechaza explícitamente penalidades por mora y clasifica demoras aduaneras como fuerza mayor, transfiriendo el 100% del riesgo de cronograma al comprador.",
    page_ref: 4,
  },
  {
    id: "rf-demo-3",
    provider_name: "TechAndina Sistemas S.A.",
    document_name: "Propuesta_TechAndina_Infra_v3.pdf",
    category: "commercial",
    severity: "high",
    title: "Adelanto elevado (60% irrevocable) y pago total previo a pruebas",
    description:
      "Exige 60% de anticipo al emitir la OC y 40% contra guía de remisión antes de verificar encendido o conformidad técnica.",
    page_ref: 3,
  },
  {
    id: "rf-demo-4",
    provider_name: "TechAndina Sistemas S.A.",
    document_name: "Propuesta_TechAndina_Infra_v3.pdf",
    category: "technical",
    severity: "medium",
    title: "Garantía limitada a 12 meses Carry-In y memoria RAM menor (128GB)",
    description:
      "Ofrece solo 1 año sin atención en sitio y servidores con 128GB RAM SAS frente a los 256GB NVMe de NetCore y GlobalData.",
    page_ref: 2,
  },
  {
    id: "rf-demo-5",
    provider_name: "NetCore Solutions S.A.C.",
    document_name: "Cotizacion_NetCore_Enterprise_2026.pdf",
    category: "exclusion",
    severity: "low",
    title: "No incluye adecuación de tablero eléctrico ni obras civiles",
    description:
      "Exclusión estándar de infraestructura física previa en cuarto de servidores; requiere validar disponibilidad de energía antes del día de montaje.",
    page_ref: 4,
  },
  {
    id: "rf-demo-6",
    provider_name: "GlobalData Corp Perú S.R.L.",
    document_name: "Oferta_GlobalData_Premier_TDR.pdf",
    category: "commercial",
    severity: "low",
    title: "Sobrecosto de +11.2% frente a NetCore (+21.5% vs TechAndina)",
    description:
      "Excelente cobertura contractual y garantía de 60 meses, pero el monto total ($98,176) supera en $9,912 la propuesta de NetCore.",
    page_ref: 1,
  },
];

const EMPTY_SCORES = {
  price_score: 0,
  delivery_score: 0,
  warranty_score: 0,
  risk_score: 0,
  weighted_price: 0,
  weighted_delivery: 0,
  weighted_warranty: 0,
  weighted_risk: 0,
  total_score: 0,
};

const RAW_DEMO_QUOTES: QuoteRecord[] = [
  {
    id: "q-demo-netcore",
    file_name: "Cotizacion_NetCore_Enterprise_2026.pdf",
    page_count: 4,
    provider_name: "NetCore Solutions S.A.C.",
    tax_id: "20604182911",
    currency: "USD",
    subtotal: 74800.0,
    igv_rate: 0.18,
    igv_amount: 13464.0,
    total_with_igv: 88264.0,
    delivery_days: 15,
    payment_terms: "30% contra entrega de equipos, 70% a 30 días tras Acta de Conformidad",
    warranty_months: 36,
    offer_validity_days: 30,
    penalties_summary: "0.5% diario por mora imputable al proveedor (tope máximo 10%)",
    exclusions: ["Obras civiles y adecuación de tablero eléctrico general"],
    missing_clauses: [],
    risk_index: 14,
    risk_findings: DEMO_FINDINGS.filter(
      (f) => f.provider_name === "NetCore Solutions S.A.C."
    ),
    line_items: [
      {
        code: "SRV-R760",
        description: "Servidor Rack 2U Dual Xeon (256GB RAM, NVMe RAID 10)",
        quantity: 2,
        unit: "UND",
        unit_price: 21500,
        subtotal: 43000,
        page_ref: 2,
        notes: "Dell PowerEdge R760 con stock local en Lima",
      },
      {
        code: "NET-C9300X",
        description: "Switch Core 24p 10GbE SFP+ Administrable L3",
        quantity: 2,
        unit: "UND",
        unit_price: 7900,
        subtotal: 15800,
        page_ref: 2,
        notes: "Cisco Catalyst 9300X redundante",
      },
      {
        code: "SEC-FG200F",
        description: "Firewall Perimetral NGFW + Licencia UTM 3 años",
        quantity: 1,
        unit: "UND",
        unit_price: 6800,
        subtotal: 6800,
        page_ref: 2,
        notes: "Fortinet FortiGate 200F",
      },
      {
        code: "PWR-SRT10K",
        description: "UPS Online Doble Conversión 10kVA Rackeable",
        quantity: 1,
        unit: "UND",
        unit_price: 5400,
        subtotal: 5400,
        page_ref: 2,
        notes: "APC Smart-UPS SRT 10kVA",
      },
      {
        code: "IMP-LLAVE",
        description: "Instalación en rack, cableado certificado y migración VMware",
        quantity: 1,
        unit: "GLB",
        unit_price: 3800,
        subtotal: 3800,
        page_ref: 2,
        notes: "Incluye documentación As-Built y 8h capacitación",
      },
    ],
    executive_summary:
      "Mejor equilibrio costo-riesgo-plazo: entrega llave en mano en 15 días con stock local, garantía 36 meses On-Site 24x7 y penalidades claras.",
    confidence_score: 0.97,
    scores: EMPTY_SCORES,
    rank: 1,
    is_recommended: true,
  },
  {
    id: "q-demo-techandina",
    file_name: "Propuesta_TechAndina_Infra_v3.pdf",
    page_count: 4,
    provider_name: "TechAndina Sistemas S.A.",
    tax_id: "20519384722",
    currency: "USD",
    subtotal: 68500.0,
    igv_rate: 0.18,
    igv_amount: 12330.0,
    total_with_igv: 80830.0,
    delivery_days: 35,
    payment_terms: "60% adelanto irrevocable a la firma de OC, 40% contra guía de remisión",
    warranty_months: 12,
    offer_validity_days: 15,
    penalties_summary: "No acepta penalidades por retraso ni compromisos de SLA",
    exclusions: [
      "Instalación física en rack y montaje",
      "Cableado de fibra óptica y patch cords",
      "Migración de máquinas virtuales y licenciamiento OS",
      "Soporte fuera de horario de oficina",
    ],
    missing_clauses: [
      "Cláusula de penalidades por retraso",
      "Acuerdo de Nivel de Servicio (SLA) y reemplazo anticipado",
      "Acta de Conformidad técnica vinculada al pago final",
    ],
    risk_index: 68,
    risk_findings: DEMO_FINDINGS.filter(
      (f) => f.provider_name === "TechAndina Sistemas S.A."
    ),
    line_items: [
      {
        code: "SRV-DL380",
        description: "Servidor Rack 2U Dual Xeon (128GB RAM, discos SAS)",
        quantity: 2,
        unit: "UND",
        unit_price: 19200,
        subtotal: 38400,
        page_ref: 2,
        notes: "HPE ProLiant DL380 Gen11 (menor RAM que otras ofertas)",
      },
      {
        code: "NET-CX6300",
        description: "Switch Core 24p 10GbE SFP+ Administrable L3",
        quantity: 2,
        unit: "UND",
        unit_price: 7100,
        subtotal: 14200,
        page_ref: 2,
        notes: "Aruba CX 6300M",
      },
      {
        code: "SEC-FG200F",
        description: "Firewall Perimetral NGFW + Licencia UTM 1 año",
        quantity: 1,
        unit: "UND",
        unit_price: 5900,
        subtotal: 5900,
        page_ref: 2,
        notes: "Suscripción UTM solo por 12 meses",
      },
      {
        code: "PWR-9PX10K",
        description: "UPS Online Doble Conversión 10kVA Rackeable",
        quantity: 1,
        unit: "UND",
        unit_price: 5100,
        subtotal: 5100,
        page_ref: 2,
        notes: "Eaton 9PX 10kVA",
      },
      {
        code: "LOG-DESP",
        description: "Despacho en almacén (sin instalación ni configuración)",
        quantity: 1,
        unit: "GLB",
        unit_price: 4900,
        subtotal: 4900,
        page_ref: 2,
        notes: "Excluye montaje, cableado y migración",
      },
    ],
    executive_summary:
      "Menor precio nominal, pero con alto riesgo operativo y costos ocultos: entrega en 35 días, sin instalación ni penalidades, adelanto del 60% y garantía carry-in de 12 meses.",
    confidence_score: 0.96,
    scores: EMPTY_SCORES,
    rank: 3,
    is_recommended: false,
  },
  {
    id: "q-demo-globaldata",
    file_name: "Oferta_GlobalData_Premier_TDR.pdf",
    page_count: 4,
    provider_name: "GlobalData Corp Perú S.R.L.",
    tax_id: "20488291045",
    currency: "USD",
    subtotal: 83200.0,
    igv_rate: 0.18,
    igv_amount: 14976.0,
    total_with_igv: 98176.0,
    delivery_days: 22,
    payment_terms: "20% con carta fianza, 50% entrega HW, 30% a 45 días tras Conformidad",
    warranty_months: 60,
    offer_validity_days: 45,
    penalties_summary: "0.75% diario por retraso (tope 10%) + créditos por SLA > 99.95%",
    exclusions: [],
    missing_clauses: [],
    risk_index: 6,
    risk_findings: DEMO_FINDINGS.filter(
      (f) => f.provider_name === "GlobalData Corp Perú S.R.L."
    ),
    line_items: [
      {
        code: "SRV-R760G",
        description: "Servidor Rack 2U Dual Xeon Gold (256GB RAM, NVMe)",
        quantity: 2,
        unit: "UND",
        unit_price: 23800,
        subtotal: 47600,
        page_ref: 2,
        notes: "Dell PowerEdge R760 Xeon Gold + ProSupport Plus",
      },
      {
        code: "NET-C9300X",
        description: "Switch Core 24p 10GbE SFP+ con transceivers incluidos",
        quantity: 2,
        unit: "UND",
        unit_price: 8600,
        subtotal: 17200,
        page_ref: 2,
        notes: "Cisco Catalyst 9300X + módulos SFP+ originales",
      },
      {
        code: "SEC-FG200F",
        description: "Firewall Perimetral NGFW + Licencia UTM 5 años",
        quantity: 1,
        unit: "UND",
        unit_price: 7900,
        subtotal: 7900,
        page_ref: 2,
        notes: "FortiGate 200F Enterprise Bundle 5 años",
      },
      {
        code: "PWR-SRT10K",
        description: "UPS Online Doble Conversión 10kVA + Tarjeta SNMP",
        quantity: 1,
        unit: "UND",
        unit_price: 5600,
        subtotal: 5600,
        page_ref: 2,
        notes: "APC Smart-UPS SRT 10kVA",
      },
      {
        code: "IMP-PREM",
        description: "Implementación llave en mano, migración nocturna y Fluke",
        quantity: 1,
        unit: "GLB",
        unit_price: 4900,
        subtotal: 4900,
        page_ref: 2,
        notes: "Incluye hardening de seguridad y 16h capacitación",
      },
    ],
    executive_summary:
      "Propuesta de máxima solidez técnica y legal (garantía 60 meses 24x7 con respuesta en 4h y cero exclusiones), ideal si el comité prioriza misión crítica sobre CAPEX.",
    confidence_score: 0.98,
    scores: EMPTY_SCORES,
    rank: 2,
    is_recommended: false,
  },
];

export function createDemoAudit(): CompareResponse {
  const base: CompareResponse = {
    audit_id: "demo-servidores-redes-2026",
    project_title: "Renovación de Servidores Rack y Redes Core 2026",
    created_at: new Date().toISOString(),
    base_currency: "USD",
    weights: { ...DEFAULT_WEIGHTS },
    quotes: RAW_DEMO_QUOTES,
    recommended_quote_id: "q-demo-netcore",
    risk_findings: DEMO_FINDINGS,
    summary_metrics: {
      lowest_total: 80830,
      highest_total: 98176,
      average_total: 89090,
      potential_savings: 17346,
      fastest_delivery_days: 15,
      longest_warranty_months: 60,
      total_risk_findings: DEMO_FINDINGS.length,
      high_severity_findings: DEMO_FINDINGS.filter((f) => f.severity === "high")
        .length,
    },
    documents: DEMO_DOCUMENTS,
  };

  return recalculateAuditScores(base, DEFAULT_WEIGHTS);
}

export const SUGGESTED_CHAT_QUESTIONS = [
  "¿Quién ofrece mejor garantía?",
  "¿Qué exclusiones tiene la opción más barata?",
  "Compara las penalidades y condiciones de pago",
  "¿Por qué conviene el proveedor recomendado?",
];

/**
 * Deterministic local citation-backed Q&A engine for Demo Mode (works offline / Vercel without API key).
 */
export function answerDemoQuestion(
  question: string,
  audit: CompareResponse
): { answer: string; citations: ChatCitation[]; model_used: string } {
  const q = question.toLowerCase();
  const winner = audit.quotes.find((item) => item.is_recommended) ?? audit.quotes[0];
  const cheapest = [...audit.quotes].sort(
    (a, b) => a.total_with_igv - b.total_with_igv
  )[0];
  const bestWarranty = [...audit.quotes].sort(
    (a, b) => b.warranty_months - a.warranty_months
  )[0];

  if (q.includes("garant") || q.includes("soporte") || q.includes("sla")) {
    return {
      answer:
        `**GlobalData Corp Perú S.R.L.** ofrece la mejor cobertura de garantía con **60 meses (5 años) ProSupport Plus 24x7x365**, respuesta en sitio en 4 horas y equipo de respaldo en préstamo [Oferta_GlobalData_Premier_TDR.pdf, pág. 3].\n\n` +
        `En segundo lugar, **NetCore Solutions S.A.C.** otorga **36 meses On-Site 24x7 NBD** con reposición de partes críticas en menos de 8 horas [Cotizacion_NetCore_Enterprise_2026.pdf, pág. 3]. ` +
        `Por último, **TechAndina Sistemas S.A.** solo ofrece **12 meses carry-in** en centro autorizado, sin soporte en sitio ni reemplazo anticipado [Propuesta_TechAndina_Infra_v3.pdf, pág. 3].`,
      citations: [
        {
          document_name: "Oferta_GlobalData_Premier_TDR.pdf",
          page: 3,
          excerpt:
            "Garantía Premier ProSupport Plus de 60 meses (5 años) 24x7x365 con atención en sitio en 4 horas y equipo de respaldo.",
        },
        {
          document_name: "Cotizacion_NetCore_Enterprise_2026.pdf",
          page: 3,
          excerpt:
            "Garantía técnica integral: 36 meses On-Site 24x7 con respuesta NBD y reposición de partes críticas en menos de 8 horas.",
        },
        {
          document_name: "Propuesta_TechAndina_Infra_v3.pdf",
          page: 3,
          excerpt:
            "Garantía estándar de fábrica: 12 meses únicamente en centro autorizado (carry-in), sin reemplazo anticipado.",
        },
      ],
      model_used: "DocAudit Demo Engine (Citas Verificadas)",
    };
  }

  if (
    q.includes("exclusi") ||
    q.includes("barat") ||
    q.includes("oculto") ||
    q.includes("techandina") ||
    q.includes("riesgo")
  ) {
    return {
      answer:
        `La opción más económica nominalmente es **${cheapest.provider_name}** (Total con IGV: USD ${cheapest.total_with_igv.toLocaleString("es-PE")}), pero presenta **4 exclusiones críticas de alcance** [Propuesta_TechAndina_Infra_v3.pdf, pág. 4]:\n` +
        `• No incluye instalación física en rack ni puesta en marcha.\n` +
        `• Excluye cableado de fibra óptica y patch cords.\n` +
        `• No contempla migración de máquinas virtuales ni licenciamiento de hipervisor/SO.\n` +
        `• Excluye soporte fuera de horario de oficina y además **no acepta penalidades por mora** ni compromisos de SLA [Propuesta_TechAndina_Infra_v3.pdf, pág. 4].\n\n` +
        `Además, sus servidores vienen con **128GB RAM SAS** (la mitad de RAM frente a NetCore y GlobalData) y licencia UTM de solo 1 año [Propuesta_TechAndina_Infra_v3.pdf, pág. 2].`,
      citations: [
        {
          document_name: "Propuesta_TechAndina_Infra_v3.pdf",
          page: 4,
          excerpt:
            "Quedan expresamente excluidos: instalación física en rack, cableado de fibra óptica/patch cords, migración de máquinas virtuales, licenciamiento y soporte fuera de horario.",
        },
        {
          document_name: "Propuesta_TechAndina_Infra_v3.pdf",
          page: 2,
          excerpt:
            "Servidor HPE ProLiant DL380 Gen11 (configuración base 128GB RAM, discos SAS) y suscripción UTM 1 año.",
        },
      ],
      model_used: "DocAudit Demo Engine (Citas Verificadas)",
    };
  }

  if (q.includes("penal") || q.includes("pago") || q.includes("adelanto") || q.includes("crédito")) {
    return {
      answer:
        `Comparativo de **penalidades y condiciones de pago**:\n\n` +
        `1. **GlobalData Corp Perú**: 0.75% diario de penalidad (tope 10%) + créditos SLA > 99.95% [Oferta_GlobalData_Premier_TDR.pdf, pág. 4]. Pago: 20% con carta fianza, 50% contra hardware y 30% a 45 días tras Conformidad [Oferta_GlobalData_Premier_TDR.pdf, pág. 3].\n` +
        `2. **NetCore Solutions**: 0.5% diario por mora imputable (tope 10%) [Cotizacion_NetCore_Enterprise_2026.pdf, pág. 4]. Pago favorable: 30% contra entrega de equipos y 70% a 30 días tras Acta de Conformidad [Cotizacion_NetCore_Enterprise_2026.pdf, pág. 3].\n` +
        `3. **TechAndina Sistemas**: **Rechaza penalidades** por retraso aduanero [Propuesta_TechAndina_Infra_v3.pdf, pág. 4] y exige **60% de adelanto irrevocable** + 40% contra guía de remisión antes de pruebas [Propuesta_TechAndina_Infra_v3.pdf, pág. 3].`,
      citations: [
        {
          document_name: "Cotizacion_NetCore_Enterprise_2026.pdf",
          page: 3,
          excerpt:
            "30% adelanto contra entrega de equipamiento en almacén del cliente, 70% a 30 días calendario tras Acta de Conformidad.",
        },
        {
          document_name: "Cotizacion_NetCore_Enterprise_2026.pdf",
          page: 4,
          excerpt:
            "Penalidad por mora del 0.5% del monto total por cada día calendario de retraso imputable, hasta tope del 10%.",
        },
        {
          document_name: "Propuesta_TechAndina_Infra_v3.pdf",
          page: 3,
          excerpt:
            "60% de adelanto irrevocable a la firma de la OC y 40% contra entrega de guía de remisión (antes de pruebas de encendido).",
        },
        {
          document_name: "Oferta_GlobalData_Premier_TDR.pdf",
          page: 4,
          excerpt:
            "Penalidad del 0.75% diario por incumplimiento de cronograma (tope 10%) y créditos de servicio por SLA > 99.95%.",
        },
      ],
      model_used: "DocAudit Demo Engine (Citas Verificadas)",
    };
  }

  if (q.includes("plazo") || q.includes("entrega") || q.includes("tiempo") || q.includes("rápido")) {
    return {
      answer:
        `El proveedor más rápido es **NetCore Solutions S.A.C.** con **15 días calendario** llave en mano gracias a stock local en Lima [Cotizacion_NetCore_Enterprise_2026.pdf, pág. 3].\n\n` +
        `Le sigue **GlobalData Corp Perú** con **22 días calendario** [Oferta_GlobalData_Premier_TDR.pdf, pág. 3], mientras que **TechAndina Sistemas** requiere **35 días calendario** por importación directa sujeta a trámites aduaneros [Propuesta_TechAndina_Infra_v3.pdf, pág. 3].`,
      citations: [
        {
          document_name: "Cotizacion_NetCore_Enterprise_2026.pdf",
          page: 3,
          excerpt:
            "Plazo de entrega e implementación llave en mano: 15 días calendario desde la orden de compra (stock local garantizado en Lima).",
        },
        {
          document_name: "Oferta_GlobalData_Premier_TDR.pdf",
          page: 3,
          excerpt: "Plazo total de entrega e implementación: 22 días calendario.",
        },
        {
          document_name: "Propuesta_TechAndina_Infra_v3.pdf",
          page: 3,
          excerpt:
            "Tiempo de entrega estimado: 35 días calendario por importación directa (sujeto a trámites aduaneros).",
        },
      ],
      model_used: "DocAudit Demo Engine (Citas Verificadas)",
    };
  }

  // General / Recommended vendor explanation adapting dynamically to current slider weights!
  return {
    answer:
      `Con tu ponderación actual (Precio ${audit.weights.price}%, Plazo ${audit.weights.delivery}%, Garantía ${audit.weights.warranty}%, Riesgo ${audit.weights.risk}%), el **Proveedor Recomendado** es **${winner.provider_name}** con un puntaje ponderado de **${winner.scores.total_score.toFixed(1)} / 100** [${winner.file_name}, pág. 1].\n\n` +
      `• **Total con IGV (18%):** USD ${winner.total_with_igv.toLocaleString("es-PE")} [${winner.file_name}, pág. 1].\n` +
      `• **Plazo y Garantía:** ${winner.delivery_days} días de entrega y ${winner.warranty_months} meses de garantía [${winner.file_name}, pág. 3].\n` +
      `• **Resumen ejecutivo:** ${winner.executive_summary} (Si prefieres maximizar cobertura de garantía a 60 meses, **${bestWarranty.provider_name}** encabeza esa dimensión [${bestWarranty.file_name}, pág. 3]).`,
    citations: [
      {
        document_name: winner.file_name,
        page: 1,
        excerpt: `Total incluido IGV: USD ${winner.total_with_igv.toLocaleString("es-PE")} — ${winner.provider_name} (RUC ${winner.tax_id}).`,
      },
      {
        document_name: winner.file_name,
        page: 3,
        excerpt: `Plazo: ${winner.delivery_days} días calendario | Garantía: ${winner.warranty_months} meses | Pago: ${winner.payment_terms}.`,
      },
      {
        document_name: winner.file_name,
        page: 4,
        excerpt: `Penalidades: ${winner.penalties_summary}.`,
      },
    ],
    model_used: "DocAudit Demo Engine (Citas Verificadas)",
  };
}
