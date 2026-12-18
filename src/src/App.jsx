import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  deleteDoc,
  collection,
  onSnapshot
} from 'firebase/firestore';
import {
  Calculator,
  Building2,
  Package,
  Layers,
  CalendarRange,
  ShieldCheck,
  Plus,
  Trash2,
  Copy,
  FolderOpen,
  Cloud,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  FileText,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  X,
  Lock,
  UserCheck,
  Search,
  Printer,
  SlidersHorizontal,
  Download,
  RotateCcw
} from 'lucide-react';

// ============================================================================
// INICIALIZACIÓN SEGURA DE FIREBASE
// ============================================================================
let viteEnv = {};
try {
  viteEnv = import.meta.env || {};
} catch {
  viteEnv = {};
}

const ENV_FIREBASE_CONFIG = {
  apiKey: viteEnv.VITE_FIREBASE_API_KEY || '',
  authDomain: viteEnv.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: viteEnv.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: viteEnv.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: viteEnv.VITE_FIREBASE_APP_ID || ''
};

let firebaseApp = null;
let auth = null;
let db = null;

try {
  const firebaseConfig =
    typeof __firebase_config !== 'undefined' && __firebase_config
      ? JSON.parse(__firebase_config)
      : ENV_FIREBASE_CONFIG;

  if (firebaseConfig && firebaseConfig.apiKey) {
    firebaseApp = initializeApp(firebaseConfig);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp);
  }
} catch (err) {
  console.warn('Firebase en modo local:', err);
}

const appId =
  typeof __app_id !== 'undefined' && __app_id ? __app_id : 'presupuestador-de-obra';

const HOY_ISO = new Date().toISOString().slice(0, 10);

// ============================================================================
// RUBROS PRINCIPALES BASE Y CATÁLOGO INICIAL
// ============================================================================
const RUBROS_PRINCIPALES_BASE = [
  { codigo: '01', nombre: '01. Implantación y Movimiento de Suelos' },
  { codigo: '02', nombre: '02. Cimentaciones y Estructura HºAº' },
  { codigo: '03', nombre: '03. Mampostería y Cerramientos' },
  { codigo: '04', nombre: '04. Impermeabilizaciones y Aislaciones' },
  { codigo: '05', nombre: '05. Revoques' },
  { codigo: '06', nombre: '06. Contrapisos y Carpetas' },
  { codigo: '07', nombre: '07. Pisos y Revestimientos' },
  { codigo: '08', nombre: '08. Cielorrasos' },
  { codigo: '09', nombre: '09. Carpinterías y Aberturas' },
  { codigo: '10', nombre: '10. Instalación Sanitaria' },
  { codigo: '11', nombre: '11. Instalación Eléctrica' },
  { codigo: '12', nombre: '12. Pintura' },
  { codigo: '13', nombre: '13. Equipamiento y Exteriores' }
];

const INITIAL_CONFIG = {
  codigo: 581,
  proyecto: 'VIVIENDA UNIFAMILIAR — ESTUDIO',
  comitente: 'Cliente Particular',
  domicilio: '',
  telefono: '',
  correo: '',
  tipoObra: 'CONTRATO', // 'CONTRATO' | 'ADMINISTRACION'
  rendimientoMoPct: 90,
  desperdicioMatPct: 5,
  llssPct: 71.8, // % Leyes Sociales sobre monto imponible (Mano de Obra)
  ubicacion: 'MONTEVIDEO',
  superficie: 120,
  moneda: 'USD', // 'USD' | 'URU' | 'UI' | 'ARS'
  tipoCambio: 42.5, // $ por 1 USD
  valorUiBrou: 6.18, // $ por 1 UI (BROU)
  tipoCambioArs: 1180, // $ ARG por 1 USD
  ivaPct: 22,
  gastosGeneralesPct: 0,
  beneficioPct: 20,
  vigenciaDias: 60
};

const INITIAL_INSUMOS = [
  // Mano de Obra
  { id: 'ins-6', codigo: 'MO-01', familia: 'Mano de Obra', nombre: 'Oficial Albañil / Encofrador', unidad: 'hs', precio: 14.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-7', codigo: 'MO-02', familia: 'Mano de Obra', nombre: 'Ayudante / Peón Práctico de Obra', unidad: 'hs', precio: 9.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-15', codigo: 'MO-03', familia: 'Mano de Obra', nombre: 'Oficial Sanitario / Instalador', unidad: 'hs', precio: 16.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-16', codigo: 'MO-04', familia: 'Mano de Obra', nombre: 'Oficial Electricista', unidad: 'hs', precio: 16.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-17', codigo: 'MO-05', familia: 'Mano de Obra', nombre: 'Oficial Pintor / Yesero', unidad: 'hs', precio: 14.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-18', codigo: 'MO-06', familia: 'Equipos', nombre: 'Retroexcavadora / Maquinaria Movimiento Suelo', unidad: 'hs', precio: 58.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Hormigones, Áridos y Cementos
  { id: 'ins-1', codigo: 'MAT-01', familia: 'Cementos y Cales', nombre: 'Cemento Portland x 25kg / equiv. 50kg', unidad: 'bolsa', precio: 11.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-2', codigo: 'MAT-02', familia: 'Hormigones', nombre: 'Hormigón Elaborado H21 puesto en obra', unidad: 'm³', precio: 138.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-19', codigo: 'MAT-02B', familia: 'Hormigones', nombre: 'Hormigón Elaborado H25 estructural', unidad: 'm³', precio: 149.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-10', codigo: 'MAT-08', familia: 'Áridos', nombre: 'Arena Fina / Gruesa limpia', unidad: 'm³', precio: 32.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-20', codigo: 'MAT-08B', familia: 'Áridos', nombre: 'Pedregullo / Grava lavada', unidad: 'm³', precio: 38.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-21', codigo: 'MAT-08C', familia: 'Áridos', nombre: 'Balasto / Tosca compactable', unidad: 'm³', precio: 24.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-12', codigo: 'MAT-10', familia: 'Cementos y Cales', nombre: 'Cal Hidratada x 25kg', unidad: 'bolsa', precio: 6.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-22', codigo: 'MAT-10B', familia: 'Cementos y Cales', nombre: 'Cemento de Albañilería x 25kg', unidad: 'bolsa', precio: 8.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Aceros y Encofrados
  { id: 'ins-3', codigo: 'MAT-03', familia: 'Aceros', nombre: 'Hierro Tratado ADN 420 Ø12mm (barra 12m)', unidad: 'barra', precio: 19.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-23', codigo: 'MAT-03B', familia: 'Aceros', nombre: 'Hierro Tratado ADN 420 Ø8mm (barra 12m)', unidad: 'barra', precio: 9.4, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-24', codigo: 'MAT-03C', familia: 'Aceros', nombre: 'Hierro Tratado ADN 420 Ø10mm (barra 12m)', unidad: 'barra', precio: 14.1, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-25', codigo: 'MAT-03D', familia: 'Aceros', nombre: 'Malla Electrosoldada 15x15 Ø4.2mm (2.4x6m)', unidad: 'pza', precio: 42.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-26', codigo: 'MAT-13', familia: 'Maderas', nombre: 'Tabla Pino Encofrado / Puntales y Alambre', unidad: 'm²', precio: 9.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Mampostería y Yeso
  { id: 'ins-4', codigo: 'MAT-04', familia: 'Mampostería', nombre: 'Ticholo / Ladrillo Cerámico Hueco 12x18x25', unidad: 'u', precio: 0.68, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-27', codigo: 'MAT-04B', familia: 'Mampostería', nombre: 'Ticholo / Ladrillo Cerámico Hueco 18x18x33', unidad: 'u', precio: 0.85, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-8', codigo: 'MAT-06', familia: 'Mampostería', nombre: 'Ladrillo de Campo Común Macizo', unidad: 'u', precio: 0.45, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-9', codigo: 'MAT-07', familia: 'Mampostería', nombre: 'Bloque Hormigón Vibrado 20x20x40', unidad: 'u', precio: 1.85, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-28', codigo: 'MAT-07B', familia: 'Mampostería', nombre: 'Bloque Hormigón Celular HCCA 15x20x60', unidad: 'u', precio: 4.9, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-29', codigo: 'MAT-14', familia: 'Construcción en Seco', nombre: 'Placa de Yeso Estándar 12.5mm (1.20x2.40m)', unidad: 'placa', precio: 11.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-30', codigo: 'MAT-14B', familia: 'Construcción en Seco', nombre: 'Solera / Montante Galvanizado 70mm x 2.60m', unidad: 'barra', precio: 5.4, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Impermeabilizaciones y Aislaciones
  { id: 'ins-11', codigo: 'MAT-09', familia: 'Aislaciones', nombre: 'Aditivo Hidrófugo / Impermeabilizante', unidad: 'lt', precio: 3.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-31', codigo: 'MAT-09B', familia: 'Aislaciones', nombre: 'Membrana Asfáltica c/ Aluminio 4mm (rollo 10m²)', unidad: 'rollo', precio: 54.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-32', codigo: 'MAT-09C', familia: 'Aislaciones', nombre: 'Film Polietileno 200 micrones + EPS 3cm', unidad: 'm²', precio: 4.6, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Pisos, Revestimientos y Adhesivos
  { id: 'ins-5', codigo: 'MAT-05', familia: 'Terminaciones', nombre: 'Porcelanato Rectificado 60x60 Primera Calidad', unidad: 'm²', precio: 24.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-33', codigo: 'MAT-05B', familia: 'Terminaciones', nombre: 'Cerámica Esmaltada 45x45 Tránsito Medio', unidad: 'm²', precio: 14.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-34', codigo: 'MAT-05C', familia: 'Terminaciones', nombre: 'Adhesivo Impermeable p/ Porcelanato x 25kg', unidad: 'bolsa', precio: 12.9, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Aberturas, Sanitaria, Eléctrica y Pintura
  { id: 'ins-35', codigo: 'MAT-15', familia: 'Carpinterías', nombre: 'Ventana Corrediza Aluminio Anodizado Serie 25 c/DVH', unidad: 'm²', precio: 215.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-36', codigo: 'MAT-15B', familia: 'Carpinterías', nombre: 'Puerta Interior Bastidor Madera completa c/herrajes', unidad: 'u', precio: 165.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-14', codigo: 'MAT-12', familia: 'Sanitaria', nombre: 'Cañería Termofusión Agua Ø25mm + accesorios', unidad: 'ml', precio: 4.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-37', codigo: 'MAT-12B', familia: 'Sanitaria', nombre: 'Cañería PVC Sanitario Desagüe Ø110mm esp. 3.2mm', unidad: 'ml', precio: 7.4, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-38', codigo: 'MAT-12C', familia: 'Sanitaria', nombre: 'Cámara de Inspección Prefabricada 60x60 c/tapa', unidad: 'u', precio: 95.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-39', codigo: 'MAT-16', familia: 'Eléctrica', nombre: 'Materiales Puesta Eléctrica (caño, caja, cable, módulo)', unidad: 'u', precio: 18.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-40', codigo: 'MAT-16B', familia: 'Eléctrica', nombre: 'Tablero Eléctrico General c/ Térmicas y Diferencial', unidad: 'u', precio: 195.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-13', codigo: 'MAT-11', familia: 'Pintura', nombre: 'Pintura Látex Acrílico Interior Lavable x 20L', unidad: 'balde', precio: 68.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-41', codigo: 'MAT-11B', familia: 'Pintura', nombre: 'Pintura Impermeabilizante Frentes Exterior x 20L', unidad: 'balde', precio: 84.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' }
];

const INITIAL_RECETAS = [
  // 01. Implantación y Movimiento de Suelos
  {
    id: 'rec-101',
    codigo: 'IMP-01',
    rubroPadre: '01. Implantación y Movimiento de Suelos',
    rubro: 'Limpieza de terreno, replanteo y obrador inicial',
    unidad: 'm²',
    rendimientoHs: 0.25,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-6', cantidad: 0.1 },
      { insumoId: 'ins-7', cantidad: 0.15 },
      { insumoId: 'ins-26', cantidad: 0.08 }
    ]
  },
  {
    id: 'rec-102',
    codigo: 'IMP-02',
    rubroPadre: '01. Implantación y Movimiento de Suelos',
    rubro: 'Excavación mecánica de zanjas y fundaciones',
    unidad: 'm³',
    rendimientoHs: 0.85,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-18', cantidad: 0.35 },
      { insumoId: 'ins-7', cantidad: 0.5 }
    ]
  },
  {
    id: 'rec-103',
    codigo: 'IMP-03',
    rubroPadre: '01. Implantación y Movimiento de Suelos',
    rubro: 'Relleno y compactación con balasto / tosca en capas',
    unidad: 'm³',
    rendimientoHs: 1.1,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-21', cantidad: 1.25 },
      { insumoId: 'ins-18', cantidad: 0.2 },
      { insumoId: 'ins-7', cantidad: 0.9 }
    ]
  },
  // 02. Cimentaciones y Estructura HºAº
  {
    id: 'rec-1',
    codigo: 'EST-01',
    rubroPadre: '02. Cimentaciones y Estructura HºAº',
    rubro: 'Platea de fundación HºAº esp. 15cm c/ malla y film',
    unidad: 'm²',
    rendimientoHs: 1.2,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-2', cantidad: 0.16 },
      { insumoId: 'ins-25', cantidad: 0.16 },
      { insumoId: 'ins-3', cantidad: 0.35 },
      { insumoId: 'ins-32', cantidad: 1.05 },
      { insumoId: 'ins-6', cantidad: 0.7 },
      { insumoId: 'ins-7', cantidad: 0.5 }
    ]
  },
  {
    id: 'rec-2',
    codigo: 'EST-02',
    rubroPadre: '02. Cimentaciones y Estructura HºAº',
    rubro: 'Patines y zapatas de fundación HºAº H21',
    unidad: 'm³',
    rendimientoHs: 6.5,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-2', cantidad: 1.05 },
      { insumoId: 'ins-3', cantidad: 5.5 },
      { insumoId: 'ins-23', cantidad: 3.0 },
      { insumoId: 'ins-26', cantidad: 1.5 },
      { insumoId: 'ins-6', cantidad: 3.5 },
      { insumoId: 'ins-7', cantidad: 3.0 }
    ]
  },
  {
    id: 'rec-104',
    codigo: 'EST-03',
    rubroPadre: '02. Cimentaciones y Estructura HºAº',
    rubro: 'Vigas de fundación / riostras HºAº incl. encofrado',
    unidad: 'm³',
    rendimientoHs: 9.5,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-2', cantidad: 1.05 },
      { insumoId: 'ins-3', cantidad: 6.5 },
      { insumoId: 'ins-23', cantidad: 4.5 },
      { insumoId: 'ins-26', cantidad: 5.5 },
      { insumoId: 'ins-6', cantidad: 5.5 },
      { insumoId: 'ins-7', cantidad: 4.0 }
    ]
  },
  {
    id: 'rec-105',
    codigo: 'EST-04',
    rubroPadre: '02. Cimentaciones y Estructura HºAº',
    rubro: 'Pilares y columnas HºAº H25 incl. encofrado y hierro',
    unidad: 'm³',
    rendimientoHs: 13.0,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-19', cantidad: 1.05 },
      { insumoId: 'ins-3', cantidad: 8.0 },
      { insumoId: 'ins-23', cantidad: 5.5 },
      { insumoId: 'ins-26', cantidad: 8.0 },
      { insumoId: 'ins-6', cantidad: 7.5 },
      { insumoId: 'ins-7', cantidad: 5.5 }
    ]
  },
  {
    id: 'rec-106',
    codigo: 'EST-05',
    rubroPadre: '02. Cimentaciones y Estructura HºAº',
    rubro: 'Vigas superiores y encadenados HºAº H25',
    unidad: 'm³',
    rendimientoHs: 12.0,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-19', cantidad: 1.05 },
      { insumoId: 'ins-3', cantidad: 7.5 },
      { insumoId: 'ins-23', cantidad: 5.0 },
      { insumoId: 'ins-26', cantidad: 7.5 },
      { insumoId: 'ins-6', cantidad: 7.0 },
      { insumoId: 'ins-7', cantidad: 5.0 }
    ]
  },
  {
    id: 'rec-107',
    codigo: 'EST-06',
    rubroPadre: '02. Cimentaciones y Estructura HºAº',
    rubro: 'Losa maciza HºAº esp. 12cm incl. apuntalamiento',
    unidad: 'm²',
    rendimientoHs: 2.3,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-19', cantidad: 0.13 },
      { insumoId: 'ins-24', cantidad: 0.85 },
      { insumoId: 'ins-26', cantidad: 1.1 },
      { insumoId: 'ins-6', cantidad: 1.3 },
      { insumoId: 'ins-7', cantidad: 1.0 }
    ]
  },
  // 03. Mampostería y Cerramientos
  {
    id: 'rec-3',
    codigo: 'MAMP-01',
    rubroPadre: '03. Mampostería y Cerramientos',
    rubro: 'Muro exterior ticholo / cerámico hueco 18 cm',
    unidad: 'm²',
    rendimientoHs: 1.8,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-27', cantidad: 16 },
      { insumoId: 'ins-1', cantidad: 0.22 },
      { insumoId: 'ins-10', cantidad: 0.03 },
      { insumoId: 'ins-6', cantidad: 1.0 },
      { insumoId: 'ins-7', cantidad: 0.8 }
    ]
  },
  {
    id: 'rec-4',
    codigo: 'MAMP-02',
    rubroPadre: '03. Mampostería y Cerramientos',
    rubro: 'Muro interior tabique ticholo cerámico 12 cm',
    unidad: 'm²',
    rendimientoHs: 1.45,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-4', cantidad: 17 },
      { insumoId: 'ins-22', cantidad: 0.2 },
      { insumoId: 'ins-10', cantidad: 0.02 },
      { insumoId: 'ins-6', cantidad: 0.8 },
      { insumoId: 'ins-7', cantidad: 0.65 }
    ]
  },
  {
    id: 'rec-5',
    codigo: 'MAMP-03',
    rubroPadre: '03. Mampostería y Cerramientos',
    rubro: 'Muro bloque de hormigón vibrado 20x20x40',
    unidad: 'm²',
    rendimientoHs: 2.1,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-9', cantidad: 12.5 },
      { insumoId: 'ins-1', cantidad: 0.25 },
      { insumoId: 'ins-10', cantidad: 0.035 },
      { insumoId: 'ins-6', cantidad: 1.2 },
      { insumoId: 'ins-7', cantidad: 0.9 }
    ]
  },
  {
    id: 'rec-108',
    codigo: 'MAMP-04',
    rubroPadre: '03. Mampostería y Cerramientos',
    rubro: 'Muro ladrillo de campo visto 15 cm junta tomada',
    unidad: 'm²',
    rendimientoHs: 2.6,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-8', cantidad: 58 },
      { insumoId: 'ins-1', cantidad: 0.25 },
      { insumoId: 'ins-12', cantidad: 0.25 },
      { insumoId: 'ins-10', cantidad: 0.04 },
      { insumoId: 'ins-6', cantidad: 1.6 },
      { insumoId: 'ins-7', cantidad: 1.0 }
    ]
  },
  {
    id: 'rec-109',
    codigo: 'MAMP-05',
    rubroPadre: '03. Mampostería y Cerramientos',
    rubro: 'Muro bloque hormigón celular HCCA 15 cm',
    unidad: 'm²',
    rendimientoHs: 1.35,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-28', cantidad: 8.5 },
      { insumoId: 'ins-34', cantidad: 0.18 },
      { insumoId: 'ins-6', cantidad: 0.8 },
      { insumoId: 'ins-7', cantidad: 0.55 }
    ]
  },
  {
    id: 'rec-110',
    codigo: 'MAMP-06',
    rubroPadre: '03. Mampostería y Cerramientos',
    rubro: 'Tabique divisorio placa de yeso doble cara est. 70mm',
    unidad: 'm²',
    rendimientoHs: 1.1,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-29', cantidad: 0.75 },
      { insumoId: 'ins-30', cantidad: 1.1 },
      { insumoId: 'ins-17', cantidad: 0.7 },
      { insumoId: 'ins-7', cantidad: 0.4 }
    ]
  },
  // 04. Impermeabilizaciones y Aislaciones
  {
    id: 'rec-111',
    codigo: 'IMP-10',
    rubroPadre: '04. Impermeabilizaciones y Aislaciones',
    rubro: 'Capa aisladora horizontal y vertical c/ hidrófugo',
    unidad: 'ml',
    rendimientoHs: 0.55,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-1', cantidad: 0.12 },
      { insumoId: 'ins-10', cantidad: 0.015 },
      { insumoId: 'ins-11', cantidad: 0.25 },
      { insumoId: 'ins-6', cantidad: 0.35 },
      { insumoId: 'ins-7', cantidad: 0.2 }
    ]
  },
  {
    id: 'rec-112',
    codigo: 'IMP-11',
    rubroPadre: '04. Impermeabilizaciones y Aislaciones',
    rubro: 'Impermeabilización azotea c/ membrana asfáltica 4mm',
    unidad: 'm²',
    rendimientoHs: 0.65,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-31', cantidad: 0.115 },
      { insumoId: 'ins-6', cantidad: 0.4 },
      { insumoId: 'ins-7', cantidad: 0.25 }
    ]
  },
  // 05. Revoques
  {
    id: 'rec-6',
    codigo: 'REV-01',
    rubroPadre: '05. Revoques',
    rubro: 'Revoque exterior 3 capas (azotado hidrófugo, grueso y fino)',
    unidad: 'm²',
    rendimientoHs: 1.5,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-10', cantidad: 0.035 },
      { insumoId: 'ins-12', cantidad: 0.25 },
      { insumoId: 'ins-1', cantidad: 0.2 },
      { insumoId: 'ins-11', cantidad: 0.3 },
      { insumoId: 'ins-6', cantidad: 0.9 },
      { insumoId: 'ins-7', cantidad: 0.6 }
    ]
  },
  {
    id: 'rec-7',
    codigo: 'REV-02',
    rubroPadre: '05. Revoques',
    rubro: 'Revoque interior grueso y fino a la cal terminado',
    unidad: 'm²',
    rendimientoHs: 1.15,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-10', cantidad: 0.028 },
      { insumoId: 'ins-12', cantidad: 0.22 },
      { insumoId: 'ins-1', cantidad: 0.1 },
      { insumoId: 'ins-6', cantidad: 0.7 },
      { insumoId: 'ins-7', cantidad: 0.45 }
    ]
  },
  // 06. Contrapisos y Carpetas
  {
    id: 'rec-113',
    codigo: 'CON-01',
    rubroPadre: '06. Contrapisos y Carpetas',
    rubro: 'Contrapiso hormigón pobre / cascote esp. 10 cm',
    unidad: 'm²',
    rendimientoHs: 0.95,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-22', cantidad: 0.35 },
      { insumoId: 'ins-10', cantidad: 0.06 },
      { insumoId: 'ins-20', cantidad: 0.08 },
      { insumoId: 'ins-6', cantidad: 0.45 },
      { insumoId: 'ins-7', cantidad: 0.5 }
    ]
  },
  {
    id: 'rec-114',
    codigo: 'CON-02',
    rubroPadre: '06. Contrapisos y Carpetas',
    rubro: 'Carpeta de nivelación arena y portland esp. 3 cm',
    unidad: 'm²',
    rendimientoHs: 0.75,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-1', cantidad: 0.28 },
      { insumoId: 'ins-10', cantidad: 0.035 },
      { insumoId: 'ins-6', cantidad: 0.45 },
      { insumoId: 'ins-7', cantidad: 0.3 }
    ]
  },
  // 07. Pisos y Revestimientos
  {
    id: 'rec-8',
    codigo: 'PIS-01',
    rubroPadre: '07. Pisos y Revestimientos',
    rubro: 'Colocación de piso porcelanato 60x60 incl. adhesivo',
    unidad: 'm²',
    rendimientoHs: 1.2,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-5', cantidad: 1.08 },
      { insumoId: 'ins-34', cantidad: 0.25 },
      { insumoId: 'ins-6', cantidad: 0.75 },
      { insumoId: 'ins-7', cantidad: 0.45 }
    ]
  },
  {
    id: 'rec-115',
    codigo: 'PIS-02',
    rubroPadre: '07. Pisos y Revestimientos',
    rubro: 'Revestimiento cerámico en baños y cocina c/ adhesivo',
    unidad: 'm²',
    rendimientoHs: 1.4,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-33', cantidad: 1.08 },
      { insumoId: 'ins-34', cantidad: 0.22 },
      { insumoId: 'ins-6', cantidad: 0.9 },
      { insumoId: 'ins-7', cantidad: 0.5 }
    ]
  },
  {
    id: 'rec-116',
    codigo: 'PIS-03',
    rubroPadre: '07. Pisos y Revestimientos',
    rubro: 'Zócalo de porcelanato h=8cm colocado',
    unidad: 'ml',
    rendimientoHs: 0.35,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-5', cantidad: 0.11 },
      { insumoId: 'ins-34', cantidad: 0.05 },
      { insumoId: 'ins-6', cantidad: 0.25 },
      { insumoId: 'ins-7', cantidad: 0.1 }
    ]
  },
  // 08. Cielorrasos
  {
    id: 'rec-117',
    codigo: 'CIE-01',
    rubroPadre: '08. Cielorrasos',
    rubro: 'Cielorraso suspendido placa de yeso junta tomada',
    unidad: 'm²',
    rendimientoHs: 1.05,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-29', cantidad: 0.38 },
      { insumoId: 'ins-30', cantidad: 0.95 },
      { insumoId: 'ins-17', cantidad: 0.65 },
      { insumoId: 'ins-7', cantidad: 0.4 }
    ]
  },
  {
    id: 'rec-118',
    codigo: 'CIE-02',
    rubroPadre: '08. Cielorrasos',
    rubro: 'Revoque grueso y fino bajo losa en cielorraso',
    unidad: 'm²',
    rendimientoHs: 1.4,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-12', cantidad: 0.2 },
      { insumoId: 'ins-1', cantidad: 0.12 },
      { insumoId: 'ins-10', cantidad: 0.025 },
      { insumoId: 'ins-6', cantidad: 0.9 },
      { insumoId: 'ins-7', cantidad: 0.5 }
    ]
  },
  // 09. Carpinterías y Aberturas
  {
    id: 'rec-119',
    codigo: 'CAR-01',
    rubroPadre: '09. Carpinterías y Aberturas',
    rubro: 'Aberturas aluminio anodizado Serie 25 c/DVH colocadas',
    unidad: 'm²',
    rendimientoHs: 1.1,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-35', cantidad: 1.0 },
      { insumoId: 'ins-6', cantidad: 0.7 },
      { insumoId: 'ins-7', cantidad: 0.4 }
    ]
  },
  {
    id: 'rec-120',
    codigo: 'CAR-02',
    rubroPadre: '09. Carpinterías y Aberturas',
    rubro: 'Puerta interior madera completa colocada c/ herrajes',
    unidad: 'u',
    rendimientoHs: 2.5,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-36', cantidad: 1.0 },
      { insumoId: 'ins-6', cantidad: 1.6 },
      { insumoId: 'ins-7', cantidad: 0.9 }
    ]
  },
  // 10. Instalación Sanitaria
  {
    id: 'rec-9',
    codigo: 'SAN-01',
    rubroPadre: '10. Instalación Sanitaria',
    rubro: 'Tendido cañería agua fría y caliente termofusión',
    unidad: 'ml',
    rendimientoHs: 0.75,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-14', cantidad: 1.1 },
      { insumoId: 'ins-15', cantidad: 0.5 },
      { insumoId: 'ins-7', cantidad: 0.25 }
    ]
  },
  {
    id: 'rec-121',
    codigo: 'SAN-02',
    rubroPadre: '10. Instalación Sanitaria',
    rubro: 'Tendido desagüe primario/secundario PVC Ø110mm',
    unidad: 'ml',
    rendimientoHs: 0.9,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-37', cantidad: 1.05 },
      { insumoId: 'ins-15', cantidad: 0.55 },
      { insumoId: 'ins-7', cantidad: 0.35 }
    ]
  },
  {
    id: 'rec-122',
    codigo: 'SAN-03',
    rubroPadre: '10. Instalación Sanitaria',
    rubro: 'Cámara de inspección sanitaria 60x60 instalada',
    unidad: 'u',
    rendimientoHs: 3.5,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-38', cantidad: 1.0 },
      { insumoId: 'ins-1', cantidad: 0.5 },
      { insumoId: 'ins-15', cantidad: 2.0 },
      { insumoId: 'ins-7', cantidad: 1.5 }
    ]
  },
  // 11. Instalación Eléctrica
  {
    id: 'rec-123',
    codigo: 'ELE-01',
    rubroPadre: '11. Instalación Eléctrica',
    rubro: 'Puesta eléctrica embutida completa (luz / tomacorriente)',
    unidad: 'u',
    rendimientoHs: 1.4,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-39', cantidad: 1.0 },
      { insumoId: 'ins-16', cantidad: 0.9 },
      { insumoId: 'ins-7', cantidad: 0.5 }
    ]
  },
  {
    id: 'rec-124',
    codigo: 'ELE-02',
    rubroPadre: '11. Instalación Eléctrica',
    rubro: 'Tablero eléctrico principal c/ protecciones diferenciales',
    unidad: 'u',
    rendimientoHs: 5.0,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-40', cantidad: 1.0 },
      { insumoId: 'ins-16', cantidad: 3.5 },
      { insumoId: 'ins-7', cantidad: 1.5 }
    ]
  },
  // 12. Pintura
  {
    id: 'rec-10',
    codigo: 'PINT-01',
    rubroPadre: '12. Pintura',
    rubro: 'Pintura látex acrílico interior muros y cielorrasos (2 manos)',
    unidad: 'm²',
    rendimientoHs: 0.45,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-13', cantidad: 0.018 },
      { insumoId: 'ins-17', cantidad: 0.3 },
      { insumoId: 'ins-7', cantidad: 0.15 }
    ]
  },
  {
    id: 'rec-125',
    codigo: 'PINT-02',
    rubroPadre: '12. Pintura',
    rubro: 'Pintura impermeabilizante exterior fachadas (3 manos)',
    unidad: 'm²',
    rendimientoHs: 0.55,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-41', cantidad: 0.022 },
      { insumoId: 'ins-17', cantidad: 0.38 },
      { insumoId: 'ins-7', cantidad: 0.17 }
    ]
  },
  // 13. Equipamiento y Exteriores
  {
    id: 'rec-126',
    codigo: 'EXT-01',
    rubroPadre: '13. Equipamiento y Exteriores',
    rubro: 'Pavimento exterior / vereda Hº peinado esp. 8cm c/malla',
    unidad: 'm²',
    rendimientoHs: 0.95,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-2', cantidad: 0.085 },
      { insumoId: 'ins-25', cantidad: 0.08 },
      { insumoId: 'ins-6', cantidad: 0.55 },
      { insumoId: 'ins-7', cantidad: 0.4 }
    ]
  }
];

