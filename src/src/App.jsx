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
  getDocs,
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
  RotateCcw,
  Upload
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
  console.warn('Firebase operando en respaldo local:', err);
}

const appId =
  typeof __app_id !== 'undefined' && __app_id ? __app_id : 'presupuestador-de-obra';

const HOY_ISO = new Date().toISOString().slice(0, 10);

// ============================================================================
// RUBROS PRINCIPALES Y CATÁLOGO BASE AMPLIADO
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

const INITIAL_COMPANY_PROFILE = {
  empresaNombre: '',
  empresaRepresentante: '',
  empresaDireccion: '',
  empresaRut: '',
  empresaCorreo: '',
  empresaTelefono: '',
  empresaLogo: ''
};

const INITIAL_CONFIG = {
  codigo: 581,
  proyecto: 'VIVIENDA UNIFAMILIAR — ESTUDIO',
  comitente: 'Cliente Particular',
  domicilio: '',
  telefono: '',
  correo: '',
  empresaNombre: '',
  empresaRepresentante: '',
  empresaDireccion: '',
  empresaRut: '',
  empresaCorreo: '',
  empresaTelefono: '',
  fechaPresupuesto: HOY_ISO,
  fechaInicioObra: HOY_ISO,
  jornalesAlbaDia: 3,
  jornalesAlbaSemana: 15,
  tipoObra: 'CONTRATO', // 'CONTRATO' | 'ADMINISTRACION'
  rendimientoMoPct: 90,
  desperdicioMatPct: 5,
  llssPct: 71.8,
  ivaPct: 22,
  beneficioPct: 20,
  gastosGeneralesPct: 0,
  superficie: 120,
  moneda: 'USD', // 'USD' | 'URU' | 'UI' | 'ARS'
  tcUyu: 42.5,
  valorUiBrou: 6.18,
  tcArs: 1180,
  vigenciaDias: 60
};

