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
  Upload,
  Check,
  Users
} from 'lucide-react';

// ============================================================================
// INICIALIZACIÓN SEGURA DE FIREBASE
// ============================================================================
const viteEnv =
  typeof import.meta !== 'undefined' && import.meta && import.meta.env
    ? import.meta.env
    : {};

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
// RUBROS PRINCIPALES, CONFIGURACIÓN POR DEFECTO Y CATÁLOGO BASE AMPLIADO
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

// Valores por defecto solicitados: LLSS 71.8, IVA 22, Beneficio 20, Desperdicio 5, Rendimiento 90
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
  jornalesAlbaSemanal: 25,
  tipoObra: 'CONTRATO', // 'CONTRATO' | 'ADMINISTRACION'
  rendimientoMoPct: 90,
  desperdicioMatPct: 5,
  llssPct: 71.8,
  ivaPct: 22,
  beneficioPct: 20,
  gastosGeneralesPct: 0,
  superficie: 120,
  moneda: 'USD', // 'USD' | 'URU' | 'UI' | 'ARS'
  tcUru: 42.5, // $ URU por 1 USD (queda fijo en la obra con la fecha del presupuesto)
  valorUiUru: 6.15, // $ URU por 1 UI
  vigenciaDias: 60
};

const INITIAL_INSUMOS = [
  { id: 'ins-mo-peon', codigo: 'MO-PEON', familia: 'Mano de Obra', nombre: 'Jornal Peón Práctico', unidad: 'jornal', precio: 78.4, esPeonMatriz: true, ordenMatriz: 0, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-mo-oficial', codigo: 'MO-OFIC', familia: 'Mano de Obra', nombre: 'Jornal Oficial Albañil', unidad: 'jornal', precio: 112.0, esOficialMatriz: true, ordenMatriz: 1, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-mo-san', codigo: 'MO-SAN', familia: 'Mano de Obra', nombre: 'Jornal Oficial Sanitario', unidad: 'jornal', precio: 124.0, ordenMatriz: 2, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-mo-elec', codigo: 'MO-ELEC', familia: 'Mano de Obra', nombre: 'Jornal Oficial Electricista', unidad: 'jornal', precio: 124.0, ordenMatriz: 3, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-1', codigo: 'MAT-01', familia: 'Materiales húmedos', nombre: 'Cemento Portland x 25kg', unidad: 'bolsa', precio: 6.2, ordenMatriz: 4, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-2', codigo: 'MAT-02', familia: 'Materiales húmedos', nombre: 'Hormigón Elaborado H21', unidad: 'm³', precio: 138.0, ordenMatriz: 5, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-3', codigo: 'MAT-03', familia: 'Hierro', nombre: 'Hierro ADN 420 Ø6mm barra 12m', unidad: 'barra', precio: 5.4, ordenMatriz: 6, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-4', codigo: 'MAT-04', familia: 'Hierro', nombre: 'Hierro ADN 420 Ø8mm barra 12m', unidad: 'barra', precio: 9.2, ordenMatriz: 7, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-5', codigo: 'MAT-05', familia: 'Hierro', nombre: 'Hierro ADN 420 Ø10mm barra 12m', unidad: 'barra', precio: 14.1, ordenMatriz: 8, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-6', codigo: 'MAT-06', familia: 'Hierro', nombre: 'Hierro ADN 420 Ø12mm barra 12m', unidad: 'barra', precio: 19.4, ordenMatriz: 9, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-7', codigo: 'MAT-07', familia: 'Hierro', nombre: 'Malla electrosoldada 15x15 Ø4.2mm (2.4x6m)', unidad: 'paño', precio: 42.0, ordenMatriz: 10, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-8', codigo: 'MAT-08', familia: 'Hierro', nombre: 'Alambre negro recocido N°16', unidad: 'kg', precio: 2.9, ordenMatriz: 11, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-9', codigo: 'MAT-09', familia: 'Materiales a granel', nombre: 'Arena sucia / terciada', unidad: 'm³', precio: 31.0, ordenMatriz: 12, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-10', codigo: 'MAT-10', familia: 'Materiales a granel', nombre: 'Arena fina limpia', unidad: 'm³', precio: 35.0, ordenMatriz: 13, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-11', codigo: 'MAT-11', familia: 'Materiales a granel', nombre: 'Pedregullo lavado', unidad: 'm³', precio: 41.0, ordenMatriz: 14, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-12', codigo: 'MAT-12', familia: 'Materiales a granel', nombre: 'Balasto compactable / tosca', unidad: 'm³', precio: 24.0, ordenMatriz: 15, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-13', codigo: 'MAT-13', familia: 'Barraca', nombre: 'Ticholo cerámico 12x25x25', unidad: 'u', precio: 0.62, ordenMatriz: 16, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-14', codigo: 'MAT-14', familia: 'Barraca', nombre: 'Ticholo cerámico 18x25x25', unidad: 'u', precio: 0.78, ordenMatriz: 17, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-15', codigo: 'MAT-15', familia: 'Barraca', nombre: 'Ladrillo de campo macizo', unidad: 'u', precio: 0.36, ordenMatriz: 18, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-16', codigo: 'MAT-16', familia: 'Barraca', nombre: 'Bloque hormigón vibrado 12x20x40', unidad: 'u', precio: 1.35, ordenMatriz: 19, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-17', codigo: 'MAT-17', familia: 'Barraca', nombre: 'Bloque hormigón vibrado 20x20x40', unidad: 'u', precio: 1.85, ordenMatriz: 20, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-18', codigo: 'MAT-18', familia: 'Materiales húmedos', nombre: 'Cal hidratada x 25kg', unidad: 'bolsa', precio: 6.8, ordenMatriz: 21, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-19', codigo: 'MAT-19', familia: 'Materiales húmedos', nombre: 'Hidrófugo químico inorgánico', unidad: 'lt', precio: 2.6, ordenMatriz: 22, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-20', codigo: 'MAT-20', familia: 'Materiales húmedos', nombre: 'Membrana asfáltica c/aluminio 4mm x 10m²', unidad: 'rollo', precio: 48.0, ordenMatriz: 23, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-21', codigo: 'MAT-21', familia: 'Materiales húmedos', nombre: 'Adhesivo cementicio impermeable x 25kg', unidad: 'bolsa', precio: 11.4, ordenMatriz: 24, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-22', codigo: 'MAT-22', familia: 'Barraca', nombre: 'Porcelanato 60x60 rectificado 1ra', unidad: 'm²', precio: 24.5, ordenMatriz: 25, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-23', codigo: 'MAT-23', familia: 'Barraca', nombre: 'Tabla pino encofrado 1"x6"x3.30m', unidad: 'u', precio: 6.4, ordenMatriz: 26, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-24', codigo: 'MAT-24', familia: 'Materiales secos', nombre: 'Placa yeso estándar 12.5mm (1.20x2.40m)', unidad: 'placa', precio: 11.8, ordenMatriz: 27, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-25', codigo: 'MAT-25', familia: 'Materiales secos', nombre: 'Perfil solera/montante galvanizado 70mm x 2.60m', unidad: 'barra', precio: 5.9, ordenMatriz: 28, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-26', codigo: 'MAT-26', familia: 'Materiales secos', nombre: 'Lana de vidrio c/aluminio 50mm', unidad: 'm²', precio: 4.3, ordenMatriz: 29, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-27', codigo: 'MAT-27', familia: 'Sanitaria', nombre: 'Caño PPR termofusión Ø25mm tira 4m', unidad: 'tira', precio: 9.8, ordenMatriz: 30, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-28', codigo: 'MAT-28', familia: 'Sanitaria', nombre: 'Caño PVC sanitario Ø110mm tira 4m', unidad: 'tira', precio: 18.5, ordenMatriz: 31, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-29', codigo: 'MAT-29', familia: 'Sanitaria', nombre: 'Cámara séptica / registro prefabricado', unidad: 'u', precio: 85.0, ordenMatriz: 32, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-30', codigo: 'MAT-30', familia: 'Electricidad', nombre: 'Caño corrugado ignífugo Ø20mm rollo 25m', unidad: 'rollo', precio: 12.5, ordenMatriz: 33, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-31', codigo: 'MAT-31', familia: 'Electricidad', nombre: 'Cable unipolar antillama 2mm² rollo 100m', unidad: 'rollo', precio: 36.0, ordenMatriz: 34, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-32', codigo: 'MAT-32', familia: 'Electricidad', nombre: 'Módulo llave / tomacorriente completo c/caja', unidad: 'u', precio: 7.5, ordenMatriz: 35, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-33', codigo: 'MAT-33', familia: 'Barraca', nombre: 'Pintura látex acrílico interior x 20L', unidad: 'balde', precio: 68.0, ordenMatriz: 36, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-34', codigo: 'MAT-34', familia: 'Barraca', nombre: 'Pintura impermeabilizante frente x 20L', unidad: 'balde', precio: 86.0, ordenMatriz: 37, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-35', codigo: 'MAT-35', familia: 'Barraca', nombre: 'Enduido plástico interior x 20kg', unidad: 'balde', precio: 34.0, ordenMatriz: 38, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-36', codigo: 'MAT-36', familia: 'Barraca', nombre: 'Abertura aluminio anodizado serie 25 c/DVH', unidad: 'm²', precio: 195.0, ordenMatriz: 39, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-37', codigo: 'MAT-37', familia: 'Barraca', nombre: 'Puerta interior madera marco y herrajes', unidad: 'u', precio: 165.0, ordenMatriz: 40, actualizado: HOY_ISO, scope: 'GLOBAL' }
];