const INITIAL_SETTINGS = {
  brandName: 'Estudio Presupuestador Pro',
  trialDays: 30,
  claveMaestra: 'admin123',
  paywallEnabled: false,
  updatedAt: HOY_ISO
};

const MANUAL_PLACAS = [
  { titulo: '1. Pestaña Obra', texto: 'Desplegables únicamente para Moneda y Tipo de Obra. El resto son casilleros simples con valores por defecto listos: LLSS 71.8%, IVA 22%, Beneficio 20%, Desperdicio 5% y Rendimiento MO 90%.' },
  { titulo: '2. Monedas en Vivo (USD, $, UI)', texto: 'Cambiá rápidamente entre USD, $ y UI desde la barra superior, Insumos o Recetas: todos los costos unitarios, materiales y totales se convierten al instante.' },
  { titulo: '3. Calculadora Emergente (+ref)', texto: 'En Presupuesto, el botón de calculadora abre un formulario en el centro de la pantalla. Al Guardar se cierra y conserva todas tus referencias para editarlas cuando vuelvas a tocarla.' },
  { titulo: '4. Insumos Vinculados y Recetas Horizontales', texto: 'En Insumos aparecen solo los materiales y mano de obra vinculados al presupuesto actual. En Recetas el listado es horizontal, muestra unidades y usa buscador inteligente vacío al sumar insumos.' },
  { titulo: '5. Obras Empresa (Profesional)', texto: 'Gestioná todas tus obras viendo debajo de cada proyecto su N° de presupuesto, cliente y monto total actualizado.' }
];

// ============================================================================
// FUNCIONES AUXILIARES
// ============================================================================
function hashClaveSimple(str) {
  let h = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return `h_${Math.abs(h)}`;
}

function obtenerFactorMoneda(moneda = 'USD', cfg = {}) {
  const tcUyu = Number(cfg?.tipoCambio) > 1 ? Number(cfg.tipoCambio) : 42.5;
  const uiUyu = Number(cfg?.valorUiBrou) > 0 ? Number(cfg.valorUiBrou) : 6.18;
  const tcArs = Number(cfg?.tipoCambioArs) > 1 ? Number(cfg.tipoCambioArs) : 1180;
  if (moneda === 'URU') return tcUyu;
  if (moneda === 'UI') return tcUyu / uiUyu;
  if (moneda === 'ARS') return tcArs;
  return 1;
}

function simboloMoneda(moneda = 'USD') {
  if (moneda === 'URU') return '$';
  if (moneda === 'UI') return 'UI';
  if (moneda === 'ARS') return '$ ARG';
  return 'US$';
}