const INITIAL_INSUMOS = [
  // Mano de Obra
  { id: 'ins-6', codigo: 'MO-01', familia: 'Mano de Obra', nombre: 'Oficial Albañil / Encofrador', unidad: 'hs', precio: 14.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-7', codigo: 'MO-02', familia: 'Mano de Obra', nombre: 'Peón / Ayudante Práctico de Obra', unidad: 'hs', precio: 9.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-15', codigo: 'MO-03', familia: 'Mano de Obra', nombre: 'Oficial Sanitario', unidad: 'hs', precio: 16.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-16', codigo: 'MO-04', familia: 'Mano de Obra', nombre: 'Oficial Electricista', unidad: 'hs', precio: 16.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-17', codigo: 'MO-05', familia: 'Mano de Obra', nombre: 'Oficial Pintor / Yesero', unidad: 'hs', precio: 14.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Aglomerantes y Hormigones
  { id: 'ins-1', codigo: 'MAT-01', familia: 'Hormigones', nombre: 'Cemento Portland x 25 kg', unidad: 'bolsa', precio: 6.4, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-2', codigo: 'MAT-02', familia: 'Hormigones', nombre: 'Hormigón Elaborado H21 puesto en obra', unidad: 'm³', precio: 142.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-18', codigo: 'MAT-03', familia: 'Hormigones', nombre: 'Hormigón Elaborado H25 estructural', unidad: 'm³', precio: 152.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-12', codigo: 'MAT-04', familia: 'Aglomerantes', nombre: 'Cal Hidratada x 25 kg', unidad: 'bolsa', precio: 6.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-19', codigo: 'MAT-05', familia: 'Aglomerantes', nombre: 'Cemento de Albañilería x 25 kg', unidad: 'bolsa', precio: 5.9, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Áridos
  { id: 'ins-10', codigo: 'MAT-06', familia: 'Áridos', nombre: 'Arena Sucia / Gruesa', unidad: 'm³', precio: 32.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-20', codigo: 'MAT-07', familia: 'Áridos', nombre: 'Arena Fina para terminación', unidad: 'm³', precio: 36.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-21', codigo: 'MAT-08', familia: 'Áridos', nombre: 'Pedregullo Lavado / Gravilla', unidad: 'm³', precio: 42.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-22', codigo: 'MAT-09', familia: 'Áridos', nombre: 'Balasto Compactable / Tosca', unidad: 'm³', precio: 24.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Aceros y Encofrados
  { id: 'ins-23', codigo: 'MAT-10', familia: 'Aceros', nombre: 'Hierro Tratado ADN 500 Ø 6 mm (12m)', unidad: 'barra', precio: 5.6, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-24', codigo: 'MAT-11', familia: 'Aceros', nombre: 'Hierro Tratado ADN 500 Ø 8 mm (12m)', unidad: 'barra', precio: 9.4, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-25', codigo: 'MAT-12', familia: 'Aceros', nombre: 'Hierro Tratado ADN 500 Ø 10 mm (12m)', unidad: 'barra', precio: 14.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-3', codigo: 'MAT-13', familia: 'Aceros', nombre: 'Hierro Tratado ADN 500 Ø 12 mm (12m)', unidad: 'barra', precio: 19.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-26', codigo: 'MAT-14', familia: 'Aceros', nombre: 'Malla Electrosoldada 15x15 Ø 4.2mm (2.4x6m)', unidad: 'paño', precio: 46.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-27', codigo: 'MAT-15', familia: 'Maderas', nombre: 'Tabla Pino Encofrado 1" x 6" x 3.30m', unidad: 'u', precio: 6.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-28', codigo: 'MAT-16', familia: 'Aceros', nombre: 'Alambre Recocido N°18 y Clavos', unidad: 'kg', precio: 3.4, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Mampostería
  { id: 'ins-4', codigo: 'MAT-17', familia: 'Mampostería', nombre: 'Ticholo / Ladrillo Cerámico Hueco 12x25x25', unidad: 'u', precio: 0.68, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-29', codigo: 'MAT-18', familia: 'Mampostería', nombre: 'Ticholo / Ladrillo Cerámico Hueco 18x25x25', unidad: 'u', precio: 0.92, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-8', codigo: 'MAT-19', familia: 'Mampostería', nombre: 'Ladrillo de Campo Común Macizo', unidad: 'u', precio: 0.44, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-9', codigo: 'MAT-20', familia: 'Mampostería', nombre: 'Bloque Hormigón Vibrado 19x19x39', unidad: 'u', precio: 1.85, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-30', codigo: 'MAT-21', familia: 'Mampostería', nombre: 'Bloque Hormigón Celular HCCA 15x20x60', unidad: 'u', precio: 4.9, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Aislaciones
  { id: 'ins-11', codigo: 'MAT-22', familia: 'Aislaciones', nombre: 'Hidrófugo Químico Inorgánico', unidad: 'lt', precio: 2.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-31', codigo: 'MAT-23', familia: 'Aislaciones', nombre: 'Membrana Asfáltica c/ Aluminio 4mm (rollo 10m²)', unidad: 'rollo', precio: 48.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-32', codigo: 'MAT-24', familia: 'Aislaciones', nombre: 'Film Polietileno Negro 200 micrones', unidad: 'm²', precio: 1.15, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-33', codigo: 'MAT-25', familia: 'Aislaciones', nombre: 'Poliestireno Expandido EPS Alta Densidad 3cm', unidad: 'm²', precio: 4.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Pisos, Revestimientos y Construcción en Seco
  { id: 'ins-5', codigo: 'MAT-26', familia: 'Terminaciones', nombre: 'Porcelanato Rectificado 60x60 1ra Calidad', unidad: 'm²', precio: 24.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-34', codigo: 'MAT-27', familia: 'Terminaciones', nombre: 'Cerámica Esmaltada 45x45 Tránsito Medio', unidad: 'm²', precio: 14.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-35', codigo: 'MAT-28', familia: 'Pegamentos', nombre: 'Adhesivo Cementicio Flexible Porcelanato x 25kg', unidad: 'bolsa', precio: 13.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-36', codigo: 'MAT-29', familia: 'Yesería', nombre: 'Placa de Yeso Estándar 12.5mm (1.20x2.40m)', unidad: 'placa', precio: 11.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-37', codigo: 'MAT-30', familia: 'Yesería', nombre: 'Perfilería Acero Galvanizado Montante/Solera 2.60m', unidad: 'perfil', precio: 4.9, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  // Aberturas, Sanitaria, Eléctrica y Pintura
  { id: 'ins-38', codigo: 'MAT-31', familia: 'Aberturas', nombre: 'Ventana Aluminio Serie 25 Anodizado c/ DVH', unidad: 'm²', precio: 195.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-39', codigo: 'MAT-32', familia: 'Aberturas', nombre: 'Puerta Interior Madera Marco y Hoja Completa', unidad: 'u', precio: 145.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-14', codigo: 'MAT-33', familia: 'Sanitaria', nombre: 'Cañería Termofusión PPR PN20 Ø 25mm', unidad: 'ml', precio: 3.9, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-40', codigo: 'MAT-34', familia: 'Sanitaria', nombre: 'Caño PVC Sanitario Aprobado Ø 110mm', unidad: 'ml', precio: 8.6, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-41', codigo: 'MAT-35', familia: 'Eléctrica', nombre: 'Kit Caño Corrugado + Conductores Cu 2.5mm² + Caja', unidad: 'puesto', precio: 22.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-13', codigo: 'MAT-36', familia: 'Pintura', nombre: 'Pintura Látex Acrílico Interior Lavable x 20L', unidad: 'balde', precio: 68.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-42', codigo: 'MAT-37', familia: 'Pintura', nombre: 'Pintura Impermeabilizante Exterior Frente x 20L', unidad: 'balde', precio: 86.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-43', codigo: 'MAT-38', familia: 'Pintura', nombre: 'Enduido Plástico Interior x 20kg + Fijador', unidad: 'balde', precio: 42.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' }
];

const INITIAL_RECETAS = [
  // 01. Implantación y Movimiento de Suelos
  { id: 'rec-101', codigo: 'IMP-01', rubroPadre: '01. Implantación y Movimiento de Suelos', rubro: 'Limpieza de terreno, replanteo y obrador inicial', unidad: 'm²', rendimientoHs: 0.35, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-27', cantidad: 0.15 }, { insumoId: 'ins-6', cantidad: 0.15 }, { insumoId: 'ins-7', cantidad: 0.2 }] },
  { id: 'rec-102', codigo: 'IMP-02', rubroPadre: '01. Implantación y Movimiento de Suelos', rubro: 'Excavación manual de zanjas y pozos de fundación', unidad: 'm³', rendimientoHs: 3.2, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-7', cantidad: 3.2 }] },
  { id: 'rec-103', codigo: 'IMP-03', rubroPadre: '01. Implantación y Movimiento de Suelos', rubro: 'Relleno y compactación con balasto / tosca en capas', unidad: 'm³', rendimientoHs: 1.4, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-22', cantidad: 1.25 }, { insumoId: 'ins-7', cantidad: 1.4 }] },
  // 02. Cimentaciones y Estructura HºAº
  { id: 'rec-1', codigo: 'EST-01', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Platea de fundación HºAº esp. 15 cm c/ malla y film', unidad: 'm²', rendimientoHs: 1.25, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-32', cantidad: 1.1 }, { insumoId: 'ins-2', cantidad: 0.16 }, { insumoId: 'ins-26', cantidad: 0.16 }, { insumoId: 'ins-25', cantidad: 0.35 }, { insumoId: 'ins-6', cantidad: 0.7 }, { insumoId: 'ins-7', cantidad: 0.55 }] },
  { id: 'rec-2', codigo: 'EST-02', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Patines y zapatas de fundación en HºAº H21', unidad: 'm³', rendimientoHs: 6.2, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-2', cantidad: 1.05 }, { insumoId: 'ins-3', cantidad: 5.5 }, { insumoId: 'ins-23', cantidad: 3.0 }, { insumoId: 'ins-28', cantidad: 0.8 }, { insumoId: 'ins-6', cantidad: 3.2 }, { insumoId: 'ins-7', cantidad: 3.0 }] },
  { id: 'rec-203', codigo: 'EST-03', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Vigas de fundación / riostras HºAº incl. encofrado', unidad: 'm³', rendimientoHs: 9.5, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-2', cantidad: 1.05 }, { insumoId: 'ins-3', cantidad: 7.0 }, { insumoId: 'ins-23', cantidad: 5.5 }, { insumoId: 'ins-27', cantidad: 4.5 }, { insumoId: 'ins-28', cantidad: 1.2 }, { insumoId: 'ins-6', cantidad: 5.5 }, { insumoId: 'ins-7', cantidad: 4.0 }] },
  { id: 'rec-204', codigo: 'EST-04', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Pilares y columnas HºAº H25 incl. encofrado y hierro', unidad: 'm³', rendimientoHs: 13.0, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-18', cantidad: 1.05 }, { insumoId: 'ins-3', cantidad: 9.0 }, { insumoId: 'ins-23', cantidad: 6.5 }, { insumoId: 'ins-27', cantidad: 7.5 }, { insumoId: 'ins-28', cantidad: 1.6 }, { insumoId: 'ins-6', cantidad: 7.5 }, { insumoId: 'ins-7', cantidad: 5.5 }] },
  { id: 'rec-205', codigo: 'EST-05', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Vigas superiores y carreras HºAº H25', unidad: 'm³', rendimientoHs: 12.0, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-18', cantidad: 1.05 }, { insumoId: 'ins-3', cantidad: 8.5 }, { insumoId: 'ins-24', cantidad: 4.0 }, { insumoId: 'ins-27', cantidad: 6.8 }, { insumoId: 'ins-6', cantidad: 7.0 }, { insumoId: 'ins-7', cantidad: 5.0 }] },
  { id: 'rec-206', codigo: 'EST-06', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Losa maciza de HºAº esp. 12 cm incl. apuntalamiento', unidad: 'm²', rendimientoHs: 2.35, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-18', cantidad: 0.13 }, { insumoId: 'ins-25', cantidad: 0.9 }, { insumoId: 'ins-24', cantidad: 0.8 }, { insumoId: 'ins-27', cantidad: 0.95 }, { insumoId: 'ins-6', cantidad: 1.35 }, { insumoId: 'ins-7', cantidad: 1.0 }] },
  // 03. Mampostería y Cerramientos
  { id: 'rec-3', codigo: 'MAMP-01', rubroPadre: '03. Mampostería y Cerramientos', rubro: 'Muro exterior ticholo / cerámico hueco 18 cm', unidad: 'm²', rendimientoHs: 1.75, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-29', cantidad: 16.5 }, { insumoId: 'ins-1', cantidad: 0.35 }, { insumoId: 'ins-12', cantidad: 0.3 }, { insumoId: 'ins-10', cantidad: 0.032 }, { insumoId: 'ins-6', cantidad: 1.0 }, { insumoId: 'ins-7', cantidad: 0.75 }] },
  { id: 'rec-4', codigo: 'MAMP-02', rubroPadre: '03. Mampostería y Cerramientos', rubro: 'Tabique interior ticholo / cerámico hueco 12 cm', unidad: 'm²', rendimientoHs: 1.4, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-4', cantidad: 16.5 }, { insumoId: 'ins-1', cantidad: 0.25 }, { insumoId: 'ins-12', cantidad: 0.22 }, { insumoId: 'ins-10', cantidad: 0.022 }, { insumoId: 'ins-6', cantidad: 0.8 }, { insumoId: 'ins-7', cantidad: 0.6 }] },
  { id: 'rec-5', codigo: 'MAMP-03', rubroPadre: '03. Mampostería y Cerramientos', rubro: 'Muro bloque de hormigón vibrado 19x19x39', unidad: 'm²', rendimientoHs: 1.95, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-9', cantidad: 13.0 }, { insumoId: 'ins-1', cantidad: 0.38 }, { insumoId: 'ins-10', cantidad: 0.03 }, { insumoId: 'ins-6', cantidad: 1.1 }, { insumoId: 'ins-7', cantidad: 0.85 }] },
  { id: 'rec-304', codigo: 'MAMP-04', rubroPadre: '03. Mampostería y Cerramientos', rubro: 'Muro ladrillo de campo visto 15 cm junta tomada', unidad: 'm²', rendimientoHs: 2.8, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-8', cantidad: 58.0 }, { insumoId: 'ins-1', cantidad: 0.45 }, { insumoId: 'ins-12', cantidad: 0.4 }, { insumoId: 'ins-10', cantidad: 0.04 }, { insumoId: 'ins-6', cantidad: 1.7 }, { insumoId: 'ins-7', cantidad: 1.1 }] },
  { id: 'rec-305', codigo: 'MAMP-05', rubroPadre: '03. Mampostería y Cerramientos', rubro: 'Muro térmico hormigón celular HCCA esp. 15 cm', unidad: 'm²', rendimientoHs: 1.25, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-30', cantidad: 8.6 }, { insumoId: 'ins-35', cantidad: 0.25 }, { insumoId: 'ins-6', cantidad: 0.75 }, { insumoId: 'ins-7', cantidad: 0.5 }] },
  { id: 'rec-306', codigo: 'MAMP-06', rubroPadre: '03. Mampostería y Cerramientos', rubro: 'Tabique divisorio placa de yeso doble cara est. 70mm', unidad: 'm²', rendimientoHs: 1.1, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-36', cantidad: 0.75 }, { insumoId: 'ins-37', cantidad: 1.15 }, { insumoId: 'ins-17', cantidad: 0.75 }, { insumoId: 'ins-7', cantidad: 0.35 }] },
  // 04. Impermeabilizaciones y Aislaciones
  { id: 'rec-401', codigo: 'AIS-01', rubroPadre: '04. Impermeabilizaciones y Aislaciones', rubro: 'Capa aisladora horizontal doble cajón hidrófugo + asfalto', unidad: 'ml', rendimientoHs: 0.65, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-1', cantidad: 0.18 }, { insumoId: 'ins-10', cantidad: 0.012 }, { insumoId: 'ins-11', cantidad: 0.25 }, { insumoId: 'ins-6', cantidad: 0.4 }, { insumoId: 'ins-7', cantidad: 0.25 }] },
  { id: 'rec-402', codigo: 'AIS-02', rubroPadre: '04. Impermeabilizaciones y Aislaciones', rubro: 'Impermeabilización azotea c/ membrana asfáltica 4mm', unidad: 'm²', rendimientoHs: 0.55, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-31', cantidad: 0.115 }, { insumoId: 'ins-6', cantidad: 0.35 }, { insumoId: 'ins-7', cantidad: 0.2 }] },
  { id: 'rec-403', codigo: 'AIS-03', rubroPadre: '04. Impermeabilizaciones y Aislaciones', rubro: 'Aislación térmica en cubierta EPS alta densidad 3cm', unidad: 'm²', rendimientoHs: 0.3, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-33', cantidad: 1.05 }, { insumoId: 'ins-6', cantidad: 0.15 }, { insumoId: 'ins-7', cantidad: 0.15 }] },
  // 05. Revoques
  { id: 'rec-6', codigo: 'REV-01', rubroPadre: '05. Revoques', rubro: 'Revoque exterior 3 capas (hidrófugo, grueso y fino)', unidad: 'm²', rendimientoHs: 1.55, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-1', cantidad: 0.32 }, { insumoId: 'ins-12', cantidad: 0.28 }, { insumoId: 'ins-10', cantidad: 0.025 }, { insumoId: 'ins-20', cantidad: 0.01 }, { insumoId: 'ins-11', cantidad: 0.35 }, { insumoId: 'ins-6', cantidad: 0.95 }, { insumoId: 'ins-7', cantidad: 0.6 }] },
  { id: 'rec-7', codigo: 'REV-02', rubroPadre: '05. Revoques', rubro: 'Revoque interior grueso y fino a la cal', unidad: 'm²', rendimientoHs: 1.15, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-1', cantidad: 0.16 }, { insumoId: 'ins-12', cantidad: 0.26 }, { insumoId: 'ins-10', cantidad: 0.02 }, { insumoId: 'ins-20', cantidad: 0.008 }, { insumoId: 'ins-6', cantidad: 0.7 }, { insumoId: 'ins-7', cantidad: 0.45 }] },
  { id: 'rec-503', codigo: 'REV-03', rubroPadre: '05. Revoques', rubro: 'Revoque grueso bajo revestimiento cerámico', unidad: 'm²', rendimientoHs: 0.85, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-19', cantidad: 0.24 }, { insumoId: 'ins-10', cantidad: 0.02 }, { insumoId: 'ins-6', cantidad: 0.5 }, { insumoId: 'ins-7', cantidad: 0.35 }] },
  // 06. Contrapisos y Carpetas
  { id: 'rec-601', codigo: 'CON-01', rubroPadre: '06. Contrapisos y Carpetas', rubro: 'Contrapiso Hº pobre sobre terreno natural esp. 10 cm', unidad: 'm²', rendimientoHs: 0.95, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-1', cantidad: 0.45 }, { insumoId: 'ins-10', cantidad: 0.06 }, { insumoId: 'ins-21', cantidad: 0.07 }, { insumoId: 'ins-6', cantidad: 0.45 }, { insumoId: 'ins-7', cantidad: 0.5 }] },
  { id: 'rec-602', codigo: 'CON-02', rubroPadre: '06. Contrapisos y Carpetas', rubro: 'Carpeta de nivelación arena y portland esp. 3 cm', unidad: 'm²', rendimientoHs: 0.75, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-1', cantidad: 0.38 }, { insumoId: 'ins-10', cantidad: 0.035 }, { insumoId: 'ins-6', cantidad: 0.45 }, { insumoId: 'ins-7', cantidad: 0.3 }] },
  // 07. Pisos y Revestimientos
  { id: 'rec-8', codigo: 'PIS-01', rubroPadre: '07. Pisos y Revestimientos', rubro: 'Piso porcelanato 60x60 rectificado incl. adhesivo', unidad: 'm²', rendimientoHs: 1.2, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-5', cantidad: 1.08 }, { insumoId: 'ins-35', cantidad: 0.24 }, { insumoId: 'ins-6', cantidad: 0.75 }, { insumoId: 'ins-7', cantidad: 0.45 }] },
  { id: 'rec-702', codigo: 'PIS-02', rubroPadre: '07. Pisos y Revestimientos', rubro: 'Piso cerámico esmaltado 45x45 incl. adhesivo', unidad: 'm²', rendimientoHs: 1.0, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-34', cantidad: 1.07 }, { insumoId: 'ins-35', cantidad: 0.2 }, { insumoId: 'ins-6', cantidad: 0.6 }, { insumoId: 'ins-7', cantidad: 0.4 }] },
  { id: 'rec-703', codigo: 'PIS-03', rubroPadre: '07. Pisos y Revestimientos', rubro: 'Revestimiento porcelanato en baños y cocina', unidad: 'm²', rendimientoHs: 1.45, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-5', cantidad: 1.1 }, { insumoId: 'ins-35', cantidad: 0.26 }, { insumoId: 'ins-6', cantidad: 0.95 }, { insumoId: 'ins-7', cantidad: 0.5 }] },
  { id: 'rec-704', codigo: 'PIS-04', rubroPadre: '07. Pisos y Revestimientos', rubro: 'Zócalo porcelanato h=8 cm colocado', unidad: 'ml', rendimientoHs: 0.35, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-5', cantidad: 0.11 }, { insumoId: 'ins-35', cantidad: 0.05 }, { insumoId: 'ins-6', cantidad: 0.25 }, { insumoId: 'ins-7', cantidad: 0.1 }] },
  // 08. Cielorrasos
  { id: 'rec-801', codigo: 'CIE-01', rubroPadre: '08. Cielorrasos', rubro: 'Cielorraso suspendido placa de yeso junta tomada', unidad: 'm²', rendimientoHs: 1.05, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-36', cantidad: 0.38 }, { insumoId: 'ins-37', cantidad: 0.95 }, { insumoId: 'ins-17', cantidad: 0.7 }, { insumoId: 'ins-7', cantidad: 0.35 }] },
  { id: 'rec-802', codigo: 'CIE-02', rubroPadre: '08. Cielorrasos', rubro: 'Revoque cielorraso aplicado bajo losa HºAº', unidad: 'm²', rendimientoHs: 1.4, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-1', cantidad: 0.15 }, { insumoId: 'ins-12', cantidad: 0.22 }, { insumoId: 'ins-20', cantidad: 0.018 }, { insumoId: 'ins-6', cantidad: 0.9 }, { insumoId: 'ins-7', cantidad: 0.5 }] },
  // 09. Carpinterías y Aberturas
  { id: 'rec-901', codigo: 'CAR-01', rubroPadre: '09. Carpinterías y Aberturas', rubro: 'Provisión y amure aberturas aluminio Serie 25 DVH', unidad: 'm²', rendimientoHs: 1.5, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-38', cantidad: 1.0 }, { insumoId: 'ins-1', cantidad: 0.15 }, { insumoId: 'ins-6', cantidad: 1.0 }, { insumoId: 'ins-7', cantidad: 0.5 }] },
  { id: 'rec-902', codigo: 'CAR-02', rubroPadre: '09. Carpinterías y Aberturas', rubro: 'Provisión y colocación puerta interior madera completa', unidad: 'u', rendimientoHs: 2.5, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-39', cantidad: 1.0 }, { insumoId: 'ins-6', cantidad: 1.7 }, { insumoId: 'ins-7', cantidad: 0.8 }] },
  // 10. Instalación Sanitaria
  { id: 'rec-9', codigo: 'SAN-01', rubroPadre: '10. Instalación Sanitaria', rubro: 'Distribución agua fría y caliente en termofusión', unidad: 'ml', rendimientoHs: 0.75, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-14', cantidad: 1.15 }, { insumoId: 'ins-15', cantidad: 0.5 }, { insumoId: 'ins-7', cantidad: 0.25 }] },
  { id: 'rec-1002', codigo: 'SAN-02', rubroPadre: '10. Instalación Sanitaria', rubro: 'Desagües primarios y secundarios PVC Ø 110 / 63mm', unidad: 'ml', rendimientoHs: 0.9, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-40', cantidad: 1.1 }, { insumoId: 'ins-15', cantidad: 0.55 }, { insumoId: 'ins-7', cantidad: 0.35 }] },
  // 11. Instalación Eléctrica
  { id: 'rec-1101', codigo: 'ELE-01', rubroPadre: '11. Instalación Eléctrica', rubro: 'Puesto eléctrico completo (cañería, caja, cableado y módulo)', unidad: 'u', rendimientoHs: 1.6, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-41', cantidad: 1.0 }, { insumoId: 'ins-16', cantidad: 1.1 }, { insumoId: 'ins-7', cantidad: 0.5 }] },
  // 12. Pintura
  { id: 'rec-10', codigo: 'PINT-01', rubroPadre: '12. Pintura', rubro: 'Pintura látex acrílico interior 2 manos c/ enduido parcial', unidad: 'm²', rendimientoHs: 0.5, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-43', cantidad: 0.015 }, { insumoId: 'ins-13', cantidad: 0.018 }, { insumoId: 'ins-17', cantidad: 0.38 }, { insumoId: 'ins-7', cantidad: 0.12 }] },
  { id: 'rec-1202', codigo: 'PINT-02', rubroPadre: '12. Pintura', rubro: 'Pintura impermeabilizante exterior en fachadas (3 manos)', unidad: 'm²', rendimientoHs: 0.55, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-42', cantidad: 0.022 }, { insumoId: 'ins-17', cantidad: 0.4 }, { insumoId: 'ins-7', cantidad: 0.15 }] }
];

const INITIAL_SETTINGS = {
  brandName: 'Estudio Presupuestador Pro',
  trialDays: 30,
  claveMaestra: 'admin123',
  paywallEnabled: false,
  updatedAt: HOY_ISO
};

const MANUAL_PLACAS = [
  { titulo: '1. Logo Fijo y Perfil de Empresa', texto: 'Hacé clic arriba a la izquierda en "Subir logo" para guardar el logo de tu empresa para siempre en tu cuenta. En la pestaña Obra completá Nombre, Representante firmante, RUT, Dirección, Correo y Teléfono: quedan por defecto para todos tus presupuestos.' },
  { titulo: '2. Monedas (USD | $ | UI | $ ARG)', texto: 'Cambiá de moneda en vivo desde la barra superior, Insumos o Recetas. Cada obra conserva su Fecha Fija y sus tipos de cambio congelados.' },
  { titulo: '3. Calculadora Rápida y Unificación Automática', texto: 'Los casilleros de la calculadora no tienen flechas, aceptan tanto punto como coma decimal y te indican en qué unidad ingresar las medidas. Si cargás dos veces el mismo sub-rubro, se unifican solos guardando sus referencias.' },
  { titulo: '4. Cronograma Gantt con Jornales y Cuadrillas (A / S / E)', texto: 'El Gantt calcula automáticamente los jornales desde la Mano de Obra de cada ítem. Asigná gremio (A Albañilería, S Sanitaria, E Eléctrica), cuadrilla (jornales/día) y semana de inicio: arriba verás las 3 filas con la gente por día de cada gremio en cada semana.' },
  { titulo: '5. Impresión Minimalista Bicromática', texto: 'Al tocar Imprimir se genera una hoja sobria y bicromática con tu logo, datos de empresa y cliente, un solo renglón limpio por ítem con columna LLSS (sin códigos ni recuadros) y la firma del representante al pie.' }
];

// ============================================================================
// UTILIDADES DE NÚMEROS (PUNTO Y COMA), MONEDAS, UNIFICACIÓN Y GREMIOS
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

function normalizarTexto(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function parseNumeroSeguro(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const s = String(raw ?? '').trim();
  if (!s) return 0;
  const soloNum = s.replace(/[^0-9,.-]/g, '');
  if (!soloNum || soloNum === '-' || soloNum === '.' || soloNum === ',') return 0;
  if (soloNum.includes(',') && soloNum.includes('.')) {
    if (soloNum.lastIndexOf(',') > soloNum.lastIndexOf('.')) {
      return Number(soloNum.replace(/\./g, '').replace(',', '.')) || 0;
    }
    return Number(soloNum.replace(/,/g, '')) || 0;
  }
  return Number(soloNum.replace(',', '.')) || 0;
}

function limpiarTextoDecimalInput(raw) {
  return String(raw ?? '').replace(/[^0-9.,-]/g, '');
}

function obtenerFactorMoneda(cfg) {
  const moneda = cfg?.moneda === 'ARS' ? 'USD' : cfg?.moneda || 'USD';
  const tcUyu = parseNumeroSeguro(cfg?.tcUyu) || 42.5;
  const valorUi = parseNumeroSeguro(cfg?.valorUiBrou) || 6.18;

  if (moneda === 'URU') return tcUyu;
  if (moneda === 'UI') return valorUi > 0 ? tcUyu / valorUi : tcUyu / 6.18;
  return 1;
}

function simboloMoneda(moneda = 'USD') {
  if (moneda === 'URU') return '$';
  if (moneda === 'UI') return 'UI';
  if (moneda === 'ARS') return '$ ARG';
  return 'US$';
}

function etiquetaMonedaCompleta(moneda = 'USD') {
  if (moneda === 'URU') return 'Pesos Uruguayos ($)';
  if (moneda === 'UI') return 'Unidades Indexadas (UI)';
  if (moneda === 'ARS') return 'Pesos Argentinos ($ ARG)';
  return 'Dólares Estadounidenses (USD)';
}

function formatMoney(valUsd, cfgOrMoneda = 'USD', decimals = 0) {
  const isObj = typeof cfgOrMoneda === 'object' && cfgOrMoneda !== null;
  const moneda = isObj ? cfgOrMoneda.moneda || 'USD' : cfgOrMoneda;
  const factor = isObj ? obtenerFactorMoneda(cfgOrMoneda) : 1;
  const num = (Number(valUsd) || 0) * factor;
  const sym = simboloMoneda(moneda);
  return `${sym} ${num.toLocaleString('es-UY', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })}`;
}

function tipoDimensionUnidad(unidad) {
  const u = normalizarTexto(unidad || 'm²');
  if (u === 'm3' || u === 'm³' || u.includes('m3') || u.includes('m³')) return 'M3';
  if (u === 'm2' || u === 'm²' || u.includes('m2') || u.includes('m²')) return 'M2';
  if (u === 'ml' || u === 'm' || u.startsWith('metro')) return 'ML';
  return 'U';
}

function guiaMedidaPorUnidad(unidad) {
  const tipo = tipoDimensionUnidad(unidad);
  const uTxt = unidad || 'u';
  if (tipo === 'M3') {
    return {
      instruccion: `Unidad del rubro: ${uTxt} — Ingresar Largo, Ancho y Alto en metros (m). Podés usar punto o coma para decimales.`,
      medidaLabel: 'm'
    };
  }
  if (tipo === 'M2') {
    return {
      instruccion: `Unidad del rubro: ${uTxt} — Ingresar Largo y Ancho en metros (m). Podés usar punto o coma para decimales.`,
      medidaLabel: 'm'
    };
  }
  if (tipo === 'ML') {
    return {
      instruccion: `Unidad del rubro: ${uTxt} — Ingresar Largo en metros lineales (m). Podés usar punto o coma para decimales.`,
      medidaLabel: 'm'
    };
  }
  return {
    instruccion: `Unidad del rubro: ${uTxt} — Ingresar cantidad directa en "${uTxt}". Podés usar punto o coma para decimales.`,
    medidaLabel: uTxt
  };
}

function calcularMetrajeReferencia(fila, unidad) {
  const tipo = tipoDimensionUnidad(unidad);
  const cant = parseNumeroSeguro(fila.veces ?? 1) || 0;
  const largo = parseNumeroSeguro(fila.largo);
  const ancho = parseNumeroSeguro(fila.ancho);
  const alto = parseNumeroSeguro(fila.alto);

  if (tipo === 'M3') return Number((cant * largo * ancho * alto).toFixed(2));
  if (tipo === 'M2') return Number((cant * largo * ancho).toFixed(2));
  if (tipo === 'ML') return Number((cant * largo).toFixed(2));
  return Number(cant.toFixed(2));
}

function obtenerReferenciasNormalizadasSubrubro(sr, etiquetaBase = 'Carga directa') {
  const cantActual = parseNumeroSeguro(sr?.cantidad);
  const unidad = sr?.unidad || 'm²';
  const tipo = tipoDimensionUnidad(unidad);
  const existentes = Array.isArray(sr?.referenciasCalc)
    ? sr.referenciasCalc.map((r, idx) => ({
        ...r,
        id: r.id || `ref-${sr?.id || Date.now()}-${idx}`
      }))
    : [];

  if (existentes.length === 0) {
    return [
      {
        id: `ref-auto-${sr?.id || Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        referencia: sr?.nombre ? `${sr.nombre} (${etiquetaBase})` : etiquetaBase,
        veces: tipo === 'U' ? String(cantActual) : '1',
        largo: tipo === 'U' ? '1' : String(cantActual),
        ancho: '1',
        alto: '1'
      }
    ];
  }

  const sumaRefs = existentes.reduce((acc, r) => acc + calcularMetrajeReferencia(r, unidad), 0);
  const diferencia = Number((cantActual - sumaRefs).toFixed(2));
  if (diferencia > 0.02) {
    return [
      ...existentes,
      {
        id: `ref-ajuste-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        referencia: `Ajuste manual (${etiquetaBase})`,
        veces: tipo === 'U' ? String(diferencia) : '1',
        largo: tipo === 'U' ? '1' : String(diferencia),
        ancho: '1',
        alto: '1'
      }
    ];
  }

  return existentes;
}

function sonMismoSubrubro(a, b) {
  if (!a || !b) return false;
  if (a.recetaId && b.recetaId && a.recetaId === b.recetaId) return true;
  const codA = normalizarTexto(a.codigo || '');
  const codB = normalizarTexto(b.codigo || '');
  const esCodigoGenerico = (c) =>
    !c || c === 'sub' || c === 'sub-new' || c === 'sub-priv' || /^sub-\d+$/.test(c);
  if (!esCodigoGenerico(codA) && codA === codB) return true;
  const padA = normalizarTexto(a.rubroPadre || '');
  const padB = normalizarTexto(b.rubroPadre || '');
  const nomA = normalizarTexto(a.nombre || '');
  const nomB = normalizarTexto(b.nombre || '');
  return Boolean(nomA && nomA === nomB && padA === padB);
}

function unificarSubrubrosDuplicados(lista = []) {
  const resultado = [];
  let unificados = 0;

  (Array.isArray(lista) ? lista : []).forEach((item) => {
    if (!item) return;
    const idxExistente = resultado.findIndex((existente) => sonMismoSubrubro(existente, item));

    if (idxExistente === -1) {
      resultado.push({ ...item });
      return;
    }

    unificados += 1;
    const base = resultado[idxExistente];
    const refsBase = obtenerReferenciasNormalizadasSubrubro(base, 'Carga 1');
    const refsNuevas = obtenerReferenciasNormalizadasSubrubro(
      item,
      `Carga ${refsBase.length + 1}`
    ).map((r, i) => ({
      ...r,
      id: `${r.id || 'ref'}-u${Date.now()}-${i}`
    }));

    const cantidadUnificada = Number(
      (parseNumeroSeguro(base.cantidad) + parseNumeroSeguro(item.cantidad)).toFixed(2)
    );

    resultado[idxExistente] = {
      ...base,
      cantidad: cantidadUnificada,
      precioManualUsd: item.precioManualUsd ?? base.precioManualUsd ?? null,
      precioUnitario: parseNumeroSeguro(item.precioUnitario) || parseNumeroSeguro(base.precioUnitario) || 0,
      referenciasCalc: [...refsBase, ...refsNuevas]
    };
  });

  return { lista: resultado, unificados };
}

function inferirRubroPadre(receta) {
  if (receta?.rubroPadre && String(receta.rubroPadre).trim()) {
    return String(receta.rubroPadre).trim();
  }
  const txt = normalizarTexto(`${receta?.codigo || ''} ${receta?.rubro || ''}`);
  if (txt.includes('excav') || txt.includes('suelo') || txt.includes('implant') || txt.includes('limpieza') || txt.includes('balasto'))
    return '01. Implantación y Movimiento de Suelos';
  if (txt.includes('platea') || txt.includes('patin') || txt.includes('viga') || txt.includes('pilar') || txt.includes('losa') || txt.includes('hormigon') || txt.includes('est-'))
    return '02. Cimentaciones y Estructura HºAº';
  if (txt.includes('muro') || txt.includes('tabique') || txt.includes('ladrillo') || txt.includes('ticholo') || txt.includes('bloque') || txt.includes('mamp'))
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
  if (txt.includes('electr') || txt.includes('tablero') || txt.includes('cable') || txt.includes('puesto'))
    return '11. Instalación Eléctrica';
  if (txt.includes('pint') || txt.includes('enduido'))
    return '12. Pintura';
  return '13. Equipamiento y Exteriores';
}

function inferirGremioPorRubro(rubroPadre = '', nombreSub = '') {
  const txt = normalizarTexto(`${rubroPadre} ${nombreSub}`);
  if (txt.includes('sanit') || txt.includes('agua') || txt.includes('desague') || txt.includes('termofus')) {
    return 'S';
  }
  if (txt.includes('electr') || txt.includes('tablero') || txt.includes('cable') || txt.includes('iluminac')) {
    return 'E';
  }
  return 'A';
}

function esInsumoManoDeObra(ins) {
  if (!ins) return false;
  const fam = normalizarTexto(ins.familia || '');
  const uni = normalizarTexto(ins.unidad || '');
  const cod = normalizarTexto(ins.codigo || '');
  return (
    fam.includes('mano de obra') ||
    uni === 'hs' ||
    uni === 'h' ||
    uni === 'jornal' ||
    cod.startsWith('mo-')
  );
}

// Orden de familias para Lista de Materiales (sin títulos pero ordenados):
// 1: Barraca, 2: Electricidad, 3: Sanitaria, 4: Materiales secos, 5: Materiales húmedos, 6: Materiales a granel, 7: Hierro
function ordenFamiliaMaterial(ins) {
  const txt = normalizarTexto(`${ins?.familia || ''} ${ins?.nombre || ''}`);
  if (txt.includes('electr') || txt.includes('cable') || txt.includes('corrugado') || txt.includes('tablero')) {
    return 2; // Electricidad
  }
  if (txt.includes('sanit') || txt.includes('termofus') || txt.includes('pvc') || txt.includes('desague')) {
    return 3; // Sanitaria
  }
  if (txt.includes('yes') || txt.includes('placa') || txt.includes('perfil') || txt.includes('montante') || txt.includes('solera') || txt.includes('seco')) {
    return 4; // Materiales secos
  }
  if (txt.includes('arido') || txt.includes('arena') || txt.includes('pedregullo') || txt.includes('gravilla') || txt.includes('balasto') || txt.includes('tosca') || txt.includes('granel')) {
    return 6; // Materiales a granel
  }
  if (txt.includes('acero') || txt.includes('hierro') || txt.includes('malla') || txt.includes('alambre') || txt.includes('adn')) {
    return 7; // Hierro
  }
  if (
    txt.includes('hormigon') ||
    txt.includes('cemento') ||
    txt.includes('portland') ||
    txt.includes('cal ') ||
    txt.includes('aglomer') ||
    txt.includes('hidrofug') ||
    txt.includes('membrana') ||
    txt.includes('aisla') ||
    txt.includes('adhesivo') ||
    txt.includes('pegamento') ||
    txt.includes('pintura') ||
    txt.includes('latex') ||
    txt.includes('enduido') ||
    txt.includes('humedo')
  ) {
    return 5; // Materiales húmedos
  }
  return 1; // Barraca (mampostería, maderas, aberturas, pisos, revestimientos, general)
}

function sumarDiasIso(fechaBaseIso, diasASumar) {
  const base = fechaBaseIso && /^\d{4}-\d{2}-\d{2}$/.test(fechaBaseIso) ? fechaBaseIso : HOY_ISO;
  const [y, m, d] = base.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + (Number(diasASumar) || 0));
  return dt.toISOString().slice(0, 10);
}

function formatearFechaCorta(fechaIso) {
  if (!fechaIso || !/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) return fechaIso || '—';
  const [y, m, d] = fechaIso.split('-');
  return `${d}/${m}/${y}`;
}

function comprimirImagenLogo(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 320;
        const maxH = 140;
        let w = img.width;
        let h = img.height;
        const ratio = Math.min(maxW / w, maxH / h, 1);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png', 0.9));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const UNIDADES_VALIDAS_SET = new Set([
  'm2', 'm²', 'm3', 'm³', 'ml', 'm', 'u', 'un', 'und', 'unid', 'unidad',
  'gl', 'glob', 'global', 'kg', 'g', 't', 'tn', 'bolsa', 'bls', 'l', 'lt',
  'lts', 'hs', 'h', 'hr', 'hrs', 'jornal', 'j', 'pza', 'barra', 'balde',
  'rollo', 'placa', 'paño', 'perfil', 'puesto'
]);

function esUnidadConocida(val) {
  const limpio = normalizarTexto(val).replace(/\./g, '');
  return UNIDADES_VALIDAS_SET.has(limpio);
}

// ============================================================================
// COMPONENTE INPUT DECIMAL SIN FLECHAS (ACEPTA PUNTO Y COMA)
// ============================================================================
function DecimalTextInput({ value, onValueChange, className = '', placeholder = '', title = '' }) {
  const [texto, setTexto] = useState(() => (value === undefined || value === null ? '' : String(value)));
  const editandoRef = useRef(false);

  useEffect(() => {
    if (!editandoRef.current) {
      setTexto(value === undefined || value === null ? '' : String(value));
    }
  }, [value]);

  return (
    <input
      type="text"
      inputMode="decimal"
      value={texto}
      title={title}
      placeholder={placeholder}
      onFocus={() => {
        editandoRef.current = true;
      }}
      onChange={(e) => {
        const limpio = limpiarTextoDecimalInput(e.target.value);
        setTexto(limpio);
        onValueChange(parseNumeroSeguro(limpio), limpio);
      }}
      onBlur={() => {
        editandoRef.current = false;
        const num = parseNumeroSeguro(texto);
        setTexto(String(num));
        onValueChange(num, String(num));
      }}
      className={className}
    />
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL APP
// ============================================================================
export default function App() {
  const [fbUser, setFbUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [currentAccount, setCurrentAccount] = useState(null);
  const [companyProfile, setCompanyProfile] = useState(INITIAL_COMPANY_PROFILE);
  const [isAdminSession, setIsAdminSession] = useState(false);
  // 0: Presupuesto, 2: Insumos, 3: Recetas, 4: Gantt, 5: Admin, 6: Obra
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
  const [precioSeleccionadoDisplay, setPrecioSeleccionadoDisplay] = useState(0);

  // Calculadora MODAL EN EL MEDIO DE LA PANTALLA (sin flechas, punto y coma)
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcContext, setCalcContext] = useState(null);
  const [calcRefs, setCalcRefs] = useState([
    { id: 'ref-1', referencia: 'Ref 1', veces: '1', largo: '1', ancho: '1', alto: '0.2' }
  ]);

  // Formulario de Nuevo Sub-rubro
  const [nuevoSubOpen, setNuevoSubOpen] = useState(false);
  const [filtroRubroPadreInput, setFiltroRubroPadreInput] = useState('03. Mampostería y Cerramientos');
  const [nuevoSubForm, setNuevoSubForm] = useState({
    codigo: 'SUB-01',
    nombre: '',
    rubroPadre: '03. Mampostería y Cerramientos',
    unidad: 'm²',
    cantidadRubro: 10,
    modoCarga: 'UNIDAD',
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

  // Insumos y Recetas
  const [monedaInsumos, setMonedaInsumos] = useState('USD'); // 'USD' | 'URU'
  const [mostrarTodosInsumos, setMostrarTodosInsumos] = useState(false);
  const [filtroRecetasCliente, setFiltroRecetasCliente] = useState('');
  const [recetaClienteEditId, setRecetaClienteEditId] = useState(null);
  const [recetaClienteDraft, setRecetaClienteDraft] = useState(null);
  const [filtrosInsumoReceta, setFiltrosInsumoReceta] = useState({});
  const [lineaInsumoFocoIdx, setLineaInsumoFocoIdx] = useState(null);

  // Doble clic para renombrar insumos + validación de recetas pendientes + modos de impresión
  const [printMode, setPrintMode] = useState('PRESUPUESTO'); // 'PRESUPUESTO' | 'GANTT' | 'MATERIALES' | 'RECETAS'
  const [editingInsumoId, setEditingInsumoId] = useState(null);
  const [editingInsumoNombre, setEditingInsumoNombre] = useState('');
  const [propuestaEditId, setPropuestaEditId] = useState(null);
  const [propuestaRecetaDraft, setPropuestaRecetaDraft] = useState(null);

  // Modales
  const [modalMisObrasOpen, setModalMisObrasOpen] = useState(false);
  const [modalManualOpen, setModalManualOpen] = useState(false);
  const [placaManualIdx, setPlacaManualIdx] = useState(0);
  const [toast, setToast] = useState(null);

  const hidratandoObraRef = useRef(false);
  const saveTimerRef = useRef(null);
  const profileSaveTimerRef = useRef(null);
  const logoInputRef = useRef(null);

  const mostrarToast = (msg, tipo = 'ok') => {
    setToast({ msg, tipo });
    setTimeout(() => setToast(null), 3400);
  };

  const coleccionObrasCuenta = useMemo(() => {
    if (!currentAccount?.id) return null;
    const safeId = String(currentAccount.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    return `works_${safeId}`;
  }, [currentAccount]);

  const storageKeyPerfilCuenta = (accId) => `presu_company_profile_${accId}`;

  // Cargar perfil persistente de empresa (logo y datos por defecto) al iniciar sesión
  useEffect(() => {
    if (!currentAccount?.id) {
      setCompanyProfile(INITIAL_COMPANY_PROFILE);
      return;
    }

    let localProf = {};
    try {
      const raw = localStorage.getItem(storageKeyPerfilCuenta(currentAccount.id));
      if (raw) localProf = JSON.parse(raw) || {};
    } catch {}

    const remoteUserDoc = registeredUsers.find((u) => u.id === currentAccount.id) || {};
    const remoteProf = remoteUserDoc.companyProfile || {};

    const combinado = {
      empresaNombre:
        remoteProf.empresaNombre || localProf.empresaNombre || currentAccount.nombre || '',
      empresaRepresentante:
        remoteProf.empresaRepresentante || localProf.empresaRepresentante || currentAccount.nombre || '',
      empresaDireccion: remoteProf.empresaDireccion || localProf.empresaDireccion || '',
      empresaRut: remoteProf.empresaRut || localProf.empresaRut || '',
      empresaCorreo:
        remoteProf.empresaCorreo || localProf.empresaCorreo || currentAccount.email || '',
      empresaTelefono: remoteProf.empresaTelefono || localProf.empresaTelefono || '',
      empresaLogo: remoteProf.empresaLogo || localProf.empresaLogo || ''
    };

    setCompanyProfile(combinado);
  }, [currentAccount?.id, registeredUsers]);

  const guardarPerfilEmpresaPersistente = (parcialPerfil) => {
    if (!currentAccount?.id) return;
    setCompanyProfile((prev) => {
      const actualizado = { ...prev, ...parcialPerfil };
      try {
        localStorage.setItem(
          storageKeyPerfilCuenta(currentAccount.id),
          JSON.stringify(actualizado)
        );
      } catch {}

      if (profileSaveTimerRef.current) clearTimeout(profileSaveTimerRef.current);
      profileSaveTimerRef.current = setTimeout(async () => {
        if (db) {
          try {
            await setDoc(
              doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', currentAccount.id),
              { companyProfile: actualizado, updatedAt: new Date().toISOString() },
              { merge: true }
            );
          } catch (err) {
            console.warn('Error sincronizando perfil empresa:', err);
          }
        }
      }, 450);

      return actualizado;
    });
  };

  const actualizarCampoEmpresaEnObraYPerfil = (campo, valor) => {
    setConfig((prev) => ({ ...prev, [campo]: valor }));
    guardarPerfilEmpresaPersistente({ [campo]: valor });
  };

  const manejarSubidaLogoEmpresa = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await comprimirImagenLogo(file);
      guardarPerfilEmpresaPersistente({ empresaLogo: dataUrl });
      mostrarToast('Logo de la empresa guardado de forma permanente');
    } catch {
      mostrarToast('No se pudo procesar la imagen del logo', 'warn');
    }
    e.target.value = '';
  };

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
            precioManualUsd: null,
            recetaId: sr.recetaId || null,
            referenciasCalc: sr.referenciasCalc || [],
            scope: sr.scope || 'GLOBAL'
          });
        });
      });
    }
    return migrados;
  };

  const cargarObraEnMemoria = (obra, perfilDefault = companyProfile) => {
    if (!obra) return;
    hidratandoObraRef.current = true;
    setActiveWorkId(obra.id);
    const cfgObra = obra.config || {};
    const jSem = parseNumeroSeguro(cfgObra.jornalesAlbaSemana) || 15;
    const jDia = parseNumeroSeguro(cfgObra.jornalesAlbaDia) || Math.max(1, Math.round(jSem / 5));
    setConfig({
      ...INITIAL_CONFIG,
      ...cfgObra,
      moneda: cfgObra.moneda === 'ARS' ? 'USD' : cfgObra.moneda || 'USD',
      empresaNombre: cfgObra.empresaNombre || perfilDefault.empresaNombre || currentAccount?.nombre || '',
      empresaRepresentante:
        cfgObra.empresaRepresentante || perfilDefault.empresaRepresentante || currentAccount?.nombre || '',
      empresaDireccion: cfgObra.empresaDireccion || perfilDefault.empresaDireccion || '',
      empresaRut: cfgObra.empresaRut || perfilDefault.empresaRut || '',
      empresaCorreo: cfgObra.empresaCorreo || perfilDefault.empresaCorreo || currentAccount?.email || '',
      empresaTelefono: cfgObra.empresaTelefono || perfilDefault.empresaTelefono || '',
      fechaPresupuesto: cfgObra.fechaPresupuesto || obra.updatedAt?.slice(0, 10) || HOY_ISO,
      fechaInicioObra: cfgObra.fechaInicioObra || cfgObra.fechaPresupuesto || HOY_ISO,
      jornalesAlbaDia: jDia,
      jornalesAlbaSemana: jDia * 5
    });

    // Reconciliación automática de nombres de insumos: si un insumo cambió de nombre en el catálogo maestro,
    // al abrir cualquier presupuesto anterior se valida y actualiza al nombre nuevo.
    const catalogoMaestroInsumos = masterCatalog?.insumos || [];
    const buscarMaestroPorIdONombreViejo = (insLocal) => {
      if (!insLocal) return null;
      const porId = catalogoMaestroInsumos.find((m) => m.id === insLocal.id);
      if (porId) return porId;
      const nomNorm = normalizarTexto(insLocal.nombre || '');
      if (!nomNorm) return null;
      return (
        catalogoMaestroInsumos.find((m) => {
          if (normalizarTexto(m.nombre) === nomNorm) return true;
          const anteriores = Array.isArray(m.nombresAnteriores) ? m.nombresAnteriores : [];
          return anteriores.some((viejo) => normalizarTexto(viejo) === nomNorm);
        }) || null
      );
    };

    const mapaRemapeoIds = new Map();
    const extrasReconciliados = (obra.customInsumosExtra || []).map((insLocal) => {
      const maestro = buscarMaestroPorIdONombreViejo(insLocal);
      if (!maestro) return insLocal;
      if (insLocal.id !== maestro.id) {
        mapaRemapeoIds.set(insLocal.id, maestro.id);
      }
      return {
        ...insLocal,
        id: maestro.id,
        nombre: maestro.nombre
      };
    });

    const preciosOriginales = obra.customInsumoPrices || {};
    const preciosReconciliados = {};
    Object.entries(preciosOriginales).forEach(([k, v]) => {
      const nuevoId = mapaRemapeoIds.get(k) || k;
      preciosReconciliados[nuevoId] = v;
    });

    const recetasExtrasReconciliadas = (obra.customRecetasExtra || []).map((rec) => ({
      ...rec,
      insumos: (rec.insumos || []).map((c) => ({
        ...c,
        insumoId: mapaRemapeoIds.get(c.insumoId) || c.insumoId
      }))
    }));

    setCustomInsumoPrices(preciosReconciliados);
    setCustomInsumosExtra(extrasReconciliados);
    setCustomRecetasExtra(recetasExtrasReconciliadas);
    setRecetaOverrides(obra.recetaOverrides || {});
    setSubrubrosObra(unificarSubrubrosDuplicados(extraerSubrubrosDeObraGuardada(obra)).lista);
    setGanttPlan(obra.ganttPlan || {});
    setTimeout(() => {
      hidratandoObraRef.current = false;
    }, 80);
  };

  // Completar campos vacíos de empresa en la obra activa si el perfil se cargó un instante después
  useEffect(() => {
    if (!currentAccount?.id) return;
    setConfig((prev) => ({
      ...prev,
      empresaNombre: prev.empresaNombre || companyProfile.empresaNombre || currentAccount.nombre || '',
      empresaRepresentante:
        prev.empresaRepresentante || companyProfile.empresaRepresentante || currentAccount.nombre || '',
      empresaDireccion: prev.empresaDireccion || companyProfile.empresaDireccion || '',
      empresaRut: prev.empresaRut || companyProfile.empresaRut || '',
      empresaCorreo: prev.empresaCorreo || companyProfile.empresaCorreo || currentAccount.email || '',
      empresaTelefono: prev.empresaTelefono || companyProfile.empresaTelefono || ''
    }));
  }, [companyProfile, currentAccount]);

  // Auth inicial
  useEffect(() => {
    if (!auth || !db) {
      try {
        const savedSettings = localStorage.getItem('presu_sys_settings_v4');
        if (savedSettings) setSystemSettings((p) => ({ ...p, ...JSON.parse(savedSettings) }));
        const savedCatalog = localStorage.getItem('presu_master_catalog_v4');
        if (savedCatalog) {
          const parsed = JSON.parse(savedCatalog);
          if (Array.isArray(parsed.insumos) && parsed.insumos.length > 0) {
            setMasterCatalog(parsed);
          }
        }
        const savedUsers = localStorage.getItem('presu_reg_users_v4');
        if (savedUsers) setRegisteredUsers(JSON.parse(savedUsers));
        const savedProps = localStorage.getItem('presu_proposals_v4');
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
        const remoteInsumos = Array.isArray(data.insumos) ? data.insumos : [];
        const remoteRecetas = Array.isArray(data.recetas) ? data.recetas : [];

        const mapIns = new Map();
        if (remoteInsumos.length <= 16) {
          INITIAL_INSUMOS.forEach((i) => mapIns.set(i.id, i));
        }
        remoteInsumos.forEach((i) => mapIns.set(i.id, i));

        const mapRec = new Map();
        if (remoteRecetas.length <= 12) {
          INITIAL_RECETAS.forEach((r) => mapRec.set(r.id, r));
        }
        remoteRecetas.forEach((r) => mapRec.set(r.id, r));

        setMasterCatalog({
          insumos: Array.from(mapIns.values()),
          recetas: Array.from(mapRec.values())
        });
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
              proyecto: `VIVIENDA UNIFAMILIAR — ${String(currentAccount.nombre || 'ESTUDIO').toUpperCase()}`,
              empresaNombre: companyProfile.empresaNombre || currentAccount.nombre || '',
              empresaRepresentante: companyProfile.empresaRepresentante || currentAccount.nombre || '',
              empresaDireccion: companyProfile.empresaDireccion || '',
              empresaRut: companyProfile.empresaRut || '',
              empresaCorreo: companyProfile.empresaCorreo || currentAccount.email || '',
              empresaTelefono: companyProfile.empresaTelefono || '',
              fechaPresupuesto: HOY_ISO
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
            proyecto: `VIVIENDA UNIFAMILIAR — ${String(currentAccount.nombre || 'ESTUDIO').toUpperCase()}`,
            empresaNombre: companyProfile.empresaNombre || currentAccount.nombre || '',
            empresaRepresentante: companyProfile.empresaRepresentante || currentAccount.nombre || '',
            empresaDireccion: companyProfile.empresaDireccion || '',
            empresaRut: companyProfile.empresaRut || '',
            empresaCorreo: companyProfile.empresaCorreo || currentAccount.email || '',
            empresaTelefono: companyProfile.empresaTelefono || '',
            fechaPresupuesto: HOY_ISO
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
  // CATÁLOGOS EFECTIVOS, MONEDA Y VÍNCULO CON INSUMOS DEL PRESUPUESTO
  // ============================================================================
  const factorMoneda = useMemo(() => obtenerFactorMoneda(config), [config]);
  const fmtMoney = (valUsd, dec = 0) => formatMoney(valUsd, config, dec);

  const cambiarMonedaActiva = (nuevaMoneda) => {
    if (nuevaMoneda === 'ARS') {
      mostrarToast('$ Argentinos: momentáneamente deshabilitado', 'warn');
      return;
    }
    setConfig((prev) => ({ ...prev, moneda: nuevaMoneda }));
  };

  const insumosEfectivos = useMemo(() => {
    const ownerId = currentAccount?.id;
    const globales = (masterCatalog.insumos || []).filter(
      (i) => !i.scope || i.scope === 'GLOBAL' || i.ownerId === ownerId || isAdminSession
    );
    const globalesPorId = new Map(globales.map((g) => [g.id, g]));
    const buscarGlobalPorAlias = (nombreRaw) => {
      const n = normalizarTexto(nombreRaw);
      if (!n) return null;
      return (
        globales.find(
          (g) =>
            normalizarTexto(g.nombre) === n ||
            (Array.isArray(g.nombresAnteriores) &&
              g.nombresAnteriores.some((ant) => normalizarTexto(ant) === n))
        ) || null
      );
    };

    const locales = (customInsumosExtra || []).filter(
      (i) => !i.ownerId || i.ownerId === ownerId || isAdminSession
    );
    const mapa = new Map();
    globales.forEach((ins) => mapa.set(ins.id, ins));
    locales.forEach((ins) => {
      const oficial = globalesPorId.get(ins.id) || buscarGlobalPorAlias(ins.nombre);
      if (oficial) {
        // Prevalece siempre el nombre validado del catálogo maestro
        mapa.set(oficial.id, { ...ins, ...oficial, nombre: oficial.nombre });
      } else {
        mapa.set(ins.id, ins);
      }
    });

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

  const insumosVinculadosMap = useMemo(() => {
    const recMap = new Map(recetasEfectivas.map((r) => [r.id, r]));
    const acumulado = new Map();

    subrubrosObra.forEach((sr) => {
      const cantRubro = parseNumeroSeguro(sr.cantidad);
      if (cantRubro <= 0) return;
      const rec = sr.recetaId ? recMap.get(sr.recetaId) : null;
      if (rec && Array.isArray(rec.insumos)) {
        rec.insumos.forEach((comp) => {
          const prev = acumulado.get(comp.insumoId) || 0;
          acumulado.set(comp.insumoId, prev + (parseNumeroSeguro(comp.cantidad) * cantRubro));
        });
      }
    });
    return acumulado;
  }, [subrubrosObra, recetasEfectivas]);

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
    const pct = parseNumeroSeguro(config.rendimientoMoPct);
    if (!Number.isFinite(pct) || pct <= 0) return 1;
    return 100 / pct;
  }, [config.rendimientoMoPct]);

  const factorDesperdicioMat = useMemo(() => {
    const pct = parseNumeroSeguro(config.desperdicioMatPct);
    return 1 + pct / 100;
  }, [config.desperdicioMatPct]);

  const factorBeneficio = useMemo(() => {
    const ben = parseNumeroSeguro(config.beneficioPct);
    const gg = parseNumeroSeguro(config.gastosGeneralesPct);
    return 1 + (ben + gg) / 100;
  }, [config.beneficioPct, config.gastosGeneralesPct]);

  const factorLLSS = useMemo(() => {
    return parseNumeroSeguro(config.llssPct) / 100;
  }, [config.llssPct]);

  const calcularDesgloseUnitarioReceta = useMemo(() => {
    const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
    const precioHoraOficial = Number(insMap.get('ins-6')?.precioEfectivo) || 14;

    return (rec) => {
      if (!rec) {
        return { matUnit: 0, moUnit: 0, horasUnit: 0, directoUnit: 0, unitarioConBeneficio: 0 };
      }

      let matBase = 0;
      let moBase = 0;
      let horasInsumosMO = 0;

      if (Array.isArray(rec.insumos) && rec.insumos.length > 0) {
        rec.insumos.forEach((comp) => {
          const ins = insMap.get(comp.insumoId);
          if (!ins) return;
          const cant = parseNumeroSeguro(comp.cantidad);
          const precio = Number(ins.precioEfectivo ?? ins.precio) || 0;
          const esMO =
            normalizarTexto(ins.familia).includes('mano de obra') ||
            normalizarTexto(ins.unidad) === 'hs' ||
            normalizarTexto(ins.unidad) === 'jornal';
          if (esMO) {
            moBase += cant * precio;
            horasInsumosMO += normalizarTexto(ins.unidad) === 'jornal' ? cant * 8 : cant;
          } else {
            matBase += cant * precio;
          }
        });
      }

      const horasDeclaradas = parseNumeroSeguro(rec.rendimientoHs);
      const horasBase = horasInsumosMO > 0 ? horasInsumosMO : horasDeclaradas;

      if (moBase === 0 && horasBase > 0) {
        moBase = horasBase * precioHoraOficial;
      }
      if (matBase === 0 && parseNumeroSeguro(rec.precioBaseMat) > 0) {
        matBase = parseNumeroSeguro(rec.precioBaseMat);
      }

      const matUnit = matBase * factorDesperdicioMat;
      const moUnit = moBase * factorRendimientoMO;
      const horasUnit = horasBase * factorRendimientoMO;
      const directoBase = matUnit + moUnit;

      const override = recetaOverrides[rec.id];
      const directoUnit =
        override !== undefined
          ? Number(override) / (factorBeneficio || 1)
          : directoBase > 0
          ? directoBase
          : 45;

      const unitarioConBeneficio =
        override !== undefined ? Number(override) : Number((directoUnit * factorBeneficio).toFixed(2));

      return {
        matUnit: directoBase > 0 ? matUnit : directoUnit * 0.6,
        moUnit: directoBase > 0 ? moUnit : directoUnit * 0.4,
        horasUnit: horasUnit > 0 ? horasUnit : ((directoBase > 0 ? moUnit : directoUnit * 0.4) / precioHoraOficial),
        directoUnit,
        unitarioConBeneficio
      };
    };
  }, [insumosEfectivos, recetaOverrides, factorDesperdicioMat, factorRendimientoMO, factorBeneficio]);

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
    if (!q) return catalogoSubrubros.slice(0, 15);
    return catalogoSubrubros.filter((s) =>
      normalizarTexto(`${s.codigo} ${s.nombre} ${s.rubroPadre}`).includes(q)
    );
  }, [catalogoSubrubros, busquedaSubrubro]);

  const subSeleccionadoObj = useMemo(
    () => catalogoSubrubros.find((s) => s.recetaId === subSeleccionadoId) || null,
    [catalogoSubrubros, subSeleccionadoId]
  );

  useEffect(() => {
    if (subSeleccionadoObj) {
      setPrecioSeleccionadoDisplay(Number((subSeleccionadoObj.unitarioConBeneficio * factorMoneda).toFixed(2)));
    }
  }, [factorMoneda, subSeleccionadoObj]);

  const seleccionarSubrubroDelBuscador = (itemCat) => {
    setSubSeleccionadoId(itemCat.recetaId);
    setBusquedaSubrubro(itemCat.nombre);
    setCantidadSeleccionada(1);
    setPrecioSeleccionadoDisplay(Number((itemCat.unitarioConBeneficio * factorMoneda).toFixed(2)));
  };

  // ============================================================================
  // AGRUPACIÓN DE RUBROS, MÉTRICAS POR ÍTEM (LLSS + JORNALES) Y TOTALES
  // ============================================================================
  const recMapGlobal = useMemo(() => new Map(recetasEfectivas.map((r) => [r.id, r])), [recetasEfectivas]);

  const obtenerPrecioUnitarioUsdSubrubro = (sr) => {
    if (sr.precioManualUsd !== undefined && sr.precioManualUsd !== null) {
      return Number(sr.precioManualUsd) || 0;
    }
    const rec = sr.recetaId ? recMapGlobal.get(sr.recetaId) : null;
    if (rec) {
      return calcularDesgloseUnitarioReceta(rec).unitarioConBeneficio;
    }
    return Number(sr.precioUnitario) || 0;
  };

  const calcularMetricasSubrubro = (sr) => {
    const cant = parseNumeroSeguro(sr.cantidad);
    const pUnitUsd = obtenerPrecioUnitarioUsdSubrubro(sr);
    const subUsd = cant * pUnitUsd;

    const rec = sr.recetaId ? recMapGlobal.get(sr.recetaId) : null;
    const desglose = calcularDesgloseUnitarioReceta(rec);
    const unitSugerido = desglose.unitarioConBeneficio || 1;
    const escalaEdicion = desglose.unitarioConBeneficio > 0 ? pUnitUsd / unitSugerido : 1;

    let matUsd = 0;
    let moUsd = 0;
    let horasMO = 0;

    if (desglose.directoUnit > 0) {
      matUsd = desglose.matUnit * cant * escalaEdicion;
      moUsd = desglose.moUnit * cant * escalaEdicion;
      horasMO = desglose.horasUnit * cant;
    } else {
      const directoLinea = subUsd / (factorBeneficio || 1);
      matUsd = directoLinea * 0.6;
      moUsd = directoLinea * 0.4;
      horasMO = moUsd / 14;
    }

    const llssUsd = moUsd * factorLLSS;
    // Redondear los jornales hacia arriba (1 jornal = 8 hs de mano de obra)
    const jornales = horasMO > 0 ? Math.max(1, Math.ceil(horasMO / 8)) : 0;

    return {
      cant,
      pUnitUsd,
      subUsd,
      matUsd,
      moUsd,
      llssUsd,
      horasMO,
      jornales
    };
  };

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
        let totalRubro = 0;
        let llssRubro = 0;
        let jornalesRubro = 0;

        items.forEach((x) => {
          const m = calcularMetricasSubrubro(x);
          totalRubro += m.subUsd;
          llssRubro += m.llssUsd;
          jornalesRubro += m.jornales;
        });

        return {
          rubroNombre,
          subrubros: items,
          totalRubro,
          llssRubro,
          jornalesRubro: Number(jornalesRubro.toFixed(1))
        };
      });
  }, [subrubrosObra, recMapGlobal, calcularDesgloseUnitarioReceta, factorLLSS, factorBeneficio]);

  const totalesObra = useMemo(() => {
    let sumaSubtotales = 0;
    let totalMateriales = 0;
    let totalManoObra = 0;
    let totalHorasMO = 0;

    subrubrosObra.forEach((sr) => {
      const m = calcularMetricasSubrubro(sr);
      sumaSubtotales += m.subUsd;
      totalMateriales += m.matUsd;
      totalManoObra += m.moUsd;
      totalHorasMO += m.horasMO;
    });

    const costoDirecto = totalMateriales + totalManoObra;
    const beneficio = Math.max(0, sumaSubtotales - costoDirecto);
    const neto = sumaSubtotales;
    const llssMonto = totalManoObra * factorLLSS;

    const esAdministracion = (config.tipoObra || 'CONTRATO') === 'ADMINISTRACION';
    const baseIva = esAdministracion
      ? totalMateriales
      : totalMateriales + totalManoObra + beneficio;
    const ivaMonto = baseIva * (parseNumeroSeguro(config.ivaPct) / 100);

    const totalCostoObra = sumaSubtotales + llssMonto + ivaMonto;

    return {
      costoDirecto,
      neto,
      totalMateriales,
      totalManoObra,
      totalHorasMO: Number(totalHorasMO.toFixed(1)),
      totalJornalesMO: totalHorasMO > 0 ? Math.ceil(totalHorasMO / 8) : 0,
      beneficio,
      sumaSubtotales,
      llssMonto,
      baseIva,
      ivaMonto,
      totalCostoObra
    };
  }, [
    subrubrosObra,
    recMapGlobal,
    calcularDesgloseUnitarioReceta,
    factorBeneficio,
    factorLLSS,
    config.tipoObra,
    config.ivaPct
  ]);

  const estimarMontoObraGuardada = (obra) => {
    const cfg = { ...INITIAL_CONFIG, ...(obra?.config || {}) };
    const subs = extraerSubrubrosDeObraGuardada(obra);
    const sumaUsd = subs.reduce(
      (acc, s) => acc + parseNumeroSeguro(s.cantidad) * parseNumeroSeguro(s.precioUnitario),
      0
    );
    const llssAprox = sumaUsd * 0.35 * (parseNumeroSeguro(cfg.llssPct) / 100);
    const ivaAprox =
      (cfg.tipoObra === 'ADMINISTRACION' ? sumaUsd * 0.55 : sumaUsd) *
      (parseNumeroSeguro(cfg.ivaPct) / 100);
    return formatMoney(sumaUsd + llssAprox + ivaAprox, cfg, 0);
  };

  // ============================================================================
  // CRONOGRAMA GANTT CON JORNALES REDONDEADOS HACIA ARRIBA, FECHAS Y ORDENAMIENTO
  // ============================================================================
  const aplicarCapacidadJornalesAlbaDiarios = (nuevoJornalesDia) => {
    const genteMaxDia = Math.max(1, Math.round(parseNumeroSeguro(nuevoJornalesDia) || 3));
    const capSemanal = genteMaxDia * 5;

    setConfig((prev) => ({
      ...prev,
      jornalesAlbaDia: genteMaxDia,
      jornalesAlbaSemana: capSemanal
    }));

    // Secuencia automáticamente las tareas de Albañilería (A) según los jornales diarios disponibles
    let acumuladorJornales = 0;
    const nuevoPlan = { ...ganttPlan };

    subrubrosObra.forEach((sr) => {
      const m = calcularMetricasSubrubro(sr);
      const prevTarea = nuevoPlan[sr.id] || {};
      const gremioActual = String(
        prevTarea.gremio || inferirGremioPorRubro(sr.rubroPadre, sr.nombre)
      )
        .trim()
        .toUpperCase();
      const gremio = ['A', 'S', 'E'].includes(gremioActual) ? gremioActual : 'A';

      if (gremio === 'A') {
        const semanaAuto = Math.floor(acumuladorJornales / capSemanal) + 1;
        const cuadrillaSugerida = Math.max(1, Math.min(genteMaxDia, m.jornales || 1));
        nuevoPlan[sr.id] = {
          ...prevTarea,
          gremio: 'A',
          cuadrillaDia: cuadrillaSugerida,
          semanaInicio: semanaAuto
        };
        acumuladorJornales += m.jornales || capSemanal;
      }
    });

    setGanttPlan(nuevoPlan);
  };

  const moverBarraGantt = (tarea, deltaSemanas) => {
    const nuevaSem = Math.max(1, (Number(tarea.semanaInicio) || 1) + deltaSemanas);
    setGanttPlan((prev) => ({
      ...prev,
      [tarea.id]: {
        ...(prev[tarea.id] || {}),
        gremio: tarea.gremio,
        cuadrillaDia: tarea.cuadrillaDia,
        semanaInicio: nuevaSem
      }
    }));
  };

  const datosGanttCalculados = useMemo(() => {
    const genteDefaultAlba = Math.max(
      1,
      Math.round(
        parseNumeroSeguro(config.jornalesAlbaDia) ||
          Math.max(1, Math.round((parseNumeroSeguro(config.jornalesAlbaSemana) || 15) / 5))
      )
    );
    const capSemanalAlba = genteDefaultAlba * 5;
    const fechaBaseObra = config.fechaInicioObra || config.fechaPresupuesto || HOY_ISO;

    let acumuladorAutoAlba = 0;

    const tareasSinOrden = subrubrosObra.map((sr, idx) => {
      const m = calcularMetricasSubrubro(sr);
      const jornalesRedondeados = Math.max(1, Math.ceil(m.jornales || 1));
      const planGuardado = ganttPlan[sr.id] || {};
      const gremioRaw = String(
        planGuardado.gremio || inferirGremioPorRubro(sr.rubroPadre, sr.nombre)
      )
        .trim()
        .toUpperCase();
      const gremio = ['A', 'S', 'E'].includes(gremioRaw) ? gremioRaw : 'A';

      const cuadrillaDefault = gremio === 'A' ? Math.min(genteDefaultAlba, jornalesRedondeados) : 2;
      const cuadrillaDia = Math.max(
        1,
        Math.round(parseNumeroSeguro(planGuardado.cuadrillaDia ?? cuadrillaDefault) || cuadrillaDefault)
      );

      let semanaAuto = Math.floor(idx / 2) + 1;
      if (gremio === 'A') {
        semanaAuto = Math.floor(acumuladorAutoAlba / capSemanalAlba) + 1;
        acumuladorAutoAlba += jornalesRedondeados;
      }

      const semanaInicio = Math.max(
        1,
        Math.round(parseNumeroSeguro(planGuardado.semanaInicio ?? semanaAuto) || semanaAuto)
      );

      const diasTrabajo = Math.max(1, Math.ceil(jornalesRedondeados / cuadrillaDia));
      const semanasDuracion = Math.max(1, Math.ceil(diasTrabajo / 5));

      const offsetInicioDias = (semanaInicio - 1) * 7;
      const duracionCalendarioDias = Math.max(1, Math.ceil((diasTrabajo / 5) * 7));
      const fechaInicioIso = sumarDiasIso(fechaBaseObra, offsetInicioDias);
      const fechaFinIso = sumarDiasIso(fechaInicioIso, duracionCalendarioDias - 1);

      return {
        id: sr.id,
        ordenOriginal: idx,
        rubroPadre: sr.rubroPadre,
        nombre: sr.nombre,
        jornales: jornalesRedondeados,
        gremio,
        cuadrillaDia,
        semanaInicio,
        diasTrabajo,
        semanasDuracion,
        fechaInicioIso,
        fechaFinIso
      };
    });

    // Ordenar barras por semana de inicio y cantidad de personal calculado por día
    const tareas = [...tareasSinOrden]
      .sort((a, b) => {
        if (a.semanaInicio !== b.semanaInicio) return a.semanaInicio - b.semanaInicio;
        if (b.cuadrillaDia !== a.cuadrillaDia) return b.cuadrillaDia - a.cuadrillaDia;
        return a.ordenOriginal - b.ordenOriginal;
      })
      .map((t, idx) => ({ ...t, numero: idx + 1 }));

    let maxSemana = 14;
    tareas.forEach((t) => {
      const fin = t.semanaInicio + t.semanasDuracion - 1;
      if (fin + 2 > maxSemana) maxSemana = Math.min(52, fin + 2);
    });

    const semanas = Array.from({ length: maxSemana }, (_, i) => i + 1);
    const personalPorSemana = {
      A: semanas.map(() => 0),
      S: semanas.map(() => 0),
      E: semanas.map(() => 0)
    };

    tareas.forEach((t) => {
      for (let s = t.semanaInicio; s < t.semanaInicio + t.semanasDuracion; s++) {
        if (s >= 1 && s <= maxSemana) {
          personalPorSemana[t.gremio][s - 1] = Number(
            (personalPorSemana[t.gremio][s - 1] + t.cuadrillaDia).toFixed(1)
          );
        }
      }
    });

    return {
      tareas,
      semanas,
      personalPorSemana
    };
  }, [
    subrubrosObra,
    ganttPlan,
    config.fechaInicioObra,
    config.fechaPresupuesto,
    config.jornalesAlbaDia,
    config.jornalesAlbaSemana,
    recMapGlobal,
    calcularDesgloseUnitarioReceta,
    factorLLSS
  ]);

  // Lista de materiales del presupuesto (SIN mano de obra), ordenada por familias sin títulos
  const listaMaterialesImpresion = useMemo(() => {
    const lista = insumosEfectivos
      .filter((ins) => insumosVinculadosMap.has(ins.id) && !esInsumoManoDeObra(ins))
      .map((ins) => {
        const cantBase = insumosVinculadosMap.get(ins.id) || 0;
        const cantConDesperdicio = Number((cantBase * factorDesperdicioMat).toFixed(2));
        return {
          ...ins,
          ordenFamilia: ordenFamiliaMaterial(ins),
          cantidadObra: cantConDesperdicio
        };
      });

    lista.sort((a, b) => {
      if (a.ordenFamilia !== b.ordenFamilia) return a.ordenFamilia - b.ordenFamilia;
      return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es');
    });

    return lista;
  }, [insumosEfectivos, insumosVinculadosMap, factorDesperdicioMat]);

  const dispararImpresion = (modo = 'PRESUPUESTO') => {
    setPrintMode(modo);
    setTimeout(() => {
      window.print();
    }, 90);
  };

  const imprimirVistaActiva = () => {
    if (vistaActiva === 4) {
      dispararImpresion('GANTT');
    } else if (vistaActiva === 2) {
      dispararImpresion('MATERIALES');
    } else if (vistaActiva === 3) {
      dispararImpresion('RECETAS');
    } else {
      dispararImpresion('PRESUPUESTO');
    }
  };

  // Renombrar insumo con doble clic y guardar historial para validar presupuestos anteriores al abrirlos
  const guardarRenombradoInsumoGlobal = async (insObj, nuevoNombreRaw) => {
    const nuevoNombre = String(nuevoNombreRaw || '').trim();
    setEditingInsumoId(null);
    if (!insObj || !nuevoNombre || nuevoNombre === insObj.nombre) return;

    const actualizarListaInsumos = (lista = []) =>
      lista.map((item) => {
        if (item.id !== insObj.id) return item;
        const anteriores = Array.from(
          new Set([...(Array.isArray(item.nombresAnteriores) ? item.nombresAnteriores : []), item.nombre])
        );
        return {
          ...item,
          nombre: nuevoNombre,
          nombresAnteriores: anteriores,
          actualizado: HOY_ISO
        };
      });

    const existeEnMaster = (masterCatalog.insumos || []).some((i) => i.id === insObj.id);
    if (existeEnMaster) {
      const nextCatalog = {
        insumos: actualizarListaInsumos(masterCatalog.insumos || []),
        recetas: masterCatalog.recetas || []
      };
      setMasterCatalog(nextCatalog);
      if (db) {
        try {
          await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1'), {
            ...nextCatalog,
            updatedAt: new Date().toISOString()
          });
        } catch (err) {
          console.warn('Error guardando renombre en catálogo maestro:', err);
        }
      } else {
        try {
          localStorage.setItem('presu_master_catalog_v4', JSON.stringify(nextCatalog));
        } catch {}
      }
    }

    setCustomInsumosExtra((prev) => actualizarListaInsumos(prev));
    mostrarToast(`Nombre actualizado a "${nuevoNombre}" (se validará automáticamente en otros presupuestos)`);
  };

  // Actualizar precio de insumo (si es empresa genera propuesta de cambio de precio para validar; si es Admin actualiza catálogo)
  const actualizarPrecioInsumoConValidacion = async (insObj, nuevoPrecioUsd) => {
    const precioLimpio = Number(Math.max(0, Number(nuevoPrecioUsd) || 0).toFixed(4));
    setCustomInsumoPrices((prev) => ({
      ...prev,
      [insObj.id]: precioLimpio
    }));

    if (isAdminSession) {
      const nextInsumos = (masterCatalog.insumos || []).map((i) =>
        i.id === insObj.id ? { ...i, precio: precioLimpio, actualizado: HOY_ISO } : i
      );
      const nextCatalog = { insumos: nextInsumos, recetas: masterCatalog.recetas || [] };
      setMasterCatalog(nextCatalog);
      if (db) {
        try {
          await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1'), {
            ...nextCatalog,
            updatedAt: new Date().toISOString()
          });
        } catch {}
      } else {
        try {
          localStorage.setItem('presu_master_catalog_v4', JSON.stringify(nextCatalog));
        } catch {}
      }
      return;
    }

    if (Math.abs(precioLimpio - (Number(insObj.precio) || 0)) > 0.005) {
      const propId = `prop-precio-${insObj.id}-${currentAccount?.id || 'emp'}`;
      const propPrecio = {
        id: propId,
        tipoPropuesta: 'PRECIO_INSUMO',
        status: 'PENDIENTE',
        insumoId: insObj.id,
        insumoNombre: insObj.nombre,
        insumoUnidad: insObj.unidad,
        precioAnteriorUsd: Number(insObj.precio) || 0,
        precioNuevoUsd: precioLimpio,
        ownerId: currentAccount?.id || 'anon',
        ownerEmail: currentAccount?.email || '',
        ownerNombre: config.empresaNombre || currentAccount?.nombre || 'Empresa',
        createdAt: new Date().toISOString()
      };

      setProposals((prev) => {
        const resto = prev.filter((p) => p.id !== propId);
        return [propPrecio, ...resto];
      });

      if (db) {
        try {
          await setDoc(
            doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', propId),
            propPrecio,
            { merge: true }
          );
        } catch {}
      } else {
        try {
          const prev = JSON.parse(localStorage.getItem('presu_proposals_v4') || '[]').filter(
            (p) => p.id !== propId
          );
          localStorage.setItem('presu_proposals_v4', JSON.stringify([propPrecio, ...prev]));
        } catch {}
      }
    }
  };

  const validarCambioPrecioInsumoAdmin = async (prop) => {
    const nextInsumos = (masterCatalog.insumos || []).map((i) =>
      i.id === prop.insumoId
        ? { ...i, precio: Number(prop.precioNuevoUsd) || i.precio, actualizado: HOY_ISO }
        : i
    );
    const nextCatalog = { insumos: nextInsumos, recetas: masterCatalog.recetas || [] };
    setMasterCatalog(nextCatalog);

    if (db) {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1'), {
        ...nextCatalog,
        updatedAt: new Date().toISOString()
      });
      await setDoc(
        doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', prop.id),
        { status: 'APROBADO', reviewedAt: new Date().toISOString() },
        { merge: true }
      );
    } else {
      localStorage.setItem('presu_master_catalog_v4', JSON.stringify(nextCatalog));
    }

    setProposals((prev) => prev.map((p) => (p.id === prop.id ? { ...p, status: 'APROBADO' } : p)));
    mostrarToast(`Precio de "${prop.insumoNombre}" validado para todo el catálogo`);
  };
  const aprobarPropuestaAdmin = async (prop, recetaEditadaOpcional = null) => {
    const recetaFinal = recetaEditadaOpcional || prop.receta;
    const nextInsumos = [...(masterCatalog.insumos || [])];
    const listaPrivados = prop.insumosPrivados || (prop.insumoPrivado ? [prop.insumoPrivado] : []);
    listaPrivados.forEach((ip) => {
      if (ip && !nextInsumos.some((i) => i.id === ip.id)) {
        nextInsumos.push({ ...ip, scope: 'GLOBAL', status: 'APROBADO' });
      }
    });

    const nextRecetas = [...(masterCatalog.recetas || [])];
    if (recetaFinal) {
      const idx = nextRecetas.findIndex((r) => r.id === recetaFinal.id);
      const aprobada = { ...recetaFinal, scope: 'GLOBAL', status: 'APROBADO' };
      if (idx >= 0) nextRecetas[idx] = aprobada;
      else nextRecetas.push(aprobada);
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
        { receta: recetaFinal, status: 'APROBADO', reviewedAt: new Date().toISOString() },
        { merge: true }
      );
    } else {
      localStorage.setItem('presu_master_catalog_v4', JSON.stringify(nuevoCatalogo));
    }
    setProposals((prev) =>
      prev.map((p) => (p.id === prop.id ? { ...p, receta: recetaFinal, status: 'APROBADO' } : p))
    );
    setPropuestaEditId(null);
    setPropuestaRecetaDraft(null);
    mostrarToast('Sub-rubro validado: ya está disponible para todas las empresas');
  };

  // ============================================================================
  // ACCIONES DE PRESUPUESTO, CALCULADORA CENTRAL Y SUB-RUBRO NUEVO
  // ============================================================================
  const agregarSubrubroDirectoAlPresupuesto = () => {
    if (!subSeleccionadoObj) {
      mostrarToast('Elegí primero un sub-rubro del buscador inteligente', 'warn');
      return;
    }
    const cant = parseNumeroSeguro(cantidadSeleccionada) || 1;
    const precioUsd = (parseNumeroSeguro(precioSeleccionadoDisplay) || 0) / (factorMoneda || 1);
    const sugeridoUsd = subSeleccionadoObj.unitarioConBeneficio;
    const fueEditadoManual = Math.abs(precioUsd - sugeridoUsd) > 0.02;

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

    const yaExistia = subrubrosObra.some((x) => sonMismoSubrubro(x, nuevo));
    setSubrubrosObra((prev) => unificarSubrubrosDuplicados([...prev, nuevo]).lista);
    setSubSeleccionadoId('');
    setBusquedaSubrubro('');
    setCantidadSeleccionada(1);
    mostrarToast(
      yaExistia
        ? `Sub-rubro unificado en ${nuevo.rubroPadre} (datos guardados como referencia)`
        : `Sub-rubro agregado en ${nuevo.rubroPadre}`
    );
  };

  const abrirCalculadoraParaCatalogo = (itemCat) => {
    const pUnitUsd =
      subSeleccionadoId === itemCat.recetaId && precioSeleccionadoDisplay > 0
        ? precioSeleccionadoDisplay / (factorMoneda || 1)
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
    setCalcRefs([{ id: 'ref-' + Date.now(), referencia: 'Ref 1', veces: '1', largo: '1', ancho: '1', alto: '0.2' }]);
    setCalcOpen(true);
  };

  const abrirCalculadoraParaSubrubroCargado = (sr) => {
    setCalcContext({
      mode: 'EDIT',
      subrubroObraId: sr.id,
      recetaId: sr.recetaId,
      codigo: sr.codigo,
      nombre: sr.nombre,
      rubroPadre: sr.rubroPadre,
      unidad: sr.unidad,
      precioUnitario: obtenerPrecioUnitarioUsdSubrubro(sr),
      scope: sr.scope || 'GLOBAL'
    });
    if (Array.isArray(sr.referenciasCalc) && sr.referenciasCalc.length > 0) {
      setCalcRefs(
        sr.referenciasCalc.map((r) => ({
          ...r,
          veces: String(r.veces ?? '1'),
          largo: String(r.largo ?? '1'),
          ancho: String(r.ancho ?? '1'),
          alto: String(r.alto ?? '1')
        }))
      );
    } else {
      const tipo = tipoDimensionUnidad(sr.unidad);
      setCalcRefs([
        {
          id: 'ref-' + Date.now(),
          referencia: sr.nombre,
          veces: tipo === 'U' ? String(sr.cantidad ?? '1') : '1',
          largo: tipo === 'U' ? '1' : String(sr.cantidad ?? '1'),
          ancho: '1',
          alto: '1'
        }
      ]);
    }
    setCalcOpen(true);
  };

  const guardarCalculadoraEnPresupuesto = () => {
    if (!calcContext) return;
    const totalCant = calcRefs.reduce(
      (acc, r) => acc + calcularMetrajeReferencia(r, calcContext.unidad),
      0
    );
    const cantFinal = Number(totalCant.toFixed(2)) || 1;
    const referenciasCopia = calcRefs.map((r) => ({ ...r }));

    if (calcContext.mode === 'EDIT' && calcContext.subrubroObraId) {
      setSubrubrosObra((prev) =>
        unificarSubrubrosDuplicados(
          prev.map((x) =>
            x.id === calcContext.subrubroObraId
              ? { ...x, cantidad: cantFinal, referenciasCalc: referenciasCopia }
              : x
          )
        ).lista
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
      const yaExistia = subrubrosObra.some((x) => sonMismoSubrubro(x, nuevo));
      setSubrubrosObra((prev) => unificarSubrubrosDuplicados([...prev, nuevo]).lista);
      setSubSeleccionadoId('');
      setBusquedaSubrubro('');
      setVistaActiva(0);
      mostrarToast(
        yaExistia
          ? `Unificado con sub-rubro existente (${cantFinal} ${nuevo.unidad} sumados como referencia)`
          : `Cargado en ${nuevo.rubroPadre}: ${cantFinal} ${nuevo.unidad}`
      );
    }

    setCalcOpen(false);
    setCalcContext(null);
  };

  const agregarComponenteNuevoSub = (insumoObj) => {
    if (!insumoObj) return;
    const cantRubro = Math.max(0.0001, parseNumeroSeguro(nuevoSubForm.cantidadRubro) || 1);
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

  const actualizarCantidadRubroEnNuevoSub = (nuevaCant) => {
    const divisor = Math.max(0.0001, nuevaCant);
    setNuevoSubForm((prev) => ({
      ...prev,
      cantidadRubro: nuevaCant,
      componentes: prev.componentes.map((c) =>
        prev.modoCarga === 'UNIDAD'
          ? { ...c, cantTotal: Number(((parseNumeroSeguro(c.cantPorUnidad)) * nuevaCant).toFixed(3)) }
          : { ...c, cantPorUnidad: Number(((parseNumeroSeguro(c.cantTotal)) / divisor).toFixed(4)) }
      )
    }));
  };

  const actualizarComponenteBidireccional = (compId, campoEditado, val) => {
    const cantRubro = Math.max(0.0001, parseNumeroSeguro(nuevoSubForm.cantidadRubro) || 1);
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
    const precioUsd = (parseNumeroSeguro(insumoRapidoForm.precio) || 0) / (factorMoneda || 1);
    const nuevoIns = {
      id: 'ins-priv-' + Date.now(),
      codigo: `INS-${insumosEfectivos.length + 1}`,
      familia: insumoRapidoForm.familia,
      nombre: insumoRapidoForm.nombre.trim(),
      unidad: insumoRapidoForm.unidad || 'u',
      precio: Number(precioUsd.toFixed(4)),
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
        const prev = JSON.parse(localStorage.getItem('presu_proposals_v4') || '[]');
        localStorage.setItem('presu_proposals_v4', JSON.stringify([propuesta, ...prev]));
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
        horasPorUnidad += parseNumeroSeguro(c.cantPorUnidad);
      }
      return {
        insumoId: c.insumoId,
        cantidad: parseNumeroSeguro(c.cantPorUnidad)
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
        localStorage.setItem('presu_master_catalog_v4', JSON.stringify(nextCatalog));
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
    const cantObra = parseNumeroSeguro(nuevoSubForm.cantidadRubro) || 1;

    setSubrubrosObra((prev) =>
      unificarSubrubrosDuplicados([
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
      ]).lista
    );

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
        superficie: 120,
        empresaNombre: companyProfile.empresaNombre || currentAccount.nombre || '',
        empresaRepresentante: companyProfile.empresaRepresentante || currentAccount.nombre || '',
        empresaDireccion: companyProfile.empresaDireccion || '',
        empresaRut: companyProfile.empresaRut || '',
        empresaCorreo: companyProfile.empresaCorreo || currentAccount.email || '',
        empresaTelefono: companyProfile.empresaTelefono || '',
        fechaPresupuesto: HOY_ISO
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
    mostrarToast(`Presupuesto #${nuevoCodigo} creado con los datos de tu empresa`);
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
        proyecto: `${obra.config?.proyecto || 'OBRA'} (COPIA)`,
        fechaPresupuesto: HOY_ISO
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
    mostrarToast('Presupuesto duplicado');
  };

  const eliminarObraCloud = async (obraId) => {
    if (!fbUser || !currentAccount || !coleccionObrasCuenta) return;
    if (userWorks.length <= 1) {
      mostrarToast('Debe mantener al menos un presupuesto activo', 'warn');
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
    mostrarToast('Presupuesto eliminado');
  };

  const exportarCSV = () => {
    const mon = simboloMoneda(config.moneda);
    const filas = [
      [`Presupuesto #${config.codigo}`, config.proyecto, `Cliente: ${config.comitente || ''}`, `Fecha: ${config.fechaPresupuesto || HOY_ISO}`, `Moneda: ${mon}`],
      ['N°', 'Rubro', 'SubRubro', 'Unidad', 'Cantidad', `Unitario (${mon})`, `Subtotal (${mon})`, `LLSS (${mon})`],
      ...subrubrosObra.map((sr, idx) => {
        const m = calcularMetricasSubrubro(sr);
        return [
          idx + 1,
          `"${String(sr.rubroPadre || '').replace(/"/g, '""')}"`,
          `"${String(sr.nombre || '').replace(/"/g, '""')}"`,
          sr.unidad || '',
          m.cant,
          (m.pUnitUsd * factorMoneda).toFixed(2),
          (m.subUsd * factorMoneda).toFixed(2),
          (m.llssUsd * factorMoneda).toFixed(2)
        ];
      }),
      ['', '', 'SUBTOTALES', '', '', '', (totalesObra.sumaSubtotales * factorMoneda).toFixed(2), ''],
      ['', '', `LLSS (${config.llssPct || 0}% s/ MO)`, '', '', '', (totalesObra.llssMonto * factorMoneda).toFixed(2), ''],
      ['', '', `IVA (${config.ivaPct || 0}% - ${config.tipoObra})`, '', '', '', (totalesObra.ivaMonto * factorMoneda).toFixed(2), ''],
      ['', '', 'TOTAL COSTO DE LA OBRA', '', '', '', (totalesObra.totalCostoObra * factorMoneda).toFixed(2), '']
    ];
    const csv = filas.map((r) => r.join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `presupuesto_${config.codigo || '1'}_${config.comitente || 'obra'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    mostrarToast('CSV exportado');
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
                localStorage.setItem('presu_reg_users_v4', JSON.stringify(next));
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

  // En sesión Administrador se quitan los botones de Obra, Presupuesto y Cronograma Gantt
  const navItems = isAdminSession
    ? [
        { id: 5, label: `Admin${propuestasPendientesCount ? ` (${propuestasPendientesCount})` : ''}`, icon: ShieldCheck },
        { id: 3, label: 'Recetas', icon: Layers },
        { id: 2, label: 'Insumos', icon: Package }
      ]
    : [
        { id: 6, label: 'Obra', icon: Building2 },
        { id: 0, label: 'Presupuesto', icon: FileText },
        { id: 2, label: 'Insumos', icon: Package },
        { id: 3, label: 'Recetas', icon: Layers },
        { id: 4, label: 'Cronograma Gantt', icon: CalendarRange }
      ];

  const insumosFiltradosParaComponente = insumosEfectivos
    .filter((i) => {
      const q = normalizarTexto(busquedaComponenteInsumo);
      if (!q) return true;
      return normalizarTexto(`${i.codigo} ${i.nombre} ${i.familia}`).includes(q);
    })
    .slice(0, 10);

  const insumosParaMostrar = mostrarTodosInsumos
    ? insumosEfectivos
    : insumosEfectivos.filter((ins) => insumosVinculadosMap.has(ins.id));

  const nombreEmpresaImpresion =
    config.empresaNombre?.trim() ||
    companyProfile.empresaNombre?.trim() ||
    currentAccount?.nombre ||
    'Empresa Constructora';

  const representanteEmpresaImpresion =
    config.empresaRepresentante?.trim() ||
    companyProfile.empresaRepresentante?.trim() ||
    currentAccount?.nombre ||
    '';

  const direccionEmpresaImpresion =
    config.empresaDireccion?.trim() || companyProfile.empresaDireccion?.trim() || '';

  const rutEmpresaImpresion =
    config.empresaRut?.trim() || companyProfile.empresaRut?.trim() || '';

  const correoEmpresaImpresion =
    config.empresaCorreo?.trim() || companyProfile.empresaCorreo?.trim() || currentAccount?.email || '';

  const telefonoEmpresaImpresion =
    config.empresaTelefono?.trim() || companyProfile.empresaTelefono?.trim() || '';

  const etiquetaImprimirActual =
    vistaActiva === 4
      ? 'Imprimir Gantt'
      : vistaActiva === 2
      ? 'Imprimir Insumos'
      : vistaActiva === 3
      ? 'Imprimir Recetas'
      : 'Imprimir';

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white text-slate-900 flex">
      {/* INPUT OCULTO PARA SUBIR EL LOGO PERMANENTE DE LA EMPRESA */}
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        onChange={manejarSubidaLogoEmpresa}
        className="hidden"
      />

      {/* ====================================================================
          BARRA VERTICAL FINA IZQUIERDA (SOLO ÍCONOS, AL PARARSE ARRIBA SE ABRE
          Y DESPLIEGA TEXTOS; ARRIBA A LA IZQUIERDA SALIR E IMPRIMIR UNO ARRIBA DEL OTRO)
      ==================================================================== */}
      <aside className="group/sidebar w-14 hover:w-52 bg-slate-950 text-slate-300 border-r border-slate-800/80 flex flex-col justify-between py-3 px-2 transition-all duration-200 sticky top-0 h-screen z-40 shrink-0 overflow-hidden print:hidden">
        <div className="space-y-4">
          {/* SALIR E IMPRIMIR UNO ARRIBA DEL OTRO ARRIBA A LA IZQUIERDA */}
          <div className="space-y-1.5 pb-3 border-b border-slate-800">
            <button
              type="button"
              onClick={() => {
                setCurrentAccount(null);
                setIsAdminSession(false);
              }}
              title="Salir"
              className="w-full h-9 px-2.5 rounded-xl bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white flex items-center gap-3 transition"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold whitespace-nowrap opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-150">
                Salir
              </span>
            </button>

            {!isAdminSession && (
              <button
                type="button"
                onClick={imprimirVistaActiva}
                title={etiquetaImprimirActual}
                className="w-full h-9 px-2.5 rounded-xl bg-slate-800/90 hover:bg-blue-600 text-slate-200 hover:text-white flex items-center gap-3 transition"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span className="text-xs font-semibold whitespace-nowrap opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-150">
                  {etiquetaImprimirActual}
                </span>
              </button>
            )}
          </div>

          {/* NAVEGACIÓN PRINCIPAL DESPLEGABLE AL PASAR EL CURSOR */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = vistaActiva === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setVistaActiva(item.id)}
                  title={item.label}
                  className={`w-full h-10 px-2.5 rounded-xl flex items-center gap-3 transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  {Icon && <Icon className="w-4 h-4 shrink-0" />}
                  <span className="text-xs font-semibold whitespace-nowrap opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-150">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* GUÍA RÁPIDA ABAJO EN LA BARRA LATERAL */}
        <div className="pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={() => {
              setPlacaManualIdx(0);
              setModalManualOpen(true);
            }}
            title="Guía rápida"
            className="w-full h-9 px-2.5 rounded-xl text-slate-400 hover:bg-slate-900 hover:text-white flex items-center gap-3 transition"
          >
            <BookOpen className="w-4 h-4 shrink-0 text-blue-400" />
            <span className="text-xs font-semibold whitespace-nowrap opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-150">
              Guía
            </span>
          </button>
        </div>
      </aside>

      {/* CONTENEDOR DERECHO PRINCIPAL */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* ====================================================================
            CABECERA SUTIL, MODERNA Y MINIMALISTA
        ==================================================================== */}
        <header className="bg-white/95 backdrop-blur border-b border-slate-200/80 sticky top-0 z-30 print:hidden">
          <div className="max-w-7xl mx-auto px-4 py-1.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                title="Clic para subir o cambiar el logo permanente de tu empresa"
                className="group relative h-8 min-w-[74px] max-w-[120px] px-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden transition shrink-0"
              >
                {companyProfile.empresaLogo ? (
                  <>
                    <img
                      src={companyProfile.empresaLogo}
                      alt="Logo Empresa"
                      className="max-h-6 max-w-[104px] object-contain"
                    />
                    <span className="absolute inset-0 bg-slate-900/75 opacity-0 group-hover:opacity-100 text-[9px] font-semibold text-white flex items-center justify-center transition">
                      Logo
                    </span>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                    <Upload className="w-3 h-3" />
                    <span>Subir logo</span>
                  </span>
                )}
              </button>

              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-xs sm:text-sm text-slate-800 tracking-tight truncate">
                  {config.proyecto}
                </span>
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 shrink-0">
                  #{config.codigo}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-400 shrink-0">
              {syncState === 'guardando' && <Cloud className="w-3.5 h-3.5 text-amber-500 animate-pulse" />}
              {syncState === 'sincronizado' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
              {syncState === 'error' && <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />}
              <span className="hidden sm:inline">
                {syncState === 'guardando' ? 'Guardando' : syncState === 'error' ? 'Error' : 'Sincronizado'}
              </span>
            </div>
          </div>
        </header>

        {/* ====================================================================
            HOJAS DE IMPRESIÓN DEDICADAS SEGÚN LA PÁGINA ACTIVA:
            1) PRESUPUESTO · 2) CRONOGRAMA GANTT · 3) MATERIALES · 4) RECETAS
        ==================================================================== */}
        {printMode === 'PRESUPUESTO' && (
          <div className="hidden print:block w-full max-w-5xl mx-auto p-6 text-neutral-900 bg-white">
                <img
                  src={companyProfile.empresaLogo}
                  alt="Logo Empresa"
                  className="max-h-16 max-w-[160px] object-contain shrink-0"
                />
              )}
              <div className="space-y-0.5">
                <div className="text-lg font-bold tracking-tight text-neutral-950 uppercase">
                  {nombreEmpresaImpresion}
                </div>
                {rutEmpresaImpresion && (
                  <div className="text-xs text-neutral-600">RUT: {rutEmpresaImpresion}</div>
                )}
                {direccionEmpresaImpresion && (
                  <div className="text-xs text-neutral-600">{direccionEmpresaImpresion}</div>
                )}
                <div className="text-xs text-neutral-600 flex flex-wrap gap-x-3">
                  {telefonoEmpresaImpresion && <span>Tel.: {telefonoEmpresaImpresion}</span>}
                  {correoEmpresaImpresion && <span>{correoEmpresaImpresion}</span>}
                </div>
              </div>
            </div>

            <div className="text-right space-y-1 shrink-0">
              <div className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500">
                Presupuesto N° {config.codigo || '—'}
              </div>
              <div className="text-base font-bold text-neutral-950 uppercase">
                {config.proyecto || 'Obra'}
              </div>
              <div className="text-xs text-neutral-600">
                Fecha: <strong className="text-neutral-900">{config.fechaPresupuesto || HOY_ISO}</strong>
              </div>
              <div className="text-xs text-neutral-600">
                Moneda: <strong className="text-neutral-900">{etiquetaMonedaCompleta(config.moneda)}</strong>
              </div>
            </div>
          </div>

          {/* Datos del Cliente */}
          <div className="grid grid-cols-4 gap-4 py-3.5 border-b border-neutral-300 text-xs">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-neutral-500 block">Cliente</span>
              <span className="font-semibold text-neutral-900">{config.comitente || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-neutral-500 block">Ubicación / Domicilio</span>
              <span className="font-semibold text-neutral-900">{config.domicilio || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-neutral-500 block">Teléfono</span>
              <span className="font-semibold text-neutral-900">{config.telefono || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-neutral-500 block">Correo</span>
              <span className="font-semibold text-neutral-900">{config.correo || '—'}</span>
            </div>
          </div>

          <table className="w-full text-xs mt-4 border-collapse">
            <thead>
              <tr className="border-b-2 border-neutral-900 text-[10px] uppercase tracking-wider text-neutral-600">
                <th className="py-2 pr-2 text-left w-9 font-semibold">N°</th>
                <th className="py-2 px-2 text-left w-48 font-semibold">Rubro</th>
                <th className="py-2 px-2 text-left font-semibold">Sub-rubro</th>
                <th className="py-2 px-2 text-center w-14 font-semibold">Unidad</th>
                <th className="py-2 px-2 text-right w-20 font-semibold">Cantidad</th>
                <th className="py-2 px-2 text-right w-24 font-semibold">Unitario</th>
                <th className="py-2 px-2 text-right w-28 font-semibold">Subtotal</th>
                <th className="py-2 pl-2 text-right w-24 font-semibold">LLSS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {(() => {
                const filasOrdenadas = [];
                rubrosActivosConSubrubros.forEach((g) => {
                  const nombreRubroLimpio = String(g.rubroNombre || '').replace(/^\d+\s*[.-]\s*/, '');
                  g.subrubros.forEach((sr) => {
                    filasOrdenadas.push({ sr, nombreRubroLimpio });
                  });
                });

                return filasOrdenadas.map(({ sr, nombreRubroLimpio }, idx) => {
                  const m = calcularMetricasSubrubro(sr);
                  const pUnitPrint = (m.pUnitUsd * factorMoneda).toLocaleString('es-UY', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                  });
                  return (
                    <tr key={sr.id}>
                      <td className="py-2 pr-2 text-neutral-500">{idx + 1}</td>
                      <td className="py-2 px-2 text-neutral-700 truncate max-w-[180px]">{nombreRubroLimpio}</td>
                      <td className="py-2 px-2 font-medium text-neutral-950">{sr.nombre}</td>
                      <td className="py-2 px-2 text-center text-neutral-600">{sr.unidad}</td>
                      <td className="py-2 px-2 text-right text-neutral-900">
                        {m.cant.toLocaleString('es-UY', { maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-2 px-2 text-right text-neutral-900">
                        {simboloMoneda(config.moneda)} {pUnitPrint}
                      </td>
                      <td className="py-2 px-2 text-right font-semibold text-neutral-950">
                        {fmtMoney(m.subUsd)}
                      </td>
                      <td className="py-2 pl-2 text-right text-neutral-700">
                        {fmtMoney(m.llssUsd)}
                      </td>
                    </tr>
                  );
                });
              })()}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-neutral-900">
                <td colSpan={6} className="pt-3 pb-1.5 px-2 text-right uppercase text-[11px] font-semibold text-neutral-600">
                  Subtotales
                </td>
                <td className="pt-3 pb-1.5 px-2 text-right font-bold text-neutral-950">
                  {fmtMoney(totalesObra.sumaSubtotales)}
                </td>
                <td className="pt-3 pb-1.5 pl-2 text-right font-semibold text-neutral-700">
                  {fmtMoney(totalesObra.llssMonto)}
                </td>
              </tr>
              <tr>
                <td colSpan={6} className="py-1.5 px-2 text-right uppercase text-[11px] font-semibold text-neutral-600">
                  Leyes Sociales — LLSS ({config.llssPct || 0}% s/ Mano de Obra)
                </td>
                <td className="py-1.5 px-2 text-right font-semibold text-neutral-900">
                  {fmtMoney(totalesObra.llssMonto)}
                </td>
                <td></td>
              </tr>
              <tr>
                <td colSpan={6} className="py-1.5 px-2 text-right uppercase text-[11px] font-semibold text-neutral-600">
                  IVA ({config.ivaPct || 0}% — {config.tipoObra === 'ADMINISTRACION' ? 'Administración' : 'Contrato'})
                </td>
                <td className="py-1.5 px-2 text-right font-semibold text-neutral-900">
                  {fmtMoney(totalesObra.ivaMonto)}
                </td>
                <td></td>
              </tr>
              <tr className="border-t-2 border-neutral-900">
                <td colSpan={6} className="py-3 px-2 text-right uppercase text-sm font-extrabold text-neutral-950">
                  Total Presupuesto de Obra
                </td>
                <td className="py-3 px-2 text-right text-sm font-extrabold text-neutral-950">
                  {fmtMoney(totalesObra.totalCostoObra)}
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>

          <div className="mt-16 pt-6 flex items-end justify-between text-xs">
            <div className="text-[11px] text-neutral-500">
              Validez del presupuesto: {config.vigenciaDias || 60} días · Modalidad:{' '}
              {config.tipoObra === 'ADMINISTRACION' ? 'Por Administración' : 'Por Contrato'}
            </div>
            <div className="w-72 border-t border-neutral-900 pt-2 text-center space-y-0.5">
              {representanteEmpresaImpresion && (
                <div className="font-bold text-neutral-950">{representanteEmpresaImpresion}</div>
              )}
              <div className="text-[11px] uppercase tracking-wider text-neutral-600">
                {nombreEmpresaImpresion}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IMPRESIÓN PDF DEL CRONOGRAMA GANTT: DATOS DE OBRA, N°, SUB-RUBRO, FECHA INICIO, FECHA FINAL, BARRAS Y ARRIBA SOLO SEMANAS */}
      {printMode === 'GANTT' && (
        <div className="hidden print:block w-full max-w-6xl mx-auto p-5 text-neutral-900 bg-white">
          <div className="flex items-start justify-between gap-6 pb-4 border-b-2 border-neutral-900">
            <div className="flex items-start gap-4">
              {companyProfile.empresaLogo && (
                <img
                  src={companyProfile.empresaLogo}
                  alt="Logo Empresa"
                  className="max-h-14 max-w-[140px] object-contain shrink-0"
                />
              )}
              <div>
                <div className="text-base font-bold uppercase text-neutral-950">{nombreEmpresaImpresion}</div>
                <div className="text-xs text-neutral-600">
                  Cliente: <strong>{config.comitente || '—'}</strong> · Domicilio: {config.domicilio || '—'}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500">
                Cronograma Gantt · Presupuesto N° {config.codigo || '—'}
              </div>
              <div className="text-sm font-bold uppercase text-neutral-950">{config.proyecto || 'Obra'}</div>
              <div className="text-xs text-neutral-600">
                Inicio estimado: <strong>{formatearFechaCorta(config.fechaInicioObra || HOY_ISO)}</strong>
              </div>
            </div>
          </div>

          <table className="w-full text-[11px] mt-4 border-collapse">
            <thead>
              <tr className="border-b-2 border-neutral-900 text-[10px] uppercase text-neutral-700">
                <th className="py-2 pr-1 text-left w-7 font-bold">N°</th>
                <th className="py-2 px-2 text-left min-w-[180px] font-bold">Sub-rubro</th>
                <th className="py-2 px-1.5 text-center w-20 font-bold">Fecha Inicio</th>
                <th className="py-2 px-1.5 text-center w-20 font-bold">Fecha Final</th>
                {datosGanttCalculados.semanas.map((sem) => (
                  <th key={sem} className="py-2 px-0.5 text-center min-w-[22px] border-l border-neutral-300 font-bold">
                    S{sem}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {datosGanttCalculados.tareas.map((tarea) => {
                const maxSem = datosGanttCalculados.semanas.length;
                const celdas = [];
                let s = 1;
                while (s <= maxSem) {
                  if (s === tarea.semanaInicio) {
                    const span = Math.min(tarea.semanasDuracion, maxSem - s + 1);
                    celdas.push(
                      <td key={s} colSpan={span} className="px-0.5 py-1.5 border-l border-neutral-200">
                        <div className="h-5 rounded bg-neutral-800 text-white text-[10px] font-bold flex items-center justify-center">
                          {tarea.cuadrillaDia}
                        </div>
                      </td>
                    );
                    s += span;
                  } else {
                    celdas.push(<td key={s} className="py-1.5 border-l border-neutral-200"></td>);
                    s += 1;
                  }
                }

                return (
                  <tr key={tarea.id}>
                    <td className="py-1.5 pr-1 text-neutral-500 font-semibold">{tarea.numero}</td>
                    <td className="py-1.5 px-2 font-medium text-neutral-950 truncate max-w-[220px]">
                      {tarea.nombre}
                    </td>
                    <td className="py-1.5 px-1.5 text-center text-neutral-700">
                      {formatearFechaCorta(tarea.fechaInicioIso)}
                    </td>
                    <td className="py-1.5 px-1.5 text-center text-neutral-700">
                      {formatearFechaCorta(tarea.fechaFinIso)}
                    </td>
                    {celdas}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* IMPRESIÓN PDF DE LISTA DE MATERIALES (SIN MANO DE OBRA, ORDENADA POR FAMILIAS SIN TÍTULOS) */}
      {printMode === 'MATERIALES' && (
        <div className="hidden print:block w-full max-w-4xl mx-auto p-6 text-neutral-900 bg-white">
          <div className="flex items-start justify-between gap-6 pb-4 border-b-2 border-neutral-900">
            <div className="flex items-start gap-4">
              {companyProfile.empresaLogo && (
                <img
                  src={companyProfile.empresaLogo}
                  alt="Logo Empresa"
                  className="max-h-14 max-w-[140px] object-contain shrink-0"
                />
              )}
              <div>
                <div className="text-base font-bold uppercase text-neutral-950">{nombreEmpresaImpresion}</div>
                <div className="text-xs text-neutral-600">
                  Obra: <strong>{config.proyecto || '—'}</strong> · Cliente: {config.comitente || '—'}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500">
                Listado de Materiales · Presupuesto N° {config.codigo || '—'}
              </div>
              <div className="text-xs text-neutral-600">
                Fecha: <strong>{config.fechaPresupuesto || HOY_ISO}</strong> (incl. +{config.desperdicioMatPct ?? 5}% desperdicio)
              </div>
            </div>
          </div>

          <table className="w-full text-xs mt-4 border-collapse">
            <thead>
              <tr className="border-b-2 border-neutral-900 text-[10px] uppercase tracking-wider text-neutral-600">
                <th className="py-2 pr-2 text-left w-10 font-semibold">N°</th>
                <th className="py-2 px-2 text-left font-semibold">Material</th>
                <th className="py-2 px-2 text-center w-24 font-semibold">Unidad</th>
                <th className="py-2 pl-2 text-right w-32 font-semibold">Cantidad</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {listaMaterialesImpresion.map((mat, idx) => (
                <tr key={mat.id}>
                  <td className="py-2 pr-2 text-neutral-500">{idx + 1}</td>
                  <td className="py-2 px-2 font-medium text-neutral-950">{mat.nombre}</td>
                  <td className="py-2 px-2 text-center text-neutral-600">{mat.unidad}</td>
                  <td className="py-2 pl-2 text-right font-semibold text-neutral-950">
                    {mat.cantidadObra.toLocaleString('es-UY', { maximumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ====================================================================
          CONTENIDO INTERACTIVO EN PANTALLA
      ==================================================================== */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-4 space-y-4 print:hidden">
        {/* ====================================================================
            INDICADORES COMPACTOS (30% DEL TAMAÑO ORIGINAL)
        ==================================================================== */}
        {!isAdminSession && vistaActiva !== 5 && (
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
              sub={`Desp. +${config.desperdicioMatPct ?? 5}%`}
            />
            <CompactKpiButton
              label="Mano de Obra"
              value={fmtMoney(totalesObra.totalManoObra)}
              sub={`${totalesObra.totalJornalesMO} jornales · LLSS ${config.llssPct ?? 71.8}%`}
            />
            <CompactKpiButton
              label="Beneficio"
              value={fmtMoney(totalesObra.beneficio)}
              sub={`Margen ${config.beneficioPct ?? 20}%`}
            />
            <CompactKpiButton
              label="Total Final"
              value={fmtMoney(totalesObra.totalCostoObra)}
              sub={`c/ LLSS + IVA ${config.ivaPct ?? 22}%`}
              highlight
            />
          </section>
        )}

        {/* ====================================================================
            PESTAÑA "OBRA": DATOS DE EMPRESA GUARDADOS POR DEFECTO + OBRA Y CLIENTE
        ==================================================================== */}
        {vistaActiva === 6 && (
          <section className="space-y-4">
            <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-blue-300">
                    Datos de Empresa (quedan guardados por defecto), Obra, Cliente e Indicadores Globales
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Desplegables solo en Moneda y Tipo de Obra; el resto son casilleros simples (por defecto: LLSS 71.8 · IVA 22 · Beneficio 20 · Desperdicio 5 · Rendimiento 90).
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

              {/* DATOS DE EMPRESA PERSISTENTES */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-emerald-300 uppercase">Nombre de Empresa</label>
                  <input
                    type="text"
                    value={config.empresaNombre ?? ''}
                    onChange={(e) => actualizarCampoEmpresaEnObraYPerfil('empresaNombre', e.target.value)}
                    placeholder="Empresa o Estudio"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-emerald-300 uppercase">Representante (Firma)</label>
                  <input
                    type="text"
                    value={config.empresaRepresentante ?? ''}
                    onChange={(e) => actualizarCampoEmpresaEnObraYPerfil('empresaRepresentante', e.target.value)}
                    placeholder="Nombre de quien firma"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-emerald-300 uppercase">RUT de la Empresa</label>
                  <input
                    type="text"
                    value={config.empresaRut ?? ''}
                    onChange={(e) => actualizarCampoEmpresaEnObraYPerfil('empresaRut', e.target.value)}
                    placeholder="N° de RUT"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-emerald-300 uppercase">Dirección Empresa</label>
                  <input
                    type="text"
                    value={config.empresaDireccion ?? ''}
                    onChange={(e) => actualizarCampoEmpresaEnObraYPerfil('empresaDireccion', e.target.value)}
                    placeholder="Dirección comercial"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-emerald-300 uppercase">Correo Empresa</label>
                  <input
                    type="text"
                    value={config.empresaCorreo ?? ''}
                    onChange={(e) => actualizarCampoEmpresaEnObraYPerfil('empresaCorreo', e.target.value)}
                    placeholder="correo@empresa.com"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-emerald-300 uppercase">Teléfono Empresa</label>
                  <input
                    type="text"
                    value={config.empresaTelefono ?? ''}
                    onChange={(e) => actualizarCampoEmpresaEnObraYPerfil('empresaTelefono', e.target.value)}
                    placeholder="Teléfono"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* DATOS DE OBRA Y CLIENTE */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Nombre Obra / Proyecto</label>
                  <input
                    type="text"
                    value={config.proyecto || ''}
                    onChange={(e) => setConfig({ ...config, proyecto: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Cliente</label>
                  <input
                    type="text"
                    value={config.comitente || ''}
                    onChange={(e) => setConfig({ ...config, comitente: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Domicilio de Obra</label>
                  <input
                    type="text"
                    value={config.domicilio || ''}
                    onChange={(e) => setConfig({ ...config, domicilio: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Teléfono Cliente</label>
                  <input
                    type="text"
                    value={config.telefono || ''}
                    onChange={(e) => setConfig({ ...config, telefono: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Correo Cliente</label>
                  <input
                    type="text"
                    value={config.correo || ''}
                    onChange={(e) => setConfig({ ...config, correo: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Fecha Fija Presup.</label>
                  <input
                    type="date"
                    value={config.fechaPresupuesto || HOY_ISO}
                    onChange={(e) => setConfig({ ...config, fechaPresupuesto: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* INDICADORES GLOBALES */}
              <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-semibold text-blue-300 uppercase">Moneda</label>
                  <select
                    value={config.moneda || 'USD'}
                    onChange={(e) => cambiarMonedaActiva(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-2.5 py-2 text-sm"
                  >
                    <option value="USD">USD</option>
                    <option value="URU">$ URU</option>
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
                  <label className="text-[11px] font-semibold text-amber-300 uppercase">LLSS % (MO)</label>
                  <DecimalTextInput
                    value={config.llssPct ?? 71.8}
                    onValueChange={(num) => setConfig({ ...config, llssPct: num })}
                    className="mt-1 w-full rounded-lg border border-amber-500/60 bg-slate-800 text-white px-3 py-2 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">IVA %</label>
                  <DecimalTextInput
                    value={config.ivaPct ?? 22}
                    onValueChange={(num) => setConfig({ ...config, ivaPct: num })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Beneficio %</label>
                  <DecimalTextInput
                    value={config.beneficioPct ?? 20}
                    onValueChange={(num) => setConfig({ ...config, beneficioPct: num })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Desperdicio %</label>
                  <DecimalTextInput
                    value={config.desperdicioMatPct ?? 5}
                    onValueChange={(num) => setConfig({ ...config, desperdicioMatPct: num })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Rendimiento %</label>
                  <DecimalTextInput
                    value={config.rendimientoMoPct ?? 90}
                    onValueChange={(num) => setConfig({ ...config, rendimientoMoPct: num || 90 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">TC $ UYU/USD</label>
                  <DecimalTextInput
                    value={config.tcUyu ?? 42.5}
                    onValueChange={(num) => setConfig({ ...config, tcUyu: num || 42.5 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">UI BROU ($)</label>
                  <DecimalTextInput
                    value={config.valorUiBrou ?? 6.18}
                    onValueChange={(num) => setConfig({ ...config, valorUiBrou: num || 6.18 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Superficie m²</label>
                  <DecimalTextInput
                    value={config.superficie ?? 120}
                    onValueChange={(num) => setConfig({ ...config, superficie: num })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ====================================================================
            PESTAÑA "INSUMOS":
            - VALIDACIÓN DE CAMBIOS DE PRECIOS DE INSUMOS
            - DOBLE CLIC SOBRE EL INSUMO PARA CAMBIAR EL NOMBRE (VALIDA OTROS PRESUPUESTOS)
            - DOS PLANILLAS: UNA EN USD Y OTRA PARA $ URUGUAYOS
        ==================================================================== */}
        {vistaActiva === 2 && (
          <section className="space-y-4">
            {/* BANDEJA DE VALIDACIÓN DE CAMBIOS DE PRECIOS EN INSUMOS */}
            {isAdminSession &&
              proposals.filter((p) => p.tipoPropuesta === 'PRECIO_INSUMO' && p.status === 'PENDIENTE').length > 0 && (
                <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 space-y-2.5 shadow-sm">
                  <div className="text-xs font-extrabold uppercase text-amber-900">
                    Cambios de precios de insumos pendientes de validar
                  </div>
                  <div className="divide-y divide-amber-200 bg-white rounded-xl border border-amber-200">
                    {proposals
                      .filter((p) => p.tipoPropuesta === 'PRECIO_INSUMO' && p.status === 'PENDIENTE')
                      .map((prop) => (
                        <div key={prop.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="font-bold text-slate-900">{prop.insumoNombre}</span>{' '}
                            <span className="text-slate-500">({prop.insumoUnidad})</span> · Empresa:{' '}
                            <strong>{prop.ownerNombre}</strong>
                            <div className="text-[11px] text-slate-600 mt-0.5">
                              Anterior: <strong>US$ {Number(prop.precioAnteriorUsd || 0).toFixed(2)}</strong> → Nuevo propuesto:{' '}
                              <strong className="text-emerald-700">
                                US$ {Number(prop.precioNuevoUsd || 0).toFixed(2)} ($ {((Number(prop.precioNuevoUsd) || 0) * (parseNumeroSeguro(config.tcUyu) || 42.5)).toFixed(2)} UYU)
                              </strong>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => validarCambioPrecioInsumoAdmin(prop)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                            >
                              Validar cambio de precio
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (db) {
                                  await setDoc(
                                    doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', prop.id),
                                    { status: 'DESCARTADO', reviewedAt: new Date().toISOString() },
                                    { merge: true }
                                  );
                                }
                                setProposals((prev) =>
                                  prev.map((x) => (x.id === prop.id ? { ...x, status: 'DESCARTADO' } : x))
                                );
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                            >
                              Descartar
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3 bg-slate-50">
                <div>
                  <h2 className="font-bold text-slate-800 text-sm">
                    Insumos y Materiales — Doble Planilla (Dólares US$ y Pesos Uruguayos $)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    <strong>Doble clic sobre cualquier nombre</strong> para corregirlo: al abrir otros presupuestos con el nombre anterior lo valida automáticamente al nuevo nombre.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs">
                    <span className="text-slate-500 font-semibold">TC $ UYU:</span>
                    <DecimalTextInput
                      value={config.tcUyu ?? 42.5}
                      onValueChange={(num) => setConfig((prev) => ({ ...prev, tcUyu: num || 42.5 }))}
                      className="w-14 text-right font-bold text-slate-800 focus:outline-none"
                    />
                  </div>

                  {!isAdminSession && (
                    <button
                      type="button"
                      onClick={() => setMostrarTodosInsumos((v) => !v)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold"
                    >
                      {mostrarTodosInsumos ? 'Ver solo vinculados al presupuesto' : 'Ver todo el catálogo'}
                    </button>
                  )}

                  {!isAdminSession && (
                    <button
                      type="button"
                      onClick={() => dispararImpresion('MATERIALES')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Imprimir Lista de Materiales</span>
                    </button>
                  )}
                </div>
              </div>

              {(() => {
                const tcUyuActual = parseNumeroSeguro(config.tcUyu) || 42.5;
                const listaTabla = isAdminSession || mostrarTodosInsumos ? insumosEfectivos : insumosParaMostrar;

                if (listaTabla.length === 0) {
                  return (
                    <div className="p-8 text-center space-y-2 text-xs text-slate-500">
                      <div className="font-bold text-slate-700">
                        No hay insumos vinculados al presupuesto todavía
                      </div>
                      <p>
                        Cargá sub-rubros en <strong>Presupuesto</strong> o tocá{' '}
                        <button
                          type="button"
                          onClick={() => setMostrarTodosInsumos(true)}
                          className="text-blue-600 font-bold hover:underline"
                        >
                          Ver todo el catálogo
                        </button>{' '}
                        para editar precios en USD y $ Uruguayos.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="p-4 grid grid-cols-1 xl:grid-cols-2 gap-4">
                    {/* PLANILLA 1: DÓLARES (USD) */}
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="bg-slate-900 text-white px-3.5 py-2 text-xs font-bold flex items-center justify-between">
                        <span>Planilla 1 — Precios en Dólares (US$)</span>
                        <span className="text-[11px] text-slate-300">{listaTabla.length} ítems</span>
                      </div>
                      <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-100 text-[10px] uppercase text-slate-600 border-b sticky top-0">
                            <tr>
                              <th className="text-left px-3 py-2">Insumo (doble clic renombra)</th>
                              <th className="text-center px-2 py-2 w-16">Unidad</th>
                              <th className="text-right px-3 py-2 w-28">Precio (US$)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {listaTabla.map((ins) => (
                              <tr key={`usd-${ins.id}`} className="hover:bg-slate-50">
                                <td className="px-3 py-1.5">
                                  {editingInsumoId === ins.id ? (
                                    <input
                                      autoFocus
                                      type="text"
                                      value={editingInsumoNombre}
                                      onChange={(e) => setEditingInsumoNombre(e.target.value)}
                                      onBlur={() => guardarRenombradoInsumoGlobal(ins, editingInsumoNombre)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') guardarRenombradoInsumoGlobal(ins, editingInsumoNombre);
                                        if (e.key === 'Escape') setEditingInsumoId(null);
                                      }}
                                      className="w-full rounded border border-blue-500 bg-blue-50 px-2 py-1 font-bold text-slate-900"
                                    />
                                  ) : (
                                    <div
                                      onDoubleClick={() => {
                                        setEditingInsumoId(ins.id);
                                        setEditingInsumoNombre(ins.nombre);
                                      }}
                                      title="Doble clic para cambiar el nombre"
                                      className="font-medium text-slate-800 cursor-pointer hover:text-blue-700 select-none"
                                    >
                                      {ins.nombre}
                                    </div>
                                  )}
                                </td>
                                <td className="px-2 py-1.5 text-center text-slate-500 font-semibold">{ins.unidad}</td>
                                <td className="px-3 py-1.5">
                                  <DecimalTextInput
                                    value={Number((ins.precioEfectivo || 0).toFixed(2))}
                                    onValueChange={(num) => actualizarPrecioInsumoConValidacion(ins, num)}
                                    className="w-full text-right rounded-lg border border-slate-200 px-2 py-1 font-bold text-slate-900"
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
          </div>
        )}

        {/* IMPRESIÓN PDF DE RECETAS (CUANDO SE IMPRIME DESDE LA PÁGINA RECETAS) */}
        {printMode === 'RECETAS' && (
          <div className="hidden print:block w-full max-w-4xl mx-auto p-6 text-neutral-900 bg-white">
            <div className="flex items-start justify-between gap-6 pb-4 border-b-2 border-neutral-900">
              <div className="flex items-start gap-4">
                {companyProfile.empresaLogo && (
                  <img
                    src={companyProfile.empresaLogo}
                    alt="Logo Empresa"
                    className="max-h-14 max-w-[140px] object-contain shrink-0"
                  />
                )}
                <div>
                  <div className="text-base font-bold uppercase text-neutral-950">{nombreEmpresaImpresion}</div>
                  <div className="text-xs text-neutral-600">
                    Obra: <strong>{config.proyecto || '—'}</strong>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500">
                  Listado de Sub-rubros y Unitarios
                </div>
                <div className="text-xs text-neutral-600">
                  Moneda: <strong>{etiquetaMonedaCompleta(config.moneda)}</strong>
                </div>
              </div>
            </div>

            <table className="w-full text-xs mt-4 border-collapse">
              <thead>
                <tr className="border-b-2 border-neutral-900 text-[10px] uppercase tracking-wider text-neutral-600">
                  <th className="py-2 pr-2 text-left w-10 font-semibold">N°</th>
                  <th className="py-2 px-2 text-left font-semibold">Sub-rubro</th>
                  <th className="py-2 px-2 text-center w-20 font-semibold">Unidad</th>
                  <th className="py-2 pl-2 text-right w-32 font-semibold">Unitario</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {recetasEfectivas.map((rec, idx) => {
                  const desglose = calcularDesgloseUnitarioReceta(rec);
                  return (
                    <tr key={rec.id}>
                      <td className="py-1.5 pr-2 text-neutral-500">{idx + 1}</td>
                      <td className="py-1.5 px-2 font-medium text-neutral-950">{rec.rubro}</td>
                      <td className="py-1.5 px-2 text-center text-neutral-600">{rec.unidad}</td>
                      <td className="py-1.5 pl-2 text-right font-semibold text-neutral-950">
                        {fmtMoney(desglose.unitarioConBeneficio, 2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ====================================================================
            CONTENIDO INTERACTIVO EN PANTALLA
        ==================================================================== */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-2.5 space-y-2.5 print:hidden">
          {/* ====================================================================
              CARTELES DE COSTOS MÁS CHICOS Y COMPACTOS
          ==================================================================== */}
          {!isAdminSession && vistaActiva !== 5 && (
            <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
              <CompactKpiButton
                label="Costo Directo"
                value={fmtMoney(totalesObra.costoDirecto)}
                sub={`${rubrosActivosConSubrubros.length} rubros`}
              />
              <CompactKpiButton
                label="Neto"
                value={fmtMoney(totalesObra.neto)}
                sub="Sin imp."
              />
              <CompactKpiButton
                label="Materiales"
                value={fmtMoney(totalesObra.totalMateriales)}
                sub={`Desp. +${config.desperdicioMatPct ?? 5}%`}
              />
              <CompactKpiButton
                label="Mano de Obra"
                value={fmtMoney(totalesObra.totalManoObra)}
                sub={`${totalesObra.totalJornalesMO} jorn. · LLSS ${config.llssPct ?? 71.8}%`}
              />
              <CompactKpiButton
                label="Beneficio"
                value={fmtMoney(totalesObra.beneficio)}
                sub={`Margen ${config.beneficioPct ?? 20}%`}
              />
              <CompactKpiButton
                label="Total Final"
                value={fmtMoney(totalesObra.totalCostoObra)}
                sub={`LLSS + IVA ${config.ivaPct ?? 22}%`}
                highlight
              />
            </section>
          )}

          {/* ====================================================================
              PESTAÑA "OBRA": TODOS LOS TÍTULOS UNIFICADOS CON EL CELESTE DE MONEDA
          ==================================================================== */}
          {vistaActiva === 6 && (
            <section className="space-y-3">
              <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 p-5 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider text-blue-300">
                      Datos de Empresa, Obra, Cliente e Indicadores Globales
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Los datos de empresa quedan guardados por defecto. Valores base: LLSS 71.8 · IVA 22 · Beneficio 20 · Desperdicio 5 · Rendimiento 90.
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

                {/* DATOS DE EMPRESA PERSISTENTES (TÍTULOS EN CELESTE DE MONEDA) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Nombre de Empresa</label>
                    <input
                      type="text"
                      value={config.empresaNombre ?? ''}
                      onChange={(e) => actualizarCampoEmpresaEnObraYPerfil('empresaNombre', e.target.value)}
                      placeholder="Empresa o Estudio"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Representante (Firma)</label>
                    <input
                      type="text"
                      value={config.empresaRepresentante ?? ''}
                      onChange={(e) => actualizarCampoEmpresaEnObraYPerfil('empresaRepresentante', e.target.value)}
                      placeholder="Nombre de quien firma"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">RUT de la Empresa</label>
                    <input
                      type="text"
                      value={config.empresaRut ?? ''}
                      onChange={(e) => actualizarCampoEmpresaEnObraYPerfil('empresaRut', e.target.value)}
                      placeholder="N° de RUT"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Dirección Empresa</label>
                    <input
                      type="text"
                      value={config.empresaDireccion ?? ''}
                      onChange={(e) => actualizarCampoEmpresaEnObraYPerfil('empresaDireccion', e.target.value)}
                      placeholder="Dirección comercial"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Correo Empresa</label>
                    <input
                      type="text"
                      value={config.empresaCorreo ?? ''}
                      onChange={(e) => actualizarCampoEmpresaEnObraYPerfil('empresaCorreo', e.target.value)}
                      placeholder="correo@empresa.com"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Teléfono Empresa</label>
                    <input
                      type="text"
                      value={config.empresaTelefono ?? ''}
                      onChange={(e) => actualizarCampoEmpresaEnObraYPerfil('empresaTelefono', e.target.value)}
                      placeholder="Teléfono"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {/* DATOS DE OBRA Y CLIENTE (TÍTULOS EN CELESTE DE MONEDA) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Nombre Obra / Proyecto</label>
                    <input
                      type="text"
                      value={config.proyecto || ''}
                      onChange={(e) => setConfig({ ...config, proyecto: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Cliente</label>
                    <input
                      type="text"
                      value={config.comitente || ''}
                      onChange={(e) => setConfig({ ...config, comitente: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Domicilio de Obra</label>
                    <input
                      type="text"
                      value={config.domicilio || ''}
                      onChange={(e) => setConfig({ ...config, domicilio: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Teléfono Cliente</label>
                    <input
                      type="text"
                      value={config.telefono || ''}
                      onChange={(e) => setConfig({ ...config, telefono: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Correo Cliente</label>
                    <input
                      type="text"
                      value={config.correo || ''}
                      onChange={(e) => setConfig({ ...config, correo: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Fecha Fija Presup.</label>
                    <input
                      type="date"
                      value={config.fechaPresupuesto || HOY_ISO}
                      onChange={(e) => setConfig({ ...config, fechaPresupuesto: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {/* INDICADORES GLOBALES (TÍTULOS EN CELESTE DE MONEDA) */}
                <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-3 pt-1">
                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Moneda</label>
                    <select
                      value={config.moneda === 'ARS' ? 'USD' : config.moneda || 'USD'}
                      onChange={(e) => cambiarMonedaActiva(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-2.5 py-2 text-sm"
                    >
                      <option value="USD">USD</option>
                      <option value="URU">$ URU</option>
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
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">LLSS % (MO)</label>
                    <DecimalTextInput
                      value={config.llssPct ?? 71.8}
                      onValueChange={(num) => setConfig({ ...config, llssPct: num })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm font-semibold"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">IVA %</label>
                    <DecimalTextInput
                      value={config.ivaPct ?? 22}
                      onValueChange={(num) => setConfig({ ...config, ivaPct: num })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Beneficio %</label>
                    <DecimalTextInput
                      value={config.beneficioPct ?? 20}
                      onValueChange={(num) => setConfig({ ...config, beneficioPct: num })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Desperdicio %</label>
                    <DecimalTextInput
                      value={config.desperdicioMatPct ?? 5}
                      onValueChange={(num) => setConfig({ ...config, desperdicioMatPct: num })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Rendimiento %</label>
                    <DecimalTextInput
                      value={config.rendimientoMoPct ?? 90}
                      onValueChange={(num) => setConfig({ ...config, rendimientoMoPct: num || 90 })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">TC $ UYU/USD</label>
                    <DecimalTextInput
                      value={config.tcUyu ?? 42.5}
                      onValueChange={(num) => setConfig({ ...config, tcUyu: num || 42.5 })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">UI BROU ($)</label>
                    <DecimalTextInput
                      value={config.valorUiBrou ?? 6.18}
                      onValueChange={(num) => setConfig({ ...config, valorUiBrou: num || 6.18 })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Superficie m²</label>
                    <DecimalTextInput
                      value={config.superficie ?? 120}
                      onValueChange={(num) => setConfig({ ...config, superficie: num })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ====================================================================
              PESTAÑA "INSUMOS":
              UNA SOLA PLANILLA CON CAMBIO ARBITRARIO ENTRE $ (UYU) Y USD ARRIBA
          ==================================================================== */}
          {vistaActiva === 2 && (
            <section className="space-y-3">
              {isAdminSession &&
                proposals.filter((p) => p.tipoPropuesta === 'PRECIO_INSUMO' && p.status === 'PENDIENTE').length > 0 && (
                  <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 space-y-2 shadow-xs">
                    <div className="text-xs font-extrabold uppercase text-amber-900">
                      Cambios de precios de insumos pendientes de validar
                    </div>
                    <div className="divide-y divide-amber-200 bg-white rounded-lg border border-amber-200">
                      {proposals
                        .filter((p) => p.tipoPropuesta === 'PRECIO_INSUMO' && p.status === 'PENDIENTE')
                        .map((prop) => (
                          <div key={prop.id} className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div>
                              <span className="font-bold text-slate-900">{prop.insumoNombre}</span>{' '}
                              <span className="text-slate-500">({prop.insumoUnidad})</span> · Empresa:{' '}
                              <strong>{prop.ownerNombre}</strong>
                              <div className="text-[11px] text-slate-600">
                                Anterior: <strong>US$ {Number(prop.precioAnteriorUsd || 0).toFixed(2)}</strong> → Nuevo:{' '}
                                <strong className="text-emerald-700">
                                  US$ {Number(prop.precioNuevoUsd || 0).toFixed(2)} ($ {((Number(prop.precioNuevoUsd) || 0) * (parseNumeroSeguro(config.tcUyu) || 42.5)).toFixed(2)})
                                </strong>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => validarCambioPrecioInsumoAdmin(prop)}
                                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                              >
                                Validar cambio de precio
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (db) {
                                    await setDoc(
                                      doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', prop.id),
                                      { status: 'DESCARTADO', reviewedAt: new Date().toISOString() },
                                      { merge: true }
                                    );
                                  }
                                  setProposals((prev) =>
                                    prev.map((x) => (x.id === prop.id ? { ...x, status: 'DESCARTADO' } : x))
                                  );
                                }}
                                className="px-2.5 py-1 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                              >
                                Descartar
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 bg-slate-50">
                  <div>
                    <h2 className="font-bold text-slate-800 text-xs sm:text-sm">
                      Insumos y Materiales
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Cambiá entre <strong>$</strong> y <strong>USD</strong> para verificar o cargar precios (quedan grabados en base única). Doble clic en el nombre para renombrar.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* CONMUTADOR $ / USD PARA LA PLANILLA ÚNICA DE INSUMOS */}
                    <div className="inline-flex items-center p-0.5 rounded-xl border border-slate-200 bg-slate-100 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setMonedaInsumos('URU')}
                        className={`px-3 py-1 rounded-lg transition ${
                          monedaInsumos === 'URU'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        $ (Pesos)
                      </button>
                      <button
                        type="button"
                        onClick={() => setMonedaInsumos('USD')}
                        className={`px-3 py-1 rounded-lg transition ${
                          monedaInsumos === 'USD'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        USD
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs">
                      <span className="text-slate-500 font-semibold">TC $:</span>
                      <DecimalTextInput
                        value={config.tcUyu ?? 42.5}
                        onValueChange={(num) => setConfig((prev) => ({ ...prev, tcUyu: num || 42.5 }))}
                        className="w-14 text-right font-bold text-slate-800 focus:outline-none"
                      />
                    </div>

                    {!isAdminSession && (
                      <button
                        type="button"
                        onClick={() => setMostrarTodosInsumos((v) => !v)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold"
                      >
                        {mostrarTodosInsumos ? 'Solo vinculados' : 'Ver todo el catálogo'}
                      </button>
                    )}
                  </div>
                </div>

                {(() => {
                  const tcUyuActual = parseNumeroSeguro(config.tcUyu) || 42.5;
                  const esPesos = monedaInsumos === 'URU';
                  const factorIns = esPesos ? tcUyuActual : 1;
                  const listaTabla = isAdminSession || mostrarTodosInsumos ? insumosEfectivos : insumosParaMostrar;

                  if (listaTabla.length === 0) {
                    return (
                      <div className="p-8 text-center space-y-2 text-xs text-slate-500">
                        <div className="font-bold text-slate-700">
                          No hay insumos vinculados al presupuesto todavía
                        </div>
                        <p>
                          Cargá sub-rubros en <strong>Presupuesto</strong> o tocá{' '}
                          <button
                            type="button"
                            onClick={() => setMostrarTodosInsumos(true)}
                            className="text-blue-600 font-bold hover:underline"
                          >
                            Ver todo el catálogo
                          </button>{' '}
                          para verificar o cargar precios en $ o USD.
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="overflow-x-auto max-h-[calc(100vh-220px)] overflow-y-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-100 text-[10px] uppercase text-slate-600 border-b sticky top-0 z-10">
                          <tr>
                            <th className="text-left px-3 py-2 w-12">N°</th>
                            <th className="text-left px-3 py-2">Material / Insumo (doble clic renombra)</th>
                            <th className="text-center px-2 py-2 w-20">Unidad</th>
                            {!isAdminSession && (
                              <th className="text-right px-3 py-2 w-28">Cant. en Obra</th>
                            )}
                            <th className="text-right px-4 py-2 w-36">
                              Precio ({esPesos ? '$ UYU' : 'USD'})
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {listaTabla.map((ins, idx) => {
                            const precioMostrado = Number(((ins.precioEfectivo || 0) * factorIns).toFixed(2));
                            const cantObra = insumosVinculadosMap.get(ins.id) || 0;
                            return (
                              <tr key={ins.id} className="hover:bg-slate-50">
                                <td className="px-3 py-1.5 text-slate-400 font-semibold">{idx + 1}</td>
                                <td className="px-3 py-1.5">
                                  {editingInsumoId === ins.id ? (
                                    <input
                                      autoFocus
                                      type="text"
                                      value={editingInsumoNombre}
                                      onChange={(e) => setEditingInsumoNombre(e.target.value)}
                                      onBlur={() => guardarRenombradoInsumoGlobal(ins, editingInsumoNombre)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') guardarRenombradoInsumoGlobal(ins, editingInsumoNombre);
                                        if (e.key === 'Escape') setEditingInsumoId(null);
                                      }}
                                      className="w-full rounded border border-blue-500 bg-blue-50 px-2 py-1 font-bold text-slate-900"
                                    />
                                  ) : (
                                    <div
                                      onDoubleClick={() => {
                                        setEditingInsumoId(ins.id);
                                        setEditingInsumoNombre(ins.nombre);
                                      }}
                                      title="Doble clic para cambiar el nombre"
                                      className="font-medium text-slate-800 cursor-pointer hover:text-blue-700 select-none"
                                    >
                                      {ins.nombre}
                                    </div>
                                  )}
                                </td>
                                <td className="px-2 py-1.5 text-center text-slate-500 font-semibold">
                                  {ins.unidad}
                                </td>
                                {!isAdminSession && (
                                  <td className="px-3 py-1.5 text-right text-slate-600 font-medium">
                                    {cantObra > 0
                                      ? cantObra.toLocaleString('es-UY', { maximumFractionDigits: 2 })
                                      : '—'}
                                  </td>
                                )}
                                <td className="px-4 py-1.5">
                                  <DecimalTextInput
                                    value={precioMostrado}
                                    onValueChange={(num) =>
                                      actualizarPrecioInsumoConValidacion(
                                        ins,
                                        esPesos ? num / tcUyuActual : num
                                      )
                                    }
                                    className="w-full text-right rounded-lg border border-slate-200 px-2.5 py-1 font-bold text-slate-900"
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>
            </section>
          )}

          {/* ====================================================================
              PESTAÑA "RECETAS":
              - FILTRO Y TÍTULOS (N° / SUB-RUBRO / UNIDAD / UNITARIO) FIJOS ARRIBA
              - SIN RUBRO PADRE EN EL LISTADO INFERIOR (SOLO SUB-RUBRO)
              - BARRA DESPLAZADORA AFECTA SOLO A LA LISTA DE SUB-RUBROS
          ==================================================================== */}
          {vistaActiva === 3 && (
            <section className="space-y-2.5">
              {proposals.filter((p) => p.tipoPropuesta !== 'PRECIO_INSUMO' && p.status === 'PENDIENTE' && p.receta)
                .length > 0 && (
                <div className="bg-amber-50 border border-amber-400 rounded-xl p-3 space-y-2 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase text-amber-950">
                      Rubros de Empresas Pendientes para Validar
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {proposals
                      .filter((p) => p.tipoPropuesta !== 'PRECIO_INSUMO' && p.status === 'PENDIENTE' && p.receta)
                      .map((prop) => {
                        const editandoProp = propuestaEditId === prop.id && propuestaRecetaDraft;
                        const recMostrar = editandoProp ? propuestaRecetaDraft : prop.receta;

                        return (
                          <div key={prop.id} className="bg-white rounded-lg border border-amber-200 p-2.5 space-y-2 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-bold text-slate-900">{recMostrar?.rubro}</span>
                                <span className="ml-2 text-slate-500 font-semibold">
                                  ({recMostrar?.unidad || 'm²'})
                                </span>
                                <span className="ml-2 text-[11px] text-slate-400">
                                  · {prop.ownerNombre || prop.ownerEmail || 'Empresa'}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (editandoProp) {
                                      setPropuestaEditId(null);
                                      setPropuestaRecetaDraft(null);
                                    } else {
                                      setPropuestaEditId(prop.id);
                                      setPropuestaRecetaDraft({
                                        ...prop.receta,
                                        insumos: [...(prop.receta?.insumos || [])]
                                      });
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-800 font-bold"
                                >
                                  {editandoProp ? 'Cerrar' : 'Editar'}
                                </button>

                                {isAdminSession && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      aprobarPropuestaAdmin(prop, editandoProp ? propuestaRecetaDraft : null)
                                    }
                                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                                  >
                                    Validar
                                  </button>
                                )}
                              </div>
                            </div>

                            {editandoProp && (
                              <div className="pt-2 border-t border-amber-100 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                                <div className="sm:col-span-5">
                                  <label className="text-[10px] font-bold uppercase text-slate-500">Nombre Sub-rubro</label>
                                  <input
                                    type="text"
                                    value={propuestaRecetaDraft.rubro || ''}
                                    onChange={(e) =>
                                      setPropuestaRecetaDraft((p) => ({ ...p, rubro: e.target.value }))
                                    }
                                    className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1"
                                  />
                                </div>
                                <div className="sm:col-span-5">
                                  <label className="text-[10px] font-bold uppercase text-slate-500">Rubro Principal</label>
                                  <input
                                    type="text"
                                    list="lista-rubros-prop"
                                    value={propuestaRecetaDraft.rubroPadre || ''}
                                    onChange={(e) =>
                                      setPropuestaRecetaDraft((p) => ({ ...p, rubroPadre: e.target.value }))
                                    }
                                    className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1"
                                  />
                                  <datalist id="lista-rubros-prop">
                                    {rubrosPadreDisponibles.map((rp) => (
                                      <option key={rp} value={rp} />
                                    ))}
                                  </datalist>
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="text-[10px] font-bold uppercase text-slate-500">Unidad</label>
                                  <input
                                    type="text"
                                    value={propuestaRecetaDraft.unidad || 'm²'}
                                    onChange={(e) =>
                                      setPropuestaRecetaDraft((p) => ({ ...p, unidad: e.target.value }))
                                    }
                                    className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1 text-center font-bold"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* CONTENEDOR CON FILTRO Y TÍTULOS FIJOS ARRIBA + SCROLL SOLO EN LA LISTA */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">
                <div className="p-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-white">
                  <div className="relative flex-1 min-w-[240px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={filtroRecetasCliente}
                      onChange={(e) => setFiltroRecetasCliente(e.target.value)}
                      placeholder="Filtrar sub-rubro..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CurrencySwitcher moneda={config.moneda} onChange={cambiarMonedaActiva} />
                    {!isAdminSession && (
                      <button
                        type="button"
                        onClick={() => {
                          setVistaActiva(0);
                          setNuevoSubOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                      >
                        + Nuevo Sub-rubro
                      </button>
                    )}
                  </div>
                </div>

                {/* REFERENCIAS / TÍTULOS FIJOS ABAJO DEL FILTRO: N° / SUB-RUBRO / UNIDAD / UNITARIO */}
                <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-slate-100 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
                  <div className="col-span-1">N°</div>
                  <div className="col-span-6">Sub-rubro</div>
                  <div className="col-span-1 text-center">Unidad</div>
                  <div className="col-span-2 text-right">Unitario ({simboloMoneda(config.moneda)})</div>
                  <div className="col-span-2 text-right">Acciones</div>
                </div>

                {/* BARRA DESPLAZADORA AFECTA SOLO A LA LISTA DE SUB-RUBROS */}
                <div className="divide-y divide-slate-100 max-h-[calc(100vh-250px)] overflow-y-auto">
                  {recetasEfectivas
                    .filter((rec) => {
                      const q = normalizarTexto(filtroRecetasCliente);
                      if (!q) return true;
                      return normalizarTexto(`${rec.rubro} ${rec.codigo}`).includes(q);
                    })
                    .map((rec, idxRec) => {
                      const estaEditando = recetaClienteEditId === rec.id && recetaClienteDraft;
                      const baseRec = estaEditando ? recetaClienteDraft : rec;
                      const desglose = calcularDesgloseUnitarioReceta(baseRec);

                      return (
                        <div key={rec.id} className="px-4 py-2.5 hover:bg-slate-50/70 transition">
                          <div className="grid grid-cols-12 gap-2 items-center text-xs">
                            <div className="col-span-1 text-slate-400 font-semibold">{idxRec + 1}</div>
                            <div className="col-span-6 font-semibold text-slate-800 truncate">
                              {rec.rubro}
                            </div>
                            <div className="col-span-1 text-center text-slate-600 font-semibold">
                              {baseRec.unidad}
                            </div>
                            <div className="col-span-2 text-right font-bold text-slate-900">
                              {fmtMoney(desglose.unitarioConBeneficio, 2)}
                            </div>
                            <div className="col-span-2 flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  if (estaEditando) {
                                    setRecetaClienteEditId(null);
                                    setRecetaClienteDraft(null);
                                  } else {
                                    const mapFiltros = {};
                                    (rec.insumos || []).forEach((l, idx) => {
                                      const insObj = insumosEfectivos.find((i) => i.id === l.insumoId);
                                      mapFiltros[idx] = insObj ? insObj.nombre : '';
                                    });
                                    setFiltrosInsumoReceta(mapFiltros);
                                    setLineaInsumoFocoIdx(null);
                                    setRecetaClienteEditId(rec.id);
                                    setRecetaClienteDraft({ ...rec, insumos: [...(rec.insumos || [])] });
                                  }
                                }}
                                className="px-2 py-1 rounded-md border border-indigo-200 bg-indigo-50 text-indigo-700 font-semibold text-[11px]"
                              >
                                {estaEditando ? 'Cerrar' : 'Editar'}
                              </button>

                              {!isAdminSession && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    abrirCalculadoraParaCatalogo({
                                      recetaId: rec.id,
                                      codigo: rec.codigo,
                                      nombre: rec.rubro,
                                      rubroPadre: rec.rubroPadre,
                                      unidad: rec.unidad,
                                      unitarioConBeneficio: desglose.unitarioConBeneficio,
                                      scope: rec.scope
                                    });
                                  }}
                                  title="Calcular y cargar al presupuesto"
                                  className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-semibold text-[11px] inline-flex items-center gap-1"
                                >
                                  <Calculator className="w-3 h-3" />
                                  <span>Cargar</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {estaEditando && (
                            <div className="mt-2.5 border border-indigo-200 rounded-xl p-3 bg-indigo-50/40 space-y-2 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-indigo-100">
                                <span className="font-bold text-indigo-950">
                                  Composición por 1 {recetaClienteDraft.unidad} de "{recetaClienteDraft.rubro}"
                                </span>
                                <div className="flex items-center gap-2">
                                  <label className="font-semibold text-slate-600">Unidad:</label>
                                  <input
                                    type="text"
                                    value={recetaClienteDraft.unidad || 'm²'}
                                    onChange={(e) =>
                                      setRecetaClienteDraft((p) => ({ ...p, unidad: e.target.value }))
                                    }
                                    className="w-16 rounded border border-slate-300 bg-white px-2 py-0.5 text-center font-bold"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-12 gap-2 text-[10px] font-bold uppercase text-slate-500 px-1">
                                <div className="col-span-6">Material / Mano de Obra</div>
                                <div className="col-span-2 text-center">Unidad</div>
                                <div className="col-span-2 text-right">Cant. / {recetaClienteDraft.unidad}</div>
                                <div className="col-span-1 text-right">Parcial</div>
                                <div className="col-span-1"></div>
                              </div>

                              {(recetaClienteDraft.insumos || []).map((linea, idxLinea) => {
                                const insActual = insumosEfectivos.find((i) => i.id === linea.insumoId);
                                const textoFiltro = filtrosInsumoReceta[idxLinea] ?? (insActual?.nombre || '');
                                const coincidencias = insumosEfectivos
                                  .filter((i) => {
                                    const q = normalizarTexto(textoFiltro);
                                    if (!q) return true;
                                    return normalizarTexto(`${i.codigo} ${i.nombre} ${i.familia}`).includes(q);
                                  })
                                  .slice(0, 8);
                                const parcialUsd = (insActual?.precioEfectivo || 0) * parseNumeroSeguro(linea.cantidad);

                                return (
                                  <div key={idxLinea} className="grid grid-cols-12 gap-2 items-center relative">
                                    <div className="col-span-6 relative">
                                      <input
                                        type="text"
                                        value={textoFiltro}
                                        onFocus={() => setLineaInsumoFocoIdx(idxLinea)}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setFiltrosInsumoReceta((p) => ({ ...p, [idxLinea]: val }));
                                          setLineaInsumoFocoIdx(idxLinea);
                                          if (!val.trim()) {
                                            setRecetaClienteDraft((p) => {
                                              const next = [...(p.insumos || [])];
                                              next[idxLinea] = { ...next[idxLinea], insumoId: '' };
                                              return { ...p, insumos: next };
                                            });
                                          }
                                        }}
                                        placeholder="Escribí para filtrar material o mano de obra..."
                                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1"
                                      />
                                      {lineaInsumoFocoIdx === idxLinea && (
                                        <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-lg max-h-44 overflow-y-auto divide-y">
                                          {coincidencias.map((cand) => (
                                            <button
                                              key={cand.id}
                                              type="button"
                                              onClick={() => {
                                                setRecetaClienteDraft((p) => {
                                                  const next = [...(p.insumos || [])];
                                                  next[idxLinea] = { ...next[idxLinea], insumoId: cand.id };
                                                  return { ...p, insumos: next };
                                                });
                                                setFiltrosInsumoReceta((p) => ({ ...p, [idxLinea]: cand.nombre }));
                                                setLineaInsumoFocoIdx(null);
                                              }}
                                              className="w-full text-left px-3 py-1.5 hover:bg-indigo-50 flex items-center justify-between text-xs"
                                            >
                                              <span className="font-medium text-slate-800 truncate">{cand.nombre}</span>
                                              <span className="text-[11px] font-bold text-indigo-700 ml-2 shrink-0">
                                                {cand.unidad} · {fmtMoney(cand.precioEfectivo, 2)}
                                              </span>
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>

                                    <div className="col-span-2 text-center">
                                      <span className="inline-block px-2 py-0.5 rounded bg-white border border-slate-200 font-bold text-indigo-700 min-w-[52px]">
                                        {insActual?.unidad || '—'}
                                      </span>
                                    </div>

                                    <div className="col-span-2">
                                      <DecimalTextInput
                                        value={linea.cantidad}
                                        onValueChange={(num) =>
                                          setRecetaClienteDraft((p) => {
                                            const next = [...(p.insumos || [])];
                                            next[idxLinea] = { ...next[idxLinea], cantidad: num };
                                            return { ...p, insumos: next };
                                          })
                                        }
                                        className="w-full border border-slate-300 rounded-lg px-2 py-1 bg-white text-right font-semibold"
                                      />
                                    </div>

                                    <div className="col-span-1 text-right font-semibold text-slate-700 truncate">
                                      {insActual ? fmtMoney(parcialUsd, 1) : '—'}
                                    </div>

                                    <div className="col-span-1 text-center">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRecetaClienteDraft((p) => ({
                                            ...p,
                                            insumos: (p.insumos || []).filter((_, i) => i !== idxLinea)
                                          }));
                                          setLineaInsumoFocoIdx(null);
                                        }}
                                        className="text-rose-600 hover:text-rose-800 p-1"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}

                              <div className="flex items-center justify-between pt-2 border-t border-indigo-100">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nuevoIdx = (recetaClienteDraft.insumos || []).length;
                                    setRecetaClienteDraft((p) => ({
                                      ...p,
                                      insumos: [...(p.insumos || []), { insumoId: '', cantidad: 1 }]
                                    }));
                                    setFiltrosInsumoReceta((p) => ({ ...p, [nuevoIdx]: '' }));
                                    setLineaInsumoFocoIdx(nuevoIdx);
                                  }}
                                  className="px-3 py-1 rounded-lg bg-white border border-indigo-300 text-indigo-700 font-bold"
                                >
                                  + Insumo
                                </button>

                                <button
                                  type="button"
                                  onClick={async () => {
                                    const insumosValidos = (recetaClienteDraft.insumos || []).filter(
                                      (x) => Boolean(x.insumoId)
                                    );
                                    const editada = {
                                      ...recetaClienteDraft,
                                      insumos: insumosValidos,
                                      scope: isAdminSession ? 'GLOBAL' : 'PRIVATE',
                                      ownerId: currentAccount?.id
                                    };
                                    if (isAdminSession) {
                                      const nextRecs = (masterCatalog.recetas || []).some((r) => r.id === editada.id)
                                        ? (masterCatalog.recetas || []).map((r) => (r.id === editada.id ? editada : r))
                                        : [...(masterCatalog.recetas || []), editada];
                                      const nextCat = { insumos: masterCatalog.insumos || [], recetas: nextRecs };
                                      setMasterCatalog(nextCat);
                                      if (db) {
                                        await setDoc(
                                          doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1'),
                                          { ...nextCat, updatedAt: new Date().toISOString() }
                                        );
                                      } else {
                                        localStorage.setItem('presu_master_catalog_v4', JSON.stringify(nextCat));
                                      }
                                    } else {
                                      setCustomRecetasExtra((prev) => {
                                        const existe = prev.some((x) => x.id === editada.id);
                                        return existe
                                          ? prev.map((x) => (x.id === editada.id ? editada : x))
                                          : [...prev, editada];
                                      });
                                    }
                                    setRecetaClienteEditId(null);
                                    setRecetaClienteDraft(null);
                                    setLineaInsumoFocoIdx(null);
                                    mostrarToast('Rendimiento guardado');
                                  }}
                                  className="px-3.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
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
              </div>
            </section>
          )}

          {/* ====================================================================
              PESTAÑA "PRESUPUESTO":
              - BUSCADOR COMPACTO JUNTO A MONEDA / OBRAS EMPRESA / CSV
              - SIN CÓDIGO DE SUB-RUBRO (EST / CON / CIE / MAMP)
              - EN FONDO NEGRO: RÓTULOS EN BLANCO Y TEXTOS/NÚMEROS CON EL CELESTE DE OBRA
              - TÍTULOS DE LA PLANILLA FIJOS (SOLO SE MUEVEN LOS RUBRADOS)
          ==================================================================== */}
          {vistaActiva === 0 && (
            <section className="space-y-2.5">
              {/* FORMULARIO INDEPENDIENTE: CARGAR SUB-RUBRO NUEVO */}
              {nuevoSubOpen && (
                <form
                  onSubmit={guardarNuevoSubrubroEnBaseYObra}
                  className="bg-indigo-50 border-2 border-indigo-400 rounded-2xl p-4 space-y-3 shadow-md"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200 pb-2">
                    <div>
                      <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                        Cargar Nuevo Sub-rubro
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
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className="font-bold text-slate-700">Aplica al Rubro</label>
                      <input
                        list="lista-rubros-existentes"
                        value={filtroRubroPadreInput}
                        onChange={(e) => {
                          setFiltroRubroPadreInput(e.target.value);
                          setNuevoSubForm((p) => ({ ...p, rubroPadre: e.target.value }));
                        }}
                        placeholder="Elegí o escribí el rubro principal..."
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                      />
                      <datalist id="lista-rubros-existentes">
                        {rubrosPadreDisponibles.map((rp) => (
                          <option key={rp} value={rp} />
                        ))}
                      </datalist>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="font-bold text-slate-700">Unidad</label>
                      <input
                        type="text"
                        list="lista-unidades-base"
                        value={nuevoSubForm.unidad}
                        onChange={(e) => setNuevoSubForm((p) => ({ ...p, unidad: e.target.value }))}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-center font-bold"
                      />
                      <datalist id="lista-unidades-base">
                        <option value="m²" />
                        <option value="m³" />
                        <option value="ml" />
                        <option value="u" />
                        <option value="gl" />
                      </datalist>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="font-bold text-slate-700">Cantidad ({nuevoSubForm.unidad})</label>
                      <DecimalTextInput
                        value={nuevoSubForm.cantidadRubro}
                        onValueChange={(num) => actualizarCantidadRubroEnNuevoSub(num)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-right font-bold"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-indigo-200 p-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-700">Cargar rendimientos por:</span>
                      <button
                        type="button"
                        onClick={() => setNuevoSubForm((p) => ({ ...p, modoCarga: 'UNIDAD' }))}
                        className={`px-2.5 py-1 rounded-lg font-semibold ${
                          nuevoSubForm.modoCarga === 'UNIDAD'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Por 1 {nuevoSubForm.unidad}
                      </button>
                      <button
                        type="button"
                        onClick={() => setNuevoSubForm((p) => ({ ...p, modoCarga: 'TOTAL' }))}
                        className={`px-2.5 py-1 rounded-lg font-semibold ${
                          nuevoSubForm.modoCarga === 'TOTAL'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Por el total ({nuevoSubForm.cantidadRubro} {nuevoSubForm.unidad})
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
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-white p-2.5 rounded-xl border border-amber-300 text-xs items-end">
                      <div className="sm:col-span-5">
                        <label className="font-semibold text-slate-600">Nombre material o mano de obra</label>
                        <input
                          value={insumoRapidoForm.nombre}
                          onChange={(e) => setInsumoRapidoForm((p) => ({ ...p, nombre: e.target.value }))}
                          placeholder="Ej: Placa yeso verde RH 12.5mm"
                          className="mt-1 w-full rounded border px-2.5 py-1"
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
                          className="mt-1 w-full rounded border px-2 py-1 bg-white"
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
                          className="mt-1 w-full rounded border px-2 py-1 text-center"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="font-semibold text-slate-600">Costo ({simboloMoneda(config.moneda)})</label>
                        <DecimalTextInput
                          value={insumoRapidoForm.precio}
                          onValueChange={(num) => setInsumoRapidoForm((p) => ({ ...p, precio: num }))}
                          className="mt-1 w-full rounded border px-2 py-1 text-right"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={crearInsumoRapidoYAgregarlo}
                        className="sm:col-span-1 py-1 rounded bg-amber-600 text-white font-bold"
                      >
                        +
                      </button>
                    </div>
                  )}

                  <div className="bg-white rounded-xl border border-slate-200 p-2.5 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[240px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                        <input
                          value={busquedaComponenteInsumo}
                          onChange={(e) => setBusquedaComponenteInsumo(e.target.value)}
                          placeholder="Buscar Mano de Obra o Material para agregar con +..."
                          className="w-full pl-8 pr-3 py-1 rounded-lg border border-slate-300"
                        />
                      </div>
                      {insumosFiltradosParaComponente[0] && busquedaComponenteInsumo.trim() && (
                        <button
                          type="button"
                          onClick={() => agregarComponenteNuevoSub(insumosFiltradosParaComponente[0])}
                          className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Agregar "{insumosFiltradosParaComponente[0].nombre}"</span>
                        </button>
                      )}
                    </div>

                    {busquedaComponenteInsumo.trim().length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {insumosFiltradosParaComponente.map((ins) => (
                          <button
                            key={ins.id}
                            type="button"
                            onClick={() => agregarComponenteNuevoSub(ins)}
                            className="px-2 py-0.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 text-slate-800 font-medium inline-flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3 text-indigo-600" />
                            <span>{ins.nombre}</span>
                            <span className="text-indigo-700 font-bold">[{ins.unidad}]</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {nuevoSubForm.componentes.length > 0 && (
                      <div className="border rounded-xl overflow-hidden">
                        <div className="grid grid-cols-12 gap-2 bg-slate-100 px-3 py-1.5 font-bold text-slate-600 text-[10px] uppercase">
                          <div className="col-span-5">Material / Mano de Obra</div>
                          <div className="col-span-1 text-center">Unidad</div>
                          <div className="col-span-2 text-right">
                            Cant. / 1 {nuevoSubForm.unidad}
                          </div>
                          <div className="col-span-3 text-right">
                            Total ({nuevoSubForm.cantidadRubro} {nuevoSubForm.unidad})
                          </div>
                          <div className="col-span-1"></div>
                        </div>
                        <div className="divide-y">
                          {nuevoSubForm.componentes.map((comp) => {
                            const ins = insumosEfectivos.find((i) => i.id === comp.insumoId);
                            return (
                              <div key={comp.id} className="grid grid-cols-12 gap-2 items-center px-3 py-1.5">
                                <div className="col-span-5 font-medium text-slate-800 truncate">
                                  {ins?.nombre || 'Insumo'}
                                </div>
                                <div className="col-span-1 text-center font-semibold text-indigo-700">{ins?.unidad}</div>
                                <div className="col-span-2">
                                  <DecimalTextInput
                                    value={comp.cantPorUnidad}
                                    onValueChange={(num) =>
                                      actualizarComponenteBidireccional(comp.id, 'UNIDAD', num)
                                    }
                                    className={`w-full rounded border px-2 py-0.5 text-right ${
                                      nuevoSubForm.modoCarga === 'UNIDAD'
                                        ? 'border-indigo-500 bg-indigo-50/40 font-bold'
                                        : 'border-slate-200 bg-slate-50'
                                    }`}
                                  />
                                </div>
                                <div className="col-span-3">
                                  <DecimalTextInput
                                    value={comp.cantTotal}
                                    onValueChange={(num) =>
                                      actualizarComponenteBidireccional(comp.id, 'TOTAL', num)
                                    }
                                    className={`w-full rounded border px-2 py-0.5 text-right ${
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
                      className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm"
                    >
                      Guardar y cargar a la obra
                    </button>
                  </div>
                </form>
              )}

              {/* BUSCADOR DE RUBROS COMPACTO + MONEDA / OBRAS EMPRESA / CSV */}
              <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 space-y-2 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    Buscador de Rubros ({catalogoSubrubros.length})
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CurrencySwitcher moneda={config.moneda} onChange={cambiarMonedaActiva} />
                    <button
                      type="button"
                      onClick={() => setModalMisObrasOpen(true)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-blue-600" />
                      <span>Obras Empresa ({userWorks.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={exportarCSV}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-600" />
                      <span>CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNuevoSubOpen(true)}
                      className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Sub-rubro nuevo</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-1.5 items-end text-xs">
                  <div className="md:col-span-5 relative">
                    <input
                      value={busquedaSubrubro}
                      onChange={(e) => {
                        setBusquedaSubrubro(e.target.value);
                        if (subSeleccionadoObj && e.target.value !== subSeleccionadoObj.nombre) {
                          setSubSeleccionadoId('');
                        }
                      }}
                      placeholder="Buscar sub-rubro (ej: patines, viga, ticholo, revoque, porcelanato)..."
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
                    />
                  </div>

                  <div className="md:col-span-1">
                    <input
                      readOnly
                      value={subSeleccionadoObj?.unidad || 'Unid.'}
                      className="w-full rounded-lg border border-slate-200 bg-slate-100 px-1.5 py-1.5 text-center font-bold text-slate-600"
                    />
                  </div>

                  <div className="md:col-span-1">
                    <DecimalTextInput
                      value={cantidadSeleccionada}
                      onValueChange={(num) => setCantidadSeleccionada(num)}
                      title="Cantidad"
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-right font-bold"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <DecimalTextInput
                      value={precioSeleccionadoDisplay}
                      onValueChange={(num) => setPrecioSeleccionadoDisplay(num)}
                      title={`Unitario (${simboloMoneda(config.moneda)})`}
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-right font-semibold"
                    />
                  </div>

                  <div className="md:col-span-1">
                    <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-right font-extrabold text-slate-900 truncate">
                      {simboloMoneda(config.moneda)}{' '}
                      {(
                        parseNumeroSeguro(cantidadSeleccionada) *
                        parseNumeroSeguro(precioSeleccionadoDisplay)
                      ).toLocaleString('es-UY', {
                        maximumFractionDigits: 0
                      })}
                    </div>
                  </div>

                  <div className="md:col-span-2 flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!subSeleccionadoObj}
                      onClick={() => subSeleccionadoObj && abrirCalculadoraParaCatalogo(subSeleccionadoObj)}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold inline-flex items-center justify-center gap-1"
                      title="Abrir calculadora central"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Calc.</span>
                    </button>
                    <button
                      type="button"
                      disabled={!subSeleccionadoObj}
                      onClick={agregarSubrubroDirectoAlPresupuesto}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold"
                    >
                      + Cargar
                    </button>
                  </div>
                </div>

                {busquedaSubrubro.trim().length > 0 && !subSeleccionadoObj && (
                  <div className="border border-slate-200 rounded-xl bg-slate-50 p-1.5 space-y-1 max-h-52 overflow-y-auto">
                    {sugerenciasSubrubrosFiltradas.length === 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs">
                        <span className="text-amber-950 font-medium">
                          <strong>"{busquedaSubrubro}"</strong> no existe. ¿Cargar rubro nuevo?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setNuevoSubForm((p) => ({ ...p, nombre: busquedaSubrubro }));
                            setNuevoSubOpen(true);
                          }}
                          className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                        >
                          Cargar sub-rubro nuevo
                        </button>
                      </div>
                    ) : (
                      sugerenciasSubrubrosFiltradas.map((item) => (
                        <div
                          key={item.recetaId}
                          className="flex flex-wrap items-center justify-between gap-2 bg-white hover:bg-blue-50/70 border border-slate-200/80 rounded-lg px-2.5 py-1.5 text-xs transition"
                        >
                          <button
                            type="button"
                            onClick={() => seleccionarSubrubroDelBuscador(item)}
                            className="flex-1 text-left min-w-[200px]"
                          >
                            <div className="font-bold text-slate-800">{item.nombre}</div>
                            <div className="text-[10px] text-slate-500">
                              {item.rubroPadre} · Unidad: <strong>{item.unidad}</strong> ·{' '}
                              <strong>{fmtMoney(item.unitarioConBeneficio, 2)}</strong>
                            </div>
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => seleccionarSubrubroDelBuscador(item)}
                              className="px-2 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-700 font-semibold"
                            >
                              Elegir
                            </button>
                            <button
                              type="button"
                              onClick={() => abrirCalculadoraParaCatalogo(item)}
                              className="px-2 py-0.5 rounded bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                            >
                              <Calculator className="w-3 h-3" />
                              <span>Calcular</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* PLANILLA DE PRESUPUESTO CON TÍTULO COMPACTO Y CABECERA DE TABLA FIJA */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="px-3 py-1.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
                  <h2 className="font-bold text-slate-700 text-xs">
                    Presupuesto de Obra por Rubros y Sub-rubros
                  </h2>
                  {subrubrosObra.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSubrubrosObra([]);
                        mostrarToast('Listado de sub-rubros vaciado');
                      }}
                      className="px-2 py-0.5 rounded border border-slate-300 hover:bg-white text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Vaciar</span>
                    </button>
                  )}
                </div>

                {rubrosActivosConSubrubros.length === 0 ? (
                  <div className="p-8 text-center space-y-1.5">
                    <div className="text-xs font-bold text-slate-700">
                      Aún no hay sub-rubros cargados en esta obra
                    </div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Usá el <strong>Buscador de Rubros</strong> de arriba para elegir tareas o calcular metrajes.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[calc(100vh-270px)] overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-100 text-slate-600 text-[10px] uppercase border-b border-slate-200 sticky top-0 z-10 shadow-2xs">
                        <tr>
                          <th className="text-left px-4 py-2 bg-slate-100">Rubro / Sub-rubros Cargados</th>
                          <th className="text-center px-2 py-2 w-16 bg-slate-100">Unidad</th>
                          <th className="text-right px-2 py-2 w-24 bg-slate-100">Cantidad</th>
                          <th className="text-right px-2 py-2 w-28 bg-slate-100">
                            Precio Unit. ({simboloMoneda(config.moneda)})
                          </th>
                          <th className="text-right px-4 py-2 w-32 bg-slate-100">Subtotal</th>
                          <th className="text-center px-2 py-2 w-20 bg-slate-100">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rubrosActivosConSubrubros.map((grupo) => (
                          <React.Fragment key={grupo.rubroNombre}>
                            {/* RÓTULO EN BLANCO Y NÚMEROS EN EL CELESTE DE OBRA (text-blue-300) */}
                            <tr className="bg-slate-900">
                              <td colSpan={4} className="px-4 py-1.5 font-bold text-xs tracking-tight text-white">
                                <span>{grupo.rubroNombre}</span>
                                <span className="ml-2 text-[10px] font-normal text-blue-300">
                                  ({grupo.subrubros.length} {grupo.subrubros.length === 1 ? 'sub-rubro' : 'sub-rubros'} · {grupo.jornalesRubro} jorn.)
                                </span>
                              </td>
                              <td className="px-4 py-1.5 text-right font-extrabold text-blue-300">
                                {fmtMoney(grupo.totalRubro)}
                              </td>
                              <td className="bg-slate-900"></td>
                            </tr>

                            {grupo.subrubros.map((sr) => {
                              const pUnitUsd = obtenerPrecioUnitarioUsdSubrubro(sr);
                              const pUnitDisplay = Number((pUnitUsd * factorMoneda).toFixed(2));
                              const subUsd = parseNumeroSeguro(sr.cantidad) * pUnitUsd;
                              const tieneRefs = Array.isArray(sr.referenciasCalc) && sr.referenciasCalc.length > 0;

                              return (
                                <tr key={sr.id} className="hover:bg-slate-50">
                                  <td className="px-4 py-1.5 pl-6">
                                    <div className="flex items-center gap-2">
                                      <input
                                        value={sr.nombre}
                                        onChange={(e) =>
                                          setSubrubrosObra((prev) =>
                                            prev.map((x) => (x.id === sr.id ? { ...x, nombre: e.target.value } : x))
                                          )
                                        }
                                        onBlur={() =>
                                          setSubrubrosObra((prev) => unificarSubrubrosDuplicados(prev).lista)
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
                                        className="text-[10px] text-blue-600 hover:underline pl-1 text-left"
                                      >
                                        {sr.referenciasCalc.length} ref. guardadas:{' '}
                                        {sr.referenciasCalc.map((r) => r.referencia).join(', ')} (editar)
                                      </button>
                                    )}
                                  </td>
                                  <td className="px-2 py-1.5 text-center text-slate-500 font-medium">{sr.unidad}</td>
                                  <td className="px-2 py-1.5">
                                    <DecimalTextInput
                                      value={sr.cantidad}
                                      onValueChange={(num) =>
                                        setSubrubrosObra((prev) =>
                                          prev.map((x) =>
                                            x.id === sr.id ? { ...x, cantidad: num } : x
                                          )
                                        )
                                      }
                                      className="w-full text-right rounded-lg border border-slate-200 px-2 py-1 font-semibold"
                                    />
                                  </td>
                                  <td className="px-2 py-1.5">
                                    <DecimalTextInput
                                      value={pUnitDisplay}
                                      onValueChange={(num) => {
                                        const nuevoUsd = num / (factorMoneda || 1);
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
                                  <td className="px-4 py-1.5 text-right font-bold text-slate-900">
                                    {fmtMoney(subUsd)}
                                  </td>
                                  <td className="px-2 py-1.5 text-center whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => abrirCalculadoraParaSubrubroCargado(sr)}
                                      className={`p-1 rounded-lg ${
                                        tieneRefs
                                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                          : 'text-emerald-600 hover:bg-emerald-50'
                                      }`}
                                      title="Abrir calculadora central"
                                    >
                                      <Calculator className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSubrubrosObra((prev) => prev.filter((x) => x.id !== sr.id))
                                      }
                                      className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg ml-0.5"
                                      title="Quitar sub-rubro"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </React.Fragment>
                        ))}
                      </tbody>

                      {/* CIERRE EN FONDO NEGRO: TEXTOS DEL RÓTULO EN BLANCO Y DETALLES/NÚMEROS EN CELESTE DE OBRA */}
                      <tfoot className="bg-slate-900 text-xs">
                        <tr className="border-t-2 border-slate-800">
                          <td colSpan={4} className="px-4 py-2 text-right font-semibold text-white">
                            SUBTOTALES <span className="text-blue-300 font-normal">(Suma de todos los sub-rubros)</span>
                          </td>
                          <td className="px-4 py-2 text-right font-bold text-blue-300">
                            {fmtMoney(totalesObra.sumaSubtotales)}
                          </td>
                          <td></td>
                        </tr>
                        <tr className="border-t border-slate-800">
                          <td colSpan={4} className="px-4 py-1.5 text-right font-semibold text-white">
                            LLSS — Leyes Sociales{' '}
                            <span className="text-blue-300 font-normal">
                              ({config.llssPct || 0}% sobre Mano de Obra: {fmtMoney(totalesObra.totalManoObra)})
                            </span>
                          </td>
                          <td className="px-4 py-1.5 text-right font-bold text-blue-300">
                            {fmtMoney(totalesObra.llssMonto)}
                          </td>
                          <td></td>
                        </tr>
                        <tr className="border-t border-slate-800">
                          <td colSpan={4} className="px-4 py-1.5 text-right font-semibold text-white">
                            IVA{' '}
                            <span className="text-blue-300 font-normal">
                              ({config.ivaPct || 0}% —{' '}
                              {config.tipoObra === 'ADMINISTRACION'
                                ? 'Por Administración: solo Materiales'
                                : 'Por Contrato: Materiales + MO + Beneficio'}
                              )
                            </span>
                          </td>
                          <td className="px-4 py-1.5 text-right font-bold text-blue-300">
                            {fmtMoney(totalesObra.ivaMonto)}
                          </td>
                          <td></td>
                        </tr>
                        <tr className="border-t-2 border-blue-400/50 bg-slate-950">
                          <td colSpan={4} className="px-4 py-2.5 text-right font-extrabold text-sm text-white">
                            TOTAL DE COSTO DE LA OBRA
                          </td>
                          <td className="px-4 py-2.5 text-right font-extrabold text-sm text-blue-300">
                            {fmtMoney(totalesObra.totalCostoObra)}
                          </td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ====================================================================
              PESTAÑA "CRONOGRAMA GANTT":
              - ARRIBA DE LA BARRA DE SEMANAS (FIJO): FECHA ESTIMADA / JORNALES DIARIOS ALBAÑILERÍA / RECALCULAR AUTOMÁTICO
              - SCROLL VERTICAL SOLO DEBAJO DE LOS TÍTULOS DE SEMANA
              - SCROLL HORIZONTAL MUEVE SOLO LA GRILLA DE BARRAS (RUBROS Y FECHAS FIJOS)
          ==================================================================== */}
          {vistaActiva === 4 && (
            <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">
              {/* PANEL SUPERIOR FIJO ARRIBA DE LA BARRA DE SEMANAS */}
              <div className="px-4 py-2.5 bg-slate-900 text-white border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <label className="font-bold text-blue-300 uppercase text-[11px]">
                      Fecha estimada:
                    </label>
                    <input
                      type="date"
                      value={config.fechaInicioObra || config.fechaPresupuesto || HOY_ISO}
                      onChange={(e) => setConfig((prev) => ({ ...prev, fechaInicioObra: e.target.value }))}
                      className="rounded-lg border border-slate-700 bg-slate-800 text-white px-2.5 py-1 text-xs font-semibold"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="font-bold text-blue-300 uppercase text-[11px]">
                      Jornales diarios Albañilería:
                    </label>
                    <DecimalTextInput
                      value={
                        config.jornalesAlbaDia ??
                        Math.max(1, Math.round((parseNumeroSeguro(config.jornalesAlbaSemana) || 15) / 5))
                      }
                      onValueChange={(num) => aplicarCapacidadJornalesAlbaDiarios(num || 3)}
                      className="w-16 text-center rounded-lg border border-slate-700 bg-slate-800 text-white px-2 py-1 text-xs font-extrabold"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      aplicarCapacidadJornalesAlbaDiarios(
                        config.jornalesAlbaDia ??
                          Math.max(1, Math.round((parseNumeroSeguro(config.jornalesAlbaSemana) || 15) / 5))
                      )
                    }
                    className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold"
                  >
                    Recalcular automático
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-blue-300 border border-slate-700">
                    A: Albañilería
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700">
                    S: Sanitaria
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 border border-slate-700">
                    E: Eléctrica
                  </span>
                </div>
              </div>

              {datosGanttCalculados.tareas.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  Cargá sub-rubros en la pestaña <strong>Presupuesto</strong> para calcular automáticamente sus jornales y planificar las barras por semana.
                </div>
              ) : (
                <div className="overflow-auto max-h-[calc(100vh-220px)] relative">
                  <table className="w-max min-w-full text-xs border-separate border-spacing-0">
                    <thead className="sticky top-0 z-30">
                      <tr className="bg-slate-900 text-white text-[10px] uppercase">
                        <th className="w-[32px] min-w-[32px] max-w-[32px] text-center px-1 py-2 sticky left-0 bg-slate-900 z-40 border-b border-slate-800">
                          N°
                        </th>
                        <th className="w-[190px] min-w-[190px] max-w-[190px] text-left px-2 py-2 sticky left-[32px] bg-slate-900 z-40 border-b border-slate-800">
                          Sub-rubro
                        </th>
                        <th className="w-[46px] min-w-[46px] max-w-[46px] text-right px-1.5 py-2 sticky left-[222px] bg-slate-900 z-40 border-b border-slate-800">
                          Jorn.
                        </th>
                        <th className="w-[38px] min-w-[38px] max-w-[38px] text-center px-1 py-2 sticky left-[268px] bg-slate-900 z-40 border-b border-slate-800">
                          Gr.
                        </th>
                        <th
                          className="w-[44px] min-w-[44px] max-w-[44px] text-center px-1 py-2 sticky left-[306px] bg-slate-900 z-40 border-b border-slate-800"
                          title="Cantidad de gente por día"
                        >
                          Cuad.
                        </th>
                        <th
                          className="w-[44px] min-w-[44px] max-w-[44px] text-center px-1 py-2 sticky left-[350px] bg-slate-900 z-40 border-b border-slate-800"
                          title="Semana de comienzo"
                        >
                          Sem.
                        </th>
                        <th className="w-[74px] min-w-[74px] max-w-[74px] text-center px-1 py-2 sticky left-[394px] bg-slate-900 z-40 border-b border-slate-800">
                          Inicio
                        </th>
                        <th className="w-[74px] min-w-[74px] max-w-[74px] text-center px-1 py-2 sticky left-[468px] bg-slate-900 z-40 border-b border-slate-800 border-r border-r-slate-700">
                          Fin
                        </th>
                        {datosGanttCalculados.semanas.map((sem) => (
                          <th
                            key={sem}
                            className="text-center px-0.5 py-2 min-w-[34px] bg-slate-900 border-b border-l border-slate-800"
                          >
                            S{sem}
                          </th>
                        ))}
                      </tr>

                      <tr className="bg-blue-50 text-blue-950 font-bold text-[10px]">
                        <td
                          colSpan={8}
                          className="w-[542px] min-w-[542px] max-w-[542px] px-2 py-1 text-right uppercase tracking-wide sticky left-0 bg-blue-50 z-40 border-b border-blue-200 border-r border-r-blue-200"
                        >
                          Gente / día — Albañilería (A)
                        </td>
                        {datosGanttCalculados.personalPorSemana.A.map((cant, i) => (
                          <td
                            key={i}
                            className={`text-center py-1 border-b border-l border-blue-200 ${
                              cant > 0 ? 'bg-blue-600 text-white font-extrabold' : 'bg-blue-50 text-blue-300'
                            }`}
                          >
                            {cant > 0 ? cant : '·'}
                          </td>
                        ))}
                      </tr>

                      <tr className="bg-emerald-50 text-emerald-950 font-bold text-[10px]">
                        <td
                          colSpan={8}
                          className="w-[542px] min-w-[542px] max-w-[542px] px-2 py-1 text-right uppercase tracking-wide sticky left-0 bg-emerald-50 z-40 border-b border-emerald-200 border-r border-r-emerald-200"
                        >
                          Gente / día — Sanitaria (S)
                        </td>
                        {datosGanttCalculados.personalPorSemana.S.map((cant, i) => (
                          <td
                            key={i}
                            className={`text-center py-1 border-b border-l border-emerald-200 ${
                              cant > 0 ? 'bg-emerald-600 text-white font-extrabold' : 'bg-emerald-50 text-emerald-300'
                            }`}
                          >
                            {cant > 0 ? cant : '·'}
                          </td>
                        ))}
                      </tr>

                      <tr className="bg-amber-50 text-amber-950 font-bold text-[10px]">
                        <td
                          colSpan={8}
                          className="w-[542px] min-w-[542px] max-w-[542px] px-2 py-1 text-right uppercase tracking-wide sticky left-0 bg-amber-50 z-40 border-b-2 border-slate-300 border-r border-r-amber-200"
                        >
                          Gente / día — Eléctrica (E)
                        </td>
                        {datosGanttCalculados.personalPorSemana.E.map((cant, i) => (
                          <td
                            key={i}
                            className={`text-center py-1 border-b-2 border-slate-300 border-l border-l-amber-200 ${
                              cant > 0 ? 'bg-amber-500 text-white font-extrabold' : 'bg-amber-50 text-amber-300'
                            }`}
                          >
                            {cant > 0 ? cant : '·'}
                          </td>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {datosGanttCalculados.tareas.map((tarea) => {
                        const maxSem = datosGanttCalculados.semanas.length;
                        const celdasSemanas = [];
                        let s = 1;
                        while (s <= maxSem) {
                          if (s === tarea.semanaInicio) {
                            const span = Math.min(tarea.semanasDuracion, maxSem - s + 1);
                            celdasSemanas.push(
                              <td
                                key={s}
                                colSpan={span}
                                className="px-0.5 py-1.5 border-b border-l border-slate-100"
                              >
                                <div className="h-6 rounded-md bg-blue-600 text-white text-[11px] font-extrabold flex items-center justify-between px-1 shadow-2xs select-none">
                                  <button
                                    type="button"
                                    onClick={() => moverBarraGantt(tarea, -1)}
                                    title="Mover barra 1 semana atrás"
                                    className="hover:bg-blue-700 rounded p-0.5 transition"
                                  >
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                  </button>
                                  <span>{tarea.cuadrillaDia}</span>
                                  <button
                                    type="button"
                                    onClick={() => moverBarraGantt(tarea, 1)}
                                    title="Mover barra 1 semana adelante"
                                    className="hover:bg-blue-700 rounded p-0.5 transition"
                                  >
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            );
                            s += span;
                          } else {
                            celdasSemanas.push(
                              <td key={s} className="px-0.5 py-1.5 border-b border-l border-slate-100"></td>
                            );
                            s += 1;
                          }
                        }

                        return (
                          <tr key={tarea.id} className="hover:bg-slate-50">
                            <td className="w-[32px] min-w-[32px] max-w-[32px] px-1 py-1.5 text-center font-bold text-slate-500 sticky left-0 bg-white z-10 border-b border-slate-100">
                              {tarea.numero}
                            </td>
                            <td className="w-[190px] min-w-[190px] max-w-[190px] px-2 py-1.5 font-semibold text-slate-800 truncate sticky left-[32px] bg-white z-10 border-b border-slate-100">
                              {tarea.nombre}
                            </td>
                            <td className="w-[46px] min-w-[46px] max-w-[46px] px-1.5 py-1.5 text-right font-extrabold text-slate-800 sticky left-[222px] bg-white z-10 border-b border-slate-100">
                              {tarea.jornales}
                            </td>
                            <td className="w-[38px] min-w-[38px] max-w-[38px] px-0.5 py-1.5 text-center sticky left-[268px] bg-white z-10 border-b border-slate-100">
                              <input
                                type="text"
                                maxLength={1}
                                value={tarea.gremio}
                                onChange={(e) => {
                                  const v = e.target.value.toUpperCase().replace(/[^ASE]/g, '');
                                  setGanttPlan((prev) => ({
                                    ...prev,
                                    [tarea.id]: {
                                      ...(prev[tarea.id] || {}),
                                      gremio: v || 'A',
                                      cuadrillaDia: tarea.cuadrillaDia,
                                      semanaInicio: tarea.semanaInicio
                                    }
                                  }));
                                }}
                                className="w-7 text-center font-extrabold uppercase rounded border border-slate-300 py-0.5 bg-white"
                              />
                            </td>
                            <td className="w-[44px] min-w-[44px] max-w-[44px] px-0.5 py-1.5 text-center sticky left-[306px] bg-white z-10 border-b border-slate-100">
                              <DecimalTextInput
                                value={tarea.cuadrillaDia}
                                onValueChange={(num) =>
                                  setGanttPlan((prev) => ({
                                    ...prev,
                                    [tarea.id]: {
                                      ...(prev[tarea.id] || {}),
                                      gremio: tarea.gremio,
                                      cuadrillaDia: Math.max(1, Math.round(num || 1)),
                                      semanaInicio: tarea.semanaInicio
                                    }
                                  }))
                                }
                                className="w-9 text-center font-bold rounded border border-slate-300 py-0.5 bg-white"
                              />
                            </td>
                            <td className="w-[44px] min-w-[44px] max-w-[44px] px-0.5 py-1.5 text-center sticky left-[350px] bg-white z-10 border-b border-slate-100">
                              <DecimalTextInput
                                value={tarea.semanaInicio}
                                onValueChange={(num) =>
                                  setGanttPlan((prev) => ({
                                    ...prev,
                                    [tarea.id]: {
                                      ...(prev[tarea.id] || {}),
                                      gremio: tarea.gremio,
                                      cuadrillaDia: tarea.cuadrillaDia,
                                      semanaInicio: Math.max(1, Math.round(num || 1))
                                    }
                                  }))
                                }
                                className="w-9 text-center font-bold rounded border border-slate-300 py-0.5 bg-white"
                              />
                            </td>
                            <td className="w-[74px] min-w-[74px] max-w-[74px] px-1 py-1.5 text-center text-[11px] text-slate-600 sticky left-[394px] bg-white z-10 border-b border-slate-100">
                              {formatearFechaCorta(tarea.fechaInicioIso)}
                            </td>
                            <td className="w-[74px] min-w-[74px] max-w-[74px] px-1 py-1.5 text-center text-[11px] text-slate-600 sticky left-[468px] bg-white z-10 border-b border-slate-100 border-r border-r-slate-300">
                              {formatearFechaCorta(tarea.fechaFinIso)}
                            </td>
                            {celdasSemanas}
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
              PESTAÑA "ADMIN"
          ==================================================================== */}
          {vistaActiva === 5 && isAdminSession && (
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
            await setDoc(
              doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', accId),
              nuevaCuenta
            );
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
            <span>Empresa / Profesional</span>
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
              placeholder="Nombre de Empresa o Estudio"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          )}
        </main>
      </div>

      {/* ====================================================================
          MODAL CENTRAL DE CALCULADORA (+ref / Guardar)
          - SIN FLECHAS EN LOS NÚMEROS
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
function CompactKpiButton({ label, value, sub, highlight = false }) {
  return (
    <div
      className={`rounded-lg border px-2.5 py-1.5 transition ${
        highlight
          ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
          : 'bg-white text-slate-900 border-slate-200'
      }`}
    >
      <div
        className={`text-[9px] font-bold uppercase tracking-wide leading-none ${
          highlight ? 'text-blue-100' : 'text-slate-500'
        }`}
      >
        {label}
      </div>
      <div className="text-xs sm:text-sm font-extrabold leading-snug mt-0.5 truncate">{value}</div>
      <div className={`text-[9px] leading-none truncate ${highlight ? 'text-blue-100' : 'text-slate-400'}`}>
        {sub}
      </div>
    </div>
  );
}

// ============================================================================
// PANEL ADMINISTRADOR (SIN RESTAURAR BASE NI VACIAR NUBE; CON VER EMPRESAS,
// VER PRESUPUESTOS DE EMPRESAS Y DOBLE CLIC PARA RENOMBRAR MATERIALES)
// ============================================================================
function PanelAdministradorView({
  systemSettings,
  registeredUsers,
  masterCatalog,
  proposals = [],
  onApproveProposal,
  onRenameInsumoGlobal,
  onKeepPrivateProposal,
  onUpdateSystemSettings,
  onSaveMasterCatalog
}) {
  const [clave, setClave] = useState(systemSettings.claveMaestra || 'admin123');
  const [filtroRendimientos, setFiltroRendimientos] = useState('');
  const [filtroMateriales, setFiltroMateriales] = useState('');
  const [csvResumen, setCsvResumen] = useState('');

  const [vistaAdminExtra, setVistaAdminExtra] = useState(null); // null | 'EMPRESAS' | 'PRESUPUESTOS'
  const [presupuestosEmpresas, setPresupuestosEmpresas] = useState([]);
  const [cargandoPresupuestos, setCargandoPresupuestos] = useState(false);

  const [editMatId, setEditMatId] = useState(null);
  const [editMatNombre, setEditMatNombre] = useState('');

  const [insumosEdit, setInsumosEdit] = useState(masterCatalog?.insumos || INITIAL_INSUMOS);
  const [recetasEdit, setRecetasEdit] = useState(masterCatalog?.recetas || INITIAL_RECETAS);

  useEffect(() => {
    setInsumosEdit(masterCatalog?.insumos || INITIAL_INSUMOS);
    setRecetasEdit(masterCatalog?.recetas || INITIAL_RECETAS);
  }, [masterCatalog]);

  const cargarPresupuestosDeTodasLasEmpresas = async () => {
    setVistaAdminExtra('PRESUPUESTOS');
    setCargandoPresupuestos(true);
    const acumulados = [];

    try {
      for (const acc of registeredUsers) {
        if (!acc?.id) continue;
        const safeId = String(acc.id).replace(/[^a-zA-Z0-9_-]/g, '_');
        const colName = `works_${safeId}`;

        if (db) {
          try {
            const snap = await getDocs(collection(db, 'artifacts', appId, 'public', 'data', colName));
            snap.docs.forEach((d) => {
              acumulados.push({
                id: d.id,
                empresaCuenta: acc.companyProfile?.empresaNombre || acc.nombre || acc.email,
                correoCuenta: acc.email,
                ...d.data()
              });
            });
          } catch {}
        } else {
          try {
            const raw = localStorage.getItem(`presu_${colName}`);
            const arr = raw ? JSON.parse(raw) : [];
            arr.forEach((w) => {
              acumulados.push({
                ...w,
                empresaCuenta: acc.companyProfile?.empresaNombre || acc.nombre || acc.email,
                correoCuenta: acc.email
              });
            });
          } catch {}
        }
      }
    } finally {
      acumulados.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      setPresupuestosEmpresas(acumulados);
      setCargandoPresupuestos(false);
    }
  };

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
        [
          'codigo',
          'cod',
          'nombre',
          'insumo',
          'rubro',
          'subrubro',
          'tarea',
          'descripcion',
          'unidad',
          'precio',
          'rendimiento'
        ].some((k) => h.includes(k))
      );

      const idxCodigo = header.findIndex((h) => h === 'codigo' || h === 'cod' || h.includes('cod'));
      const idxRubroPadre = header.findIndex(
        (h) => (h.includes('rubro') && !h.includes('sub')) || h.includes('capitulo')
      );
      const idxSubrubro = header.findIndex(
        (h) =>
          h.includes('subrubro') ||
          h.includes('sub_rubro') ||
          h.includes('sub rubro') ||
          h.includes('tarea') ||
          h.includes('descrip') ||
          h.includes('item')
      );
      const idxNombreMat = header.findIndex(
        (h) => h.includes('nombre') || h.includes('material') || h.includes('insumo') || h.includes('descrip')
      );
      const idxUnidad = header.findIndex((h) => h.includes('unid') || h === 'u' || h === 'und');
      const idxPrecio = header.findIndex(
        (h) => h.includes('precio') || h.includes('costo') || h.includes('usd') || h.includes('valor')
      );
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
          const codigo = (idxCodigo >= 0 ? limpias[idxCodigo] : '') || `MAT-${insumosMerge.length + 1}`;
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
          const estadosIgnorar = new Set([
            'oficial',
            'a para validar',
            'para validar',
            'pendiente',
            'borrador'
          ]);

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
            <span>Panel de Administración — Catálogo Maestro Global</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Empresas inscriptas: {registeredUsers.length} · Sub-rubros globales: {recetasEdit.length} · Materiales/MO: {insumosEdit.length}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setVistaAdminExtra((prev) => (prev === 'EMPRESAS' ? null : 'EMPRESAS'))
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
              vistaAdminExtra === 'EMPRESAS'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
            }`}
          >
            Ver Empresas Inscriptas ({registeredUsers.length})
          </button>

          <button
            type="button"
            onClick={() => {
              if (vistaAdminExtra === 'PRESUPUESTOS') setVistaAdminExtra(null);
              else cargarPresupuestosDeTodasLasEmpresas();
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
              vistaAdminExtra === 'PRESUPUESTOS'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            Ver Presupuestos de Empresas
          </button>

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
        </div>
      </div>

      {/* PANEL: VER EMPRESAS INSCRIPTAS */}
      {vistaAdminExtra === 'EMPRESAS' && (
        <div className="border-2 border-indigo-200 bg-indigo-50/40 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase text-indigo-950">
              Listado de Empresas y Profesionales Inscriptos ({registeredUsers.length})
            </h3>
            <button
              type="button"
              onClick={() => setVistaAdminExtra(null)}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Cerrar
            </button>
          </div>
          {registeredUsers.length === 0 ? (
            <div className="text-xs text-slate-500 bg-white rounded-xl p-4 border">
              Aún no hay empresas registradas.
            </div>
          ) : (
            <div className="overflow-x-auto bg-white rounded-xl border">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-[10px] uppercase text-slate-600 border-b">
                  <tr>
                    <th className="text-left px-3 py-2">Empresa / Estudio</th>
                    <th className="text-left px-3 py-2">Representante</th>
                    <th className="text-left px-3 py-2">RUT</th>
                    <th className="text-left px-3 py-2">Correo</th>
                    <th className="text-left px-3 py-2">Teléfono</th>
                    <th className="text-left px-3 py-2">Alta</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {registeredUsers.map((u) => {
                    const prof = u.companyProfile || {};
                    return (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-bold text-slate-900">
                          {prof.empresaNombre || u.nombre || '—'}
                        </td>
                        <td className="px-3 py-2 text-slate-700">
                          {prof.empresaRepresentante || u.nombre || '—'}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{prof.empresaRut || '—'}</td>
                        <td className="px-3 py-2 text-slate-600">{prof.empresaCorreo || u.email || '—'}</td>
                        <td className="px-3 py-2 text-slate-600">{prof.empresaTelefono || '—'}</td>
                        <td className="px-3 py-2 text-slate-500">{u.createdAt || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* PANEL: VER PRESUPUESTOS DE EMPRESAS */}
      {vistaAdminExtra === 'PRESUPUESTOS' && (
        <div className="border-2 border-emerald-200 bg-emerald-50/40 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase text-emerald-950">
              Presupuestos Guardados por Empresas ({presupuestosEmpresas.length})
            </h3>
            <button
              type="button"
              onClick={() => setVistaAdminExtra(null)}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Cerrar
            </button>
          </div>

          {cargandoPresupuestos ? (
            <div className="text-xs text-slate-600 bg-white rounded-xl p-4 border">
              Consultando presupuestos de empresas...
            </div>
          ) : presupuestosEmpresas.length === 0 ? (
            <div className="text-xs text-slate-500 bg-white rounded-xl p-4 border">
              No se encontraron presupuestos guardados todavía.
            </div>
          ) : (
            <div className="overflow-x-auto bg-white rounded-xl border max-h-80 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-[10px] uppercase text-slate-600 border-b">
                  <tr>
                    <th className="text-left px-3 py-2">Empresa</th>
                    <th className="text-left px-3 py-2">N° / Obra</th>
                    <th className="text-left px-3 py-2">Cliente</th>
                    <th className="text-center px-3 py-2">Sub-rubros</th>
                    <th className="text-center px-3 py-2">Fecha</th>
                    <th className="text-right px-3 py-2">Subtotal Base</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {presupuestosEmpresas.map((obra) => {
                    const cfg = { ...INITIAL_CONFIG, ...(obra.config || {}) };
                    const subs = Array.isArray(obra.subrubrosObra) ? obra.subrubrosObra : [];
                    const sumaUsd = subs.reduce(
                      (acc, s) => acc + parseNumeroSeguro(s.cantidad) * parseNumeroSeguro(s.precioUnitario),
                      0
                    );
                    return (
                      <tr key={`${obra.ownerAccountId}-${obra.id}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-bold text-slate-900">
                          {cfg.empresaNombre || obra.empresaCuenta || 'Empresa'}
                        </td>
                        <td className="px-3 py-2 text-slate-800">
                          <strong>#{cfg.codigo}</strong> — {cfg.proyecto}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{cfg.comitente || '—'}</td>
                        <td className="px-3 py-2 text-center font-semibold">{subs.length}</td>
                        <td className="px-3 py-2 text-center text-slate-500">
                          {cfg.fechaPresupuesto || obra.updatedAt?.slice(0, 10) || '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-emerald-700">
                          {formatMoney(sumaUsd, cfg, 0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <div className="font-bold text-slate-800">Importar CSV de Sub-rubros / Rendimientos y Materiales del Excel</div>
          <div className="text-slate-500">
            Subí tus archivos CSV con "rendimientos" o "materiales" en el nombre para publicar todo tu Excel en la nube.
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
            <h3 className="font-bold text-sm text-slate-800">1) Sub-rubros / Rendimientos ({recetasEdit.length})</h3>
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
            placeholder="Filtrar sub-rubros..."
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
            <h3 className="font-bold text-sm text-slate-800">2) Materiales y Mano de Obra ({insumosEdit.length})</h3>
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
            placeholder="Filtrar materiales o mano de obra..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="divide-y max-h-96 overflow-y-auto text-xs">
            {materialesFiltrados.map((m) => (
              <div key={m.id} className="py-2 flex items-center justify-between gap-2">
                {editMatId === m.id ? (
                  <input
                    autoFocus
                    type="text"
                    value={editMatNombre}
                    onChange={(e) => setEditMatNombre(e.target.value)}
                    onBlur={() => {
                      onRenameInsumoGlobal?.(m, editMatNombre);
                      setEditMatId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        onRenameInsumoGlobal?.(m, editMatNombre);
                        setEditMatId(null);
                      }
                      if (e.key === 'Escape') setEditMatId(null);
                    }}
                    className="flex-1 rounded border border-blue-500 bg-blue-50 px-2 py-1 font-bold"
                  />
                ) : (
                  <div
                    onDoubleClick={() => {
                      setEditMatId(m.id);
                      setEditMatNombre(m.nombre);
                    }}
                    title="Doble clic para renombrar y validar en todos los presupuestos"
                    className="font-semibold text-slate-800 truncate flex-1 cursor-pointer hover:text-blue-700 select-none"
                  >
                    {m.nombre}
                  </div>
                )}
                <span className="text-slate-400 w-12 text-center">{m.unidad}</span>
                <DecimalTextInput
                  value={m.precio}
                  onValueChange={(num) =>
                    setInsumosEdit((p) =>
                      p.map((x) => (x.id === m.id ? { ...x, precio: num } : x))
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