const INITIAL_RECETAS = [
  { id: 'rec-1', codigo: 'R-001', rubroPadre: '01. Implantación y Movimiento de Suelos', rubro: 'Implantación, obrador y replanteo general', unidad: 'gl', rendimientoHs: 24, ordenMatriz: 1, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-23', cantidad: 12 }, { insumoId: 'ins-mo-oficial', cantidad: 1.5 }, { insumoId: 'ins-mo-peon', cantidad: 1.5 }] },
  { id: 'rec-2', codigo: 'R-002', rubroPadre: '01. Implantación y Movimiento de Suelos', rubro: 'Excavación manual de zanjas y patines', unidad: 'm³', rendimientoHs: 3.2, ordenMatriz: 2, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-mo-peon', cantidad: 0.4 }] },
  { id: 'rec-3', codigo: 'R-003', rubroPadre: '01. Implantación y Movimiento de Suelos', rubro: 'Relleno y compactación con balasto en capas', unidad: 'm³', rendimientoHs: 1.8, ordenMatriz: 3, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-12', cantidad: 1.25 }, { insumoId: 'ins-mo-peon', cantidad: 0.225 }] },
  { id: 'rec-4', codigo: 'R-004', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Platea de fundación HºAº esp. 15 cm', unidad: 'm²', rendimientoHs: 1.4, ordenMatriz: 4, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-2', cantidad: 0.16 }, { insumoId: 'ins-7', cantidad: 0.16 }, { insumoId: 'ins-mo-oficial', cantidad: 0.09 }, { insumoId: 'ins-mo-peon', cantidad: 0.085 }] },
  { id: 'rec-5', codigo: 'R-005', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Patines y vigas de fundación HºAº', unidad: 'm³', rendimientoHs: 7.2, ordenMatriz: 5, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-2', cantidad: 1.05 }, { insumoId: 'ins-6', cantidad: 5.5 }, { insumoId: 'ins-3', cantidad: 4.0 }, { insumoId: 'ins-8', cantidad: 1.2 }, { insumoId: 'ins-23', cantidad: 2.5 }, { insumoId: 'ins-mo-oficial', cantidad: 0.48 }, { insumoId: 'ins-mo-peon', cantidad: 0.42 }] },
  { id: 'rec-6', codigo: 'R-006', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Pilares y vigas superiores HºAº', unidad: 'm³', rendimientoHs: 9.6, ordenMatriz: 6, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-2', cantidad: 1.05 }, { insumoId: 'ins-6', cantidad: 6.8 }, { insumoId: 'ins-3', cantidad: 5.0 }, { insumoId: 'ins-23', cantidad: 4.2 }, { insumoId: 'ins-mo-oficial', cantidad: 0.65 }, { insumoId: 'ins-mo-peon', cantidad: 0.55 }] },
  { id: 'rec-7', codigo: 'R-007', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Losa maciza de hormigón armado esp. 12 cm', unidad: 'm²', rendimientoHs: 2.2, ordenMatriz: 7, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-2', cantidad: 0.13 }, { insumoId: 'ins-5', cantidad: 1.1 }, { insumoId: 'ins-23', cantidad: 0.8 }, { insumoId: 'ins-mo-oficial', cantidad: 0.15 }, { insumoId: 'ins-mo-peon', cantidad: 0.125 }] },
  { id: 'rec-8', codigo: 'R-008', rubroPadre: '03. Mampostería y Cerramientos', rubro: 'Muro exterior ticholo cerámico hueco 18 cm', unidad: 'm²', rendimientoHs: 1.8, ordenMatriz: 8, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-14', cantidad: 16.5 }, { insumoId: 'ins-1', cantidad: 0.35 }, { insumoId: 'ins-18', cantidad: 0.2 }, { insumoId: 'ins-9', cantidad: 0.03 }, { insumoId: 'ins-mo-oficial', cantidad: 0.12 }, { insumoId: 'ins-mo-peon', cantidad: 0.105 }] },
  { id: 'rec-9', codigo: 'R-009', rubroPadre: '03. Mampostería y Cerramientos', rubro: 'Muro interior tabique ticholo 12 cm', unidad: 'm²', rendimientoHs: 1.45, ordenMatriz: 9, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-13', cantidad: 16.5 }, { insumoId: 'ins-1', cantidad: 0.25 }, { insumoId: 'ins-18', cantidad: 0.16 }, { insumoId: 'ins-9', cantidad: 0.022 }, { insumoId: 'ins-mo-oficial', cantidad: 0.1 }, { insumoId: 'ins-mo-peon', cantidad: 0.08 }] },
  { id: 'rec-10', codigo: 'R-010', rubroPadre: '03. Mampostería y Cerramientos', rubro: 'Muro ladrillo de campo visto 15 cm', unidad: 'm²', rendimientoHs: 2.6, ordenMatriz: 10, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-15', cantidad: 58 }, { insumoId: 'ins-1', cantidad: 0.45 }, { insumoId: 'ins-18', cantidad: 0.3 }, { insumoId: 'ins-9', cantidad: 0.04 }, { insumoId: 'ins-mo-oficial', cantidad: 0.18 }, { insumoId: 'ins-mo-peon', cantidad: 0.145 }] },
  { id: 'rec-11', codigo: 'R-011', rubroPadre: '03. Mampostería y Cerramientos', rubro: 'Muro bloque hormigón vibrado 20x20x40', unidad: 'm²', rendimientoHs: 2.0, ordenMatriz: 11, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-17', cantidad: 13 }, { insumoId: 'ins-1', cantidad: 0.42 }, { insumoId: 'ins-9', cantidad: 0.035 }, { insumoId: 'ins-mo-oficial', cantidad: 0.13 }, { insumoId: 'ins-mo-peon', cantidad: 0.12 }] },
  { id: 'rec-12', codigo: 'R-012', rubroPadre: '03. Mampostería y Cerramientos', rubro: 'Tabique liviano yeso doble placa c/aislación', unidad: 'm²', rendimientoHs: 1.1, ordenMatriz: 12, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-24', cantidad: 0.75 }, { insumoId: 'ins-25', cantidad: 1.15 }, { insumoId: 'ins-26', cantidad: 1.05 }, { insumoId: 'ins-mo-oficial', cantidad: 0.08 }, { insumoId: 'ins-mo-peon', cantidad: 0.055 }] },
  { id: 'rec-13', codigo: 'R-013', rubroPadre: '04. Impermeabilizaciones y Aislaciones', rubro: 'Capa aisladora horizontal doble c/hidrófugo', unidad: 'ml', rendimientoHs: 0.55, ordenMatriz: 13, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-1', cantidad: 0.18 }, { insumoId: 'ins-19', cantidad: 0.25 }, { insumoId: 'ins-9', cantidad: 0.012 }, { insumoId: 'ins-mo-oficial', cantidad: 0.04 }, { insumoId: 'ins-mo-peon', cantidad: 0.03 }] },
  { id: 'rec-14', codigo: 'R-014', rubroPadre: '04. Impermeabilizaciones y Aislaciones', rubro: 'Impermeabilización azotea c/membrana asfáltica 4mm', unidad: 'm²', rendimientoHs: 0.65, ordenMatriz: 14, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-20', cantidad: 0.115 }, { insumoId: 'ins-mo-oficial', cantidad: 0.05 }, { insumoId: 'ins-mo-peon', cantidad: 0.03 }] },
  { id: 'rec-15', codigo: 'R-015', rubroPadre: '05. Revoques', rubro: 'Revoque exterior 3 capas (hidrófugo, grueso y fino)', unidad: 'm²', rendimientoHs: 1.55, ordenMatriz: 15, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-1', cantidad: 0.32 }, { insumoId: 'ins-18', cantidad: 0.25 }, { insumoId: 'ins-19', cantidad: 0.35 }, { insumoId: 'ins-10', cantidad: 0.038 }, { insumoId: 'ins-mo-oficial', cantidad: 0.11 }, { insumoId: 'ins-mo-peon', cantidad: 0.085 }] },
  { id: 'rec-16', codigo: 'R-016', rubroPadre: '05. Revoques', rubro: 'Revoque interior grueso y fino a la cal', unidad: 'm²', rendimientoHs: 1.15, ordenMatriz: 16, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-1', cantidad: 0.18 }, { insumoId: 'ins-18', cantidad: 0.24 }, { insumoId: 'ins-10', cantidad: 0.03 }, { insumoId: 'ins-mo-oficial', cantidad: 0.08 }, { insumoId: 'ins-mo-peon', cantidad: 0.065 }] },
  { id: 'rec-17', codigo: 'R-017', rubroPadre: '06. Contrapisos y Carpetas', rubro: 'Contrapiso hormigón armado sobre terreno esp. 10 cm', unidad: 'm²', rendimientoHs: 0.95, ordenMatriz: 17, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-1', cantidad: 0.65 }, { insumoId: 'ins-9', cantidad: 0.06 }, { insumoId: 'ins-11', cantidad: 0.07 }, { insumoId: 'ins-7', cantidad: 0.08 }, { insumoId: 'ins-mo-oficial', cantidad: 0.06 }, { insumoId: 'ins-mo-peon', cantidad: 0.06 }] },
  { id: 'rec-18', codigo: 'R-018', rubroPadre: '06. Contrapisos y Carpetas', rubro: 'Carpeta de nivelación arena y portland esp. 3 cm', unidad: 'm²', rendimientoHs: 0.75, ordenMatriz: 18, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-1', cantidad: 0.42 }, { insumoId: 'ins-9', cantidad: 0.035 }, { insumoId: 'ins-mo-oficial', cantidad: 0.05 }, { insumoId: 'ins-mo-peon', cantidad: 0.045 }] },
  { id: 'rec-19', codigo: 'R-019', rubroPadre: '07. Pisos y Revestimientos', rubro: 'Colocación de piso porcelanato 60x60 incl. adhesivo', unidad: 'm²', rendimientoHs: 1.25, ordenMatriz: 19, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-22', cantidad: 1.08 }, { insumoId: 'ins-21', cantidad: 0.24 }, { insumoId: 'ins-mo-oficial', cantidad: 0.09 }, { insumoId: 'ins-mo-peon', cantidad: 0.065 }] },
  { id: 'rec-20', codigo: 'R-020', rubroPadre: '07. Pisos y Revestimientos', rubro: 'Revestimiento cerámico/porcelanato en baños y cocina', unidad: 'm²', rendimientoHs: 1.45, ordenMatriz: 20, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-22', cantidad: 1.1 }, { insumoId: 'ins-21', cantidad: 0.26 }, { insumoId: 'ins-mo-oficial', cantidad: 0.11 }, { insumoId: 'ins-mo-peon', cantidad: 0.07 }] },
  { id: 'rec-21', codigo: 'R-021', rubroPadre: '08. Cielorrasos', rubro: 'Cielorraso junta tomada placa de yeso estructura galv.', unidad: 'm²', rendimientoHs: 1.05, ordenMatriz: 21, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-24', cantidad: 0.38 }, { insumoId: 'ins-25', cantidad: 0.95 }, { insumoId: 'ins-mo-oficial', cantidad: 0.075 }, { insumoId: 'ins-mo-peon', cantidad: 0.055 }] },
  { id: 'rec-22', codigo: 'R-022', rubroPadre: '09. Carpinterías y Aberturas', rubro: 'Provisión y colocación aberturas aluminio c/DVH', unidad: 'm²', rendimientoHs: 1.2, ordenMatriz: 22, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-36', cantidad: 1.0 }, { insumoId: 'ins-mo-oficial', cantidad: 0.09 }, { insumoId: 'ins-mo-peon', cantidad: 0.06 }] },
  { id: 'rec-23', codigo: 'R-023', rubroPadre: '09. Carpinterías y Aberturas', rubro: 'Puerta interior madera completa colocada', unidad: 'u', rendimientoHs: 2.4, ordenMatriz: 23, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-37', cantidad: 1.0 }, { insumoId: 'ins-mo-oficial', cantidad: 0.18 }, { insumoId: 'ins-mo-peon', cantidad: 0.12 }] },
  { id: 'rec-24', codigo: 'R-024', rubroPadre: '10. Instalación Sanitaria', rubro: 'Tendido cañería agua fría y caliente termofusión', unidad: 'ml', rendimientoHs: 0.75, ordenMatriz: 24, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-27', cantidad: 0.28 }, { insumoId: 'ins-mo-san', cantidad: 0.06 }, { insumoId: 'ins-mo-peon', cantidad: 0.035 }] },
  { id: 'rec-25', codigo: 'R-025', rubroPadre: '10. Instalación Sanitaria', rubro: 'Desagües primarios y secundarios PVC Ø110mm', unidad: 'ml', rendimientoHs: 0.85, ordenMatriz: 25, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-28', cantidad: 0.27 }, { insumoId: 'ins-29', cantidad: 0.08 }, { insumoId: 'ins-mo-san', cantidad: 0.065 }, { insumoId: 'ins-mo-peon', cantidad: 0.04 }] },
  { id: 'rec-26', codigo: 'R-026', rubroPadre: '11. Instalación Eléctrica', rubro: 'Puesto eléctrico completo embutido (caño, cable, módulo)', unidad: 'u', rendimientoHs: 1.6, ordenMatriz: 26, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-30', cantidad: 0.18 }, { insumoId: 'ins-31', cantidad: 0.14 }, { insumoId: 'ins-32', cantidad: 1.0 }, { insumoId: 'ins-mo-elec', cantidad: 0.13 }, { insumoId: 'ins-mo-peon', cantidad: 0.07 }] },
  { id: 'rec-27', codigo: 'R-027', rubroPadre: '12. Pintura', rubro: 'Pintura látex interior muros y cielorrasos c/enduido', unidad: 'm²', rendimientoHs: 0.55, ordenMatriz: 27, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-33', cantidad: 0.016 }, { insumoId: 'ins-35', cantidad: 0.02 }, { insumoId: 'ins-mo-oficial', cantidad: 0.045 }, { insumoId: 'ins-mo-peon', cantidad: 0.025 }] },
  { id: 'rec-28', codigo: 'R-028', rubroPadre: '12. Pintura', rubro: 'Pintura impermeabilizante exterior en fachadas (3 manos)', unidad: 'm²', rendimientoHs: 0.5, ordenMatriz: 28, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-34', cantidad: 0.018 }, { insumoId: 'ins-mo-oficial', cantidad: 0.04 }, { insumoId: 'ins-mo-peon', cantidad: 0.022 }] }
];

const INITIAL_SETTINGS = {
  brandName: 'Estudio Presupuestador Pro',
  trialDays: 30,
  claveMaestra: 'admin123',
  paywallEnabled: false,
  updatedAt: HOY_ISO
};

const MANUAL_PLACAS = [
  {
    titulo: '1. Faja Vertical Izquierda y Logo de Empresa',
    texto:
      'A la izquierda tenés la barra vertical minimalista con íconos que al apoyar el cursor despliega Salir, Imprimir, Obra, Presupuesto, Insumos, Recetas, Cronograma, Obras Empresa, CSV, Guía e Imprimir Materiales. Arriba a la izquierda podés subir el logo fijo de tu empresa.'
  },
  {
    titulo: '2. Obra y Datos Guardados por Defecto',
    texto:
      'En DATOS EMPRESA / PROPIETARIO / OBRA quedan guardados para siempre los datos de tu empresa y representante firmante. Solo Moneda y Tipo de Obra usan desplegable; el resto son casilleros directos con LLSS 71.8%, IVA 22%, Beneficio 20%, Desperdicio 5% y Rendimiento 90%.'
  },
  {
    titulo: '3. Presupuesto, Calculadora Central y Unificación',
    texto:
      'Los encabezados quedan fijos y solo se desplazan los rubros. Si cargás dos veces el mismo sub-rubro se unifican solos guardando las cargas previas como referencias. La calculadora central acepta punto o coma sin flechas e indica la unidad exacta.'
  },
  {
    titulo: '4. Insumos, Recetas y Doble Clic para Corregir o Unificar',
    texto:
      'En Insumos tenés una sola planilla con cambio instantáneo entre $ y USD. Con doble clic sobre cualquier material o sub-rubro podés corregir su nombre (o escribir el de otro existente para unificarlos en uno solo sin que ningún presupuesto pierda el ítem).'
  },
  {
    titulo: '5. Cronograma Gantt por Gremios (A / S / E) e Impresiones PDF',
    texto:
      'El Gantt redondea jornales hacia arriba, muestra una tira azul continua por tarea con flechas en los extremos, calcula las 3 filas diarias de Albañilería, Sanitaria y Eléctrica y genera PDFs limpios de Presupuesto (con firma), Gantt y Lista de Materiales.'
  }
];

// Orden de familias para Imprimir Lista de Materiales (sin mano de obra y sin títulos intermedios)
const ORDEN_FAMILIAS_MATERIALES = [
  'barraca',
  'electricidad',
  'sanitaria',
  'materiales secos',
  'materiales humedos',
  'materiales a granel',
  'hierro'
];

// ============================================================================
// UTILIDADES DE TEXTO, NÚMEROS, MONEDAS, DEDUPLICACIÓN Y MATRIZ EXCEL (.XLSX)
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

function limpiarTextoDecimalInput(val) {
  return String(val ?? '').replace(/[^0-9.,]/g, '');
}

function simboloMoneda(moneda = 'USD') {
  if (moneda === 'URU') return '$';
  if (moneda === 'UI') return 'UI';
  if (moneda === 'ARS') return '$ ARG';
  return 'US$';
}

function obtenerFactorMonedaDesdeUsd(configObj) {
  const mon = configObj?.moneda || 'USD';
  const tcUru = Number(configObj?.tcUru) > 0 ? Number(configObj.tcUru) : 42.5;
  const valorUi = Number(configObj?.valorUiUru) > 0 ? Number(configObj.valorUiUru) : 6.15;
  if (mon === 'URU') return tcUru;
  if (mon === 'UI') return tcUru / valorUi;
  return 1;
}

function formatMoney(val, moneda = 'USD', decimals = 0) {
  const num = Number(val) || 0;
  return `${simboloMoneda(moneda)} ${num.toLocaleString('es-UY', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })}`;
}

function esInsumoManoDeObra(ins) {
  if (!ins) return false;
  if (ins.esPeonMatriz || ins.esOficialMatriz) return true;
  const fam = normalizarTexto(ins.familia || '');
  const uni = normalizarTexto(ins.unidad || '');
  const nom = normalizarTexto(ins.nombre || '');
  return (
    fam.includes('mano de obra') ||
    uni === 'hs' ||
    uni === 'jornal' ||
    uni === 'jornales' ||
    nom.startsWith('jornal ')
  );
}

function inferirFamiliaDesdeNombreMaterial(nombre) {
  const t = normalizarTexto(nombre);
  if (t.includes('jornal') || t.includes('oficial') || t.includes('peon')) return 'Mano de Obra';
  if (t.includes('hierro') || t.includes('malla') || t.includes('alambre') || t.includes('acero') || t.includes('estrib'))
    return 'Hierro';
  if (t.includes('cable') || t.includes('corrugado') || t.includes('tablero') || t.includes('termica') || t.includes('disyuntor') || t.includes('tomacorriente') || t.includes('luminaria') || t.includes('electr'))
    return 'Electricidad';
  if (t.includes('pvc') || t.includes('ppr') || t.includes('termofusion') || t.includes('sanitar') || t.includes('griferia') || t.includes('inodoro') || t.includes('tanque') || t.includes('camara') || t.includes('sifon'))
    return 'Sanitaria';
  if (t.includes('yeso') || t.includes('durlock') || t.includes('montante') || t.includes('solera') || t.includes('lana de vidrio') || t.includes('steel') || t.includes('masilla'))
    return 'Materiales secos';
  if (t.includes('arena') || t.includes('pedregullo') || t.includes('balasto') || t.includes('tosca') || t.includes('gravilla') || t.includes('piedra partida'))
    return 'Materiales a granel';
  if (t.includes('cemento') || t.includes('portland') || t.includes('cal ') || t.startsWith('cal') || t.includes('hormigon') || t.includes('hidrofugo') || t.includes('adhesivo') || t.includes('membrana') || t.includes('asfal'))
    return 'Materiales húmedos';
  return 'Barraca';
}

function inferirUnidadDesdeNombreMaterial(nombre) {
  const t = normalizarTexto(nombre);
  if (t.includes('jornal')) return 'jornal';
  if (t.includes('m3') || t.includes('m³')) return 'm³';
  if (t.includes('m2') || t.includes('m²')) return 'm²';
  if (t.includes('bolsa') || t.includes('25kg') || t.includes('50kg')) return 'bolsa';
  if (t.includes('barra') || t.includes('12m')) return 'barra';
  if (t.includes('rollo')) return 'rollo';
  if (t.includes('balde') || t.includes('20l')) return 'balde';
  if (t.includes('placa')) return 'placa';
  if (t.includes('kg')) return 'kg';
  if (t.includes('lt') || t.includes('litro')) return 'lt';
  if (t.includes('ml')) return 'ml';
  return 'u';
}

function ordenFamiliaMaterial(ins) {
  const fam = normalizarTexto(ins?.familia || inferirFamiliaDesdeNombreMaterial(ins?.nombre || ''));
  const idx = ORDEN_FAMILIAS_MATERIALES.findIndex((f) => fam.includes(f));
  return idx >= 0 ? idx : 0;
}

function tipoDimensionUnidad(unidad) {
  const u = normalizarTexto(unidad || 'm²');
  if (u === 'm3' || u === 'm³' || u.includes('m3') || u.includes('m³')) return 'M3';
  if (u === 'm2' || u === 'm²' || u.includes('m2') || u.includes('m²')) return 'M2';
  if (u === 'ml' || u === 'm' || u.startsWith('metro')) return 'ML';
  return 'U';
}

function descripcionMedidasUnidad(unidad) {
  const tipo = tipoDimensionUnidad(unidad);
  if (tipo === 'M3') return 'Ingresar Largo, Ancho y Alto en metros (m) → calcula m³';
  if (tipo === 'M2') return 'Ingresar Largo y Ancho en metros (m) → calcula m²';
  if (tipo === 'ML') return 'Ingresar Largo en metros lineales (m) → calcula ml';
  return `Ingresar Cantidad directa en unidades (${unidad || 'u'})`;
}

function calcularMetrajeReferencia(fila, unidad) {
  const tipo = tipoDimensionUnidad(unidad);
  const cant = parseNumeroSeguro(fila?.veces ?? 1) || 0;
  const largo = parseNumeroSeguro(fila?.largo);
  const ancho = parseNumeroSeguro(fila?.ancho);
  const alto = parseNumeroSeguro(fila?.alto);

  if (tipo === 'M3') return Number((cant * largo * ancho * alto).toFixed(2));
  if (tipo === 'M2') return Number((cant * largo * ancho).toFixed(2));
  if (tipo === 'ML') return Number((cant * largo).toFixed(2));
  return Number(cant.toFixed(2));
}

function inferirRubroPadre(receta) {
  if (receta?.rubroPadre && String(receta.rubroPadre).trim()) {
    return String(receta.rubroPadre).trim();
  }
  const txt = normalizarTexto(`${receta?.codigo || ''} ${receta?.detalle || ''} ${receta?.rubro || ''}`);
  if (txt.includes('excav') || txt.includes('suelo') || txt.includes('implant') || txt.includes('replanteo') || txt.includes('limpieza'))
    return '01. Implantación y Movimiento de Suelos';
  if (txt.includes('platea') || txt.includes('patin') || txt.includes('viga') || txt.includes('pilar') || txt.includes('losa') || txt.includes('hormigon') || txt.includes('fundac'))
    return '02. Cimentaciones y Estructura HºAº';
  if (txt.includes('muro') || txt.includes('tabique') || txt.includes('ladrillo') || txt.includes('ticholo') || txt.includes('bloque') || txt.includes('mamp'))
    return '03. Mampostería y Cerramientos';
  if (txt.includes('impermeab') || txt.includes('aisla') || txt.includes('membrana') || txt.includes('hidrof'))
    return '04. Impermeabilizaciones y Aislaciones';
  if (txt.includes('revoq') || txt.includes('azotado'))
    return '05. Revoques';
  if (txt.includes('contrapiso') || txt.includes('carpeta'))
    return '06. Contrapisos y Carpetas';
  if (txt.includes('piso') || txt.includes('porcelanato') || txt.includes('ceram') || txt.includes('revest') || txt.includes('zocalo'))
    return '07. Pisos y Revestimientos';
  if (txt.includes('cielorraso') || txt.includes('yeso'))
    return '08. Cielorrasos';
  if (txt.includes('abertura') || txt.includes('puerta') || txt.includes('ventana') || txt.includes('carpint'))
    return '09. Carpinterías y Aberturas';
  if (txt.includes('sanit') || txt.includes('agua') || txt.includes('desague') || txt.includes('termofus') || txt.includes('camara'))
    return '10. Instalación Sanitaria';
  if (txt.includes('electr') || txt.includes('tablero') || txt.includes('cable') || txt.includes('puesto'))
    return '11. Instalación Eléctrica';
  if (txt.includes('pint') || txt.includes('enduido'))
    return '12. Pintura';
  return '13. Equipamiento y Exteriores';
}

function inferirGremioSubrubro(sr) {
  const txt = normalizarTexto(`${sr?.rubroPadre || ''} ${sr?.nombre || ''}`);
  if (txt.includes('sanit') || txt.includes('agua') || txt.includes('desague') || txt.includes('termofus'))
    return 'S';
  if (txt.includes('electr') || txt.includes('cable') || txt.includes('tablero') || txt.includes('ilumin'))
    return 'E';
  return 'A';
}

function sumarDiasIso(fechaIso, dias) {
  const base = new Date(`${fechaIso || HOY_ISO}T12:00:00`);
  if (Number.isNaN(base.getTime())) return HOY_ISO;
  base.setDate(base.getDate() + Math.max(0, Math.round(dias)));
  return base.toISOString().slice(0, 10);
}

function formatearFechaCorta(fechaIso) {
  if (!fechaIso) return '—';
  const partes = String(fechaIso).slice(0, 10).split('-');
  if (partes.length !== 3) return fechaIso;
  return `${partes[2]}/${partes[1]}/${partes[0].slice(2)}`;
}

// ============================================================================
// DETECCIÓN DE REPETIDOS / SIMILARES Y UNIFICACIÓN SIN PÉRDIDA EN PRESUPUESTOS
// ============================================================================
const STOPWORDS_COMPARACION = new Set([
  'de', 'del', 'la', 'las', 'el', 'los', 'en', 'con', 'por', 'para', 'y', 'o', 'a', 'x', 'c'
]);

function tokenizarParaComparacion(str) {
  const limpio = normalizarTexto(str)
    .replace(/m²/g, 'm2')
    .replace(/m³/g, 'm3')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/[^a-z0-9.]+/g, ' ');
  return limpio
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t && !STOPWORDS_COMPARACION.has(t));
}

function claveCanonicaComparacion(str) {
  const tokens = tokenizarParaComparacion(str);
  if (!tokens.length) return normalizarTexto(str);
  return Array.from(new Set(tokens)).sort().join(' ');
}

function calcularSimilitudTextos(a, b) {
  const na = normalizarTexto(a);
  const nb = normalizarTexto(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (claveCanonicaComparacion(a) === claveCanonicaComparacion(b)) return 0.98;

  const tokA = tokenizarParaComparacion(a);
  const tokB = tokenizarParaComparacion(b);
  const numsA = tokA.filter((t) => /^\d+(\.\d+)?$/.test(t));
  const numsB = tokB.filter((t) => /^\d+(\.\d+)?$/.test(t));
  const penalizacionNumeros =
    numsA.length > 0 && numsB.length > 0 && numsA.join('|') !== numsB.join('|') ? 0.22 : 0;

  const setA = new Set(tokA);
  const setB = new Set(tokB);
  let interTok = 0;
  setA.forEach((t) => {
    if (setB.has(t)) interTok += 1;
  });
  const unionTok = new Set([...tokA, ...tokB]).size || 1;
  const jaccard = interTok / unionTok;

  const bigrams = (s) => {
    const limpio = s.replace(/\s+/g, ' ');
    const arr = [];
    for (let i = 0; i < limpio.length - 1; i++) arr.push(limpio.slice(i, i + 2));
    return arr;
  };
  const biA = bigrams(na);
  const biB = bigrams(nb);
  let interBi = 0;
  const usados = new Array(biB.length).fill(false);
  for (let i = 0; i < biA.length; i++) {
    for (let j = 0; j < biB.length; j++) {
      if (!usados[j] && biA[i] === biB[j]) {
        interBi += 1;
        usados[j] = true;
        break;
      }
    }
  }
  const dice = biA.length + biB.length > 0 ? (2 * interBi) / (biA.length + biB.length) : 0;

  return Math.max(0, Number((jaccard * 0.55 + dice * 0.45 - penalizacionNumeros).toFixed(3)));
}

function unificarInsumoEnCatalogoMaestro(catalogo, idQueda, idAbsorbido, nombreFinalOpcional = null) {
  const listaIns = Array.isArray(catalogo?.insumos) ? catalogo.insumos : [];
  const listaRec = Array.isArray(catalogo?.recetas) ? catalogo.recetas : [];
  if (!idQueda || !idAbsorbido || idQueda === idAbsorbido) return { insumos: listaIns, recetas: listaRec };

  const principal = listaIns.find((i) => i.id === idQueda);
  const absorbido = listaIns.find((i) => i.id === idAbsorbido);
  if (!principal || !absorbido) return { insumos: listaIns, recetas: listaRec };

  const nombreFinal = (nombreFinalOpcional && String(nombreFinalOpcional).trim()) || principal.nombre;
  const nombresAnteriores = Array.from(
    new Set(
      [
        ...(Array.isArray(principal.nombresAnteriores) ? principal.nombresAnteriores : []),
        ...(Array.isArray(absorbido.nombresAnteriores) ? absorbido.nombresAnteriores : []),
        principal.nombre,
        absorbido.nombre
      ].filter((n) => n && normalizarTexto(n) !== normalizarTexto(nombreFinal))
    )
  );
  const idsAnteriores = Array.from(
    new Set([
      ...(Array.isArray(principal.idsAnteriores) ? principal.idsAnteriores : []),
      ...(Array.isArray(absorbido.idsAnteriores) ? absorbido.idsAnteriores : []),
      absorbido.id
    ])
  );

  const nuevosInsumos = listaIns
    .filter((i) => i.id !== idAbsorbido)
    .map((i) =>
      i.id === idQueda
        ? {
            ...i,
            nombre: nombreFinal,
            precio: Number(i.precio) > 0 ? Number(i.precio) : Number(absorbido.precio) || 0,
            nombresAnteriores,
            idsAnteriores,
            actualizado: HOY_ISO
          }
        : i
    );

  const nuevasRecetas = listaRec.map((rec) => {
    const comps = Array.isArray(rec.insumos) ? rec.insumos : [];
    if (!comps.some((c) => c.insumoId === idAbsorbido)) return rec;
    const acum = new Map();
    comps.forEach((c) => {
      const targetId = c.insumoId === idAbsorbido ? idQueda : c.insumoId;
      const prevCant = acum.get(targetId) || 0;
      acum.set(targetId, Number((prevCant + (Number(c.cantidad) || 0)).toFixed(5)));
    });
    return {
      ...rec,
      insumos: Array.from(acum.entries()).map(([insumoId, cantidad]) => ({ insumoId, cantidad }))
    };
  });

  return { insumos: nuevosInsumos, recetas: nuevasRecetas };
}

function unificarRecetaEnCatalogoMaestro(catalogo, idQueda, idAbsorbido, nombreFinalOpcional = null) {
  const listaIns = Array.isArray(catalogo?.insumos) ? catalogo.insumos : [];
  const listaRec = Array.isArray(catalogo?.recetas) ? catalogo.recetas : [];
  if (!idQueda || !idAbsorbido || idQueda === idAbsorbido) return { insumos: listaIns, recetas: listaRec };

  const principal = listaRec.find((r) => r.id === idQueda);
  const absorbida = listaRec.find((r) => r.id === idAbsorbido);
  if (!principal || !absorbida) return { insumos: listaIns, recetas: listaRec };

  const nombreFinal = (nombreFinalOpcional && String(nombreFinalOpcional).trim()) || principal.rubro;
  const nombresAnteriores = Array.from(
    new Set(
      [
        ...(Array.isArray(principal.nombresAnteriores) ? principal.nombresAnteriores : []),
        ...(Array.isArray(absorbida.nombresAnteriores) ? absorbida.nombresAnteriores : []),
        principal.rubro,
        absorbida.rubro
      ].filter((n) => n && normalizarTexto(n) !== normalizarTexto(nombreFinal))
    )
  );
  const idsAnteriores = Array.from(
    new Set([
      ...(Array.isArray(principal.idsAnteriores) ? principal.idsAnteriores : []),
      ...(Array.isArray(absorbida.idsAnteriores) ? absorbida.idsAnteriores : []),
      absorbida.id
    ])
  );
  const codigosAnteriores = Array.from(
    new Set(
      [
        ...(Array.isArray(principal.codigosAnteriores) ? principal.codigosAnteriores : []),
        ...(Array.isArray(absorbida.codigosAnteriores) ? absorbida.codigosAnteriores : []),
        absorbida.codigo
      ].filter(Boolean)
    )
  );

  const mapaComps = new Map();
  (principal.insumos || []).forEach((c) => {
    if (c?.insumoId) mapaComps.set(c.insumoId, Number(c.cantidad) || 0);
  });
  (absorbida.insumos || []).forEach((c) => {
    if (c?.insumoId && !mapaComps.has(c.insumoId)) {
      mapaComps.set(c.insumoId, Number(c.cantidad) || 0);
    }
  });

  const nuevasRecetas = listaRec
    .filter((r) => r.id !== idAbsorbido)
    .map((r) =>
      r.id === idQueda
        ? {
            ...r,
            rubro: nombreFinal,
            rendimientoHs: Number(r.rendimientoHs) > 0 ? r.rendimientoHs : absorbida.rendimientoHs || 0,
            insumos: Array.from(mapaComps.entries()).map(([insumoId, cantidad]) => ({
              insumoId,
              cantidad
            })),
            nombresAnteriores,
            idsAnteriores,
            codigosAnteriores
          }
        : r
    );

  return { insumos: listaIns, recetas: nuevasRecetas };
}

function obtenerReferenciasNormalizadasSubrubro(sr, etiquetaBase = 'Carga directa') {
  const cantActual = Number(sr?.cantidad) || 0;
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
        referencia: `Ajuste (${etiquetaBase})`,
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
      ((Number(base.cantidad) || 0) + (Number(item.cantidad) || 0)).toFixed(2)
    );

    resultado[idxExistente] = {
      ...base,
      cantidad: cantidadUnificada,
      precioManualUsd: item.precioManualUsd ?? base.precioManualUsd ?? null,
      precioUnitario: Number(item.precioUnitario) || Number(base.precioUnitario) || 0,
      referenciasCalc: [...refsBase, ...refsNuevas]
    };
  });

  return { lista: resultado, unificados };
}

function reconciliarSubrubrosDeObraConCatalogo(listaSubrubros = [], recetasMaestras = []) {
  if (!Array.isArray(listaSubrubros) || !listaSubrubros.length) return [];
  if (!Array.isArray(recetasMaestras) || !recetasMaestras.length) {
    return unificarSubrubrosDuplicados(listaSubrubros).lista;
  }

  const buscarRecetaOficial = (sr) => {
    if (!sr) return null;
    if (sr.recetaId) {
      const exacta = recetasMaestras.find((r) => r.id === sr.recetaId);
      if (exacta) return exacta;
      const porIdViejo = recetasMaestras.find(
        (r) => Array.isArray(r.idsAnteriores) && r.idsAnteriores.includes(sr.recetaId)
      );
      if (porIdViejo) return porIdViejo;
    }
    const codSr = normalizarTexto(sr.codigo || '');
    if (codSr) {
      const porCodViejo = recetasMaestras.find(
        (r) =>
          Array.isArray(r.codigosAnteriores) &&
          r.codigosAnteriores.some((c) => normalizarTexto(c) === codSr)
      );
      if (porCodViejo) return porCodViejo;
    }
    const nomSr = normalizarTexto(sr.nombre || '');
    if (nomSr) {
      const porAliasNombre = recetasMaestras.find(
        (r) =>
          Array.isArray(r.nombresAnteriores) &&
          r.nombresAnteriores.some((ant) => normalizarTexto(ant) === nomSr)
      );
      if (porAliasNombre) return porAliasNombre;
      const porNombreActual = recetasMaestras.find((r) => normalizarTexto(r.rubro) === nomSr);
      if (porNombreActual) return porNombreActual;
    }
    return null;
  };

  const remapeados = listaSubrubros.map((sr) => {
    const oficial = buscarRecetaOficial(sr);
    if (!oficial) return sr;
    return {
      ...sr,
      recetaId: oficial.id,
      codigo: oficial.codigo || sr.codigo,
      nombre: oficial.rubro || sr.nombre,
      rubroPadre: inferirRubroPadre(oficial) || sr.rubroPadre,
      unidad: oficial.unidad || sr.unidad
    };
  });

  return unificarSubrubrosDuplicados(remapeados).lista;
}

// ============================================================================
// MOTOR DE MATRIZ EXCEL (.XLSX): A=Rubro | B=Detalle | C=Sub-rubro | D=Unidad |
// E=Jornal Peón | F=Jornal Oficial | G+=Materiales | Fila 2=Precios
// ============================================================================
let sheetJsPromise = null;
function cargarSheetJs() {
  if (typeof window !== 'undefined' && window.XLSX) return Promise.resolve(window.XLSX);
  if (sheetJsPromise) return sheetJsPromise;
  sheetJsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js';
    script.async = true;
    script.onload = () => {
      if (window.XLSX) resolve(window.XLSX);
      else reject(new Error('No se pudo inicializar SheetJS'));
    };
    script.onerror = () => reject(new Error('No se pudo descargar el lector XLSX'));
    document.head.appendChild(script);
  });
  return sheetJsPromise;
}

function parsearMatrizExcelRendimientosMateriales(filas2D, factorADolar = 1) {
  if (!Array.isArray(filas2D) || filas2D.length < 3) {
    throw new Error('La planilla debe tener Fila 1 (encabezados), Fila 2 (precios) y Fila 3+ (rubros).');
  }

  let headerIdx = 0;
  for (let r = 0; r < Math.min(5, filas2D.length); r++) {
    const fila = filas2D[r] || [];
    const textos = fila.slice(0, 8).map((c) => normalizarTexto(c)).join(' ');
    if (textos.includes('rubro') || textos.includes('unidad') || textos.includes('peon') || textos.includes('oficial')) {
      headerIdx = r;
      break;
    }
  }

  const priceIdx = headerIdx + 1;
  const filaHeaders = filas2D[headerIdx] || [];
  const filaPrecios = filas2D[priceIdx] || [];
  const divisor = Number(factorADolar) > 0 ? Number(factorADolar) : 1;

  const insumosMatriz = [];
  const colToInsumoId = new Map();
  const claveMatToInsumo = new Map();
  let materialesUnificados = 0;

  // Columna E (índice 4): Jornal Peón
  const nombrePeon = String(filaHeaders[4] || '').trim() || 'Jornal Peón';
  const precioPeonUsd = Number((parseNumeroSeguro(filaPrecios[4]) / divisor).toFixed(4));
  const idPeon = 'ins-mo-peon';
  insumosMatriz.push({
    id: idPeon,
    codigo: 'MO-PEON',
    familia: 'Mano de Obra',
    nombre: nombrePeon,
    unidad: 'jornal',
    precio: precioPeonUsd > 0 ? precioPeonUsd : 78.4,
    esPeonMatriz: true,
    ordenMatriz: 0,
    actualizado: HOY_ISO,
    scope: 'GLOBAL'
  });
  colToInsumoId.set(4, idPeon);

  // Columna F (índice 5): Jornal Oficial
  const nombreOficial = String(filaHeaders[5] || '').trim() || 'Jornal Oficial';
  const precioOficialUsd = Number((parseNumeroSeguro(filaPrecios[5]) / divisor).toFixed(4));
  const idOficial = 'ins-mo-oficial';
  insumosMatriz.push({
    id: idOficial,
    codigo: 'MO-OFIC',
    familia: 'Mano de Obra',
    nombre: nombreOficial,
    unidad: 'jornal',
    precio: precioOficialUsd > 0 ? precioOficialUsd : 112.0,
    esOficialMatriz: true,
    ordenMatriz: 1,
    actualizado: HOY_ISO,
    scope: 'GLOBAL'
  });
  colToInsumoId.set(5, idOficial);

  // Columnas G en adelante (índice 6+): Materiales
  const maxCols = Math.max(filaHeaders.length, filaPrecios.length);
  let matOrden = 2;
  for (let col = 6; col < maxCols; col++) {
    const nombreMat = String(filaHeaders[col] ?? '').trim();
    if (!nombreMat) continue;
    const precioMatUsd = Number((parseNumeroSeguro(filaPrecios[col]) / divisor).toFixed(4));
    const claveMat = claveCanonicaComparacion(nombreMat);
    const idColOriginal = `ins-mat-${col}`;

    if (claveMat && claveMatToInsumo.has(claveMat)) {
      const existente = claveMatToInsumo.get(claveMat);
      if ((!existente.precio || existente.precio <= 0) && precioMatUsd > 0) {
        existente.precio = precioMatUsd;
      }
      existente.idsAnteriores = Array.from(new Set([...(existente.idsAnteriores || []), idColOriginal]));
      if (normalizarTexto(existente.nombre) !== normalizarTexto(nombreMat)) {
        existente.nombresAnteriores = Array.from(new Set([...(existente.nombresAnteriores || []), nombreMat]));
      }
      colToInsumoId.set(col, existente.id);
      materialesUnificados += 1;
      continue;
    }

    const nuevoMat = {
      id: idColOriginal,
      codigo: `MAT-${matOrden - 1}`,
      familia: inferirFamiliaDesdeNombreMaterial(nombreMat),
      nombre: nombreMat,
      unidad: inferirUnidadDesdeNombreMaterial(nombreMat),
      precio: precioMatUsd,
      ordenMatriz: matOrden,
      idsAnteriores: [],
      nombresAnteriores: [],
      actualizado: HOY_ISO,
      scope: 'GLOBAL'
    };
    insumosMatriz.push(nuevoMat);
    if (claveMat) claveMatToInsumo.set(claveMat, nuevoMat);
    colToInsumoId.set(col, idColOriginal);
    matOrden += 1;
  }

  // Filas 3+: A=Rubro | B=Detalle | C=Sub-rubro | D=Unidad | E=Peón | F=Oficial | G+=Materiales
  const recetasMatriz = [];
  const claveRecToReceta = new Map();
  let rubrosUnificados = 0;
  let ultimoRubroA = '01. Implantación y Movimiento de Suelos';
  let ultimoDetalleB = '';
  let contadorFilasValidas = 0;

  for (let r = priceIdx + 1; r < filas2D.length; r++) {
    const fila = filas2D[r];
    if (!Array.isArray(fila) || fila.length === 0) continue;

    const colA = String(fila[0] ?? '').trim();
    const colB = String(fila[1] ?? '').trim();
    const colC = String(fila[2] ?? '').trim();
    const colD = String(fila[3] ?? '').trim();

    if (colA) {
      ultimoRubroA = colA;
      if (!colB) ultimoDetalleB = '';
    }
    if (colB) ultimoDetalleB = colB;

    const nombreSubrubro = colC || colB;
    if (!nombreSubrubro) continue;

    const acumInsumosFila = new Map();
    let horasTotales = 0;

    colToInsumoId.forEach((insId, colIdx) => {
      const cant = parseNumeroSeguro(fila[colIdx]);
      if (cant > 0) {
        const prev = acumInsumosFila.get(insId) || 0;
        acumInsumosFila.set(insId, Number((prev + cant).toFixed(5)));
        if (colIdx === 4 || colIdx === 5) {
          horasTotales += cant * 8;
        }
      }
    });

    if (!colC && !colD && acumInsumosFila.size === 0) continue;

    contadorFilasValidas += 1;
    const idFilaOriginal = `rec-mat-${contadorFilasValidas}`;
    const codigoOriginal = `R-${String(contadorFilasValidas).padStart(3, '0')}`;
    const unidadFinal = colD || 'u';
    const detalleGuardar = colC ? colB || ultimoDetalleB : '';

    const claveSub = `${claveCanonicaComparacion(nombreSubrubro)}__${normalizarTexto(unidadFinal)}`;
    if (claveRecToReceta.has(claveSub)) {
      const existente = claveRecToReceta.get(claveSub);
      existente.idsAnteriores = Array.from(new Set([...(existente.idsAnteriores || []), idFilaOriginal]));
      existente.codigosAnteriores = Array.from(new Set([...(existente.codigosAnteriores || []), codigoOriginal]));
      if (normalizarTexto(existente.rubro) !== normalizarTexto(nombreSubrubro)) {
        existente.nombresAnteriores = Array.from(new Set([...(existente.nombresAnteriores || []), nombreSubrubro]));
      }
      const mapaExistente = new Map((existente.insumos || []).map((c) => [c.insumoId, Number(c.cantidad) || 0]));
      acumInsumosFila.forEach((cant, insId) => {
        if (!mapaExistente.has(insId) || mapaExistente.get(insId) <= 0) {
          mapaExistente.set(insId, cant);
        }
      });
      existente.insumos = Array.from(mapaExistente.entries()).map(([insumoId, cantidad]) => ({ insumoId, cantidad }));
      if ((!existente.rendimientoHs || existente.rendimientoHs <= 0) && horasTotales > 0) {
        existente.rendimientoHs = Number(horasTotales.toFixed(2));
      }
      rubrosUnificados += 1;
      continue;
    }

    const idxRec = recetasMatriz.length + 1;
    const nuevaRec = {
      id: idFilaOriginal,
      codigo: `R-${String(idxRec).padStart(3, '0')}`,
      rubroPadre: ultimoRubroA,
      detalle: detalleGuardar,
      rubro: nombreSubrubro,
      unidad: unidadFinal,
      rendimientoHs: Number(horasTotales.toFixed(2)),
      ordenMatriz: idxRec,
      idsAnteriores: [],
      codigosAnteriores: codigoOriginal !== `R-${String(idxRec).padStart(3, '0')}` ? [codigoOriginal] : [],
      nombresAnteriores: [],
      scope: 'GLOBAL',
      insumos: Array.from(acumInsumosFila.entries()).map(([insumoId, cantidad]) => ({
        insumoId,
        cantidad
      }))
    };

    recetasMatriz.push(nuevaRec);
    claveRecToReceta.set(claveSub, nuevaRec);
  }

  return {
    insumos: insumosMatriz,
    recetas: recetasMatriz,
    materialesUnificados,
    rubrosUnificados
  };
}

async function exportarMatrizExcelRendimientosMateriales(
  insumos = [],
  recetas = [],
  factorMonedaExport = 1,
  sufijoMoneda = 'USD'
) {
  const XLSX = await cargarSheetJs();
  const mult = Number(factorMonedaExport) > 0 ? Number(factorMonedaExport) : 1;

  const peon =
    insumos.find((i) => i.esPeonMatriz || i.id === 'ins-mo-peon') ||
    insumos.find((i) => esInsumoManoDeObra(i) && normalizarTexto(i.nombre).includes('peon')) || {
      id: 'ins-mo-peon',
      nombre: 'Jornal Peón',
      precio: 78.4
    };

  const oficial =
    insumos.find((i) => i.esOficialMatriz || i.id === 'ins-mo-oficial') ||
    insumos.find(
      (i) => i.id !== peon.id && esInsumoManoDeObra(i) && normalizarTexto(i.nombre).includes('oficial')
    ) || {
      id: 'ins-mo-oficial',
      nombre: 'Jornal Oficial',
      precio: 112.0
    };

  const materialesOrdenados = insumos
    .filter((i) => i.id !== peon.id && i.id !== oficial.id)
    .slice()
    .sort((a, b) => (a.ordenMatriz ?? 999999) - (b.ordenMatriz ?? 999999));

  const fila1 = [
    'RUBRO',
    'DETALLE',
    'SUB RUBRO',
    'UNIDAD',
    peon.nombre || 'Jornal Peón',
    oficial.nombre || 'Jornal Oficial',
    ...materialesOrdenados.map((m) => m.nombre)
  ];

  const fila2 = [
    '',
    '',
    '',
    `PRECIOS (${sufijoMoneda})`,
    Number(((Number(peon.precio) || 0) * mult).toFixed(2)),
    Number(((Number(oficial.precio) || 0) * mult).toFixed(2)),
    ...materialesOrdenados.map((m) => Number(((Number(m.precio) || 0) * mult).toFixed(2)))
  ];

  const colIndexByInsumoId = new Map();
  colIndexByInsumoId.set(peon.id, 4);
  colIndexByInsumoId.set(oficial.id, 5);
  materialesOrdenados.forEach((m, idx) => colIndexByInsumoId.set(m.id, 6 + idx));

  const recetasOrdenadas = recetas
    .slice()
    .sort((a, b) => (a.ordenMatriz ?? 999999) - (b.ordenMatriz ?? 999999));

  const filasRubros = recetasOrdenadas.map((rec) => {
    const row = new Array(6 + materialesOrdenados.length).fill('');
    row[0] = rec.rubroPadre || inferirRubroPadre(rec);
    row[1] = rec.detalle || '';
    row[2] = rec.rubro || '';
    row[3] = rec.unidad || 'u';
    (rec.insumos || []).forEach((comp) => {
      const cIdx = colIndexByInsumoId.get(comp.insumoId);
      const cant = Number(comp.cantidad) || 0;
      if (cIdx !== undefined && cant > 0) row[cIdx] = cant;
    });
    return row;
  });

  const ws = XLSX.utils.aoa_to_sheet([fila1, fila2, ...filasRubros]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rendimientos_Materiales');
  XLSX.writeFile(wb, `rendimientos_materiales_matriz_${HOY_ISO}.xlsx`);
}

// Compresión liviana del logo para guardarlo de forma permanente en la nube
function comprimirImagenLogoDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 300;
        const maxH = 120;
        let w = img.width || 200;
        let h = img.height || 80;
        const ratio = Math.min(maxW / w, maxH / h, 1);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png', 0.88));
      };
      img.onerror = () => reject(new Error('Imagen inválida'));
      img.src = ev.target?.result;
    };
    reader.onerror = () => reject(new Error('No se pudo leer el logo'));
    reader.readAsDataURL(file);
  });
}

// ============================================================================
// COMPONENTE PRINCIPAL APP
// ============================================================================
export default function App() {
  const [fbUser, setFbUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [currentAccount, setCurrentAccount] = useState(null);
  const [isAdminSession, setIsAdminSession] = useState(false);
  // Vistas: 6=Obra, 0=Presupuesto, 2=Insumos, 3=Recetas, 4=Cronograma, 5=Admin
  const [vistaActiva, setVistaActiva] = useState(0);

  const [systemSettings, setSystemSettings] = useState(INITIAL_SETTINGS);
  const [masterCatalog, setMasterCatalog] = useState({
    insumos: INITIAL_INSUMOS,
    recetas: INITIAL_RECETAS
  });
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [priceProposals, setPriceProposals] = useState([]);

  // Perfil fijo de la empresa (Logo + Datos de Empresa guardados por defecto para todos sus presupuestos)
  const [companyProfile, setCompanyProfile] = useState({
    empresaNombre: '',
    empresaRepresentante: '',
    empresaDireccion: '',
    empresaRut: '',
    empresaCorreo: '',
    empresaTelefono: '',
    logoDataUrl: ''
  });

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

  // Buscador de rubros en Presupuesto
  const [busquedaSubrubro, setBusquedaSubrubro] = useState('');
  const [subSeleccionadoId, setSubSeleccionadoId] = useState('');
  const [cantidadSeleccionada, setCantidadSeleccionada] = useState('1');
  const [precioSeleccionado, setPrecioSeleccionado] = useState('');

  // Calculadora emergente en el centro de la pantalla
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcContext, setCalcContext] = useState(null);
  const [calcRefs, setCalcRefs] = useState([
    { id: 'ref-1', referencia: 'Tramo 1', veces: '1', largo: '1', ancho: '1', alto: '1' }
  ]);

  // Modal Nuevo Sub-rubro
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
    familia: 'Barraca',
    unidad: 'u',
    precio: 10
  });

  // Insumos y Recetas
  const [filtroInsumosTexto, setFiltroInsumosTexto] = useState('');
  const [verTodosInsumosCatalogo, setVerTodosInsumosCatalogo] = useState(false);
  const [filtroRecetasCliente, setFiltroRecetasCliente] = useState('');
  const [recetaClienteEditId, setRecetaClienteEditId] = useState(null);
  const [recetaClienteDraft, setRecetaClienteDraft] = useState(null);
  const [busquedaInsumoEnReceta, setBusquedaInsumoEnReceta] = useState({});
  const [nuevoMatEnRecetaOpen, setNuevoMatEnRecetaOpen] = useState(false);
  const [nuevoMatEnRecetaForm, setNuevoMatEnRecetaForm] = useState({
    nombre: '',
    unidad: 'u',
    precioDisplay: ''
  });

  // Doble clic para renombrar / unificar + modos de impresión
  const [printMode, setPrintMode] = useState('PRESUPUESTO'); // 'PRESUPUESTO' | 'GANTT' | 'MATERIALES'
  const [editingInsumoId, setEditingInsumoId] = useState(null);
  const [editingInsumoNombre, setEditingInsumoNombre] = useState('');
  const [editingRecetaId, setEditingRecetaId] = useState(null);
  const [editingRecetaNombre, setEditingRecetaNombre] = useState('');
  const [propuestaEditId, setPropuestaEditId] = useState(null);
  const [propuestaRecetaDraft, setPropuestaRecetaDraft] = useState(null);

  // Navegación grilla Gantt
  const ganttScrollRef = useRef(null);
  const logoInputRef = useRef(null);

  // Modales generales
  const [modalMisObrasOpen, setModalMisObrasOpen] = useState(false);
  const [modalManualOpen, setModalManualOpen] = useState(false);
  const [placaManualIdx, setPlacaManualIdx] = useState(0);
  const [toast, setToast] = useState(null);

  const hidratandoObraRef = useRef(false);
  const saveTimerRef = useRef(null);

  const mostrarToast = (msg, tipo = 'ok') => {
    setToast({ msg, tipo });
    setTimeout(() => setToast(null), 3500);
  };

  const cambiarMonedaActiva = (nuevaMoneda) => {
    if (nuevaMoneda === 'ARS') {
      mostrarToast('$ Argentinos: momentáneamente deshabilitado', 'warn');
      return;
    }
    setConfig((prev) => ({ ...prev, moneda: nuevaMoneda }));
  };

  const factorMoneda = useMemo(() => obtenerFactorMonedaDesdeUsd(config), [config]);
  const fmtMoney = (valUsd, decimals = 0) =>
    formatMoney((Number(valUsd) || 0) * factorMoneda, config.moneda, decimals);

  const coleccionObrasCuenta = useMemo(() => {
    if (!currentAccount?.id) return null;
    const safeId = String(currentAccount.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    return `works_${safeId}`;
  }, [currentAccount]);

  const extraerSubrubrosDeObraGuardada = (obra) => {
    if (Array.isArray(obra?.subrubrosObra)) return obra.subrubrosObra;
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

  const cargarObraEnMemoria = (obra, perfilEmpresa = companyProfile) => {
    if (!obra) return;
    hidratandoObraRef.current = true;
    setActiveWorkId(obra.id);

    const cfgGuardada = obra.config || {};
    setConfig({
      ...INITIAL_CONFIG,
      ...cfgGuardada,
      empresaNombre: cfgGuardada.empresaNombre || perfilEmpresa?.empresaNombre || currentAccount?.nombre || '',
      empresaRepresentante: cfgGuardada.empresaRepresentante || perfilEmpresa?.empresaRepresentante || '',
      empresaDireccion: cfgGuardada.empresaDireccion || perfilEmpresa?.empresaDireccion || '',
      empresaRut: cfgGuardada.empresaRut || perfilEmpresa?.empresaRut || '',
      empresaCorreo: cfgGuardada.empresaCorreo || perfilEmpresa?.empresaCorreo || currentAccount?.email || '',
      empresaTelefono: cfgGuardada.empresaTelefono || perfilEmpresa?.empresaTelefono || ''
    });

    // Reconciliación automática: si se renombró o unificó un material o sub-rubro en la matriz,
    // ningún presupuesto guardado pierde sus ítems ni metrajes.
    const catalogoMaestroInsumos = masterCatalog?.insumos || [];
    const catalogoMaestroRecetas = masterCatalog?.recetas || [];

    const buscarMaestroPorIdONombreViejo = (insLocal) => {
      if (!insLocal) return null;
      const porId = catalogoMaestroInsumos.find(
        (m) =>
          m.id === insLocal.id ||
          (Array.isArray(m.idsAnteriores) && m.idsAnteriores.includes(insLocal.id))
      );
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
    catalogoMaestroInsumos.forEach((m) => {
      (Array.isArray(m.idsAnteriores) ? m.idsAnteriores : []).forEach((oldId) => {
        mapaRemapeoIds.set(oldId, m.id);
      });
    });

    const extrasReconciliados = (obra.customInsumosExtra || []).map((insLocal) => {
      const maestro = buscarMaestroPorIdONombreViejo(insLocal);
      if (!maestro) return insLocal;
      if (insLocal.id !== maestro.id) mapaRemapeoIds.set(insLocal.id, maestro.id);
      return { ...insLocal, id: maestro.id, nombre: maestro.nombre };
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
    setSubrubrosObra(
      reconciliarSubrubrosDeObraConCatalogo(extraerSubrubrosDeObraGuardada(obra), catalogoMaestroRecetas)
    );
    setGanttPlan(obra.ganttPlan || {});
    setTimeout(() => {
      hidratandoObraRef.current = false;
    }, 80);
  };

  // Reconciliación en vivo si la matriz global unifica sub-rubros mientras hay un presupuesto abierto
  useEffect(() => {
    if (!Array.isArray(masterCatalog?.recetas) || masterCatalog.recetas.length === 0) return;
    setSubrubrosObra((prev) => {
      if (!prev.length) return prev;
      const reconciliados = reconciliarSubrubrosDeObraConCatalogo(prev, masterCatalog.recetas);
      const cambio =
        reconciliados.length !== prev.length ||
        reconciliados.some(
          (item, idx) => item.recetaId !== prev[idx]?.recetaId || item.nombre !== prev[idx]?.nombre
        );
      return cambio ? reconciliados : prev;
    });
  }, [masterCatalog.recetas]);

  // Auth inicial
  useEffect(() => {
    if (!auth || !db) {
      try {
        const savedSettings = localStorage.getItem('presu_sys_settings_v4');
        if (savedSettings) setSystemSettings((p) => ({ ...p, ...JSON.parse(savedSettings) }));
        const savedCatalog = localStorage.getItem('presu_master_catalog_v4');
        if (savedCatalog) {
          const parsed = JSON.parse(savedCatalog);
          if (Array.isArray(parsed.insumos) && parsed.insumos.length > 0) setMasterCatalog(parsed);
        }
        const savedUsers = localStorage.getItem('presu_reg_users_v4');
        if (savedUsers) setRegisteredUsers(JSON.parse(savedUsers));
        const savedProps = localStorage.getItem('presu_proposals_v4');
        if (savedProps) setProposals(JSON.parse(savedProps));
        const savedPriceProps = localStorage.getItem('presu_price_proposals_v4');
        if (savedPriceProps) setPriceProposals(JSON.parse(savedPriceProps));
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

  // Suscripción a datos maestros en la nube
  useEffect(() => {
    if (!fbUser || !db) return;

    const configRef = doc(db, 'artifacts', appId, 'public', 'data', 'system_config', 'global');
    const catalogRef = doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1');
    const usersColRef = collection(db, 'artifacts', appId, 'public', 'data', 'registered_accounts');
    const propsColRef = collection(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals');
    const pricePropsColRef = collection(db, 'artifacts', appId, 'public', 'data', 'price_proposals');

    const unsubCfg = onSnapshot(configRef, (snap) => {
      if (snap.exists()) setSystemSettings((p) => ({ ...p, ...snap.data() }));
    }, () => {});

    const unsubCat = onSnapshot(catalogRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.insumos) && Array.isArray(data.recetas)) {
          // Si en la nube estaba el catálogo corto viejo (<20 ítems), fusiona el catálogo ampliado sin pisar ediciones
          if (data.insumos.length < 20 && data.recetas.length < 15) {
            const mapI = new Map(INITIAL_INSUMOS.map((i) => [i.id, i]));
            data.insumos.forEach((i) => mapI.set(i.id, i));
            const mapR = new Map(INITIAL_RECETAS.map((r) => [r.id, r]));
            data.recetas.forEach((r) => mapR.set(r.id, r));
            setMasterCatalog({
              insumos: Array.from(mapI.values()),
              recetas: Array.from(mapR.values())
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

    const unsubPriceProps = onSnapshot(pricePropsColRef, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      setPriceProposals(list);
    }, () => {});

    return () => {
      unsubCfg();
      unsubCat();
      unsubUsers();
      unsubProps();
      unsubPriceProps();
    };
  }, [fbUser]);

  // Carga de perfil fijo de la empresa (Logo + Datos guardados por defecto)
  useEffect(() => {
    if (!currentAccount?.id) return;
    const baseProfile = {
      empresaNombre: currentAccount.empresaNombre || currentAccount.nombre || '',
      empresaRepresentante: currentAccount.empresaRepresentante || '',
      empresaDireccion: currentAccount.empresaDireccion || '',
      empresaRut: currentAccount.empresaRut || '',
      empresaCorreo: currentAccount.empresaCorreo || currentAccount.email || '',
      empresaTelefono: currentAccount.empresaTelefono || '',
      logoDataUrl: currentAccount.logoDataUrl || ''
    };
    try {
      const localRaw = localStorage.getItem(`presu_company_profile_${currentAccount.id}`);
      if (localRaw) {
        const parsed = JSON.parse(localRaw);
        setCompanyProfile({ ...baseProfile, ...parsed });
        return;
      }
    } catch {}
    setCompanyProfile(baseProfile);
  }, [currentAccount]);

  const guardarDatoEmpresaPorDefecto = async (parcial) => {
    if (!currentAccount?.id) return;
    const nextProfile = { ...companyProfile, ...parcial };
    setCompanyProfile(nextProfile);
    setConfig((prev) => ({
      ...prev,
      ...(parcial.empresaNombre !== undefined ? { empresaNombre: parcial.empresaNombre } : {}),
      ...(parcial.empresaRepresentante !== undefined ? { empresaRepresentante: parcial.empresaRepresentante } : {}),
      ...(parcial.empresaDireccion !== undefined ? { empresaDireccion: parcial.empresaDireccion } : {}),
      ...(parcial.empresaRut !== undefined ? { empresaRut: parcial.empresaRut } : {}),
      ...(parcial.empresaCorreo !== undefined ? { empresaCorreo: parcial.empresaCorreo } : {}),
      ...(parcial.empresaTelefono !== undefined ? { empresaTelefono: parcial.empresaTelefono } : {})
    }));
    try {
      localStorage.setItem(`presu_company_profile_${currentAccount.id}`, JSON.stringify(nextProfile));
    } catch {}
    if (db) {
      try {
        await setDoc(
          doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', currentAccount.id),
          { ...nextProfile, updatedAt: new Date().toISOString() },
          { merge: true }
        );
      } catch {}
    }
  };

  const manejarSubidaLogoEmpresa = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await comprimirImagenLogoDataUrl(file);
      await guardarDatoEmpresaPorDefecto({ logoDataUrl: dataUrl });
      mostrarToast('Logo de la empresa guardado de forma permanente');
    } catch (err) {
      mostrarToast(err?.message || 'No se pudo cargar el logo', 'warn');
    } finally {
      e.target.value = '';
    }
  };

  // Suscripción a las obras de la empresa
  useEffect(() => {
    if (!fbUser || !currentAccount || !coleccionObrasCuenta) {
      setUserWorks([]);
      setActiveWorkId(null);
      setWorksLoadedForAccount(false);
      return;
    }

    const configInicialEmpresa = {
      ...INITIAL_CONFIG,
      proyecto: `VIVIENDA UNIFAMILIAR — ${String(currentAccount.nombre || 'ESTUDIO').toUpperCase()}`,
      empresaNombre: companyProfile.empresaNombre || currentAccount.nombre || '',
      empresaRepresentante: companyProfile.empresaRepresentante || '',
      empresaDireccion: companyProfile.empresaDireccion || '',
      empresaRut: companyProfile.empresaRut || '',
      empresaCorreo: companyProfile.empresaCorreo || currentAccount.email || '',
      empresaTelefono: companyProfile.empresaTelefono || ''
    };

    if (!db) {
      try {
        const raw = localStorage.getItem(`presu_${coleccionObrasCuenta}`);
        let obrasLocal = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(obrasLocal) || obrasLocal.length === 0) {
          const nuevaObraId = 'obra_inicial_' + Date.now();
          obrasLocal = [
            {
              id: nuevaObraId,
              ownerAccountId: currentAccount.id,
              ownerEmail: currentAccount.email,
              config: configInicialEmpresa,
              customInsumoPrices: {},
              customInsumosExtra: [],
              customRecetasExtra: [],
              recetaOverrides: {},
              subrubrosObra: [],
              ganttPlan: {},
              updatedAt: new Date().toISOString()
            }
          ];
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
          config: configInicialEmpresa,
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
        ownerNombre: currentAccount.nombre,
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
  // CATÁLOGOS EFECTIVOS, INSUMOS VINCULADOS Y FACTORES GLOBALES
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

  // Insumos vinculados al presupuesto actual (requerimiento: en Insumos mostrar solo los vinculados)
  const idsInsumosVinculadosObra = useMemo(() => {
    const setIds = new Set();
    const recMap = new Map(recetasEfectivas.map((r) => [r.id, r]));
    subrubrosObra.forEach((sr) => {
      const rec =
        (sr.recetaId && recMap.get(sr.recetaId)) ||
        recetasEfectivas.find((r) => normalizarTexto(r.rubro) === normalizarTexto(sr.nombre));
      if (rec && Array.isArray(rec.insumos)) {
        rec.insumos.forEach((comp) => {
          if (comp?.insumoId && Number(comp.cantidad) > 0) setIds.add(comp.insumoId);
        });
      }
    });
    return setIds;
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

  const factorLLSS = useMemo(() => (Number(config.llssPct) || 0) / 100, [config.llssPct]);

  const calcularDesgloseUnitarioReceta = useMemo(() => {
    const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
    const peonPrecio = Number(insMap.get('ins-mo-peon')?.precioEfectivo) || 78.4;
    const oficialPrecio = Number(insMap.get('ins-mo-oficial')?.precioEfectivo) || 112.0;
    const precioHoraProm = (oficialPrecio + peonPrecio) / 16;

    return (rec) => {
      if (!rec) {
        return { matUnit: 0, moUnit: 0, horasUnit: 0, jornalesUnit: 0, directoUnit: 0, unitarioConBeneficio: 0 };
      }

      let matBase = 0;
      let moBase = 0;
      let jornalesDetectados = 0;
      let horas = Number(rec.rendimientoHs) || 0;

      if (Array.isArray(rec.insumos) && rec.insumos.length > 0) {
        rec.insumos.forEach((comp) => {
          const ins = insMap.get(comp.insumoId);
          if (!ins) return;
          const cant = Number(comp.cantidad) || 0;
          const precio = Number(ins.precioEfectivo ?? ins.precio) || 0;
          if (esInsumoManoDeObra(ins)) {
            moBase += cant * precio;
            const uNorm = normalizarTexto(ins.unidad || '');
            if (uNorm === 'hs' || uNorm === 'h') {
              jornalesDetectados += cant / 8;
            } else {
              jornalesDetectados += cant;
            }
          } else {
            matBase += cant * precio;
          }
        });
      }

      if (moBase === 0 && horas > 0) {
        moBase = horas * precioHoraProm;
      }
      if (jornalesDetectados === 0 && horas > 0) {
        jornalesDetectados = horas / 8;
      }
      if (horas === 0 && jornalesDetectados > 0) {
        horas = jornalesDetectados * 8;
      }
      if (matBase === 0 && Number(rec.precioBaseMat) > 0) {
        matBase = Number(rec.precioBaseMat);
      }

      const matUnit = matBase * factorDesperdicioMat;
      const moUnit = moBase * factorRendimientoMO;
      const horasUnit = horas * factorRendimientoMO;
      const jornalesUnit = jornalesDetectados * factorRendimientoMO;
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
        jornalesUnit,
        directoUnit,
        unitarioConBeneficio
      };
    };
  }, [insumosEfectivos, recetaOverrides, factorDesperdicioMat, factorRendimientoMO, factorBeneficio]);

  const obtenerPrecioUnitarioUsdSubrubro = (sr) => {
    if (!sr) return 0;
    if (sr.precioManualUsd !== null && sr.precioManualUsd !== undefined) {
      return Number(sr.precioManualUsd) || 0;
    }
    if (sr.recetaId) {
      const rec = recetasEfectivas.find((r) => r.id === sr.recetaId);
      if (rec) return calcularDesgloseUnitarioReceta(rec).unitarioConBeneficio;
    }
    return Number(sr.precioUnitario) || 0;
  };

  const catalogoSubrubros = useMemo(() => {
    return recetasEfectivas.map((rec) => {
      const desglose = calcularDesgloseUnitarioReceta(rec);
      return {
        recetaId: rec.id,
        codigo: rec.codigo || 'SUB',
        detalle: rec.detalle || '',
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
    return catalogoSubrubros
      .filter((s) => normalizarTexto(`${s.codigo} ${s.detalle} ${s.nombre} ${s.rubroPadre}`).includes(q))
      .slice(0, 35);
  }, [catalogoSubrubros, busquedaSubrubro]);

  const subSeleccionadoObj = useMemo(
    () => catalogoSubrubros.find((s) => s.recetaId === subSeleccionadoId) || null,
    [catalogoSubrubros, subSeleccionadoId]
  );

  const seleccionarSubrubroDelBuscador = (itemCat) => {
    setSubSeleccionadoId(itemCat.recetaId);
    setBusquedaSubrubro(itemCat.nombre);
    setCantidadSeleccionada('1');
    setPrecioSeleccionado(String(Number((itemCat.unitarioConBeneficio * factorMoneda).toFixed(2))));
  };

  // ============================================================================
  // AGRUPACIÓN DE RUBROS ACTIVOS, TOTALES, LISTA DE MATERIALES Y CRONOGRAMA GANTT
  // ============================================================================
  const rubrosActivosConSubrubros = useMemo(() => {
    const mapa = new Map();
    subrubrosObra.forEach((sr) => {
      const padre = sr.rubroPadre || '13. Equipamiento y Exteriores';
      if (!mapa.has(padre)) mapa.set(padre, []);
      mapa.get(padre).push(sr);
    });

    return Array.from(mapa.entries())
      .sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }))
      .map(([rubroNombre, items]) => {
        const totalRubro = items.reduce(
          (acc, x) => acc + (Number(x.cantidad) || 0) * obtenerPrecioUnitarioUsdSubrubro(x),
          0
        );
        return { rubroNombre, subrubros: items, totalRubro };
      });
  }, [subrubrosObra, recetasEfectivas, calcularDesgloseUnitarioReceta]);

  const totalesObra = useMemo(() => {
    const recMap = new Map(recetasEfectivas.map((r) => [r.id, r]));
    let sumaSubtotales = 0;
    let totalMateriales = 0;
    let totalManoObra = 0;
    let totalHorasMO = 0;

    subrubrosObra.forEach((sr) => {
      const cant = Number(sr.cantidad) || 0;
      const pUnitUsd = obtenerPrecioUnitarioUsdSubrubro(sr);
      const subLinea = cant * pUnitUsd;
      sumaSubtotales += subLinea;

      const rec = sr.recetaId ? recMap.get(sr.recetaId) : null;
      const desglose = calcularDesgloseUnitarioReceta(rec);
      totalHorasMO += desglose.horasUnit * cant;

      const unitSugerido = desglose.unitarioConBeneficio || 1;
      const escalaEdicion = desglose.unitarioConBeneficio > 0 ? pUnitUsd / unitSugerido : 1;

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
    factorBeneficio,
    factorLLSS,
    config.tipoObra,
    config.ivaPct
  ]);

  // Lista consolidada de materiales para imprimir (SIN mano de obra, ordenada por familias sin títulos)
  const listaMaterialesImpresion = useMemo(() => {
    const recMap = new Map(recetasEfectivas.map((r) => [r.id, r]));
    const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
    const acum = new Map();

    subrubrosObra.forEach((sr) => {
      const cantSub = Number(sr.cantidad) || 0;
      if (cantSub <= 0) return;
      const rec =
        (sr.recetaId && recMap.get(sr.recetaId)) ||
        recetasEfectivas.find((r) => normalizarTexto(r.rubro) === normalizarTexto(sr.nombre));
      if (!rec || !Array.isArray(rec.insumos)) return;

      rec.insumos.forEach((comp) => {
        const ins = insMap.get(comp.insumoId);
        if (!ins || esInsumoManoDeObra(ins)) return;
        const cantMat = (Number(comp.cantidad) || 0) * cantSub * factorDesperdicioMat;
        if (cantMat <= 0) return;
        const actual = acum.get(ins.id) || {
          insumo: ins,
          cantidadTotal: 0
        };
        actual.cantidadTotal += cantMat;
        acum.set(ins.id, actual);
      });
    });

    return Array.from(acum.values())
      .sort((a, b) => {
        const ordA = ordenFamiliaMaterial(a.insumo);
        const ordB = ordenFamiliaMaterial(b.insumo);
        if (ordA !== ordB) return ordA - ordB;
        return String(a.insumo.nombre || '').localeCompare(String(b.insumo.nombre || ''), 'es');
      })
      .map((entry, idx) => ({
        nro: idx + 1,
        id: entry.insumo.id,
        nombre: entry.insumo.nombre,
        familia: entry.insumo.familia || inferirFamiliaDesdeNombreMaterial(entry.insumo.nombre),
        unidad: entry.insumo.unidad || 'u',
        cantidad: Number(entry.cantidadTotal.toFixed(2)),
        precioUnitUsd: Number(entry.insumo.precioEfectivo ?? entry.insumo.precio) || 0,
        subtotalUsd:
          Number(entry.cantidadTotal.toFixed(2)) *
          (Number(entry.insumo.precioEfectivo ?? entry.insumo.precio) || 0)
      }));
  }, [subrubrosObra, recetasEfectivas, insumosEfectivos, factorDesperdicioMat]);

  // Datos completos del Cronograma Gantt por sub-rubro (gremios A/S/E, jornales redondeados arriba, fechas)
  const datosGantt = useMemo(() => {
    const recMap = new Map(recetasEfectivas.map((r) => [r.id, r]));
    const fechaBase = config.fechaInicioObra || HOY_ISO;
    const todosSubrubros = rubrosActivosConSubrubros.flatMap((g) => g.subrubros);

    let maxSemana = 12;
    const filas = todosSubrubros.map((sr, idx) => {
      const rec = sr.recetaId ? recMap.get(sr.recetaId) : null;
      const desglose = calcularDesgloseUnitarioReceta(rec);
      const jornalesBrutos = (desglose.jornalesUnit || 0) * (Number(sr.cantidad) || 0);
      const jornalesRedondeados = Math.max(1, Math.ceil(jornalesBrutos || 0.2));

      const guardado = ganttPlan[sr.id] || {};
      const gremio = guardado.gremio || inferirGremioSubrubro(sr);
      const cuadrilla = Math.max(1, Math.round(Number(guardado.cuadrilla) || 2));
      const semanaInicio = Math.max(1, Math.round(Number(guardado.semanaInicio) || idx + 1));

      const diasTrabajo = Math.max(1, Math.ceil(jornalesRedondeados / cuadrilla));
      const duracionSemanas = Math.max(1, Math.ceil(diasTrabajo / 5));
      const semanaFin = semanaInicio + duracionSemanas - 1;
      if (semanaFin > maxSemana) maxSemana = semanaFin;

      const diasOffsetInicio = (semanaInicio - 1) * 7;
      const diasCalendarioTarea = Math.max(1, Math.ceil((diasTrabajo / 5) * 7) - 1);
      const fechaInicio = sumarDiasIso(fechaBase, diasOffsetInicio);
      const fechaFin = sumarDiasIso(fechaInicio, diasCalendarioTarea);

      return {
        nro: idx + 1,
        sr,
        jornales: jornalesRedondeados,
        gremio,
        cuadrilla,
        semanaInicio,
        duracionSemanas,
        semanaFin,
        fechaInicio,
        fechaFin
      };
    });

    const totalSemanas = Math.max(12, Math.min(60, maxSemana + 2));
    const resumenSemanal = {
      A: new Array(totalSemanas).fill(0),
      S: new Array(totalSemanas).fill(0),
      E: new Array(totalSemanas).fill(0)
    };

    filas.forEach((f) => {
      for (let s = f.semanaInicio; s <= f.semanaFin && s <= totalSemanas; s++) {
        const g = f.gremio === 'S' || f.gremio === 'E' ? f.gremio : 'A';
        resumenSemanal[g][s - 1] += f.cuadrilla;
      }
    });

    return { filas, totalSemanas, resumenSemanal };
  }, [
    rubrosActivosConSubrubros,
    recetasEfectivas,
    calcularDesgloseUnitarioReceta,
    ganttPlan,
    config.fechaInicioObra
  ]);

  const recalcularYOrdenarBarrasGanttPorCapacidad = () => {
    const capSemanalAlba = Math.max(5, Number(config.jornalesAlbaSemanal) || 25);
    const capDiariaAlba = Math.max(1, Math.round(capSemanalAlba / 5));
    let cursorSemanaAlba = 1;
    let cargaSemanaActual = 0;

    const nuevoPlan = { ...ganttPlan };
    datosGantt.filas.forEach((f) => {
      const gremio = f.gremio;
      const cuadrilla =
        gremio === 'A' ? Math.min(f.cuadrilla, capDiariaAlba) : f.cuadrilla;
      const durSem = Math.max(1, Math.ceil(Math.ceil(f.jornales / cuadrilla) / 5));

      if (gremio === 'A') {
        if (cargaSemanaActual + cuadrilla > capDiariaAlba && cargaSemanaActual > 0) {
          cursorSemanaAlba += 1;
          cargaSemanaActual = 0;
        }
        nuevoPlan[f.sr.id] = {
          gremio,
          cuadrilla,
          semanaInicio: cursorSemanaAlba
        };
        cargaSemanaActual += cuadrilla;
        if (durSem > 1) {
          cursorSemanaAlba += durSem - 1;
          cargaSemanaActual = cuadrilla;
        }
      } else {
        nuevoPlan[f.sr.id] = {
          gremio,
          cuadrilla,
          semanaInicio: Math.max(1, cursorSemanaAlba)
        };
      }
    });

    setGanttPlan(nuevoPlan);
    mostrarToast('Barras ordenadas según capacidad semanal de jornales');
  };

  // ============================================================================
  // ACCIONES DE PRESUPUESTO, CALCULADORA CENTRAL, RENOMBRADO Y FUSIÓN
  // ============================================================================
  const agregarSubrubroDirectoAlPresupuesto = () => {
    if (!subSeleccionadoObj) {
      mostrarToast('Elegí primero un sub-rubro del buscador', 'warn');
      return;
    }
    const cant = parseNumeroSeguro(cantidadSeleccionada) || 1;
    const precioDisplay = parseNumeroSeguro(precioSeleccionado);
    const precioSugeridoDisplay = Number((subSeleccionadoObj.unitarioConBeneficio * factorMoneda).toFixed(2));
    const fueEditadoManual = Math.abs(precioDisplay - precioSugeridoDisplay) > 0.02 && precioDisplay > 0;
    const precioUsd =
      precioDisplay > 0 ? precioDisplay / (factorMoneda || 1) : subSeleccionadoObj.unitarioConBeneficio;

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
    setCantidadSeleccionada('1');
    setPrecioSeleccionado('');
    mostrarToast(
      yaExistia
        ? 'Sub-rubro repetido unificado automáticamente (guardado en referencias)'
        : `Agregado en ${nuevo.rubroPadre}`
    );
  };

  const abrirCalculadoraParaCatalogo = (itemCat) => {
    const precioDispActual = parseNumeroSeguro(precioSeleccionado);
    const pUnitUsd =
      subSeleccionadoId === itemCat.recetaId && precioDispActual > 0
        ? precioDispActual / (factorMoneda || 1)
        : itemCat.unitarioConBeneficio;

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
    setCalcRefs([
      { id: 'ref-' + Date.now(), referencia: 'Ref 1', veces: '1', largo: '1', ancho: '1', alto: '0,20' }
    ]);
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
          veces: tipo === 'U' ? String(sr.cantidad || 1) : '1',
          largo: tipo === 'U' ? '1' : String(sr.cantidad || 1),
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
      mostrarToast(`Metraje guardado: ${cantFinal} ${calcContext.unidad}`);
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
          ? `Unificado con el sub-rubro existente (${cantFinal} ${nuevo.unidad} sumados en referencias)`
          : `Cargado en ${nuevo.rubroPadre}: ${cantFinal} ${nuevo.unidad}`
      );
    }

    setCalcOpen(false);
    setCalcContext(null);
  };

  // Persistencia global de la matriz en Firebase
  const persistirCatalogoMaestroGlobal = async (nextCatalog) => {
    setMasterCatalog(nextCatalog);
    if (db) {
      try {
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1'), {
          ...nextCatalog,
          updatedAt: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Error guardando catálogo maestro:', err);
      }
    } else {
      try {
        localStorage.setItem('presu_master_catalog_v4', JSON.stringify(nextCatalog));
      } catch {}
    }
  };

  const fusionarInsumosGlobalmente = async (idQueda, idAbsorbido, nombreFinalOpcional = null) => {
    const nextCatalog = unificarInsumoEnCatalogoMaestro(
      masterCatalog,
      idQueda,
      idAbsorbido,
      nombreFinalOpcional
    );
    await persistirCatalogoMaestroGlobal(nextCatalog);
    setCustomInsumosExtra((prev) => prev.filter((i) => i.id !== idAbsorbido));
    setCustomInsumoPrices((prev) => {
      if (prev[idAbsorbido] === undefined) return prev;
      const copia = { ...prev };
      if (copia[idQueda] === undefined) copia[idQueda] = copia[idAbsorbido];
      delete copia[idAbsorbido];
      return copia;
    });
    const sobreviviente = nextCatalog.insumos.find((i) => i.id === idQueda);
    mostrarToast(`Materiales unificados en "${sobreviviente?.nombre || 'Material'}" (presupuestos protegidos)`);
  };

  const fusionarRecetasGlobalmente = async (idQueda, idAbsorbido, nombreFinalOpcional = null) => {
    const nextCatalog = unificarRecetaEnCatalogoMaestro(
      masterCatalog,
      idQueda,
      idAbsorbido,
      nombreFinalOpcional
    );
    await persistirCatalogoMaestroGlobal(nextCatalog);
    setCustomRecetasExtra((prev) => prev.filter((r) => r.id !== idAbsorbido));
    setSubrubrosObra((prev) => reconciliarSubrubrosDeObraConCatalogo(prev, nextCatalog.recetas));
    const sobreviviente = nextCatalog.recetas.find((r) => r.id === idQueda);
    mostrarToast(`Sub-rubros unificados en "${sobreviviente?.rubro || 'Sub-rubro'}" sin pérdida en presupuestos`);
  };

  const guardarRenombradoInsumoGlobal = async (insObj, nuevoNombreRaw) => {
    const nuevoNombre = String(nuevoNombreRaw || '').trim();
    setEditingInsumoId(null);
    if (!insObj || !nuevoNombre || nuevoNombre === insObj.nombre) return;

    const coincidenteExistente = (masterCatalog.insumos || []).find(
      (i) =>
        i.id !== insObj.id &&
        (normalizarTexto(i.nombre) === normalizarTexto(nuevoNombre) ||
          claveCanonicaComparacion(i.nombre) === claveCanonicaComparacion(nuevoNombre))
    );

    if (coincidenteExistente) {
      await fusionarInsumosGlobalmente(coincidenteExistente.id, insObj.id, nuevoNombre);
      return;
    }

    const actualizarLista = (lista = []) =>
      lista.map((item) => {
        if (item.id !== insObj.id) return item;
        const anteriores = Array.from(
          new Set([...(Array.isArray(item.nombresAnteriores) ? item.nombresAnteriores : []), item.nombre])
        );
        return { ...item, nombre: nuevoNombre, nombresAnteriores: anteriores, actualizado: HOY_ISO };
      });

    if ((masterCatalog.insumos || []).some((i) => i.id === insObj.id)) {
      await persistirCatalogoMaestroGlobal({
        insumos: actualizarLista(masterCatalog.insumos || []),
        recetas: masterCatalog.recetas || []
      });
    }
    setCustomInsumosExtra((prev) => actualizarLista(prev));
    mostrarToast(`Insumo actualizado a "${nuevoNombre}" (validado para presupuestos anteriores)`);
  };

  const guardarRenombradoRecetaGlobal = async (recObj, nuevoNombreRaw) => {
    const nuevoNombre = String(nuevoNombreRaw || '').trim();
    setEditingRecetaId(null);
    if (!recObj || !nuevoNombre || nuevoNombre === recObj.rubro) return;

    const coincidenteExistente = (masterCatalog.recetas || []).find(
      (r) =>
        r.id !== recObj.id &&
        normalizarTexto(r.unidad || '') === normalizarTexto(recObj.unidad || '') &&
        (normalizarTexto(r.rubro) === normalizarTexto(nuevoNombre) ||
          claveCanonicaComparacion(r.rubro) === claveCanonicaComparacion(nuevoNombre))
    );

    if (coincidenteExistente) {
      await fusionarRecetasGlobalmente(coincidenteExistente.id, recObj.id, nuevoNombre);
      return;
    }

    const actualizarLista = (lista = []) =>
      lista.map((item) => {
        if (item.id !== recObj.id) return item;
        const anteriores = Array.from(
          new Set([...(Array.isArray(item.nombresAnteriores) ? item.nombresAnteriores : []), item.rubro])
        );
        return { ...item, rubro: nuevoNombre, nombresAnteriores: anteriores };
      });

    if ((masterCatalog.recetas || []).some((r) => r.id === recObj.id)) {
      const nextRecetas = actualizarLista(masterCatalog.recetas || []);
      await persistirCatalogoMaestroGlobal({
        insumos: masterCatalog.insumos || [],
        recetas: nextRecetas
      });
      setSubrubrosObra((prev) => reconciliarSubrubrosDeObraConCatalogo(prev, nextRecetas));
    }
    setCustomRecetasExtra((prev) => actualizarLista(prev));
    mostrarToast(`Sub-rubro actualizado a "${nuevoNombre}" (presupuestos anteriores vinculados)`);
  };

  const actualizarPrecioInsumoSegunMoneda = async (insObj, valorEnMonedaActiva) => {
    const precioUsd = Number(((parseNumeroSeguro(valorEnMonedaActiva) || 0) / (factorMoneda || 1)).toFixed(4));

    if (isAdminSession) {
      const nextInsumos = (masterCatalog.insumos || []).map((i) =>
        i.id === insObj.id ? { ...i, precio: precioUsd, actualizado: HOY_ISO } : i
      );
      await persistirCatalogoMaestroGlobal({
        insumos: nextInsumos,
        recetas: masterCatalog.recetas || []
      });
      return;
    }

    setCustomInsumoPrices((prev) => ({ ...prev, [insObj.id]: precioUsd }));

    // Registra propuesta de cambio de precio para que el Administrador pueda validarla en Insumos
    const propPrecio = {
      id: `pprice_${insObj.id}_${currentAccount?.id || 'anon'}`,
      insumoId: insObj.id,
      insumoNombre: insObj.nombre,
      unidad: insObj.unidad,
      precioAnteriorUsd: Number(insObj.precio) || 0,
      precioNuevoUsd: precioUsd,
      ownerNombre: currentAccount?.nombre || 'Empresa',
      ownerEmail: currentAccount?.email || '',
      status: 'PENDIENTE',
      createdAt: new Date().toISOString()
    };
    setPriceProposals((prev) => [propPrecio, ...prev.filter((p) => p.id !== propPrecio.id)]);
    if (db) {
      try {
        await setDoc(
          doc(db, 'artifacts', appId, 'public', 'data', 'price_proposals', propPrecio.id),
          propPrecio
        );
      } catch {}
    } else {
      try {
        const prev = JSON.parse(localStorage.getItem('presu_price_proposals_v4') || '[]');
        localStorage.setItem(
          'presu_price_proposals_v4',
          JSON.stringify([propPrecio, ...prev.filter((p) => p.id !== propPrecio.id)])
        );
      } catch {}
    }
  };

  const validarCambioPrecioAdmin = async (propP) => {
    const nextInsumos = (masterCatalog.insumos || []).map((i) =>
      i.id === propP.insumoId ? { ...i, precio: Number(propP.precioNuevoUsd) || 0, actualizado: HOY_ISO } : i
    );
    await persistirCatalogoMaestroGlobal({
      insumos: nextInsumos,
      recetas: masterCatalog.recetas || []
    });
    setPriceProposals((prev) => prev.map((p) => (p.id === propP.id ? { ...p, status: 'VALIDADO' } : p)));
    if (db) {
      try {
        await setDoc(
          doc(db, 'artifacts', appId, 'public', 'data', 'price_proposals', propP.id),
          { status: 'VALIDADO', reviewedAt: new Date().toISOString() },
          { merge: true }
        );
      } catch {}
    }
    mostrarToast(`Precio de "${propP.insumoNombre}" validado en la Fila 2 de la matriz`);
  };

  // Alta de nuevo sub-rubro y nuevos materiales (se ordenan abajo de la matriz y al final de la Fila 2)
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

  const actualizarCantidadRubroEnNuevoSub = (nuevaCantRaw) => {
    const nuevaCant = parseNumeroSeguro(nuevaCantRaw);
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
    const val = parseNumeroSeguro(valorRaw);
    const cantRubro = Math.max(0.0001, Number(nuevoSubForm.cantidadRubro) || 1);
    setNuevoSubForm((prev) => ({
      ...prev,
      componentes: prev.componentes.map((c) => {
        if (c.id !== compId) return c;
        if (campoEditado === 'UNIDAD') {
          return { ...c, cantPorUnidad: val, cantTotal: Number((val * cantRubro).toFixed(3)) };
        }
        return { ...c, cantTotal: val, cantPorUnidad: Number((val / cantRubro).toFixed(4)) };
      })
    }));
  };

  const crearInsumoAlFinalDeFila2 = async (nombreRaw, familiaRaw, unidadRaw, precioEnMonedaActiva) => {
    const nombreLimpio = String(nombreRaw || '').trim();
    if (!nombreLimpio) return null;
    const precioUsd = Number(((parseNumeroSeguro(precioEnMonedaActiva) || 0) / (factorMoneda || 1)).toFixed(4));
    const maxOrdenMat = Math.max(2, ...(masterCatalog.insumos || []).map((i) => Number(i.ordenMatriz) || 0));

    const nuevoIns = {
      id: 'ins-mat-new-' + Date.now(),
      codigo: `MAT-${(masterCatalog.insumos || []).length + 1}`,
      familia: familiaRaw || inferirFamiliaDesdeNombreMaterial(nombreLimpio),
      nombre: nombreLimpio,
      unidad: unidadRaw || inferirUnidadDesdeNombreMaterial(nombreLimpio),
      precio: precioUsd,
      ordenMatriz: maxOrdenMat + 1,
      actualizado: HOY_ISO,
      scope: isAdminSession ? 'GLOBAL' : 'PRIVATE',
      ownerId: currentAccount?.id || 'anon'
    };

    if (isAdminSession) {
      await persistirCatalogoMaestroGlobal({
        insumos: [...(masterCatalog.insumos || []), nuevoIns],
        recetas: masterCatalog.recetas || []
      });
    } else {
      setCustomInsumosExtra((prev) => [...prev, nuevoIns]);
    }
    return nuevoIns;
  };

  const crearInsumoRapidoYAgregarlo = async () => {
    const creado = await crearInsumoAlFinalDeFila2(
      insumoRapidoForm.nombre,
      insumoRapidoForm.familia,
      insumoRapidoForm.unidad,
      insumoRapidoForm.precio
    );
    if (!creado) return;
    agregarComponenteNuevoSub(creado);
    setInsumoRapidoForm({ nombre: '', familia: 'Barraca', unidad: 'u', precio: 10 });
    setCrearInsumoRapidoOpen(false);
    mostrarToast('Material nuevo creado al final de la Fila 2 y sumado a la tarea');
  };

  const registrarPropuestaEnNube = async (propuesta) => {
    setProposals((prev) => [propuesta, ...prev.filter((p) => p.id !== propuesta.id)]);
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
      mostrarToast('Agregá al menos un material o jornal con +', 'warn');
      return;
    }

    const ownerId = currentAccount?.id || 'anon';
    const ownerEmail = currentAccount?.email || '';
    const ownerNombre = currentAccount?.nombre || 'Empresa';
    const rubroPadreElegido = (
      filtroRubroPadreInput ||
      nuevoSubForm.rubroPadre ||
      '03. Mampostería y Cerramientos'
    ).trim();

    const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
    let horasPorUnidad = 0;
    const insumosReceta = nuevoSubForm.componentes.map((c) => {
      const ins = insMap.get(c.insumoId);
      const cantU = Number(c.cantPorUnidad) || 0;
      if (ins && esInsumoManoDeObra(ins)) {
        const esHora = normalizarTexto(ins.unidad) === 'hs';
        horasPorUnidad += esHora ? cantU : cantU * 8;
      }
      return { insumoId: c.insumoId, cantidad: cantU };
    });

    const maxOrdenRec = Math.max(0, ...(masterCatalog.recetas || []).map((r) => Number(r.ordenMatriz) || 0));
    const nroNuevo = maxOrdenRec + 1;
    const recetaIdNueva = 'rec-custom-' + Date.now();
    const nuevaReceta = {
      id: recetaIdNueva,
      codigo: `R-${String(nroNuevo).padStart(3, '0')}`,
      rubroPadre: rubroPadreElegido,
      rubro: nuevoSubForm.nombre.trim(),
      unidad: nuevoSubForm.unidad || 'm²',
      rendimientoHs: Number(horasPorUnidad.toFixed(2)),
      ordenMatriz: nroNuevo,
      scope: isAdminSession ? 'GLOBAL' : 'PRIVATE',
      ownerId,
      ownerEmail,
      status: isAdminSession ? 'APROBADO' : 'PENDIENTE',
      insumos: insumosReceta
    };

    if (isAdminSession) {
      await persistirCatalogoMaestroGlobal({
        insumos: masterCatalog.insumos || [],
        recetas: [...(masterCatalog.recetas || []), nuevaReceta]
      });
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
          precioUnitario: Number(desglose.unitarioConBeneficio.toFixed(4)),
          precioManualUsd: null,
          recetaId: recetaIdNueva,
          referenciasCalc: [],
          scope: nuevaReceta.scope
        }
      ]).lista
    );

    setNuevoSubOpen(false);
    setBusquedaSubrubro('');
    setNuevoSubForm({
      codigo: `R-${String(nroNuevo + 1).padStart(3, '0')}`,
      nombre: '',
      rubroPadre: rubroPadreElegido,
      unidad: 'm²',
      cantidadRubro: 10,
      modoCarga: 'UNIDAD',
      componentes: []
    });
    mostrarToast(
      isAdminSession
        ? 'Rubro nuevo agregado al final de la matriz y cargado al presupuesto'
        : 'Rubro nuevo cargado a tu obra y enviado para validación Admin'
    );
  };

  const aprobarPropuestaAdmin = async (prop, recetaEditadaOpcional = null) => {
    const recetaBase = recetaEditadaOpcional || prop.receta;
    if (!recetaBase) return;

    const nextInsumos = [...(masterCatalog.insumos || [])];
    let maxOrdMat = Math.max(2, ...nextInsumos.map((i) => Number(i.ordenMatriz) || 0));
    const listaPrivados = prop.insumosPrivados || (prop.insumoPrivado ? [prop.insumoPrivado] : []);
    listaPrivados.forEach((ip) => {
      if (ip && !nextInsumos.some((i) => i.id === ip.id)) {
        maxOrdMat += 1;
        nextInsumos.push({ ...ip, ordenMatriz: maxOrdMat, scope: 'GLOBAL', status: 'APROBADO' });
      }
    });

    const nextRecetas = [...(masterCatalog.recetas || [])];
    const idxExistente = nextRecetas.findIndex((r) => r.id === recetaBase.id);
    const maxOrdRec = Math.max(0, ...nextRecetas.map((r) => Number(r.ordenMatriz) || 0));
    const recetaOficial = {
      ...recetaBase,
      ordenMatriz: recetaBase.ordenMatriz || maxOrdRec + 1,
      scope: 'GLOBAL',
      status: 'APROBADO'
    };

    if (idxExistente >= 0) {
      nextRecetas[idxExistente] = recetaOficial;
    } else {
      nextRecetas.push(recetaOficial);
    }

    await persistirCatalogoMaestroGlobal({ insumos: nextInsumos, recetas: nextRecetas });

    if (db) {
      try {
        await setDoc(
          doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', prop.id),
          { status: 'APROBADO', receta: recetaOficial, reviewedAt: new Date().toISOString() },
          { merge: true }
        );
      } catch {}
    }
    setProposals((prev) => prev.map((p) => (p.id === prop.id ? { ...p, status: 'APROBADO', receta: recetaOficial } : p)));
    setPropuestaEditId(null);
    setPropuestaRecetaDraft(null);
    mostrarToast('Sub-rubro validado e incorporado a las intersecciones de la matriz');
  };

  // Gestión de obras de la empresa en la nube (guardando fija la fecha y el tipo de cambio del momento)
  const crearNuevaObraCloud = async () => {
    if (!fbUser || !currentAccount || !coleccionObrasCuenta) return;
    const nuevoCodigo = Math.max(580, ...userWorks.map((w) => Number(w.config?.codigo) || 580)) + 1;
    const nuevaId = 'obra_' + Date.now();
    const nuevaData = {
      ownerAccountId: currentAccount.id,
      ownerEmail: currentAccount.email,
      ownerNombre: currentAccount.nombre,
      firebaseUid: fbUser.uid,
      config: {
        ...INITIAL_CONFIG,
        codigo: nuevoCodigo,
        proyecto: `OBRA NUEVA #${nuevoCodigo}`,
        fechaPresupuesto: HOY_ISO,
        fechaInicioObra: HOY_ISO,
        tcUru: config.tcUru || 42.5,
        valorUiUru: config.valorUiUru || 6.15,
        empresaNombre: companyProfile.empresaNombre || currentAccount.nombre || '',
        empresaRepresentante: companyProfile.empresaRepresentante || '',
        empresaDireccion: companyProfile.empresaDireccion || '',
        empresaRut: companyProfile.empresaRut || '',
        empresaCorreo: companyProfile.empresaCorreo || currentAccount.email || '',
        empresaTelefono: companyProfile.empresaTelefono || ''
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
    mostrarToast(`Presupuesto #${nuevoCodigo} creado con fecha y cambio fijos (${HOY_ISO})`);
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
      mostrarToast('Debés mantener al menos un presupuesto activo', 'warn');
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

  const calcularMontoTotalObraGuardada = (obra) => {
    const subs = extraerSubrubrosDeObraGuardada(obra);
    const sumaUsd = subs.reduce(
      (acc, sr) => acc + (Number(sr.cantidad) || 0) * (Number(sr.precioUnitario) || 0),
      0
    );
    const cfgObra = obra.config || INITIAL_CONFIG;
    const multObra = obtenerFactorMonedaDesdeUsd(cfgObra);
    const llssEst = sumaUsd * 0.35 * ((Number(cfgObra.llssPct) || 0) / 100);
    const ivaEst = sumaUsd * ((Number(cfgObra.ivaPct) || 0) / 100);
    return formatMoney((sumaUsd + llssEst + ivaEst) * multObra, cfgObra.moneda || 'USD');
  };

  const exportarCSV = () => {
    const filas = [
      ['Rubro', 'SubRubro', 'Unidad', 'Cantidad', `Unitario_${simboloMoneda(config.moneda)}`, `Subtotal_${simboloMoneda(config.moneda)}`],
      ...subrubrosObra.map((sr) => {
        const pUnitDisp = obtenerPrecioUnitarioUsdSubrubro(sr) * factorMoneda;
        const subDisp = (Number(sr.cantidad) || 0) * pUnitDisp;
        return [
          `"${String(sr.rubroPadre || '').replace(/"/g, '""')}"`,
          `"${String(sr.nombre || '').replace(/"/g, '""')}"`,
          sr.unidad || '',
          sr.cantidad || 0,
          pUnitDisp.toFixed(2),
          subDisp.toFixed(2)
        ];
      }),
      ['', 'SUBTOTALES', '', '', '', (totalesObra.sumaSubtotales * factorMoneda).toFixed(2)],
      ['', `LLSS (${config.llssPct || 0}% s/ MO)`, '', '', '', (totalesObra.llssMonto * factorMoneda).toFixed(2)],
      ['', `IVA (${config.ivaPct || 0}%)`, '', '', '', (totalesObra.ivaMonto * factorMoneda).toFixed(2)],
      ['', 'TOTAL COSTO DE LA OBRA', '', '', '', (totalesObra.totalCostoObra * factorMoneda).toFixed(2)]
    ];
    const csv = filas.map((r) => r.join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `presupuesto_${config.codigo || '1'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    mostrarToast('CSV exportado');
  };

  const dispararImpresion = (modo) => {
    setPrintMode(modo);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const imprimirSegunPaginaActiva = () => {
    if (vistaActiva === 4) {
      dispararImpresion('GANTT');
    } else if (vistaActiva === 2) {
      dispararImpresion('MATERIALES');
    } else {
      dispararImpresion('PRESUPUESTO');
    }
  };

  const propuestasPendientesCount = useMemo(
    () => proposals.filter((p) => p.status === 'PENDIENTE').length,
    [proposals]
  );

  const cambiosPrecioPendientesCount = useMemo(
    () => priceProposals.filter((p) => p.status === 'PENDIENTE').length,
    [priceProposals]
  );

  // ============================================================================
  // RENDER DE ACCESO / LOGIN
  // ============================================================================
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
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
            mostrarToast(comoAdmin ? 'Sesión Administrador activa' : `Bienvenido, ${cuenta.nombre}`);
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

  // En perfil Administrador se quitan Obra, Presupuesto y Cronograma Gantt
  const navPaginas = isAdminSession
    ? [
        {
          id: 2,
          label: `Insumos${cambiosPrecioPendientesCount ? ` (${cambiosPrecioPendientesCount})` : ''}`,
          icon: Package
        },
        {
          id: 3,
          label: `Recetas${propuestasPendientesCount ? ` (${propuestasPendientesCount})` : ''}`,
          icon: Layers
        },
        {
          id: 5,
          label: `Admin`,
          icon: ShieldCheck
        }
      ]
    : [
        { id: 6, label: 'Obra', icon: Building2 },
        { id: 0, label: 'Presupuesto', icon: FileText },
        { id: 2, label: 'Insumos', icon: Package },
        { id: 3, label: 'Recetas', icon: Layers },
        { id: 4, label: 'Cronograma', icon: CalendarRange }
      ];

  const insumosFiltradosParaComponente = insumosEfectivos
    .filter((i) => {
      const q = normalizarTexto(busquedaComponenteInsumo);
      if (!q) return true;
      return normalizarTexto(`${i.codigo} ${i.nombre} ${i.familia}`).includes(q);
    })
    .slice(0, 10);

  // Lista mostrada en pestaña Insumos (por defecto solo los vinculados al presupuesto)
  const insumosTablaActiva = insumosEfectivos.filter((ins) => {
    const pasaVinculo = isAdminSession || verTodosInsumosCatalogo || idsInsumosVinculadosObra.has(ins.id);
    if (!pasaVinculo) return false;
    const q = normalizarTexto(filtroInsumosTexto);
    if (!q) return true;
    return normalizarTexto(`${ins.nombre} ${ins.familia} ${ins.unidad}`).includes(q);
  });

  // Filas planas de presupuesto para la hoja de impresión minimalista (1 renglón por sub-rubro con su LLSS)
  const recMapImpresion = new Map(recetasEfectivas.map((r) => [r.id, r]));
  const filasImpresionPresupuesto = rubrosActivosConSubrubros.flatMap((g) =>
    g.subrubros.map((sr) => {
      const cant = Number(sr.cantidad) || 0;
      const pUnitUsd = obtenerPrecioUnitarioUsdSubrubro(sr);
      const subUsd = cant * pUnitUsd;
      const rec = sr.recetaId ? recMapImpresion.get(sr.recetaId) : null;
      const desglose = calcularDesgloseUnitarioReceta(rec);
      const escala = desglose.unitarioConBeneficio > 0 ? pUnitUsd / desglose.unitarioConBeneficio : 1;
      const moLineaUsd =
        desglose.directoUnit > 0
          ? desglose.moUnit * cant * escala
          : (subUsd / (factorBeneficio || 1)) * 0.4;
      const llssLineaUsd = moLineaUsd * factorLLSS;
      return {
        id: sr.id,
        rubroLimpiado: String(g.rubroNombre || '').replace(/^\d+\.\s*/, ''),
        subrubro: sr.nombre,
        unidad: sr.unidad,
        cantidad: cant,
        unitarioUsd: pUnitUsd,
        subtotalUsd: subUsd,
        llssUsd: llssLineaUsd
      };
    })
  );

  return (
    <div className="h-screen overflow-hidden bg-slate-100 text-slate-900 flex print:h-auto print:overflow-visible print:block print:bg-white">
      {/* ESTILOS PARA QUITAR FLECHAS DE CASILLEROS NUMÉRICOS E IMPRESIÓN BICROMÁTICA */}
      <style>{`
        input.no-spinner::-webkit-outer-spin-button,
        input.no-spinner::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input.no-spinner[type=number] {
          -moz-appearance: textfield;
        }
        @media print {
          @page { margin: 12mm; }
          body { background: #ffffff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      {/* ====================================================================
          FAJA VERTICAL FINA SOBRE MARGEN IZQUIERDO EN LAS 5 PÁGINAS:
          Solo se ven íconos y al pararse arriba se despliegan los textos.
          Arriba uno sobre otro: Salir e Imprimir (imprime lo de la página activa).
      ==================================================================== */}
      <aside className="group/nav w-14 hover:w-56 transition-all duration-200 bg-slate-950 text-slate-200 border-r border-slate-800 flex flex-col justify-between py-2.5 shrink-0 z-40 select-none overflow-hidden print:hidden">
        <div className="space-y-1 px-2">
          {/* SALIR E IMPRIMIR UNO ARRIBA DEL OTRO ARRIBA A LA IZQUIERDA */}
          <button
            type="button"
            onClick={() => {
              setCurrentAccount(null);
              setIsAdminSession(false);
            }}
            title="Salir"
            className="w-full h-9 px-2.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white flex items-center gap-3 transition"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="text-xs font-bold whitespace-nowrap opacity-0 group-hover/nav:opacity-100 transition-opacity">
              Salir
            </span>
          </button>

          <button
            type="button"
            onClick={imprimirSegunPaginaActiva}
            title="Imprimir página actual"
            className="w-full h-9 px-2.5 rounded-lg bg-slate-800 hover:bg-blue-600 text-white flex items-center gap-3 transition"
          >
            <Printer className="w-4 h-4 shrink-0 text-blue-300" />
            <span className="text-xs font-semibold whitespace-nowrap opacity-0 group-hover/nav:opacity-100 transition-opacity">
              Imprimir página
            </span>
          </button>

          <div className="border-t border-slate-800 my-1.5" />

          {/* NAVEGACIÓN PRINCIPAL: Obra / Presupuesto / Insumos / Recetas / Cronograma */}
          {navPaginas.map((item) => {
            const Icon = item.icon;
            const active = vistaActiva === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setVistaActiva(item.id)}
                title={item.label}
                className={`w-full h-9 px-2.5 rounded-lg flex items-center gap-3 transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {Icon && <Icon className="w-4 h-4 shrink-0" />}
                <span className="text-xs font-semibold whitespace-nowrap opacity-0 group-hover/nav:opacity-100 transition-opacity">
                  {item.label}
                </span>
              </button>
            );
          })}

          <div className="border-t border-slate-800 my-1.5" />

          {/* ACCIONES EN LA FAJA VERTICAL: Obras Empresa / CSV / Guía / Imprimir Materiales */}
          {!isAdminSession && (
            <button
              type="button"
              onClick={() => setModalMisObrasOpen(true)}
              title={`Obras Empresa (${currentAccount.nombre})`}
              className="w-full h-9 px-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white flex items-center gap-3 transition"
            >
              <FolderOpen className="w-4 h-4 shrink-0 text-blue-400" />
              <span className="text-xs font-medium whitespace-nowrap opacity-0 group-hover/nav:opacity-100 transition-opacity truncate">
                Obras Empresa ({userWorks.length})
              </span>
            </button>
          )}

          {!isAdminSession && (
            <button
              type="button"
              onClick={exportarCSV}
              title="Exportar CSV"
              className="w-full h-9 px-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white flex items-center gap-3 transition"
            >
              <Download className="w-4 h-4 shrink-0 text-amber-400" />
              <span className="text-xs font-medium whitespace-nowrap opacity-0 group-hover/nav:opacity-100 transition-opacity">
                Exportar CSV
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setPlacaManualIdx(0);
              setModalManualOpen(true);
            }}
            title="Guía rápida"
            className="w-full h-9 px-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white flex items-center gap-3 transition"
          >
            <BookOpen className="w-4 h-4 shrink-0 text-emerald-400" />
            <span className="text-xs font-medium whitespace-nowrap opacity-0 group-hover/nav:opacity-100 transition-opacity">
              Guía de Uso
            </span>
          </button>

          {!isAdminSession && (
            <button
              type="button"
              onClick={() => dispararImpresion('MATERIALES')}
              title="Imprimir Lista de Materiales (sin mano de obra)"
              className="w-full h-9 px-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white flex items-center gap-3 transition"
            >
              <Package className="w-4 h-4 shrink-0 text-cyan-400" />
              <span className="text-xs font-medium whitespace-nowrap opacity-0 group-hover/nav:opacity-100 transition-opacity">
                Imprimir Materiales
              </span>
            </button>
          )}
        </div>

        <div className="px-3 py-1 flex items-center gap-2.5 text-[11px] text-slate-400">
          {syncState === 'guardando' && <Cloud className="w-4 h-4 text-amber-400 animate-pulse shrink-0" />}
          {syncState === 'sincronizado' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {syncState === 'error' && <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />}
          <span className="whitespace-nowrap opacity-0 group-hover/nav:opacity-100 transition-opacity">
            {syncState === 'guardando' ? 'Guardando...' : syncState === 'error' ? 'Error sync' : 'Sincronizado'}
          </span>
        </div>
      </aside>

      {/* ====================================================================
          CONTENEDOR PRINCIPAL DE PANTALLA (SIN SCROLL GENERAL; SOLO SCROLL INTERNO)
      ==================================================================== */}
      <div className="flex-1 min-w-0 flex flex-col h-screen overflow-hidden print:hidden">
        {/* CABECERA SUTIL, MODERNA Y MINIMALISTA CON LOGO FIJO ARRIBA A LA IZQUIERDA */}
        <header className="bg-slate-900 text-white border-b border-slate-800 px-4 py-2 shrink-0 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              onChange={manejarSubidaLogoEmpresa}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              title="Clic para subir o cambiar el logo fijo de la empresa"
              className="h-9 px-2.5 rounded-lg border border-slate-700 bg-slate-800/90 hover:border-blue-400 flex items-center justify-center shrink-0 transition"
            >
              {companyProfile.logoDataUrl ? (
                <img
                  src={companyProfile.logoDataUrl}
                  alt="Logo Empresa"
                  className="max-h-7 max-w-[110px] object-contain"
                />
              ) : (
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300 flex items-center gap-1">
                  <Upload className="w-3 h-3" />
                  <span>Subir logo</span>
                </span>
              )}
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm tracking-tight truncate">
                  {isAdminSession ? 'PANEL CENTRAL DE MATRIZ Y VALIDACIÓN' : config.proyecto}
                </span>
                {!isAdminSession && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-blue-300 font-semibold shrink-0">
                    #{config.codigo}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-400 truncate">
            {config.empresaNombre || companyProfile.empresaNombre || currentAccount.nombre}
          </div>
        </header>

        {/* CUERPO PRINCIPAL */}
        <main className="flex-1 min-h-0 max-w-7xl w-full mx-auto px-3 py-2.5 flex flex-col gap-2.5 overflow-hidden">
          {/* ==================================================================
              1) PESTAÑA "OBRA": DATOS EMPRESA / PROPIETARIO / OBRA
                 Todos los textos unificados en el azul celeste del título
          ================================================================== */}
          {vistaActiva === 6 && !isAdminSession && (
            <section className="flex-1 min-h-0 overflow-y-auto">
              <div className="bg-slate-900 text-blue-300 rounded-2xl border border-slate-800 p-5 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div>
                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-blue-300">
                      DATOS EMPRESA / PROPIETARIO / OBRA
                    </h2>
                    <p className="text-[11px] text-blue-300/80 mt-0.5">
                      Los datos de empresa quedan guardados por defecto para todos tus presupuestos. La fecha y cotización quedan fijas en cada presupuesto guardado.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVistaActiva(0)}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                  >
                    Ir a Presupuesto →
                  </button>
                </div>

                {/* DATOS DE LA EMPRESA (GUARDADOS POR DEFECTO PERO EDITABLES) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Nombre de Empresa</label>
                    <input
                      type="text"
                      value={config.empresaNombre ?? ''}
                      onChange={(e) => guardarDatoEmpresaPorDefecto({ empresaNombre: e.target.value })}
                      placeholder="Empresa / Estudio"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Representante (Firma)</label>
                    <input
                      type="text"
                      value={config.empresaRepresentante ?? ''}
                      onChange={(e) => guardarDatoEmpresaPorDefecto({ empresaRepresentante: e.target.value })}
                      placeholder="Nombre de quien firma"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">RUT de la Empresa</label>
                    <input
                      type="text"
                      value={config.empresaRut ?? ''}
                      onChange={(e) => guardarDatoEmpresaPorDefecto({ empresaRut: e.target.value })}
                      placeholder="RUT"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Dirección de Empresa</label>
                    <input
                      type="text"
                      value={config.empresaDireccion ?? ''}
                      onChange={(e) => guardarDatoEmpresaPorDefecto({ empresaDireccion: e.target.value })}
                      placeholder="Dirección comercial"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Correo Empresa</label>
                    <input
                      type="text"
                      value={config.empresaCorreo ?? ''}
                      onChange={(e) => guardarDatoEmpresaPorDefecto({ empresaCorreo: e.target.value })}
                      placeholder="correo@empresa.com"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Teléfono Empresa</label>
                    <input
                      type="text"
                      value={config.empresaTelefono ?? ''}
                      onChange={(e) => guardarDatoEmpresaPorDefecto({ empresaTelefono: e.target.value })}
                      placeholder="Teléfono"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                {/* DATOS DEL PROPIETARIO Y DE LA OBRA */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-1">
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">N° Presupuesto</label>
                    <input
                      type="text"
                      value={config.codigo ?? ''}
                      onChange={(e) => setConfig({ ...config, codigo: parseNumeroSeguro(e.target.value) || 1 })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Nombre Obra / Proyecto</label>
                    <input
                      type="text"
                      value={config.proyecto || ''}
                      onChange={(e) => setConfig({ ...config, proyecto: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Propietario / Cliente</label>
                    <input
                      type="text"
                      value={config.comitente || ''}
                      onChange={(e) => setConfig({ ...config, comitente: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Domicilio de Obra</label>
                    <input
                      type="text"
                      value={config.domicilio || ''}
                      onChange={(e) => setConfig({ ...config, domicilio: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Teléfono Propietario</label>
                    <input
                      type="text"
                      value={config.telefono || ''}
                      onChange={(e) => setConfig({ ...config, telefono: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Correo Propietario</label>
                    <input
                      type="text"
                      value={config.correo || ''}
                      onChange={(e) => setConfig({ ...config, correo: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                {/* INDICADORES GLOBALES: DESPLEGABLE SOLO EN MONEDA Y TIPO DE OBRA */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-10 gap-2.5 pt-1">
                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Moneda</label>
                    <select
                      value={config.moneda || 'USD'}
                      onChange={(e) => cambiarMonedaActiva(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2 py-1.5 text-xs"
                    >
                      <option value="USD">USD</option>
                      <option value="URU">$ URU</option>
                      <option value="UI">UI</option>
                      <option value="ARS">$ ARG</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Tipo de Obra</label>
                    <select
                      value={config.tipoObra || 'CONTRATO'}
                      onChange={(e) => setConfig({ ...config, tipoObra: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2 py-1.5 text-xs"
                    >
                      <option value="CONTRATO">Contrato</option>
                      <option value="ADMINISTRACION">Administración</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">LLSS (%)</label>
                    <input
                      type="text"
                      value={config.llssPct ?? 71.8}
                      onChange={(e) => setConfig({ ...config, llssPct: parseNumeroSeguro(e.target.value) })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">IVA (%)</label>
                    <input
                      type="text"
                      value={config.ivaPct ?? 22}
                      onChange={(e) => setConfig({ ...config, ivaPct: parseNumeroSeguro(e.target.value) })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Beneficio (%)</label>
                    <input
                      type="text"
                      value={config.beneficioPct ?? 20}
                      onChange={(e) => setConfig({ ...config, beneficioPct: parseNumeroSeguro(e.target.value) })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Desperdicio (%)</label>
                    <input
                      type="text"
                      value={config.desperdicioMatPct ?? 5}
                      onChange={(e) => setConfig({ ...config, desperdicioMatPct: parseNumeroSeguro(e.target.value) })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Rendimiento (%)</label>
                    <input
                      type="text"
                      value={config.rendimientoMoPct ?? 90}
                      onChange={(e) =>
                        setConfig({ ...config, rendimientoMoPct: parseNumeroSeguro(e.target.value) || 90 })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">TC ($/USD)</label>
                    <input
                      type="text"
                      value={config.tcUru ?? 42.5}
                      onChange={(e) => setConfig({ ...config, tcUru: parseNumeroSeguro(e.target.value) || 42.5 })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">UI ($/UI)</label>
                    <input
                      type="text"
                      value={config.valorUiUru ?? 6.15}
                      onChange={(e) => setConfig({ ...config, valorUiUru: parseNumeroSeguro(e.target.value) || 6.15 })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-blue-300 uppercase">Fecha Fija</label>
                    <input
                      type="date"
                      value={config.fechaPresupuesto || HOY_ISO}
                      onChange={(e) => setConfig({ ...config, fechaPresupuesto: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-blue-200 px-2 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ==================================================================
              LOS 7 CARTELES COMPACTOS CON VALORES (EN PRESUPUESTO Y PESTAÑAS DE OBRA)
          ================================================================== */}
          {!isAdminSession && vistaActiva === 0 && (
            <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 shrink-0">
              <MiniKpiCard label="Costo Directo" value={fmtMoney(totalesObra.costoDirecto)} />
              <MiniKpiCard label="Materiales" value={fmtMoney(totalesObra.totalMateriales)} />
              <MiniKpiCard label="Mano de Obra" value={fmtMoney(totalesObra.totalManoObra)} />
              <MiniKpiCard label="Beneficio" value={fmtMoney(totalesObra.beneficio)} />
              <MiniKpiCard label="Neto Subtot." value={fmtMoney(totalesObra.neto)} />
              <MiniKpiCard
                label="LLSS + IVA"
                value={fmtMoney(totalesObra.llssMonto + totalesObra.ivaMonto)}
              />
              <MiniKpiCard
                label="Total Final"
                value={fmtMoney(totalesObra.totalCostoObra)}
                highlight
              />
            </section>
          )}

          {/* ==================================================================
              2) PESTAÑA "PRESUPUESTO":
                 - Buscador comprimido con moneda a la derecha
                 - Encabezados fijos: solo se mueven los rubros y sub-rubros
                 - Sin siglas EST/MAMP/CON, fondos negros con rótulo blanco y números celestes
          ================================================================== */}
          {vistaActiva === 0 && !isAdminSession && (
            <section className="flex-1 min-h-0 flex flex-col gap-2">
              {/* BUSCADOR DE RUBROS COMPRIMIDO */}
              <div className="bg-white rounded-xl border border-slate-200 px-3 py-2 space-y-1.5 shadow-sm shrink-0 relative">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                      BUSCADOR DE RUBROS ({catalogoSubrubros.length} disponibles)
                    </span>
                    <button
                      type="button"
                      onClick={() => setNuevoSubOpen(true)}
                      className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Rubro nuevo</span>
                    </button>
                  </div>
                  <SelectorMonedasCompacto moneda={config.moneda} onChange={cambiarMonedaActiva} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-1.5 items-center text-xs">
                  <div className="md:col-span-5">
                    <input
                      value={busquedaSubrubro}
                      onChange={(e) => {
                        setBusquedaSubrubro(e.target.value);
                        if (subSeleccionadoObj && e.target.value !== subSeleccionadoObj.nombre) {
                          setSubSeleccionadoId('');
                        }
                      }}
                      placeholder="Filtrar rubro o sub-rubro (ej: patines, ticholo, revoque, porcelanato)..."
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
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
                    <input
                      type="text"
                      inputMode="decimal"
                      value={cantidadSeleccionada}
                      onChange={(e) => setCantidadSeleccionada(limpiarTextoDecimalInput(e.target.value))}
                      placeholder="Cant."
                      className="no-spinner w-full rounded-lg border border-slate-300 px-2 py-1.5 text-right font-bold"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={precioSeleccionado}
                      onChange={(e) => setPrecioSeleccionado(limpiarTextoDecimalInput(e.target.value))}
                      placeholder={`Unit. (${simboloMoneda(config.moneda)})`}
                      className="no-spinner w-full rounded-lg border border-slate-300 px-2 py-1.5 text-right font-semibold"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1.5 text-right font-extrabold text-slate-900 truncate">
                      {formatMoney(
                        parseNumeroSeguro(cantidadSeleccionada) * parseNumeroSeguro(precioSeleccionado),
                        config.moneda
                      )}
                    </div>
                  </div>
                  <div className="md:col-span-2 flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!subSeleccionadoObj}
                      onClick={() => subSeleccionadoObj && abrirCalculadoraParaCatalogo(subSeleccionadoObj)}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold inline-flex items-center justify-center gap-1"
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
                  <div className="absolute left-3 right-3 top-full mt-1 z-30 border border-slate-300 rounded-xl bg-white p-1.5 space-y-1 max-h-56 overflow-y-auto shadow-xl">
                    {sugerenciasSubrubrosFiltradas.length === 0 ? (
                      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs">
                        <span className="text-amber-950 font-medium">
                          No existe <strong>"{busquedaSubrubro}"</strong>. ¿Deseás cargarlo como nuevo?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setNuevoSubForm((p) => ({ ...p, nombre: busquedaSubrubro }));
                            setNuevoSubOpen(true);
                          }}
                          className="px-3 py-1 rounded bg-indigo-600 text-white font-bold"
                        >
                          Cargar nuevo
                        </button>
                      </div>
                    ) : (
                      sugerenciasSubrubrosFiltradas.map((item) => (
                        <div
                          key={item.recetaId}
                          className="flex items-center justify-between gap-2 hover:bg-blue-50 rounded-lg px-2.5 py-1.5 text-xs transition"
                        >
                          <button
                            type="button"
                            onClick={() => seleccionarSubrubroDelBuscador(item)}
                            className="flex-1 text-left min-w-0"
                          >
                            <div className="font-bold text-slate-800 truncate">{item.nombre}</div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {item.rubroPadre} · Unid.: <strong>{item.unidad}</strong> · Unit.:{' '}
                              <strong>{fmtMoney(item.unitarioConBeneficio, 2)}</strong>
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => seleccionarSubrubroDelBuscador(item)}
                              className="px-2 py-1 rounded border border-blue-200 bg-blue-50 text-blue-700 font-semibold"
                            >
                              Elegir
                            </button>
                            <button
                              type="button"
                              onClick={() => abrirCalculadoraParaCatalogo(item)}
                              className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                            >
                              <Calculator className="w-3 h-3" />
                              <span>Calc.</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* PLANILLA DE PRESUPUESTO CON TÍTULOS FIJOS Y SCROLL SOLO EN LOS RUBROS */}
              <div className="flex-1 min-h-0 bg-white rounded-xl border border-slate-200 flex flex-col overflow-hidden shadow-sm">
                <div className="px-3 py-1.5 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
                  <span className="text-xs font-bold text-slate-700">
                    Presupuesto por Rubros y Sub-rubros ({ config.tipoObra === 'ADMINISTRACION' ? 'Por Administración' : 'Por Contrato' })
                  </span>
                  {subrubrosObra.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSubrubrosObra([]);
                        mostrarToast('Listado de rubros vaciado');
                      }}
                      className="px-2 py-0.5 rounded border border-slate-300 hover:bg-white text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Vaciar</span>
                    </button>
                  )}
                </div>

                {/* ENCABEZADO FIJO DE LA PLANILLA */}
                <div className="grid grid-cols-12 gap-2 px-3 py-1.5 bg-slate-100 border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-600 shrink-0">
                  <div className="col-span-6">Rubro / Sub-rubros Cargados</div>
                  <div className="col-span-1 text-center">Unidad</div>
                  <div className="col-span-1 text-right">Cantidad</div>
                  <div className="col-span-2 text-right">Precio Unit. ({simboloMoneda(config.moneda)})</div>
                  <div className="col-span-1 text-right">Subtotal</div>
                  <div className="col-span-1 text-center">Acciones</div>
                </div>

                {/* ZONA CON SCROLL EXCLUSIVO PARA RUBROS Y SUB-RUBROS */}
                <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
                  {rubrosActivosConSubrubros.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Usá el <strong>BUSCADOR DE RUBROS</strong> de arriba para cargar sub-rubros o calcular metrajes.
                    </div>
                  ) : (
                    rubrosActivosConSubrubros.map((grupo) => (
                      <div key={grupo.rubroNombre}>
                        {/* BANDA DE RUBRO PADRE: RÓTULO BLANCO Y NÚMEROS EN AZUL CELESTE DE OBRA */}
                        <div className="grid grid-cols-12 gap-2 items-center px-3 py-1.5 bg-slate-900">
                          <div className="col-span-10 font-bold text-xs text-white truncate">
                            <span>{grupo.rubroNombre}</span>
                            <span className="ml-2 text-[11px] font-normal text-blue-300">
                              ({grupo.subrubros.length})
                            </span>
                          </div>
                          <div className="col-span-1 text-right font-extrabold text-xs text-blue-300 whitespace-nowrap">
                            {fmtMoney(grupo.totalRubro)}
                          </div>
                          <div className="col-span-1" />
                        </div>

                        {grupo.subrubros.map((sr) => {
                          const pUnitUsd = obtenerPrecioUnitarioUsdSubrubro(sr);
                          const pUnitDisplay = Number((pUnitUsd * factorMoneda).toFixed(2));
                          const subUsd = (Number(sr.cantidad) || 0) * pUnitUsd;
                          const tieneRefs = Array.isArray(sr.referenciasCalc) && sr.referenciasCalc.length > 0;

                          return (
                            <div
                              key={sr.id}
                              className="grid grid-cols-12 gap-2 items-center px-3 py-1.5 hover:bg-slate-50 text-xs border-b border-slate-100"
                            >
                              <div className="col-span-6 pl-3 min-w-0">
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
                                  className="w-full bg-transparent border-b border-transparent focus:border-slate-300 focus:bg-white px-1 py-0.5 font-medium text-slate-800 truncate"
                                />
                                {tieneRefs && (
                                  <button
                                    type="button"
                                    onClick={() => abrirCalculadoraParaSubrubroCargado(sr)}
                                    className="text-[10px] text-blue-600 hover:underline pl-1 block truncate"
                                  >
                                    {sr.referenciasCalc.length} ref.:{' '}
                                    {sr.referenciasCalc.map((r) => r.referencia).join(', ')}
                                  </button>
                                )}
                              </div>

                              <div className="col-span-1 text-center text-slate-500 font-medium">
                                {sr.unidad}
                              </div>

                              <div className="col-span-1">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={sr.cantidad}
                                  onChange={(e) =>
                                    setSubrubrosObra((prev) =>
                                      prev.map((x) =>
                                        x.id === sr.id
                                          ? { ...x, cantidad: parseNumeroSeguro(e.target.value) }
                                          : x
                                      )
                                    )
                                  }
                                  className="no-spinner w-full text-right rounded border border-slate-200 px-1.5 py-0.5 font-semibold"
                                />
                              </div>

                              <div className="col-span-2">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={pUnitDisplay}
                                  onChange={(e) => {
                                    const nuevoUsd =
                                      parseNumeroSeguro(e.target.value) / (factorMoneda || 1);
                                    setSubrubrosObra((prev) =>
                                      prev.map((x) =>
                                        x.id === sr.id
                                          ? { ...x, precioUnitario: nuevoUsd, precioManualUsd: nuevoUsd }
                                          : x
                                      )
                                    );
                                  }}
                                  className="no-spinner w-full text-right rounded border border-slate-200 px-1.5 py-0.5"
                                />
                              </div>

                              <div className="col-span-1 text-right font-bold text-slate-900 whitespace-nowrap">
                                {fmtMoney(subUsd)}
                              </div>

                              <div className="col-span-1 flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => abrirCalculadoraParaSubrubroCargado(sr)}
                                  className={`p-1 rounded ${
                                    tieneRefs
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'text-emerald-600 hover:bg-emerald-50'
                                  }`}
                                  title="Calculadora central"
                                >
                                  <Calculator className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSubrubrosObra((prev) => prev.filter((x) => x.id !== sr.id))
                                  }
                                  className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                                  title="Quitar"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))
                  )}
                </div>

                {/* PIE FIJO CON RÓTULOS BLANCOS Y NÚMEROS EN AZUL CELESTE DE OBRA */}
                <div className="bg-slate-950 text-xs shrink-0 divide-y divide-slate-800">
                  <div className="grid grid-cols-12 gap-2 px-3 py-1.5 items-center">
                    <div className="col-span-10 text-right font-semibold text-white">
                      SUBTOTALES
                    </div>
                    <div className="col-span-1 text-right font-bold text-blue-300 whitespace-nowrap">
                      {fmtMoney(totalesObra.sumaSubtotales)}
                    </div>
                    <div className="col-span-1" />
                  </div>
                  <div className="grid grid-cols-12 gap-2 px-3 py-1.5 items-center">
                    <div className="col-span-10 text-right font-semibold text-white">
                      LLSS — Leyes Sociales ({config.llssPct || 0}% s/ MO: {fmtMoney(totalesObra.totalManoObra)})
                    </div>
                    <div className="col-span-1 text-right font-bold text-blue-300 whitespace-nowrap">
                      {fmtMoney(totalesObra.llssMonto)}
                    </div>
                    <div className="col-span-1" />
                  </div>
                  <div className="grid grid-cols-12 gap-2 px-3 py-1.5 items-center">
                    <div className="col-span-10 text-right font-semibold text-white">
                      IVA ({config.ivaPct || 0}% — {config.tipoObra === 'ADMINISTRACION' ? 's/ Materiales' : 'Contrato'})
                    </div>
                    <div className="col-span-1 text-right font-bold text-blue-300 whitespace-nowrap">
                      {fmtMoney(totalesObra.ivaMonto)}
                    </div>
                    <div className="col-span-1" />
                  </div>
                  <div className="grid grid-cols-12 gap-2 px-3 py-2 items-center bg-slate-900">
                    <div className="col-span-10 text-right font-extrabold text-sm text-white">
                      TOTAL DE COSTO DE LA OBRA
                    </div>
                    <div className="col-span-1 text-right font-extrabold text-sm text-blue-300 whitespace-nowrap">
                      {fmtMoney(totalesObra.totalCostoObra)}
                    </div>
                    <div className="col-span-1" />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ==================================================================
              3) PESTAÑA "INSUMOS":
                 - Una sola planilla con títulos fijos y monedas arriba de los importes
                 - Muestra los vinculados al presupuesto (o todos en Admin / conmutador)
                 - Doble clic para cambiar nombre o unificar
          ================================================================== */}
          {vistaActiva === 2 && (
            <section className="flex-1 min-h-0 flex flex-col gap-2">
              {/* BANDEJA ADMIN PARA VALIDAR CAMBIOS DE PRECIOS */}
              {isAdminSession && priceProposals.filter((p) => p.status === 'PENDIENTE').length > 0 && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 space-y-1.5 shrink-0 text-xs max-h-36 overflow-y-auto">
                  <div className="font-extrabold uppercase text-[11px] text-amber-900">
                    Cambios de precios de insumos pendientes de validar
                  </div>
                  {priceProposals
                    .filter((p) => p.status === 'PENDIENTE')
                    .map((pp) => (
                      <div
                        key={pp.id}
                        className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-lg border px-2.5 py-1.5"
                      >
                        <div>
                          <strong>{pp.insumoNombre}</strong> ({pp.unidad}) · Antes:{' '}
                          {fmtMoney(pp.precioAnteriorUsd, 2)} → Propuesto:{' '}
                          <strong className="text-blue-700">{fmtMoney(pp.precioNuevoUsd, 2)}</strong>{' '}
                          <span className="text-slate-400">({pp.ownerNombre})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => validarCambioPrecioAdmin(pp)}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold"
                        >
                          Validar precio
                        </button>
                      </div>
                    ))}
                </div>
              )}

              <div className="flex-1 min-h-0 bg-white rounded-xl border border-slate-200 flex flex-col overflow-hidden shadow-sm">
                {/* TIRA SUPERIOR FIJA CON FILTRO Y MONEDAS ARRIBA DE LOS IMPORTES */}
                <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                    <div className="relative flex-1 max-w-sm">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                      <input
                        value={filtroInsumosTexto}
                        onChange={(e) => setFiltroInsumosTexto(e.target.value)}
                        placeholder="Filtrar material o jornal (doble clic en un nombre para editar)..."
                        className="w-full pl-8 pr-2.5 py-1 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    {!isAdminSession && (
                      <button
                        type="button"
                        onClick={() => setVerTodosInsumosCatalogo((v) => !v)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700"
                      >
                        {verTodosInsumosCatalogo
                          ? `Viendo todo el catálogo (${insumosEfectivos.length})`
                          : `Vinculados al presupuesto (${idsInsumosVinculadosObra.size})`}
                      </button>
                    )}
                  </div>

                  <SelectorMonedasCompacto moneda={config.moneda} onChange={cambiarMonedaActiva} />
                </div>

                {/* TÍTULOS FIJOS DE LA ÚNICA PLANILLA DE INSUMOS */}
                <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-slate-100 border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-600 shrink-0">
                  <div className="col-span-6">Material / Mano de Obra (doble clic para renombrar)</div>
                  <div className="col-span-2">Familia</div>
                  <div className="col-span-1 text-center">Unidad</div>
                  <div className="col-span-3 text-right">
                    Costo Unitario ({simboloMoneda(config.moneda)})
                  </div>
                </div>

                {/* SCROLL EXCLUSIVO DE LOS MATERIALES */}
                <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 text-xs">
                  {insumosTablaActiva.length === 0 ? (
                    <div className="p-8 text-center text-slate-500">
                      No hay insumos vinculados cargados todavía en el presupuesto actual.
                    </div>
                  ) : (
                    insumosTablaActiva.map((ins) => {
                      const precioMostrado = Number(((ins.precioEfectivo || 0) * factorMoneda).toFixed(2));
                      return (
                        <div
                          key={ins.id}
                          className="grid grid-cols-12 gap-2 items-center px-4 py-1.5 hover:bg-slate-50"
                        >
                          <div className="col-span-6 font-semibold text-slate-800 min-w-0">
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
                                className="w-full rounded border border-blue-500 bg-blue-50 px-2 py-0.5 font-bold"
                              />
                            ) : (
                              <div
                                onDoubleClick={() => {
                                  setEditingInsumoId(ins.id);
                                  setEditingInsumoNombre(ins.nombre);
                                }}
                                title="Doble clic para corregir nombre o unificar con otro material existente"
                                className="truncate cursor-pointer hover:text-blue-700 select-none"
                              >
                                {ins.nombre}
                              </div>
                            )}
                          </div>
                          <div className="col-span-2 text-slate-500 truncate">{ins.familia}</div>
                          <div className="col-span-1 text-center text-slate-600 font-medium">{ins.unidad}</div>
                          <div className="col-span-3 flex justify-end">
                            <input
                              type="text"
                              inputMode="decimal"
                              key={`${ins.id}_${config.moneda}_${ins.precioEfectivo}`}
                              defaultValue={precioMostrado}
                              onBlur={(e) => actualizarPrecioInsumoSegunMoneda(ins, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') e.currentTarget.blur();
                              }}
                              className="no-spinner w-28 text-right rounded-lg border border-slate-300 px-2.5 py-1 font-bold"
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          )}

          {/* ==================================================================
              4) PESTAÑA "RECETAS":
                 - Primero rubros de empresas pendientes (Editar / Validar)
                 - Buscador con monedas + títulos fijos: Código / Sub-rubro / Unidad / Unitario