function formatMoney(val, moneda = 'USD', decimals = 0) {
  const num = Number(val) || 0;
  const symbol = simboloMoneda(moneda);
  return `${symbol} ${num.toLocaleString('es-UY', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

function normalizarTexto(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function tipoDimensionUnidad(unidad) {
  const u = normalizarTexto(unidad || 'm²');
  if (u === 'm3' || u === 'm³' || u.includes('m3') || u.includes('m³')) return 'M3';
  if (u === 'm2' || u === 'm²' || u.includes('m2') || u.includes('m²')) return 'M2';
  if (u === 'ml' || u === 'm' || u.startsWith('metro')) return 'ML';
  return 'U';
}

function calcularMetrajeReferencia(fila, unidad) {
  const tipo = tipoDimensionUnidad(unidad);
  const cant = Number(fila.veces ?? 1) || 1;
  const largo = Number(fila.largo) || 0;
  const ancho = Number(fila.ancho) || 0;
  const alto = Number(fila.alto) || 0;

  if (tipo === 'M3') return Number((cant * largo * ancho * alto).toFixed(2));
  if (tipo === 'M2') return Number((cant * largo * ancho).toFixed(2));
  if (tipo === 'ML') return Number((cant * largo).toFixed(2));
  return Number(cant.toFixed(2));
}

function inferirRubroPadre(receta) {
  if (receta?.rubroPadre && String(receta.rubroPadre).trim()) {
    return String(receta.rubroPadre).trim();
  }
  const txt = normalizarTexto(`${receta?.codigo || ''} ${receta?.rubro || ''}`);
  if (txt.includes('excav') || txt.includes('suelo') || txt.includes('implant') || txt.includes('limpieza'))
    return '01. Implantación y Movimiento de Suelos';
  if (txt.includes('platea') || txt.includes('patin') || txt.includes('viga') || txt.includes('pilar') || txt.includes('losa') || txt.includes('hormigon') || txt.includes('est-'))
    return '02. Cimentaciones y Estructura HºAº';
  if (txt.includes('muro') || txt.includes('tabique') || txt.includes('ladrillo') || txt.includes('bloque') || txt.includes('mamp'))
    return '03. Mampostería y Cerramientos';
  if (txt.includes('impermeab') || txt.includes('aisla') || txt.includes('membrana') || txt.includes('hidrof'))
    return '04. Impermeabilizaciones y Aislaciones';
  if (txt.includes('revoq') || txt.includes('azotado') || txt.includes('rev-'))
    return '05. Revoques';
  if (txt.includes('contrapiso') || txt.includes('carpeta'))
    return '06. Contrapisos y Carpetas';
  if (txt.includes('piso') || txt.includes('porcelanato') || txt.includes('ceram') || txt.includes('revest') || txt.includes('zocalo'))
    return '07. Pisos y Revestimientos';
  if (txt.includes('cielorraso') || txt.includes('yeso'))
    return '08. Cielorrasos';
  if (txt.includes('abertura') || txt.includes('puerta') || txt.includes('ventana') || txt.includes('carpint'))
    return '09. Carpinterías y Aberturas';
  if (txt.includes('sanit') || txt.includes('agua') || txt.includes('desague') || txt.includes('termofus'))
    return '10. Instalación Sanitaria';
  if (txt.includes('electr') || txt.includes('tablero') || txt.includes('cable'))
    return '11. Instalación Eléctrica';
  if (txt.includes('pint'))
    return '12. Pintura';
  return '13. Equipamiento y Exteriores';
}

const UNIDADES_VALIDAS_SET = new Set([
  'm2', 'm²', 'm3', 'm³', 'ml', 'm', 'u', 'un', 'und', 'unid', 'unidad',
  'gl', 'glob', 'global', 'kg', 'g', 't', 'tn', 'bolsa', 'bls', 'l', 'lt',
  'lts', 'hs', 'h', 'hr', 'hrs', 'jornal', 'j', 'pza', 'barra', 'balde', 'rollo', 'placa'
]);

function esUnidadConocida(val) {
  const limpio = normalizarTexto(val).replace(/\./g, '');
  return UNIDADES_VALIDAS_SET.has(limpio);
}

function parseNumeroSeguro(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const s = String(raw || '').trim();
  if (!s) return 0;
  const soloNum = s.replace(/[^0-9,.-]/g, '');
  if (!soloNum) return 0;
  if (soloNum.includes(',') && soloNum.includes('.')) {
    if (soloNum.lastIndexOf(',') > soloNum.lastIndexOf('.')) {
      return Number(soloNum.replace(/\./g, '').replace(',', '.')) || 0;
    }
    return Number(soloNum.replace(/,/g, '')) || 0;
  }
  return Number(soloNum.replace(',', '.')) || 0;
}

// ============================================================================
// COMPONENTE PRINCIPAL APP
// ============================================================================
export default function App() {
  const [fbUser, setFbUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [currentAccount, setCurrentAccount] = useState(null);
  const [isAdminSession, setIsAdminSession] = useState(false);
  // 6: Obra, 0: Presupuesto, 1: Calculadora, 2: Insumos, 3: Recetas, 4: Gantt, 5: Admin
  const [vistaActiva, setVistaActiva] = useState(0);

  const [systemSettings, setSystemSettings] = useState(INITIAL_SETTINGS);
  const [masterCatalog, setMasterCatalog] = useState({
    insumos: INITIAL_INSUMOS,
    recetas: INITIAL_RECETAS
  });
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [proposals, setProposals] = useState([]);

  const [userWorks, setUserWorks] = useState([]);
  const [activeWorkId, setActiveWorkId] = useState(null);
  const [worksLoadedForAccount, setWorksLoadedForAccount] = useState(false);
  const [syncState, setSyncState] = useState('sincronizado');

  // Estado de la obra activa
  const [config, setConfig] = useState(INITIAL_CONFIG);
  const [customInsumoPrices, setCustomInsumoPrices] = useState({});
  const [customInsumosExtra, setCustomInsumosExtra] = useState([]);
  const [customRecetasExtra, setCustomRecetasExtra] = useState([]);
  const [recetaOverrides, setRecetaOverrides] = useState({});
  const [subrubrosObra, setSubrubrosObra] = useState([]);
  const [ganttPlan, setGanttPlan] = useState({});

  // Buscador inteligente en Presupuesto
  const [busquedaSubrubro, setBusquedaSubrubro] = useState('');
  const [subSeleccionadoId, setSubSeleccionadoId] = useState('');
  const [cantidadSeleccionada, setCantidadSeleccionada] = useState(1);
  const [precioSeleccionado, setPrecioSeleccionado] = useState(0);

  // Formulario independiente 1: Calculadora arriba del presupuestador
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcContext, setCalcContext] = useState(null);
  const [calcRefs, setCalcRefs] = useState([
    { id: 'ref-1', referencia: 'Elemento 1', veces: 1, largo: 1, ancho: 1, alto: 1 }
  ]);

  // Formulario independiente 2: Nuevo sub-rubro arriba del presupuestador
  const [nuevoSubOpen, setNuevoSubOpen] = useState(false);
  const [filtroRubroPadreInput, setFiltroRubroPadreInput] = useState('03. Mampostería y Cerramientos');
  const [nuevoSubForm, setNuevoSubForm] = useState({
    codigo: 'SUB-01',
    nombre: '',
    rubroPadre: '03. Mampostería y Cerramientos',
    unidad: 'm²',
    cantidadRubro: 10,
    modoCarga: 'UNIDAD', // 'UNIDAD' | 'TOTAL'
    componentes: []
  });
  const [busquedaComponenteInsumo, setBusquedaComponenteInsumo] = useState('');
  const [crearInsumoRapidoOpen, setCrearInsumoRapidoOpen] = useState(false);
  const [insumoRapidoForm, setInsumoRapidoForm] = useState({
    nombre: '',
    familia: 'Materiales',
    unidad: 'u',
    precio: 10
  });
  // Pestaña Recetas, Insumos y Modales
  const [mostrarTodosInsumos, setMostrarTodosInsumos] = useState(false);
  const [filtroRecetasCliente, setFiltroRecetasCliente] = useState('');
  const [recetaClienteEditId, setRecetaClienteEditId] = useState(null);
  const [recetaClienteDraft, setRecetaClienteDraft] = useState(null);
  const [modalMisObrasOpen, setModalMisObrasOpen] = useState(false);
  const [modalManualOpen, setModalManualOpen] = useState(false);
  const [placaManualIdx, setPlacaManualIdx] = useState(0);
  const [toast, setToast] = useState(null);

  const hidratandoObraRef = useRef(false);
  const saveTimerRef = useRef(null);

  const mostrarToast = (msg, tipo = 'ok') => {
    setToast({ msg, tipo });
    setTimeout(() => setToast(null), 3400);
  };

  const coleccionObrasCuenta = useMemo(() => {
    if (!currentAccount?.id) return null;
    const safeId = String(currentAccount.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    return `works_${safeId}`;
  }, [currentAccount]);

  const extraerSubrubrosDeObraGuardada = (obra) => {
    if (Array.isArray(obra?.subrubrosObra)) {
      return obra.subrubrosObra;
    }
    const migrados = [];
    if (obra?.subrubrosPorItem && typeof obra.subrubrosPorItem === 'object') {
      const padres = Array.isArray(obra.itemsPresupuesto) ? obra.itemsPresupuesto : [];
      Object.entries(obra.subrubrosPorItem).forEach(([padreId, lista]) => {
        const padreObj = padres.find((p) => p.id === padreId);
        const nombrePadre = padreObj?.rubro || '03. Mampostería y Cerramientos';
        (Array.isArray(lista) ? lista : []).forEach((sr) => {
          migrados.push({
            id: sr.id || `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            codigo: sr.codigo || 'SUB',
            nombre: sr.nombre || 'Sub-rubro',
            rubroPadre: sr.rubroPadre || nombrePadre,
            unidad: sr.unidad || 'm²',
            cantidad: Number(sr.cantidad) || 1,
            precioUnitario: Number(sr.precioUnitario) || 0,
            recetaId: sr.recetaId || null,
            referenciasCalc: sr.referenciasCalc || [],
            scope: sr.scope || 'GLOBAL'
          });
        });
      });
    }
    return migrados;
  };

  const cargarObraEnMemoria = (obra) => {
    if (!obra) return;
    hidratandoObraRef.current = true;
    setActiveWorkId(obra.id);
    setConfig({ ...INITIAL_CONFIG, ...(obra.config || {}) });
    setCustomInsumoPrices(obra.customInsumoPrices || {});
    setCustomInsumosExtra(obra.customInsumosExtra || []);
    setCustomRecetasExtra(obra.customRecetasExtra || []);
    setRecetaOverrides(obra.recetaOverrides || {});
    setSubrubrosObra(extraerSubrubrosDeObraGuardada(obra));
    setGanttPlan(obra.ganttPlan || {});
    setTimeout(() => {
      hidratandoObraRef.current = false;
    }, 80);
  };

  // Inicialización de autenticación
  useEffect(() => {
    if (!auth || !db) {
      try {
        const savedSettings = localStorage.getItem('presu_sys_settings_v3');
        if (savedSettings) setSystemSettings((p) => ({ ...p, ...JSON.parse(savedSettings) }));
        const savedCatalog = localStorage.getItem('presu_master_catalog_v3');
        if (savedCatalog) setMasterCatalog(JSON.parse(savedCatalog));
        const savedUsers = localStorage.getItem('presu_reg_users_v3');
        if (savedUsers) setRegisteredUsers(JSON.parse(savedUsers));
        const savedProps = localStorage.getItem('presu_proposals_v3');
        if (savedProps) setProposals(JSON.parse(savedProps));
      } catch {}
      setFbUser({ uid: 'local_preview_uid' });
      setAuthReady(true);
      return;
    }

    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.warn('Error auth Firebase:', err);
        setFbUser({ uid: 'local_fallback_uid' });
        setAuthReady(true);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setFbUser(u || { uid: 'local_fallback_uid' });
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Suscripción a datos globales
  useEffect(() => {
    if (!fbUser || !db) return;

    const configRef = doc(db, 'artifacts', appId, 'public', 'data', 'system_config', 'global');
    const catalogRef = doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1');
    const usersColRef = collection(db, 'artifacts', appId, 'public', 'data', 'registered_accounts');
    const propsColRef = collection(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals');

    const unsubCfg = onSnapshot(configRef, (snap) => {
      if (snap.exists()) setSystemSettings((p) => ({ ...p, ...snap.data() }));
    }, () => {});

    const unsubCat = onSnapshot(catalogRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.insumos) && Array.isArray(data.recetas)) {
          // Si en la nube había quedado únicamente el set corto viejo (<=15 ítems), fusionamos el catálogo ampliado
          const esCatalogoViejoCorto =
            data.recetas.length > 0 &&
            data.recetas.length <= 12 &&
            data.recetas.every((r) => String(r.id || '').startsWith('rec-'));

          if (esCatalogoViejoCorto) {
            const mapIns = new Map(INITIAL_INSUMOS.map((i) => [i.id, i]));
            data.insumos.forEach((i) => mapIns.set(i.id, i));
            const mapRec = new Map(INITIAL_RECETAS.map((r) => [r.id, r]));
            data.recetas.forEach((r) => mapRec.set(r.id, r));
            setMasterCatalog({
              insumos: Array.from(mapIns.values()),
              recetas: Array.from(mapRec.values())
            });
          } else {
            setMasterCatalog({ insumos: data.insumos, recetas: data.recetas });
          }
        }
      }
    }, () => {});

    const unsubUsers = onSnapshot(usersColRef, (snap) => {
      setRegisteredUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});

    const unsubProps = onSnapshot(propsColRef, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      setProposals(list);
    }, () => {});

    return () => {
      unsubCfg();
      unsubCat();
      unsubUsers();
      unsubProps();
    };
  }, [fbUser]);

  // Suscripción a obras de la cuenta
  useEffect(() => {
    if (!fbUser || !currentAccount || !coleccionObrasCuenta) {
      setUserWorks([]);
      setActiveWorkId(null);
      setWorksLoadedForAccount(false);
      return;
    }

    if (!db) {
      try {
        const raw = localStorage.getItem(`presu_${coleccionObrasCuenta}`);
        let obrasLocal = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(obrasLocal) || obrasLocal.length === 0) {
          const nuevaObraId = 'obra_inicial_' + Date.now();
          obrasLocal = [{
            id: nuevaObraId,
            ownerAccountId: currentAccount.id,
            ownerEmail: currentAccount.email,
            config: {
              ...INITIAL_CONFIG,
              proyecto: `VIVIENDA UNIFAMILIAR — ${String(currentAccount.nombre || 'ESTUDIO').toUpperCase()}`
            },
            customInsumoPrices: {},
            customInsumosExtra: [],
            customRecetasExtra: [],
            recetaOverrides: {},
            subrubrosObra: [],
            ganttPlan: {},
            updatedAt: new Date().toISOString()
          }];
          localStorage.setItem(`presu_${coleccionObrasCuenta}`, JSON.stringify(obrasLocal));
        }
        setUserWorks(obrasLocal);
        setWorksLoadedForAccount(true);
        cargarObraEnMemoria(obrasLocal[0]);
      } catch {}
      return;
    }

    const colRef = collection(db, 'artifacts', appId, 'public', 'data', coleccionObrasCuenta);
    const unsubWorks = onSnapshot(colRef, async (snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      docs.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

      if (docs.length === 0) {
        const nuevaId = 'obra_inicial_' + Date.now();
        const inicial = {
          ownerAccountId: currentAccount.id,
          ownerEmail: currentAccount.email,
          firebaseUid: fbUser.uid,
          config: {
            ...INITIAL_CONFIG,
            proyecto: `VIVIENDA UNIFAMILIAR — ${String(currentAccount.nombre || 'ESTUDIO').toUpperCase()}`
          },
          customInsumoPrices: {},
          customInsumosExtra: [],
          customRecetasExtra: [],
          recetaOverrides: {},
          subrubrosObra: [],
          ganttPlan: {},
          updatedAt: new Date().toISOString()
        };
        try {
          await setDoc(doc(colRef, nuevaId), inicial);
        } catch {}
        return;
      }

      setUserWorks(docs);
      setWorksLoadedForAccount(true);

      if (!activeWorkId || !docs.some((d) => d.id === activeWorkId)) {
        cargarObraEnMemoria(docs[0]);
      }
    }, () => {});

    return () => unsubWorks();
  }, [fbUser, currentAccount, coleccionObrasCuenta]);

  // Autoguardado de la obra activa
  useEffect(() => {
    if (!fbUser || !currentAccount || !coleccionObrasCuenta || !activeWorkId || !worksLoadedForAccount) return;
    if (hidratandoObraRef.current) return;

    setSyncState('guardando');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    saveTimerRef.current = setTimeout(async () => {
      const payloadObra = {
        ownerAccountId: currentAccount.id,
        ownerEmail: currentAccount.email,
        firebaseUid: fbUser.uid,
        config,
        customInsumoPrices,
        customInsumosExtra,
        customRecetasExtra,
        recetaOverrides,
        subrubrosObra,
        ganttPlan,
        updatedAt: new Date().toISOString()
      };

      if (!db) {
        setUserWorks((prev) => {
          const next = prev.map((o) => (o.id === activeWorkId ? { id: activeWorkId, ...payloadObra } : o));
          try {
            localStorage.setItem(`presu_${coleccionObrasCuenta}`, JSON.stringify(next));
          } catch {}
          return next;
        });
        setSyncState('sincronizado');
        return;
      }

      try {
        const workRef = doc(db, 'artifacts', appId, 'public', 'data', coleccionObrasCuenta, activeWorkId);
        await setDoc(workRef, payloadObra, { merge: true });
        setSyncState('sincronizado');
      } catch (err) {
        console.error('Error guardando obra:', err);
        setSyncState('error');
      }
    }, 500);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    config,
    customInsumoPrices,
    customInsumosExtra,
    customRecetasExtra,
    recetaOverrides,
    subrubrosObra,
    ganttPlan
  ]);

  // ============================================================================
  // CATÁLOGOS EFECTIVOS Y FACTORES GLOBALES DE OBRA
  // ============================================================================
  const insumosEfectivos = useMemo(() => {
    const ownerId = currentAccount?.id;
    const globales = (masterCatalog.insumos || []).filter(
      (i) => !i.scope || i.scope === 'GLOBAL' || i.ownerId === ownerId || isAdminSession
    );
    const locales = (customInsumosExtra || []).filter(
      (i) => !i.ownerId || i.ownerId === ownerId || isAdminSession
    );
    const mapa = new Map();
    [...globales, ...locales].forEach((ins) => mapa.set(ins.id, ins));
    return Array.from(mapa.values()).map((ins) => ({
      ...ins,
      precioEfectivo:
        customInsumoPrices[ins.id] !== undefined ? Number(customInsumoPrices[ins.id]) : Number(ins.precio) || 0
    }));
  }, [masterCatalog.insumos, customInsumosExtra, customInsumoPrices, currentAccount, isAdminSession]);

  const recetasEfectivas = useMemo(() => {
    const ownerId = currentAccount?.id;
    const globales = (masterCatalog.recetas || []).filter(
      (r) => !r.scope || r.scope === 'GLOBAL' || r.ownerId === ownerId || isAdminSession
    );
    const locales = (customRecetasExtra || []).filter(
      (r) => !r.ownerId || r.ownerId === ownerId || isAdminSession
    );
    const mapa = new Map();
    [...globales, ...locales].forEach((rec) => {
      mapa.set(rec.id, {
        ...rec,
        rubroPadre: inferirRubroPadre(rec)
      });
    });
    return Array.from(mapa.values());
  }, [masterCatalog.recetas, customRecetasExtra, currentAccount, isAdminSession]);

  const rubrosPadreDisponibles = useMemo(() => {
    const setNombres = new Set(RUBROS_PRINCIPALES_BASE.map((r) => r.nombre));
    recetasEfectivas.forEach((r) => {
      if (r.rubroPadre) setNombres.add(r.rubroPadre);
    });
    subrubrosObra.forEach((s) => {
      if (s.rubroPadre) setNombres.add(s.rubroPadre);
    });
    return Array.from(setNombres).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  }, [recetasEfectivas, subrubrosObra]);

  const factorRendimientoMO = useMemo(() => {
    const pct = Number(config.rendimientoMoPct);
    if (!Number.isFinite(pct) || pct <= 0) return 1;
    return 100 / pct;
  }, [config.rendimientoMoPct]);

  const factorDesperdicioMat = useMemo(() => {
    const pct = Number(config.desperdicioMatPct) || 0;
    return 1 + pct / 100;
  }, [config.desperdicioMatPct]);

  const factorBeneficio = useMemo(() => {
    const ben = Number(config.beneficioPct) || 0;
    const gg = Number(config.gastosGeneralesPct) || 0;
    return 1 + (ben + gg) / 100;
  }, [config.beneficioPct, config.gastosGeneralesPct]);

  const factorLLSS = useMemo(() => {
    return (Number(config.llssPct) || 0) / 100;
  }, [config.llssPct]);

  const factorMoneda = useMemo(
    () => obtenerFactorMoneda(config.moneda, config),
    [config.moneda, config.tipoCambio, config.valorUiBrou, config.tipoCambioArs]
  );

  const fmtMoney = (valUsd, decimals = 0) =>
    formatMoney((Number(valUsd) || 0) * factorMoneda, config.moneda, decimals);

  const calcularDesgloseUnitarioReceta = useMemo(() => {
    const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
    const precioHoraOficial = Number(insMap.get('ins-6')?.precioEfectivo) || 14;

    return (rec) => {
      if (!rec) {
        return { matUnit: 0, moUnit: 0, horasUnit: 0, directoUnit: 0, unitarioConBeneficio: 0 };
      }

      let matBase = 0;
      let moBase = 0;
      let horas = Number(rec.rendimientoHs) || 0;

      if (Array.isArray(rec.insumos) && rec.insumos.length > 0) {
        rec.insumos.forEach((comp) => {
          const ins = insMap.get(comp.insumoId);
          if (!ins) return;
          const cant = Number(comp.cantidad) || 0;
          const precio = Number(ins.precioEfectivo ?? ins.precio) || 0;
          const esMO =
            normalizarTexto(ins.familia).includes('mano de obra') ||
            normalizarTexto(ins.unidad) === 'hs' ||
            normalizarTexto(ins.unidad) === 'jornal';
          if (esMO) {
            moBase += cant * precio;
          } else {
            matBase += cant * precio;
          }
        });
      }

      if (moBase === 0 && horas > 0) {
        moBase = horas * precioHoraOficial;
      }
      if (matBase === 0 && Number(rec.precioBaseMat) > 0) {
        matBase = Number(rec.precioBaseMat);
      }

      const matUnit = matBase * factorDesperdicioMat;
      const moUnit = moBase * factorRendimientoMO;
      const horasUnit = horas * factorRendimientoMO;
      const directoBase = matUnit + moUnit;

      const override = recetaOverrides[rec.id];
      const directoUnit =
        override !== undefined
          ? Number(override) / (factorBeneficio || 1)
          : directoBase > 0
          ? directoBase
          : 45;

      const unitarioConBeneficio =
        override !== undefined ? Number(override) : Number((directoUnit * factorBeneficio).toFixed(4));

      return {
        matUnit: directoBase > 0 ? matUnit : directoUnit * 0.6,
        moUnit: directoBase > 0 ? moUnit : directoUnit * 0.4,
        horasUnit,
        directoUnit,
        unitarioConBeneficio
      };
    };
  }, [insumosEfectivos, recetaOverrides, factorDesperdicioMat, factorRendimientoMO, factorBeneficio]);

  const obtenerPrecioUnitarioUsdSubrubro = useMemo(() => {
    const recMap = new Map(recetasEfectivas.map((r) => [r.id, r]));
    return (sr) => {
      if (sr?.precioManualUsd !== undefined && sr?.precioManualUsd !== null) {
        return Number(sr.precioManualUsd) || 0;
      }
      const rec = sr?.recetaId ? recMap.get(sr.recetaId) : null;
      if (
        rec &&
        ((Array.isArray(rec.insumos) && rec.insumos.length > 0) ||
          Number(rec.rendimientoHs) > 0 ||
          Number(rec.precioBaseMat) > 0)
      ) {
        return calcularDesgloseUnitarioReceta(rec).unitarioConBeneficio;
      }
      return Number(sr?.precioUnitario) || 0;
    };
  }, [recetasEfectivas, calcularDesgloseUnitarioReceta]);

  const catalogoSubrubros = useMemo(() => {
    return recetasEfectivas.map((rec) => {
      const desglose = calcularDesgloseUnitarioReceta(rec);
      return {
        recetaId: rec.id,
        codigo: rec.codigo || 'SUB',
        nombre: rec.rubro || 'Sub-rubro',
        rubroPadre: rec.rubroPadre,
        unidad: rec.unidad || 'm²',
        scope: rec.scope || 'GLOBAL',
        ...desglose
      };
    });
  }, [recetasEfectivas, calcularDesgloseUnitarioReceta]);

  const sugerenciasSubrubrosFiltradas = useMemo(() => {
    const q = normalizarTexto(busquedaSubrubro);
    if (!q) return catalogoSubrubros.slice(0, 14);
    return catalogoSubrubros.filter((s) =>
      normalizarTexto(`${s.codigo} ${s.nombre} ${s.rubroPadre}`).includes(q)
    );
  }, [catalogoSubrubros, busquedaSubrubro]);

  const subSeleccionadoObj = useMemo(
    () => catalogoSubrubros.find((s) => s.recetaId === subSeleccionadoId) || null,
    [catalogoSubrubros, subSeleccionadoId]
  );

  const seleccionarSubrubroDelBuscador = (itemCat) => {
    setSubSeleccionadoId(itemCat.recetaId);
    setBusquedaSubrubro(itemCat.nombre);
    setCantidadSeleccionada(1);
    setPrecioSeleccionado(Number(itemCat.unitarioConBeneficio.toFixed(4)));
  };

  // Insumos estrictamente vinculados a los sub-rubros del presupuesto activo
  const insumosVinculadosInfo = useMemo(() => {
    const recMap = new Map(recetasEfectivas.map((r) => [r.id, r]));
    const acumulado = new Map(); // insumoId -> { cantTotal, subrubrosNombres: Set }

    subrubrosObra.forEach((sr) => {
      const rec = sr.recetaId ? recMap.get(sr.recetaId) : null;
      if (!rec || !Array.isArray(rec.insumos)) return;
      const cantSr = Number(sr.cantidad) || 0;
      rec.insumos.forEach((comp) => {
        if (!comp.insumoId) return;
        const prev = acumulado.get(comp.insumoId) || { cantTotal: 0, subrubros: new Set() };
        prev.cantTotal += (Number(comp.cantidad) || 0) * cantSr;
        prev.subrubros.add(sr.nombre || rec.rubro);
        acumulado.set(comp.insumoId, prev);
      });
    });

    return acumulado;
  }, [subrubrosObra, recetasEfectivas]);

  // ============================================================================
  // AGRUPACIÓN DE RUBROS (SOLO APARECEN SI TIENEN SUB-RUBROS CARGADOS) Y TOTALES
  // ============================================================================
  const rubrosActivosConSubrubros = useMemo(() => {
    const mapa = new Map();
    subrubrosObra.forEach((sr) => {
      const padre = sr.rubroPadre || '13. Equipamiento y Exteriores';
      if (!mapa.has(padre)) {
        mapa.set(padre, []);
      }
      mapa.get(padre).push(sr);
    });

    return Array.from(mapa.entries())
      .sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }))
      .map(([rubroNombre, items]) => {
        const totalRubro = items.reduce(
          (acc, x) => acc + (Number(x.cantidad) || 0) * obtenerPrecioUnitarioUsdSubrubro(x),
          0
        );
        return {
          rubroNombre,
          subrubros: items,
          totalRubro
        };
      });
  }, [subrubrosObra, obtenerPrecioUnitarioUsdSubrubro]);

  const totalesObra = useMemo(() => {
    const recMap = new Map(recetasEfectivas.map((r) => [r.id, r]));

    let sumaSubtotales = 0;
    let totalMateriales = 0;
    let totalManoObra = 0;
    let totalHorasMO = 0;

    subrubrosObra.forEach((sr) => {
      const cant = Number(sr.cantidad) || 0;
      const pUnit = obtenerPrecioUnitarioUsdSubrubro(sr);
      const subLinea = cant * pUnit;
      sumaSubtotales += subLinea;

      const rec = sr.recetaId ? recMap.get(sr.recetaId) : null;
      const desglose = calcularDesgloseUnitarioReceta(rec);
      totalHorasMO += desglose.horasUnit * cant;

      const unitSugerido = desglose.unitarioConBeneficio || 1;
      const escalaEdicion = desglose.unitarioConBeneficio > 0 ? pUnit / unitSugerido : 1;

      if (desglose.directoUnit > 0) {
        totalMateriales += desglose.matUnit * cant * escalaEdicion;
        totalManoObra += desglose.moUnit * cant * escalaEdicion;
      } else {
        const directoLinea = subLinea / (factorBeneficio || 1);
        totalMateriales += directoLinea * 0.6;
        totalManoObra += directoLinea * 0.4;
      }
    });

    const costoDirecto = totalMateriales + totalManoObra;
    const beneficio = Math.max(0, sumaSubtotales - costoDirecto);
    const neto = sumaSubtotales;
    const llssMonto = totalManoObra * factorLLSS;

    const esAdministracion = (config.tipoObra || 'CONTRATO') === 'ADMINISTRACION';
    const baseIva = esAdministracion
      ? totalMateriales
      : totalMateriales + totalManoObra + beneficio;
    const ivaMonto = baseIva * ((Number(config.ivaPct) || 0) / 100);

    const totalCostoObra = sumaSubtotales + llssMonto + ivaMonto;

    return {
      costoDirecto,
      neto,
      totalMateriales,
      totalManoObra,
      totalHorasMO: Number(totalHorasMO.toFixed(1)),
      beneficio,
      sumaSubtotales,
      llssMonto,
      baseIva,
      ivaMonto,
      totalCostoObra
    };
  }, [
    subrubrosObra,
    recetasEfectivas,
    calcularDesgloseUnitarioReceta,
    obtenerPrecioUnitarioUsdSubrubro,
    factorBeneficio,
    factorLLSS,
    config.tipoObra,
    config.ivaPct
  ]);

  const calcularMontoObraGuardada = (obra) => {
    if (!obra) return formatMoney(0, 'USD');
    if (obra.id === activeWorkId) {
      return fmtMoney(totalesObra.totalCostoObra, 0);
    }
    const cfgObra = { ...INITIAL_CONFIG, ...(obra.config || {}) };
    const lista = extraerSubrubrosDeObraGuardada(obra);
    const subUsd = lista.reduce(
      (acc, sr) => acc + (Number(sr.cantidad) || 0) * (Number(sr.precioManualUsd ?? sr.precioUnitario) || 0),
      0
    );
    const benFactor = 1 + (Number(cfgObra.beneficioPct) || 0) / 100;
    const directoEst = subUsd / (benFactor || 1);
    const moEst = directoEst * 0.4;
    const matEst = directoEst * 0.6;
    const llssEst = moEst * ((Number(cfgObra.llssPct) || 0) / 100);
    const baseIvaEst = cfgObra.tipoObra === 'ADMINISTRACION' ? matEst : subUsd;
    const ivaEst = baseIvaEst * ((Number(cfgObra.ivaPct) || 0) / 100);
    const totalUsd = subUsd + llssEst + ivaEst;
    const fac = obtenerFactorMoneda(cfgObra.moneda, cfgObra);
    return formatMoney(totalUsd * fac, cfgObra.moneda, 0);
  };

  // ============================================================================
  // ACCIONES DE PRESUPUESTO, CALCULADORA MODAL (+ref) Y SUB-RUBRO NUEVO
  // ============================================================================
  const agregarSubrubroDirectoAlPresupuesto = () => {
    if (!subSeleccionadoObj) {
      mostrarToast('Elegí primero un sub-rubro del buscador inteligente', 'warn');
      return;
    }
    const cant = Number(cantidadSeleccionada) || 1;
    const precioUsd = Number(precioSeleccionado) || subSeleccionadoObj.unitarioConBeneficio;
    const fueEditadoManual =
      Math.abs(precioUsd - subSeleccionadoObj.unitarioConBeneficio) > 0.01;

    const nuevo = {
      id: 'sr-' + Date.now(),
      codigo: subSeleccionadoObj.codigo,
      nombre: subSeleccionadoObj.nombre,
      rubroPadre: subSeleccionadoObj.rubroPadre,
      unidad: subSeleccionadoObj.unidad,
      cantidad: Number(cant.toFixed(2)),
      precioUnitario: Number(precioUsd.toFixed(4)),
      precioManualUsd: fueEditadoManual ? Number(precioUsd.toFixed(4)) : null,
      recetaId: subSeleccionadoObj.recetaId,
      referenciasCalc: [],
      scope: subSeleccionadoObj.scope || 'GLOBAL'
    };

    setSubrubrosObra((prev) => [...prev, nuevo]);
    setSubSeleccionadoId('');
    setBusquedaSubrubro('');
    setCantidadSeleccionada(1);
    mostrarToast(`Sub-rubro agregado en ${nuevo.rubroPadre}`);
  };

  const abrirCalculadoraParaCatalogo = (itemCat) => {
    const pUnitUsd =
      subSeleccionadoId === itemCat.recetaId && precioSeleccionado > 0
        ? precioSeleccionado
        : Number(itemCat.unitarioConBeneficio.toFixed(4));

    setCalcContext({
      mode: 'NEW',
      recetaId: itemCat.recetaId,
      codigo: itemCat.codigo,
      nombre: itemCat.nombre,
      rubroPadre: itemCat.rubroPadre,
      unidad: itemCat.unidad,
      precioUnitario: pUnitUsd,
      scope: itemCat.scope || 'GLOBAL'
    });
    setCalcRefs([{ id: 'ref-' + Date.now(), referencia: 'Ref 1', veces: 1, largo: 1, ancho: 1, alto: 0.2 }]);
    setCalcOpen(true);
  };

  const abrirCalculadoraParaSubrubroCargado = (sr) => {
    const pUnitUsd = obtenerPrecioUnitarioUsdSubrubro(sr);
    setCalcContext({
      mode: 'EDIT',
      subrubroObraId: sr.id,
      recetaId: sr.recetaId,
      codigo: sr.codigo,
      nombre: sr.nombre,
      rubroPadre: sr.rubroPadre,
      unidad: sr.unidad,
      precioUnitario: pUnitUsd,
      scope: sr.scope || 'GLOBAL'
    });
    if (Array.isArray(sr.referenciasCalc) && sr.referenciasCalc.length > 0) {
      setCalcRefs(sr.referenciasCalc.map((r) => ({ ...r })));
    } else {
      setCalcRefs([
        {
          id: 'ref-' + Date.now(),
          referencia: sr.nombre || 'Ref 1',
          veces: 1,
          largo: Number(sr.cantidad) || 1,
          ancho: 1,
          alto: 1
        }
      ]);
    }
    setCalcOpen(true);
  };

  const guardarCalculadoraEnPresupuesto = () => {
    if (!calcContext) return;
    const referenciasCopia = calcRefs.map((r) => ({ ...r }));
    const totalCant = referenciasCopia.reduce(
      (acc, r) => acc + calcularMetrajeReferencia(r, calcContext.unidad),
      0
    );
    const cantFinal = Number(totalCant.toFixed(2)) || 1;

    if (calcContext.mode === 'EDIT' && calcContext.subrubroObraId) {
      setSubrubrosObra((prev) =>
        prev.map((x) =>
          x.id === calcContext.subrubroObraId
            ? { ...x, cantidad: cantFinal, referenciasCalc: referenciasCopia }
            : x
        )
      );
      mostrarToast(`Metraje guardado (${cantFinal} ${calcContext.unidad})`);
    } else {
      const nuevo = {
        id: 'sr-' + Date.now(),
        codigo: calcContext.codigo || 'SUB',
        nombre: calcContext.nombre,
        rubroPadre: calcContext.rubroPadre,
        unidad: calcContext.unidad,
        cantidad: cantFinal,
        precioUnitario: Number(calcContext.precioUnitario) || 0,
        precioManualUsd: null,
        recetaId: calcContext.recetaId || null,
        referenciasCalc: referenciasCopia,
        scope: calcContext.scope || 'GLOBAL'
      };
      setSubrubrosObra((prev) => [...prev, nuevo]);
      setSubSeleccionadoId('');
      setBusquedaSubrubro('');
      setVistaActiva(0);
      mostrarToast(`Cargado en ${nuevo.rubroPadre}: ${cantFinal} ${nuevo.unidad}`);
    }

    setCalcOpen(false);
    setCalcContext(null);
  };

  const agregarComponenteNuevoSub = (insumoObj) => {
    if (!insumoObj) return;
    const cantRubro = Math.max(0.0001, Number(nuevoSubForm.cantidadRubro) || 1);
    setNuevoSubForm((prev) => ({
      ...prev,
      componentes: [
        ...prev.componentes,
        {
          id: 'comp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
          insumoId: insumoObj.id,
          cantPorUnidad: 1,
          cantTotal: Number((1 * cantRubro).toFixed(3))
        }
      ]
    }));
    setBusquedaComponenteInsumo('');
  };

  const actualizarCantidadRubroEnNuevoSub = (nuevaCantRubroRaw) => {
    const nuevaCant = Number(nuevaCantRubroRaw) || 0;
    const divisor = Math.max(0.0001, nuevaCant);
    setNuevoSubForm((prev) => ({
      ...prev,
      cantidadRubro: nuevaCant,
      componentes: prev.componentes.map((c) =>
        prev.modoCarga === 'UNIDAD'
          ? { ...c, cantTotal: Number(((Number(c.cantPorUnidad) || 0) * nuevaCant).toFixed(3)) }
          : { ...c, cantPorUnidad: Number(((Number(c.cantTotal) || 0) / divisor).toFixed(4)) }
      )
    }));
  };

  const actualizarComponenteBidireccional = (compId, campoEditado, valorRaw) => {
    const val = Number(valorRaw) || 0;
    const cantRubro = Math.max(0.0001, Number(nuevoSubForm.cantidadRubro) || 1);
    setNuevoSubForm((prev) => ({
      ...prev,
      componentes: prev.componentes.map((c) => {
        if (c.id !== compId) return c;
        if (campoEditado === 'UNIDAD') {
          return {
            ...c,
            cantPorUnidad: val,
            cantTotal: Number((val * cantRubro).toFixed(3))
          };
        }
        return {
          ...c,
          cantTotal: val,
          cantPorUnidad: Number((val / cantRubro).toFixed(4))
        };
      })
    }));
  };

  const crearInsumoRapidoYAgregarlo = () => {
    if (!insumoRapidoForm.nombre.trim()) return;
    const ownerId = currentAccount?.id || 'anon';
    const nuevoIns = {
      id: 'ins-priv-' + Date.now(),
      codigo: `INS-${insumosEfectivos.length + 1}`,
      familia: insumoRapidoForm.familia,
      nombre: insumoRapidoForm.nombre.trim(),
      unidad: insumoRapidoForm.unidad || 'u',
      precio: Number(insumoRapidoForm.precio) || 0,
      vigenciaDias: 60,
      actualizado: HOY_ISO,
      scope: isAdminSession ? 'GLOBAL' : 'PRIVATE',
      ownerId
    };
    setCustomInsumosExtra((prev) => [...prev, nuevoIns]);
    agregarComponenteNuevoSub(nuevoIns);
    setInsumoRapidoForm({ nombre: '', familia: 'Materiales', unidad: 'u', precio: 10 });
    setCrearInsumoRapidoOpen(false);
    mostrarToast('Insumo creado y sumado al sub-rubro');
  };

  const registrarPropuestaEnNube = async (propuesta) => {
    setProposals((prev) => [propuesta, ...prev]);
    if (!db) {
      try {
        const prev = JSON.parse(localStorage.getItem('presu_proposals_v3') || '[]');
        localStorage.setItem('presu_proposals_v3', JSON.stringify([propuesta, ...prev]));
      } catch {}
      return;
    }
    try {
      await setDoc(
        doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', propuesta.id),
        propuesta
      );
    } catch (err) {
      console.warn('Propuesta en respaldo local:', err);
    }
  };

  const guardarNuevoSubrubroEnBaseYObra = async (e) => {
    e.preventDefault();
    if (!nuevoSubForm.nombre.trim()) {
      mostrarToast('Ingresá el nombre del sub-rubro', 'warn');
      return;
    }
    if (nuevoSubForm.componentes.length === 0) {
      mostrarToast('Agregá al menos un material o mano de obra con el botón +', 'warn');
      return;
    }

    const ownerId = currentAccount?.id || 'anon';
    const ownerEmail = currentAccount?.email || '';
    const ownerNombre = currentAccount?.nombre || 'Profesional';
    const rubroPadreElegido =
      (filtroRubroPadreInput || nuevoSubForm.rubroPadre || '03. Mampostería y Cerramientos').trim();

    const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
    let horasPorUnidad = 0;
    const insumosReceta = nuevoSubForm.componentes.map((c) => {
      const ins = insMap.get(c.insumoId);
      if (ins && (normalizarTexto(ins.unidad) === 'hs' || normalizarTexto(ins.familia).includes('mano de obra'))) {
        horasPorUnidad += Number(c.cantPorUnidad) || 0;
      }
      return {
        insumoId: c.insumoId,
        cantidad: Number(c.cantPorUnidad) || 0
      };
    });

    const recetaIdNueva = 'rec-custom-' + Date.now();
    const nuevaReceta = {
      id: recetaIdNueva,
      codigo: nuevoSubForm.codigo.trim() || `SUB-${recetasEfectivas.length + 1}`,
      rubroPadre: rubroPadreElegido,
      rubro: nuevoSubForm.nombre.trim(),
      unidad: nuevoSubForm.unidad || 'm²',
      rendimientoHs: Number(horasPorUnidad.toFixed(2)),
      scope: isAdminSession ? 'GLOBAL' : 'PRIVATE',
      ownerId,
      ownerEmail,
      status: isAdminSession ? 'APROBADO' : 'PENDIENTE',
      insumos: insumosReceta
    };

    if (isAdminSession) {
      const nextCatalog = {
        insumos: masterCatalog.insumos || [],
        recetas: [...(masterCatalog.recetas || []), nuevaReceta]
      };
      setMasterCatalog(nextCatalog);
      if (db) {
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1'), {
          ...nextCatalog,
          updatedAt: new Date().toISOString()
        });
      } else {
        localStorage.setItem('presu_master_catalog_v3', JSON.stringify(nextCatalog));
      }
    } else {
      setCustomRecetasExtra((prev) => [...prev, nuevaReceta]);
      await registrarPropuestaEnNube({
        id: 'prop-' + Date.now(),
        status: 'PENDIENTE',
        ownerId,
        ownerEmail,
        ownerNombre,
        createdAt: new Date().toISOString(),
        receta: nuevaReceta,
        insumosPrivados: customInsumosExtra.filter((i) =>
          insumosReceta.some((ir) => ir.insumoId === i.id)
        )
      });
    }

    const desglose = calcularDesgloseUnitarioReceta(nuevaReceta);
    const cantObra = Number(nuevoSubForm.cantidadRubro) || 1;

    setSubrubrosObra((prev) => [
      ...prev,
      {
        id: 'sr-' + Date.now(),
        codigo: nuevaReceta.codigo,
        nombre: nuevaReceta.rubro,
        rubroPadre: rubroPadreElegido,
        unidad: nuevaReceta.unidad,
        cantidad: cantObra,
        precioUnitario: Number(desglose.unitarioConBeneficio.toFixed(2)),
        recetaId: recetaIdNueva,
        referenciasCalc: [],
        scope: nuevaReceta.scope
      }
    ]);

    setNuevoSubOpen(false);
    setBusquedaSubrubro('');
    setNuevoSubForm({
      codigo: `SUB-${recetasEfectivas.length + 2}`,
      nombre: '',
      rubroPadre: rubroPadreElegido,
      unidad: 'm²',
      cantidadRubro: 10,
      modoCarga: 'UNIDAD',
      componentes: []
    });
    mostrarToast(
      isAdminSession
        ? 'Sub-rubro guardado globalmente y cargado al presupuesto'
        : 'Sub-rubro guardado en tu base, cargado a la obra y enviado a aprobación Admin'
    );
  };

  const aprobarPropuestaAdmin = async (prop) => {
    const nextInsumos = [...(masterCatalog.insumos || [])];
    const listaPrivados = prop.insumosPrivados || (prop.insumoPrivado ? [prop.insumoPrivado] : []);
    listaPrivados.forEach((ip) => {
      if (ip && !nextInsumos.some((i) => i.id === ip.id)) {
        nextInsumos.push({ ...ip, scope: 'GLOBAL', status: 'APROBADO' });
      }
    });

    const nextRecetas = [...(masterCatalog.recetas || [])];
    if (prop.receta && !nextRecetas.some((r) => r.id === prop.receta.id)) {
      nextRecetas.push({ ...prop.receta, scope: 'GLOBAL', status: 'APROBADO' });
    }
    const nuevoCatalogo = { insumos: nextInsumos, recetas: nextRecetas };
    setMasterCatalog(nuevoCatalogo);

    if (db) {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1'), {
        ...nuevoCatalogo,
        updatedAt: new Date().toISOString()
      });
      await setDoc(
        doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', prop.id),
        { status: 'APROBADO', reviewedAt: new Date().toISOString() },
        { merge: true }
      );
    } else {
      localStorage.setItem('presu_master_catalog_v3', JSON.stringify(nuevoCatalogo));
    }
    setProposals((prev) => prev.map((p) => (p.id === prop.id ? { ...p, status: 'APROBADO' } : p)));
    mostrarToast('Sub-rubro aprobado: disponible para todos los clientes');
  };

  const crearNuevaObraCloud = async () => {
    if (!fbUser || !currentAccount || !coleccionObrasCuenta) return;
    const nuevoCodigo = Math.max(580, ...userWorks.map((w) => Number(w.config?.codigo) || 580)) + 1;
    const nuevaId = 'obra_' + Date.now();
    const nuevaData = {
      ownerAccountId: currentAccount.id,
      ownerEmail: currentAccount.email,
      firebaseUid: fbUser.uid,
      config: {
        ...INITIAL_CONFIG,
        codigo: nuevoCodigo,
        proyecto: `OBRA NUEVA #${nuevoCodigo}`,
        superficie: 120
      },
      customInsumoPrices: {},
      customInsumosExtra: [],
      customRecetasExtra: [],
      recetaOverrides: {},
      subrubrosObra: [],
      ganttPlan: {},
      updatedAt: new Date().toISOString()
    };

    if (db) {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', coleccionObrasCuenta, nuevaId), nuevaData);
    } else {
      const next = [{ id: nuevaId, ...nuevaData }, ...userWorks];
      setUserWorks(next);
      localStorage.setItem(`presu_${coleccionObrasCuenta}`, JSON.stringify(next));
    }
    cargarObraEnMemoria({ id: nuevaId, ...nuevaData });
    setModalMisObrasOpen(false);
    mostrarToast(`Obra #${nuevoCodigo} creada en blanco`);
  };

  const duplicarObraCloud = async (obra) => {
    if (!fbUser || !currentAccount || !coleccionObrasCuenta || !obra) return;
    const nuevoCodigo = Math.max(580, ...userWorks.map((w) => Number(w.config?.codigo) || 580)) + 1;
    const nuevaId = 'obra_' + Date.now();
    const { id: _oldId, ...resto } = obra;
    const copia = {
      ...resto,
      config: {
        ...(obra.config || INITIAL_CONFIG),
        codigo: nuevoCodigo,
        proyecto: `${obra.config?.proyecto || 'OBRA'} (COPIA)`
      },
      updatedAt: new Date().toISOString()
    };
    if (db) {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', coleccionObrasCuenta, nuevaId), copia);
    } else {
      const next = [{ id: nuevaId, ...copia }, ...userWorks];
      setUserWorks(next);
      localStorage.setItem(`presu_${coleccionObrasCuenta}`, JSON.stringify(next));
    }
    cargarObraEnMemoria({ id: nuevaId, ...copia });
    mostrarToast('Obra duplicada');
  };

  const eliminarObraCloud = async (obraId) => {
    if (!fbUser || !currentAccount || !coleccionObrasCuenta) return;
    if (userWorks.length <= 1) {
      mostrarToast('Debe mantener al menos una obra activa', 'warn');
      return;
    }
    if (db) {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', coleccionObrasCuenta, obraId));
    } else {
      const next = userWorks.filter((w) => w.id !== obraId);
      setUserWorks(next);
      localStorage.setItem(`presu_${coleccionObrasCuenta}`, JSON.stringify(next));
    }
    if (obraId === activeWorkId) {
      const otra = userWorks.find((w) => w.id !== obraId);
      if (otra) cargarObraEnMemoria(otra);
    }
    mostrarToast('Obra eliminada');
  };

  const exportarCSV = () => {
    const filas = [
      ['Moneda', config.moneda || 'USD'],
      ['Rubro', 'Codigo', 'SubRubro', 'Unidad', 'Cantidad', 'PrecioUnitario', 'Subtotal'],
      ...subrubrosObra.map((sr) => {
        const pUnitMoneda = obtenerPrecioUnitarioUsdSubrubro(sr) * factorMoneda;
        const cant = Number(sr.cantidad) || 0;
        return [
          `"${String(sr.rubroPadre || '').replace(/"/g, '""')}"`,
          sr.codigo || '',
          `"${String(sr.nombre || '').replace(/"/g, '""')}"`,
          sr.unidad || '',
          cant,
          pUnitMoneda.toFixed(2),
          (cant * pUnitMoneda).toFixed(2)
        ];
      }),
      ['', '', 'SUBTOTALES', '', '', '', (totalesObra.sumaSubtotales * factorMoneda).toFixed(2)],
      ['', '', `LLSS (${config.llssPct || 0}% s/ MO)`, '', '', '', (totalesObra.llssMonto * factorMoneda).toFixed(2)],
      ['', '', `IVA (${config.ivaPct || 0}% - ${config.tipoObra})`, '', '', '', (totalesObra.ivaMonto * factorMoneda).toFixed(2)],
      ['', '', 'TOTAL COSTO DE LA OBRA', '', '', '', (totalesObra.totalCostoObra * factorMoneda).toFixed(2)]
    ];
    const csv = filas.map((r) => r.join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `presupuesto_obra_${config.codigo || '1'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    mostrarToast('CSV exportado con LLSS e IVA');
  };

  const propuestasPendientesCount = useMemo(
    () => proposals.filter((p) => p.status === 'PENDIENTE').length,
    [proposals]
  );

  // ============================================================================
  // RENDERIZADO CONDICIONAL DE SESIÓN
  // ============================================================================
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="flex items-center gap-3 text-sm">
          <Cloud className="w-5 h-5 animate-pulse text-blue-400" />
          <span>Cargando entorno de presupuestos...</span>
        </div>
      </div>
    );
  }

  if (!currentAccount) {
    return (
      <>
        <AuthPortalMinimalista
          fbUser={fbUser}
          registeredUsers={registeredUsers}
          systemSettings={systemSettings}
          onRegisterLocalUser={(nuevaCuentaConId) => {
            setRegisteredUsers((prev) => {
              const existe = prev.some((u) => u.id === nuevaCuentaConId.id);
              const next = existe
                ? prev.map((u) => (u.id === nuevaCuentaConId.id ? { ...u, ...nuevaCuentaConId } : u))
                : [nuevaCuentaConId, ...prev];
              try {
                localStorage.setItem('presu_reg_users_v3', JSON.stringify(next));
              } catch {}
              return next;
            });
          }}
          onAbrirManual={() => {
            setPlacaManualIdx(0);
            setModalManualOpen(true);
          }}
          onLoginSuccess={(cuenta, comoAdmin) => {
            setCurrentAccount(cuenta);
            setIsAdminSession(Boolean(comoAdmin));
            setVistaActiva(comoAdmin ? 5 : 0);
            mostrarToast(comoAdmin ? 'Sesión iniciada como Administrador' : `Bienvenido, ${cuenta.nombre}`);
          }}
        />
        {modalManualOpen && (
          <ModalVisorManual
            placaIdx={placaManualIdx}
            setPlacaIdx={setPlacaManualIdx}
            onClose={() => setModalManualOpen(false)}
          />
        )}
      </>
    );
  }

  const navItems = [
    { id: 6, label: 'Obra', icon: Building2 },
    { id: 0, label: 'Presupuesto', icon: FileText },
    { id: 2, label: 'Insumos', icon: Package },
    { id: 3, label: 'Recetas', icon: Layers },
    { id: 4, label: 'Cronograma Gantt', icon: CalendarRange },
    ...(isAdminSession
      ? [{ id: 5, label: `Admin${propuestasPendientesCount ? ` (${propuestasPendientesCount})` : ''}`, icon: ShieldCheck }]
      : [])
  ];

  const insumosFiltradosParaComponente = insumosEfectivos
    .filter((i) => {
      const q = normalizarTexto(busquedaComponenteInsumo);
      if (!q) return true;
      return normalizarTexto(`${i.codigo} ${i.nombre} ${i.familia}`).includes(q);
    })
    .slice(0, 10);

  const listaInsumosPantalla = mostrarTodosInsumos
    ? insumosEfectivos
    : insumosEfectivos.filter((ins) => insumosVinculadosInfo.has(ins.id));

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {/* BARRA SUPERIOR Y PESTAÑAS (SIN CALCULADORA EN MENÚ SUPERIOR, CON MONEDAS Y OBRAS EMPRESA) */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30 print:hidden">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm sm:text-base tracking-tight">{config.proyecto}</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                  #{config.codigo}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>{currentAccount.nombre}</span>
                <span>•</span>
                <span>{config.tipoObra === 'ADMINISTRACION' ? 'Por Administración' : 'Por Contrato'}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  {syncState === 'guardando' && <Cloud className="w-3.5 h-3.5 text-amber-400 animate-pulse" />}
                  {syncState === 'sincronizado' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  {syncState === 'error' && <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />}
                  <span>
                    {syncState === 'guardando' ? 'Guardando...' : syncState === 'error' ? 'Error sync' : 'Sincronizado'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CurrencySwitcherPills
              dark
              moneda={config.moneda || 'USD'}
              onChange={(nuevaMoneda) => setConfig((p) => ({ ...p, moneda: nuevaMoneda }))}
            />

            <button
              type="button"
              onClick={() => setModalMisObrasOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <FolderOpen className="w-4 h-4 text-blue-400" />
              <span>Obras Empresa ({userWorks.length})</span>
            </button>
            <button
              type="button"
              onClick={exportarCSV}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-amber-400" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlacaManualIdx(0);
                setModalManualOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>Guía</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCurrentAccount(null);
                setIsAdminSession(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              <span>Salir</span>
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 flex gap-1 overflow-x-auto pb-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = vistaActiva === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setVistaActiva(item.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition ${
                  active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-4 space-y-4">
        {/* ====================================================================
            PESTAÑA "OBRA": DESPLEGABLES SOLO MONEDA Y TIPO DE OBRA;
            EL RESTO CASILLEROS SIMPLES CON VALORES POR DEFECTO
            (LLSS 71.8, IVA 22, BENEFICIO 20, DESPERDICIO 5, RENDIMIENTO 90)
        ==================================================================== */}
        {vistaActiva === 6 && (
          <section className="space-y-4">
            <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-blue-300">
                    Datos de Obra e Indicadores Globales
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Valores base configurables por casillero simple (por defecto: LLSS 71.8% · IVA 22% · Beneficio 20% · Desperdicio 5% · Rendimiento 90%).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setVistaActiva(0)}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold"
                >
                  Ir a Presupuesto →
                </button>
              </div>

              {/* Casilleros simples de identificación */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Nombre Proyecto / Obra</label>
                  <input
                    type="text"
                    value={config.proyecto ?? ''}
                    onChange={(e) => setConfig({ ...config, proyecto: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Cliente</label>
                  <input
                    type="text"
                    value={config.comitente ?? ''}
                    onChange={(e) => setConfig({ ...config, comitente: e.target.value })}
                    placeholder="Nombre del cliente"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Domicilio de Obra</label>
                  <input
                    type="text"
                    value={config.domicilio ?? ''}
                    onChange={(e) => setConfig({ ...config, domicilio: e.target.value })}
                    placeholder="Dirección"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Teléfono</label>
                  <input
                    type="text"
                    value={config.telefono ?? ''}
                    onChange={(e) => setConfig({ ...config, telefono: e.target.value })}
                    placeholder="Teléfono"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Correo</label>
                  <input
                    type="text"
                    value={config.correo ?? ''}
                    onChange={(e) => setConfig({ ...config, correo: e.target.value })}
                    placeholder="correo@cliente.com"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Únicos 2 desplegables (Moneda y Tipo de Obra) + Casilleros simples sin flechas */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-10 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-semibold text-blue-300 uppercase">Moneda</label>
                  <select
                    value={config.moneda || 'USD'}
                    onChange={(e) => setConfig({ ...config, moneda: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-2.5 py-2 text-sm"
                  >
                    <option value="USD">USD</option>
                    <option value="URU">$ ($ URU)</option>
                    <option value="UI">UI (BROU)</option>
                    <option value="ARS">$ ARG</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-blue-300 uppercase">Tipo de Obra</label>
                  <select
                    value={config.tipoObra || 'CONTRATO'}
                    onChange={(e) => setConfig({ ...config, tipoObra: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-2.5 py-2 text-sm"
                  >
                    <option value="CONTRATO">Contrato</option>
                    <option value="ADMINISTRACION">Administración</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-amber-300 uppercase">LLSS % (s/ MO)</label>
                  <input
                    type="number"
                    step="any"
                    value={config.llssPct ?? 71.8}
                    onChange={(e) =>
                      setConfig({ ...config, llssPct: e.target.value === '' ? '' : Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-amber-500/60 bg-slate-800 text-white px-3 py-2 text-sm font-semibold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">IVA (%)</label>
                  <input
                    type="number"
                    step="any"
                    value={config.ivaPct ?? 22}
                    onChange={(e) =>
                      setConfig({ ...config, ivaPct: e.target.value === '' ? '' : Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Beneficio (%)</label>
                  <input
                    type="number"
                    step="any"
                    value={config.beneficioPct ?? 20}
                    onChange={(e) =>
                      setConfig({ ...config, beneficioPct: e.target.value === '' ? '' : Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Desperdicio %</label>
                  <input
                    type="number"
                    step="any"
                    value={config.desperdicioMatPct ?? 5}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        desperdicioMatPct: e.target.value === '' ? '' : Number(e.target.value)
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Rendimiento %</label>
                  <input
                    type="number"
                    step="any"
                    value={config.rendimientoMoPct ?? 90}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        rendimientoMoPct: e.target.value === '' ? '' : Number(e.target.value)
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Superficie m²</label>
                  <input
                    type="number"
                    step="any"
                    value={config.superficie ?? 120}
                    onChange={(e) =>
                      setConfig({ ...config, superficie: e.target.value === '' ? '' : Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">TC ($ / USD)</label>
                  <input
                    type="number"
                    step="any"
                    value={config.tipoCambio ?? 42.5}
                    onChange={(e) =>
                      setConfig({ ...config, tipoCambio: e.target.value === '' ? '' : Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">UI BROU ($)</label>
                  <input
                    type="number"
                    step="any"
                    value={config.valorUiBrou ?? 6.18}
                    onChange={(e) =>
                      setConfig({ ...config, valorUiBrou: e.target.value === '' ? '' : Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ====================================================================
            INDICADORES COMPACTOS
        ==================================================================== */}
        {vistaActiva !== 5 && (
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <CompactKpiButton
              label="Costo Directo"
              value={fmtMoney(totalesObra.costoDirecto)}
              sub={`${rubrosActivosConSubrubros.length} rubros activos`}
            />
            <CompactKpiButton
              label="Neto"
              value={fmtMoney(totalesObra.neto)}
              sub="Subtotales s/ imp."
            />
            <CompactKpiButton
              label="Materiales"
              value={fmtMoney(totalesObra.totalMateriales)}
              sub={`Desp. +${config.desperdicioMatPct || 0}%`}
            />
            <CompactKpiButton
              label="Mano de Obra"
              value={fmtMoney(totalesObra.totalManoObra)}
              sub={`${totalesObra.totalHorasMO} hs · LLSS ${config.llssPct || 0}%`}
            />
            <CompactKpiButton
              label="Beneficio"
              value={fmtMoney(totalesObra.beneficio)}
              sub={`Margen ${config.beneficioPct || 0}%`}
            />
            <CompactKpiButton
              label="Total Final"
              value={fmtMoney(totalesObra.totalCostoObra)}
              sub={`c/ LLSS + IVA ${config.ivaPct}%`}
              highlight
            />
          </section>
        )}

        {/* ====================================================================
            PESTAÑA "PRESUPUESTO"
        ==================================================================== */}
        {vistaActiva === 0 && (
          <section className="space-y-4">
            {/* FORMULARIO DE ALTA DE SUB-RUBRO NUEVO */}
            {nuevoSubOpen && (
              <form
                onSubmit={guardarNuevoSubrubroEnBaseYObra}
                className="bg-indigo-50 border-2 border-indigo-400 rounded-2xl p-4 space-y-4 shadow-md print:hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200 pb-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-indigo-700">
                      Formulario Independiente — Alta de Sub-rubro y Rendimientos
                    </span>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Cargar Nuevo Sub-rubro (queda en tu listado base y pasa a validación Admin)
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNuevoSubOpen(false)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700"
                  >
                    Cerrar
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  <div className="sm:col-span-4">
                    <label className="font-bold text-slate-700">Nombre del Sub-rubro</label>
                    <input
                      required
                      value={nuevoSubForm.nombre}
                      onChange={(e) => setNuevoSubForm((p) => ({ ...p, nombre: e.target.value }))}
                      placeholder="Ej: Tabique yeso doble placa acústico"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="font-bold text-slate-700">Aplica al Rubro (casillero inteligente)</label>
                    <input
                      list="lista-rubros-existentes"
                      value={filtroRubroPadreInput}
                      onChange={(e) => {
                        setFiltroRubroPadreInput(e.target.value);
                        setNuevoSubForm((p) => ({ ...p, rubroPadre: e.target.value }));
                      }}
                      placeholder="Elegí o escribí el rubro principal..."
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                    <datalist id="lista-rubros-existentes">
                      {rubrosPadreDisponibles.map((rp) => (
                        <option key={rp} value={rp} />
                      ))}
                    </datalist>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="font-bold text-slate-700">Unidad</label>
                    <select
                      value={nuevoSubForm.unidad}
                      onChange={(e) => setNuevoSubForm((p) => ({ ...p, unidad: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                    >
                      <option value="m²">m²</option>
                      <option value="m³">m³</option>
                      <option value="ml">ml</option>
                      <option value="u">u</option>
                      <option value="gl">gl</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="font-bold text-slate-700">Cantidad ({nuevoSubForm.unidad})</label>
                    <input
                      type="number"
                      step="0.01"
                      value={nuevoSubForm.cantidadRubro}
                      onChange={(e) => actualizarCantidadRubroEnNuevoSub(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-right font-bold"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-indigo-200 p-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-700">Cargar rendimientos por:</span>
                    <button
                      type="button"
                      onClick={() => setNuevoSubForm((p) => ({ ...p, modoCarga: 'UNIDAD' }))}
                      className={`px-3 py-1 rounded-lg font-semibold ${
                        nuevoSubForm.modoCarga === 'UNIDAD'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      Por 1 {nuevoSubForm.unidad} (calcula el total)
                    </button>
                    <button
                      type="button"
                      onClick={() => setNuevoSubForm((p) => ({ ...p, modoCarga: 'TOTAL' }))}
                      className={`px-3 py-1 rounded-lg font-semibold ${
                        nuevoSubForm.modoCarga === 'TOTAL'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      Por el total de {nuevoSubForm.cantidadRubro} {nuevoSubForm.unidad} (calcula por {nuevoSubForm.unidad})
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCrearInsumoRapidoOpen((v) => !v)}
                    className="text-indigo-700 font-bold hover:underline"
                  >
                    {crearInsumoRapidoOpen ? 'Cancelar insumo nuevo' : '+ Crear material/MO que no existe'}
                  </button>
                </div>

                {crearInsumoRapidoOpen && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-white p-3 rounded-xl border border-amber-300 text-xs items-end">
                    <div className="sm:col-span-5">
                      <label className="font-semibold text-slate-600">Nombre material o mano de obra</label>
                      <input
                        value={insumoRapidoForm.nombre}
                        onChange={(e) => setInsumoRapidoForm((p) => ({ ...p, nombre: e.target.value }))}
                        placeholder="Ej: Placa yeso verde RH 12.5mm"
                        className="mt-1 w-full rounded border px-2.5 py-1.5"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="font-semibold text-slate-600">Tipo</label>
                      <select
                        value={insumoRapidoForm.familia}
                        onChange={(e) =>
                          setInsumoRapidoForm((p) => ({
                            ...p,
                            familia: e.target.value,
                            unidad: e.target.value === 'Mano de Obra' ? 'hs' : p.unidad
                          }))
                        }
                        className="mt-1 w-full rounded border px-2 py-1.5 bg-white"
                      >
                        <option value="Materiales">Material</option>
                        <option value="Mano de Obra">Mano de Obra</option>
                      </select>
                    </div>
                    <div className="sm:col-span-1">
                      <label className="font-semibold text-slate-600">Unid.</label>
                      <input
                        value={insumoRapidoForm.unidad}
                        onChange={(e) => setInsumoRapidoForm((p) => ({ ...p, unidad: e.target.value }))}
                        className="mt-1 w-full rounded border px-2 py-1.5 text-center"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="font-semibold text-slate-600">
                        Costo Unit. ({simboloMoneda(config.moneda)})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={insumoRapidoForm.precio}
                        onChange={(e) =>
                          setInsumoRapidoForm((p) => ({
                            ...p,
                            precio: e.target.value
                          }))
                        }
                        className="mt-1 w-full rounded border px-2 py-1.5 text-right"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const precioBaseUsd = (Number(insumoRapidoForm.precio) || 0) / (factorMoneda || 1);
                        if (!insumoRapidoForm.nombre.trim()) return;
                        const ownerId = currentAccount?.id || 'anon';
                        const nuevoIns = {
                          id: 'ins-priv-' + Date.now(),
                          codigo: `INS-${insumosEfectivos.length + 1}`,
                          familia: insumoRapidoForm.familia,
                          nombre: insumoRapidoForm.nombre.trim(),
                          unidad: insumoRapidoForm.unidad || 'u',
                          precio: Number(precioBaseUsd.toFixed(4)),
                          vigenciaDias: 60,
                          actualizado: HOY_ISO,
                          scope: isAdminSession ? 'GLOBAL' : 'PRIVATE',
                          ownerId
                        };
                        setCustomInsumosExtra((prev) => [...prev, nuevoIns]);
                        agregarComponenteNuevoSub(nuevoIns);
                        setInsumoRapidoForm({ nombre: '', familia: 'Materiales', unidad: 'u', precio: 10 });
                        setCrearInsumoRapidoOpen(false);
                        mostrarToast('Insumo creado y sumado al sub-rubro');
                      }}
                      className="sm:col-span-1 py-1.5 rounded bg-amber-600 text-white font-bold"
                    >
                      +
                    </button>
                  </div>
                )}

                <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[240px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                      <input
                        value={busquedaComponenteInsumo}
                        onChange={(e) => setBusquedaComponenteInsumo(e.target.value)}
                        placeholder="Buscar Mano de Obra o Material para agregar con + (ej: oficial, cemento, hierro)..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300"
                      />
                    </div>
                    {insumosFiltradosParaComponente[0] && busquedaComponenteInsumo.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={() => agregarComponenteNuevoSub(insumosFiltradosParaComponente[0])}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Agregar "{insumosFiltradosParaComponente[0].nombre}"</span>
                      </button>
                    )}
                  </div>

                  {busquedaComponenteInsumo.trim().length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {insumosFiltradosParaComponente.map((ins) => (
                        <button
                          key={ins.id}
                          type="button"
                          onClick={() => agregarComponenteNuevoSub(ins)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 text-slate-800 font-medium inline-flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3 text-indigo-600" />
                          <span>{ins.nombre}</span>
                          <span className="text-slate-400">({ins.unidad})</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {nuevoSubForm.componentes.length > 0 && (
                    <div className="border rounded-xl overflow-hidden">
                      <div className="grid grid-cols-12 gap-2 bg-slate-100 px-3 py-2 font-bold text-slate-600 text-[11px] uppercase">
                        <div className="col-span-5">Material / Mano de Obra</div>
                        <div className="col-span-1 text-center">Unid.</div>
                        <div className="col-span-2 text-right">
                          Cant. por 1 {nuevoSubForm.unidad}
                        </div>
                        <div className="col-span-3 text-right">
                          Cant. Total ({nuevoSubForm.cantidadRubro} {nuevoSubForm.unidad})
                        </div>
                        <div className="col-span-1"></div>
                      </div>
                      <div className="divide-y">
                        {nuevoSubForm.componentes.map((comp) => {
                          const ins = insumosEfectivos.find((i) => i.id === comp.insumoId);
                          return (
                            <div key={comp.id} className="grid grid-cols-12 gap-2 items-center px-3 py-2">
                              <div className="col-span-5 font-medium text-slate-800 truncate">
                                {ins?.nombre || 'Insumo'}
                              </div>
                              <div className="col-span-1 text-center font-semibold text-blue-700">{ins?.unidad}</div>
                              <div className="col-span-2">
                                <input
                                  type="number"
                                  step="0.0001"
                                  value={comp.cantPorUnidad}
                                  onChange={(e) =>
                                    actualizarComponenteBidireccional(comp.id, 'UNIDAD', e.target.value)
                                  }
                                  className={`w-full rounded border px-2 py-1 text-right ${
                                    nuevoSubForm.modoCarga === 'UNIDAD'
                                      ? 'border-indigo-500 bg-indigo-50/40 font-bold'
                                      : 'border-slate-200 bg-slate-50'
                                  }`}
                                />
                              </div>
                              <div className="col-span-3">
                                <input
                                  type="number"
                                  step="0.001"
                                  value={comp.cantTotal}
                                  onChange={(e) =>
                                    actualizarComponenteBidireccional(comp.id, 'TOTAL', e.target.value)
                                  }
                                  className={`w-full rounded border px-2 py-1 text-right ${
                                    nuevoSubForm.modoCarga === 'TOTAL'
                                      ? 'border-indigo-500 bg-indigo-50/40 font-bold'
                                      : 'border-slate-200 bg-slate-50'
                                  }`}
                                />
                              </div>
                              <div className="col-span-1 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setNuevoSubForm((p) => ({
                                      ...p,
                                      componentes: p.componentes.filter((x) => x.id !== comp.id)
                                    }))
                                  }
                                  className="text-rose-500 hover:text-rose-700"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setNuevoSubOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm"
                  >
                    Guardar en listado de rendimientos y cargar a la obra
                  </button>
                </div>
              </form>
            )}

            {/* BUSCADOR INTELIGENTE DE SUB-RUBROS */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm print:hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  Buscador Inteligente de Sub-rubro ({catalogoSubrubros.length} disponibles)
                </h2>
                <button
                  type="button"
                  onClick={() => setNuevoSubOpen(true)}
                  className="px-3 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Cargar sub-rubro nuevo</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end text-xs">
                <div className="md:col-span-5 relative">
                  <label className="text-[10px] font-bold uppercase text-slate-500">
                    Sub-rubro (filtrá por nombre, código o rubro)
                  </label>
                  <input
                    value={busquedaSubrubro}
                    onChange={(e) => {
                      setBusquedaSubrubro(e.target.value);
                      if (subSeleccionadoObj && e.target.value !== subSeleccionadoObj.nombre) {
                        setSubSeleccionadoId('');
                      }
                    }}
                    placeholder="Ej: patines, viga, ticholo, revoque, porcelanato, sanitaria..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium"
                  />
                </div>

                <div className="md:col-span-1">
                  <label className="text-[10px] font-bold uppercase text-slate-500">Unidad</label>
                  <input
                    readOnly
                    value={subSeleccionadoObj?.unidad || '—'}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-2 py-2 text-center font-bold text-slate-700"
                  />
                </div>

                <div className="md:col-span-1">
                  <label className="text-[10px] font-bold uppercase text-slate-500">Cantidad</label>
                  <input
                    type="number"
                    step="0.01"
                    value={cantidadSeleccionada}
                    onChange={(e) => setCantidadSeleccionada(Number(e.target.value) || 0)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-right font-bold"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-[10px] font-bold uppercase text-slate-500">
                    Unitario ({simboloMoneda(config.moneda)})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={
                      subSeleccionadoObj
                        ? Number(((Number(precioSeleccionado) || 0) * factorMoneda).toFixed(2))
                        : 0
                    }
                    onChange={(e) =>
                      setPrecioSeleccionado((Number(e.target.value) || 0) / (factorMoneda || 1))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-right font-semibold"
                  />
                </div>

                <div className="md:col-span-1">
                  <label className="text-[10px] font-bold uppercase text-slate-500">Subtotal</label>
                  <div className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-right font-extrabold text-slate-900 truncate">
                    {fmtMoney((Number(cantidadSeleccionada) || 0) * (Number(precioSeleccionado) || 0))}
                  </div>
                </div>

                <div className="md:col-span-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!subSeleccionadoObj}
                    onClick={() => subSeleccionadoObj && abrirCalculadoraParaCatalogo(subSeleccionadoObj)}
                    className="flex-1 py-2 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold inline-flex items-center justify-center gap-1"
                    title="Abrir calculadora en ventana central (+ref)"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Calc.</span>
                  </button>
                  <button
                    type="button"
                    disabled={!subSeleccionadoObj}
                    onClick={agregarSubrubroDirectoAlPresupuesto}
                    className="flex-1 py-2 px-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold"
                  >
                    + Cargar
                  </button>
                </div>
              </div>

              {busquedaSubrubro.trim().length > 0 && !subSeleccionadoObj && (
                <div className="border border-slate-200 rounded-xl bg-slate-50 p-2 space-y-1.5 max-h-64 overflow-y-auto">
                  {sugerenciasSubrubrosFiltradas.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs">
                      <span className="text-amber-950 font-medium">
                        El sub-rubro <strong>"{busquedaSubrubro}"</strong> no existe en el buscador. ¿Desea cargar rubro nuevo?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNuevoSubForm((p) => ({ ...p, nombre: busquedaSubrubro }));
                          setNuevoSubOpen(true);
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                      >
                        Sí, cargar sub-rubro nuevo
                      </button>
                    </div>
                  ) : (
                    sugerenciasSubrubrosFiltradas.map((item) => (
                      <div
                        key={item.recetaId}
                        className="flex flex-wrap items-center justify-between gap-2 bg-white hover:bg-blue-50/70 border border-slate-200/80 rounded-lg px-3 py-2 text-xs transition"
                      >
                        <button
                          type="button"
                          onClick={() => seleccionarSubrubroDelBuscador(item)}
                          className="flex-1 text-left min-w-[200px]"
                        >
                          <div className="font-bold text-slate-800">
                            <span className="text-blue-600 mr-1.5">{item.codigo}</span>
                            <span>{item.nombre}</span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Rubro: {item.rubroPadre} · Unidad: <strong>{item.unidad}</strong> · Unitario c/Desp+Ben:{' '}
                            <strong>{fmtMoney(item.unitarioConBeneficio, 2)}</strong>
                          </div>
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => seleccionarSubrubroDelBuscador(item)}
                            className="px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50 text-blue-700 font-semibold"
                          >
                            Elegir
                          </button>
                          <button
                            type="button"
                            onClick={() => abrirCalculadoraParaCatalogo(item)}
                            className="px-2.5 py-1 rounded-md bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                          >
                            <Calculator className="w-3 h-3" />
                            <span>Calcular (+ref)</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* LISTADO DE PRESUPUESTO */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
                <div>
                  <h2 className="font-bold text-slate-800 text-sm">
                    Presupuesto de Obra por Rubros y Sub-rubros
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Tocá el ícono de calculadora en cualquier sub-rubro para abrir la ventana central y ver o modificar sus metrajes guardados.
                  </p>
                </div>
                {subrubrosObra.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSubrubrosObra([]);
                      mostrarToast('Listado de sub-rubros vaciado');
                    }}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-white text-xs font-semibold text-slate-600 inline-flex items-center gap-1 print:hidden"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Vaciar presupuesto</span>
                  </button>
                )}
              </div>

              {rubrosActivosConSubrubros.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <div className="text-sm font-bold text-slate-700">
                    Aún no hay sub-rubros cargados en esta obra
                  </div>
                  <p className="text-xs text-slate-500 max-w-lg mx-auto">
                    Usá el <strong>Buscador Inteligente de Sub-rubro</strong> de arriba para filtrar cualquier tarea (por ejemplo: <em>patines, viga, ticholo, revoque, porcelanato</em>) o abrí su calculadora central con <strong>Calcular (+ref)</strong>.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm">
                    <thead className="bg-slate-100 text-slate-600 text-[11px] uppercase border-b border-slate-200">
                      <tr>
                        <th className="text-left px-4 py-2.5">Rubro / Sub-rubros Cargados</th>
                        <th className="text-center px-2 py-2.5 w-20">Unidad</th>
                        <th className="text-right px-2 py-2.5 w-28">Cantidad</th>
                        <th className="text-right px-2 py-2.5 w-32">Precio Unit. ({simboloMoneda(config.moneda)})</th>
                        <th className="text-right px-4 py-2.5 w-36">Subtotal</th>
                        <th className="text-center px-2 py-2.5 w-24 print:hidden">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rubrosActivosConSubrubros.map((grupo) => (
                        <React.Fragment key={grupo.rubroNombre}>
                          <tr className="bg-slate-800 text-white">
                            <td colSpan={4} className="px-4 py-2 font-bold text-xs sm:text-sm tracking-tight">
                              <span>{grupo.rubroNombre}</span>
                              <span className="ml-2 text-[11px] font-normal text-slate-300">
                                ({grupo.subrubros.length} {grupo.subrubros.length === 1 ? 'sub-rubro' : 'sub-rubros'})
                              </span>
                            </td>
                            <td className="px-4 py-2 text-right font-extrabold text-emerald-300">
                              {fmtMoney(grupo.totalRubro)}
                            </td>
                            <td className="print:hidden"></td>
                          </tr>

                          {grupo.subrubros.map((sr) => {
                            const pUnitUsd = obtenerPrecioUnitarioUsdSubrubro(sr);
                            const pUnitDisplay = Number((pUnitUsd * factorMoneda).toFixed(2));
                            const subUsd = (Number(sr.cantidad) || 0) * pUnitUsd;
                            const tieneRefs = Array.isArray(sr.referenciasCalc) && sr.referenciasCalc.length > 0;

                            return (
                              <tr key={sr.id} className="hover:bg-slate-50">
                                <td className="px-4 py-2 pl-7">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">
                                      {sr.codigo}
                                    </span>
                                    <input
                                      value={sr.nombre}
                                      onChange={(e) =>
                                        setSubrubrosObra((prev) =>
                                          prev.map((x) => (x.id === sr.id ? { ...x, nombre: e.target.value } : x))
                                        )
                                      }
                                      className="w-full bg-transparent border-b border-transparent focus:border-slate-300 focus:bg-white px-1 py-0.5 font-medium text-slate-800"
                                    />
                                    {sr.scope === 'PRIVATE' && (
                                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold shrink-0">
                                        Privado
                                      </span>
                                    )}
                                  </div>
                                  {tieneRefs && (
                                    <button
                                      type="button"
                                      onClick={() => abrirCalculadoraParaSubrubroCargado(sr)}
                                      className="text-[10px] text-emerald-700 hover:underline pl-1 mt-0.5 text-left"
                                    >
                                      {sr.referenciasCalc.length} ref. guardadas:{' '}
                                      {sr.referenciasCalc.map((r) => r.referencia).join(', ')} (clic para editar)
                                    </button>
                                  )}
                                </td>
                                <td className="px-2 py-2 text-center text-slate-500 font-medium">{sr.unidad}</td>
                                <td className="px-2 py-2">
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={sr.cantidad}
                                    onChange={(e) =>
                                      setSubrubrosObra((prev) =>
                                        prev.map((x) =>
                                          x.id === sr.id ? { ...x, cantidad: Number(e.target.value) || 0 } : x
                                        )
                                      )
                                    }
                                    className="w-full text-right rounded-lg border border-slate-200 px-2 py-1 font-semibold"
                                  />
                                </td>
                                <td className="px-2 py-2">
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={pUnitDisplay}
                                    onChange={(e) => {
                                      const nuevoUsd = (Number(e.target.value) || 0) / (factorMoneda || 1);
                                      setSubrubrosObra((prev) =>
                                        prev.map((x) =>
                                          x.id === sr.id
                                            ? { ...x, precioUnitario: nuevoUsd, precioManualUsd: nuevoUsd }
                                            : x
                                        )
                                      );
                                    }}
                                    className="w-full text-right rounded-lg border border-slate-200 px-2 py-1"
                                  />
                                </td>
                                <td className="px-4 py-2 text-right font-bold text-slate-900">
                                  {fmtMoney(subUsd)}
                                </td>
                                <td className="px-2 py-2 text-center whitespace-nowrap print:hidden">
                                  <button
                                    type="button"
                                    onClick={() => abrirCalculadoraParaSubrubroCargado(sr)}
                                    className={`p-1.5 rounded-lg ${
                                      tieneRefs
                                        ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                        : 'text-emerald-600 hover:bg-emerald-50'
                                    }`}
                                    title="Abrir calculadora en el centro de la pantalla"
                                  >
                                    <Calculator className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSubrubrosObra((prev) => prev.filter((x) => x.id !== sr.id))
                                    }
                                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg ml-0.5"
                                    title="Quitar sub-rubro"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      ))}
                    </tbody>

                    {/* CIERRE ALINEADO CON COLUMNA SUBTOTALES */}
                    <tfoot className="bg-slate-900 text-white text-xs sm:text-sm">
                      <tr className="border-t-2 border-slate-700">
                        <td colSpan={4} className="px-4 py-2.5 text-right font-semibold text-slate-300">
                          SUBTOTALES (Suma de todos los sub-rubros)
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold">
                          {fmtMoney(totalesObra.sumaSubtotales)}
                        </td>
                        <td className="print:hidden"></td>
                      </tr>
                      <tr className="border-t border-slate-800">
                        <td colSpan={4} className="px-4 py-2 text-right font-semibold text-amber-300">
                          LLSS — Leyes Sociales ({config.llssPct || 0}% sobre Mano de Obra:{' '}
                          {fmtMoney(totalesObra.totalManoObra)})
                        </td>
                        <td className="px-4 py-2 text-right font-bold text-amber-300">
                          {fmtMoney(totalesObra.llssMonto)}
                        </td>
                        <td className="print:hidden"></td>
                      </tr>
                      <tr className="border-t border-slate-800">
                        <td colSpan={4} className="px-4 py-2 text-right font-semibold text-blue-200">
                          IVA ({config.ivaPct || 0}% —{' '}
                          {config.tipoObra === 'ADMINISTRACION'
                            ? 'Por Administración: aplica solo a Materiales'
                            : 'Por Contrato: aplica a Materiales + Mano de Obra + Beneficio'}
                          )
                        </td>
                        <td className="px-4 py-2 text-right font-bold text-blue-200">
                          {fmtMoney(totalesObra.ivaMonto)}
                        </td>
                        <td className="print:hidden"></td>
                      </tr>
                      <tr className="border-t-2 border-emerald-500 bg-slate-950">
                        <td colSpan={4} className="px-4 py-3 text-right font-extrabold text-sm sm:text-base text-emerald-400">
                          TOTAL DE COSTO DE LA OBRA
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold text-sm sm:text-base text-emerald-400">
                          {fmtMoney(totalesObra.totalCostoObra)}
                        </td>
                        <td className="print:hidden"></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ====================================================================
            PESTAÑA "INSUMOS": SOLO LOS VINCULADOS AL PRESUPUESTO + SELECTOR MONEDA
        ==================================================================== */}
        {vistaActiva === 2 && (
          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3 bg-slate-50">
              <div>
                <h2 className="font-bold text-slate-800 text-sm">
                  {mostrarTodosInsumos
                    ? `Catálogo Completo de Materiales y Mano de Obra (${insumosEfectivos.length})`
                    : `Insumos Vinculados al Presupuesto (${insumosVinculadosInfo.size})`}
                </h2>
                <p className="text-[11px] text-slate-500">
                  Cambiá la moneda para ver y editar el precio unitario directamente en USD, $ o UI.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <CurrencySwitcherPills
                  moneda={config.moneda || 'USD'}
                  onChange={(nuevaMoneda) => setConfig((p) => ({ ...p, moneda: nuevaMoneda }))}
                />
                <button
                  type="button"
                  onClick={() => setMostrarTodosInsumos((v) => !v)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
                >
                  {mostrarTodosInsumos ? 'Ver solo vinculados al presupuesto' : 'Ver todos los insumos'}
                </button>
              </div>
            </div>

            {listaInsumosPantalla.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <div className="text-sm font-bold text-slate-700">
                  No hay insumos vinculados al presupuesto todavía
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Cargá uno o más sub-rubros en la pestaña <strong>Presupuesto</strong> para que aparezcan aquí únicamente los materiales y mano de obra que intervienen en tu obra.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 border-b">
                    <tr>
                      <th className="text-left px-4 py-2.5">Insumo Vinculado</th>
                      <th className="text-left px-3 py-2.5">Familia</th>
                      <th className="text-center px-3 py-2.5">Unidad</th>
                      <th className="text-right px-3 py-2.5">Cant. en Obra</th>
                      <th className="text-right px-4 py-2.5">
                        Precio Unit. ({simboloMoneda(config.moneda)})
                      </th>
                      <th className="text-right px-4 py-2.5">Total en Obra</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {listaInsumosPantalla.map((ins) => {
                      const vinc = insumosVinculadosInfo.get(ins.id);
                      const cantObra = vinc ? vinc.cantTotal : 0;
                      const precioEnMoneda = Number((ins.precioEfectivo * factorMoneda).toFixed(2));

                      return (
                        <tr key={ins.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2">
                            <div className="font-semibold text-slate-800">{ins.nombre}</div>
                            {vinc && (
                              <div className="text-[10px] text-slate-400 truncate max-w-md">
                                Usado en: {Array.from(vinc.subrubros).join(' · ')}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2 text-slate-500">{ins.familia}</td>
                          <td className="px-3 py-2 text-center">
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-xs">
                              {ins.unidad}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right font-medium text-slate-700">
                            {cantObra > 0 ? `${cantObra.toFixed(2)} ${ins.unidad}` : '—'}
                          </td>
                          <td className="px-4 py-2 text-right">
                            <input
                              type="number"
                              step="0.01"
                              value={precioEnMoneda}
                              onChange={(e) => {
                                const valMoneda = Number(e.target.value) || 0;
                                const valUsd = valMoneda / (factorMoneda || 1);
                                setCustomInsumoPrices((prev) => ({
                                  ...prev,
                                  [ins.id]: Number(valUsd.toFixed(4))
                                }));
                              }}
                              className="w-32 text-right rounded-lg border border-slate-300 px-2.5 py-1 font-semibold focus:border-blue-500"
                            />
                          </td>
                          <td className="px-4 py-2 text-right font-bold text-slate-900">
                            {cantObra > 0 ? fmtMoney(cantObra * ins.precioEfectivo) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ====================================================================
            PESTAÑA "RECETAS": LISTADO HORIZONTAL, SELECTOR DE MONEDA,
            UNIDAD VISIBLE Y CASILLEROS CON FILTRO INTELIGENTE (VACÍO AL + INSUMO)
        ==================================================================== */}
        {vistaActiva === 3 && (
          <section className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={filtroRecetasCliente}
                  onChange={(e) => setFiltroRecetasCliente(e.target.value)}
                  placeholder="Buscar sub-rubro en listado horizontal de recetas (ej: patines, ticholo, revoque)..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs sm:text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <CurrencySwitcherPills
                  moneda={config.moneda || 'USD'}
                  onChange={(nuevaMoneda) => setConfig((p) => ({ ...p, moneda: nuevaMoneda }))}
                />
                <button
                  type="button"
                  onClick={() => {
                    setVistaActiva(0);
                    setNuevoSubOpen(true);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                >
                  + Nuevo Sub-rubro
                </button>
              </div>
            </div>

            {/* LISTADO EN HORIZONTAL */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-visible shadow-sm divide-y divide-slate-100">
              <div className="hidden md:grid grid-cols-12 gap-2 px-4 py-2.5 bg-slate-100 text-[11px] font-bold uppercase text-slate-500 rounded-t-2xl">
                <div className="col-span-1">Código</div>
                <div className="col-span-3">Rubro Principal</div>
                <div className="col-span-4">Sub-rubro / Receta</div>
                <div className="col-span-1 text-center">Unidad</div>
                <div className="col-span-1 text-right">Unitario ({simboloMoneda(config.moneda)})</div>
                <div className="col-span-2 text-right">Acciones</div>
              </div>

              {recetasEfectivas
                .filter((rec) => {
                  const q = normalizarTexto(filtroRecetasCliente);
                  if (!q) return true;
                  return normalizarTexto(`${rec.codigo} ${rec.rubro} ${rec.rubroPadre}`).includes(q);
                })
                .map((rec) => {
                  const estaEditando = recetaClienteEditId === rec.id && recetaClienteDraft;
                  const baseRec = estaEditando ? recetaClienteDraft : rec;
                  const desglose = calcularDesgloseUnitarioReceta(baseRec);

                  return (
                    <div key={rec.id} className="px-4 py-3 space-y-3 hover:bg-slate-50/70 transition">
                      {/* FILA HORIZONTAL */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center text-xs">
                        <div className="md:col-span-1 font-bold text-blue-600">{rec.codigo}</div>
                        <div className="md:col-span-3 text-slate-500 truncate">{rec.rubroPadre}</div>
                        <div className="md:col-span-4 font-bold text-slate-800">{baseRec.rubro}</div>
                        <div className="md:col-span-1 md:text-center">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                            {baseRec.unidad || 'm²'}
                          </span>
                        </div>
                        <div className="md:col-span-1 md:text-right font-extrabold text-slate-900">
                          {fmtMoney(desglose.unitarioConBeneficio, 2)}
                        </div>
                        <div className="md:col-span-2 flex items-center md:justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (estaEditando) {
                                setRecetaClienteEditId(null);
                                setRecetaClienteDraft(null);
                              } else {
                                setRecetaClienteEditId(rec.id);
                                setRecetaClienteDraft({ ...rec, insumos: [...(rec.insumos || [])] });
                              }
                            }}
                            className={`px-2.5 py-1.5 rounded-lg border font-semibold ${
                              estaEditando
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
                            }`}
                          >
                            {estaEditando ? 'Cerrar' : 'Editar'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              abrirCalculadoraParaCatalogo({
                                recetaId: rec.id,
                                codigo: rec.codigo,
                                nombre: baseRec.rubro,
                                rubroPadre: rec.rubroPadre,
                                unidad: baseRec.unidad || 'm²',
                                unitarioConBeneficio: desglose.unitarioConBeneficio,
                                scope: rec.scope
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1"
                          >
                            <Calculator className="w-3.5 h-3.5" />
                            <span>Cargar</span>
                          </button>
                        </div>
                      </div>

                      {/* FORMULARIO DESPLEGADO DE EDICIÓN DE RECETA CON UNIDAD Y FILTRO INTELIGENTE */}
                      {estaEditando && (
                        <div className="border-2 border-indigo-200 rounded-xl p-4 bg-indigo-50/40 space-y-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-200 pb-2.5">
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="font-bold text-indigo-950">
                                Composición de rendimientos por cada 1
                              </span>
                              <input
                                type="text"
                                value={recetaClienteDraft.unidad || 'm²'}
                                onChange={(e) =>
                                  setRecetaClienteDraft((p) => ({ ...p, unidad: e.target.value }))
                                }
                                className="w-16 rounded-lg border border-indigo-300 bg-white px-2 py-1 text-center font-extrabold text-indigo-800"
                                title="Unidad del sub-rubro"
                              />
                              <span className="text-slate-500">
                                (Verificá la unidad de cada insumo al cargar la cantidad)
                              </span>
                            </div>
                            <div className="font-bold text-slate-800">
                              Unitario resultante ({simboloMoneda(config.moneda)}):{' '}
                              <span className="text-indigo-700">
                                {fmtMoney(desglose.unitarioConBeneficio, 2)} / {recetaClienteDraft.unidad || 'm²'}
                              </span>
                            </div>
                          </div>

                          <div className="hidden sm:grid grid-cols-12 gap-2 px-2 text-[11px] font-bold uppercase text-slate-500">
                            <div className="col-span-6">Insumo / Mano de Obra (Filtro inteligente)</div>
                            <div className="col-span-2 text-center">Unidad Insumo</div>
                            <div className="col-span-2 text-right">
                              Cant. / 1 {recetaClienteDraft.unidad || 'm²'}
                            </div>
                            <div className="col-span-2 text-right">Incidencia</div>
                          </div>

                          <div className="space-y-2">
                            {(recetaClienteDraft.insumos || []).map((linea, idxLinea) => {
                              const insSel = insumosEfectivos.find((i) => i.id === linea.insumoId);
                              const incidenciaUsd =
                                (Number(linea.cantidad) || 0) * (Number(insSel?.precioEfectivo) || 0);

                              return (
                                <div
                                  key={idxLinea}
                                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-slate-200"
                                >
                                  <div className="sm:col-span-6">
                                    <SelectorInsumoInteligente
                                      insumoId={linea.insumoId}
                                      insumos={insumosEfectivos}
                                      moneda={config.moneda}
                                      factorMoneda={factorMoneda}
                                      onSelect={(nuevoInsumoId) =>
                                        setRecetaClienteDraft((p) => {
                                          const next = [...(p.insumos || [])];
                                          next[idxLinea] = { ...next[idxLinea], insumoId: nuevoInsumoId };
                                          return { ...p, insumos: next };
                                        })
                                      }
                                    />
                                  </div>

                                  <div className="sm:col-span-2 text-center">
                                    <span
                                      className={`inline-block px-2.5 py-1 rounded-md font-bold text-xs ${
                                        insSel
                                          ? 'bg-blue-50 text-blue-800 border border-blue-200'
                                          : 'bg-slate-100 text-slate-400'
                                      }`}
                                    >
                                      {insSel ? insSel.unidad : 'Elegir insumo'}
                                    </span>
                                  </div>

                                  <div className="sm:col-span-2">
                                    <input
                                      type="number"
                                      step="0.001"
                                      value={linea.cantidad}
                                      onChange={(e) =>
                                        setRecetaClienteDraft((p) => {
                                          const next = [...(p.insumos || [])];
                                          next[idxLinea] = {
                                            ...next[idxLinea],
                                            cantidad: Number(e.target.value) || 0
                                          };
                                          return { ...p, insumos: next };
                                        })
                                      }
                                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-right font-semibold"
                                    />
                                  </div>

                                  <div className="sm:col-span-2 flex items-center justify-end gap-2">
                                    <span className="font-semibold text-slate-700">
                                      {insSel ? fmtMoney(incidenciaUsd, 2) : '—'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRecetaClienteDraft((p) => ({
                                          ...p,
                                          insumos: (p.insumos || []).filter((_, i) => i !== idxLinea)
                                        }))
                                      }
                                      className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                                      title="Quitar renglón"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setRecetaClienteDraft((p) => ({
                                  ...p,
                                  // Casillero vacío al agregar + Insumo para escribir y filtrar directo
                                  insumos: [...(p.insumos || []), { insumoId: '', cantidad: 1 }]
                                }))
                              }
                              className="px-3 py-1.5 rounded-lg bg-white border border-indigo-400 text-indigo-700 hover:bg-indigo-50 font-bold inline-flex items-center gap-1"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>+ Insumo</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const limpios = (recetaClienteDraft.insumos || []).filter((l) =>
                                  Boolean(l.insumoId)
                                );
                                const editada = {
                                  ...recetaClienteDraft,
                                  insumos: limpios,
                                  scope: isAdminSession ? 'GLOBAL' : 'PRIVATE',
                                  ownerId: currentAccount?.id
                                };
                                setCustomRecetasExtra((prev) => {
                                  const existe = prev.some((x) => x.id === editada.id);
                                  return existe
                                    ? prev.map((x) => (x.id === editada.id ? editada : x))
                                    : [...prev, editada];
                                });
                                setRecetaClienteEditId(null);
                                setRecetaClienteDraft(null);
                                mostrarToast('Receta y rendimientos actualizados');
                              }}
                              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm"
                            >
                              Guardar cambios
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>
        )}

        {/* ====================================================================
            PESTAÑA "CRONOGRAMA GANTT"
        ==================================================================== */}
        {vistaActiva === 4 && (
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-800">Cronograma Gantt por Rubros Activos (12 Semanas)</h2>
            {rubrosActivosConSubrubros.length === 0 ? (
              <p className="text-xs text-slate-500">Cargá sub-rubros en Presupuesto para planificar sus rubros.</p>
            ) : (
              <div className="space-y-3">
                {rubrosActivosConSubrubros.map((grupo, idx) => {
                  const plan = ganttPlan[grupo.rubroNombre] || { inicio: Math.min(10, idx * 2 + 1), duracion: 3 };
                  return (
                    <div
                      key={grupo.rubroNombre}
                      className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center border-b pb-3"
                    >
                      <div className="md:col-span-4 text-xs font-bold text-slate-800">{grupo.rubroNombre}</div>
                      <div className="md:col-span-2 flex items-center gap-1.5 text-xs">
                        <label>Inicio</label>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={plan.inicio}
                          onChange={(e) =>
                            setGanttPlan((prev) => ({
                              ...prev,
                              [grupo.rubroNombre]: {
                                ...plan,
                                inicio: Math.min(12, Math.max(1, Number(e.target.value) || 1))
                              }
                            }))
                          }
                          className="w-14 rounded border px-2 py-1"
                        />
                      </div>
                      <div className="md:col-span-2 flex items-center gap-1.5 text-xs">
                        <label>Sem.</label>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={plan.duracion}
                          onChange={(e) =>
                            setGanttPlan((prev) => ({
                              ...prev,
                              [grupo.rubroNombre]: {
                                ...plan,
                                duracion: Math.min(12, Math.max(1, Number(e.target.value) || 1))
                              }
                            }))
                          }
                          className="w-14 rounded border px-2 py-1"
                        />
                      </div>
                      <div className="md:col-span-4 grid grid-cols-12 gap-1">
                        {Array.from({ length: 12 }).map((_, sIdx) => {
                          const sem = sIdx + 1;
                          const activa = sem >= plan.inicio && sem < plan.inicio + plan.duracion;
                          return (
                            <div
                              key={sem}
                              className={`h-6 rounded text-[10px] flex items-center justify-center font-semibold ${
                                activa ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              {sem}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ====================================================================
            PESTAÑA "ADMIN"
        ==================================================================== */}
        {vistaActiva === 5 && isAdminSession && (
          <PanelAdministradorView
            systemSettings={systemSettings}
            registeredUsers={registeredUsers}
            masterCatalog={masterCatalog}
            proposals={proposals}
            onApproveProposal={aprobarPropuestaAdmin}
            onKeepPrivateProposal={async (prop) => {
              if (db) {
                await setDoc(
                  doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', prop.id),
                  { status: 'MANTENIDO_PRIVADO', reviewedAt: new Date().toISOString() },
                  { merge: true }
                );
              }
              setProposals((prev) =>
                prev.map((p) => (p.id === prop.id ? { ...p, status: 'MANTENIDO_PRIVADO' } : p))
              );
              mostrarToast('Se mantiene privado para el cliente');
            }}
            onUpdateSystemSettings={async (parcial) => {
              const nuevo = { ...systemSettings, ...parcial, updatedAt: HOY_ISO };
              setSystemSettings(nuevo);
              if (db) {
                await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'system_config', 'global'), nuevo, {
                  merge: true
                });
              } else {
                localStorage.setItem('presu_sys_settings_v3', JSON.stringify(nuevo));
              }
              mostrarToast('Configuración global actualizada');
            }}
            onSaveMasterCatalog={async (nuevoCatalogo) => {
              setMasterCatalog(nuevoCatalogo);
              if (db) {
                await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1'), {
                  ...nuevoCatalogo,
                  updatedAt: new Date().toISOString()
                });
              } else {
                localStorage.setItem('presu_master_catalog_v3', JSON.stringify(nuevoCatalogo));
              }
              mostrarToast('Catálogo maestro publicado en la nube');
            }}
          />
        )}
      </main>

      {/* ====================================================================
          MODAL CENTRADO EN EL MEDIO DE LA PANTALLA: CALCULADORA (+ref / Guardar)
          Al guardar se cierra y conserva todas las referencias para reabrirlas
      ==================================================================== */}
      {calcOpen && calcContext && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[1px] flex items-center justify-center p-4 print:hidden">
          <div className="bg-white border-2 border-emerald-500 rounded-2xl max-w-3xl w-full p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase text-emerald-700">
                  Calculadora de Metrajes por Referencia
                </span>
                <h3 className="text-base font-extrabold text-slate-900">
                  {calcContext.codigo} — {calcContext.nombre}{' '}
                  <span className="text-emerald-700">({calcContext.unidad})</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Rubro: <strong>{calcContext.rubroPadre}</strong> · Al guardar se cierra y quedan almacenados estos renglones.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCalcOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const tipoDim = tipoDimensionUnidad(calcContext.unidad);
              const sumaTotal = calcRefs.reduce(
                (s, r) => s + calcularMetrajeReferencia(r, calcContext.unidad),
                0
              );

              return (
                <>
                  <div className="space-y-2">
                    <div className="grid grid-cols-12 gap-2 text-[11px] font-bold uppercase text-slate-500 px-1">
                      <div className="col-span-4">Referencia (ej: Patín P1, Viga V1)</div>
                      <div className="col-span-1 text-right">Cant.</div>
                      {tipoDim !== 'U' && <div className="col-span-2 text-right">Largo (m)</div>}
                      {(tipoDim === 'M2' || tipoDim === 'M3') && (
                        <div className="col-span-2 text-right">Ancho (m)</div>
                      )}
                      {tipoDim === 'M3' && <div className="col-span-1 text-right">Alto (m)</div>}
                      <div className="col-span-2 text-right">Parcial ({calcContext.unidad})</div>
                    </div>

                    {calcRefs.map((fila, idx) => {
                      const parcial = calcularMetrajeReferencia(fila, calcContext.unidad);
                      return (
                        <div key={fila.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                          <input
                            value={fila.referencia}
                            onChange={(e) =>
                              setCalcRefs((p) =>
                                p.map((r, i) => (i === idx ? { ...r, referencia: e.target.value } : r))
                              )
                            }
                            placeholder="Ej: Patín C1 / Muro Norte"
                            className="col-span-4 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white px-2.5 py-1.5"
                          />
                          <input
                            type="number"
                            step="1"
                            value={fila.veces ?? 1}
                            onChange={(e) =>
                              setCalcRefs((p) =>
                                p.map((r, i) =>
                                  i === idx ? { ...r, veces: Number(e.target.value) || 0 } : r
                                )
                              )
                            }
                            className="col-span-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-right"
                          />
                          {tipoDim !== 'U' && (
                            <input
                              type="number"
                              step="0.01"
                              value={fila.largo}
                              onChange={(e) =>
                                setCalcRefs((p) =>
                                  p.map((r, i) =>
                                    i === idx ? { ...r, largo: Number(e.target.value) || 0 } : r
                                  )
                                )
                              }
                              placeholder="Largo"
                              className="col-span-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-right"
                            />
                          )}
                          {(tipoDim === 'M2' || tipoDim === 'M3') && (
                            <input
                              type="number"
                              step="0.01"
                              value={fila.ancho}
                              onChange={(e) =>
                                setCalcRefs((p) =>
                                  p.map((r, i) =>
                                    i === idx ? { ...r, ancho: Number(e.target.value) || 0 } : r
                                  )
                                )
                              }
                              placeholder="Ancho"
                              className="col-span-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-right"
                            />
                          )}
                          {tipoDim === 'M3' && (
                            <input
                              type="number"
                              step="0.01"
                              value={fila.alto}
                              onChange={(e) =>
                                setCalcRefs((p) =>
                                  p.map((r, i) =>
                                    i === idx ? { ...r, alto: Number(e.target.value) || 0 } : r
                                  )
                                )
                              }
                              placeholder="Alto"
                              className="col-span-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-right"
                            />
                          )}
                          <div className="col-span-2 flex items-center justify-end gap-1.5">
                            <span className="font-bold text-slate-900 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                              {parcial.toFixed(2)} {calcContext.unidad}
                            </span>
                            {calcRefs.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setCalcRefs((p) => p.filter((_, i) => i !== idx))}
                                className="text-rose-600 hover:text-rose-800 p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 text-xs">
                    <div className="font-bold text-slate-900 text-sm">
                      Total Acumulado:{' '}
                      <span className="text-emerald-700">
                        {sumaTotal.toFixed(2)} {calcContext.unidad}
                      </span>{' '}
                      · Subtotal:{' '}
                      <span className="text-blue-700">
                        {fmtMoney(sumaTotal * (Number(calcContext.precioUnitario) || 0))}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCalcRefs((p) => [
                            ...p,
                            {
                              id: 'ref-' + Date.now(),
                              referencia: `Ref ${p.length + 1}`,
                              veces: 1,
                              largo: 1,
                              ancho: 1,
                              alto: 0.2
                            }
                          ])
                        }
                        className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-500 text-emerald-800 hover:bg-emerald-100 font-bold"
                      >
                        +ref
                      </button>
                      <button
                        type="button"
                        onClick={() => setCalcOpen(false)}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={guardarCalculadoraEnPresupuesto}
                        className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm"
                      >
                        Guardar
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL "OBRAS EMPRESA (PROFESIONAL)"
          Abajo muestra: N° Presupuesto, Cliente y Monto
      ==================================================================== */}
      {modalMisObrasOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Obras Empresa ({currentAccount.nombre})
                </h3>
                <p className="text-xs text-slate-500">
                  Listado de presupuestos sincronizados con N° de presupuesto, cliente y monto total.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMisObrasOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <button
              type="button"
              onClick={crearNuevaObraCloud}
              className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Obra en Blanco</span>
            </button>
            <div className="divide-y max-h-80 overflow-y-auto border rounded-xl">
              {userWorks.map((w) => {
                const nroPresupuesto = w.config?.codigo || '—';
                const clienteNombre = w.config?.comitente || 'Sin cliente asignado';
                const montoTexto = calcularMontoObraGuardada(w);
                const esActiva = w.id === activeWorkId;

                return (
                  <div
                    key={w.id}
                    className={`p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                      esActiva ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                        <span>{w.config?.proyecto || 'Obra'}</span>
                        {esActiva && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-600 text-white font-semibold">
                            Activa
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>
                          N° Presupuesto: <strong className="text-slate-900">#{nroPresupuesto}</strong>
                        </span>
                        <span>•</span>
                        <span>
                          Cliente: <strong className="text-slate-900">{clienteNombre}</strong>
                        </span>
                        <span>•</span>
                        <span>
                          Monto: <strong className="text-emerald-700">{montoTexto}</strong>
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          cargarObraEnMemoria(w);
                          setModalMisObrasOpen(false);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold"
                      >
                        Abrir
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicarObraCloud(w)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                        title="Duplicar presupuesto"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => eliminarObraCloud(w.id)}
                        className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"
                        title="Eliminar presupuesto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {modalManualOpen && (
        <ModalVisorManual
          placaIdx={placaManualIdx}
          setPlacaIdx={setPlacaManualIdx}
          onClose={() => setModalManualOpen(false)}
        />
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl text-white text-xs font-semibold shadow-lg ${
            toast.tipo === 'warn' ? 'bg-amber-600' : 'bg-slate-900'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SUBCOMPONENTES COMPACTOS, SELECTOR DE MONEDAS Y BUSCADOR INTELIGENTE DE INSUMOS
// ============================================================================
function CurrencySwitcherPills({ moneda = 'USD', onChange, dark = false }) {
  const opciones = [
    { id: 'USD', label: 'USD' },
    { id: 'URU', label: '$' },
    { id: 'UI', label: 'UI' },
    { id: 'ARS', label: '$ ARG' }
  ];
  return (
    <div
      className={`inline-flex items-center rounded-lg p-0.5 border text-[11px] font-bold ${
        dark ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'
      }`}
      title="Cambiar moneda activa (convierte precios unitarios y totales)"
    >
      {opciones.map((op) => {
        const activa = moneda === op.id;
        return (
          <button
            key={op.id}
            type="button"
            onClick={() => onChange(op.id)}
            className={`px-2.5 py-1 rounded-md transition ${
              activa
                ? 'bg-blue-600 text-white shadow-xs'
                : dark
                ? 'text-slate-300 hover:text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {op.label}
          </button>
        );
      })}
    </div>
  );
}

function SelectorInsumoInteligente({ insumoId, insumos = [], moneda = 'USD', factorMoneda = 1, onSelect }) {
  const seleccionado = useMemo(
    () => insumos.find((i) => i.id === insumoId) || null,
    [insumos, insumoId]
  );

  const [texto, setTexto] = useState(seleccionado ? seleccionado.nombre : '');
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    if (!insumoId) {
      setTexto('');
    } else if (seleccionado) {
      setTexto(seleccionado.nombre);
    }
  }, [insumoId, seleccionado]);

  const coincidencias = useMemo(() => {
    const q = normalizarTexto(texto);
    if (!q) return insumos.slice(0, 12);
    return insumos
      .filter((i) => normalizarTexto(`${i.codigo} ${i.nombre} ${i.familia}`).includes(q))
      .slice(0, 12);
  }, [insumos, texto]);

  return (
    <div className="relative">
      <div className="relative flex items-center">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
        <input
          type="text"
          value={texto}
          onFocus={() => setAbierto(true)}
          onBlur={() => setTimeout(() => setAbierto(false), 150)}
          onChange={(e) => {
            setTexto(e.target.value);
            setAbierto(true);
            if (!e.target.value.trim()) {
              onSelect('');
            }
          }}
          placeholder="Escribir para filtrar material o mano de obra..."
          className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium focus:border-indigo-500"
        />
        {texto && (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              setTexto('');
              onSelect('');
              setAbierto(true);
            }}
            className="absolute right-2 text-slate-400 hover:text-slate-700"
            title="Limpiar filtro"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {abierto && (
        <div className="absolute left-0 right-0 top-full mt-1 z-40 bg-white border border-slate-300 rounded-xl shadow-xl max-h-52 overflow-y-auto divide-y divide-slate-100">
          {coincidencias.length === 0 ? (
            <div className="px-3 py-2 text-xs text-slate-400">Sin coincidencias para "{texto}"</div>
          ) : (
            coincidencias.map((ins) => (
              <button
                key={ins.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(ins.id);
                  setTexto(ins.nombre);
                  setAbierto(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-indigo-50 flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-medium text-slate-800 truncate">{ins.nombre}</span>
                <span className="shrink-0 flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">
                    {ins.unidad}
                  </span>
                  <span className="text-slate-500 font-semibold">
                    {formatMoney((Number(ins.precioEfectivo) || 0) * factorMoneda, moneda, 2)}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function CompactKpiButton({ label, value, sub, highlight = false }) {
  return (
    <div
      className={`rounded-xl border px-3 py-2 transition ${
        highlight
          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
          : 'bg-white text-slate-900 border-slate-200'
      }`}
    >
      <div className={`text-[10px] font-bold uppercase tracking-wide ${highlight ? 'text-blue-100' : 'text-slate-500'}`}>
        {label}
      </div>
      <div className="text-sm sm:text-base font-extrabold leading-tight mt-0.5 truncate">{value}</div>
      <div className={`text-[10px] truncate ${highlight ? 'text-blue-100' : 'text-slate-400'}`}>{sub}</div>
    </div>
  );
}

function ModalVisorManual({ placaIdx, setPlacaIdx, onClose }) {
  const actual = MANUAL_PLACAS[placaIdx] || MANUAL_PLACAS[0];
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase text-blue-600">
            Guía Rápida ({placaIdx + 1}/{MANUAL_PLACAS.length})
          </span>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>
        <h3 className="text-lg font-bold text-slate-900">{actual.titulo}</h3>
        <p className="text-sm text-slate-600 leading-relaxed">{actual.texto}</p>
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={placaIdx === 0}
            onClick={() => setPlacaIdx((i) => Math.max(0, i - 1))}
            className="px-3 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-40 inline-flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Anterior</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (placaIdx < MANUAL_PLACAS.length - 1) setPlacaIdx((i) => i + 1);
              else onClose();
            }}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
          >
            <span>{placaIdx < MANUAL_PLACAS.length - 1 ? 'Siguiente' : 'Entendido'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function AuthPortalMinimalista({
  fbUser,
  registeredUsers,
  systemSettings,
  onRegisterLocalUser,
  onAbrirManual,
  onLoginSuccess
}) {
  const [pestanaAcceso, setPestanaAcceso] = useState('USUARIO');
  const [modoRegistro, setModoRegistro] = useState(false);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [claveAdmin, setClaveAdmin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [procesando, setProcesando] = useState(false);

  const claveMaestraActual = systemSettings?.claveMaestra || 'admin123';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setProcesando(true);

    try {
      if (pestanaAcceso === 'ADMIN') {
        if (claveAdmin.trim() !== claveMaestraActual) {
          setErrorMsg('Clave de administrador incorrecta.');
          setProcesando(false);
          return;
        }
        const mailAdm = (email || 'admin@estudio.com').trim().toLowerCase();
        const accId = 'acc_' + mailAdm.replace(/[^a-z0-9]/g, '_');
        const cuentaAdmin = {
          id: accId,
          nombre: nombre.trim() || 'Dirección / Administrador',
          email: mailAdm,
          isAdmin: true
        };
        if (db) {
          try {
            await setDoc(
              doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', accId),
              { ...cuentaAdmin, lastLoginAt: new Date().toISOString() },
              { merge: true }
            );
          } catch {}
        }
        onRegisterLocalUser?.(cuentaAdmin);
        onLoginSuccess(cuentaAdmin, true);
        return;
      }

      const mailLimpio = email.trim().toLowerCase();
      if (!mailLimpio || !password.trim()) {
        setErrorMsg('Completá email y contraseña.');
        return;
      }

      const accId = 'acc_' + mailLimpio.replace(/[^a-z0-9]/g, '_');
      const existente = registeredUsers.find((u) => u.id === accId || u.email === mailLimpio);

      if (modoRegistro) {
        const nuevaCuenta = {
          id: accId,
          nombre: nombre.trim() || mailLimpio.split('@')[0],
          email: mailLimpio,
          passwordHash: hashClaveSimple(password),
          createdAt: HOY_ISO
        };
        if (db) {
          try {
            await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', accId), nuevaCuenta);
          } catch {}
        }
        onRegisterLocalUser?.(nuevaCuenta);
        onLoginSuccess(nuevaCuenta, false);
      } else {
        if (!existente) {
          setErrorMsg('Cuenta no encontrada. Activá "¿Primera vez? Crear cuenta nueva".');
          return;
        }
        if (existente.passwordHash && existente.passwordHash !== hashClaveSimple(password)) {
          setErrorMsg('Contraseña incorrecta.');
          return;
        }
        onLoginSuccess(existente, false);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo procesar el ingreso.');
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-7 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-slate-900 text-base">Presupuestador de Obra</h1>
              <p className="text-xs text-slate-500">Cómputo, Rendimientos, LLSS e Impuestos</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onAbrirManual}
            className="text-xs text-blue-600 hover:underline font-medium"
          >
            Ver guía
          </button>
        </div>

        <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setPestanaAcceso('USUARIO');
              setErrorMsg('');
            }}
            className={`py-2 rounded-lg inline-flex items-center justify-center gap-1.5 ${
              pestanaAcceso === 'USUARIO' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Profesional</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPestanaAcceso('ADMIN');
              setErrorMsg('');
            }}
            className={`py-2 rounded-lg inline-flex items-center justify-center gap-1.5 ${
              pestanaAcceso === 'ADMIN' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>Administrador</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {(modoRegistro || pestanaAcceso === 'ADMIN') && (
            <input
              type="text"
              placeholder="Nombre o Estudio"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          )}
          <input
            type="email"
            placeholder="correo@estudio.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          {pestanaAcceso === 'USUARIO' ? (
            <input
              type="password"
              placeholder="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          ) : (
            <input
              type="password"
              placeholder="Clave maestra (ej: admin123)"
              value={claveAdmin}
              onChange={(e) => setClaveAdmin(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          )}

          {errorMsg && (
            <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={procesando}
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60"
          >
            {procesando
              ? 'Ingresando...'
              : pestanaAcceso === 'ADMIN'
              ? 'Entrar como Admin'
              : modoRegistro
              ? 'Crear cuenta'
              : 'Ingresar'}
          </button>
        </form>

        {pestanaAcceso === 'USUARIO' && (
          <button
            type="button"
            onClick={() => setModoRegistro((v) => !v)}
            className="w-full text-center text-xs text-slate-600 hover:text-slate-900"
          >
            {modoRegistro ? 'Ya tengo cuenta — Iniciar sesión' : '¿Primera vez? Crear cuenta nueva'}
          </button>
        )}

        <div className="text-[11px] text-slate-400 text-center">
          Sincronización: {fbUser?.uid ? 'Nube activa' : 'Local'}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PANEL ADMINISTRADOR CON PARSER INTELIGENTE DE SUB-RUBROS / MATERIALES CSV
// ============================================================================
function PanelAdministradorView({
  systemSettings,
  registeredUsers,
  masterCatalog,
  proposals = [],
  onApproveProposal,
  onKeepPrivateProposal,
  onUpdateSystemSettings,
  onSaveMasterCatalog
}) {
  const [clave, setClave] = useState(systemSettings.claveMaestra || 'admin123');
  const [filtroRendimientos, setFiltroRendimientos] = useState('');
  const [filtroMateriales, setFiltroMateriales] = useState('');
  const [csvResumen, setCsvResumen] = useState('');

  const [insumosEdit, setInsumosEdit] = useState(masterCatalog?.insumos || INITIAL_INSUMOS);
  const [recetasEdit, setRecetasEdit] = useState(masterCatalog?.recetas || INITIAL_RECETAS);

  useEffect(() => {
    setInsumosEdit(masterCatalog?.insumos || INITIAL_INSUMOS);
    setRecetasEdit(masterCatalog?.recetas || INITIAL_RECETAS);
  }, [masterCatalog]);

  const parsearLineasCsv = (texto) => {
    const lineas = String(texto || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lineas.length) return [];
    const sep = lineas[0].includes(';') ? ';' : lineas[0].includes('\t') ? '\t' : ',';
    return lineas.map((fila) => fila.split(sep).map((c) => c.replace(/^"|"$/g, '').trim()));
  };

  const importarArchivosListadosCsv = async (e) => {
    const archivos = Array.from(e.target.files || []);
    if (!archivos.length) return;

    let insumosMerge = [...insumosEdit];
    let recetasMerge = [...recetasEdit];
    let matCount = 0;
    let recCount = 0;

    for (const file of archivos) {
      const texto = await file.text();
      const filas = parsearLineasCsv(texto);
      if (!filas.length) continue;

      const nombreLower = file.name.toLowerCase();
      const esMateriales = nombreLower.includes('material') || nombreLower.includes('insum');

      const header = filas[0].map((h) => normalizarTexto(h));
      const tieneHeader = header.some((h) =>
        ['codigo', 'cod', 'nombre', 'insumo', 'rubro', 'subrubro', 'tarea', 'descripcion', 'unidad', 'precio', 'rendimiento'].some((k) =>
          h.includes(k)
        )
      );

      const idxCodigo = header.findIndex((h) => h === 'codigo' || h === 'cod' || h.includes('cod'));
      const idxRubroPadre = header.findIndex(
        (h) => (h.includes('rubro') && !h.includes('sub')) || h.includes('capitulo')
      );
      const idxSubrubro = header.findIndex(
        (h) => h.includes('subrubro') || h.includes('sub_rubro') || h.includes('sub rubro') || h.includes('tarea') || h.includes('descrip') || h.includes('item')
      );
      const idxNombreMat = header.findIndex((h) => h.includes('nombre') || h.includes('material') || h.includes('insumo') || h.includes('descrip'));
      const idxUnidad = header.findIndex((h) => h.includes('unid') || h === 'u' || h === 'und');
      const idxPrecio = header.findIndex((h) => h.includes('precio') || h.includes('costo') || h.includes('usd') || h.includes('valor'));
      const idxRend = header.findIndex((h) => h.includes('rend') || h.includes('hs') || h.includes('hora'));
      const idxFamilia = header.findIndex((h) => h.includes('fam') || h.includes('categ') || h.includes('grupo'));

      filas.forEach((cols, idx) => {
        if (idx === 0 && tieneHeader) return;
        const limpias = cols.map((c) => String(c || '').trim());
        if (limpias.every((c) => !c)) return;

        if (esMateriales) {
          const nombre =
            (idxNombreMat >= 0 ? limpias[idxNombreMat] : '') ||
            limpias.find((c) => c.length > 3 && !esUnidadConocida(c) && parseNumeroSeguro(c) === 0) ||
            '';
          if (!nombre) return;

          const unidadDetectada =
            (idxUnidad >= 0 && esUnidadConocida(limpias[idxUnidad]) ? limpias[idxUnidad] : '') ||
            limpias.find((c) => esUnidadConocida(c)) ||
            'u';
          const precio =
            idxPrecio >= 0
              ? parseNumeroSeguro(limpias[idxPrecio])
              : parseNumeroSeguro([...limpias].reverse().find((c) => parseNumeroSeguro(c) > 0));
          const codigo =
            (idxCodigo >= 0 ? limpias[idxCodigo] : '') || `MAT-${insumosMerge.length + 1}`;
          const familia =
            (idxFamilia >= 0 ? limpias[idxFamilia] : '') ||
            (normalizarTexto(unidadDetectada) === 'hs' ? 'Mano de Obra' : 'Materiales');

          insumosMerge.push({
            id: `ins-csv-${Date.now()}-${matCount}`,
            codigo,
            familia,
            nombre,
            unidad: unidadDetectada,
            precio,
            vigenciaDias: 60,
            actualizado: HOY_ISO,
            scope: 'GLOBAL'
          });
          matCount += 1;
        } else {
          const estadosIgnorar = new Set(['oficial', 'a para validar', 'para validar', 'pendiente', 'borrador']);

          let rubroPadre = idxRubroPadre >= 0 ? limpias[idxRubroPadre] : '';
          if (!rubroPadre) {
            rubroPadre = limpias.find((c) => /^\d{1,2}\s*[.-]/.test(c)) || '';
          }

          let unidad =
            idxUnidad >= 0 && esUnidadConocida(limpias[idxUnidad]) ? limpias[idxUnidad] : '';
          if (!unidad) {
            unidad = limpias.find((c) => esUnidadConocida(c)) || 'm²';
          }

          let subrubroNombre = idxSubrubro >= 0 ? limpias[idxSubrubro] : '';
          if (!subrubroNombre) {
            const candidatosTexto = limpias.filter(
              (c) =>
                c.length > 3 &&
                !estadosIgnorar.has(normalizarTexto(c)) &&
                !esUnidadConocida(c) &&
                c !== rubroPadre &&
                !/^-?\d+([.,]\d+)?$/.test(c)
            );
            subrubroNombre = candidatosTexto[candidatosTexto.length - 1] || '';
          }

          if (!subrubroNombre) return;

          const rendimientoHs =
            idxRend >= 0
              ? parseNumeroSeguro(limpias[idxRend])
              : parseNumeroSeguro(
                  limpias.find((c) => /^-?\d+([.,]\d+)?$/.test(c) && parseNumeroSeguro(c) > 0)
                );

          const precioBaseMat = idxPrecio >= 0 ? parseNumeroSeguro(limpias[idxPrecio]) : 0;

          let codigo = idxCodigo >= 0 ? limpias[idxCodigo] : '';
          if (!codigo || estadosIgnorar.has(normalizarTexto(codigo))) {
            codigo = `SUB-${recetasMerge.length + 1}`;
          }

          recetasMerge.push({
            id: `rec-csv-${Date.now()}-${recCount}`,
            codigo,
            rubroPadre: rubroPadre || inferirRubroPadre({ codigo, rubro: subrubroNombre }),
            rubro: subrubroNombre,
            unidad,
            rendimientoHs,
            precioBaseMat,
            scope: 'GLOBAL',
            insumos: []
          });
          recCount += 1;
        }
      });
    }

    setInsumosEdit(insumosMerge);
    setRecetasEdit(recetasMerge);
    await onSaveMasterCatalog({ insumos: insumosMerge, recetas: recetasMerge });
    setCsvResumen(`Importados ${recCount} sub-rubros y ${matCount} materiales correctamente.`);
    e.target.value = '';
  };

  const limpiarCatalogoEdit = async () => {
    setInsumosEdit([]);
    setRecetasEdit([]);
    await onSaveMasterCatalog({ insumos: [], recetas: [] });
    setCsvResumen('Catálogo maestro vaciado en la nube. Ya podés subir tus CSV limpios.');
  };

  const restaurarBaseDemo = async () => {
    setInsumosEdit(INITIAL_INSUMOS);
    setRecetasEdit(INITIAL_RECETAS);
    await onSaveMasterCatalog({ insumos: INITIAL_INSUMOS, recetas: INITIAL_RECETAS });
    setCsvResumen('Base estándar restaurada en la nube.');
  };

  const recetasFiltradas = useMemo(() => {
    const q = normalizarTexto(filtroRendimientos);
    if (!q) return recetasEdit;
    return recetasEdit.filter((r) =>
      normalizarTexto(`${r.codigo || ''} ${r.rubro || ''} ${r.rubroPadre || ''}`).includes(q)
    );
  }, [recetasEdit, filtroRendimientos]);

  const materialesFiltrados = useMemo(() => {
    const q = normalizarTexto(filtroMateriales);
    if (!q) return insumosEdit;
    return insumosEdit.filter((i) =>
      normalizarTexto(`${i.codigo || ''} ${i.familia || ''} ${i.nombre || ''}`).includes(q)
    );
  }, [insumosEdit, filtroMateriales]);

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-blue-600" />
            <span>Panel de Administración — Catálogo Maestro de Sub-rubros y Materiales</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Clientes registrados: {registeredUsers.length} · Sub-rubros globales: {recetasEdit.length} · Materiales/MO: {insumosEdit.length}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-36"
            placeholder="Clave maestra"
          />
          <button
            type="button"
            onClick={() => onUpdateSystemSettings({ claveMaestra: clave })}
            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
          >
            Guardar Clave
          </button>
          <button
            type="button"
            onClick={() => onSaveMasterCatalog({ insumos: insumosEdit, recetas: recetasEdit })}
            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
          >
            Publicar Catálogo ({recetasEdit.length} sub · {insumosEdit.length} mat)
          </button>
          <button
            type="button"
            onClick={restaurarBaseDemo}
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
          >
            Restaurar Base
          </button>
          <button
            type="button"
            onClick={limpiarCatalogoEdit}
            className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
          >
            Vaciar nube
          </button>
        </div>
      </div>

      {proposals.filter((p) => p.status === 'PENDIENTE').length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
          <h3 className="text-xs font-extrabold uppercase text-amber-900">
            Sub-rubros creados por clientes pendientes de aprobación global
          </h3>
          {proposals
            .filter((p) => p.status === 'PENDIENTE')
            .map((prop) => (
              <div
                key={prop.id}
                className="flex flex-wrap items-center justify-between gap-2 bg-white p-3 rounded-lg border text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">
                    {prop.receta?.rubro} ({prop.receta?.unidad}) — Rubro: {prop.receta?.rubroPadre}
                  </div>
                  <div className="text-slate-500">
                    Enviado por: {prop.ownerNombre} ({prop.ownerEmail})
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onApproveProposal(prop)}
                    className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                  >
                    Aprobar para todos
                  </button>
                  <button
                    type="button"
                    onClick={() => onKeepPrivateProposal(prop)}
                    className="px-3 py-1 rounded-lg border text-slate-600 font-semibold"
                  >
                    Dejar solo para el cliente
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <div className="font-bold text-slate-800">Importar CSV de Sub-rubros / Rendimientos y Materiales</div>
          <div className="text-slate-500">
            Subí archivos con "rendimientos" o "materiales" en el nombre: detecta automáticamente Rubro Padre, Sub-rubro, Unidad y Costo/Horas.
          </div>
          {csvResumen && <div className="text-emerald-700 font-semibold mt-1">{csvResumen}</div>}
        </div>
        <label className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
          <span>Subir archivos .CSV</span>
          <input type="file" accept=".csv,.txt" multiple onChange={importarArchivosListadosCsv} className="hidden" />
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="border rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800">1) Buscador de Sub-rubros / Rendimientos</h3>
            <button
              type="button"
              onClick={() =>
                setRecetasEdit((p) => [
                  {
                    id: 'rec-adm-' + Date.now(),
                    codigo: `SUB-${p.length + 1}`,
                    rubroPadre: '03. Mampostería y Cerramientos',
                    rubro: 'Nuevo sub-rubro',
                    unidad: 'm²',
                    rendimientoHs: 1,
                    scope: 'GLOBAL',
                    insumos: []
                  },
                  ...p
                ])
              }
              className="text-xs font-bold text-blue-600 hover:underline"
            >
              + Nuevo sub-rubro
            </button>
          </div>
          <input
            value={filtroRendimientos}
            onChange={(e) => setFiltroRendimientos(e.target.value)}
            placeholder="Filtrar sub-rubros (ej: revoque, muro, platea)..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="divide-y max-h-96 overflow-y-auto text-xs">
            {recetasFiltradas.map((r) => (
              <div key={r.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-semibold text-slate-400 truncate">
                    {r.rubroPadre || inferirRubroPadre(r)}
                  </div>
                  <div className="font-bold text-slate-800 truncate">
                    <span className="text-blue-600 mr-1.5">{r.codigo}</span>
                    <span>{r.rubro}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-500">
                    {r.rendimientoHs || 0} hs/{r.unidad || 'm²'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRecetasEdit((p) => p.filter((x) => x.id !== r.id))}
                    className="text-rose-600 hover:underline"
                  >
                    Quitar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800">2) Buscador de Materiales y Mano de Obra</h3>
            <button
              type="button"
              onClick={() =>
                setInsumosEdit((p) => [
                  {
                    id: 'ins-adm-' + Date.now(),
                    codigo: `MAT-${p.length + 1}`,
                    familia: 'Materiales',
                    nombre: 'Nuevo material',
                    unidad: 'u',
                    precio: 10,
                    vigenciaDias: 60,
                    actualizado: HOY_ISO,
                    scope: 'GLOBAL'
                  },
                  ...p
                ])
              }
              className="text-xs font-bold text-blue-600 hover:underline"
            >
              + Nuevo material
            </button>
          </div>
          <input
            value={filtroMateriales}
            onChange={(e) => setFiltroMateriales(e.target.value)}
            placeholder="Filtrar materiales (ej: cemento, ladrillo, oficial)..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="divide-y max-h-96 overflow-y-auto text-xs">
            {materialesFiltrados.map((m) => (
              <div key={m.id} className="py-2 flex items-center justify-between gap-2">
                <div className="font-semibold text-slate-800 truncate flex-1">{m.nombre}</div>
                <span className="text-slate-400 w-12 text-center">{m.unidad}</span>
                <input
                  type="number"
                  step="0.1"
                  value={m.precio}
                  onChange={(e) =>
                    setInsumosEdit((p) =>
                      p.map((x) => (x.id === m.id ? { ...x, precio: Number(e.target.value) || 0 } : x))
                    )
                  }
                  className="w-20 rounded border px-2 py-1 text-right"
                />
                <button
                  type="button"
                  onClick={() => setInsumosEdit((p) => p.filter((x) => x.id !== m.id))}
                  className="text-rose-600 hover:underline"
                >
                  Quitar
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
