import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  initializeAuth,
  inMemoryPersistence,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  deleteDoc,
  collection,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  deleteField
} from 'firebase/firestore';
import {
  Calculator,
  Building2,
  Briefcase,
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
  Pencil,
  Eye,
  EyeOff
} from 'lucide-react';
import fondoIngreso from './ingreso-obra.jpg';
import guiaPaso1 from './guia/paso-1.webp';
import guiaPaso2 from './guia/paso-2.webp';
import guiaPaso3 from './guia/paso-3.webp';
import guiaPaso4 from './guia/paso-4.webp';
import guiaPaso5 from './guia/paso-5.webp';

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
    // La sesión vive solo mientras la página está abierta (igual que antes: al recargar se vuelve a ingresar).
    auth = initializeAuth(firebaseApp, { persistence: inMemoryPersistence });
    auth.languageCode = 'es';
    db = getFirestore(firebaseApp);
  }
} catch (err) {
  console.warn('Firebase operando en respaldo local:', err);
}

const appId =
  typeof __app_id !== 'undefined' && __app_id ? __app_id : 'presupuestador-de-obra';

const HOY_ISO = new Date().toISOString().slice(0, 10);

// ============================================================================
// CUENTAS: INGRESO CON CORREO CONFIRMADO (FIREBASE AUTHENTICATION)
// ============================================================================
const rutaDatos = (...partes) => ['artifacts', appId, 'public', 'data', ...partes];

const coleccionObrasDe = (cuentaId) => `works_${String(cuentaId).replace(/[^a-zA-Z0-9_-]/g, '_')}`;

const esCorreoValido = (t) => /^\S+@\S+\.\S+$/.test(String(t || ''));

// Crea el usuario si todavía no existe (con una clave al azar que nadie conoce) y le envía
// un correo para que elija su contraseña. Sirve para altas, para activar cuentas y para recuperarlas.
// Usa una conexión aparte para no cerrar la sesión de quien lo ejecuta.
async function enviarEnlaceDeClave(correo) {
  const appAlta = initializeApp(firebaseApp.options, `alta-${Date.now()}`);
  try {
    const authAlta = initializeAuth(appAlta, { persistence: inMemoryPersistence });
    await createUserWithEmailAndPassword(authAlta, correo, `${crypto.randomUUID()}Aa1!`);
  } catch (err) {
    if (err?.code !== 'auth/email-already-in-use') throw err;
  } finally {
    await deleteApp(appAlta);
  }
  await sendPasswordResetEmail(auth, correo);
}

const idCuentaPorCorreo = (mail) => 'acc_' + mail.replace(/[^a-z0-9]/g, '_');

function leerDelNavegador(clave) {
  try {
    return JSON.parse(localStorage.getItem(clave) || 'null');
  } catch {
    return null;
  }
}

// Mientras la app funcionó sin nube, cada empresa guardó todo en su navegador.
// Al ingresar se sube lo que haya de ese correo y todavía no esté en la nube. La copia del navegador no se borra.
async function subirDatosDelNavegador(cuenta, mail) {
  const idLocal = idCuentaPorCorreo(mail);
  const marca = `presu_subido_a_nube_${idLocal}`;
  const resultado = { cuenta, subidas: 0, fallidas: 0 };
  if (leerDelNavegador(marca)) return resultado;

  const obras = leerDelNavegador(`presu_works_${idLocal}`);
  const cuentaLocal = (leerDelNavegador('presu_reg_users_v4') || []).find((u) => u.id === idLocal);
  // Los materiales y sub-rubros propios llevan el identificador de la cuenta: pasan a la cuenta nueva
  const pasarACuentaNueva = (datos) => JSON.parse(JSON.stringify(datos).replaceAll(`"${idLocal}"`, `"${cuenta.id}"`));
  const perfilLocal = pasarACuentaNueva({
    ...cuentaLocal?.companyProfile,
    ...leerDelNavegador(`presu_company_profile_${idLocal}`)
  });
  const catalogoGuardado = leerDelNavegador('presu_master_catalog_v4');
  const catalogoLocal = catalogoGuardado?.insumos?.length
    ? asegurarModuloHierroEnCatalogo(catalogoGuardado)
    : { insumos: INITIAL_INSUMOS, recetas: INITIAL_RECETAS };

  if (!obras && !Object.keys(perfilLocal).length) return resultado; // Este navegador no tiene nada de la empresa

  if (Object.keys(perfilLocal).length) {
    const conDatos = Object.entries(cuenta.companyProfile || {}).filter(([, v]) => v);
    const companyProfile = { ...perfilLocal, ...Object.fromEntries(conDatos) };
    try {
      await setDoc(
        doc(db, ...rutaDatos('registered_accounts', cuenta.id)),
        { companyProfile, updatedAt: new Date().toISOString() },
        { merge: true }
      );
      resultado.cuenta = { ...cuenta, companyProfile };
    } catch (err) {
      console.error('No se pudo subir el perfil:', err);
      resultado.fallidas += 1;
    }
  }

  if (Array.isArray(obras) && obras.length) {
    const colObras = collection(db, ...rutaDatos(coleccionObrasDe(cuenta.id)));
    const enNube = new Set((await getDocs(colObras)).docs.map((d) => d.id));
    for (const obra of obras) {
      if (!obra?.id || enNube.has(obra.id)) continue;
      // Se fijan los precios de este navegador: el catálogo de la nube puede tener otros
      const { id, ...datos } = pasarACuentaNueva({ ...obra, ...fijarObraGuardada(obra, catalogoLocal, idLocal) });
      try {
        await setDoc(doc(colObras, id), datos);
        resultado.subidas += 1;
      } catch (err) {
        console.error(`No se pudo subir la obra ${id}:`, err);
        resultado.fallidas += 1;
      }
    }
  }
  if (!resultado.fallidas) localStorage.setItem(marca, JSON.stringify(new Date().toISOString()));
  return resultado;
}

function mensajeErrorAcceso(err) {
  switch (err?.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo o contraseña incorrectos. Si es tu primera vez con el ingreso nuevo, tocá "Creá tu cuenta".';
    case 'auth/invalid-email':
      return 'Ingresá un correo electrónico válido.';
    case 'auth/too-many-requests':
    case 'auth/quota-exceeded':
      return 'Demasiados intentos por ahora. Probá de nuevo más tarde.';
    case 'auth/network-request-failed':
      return 'No hay conexión. Revisá internet y probá de nuevo.';
    case 'auth/operation-not-allowed':
      return 'Falta habilitar "Correo electrónico/contraseña" en Firebase Authentication.';
    case 'permission-denied':
      return 'La base de datos no permitió el acceso a esta cuenta. Avisá al administrador.';
    default:
      return err?.message || 'No se pudo procesar el ingreso.';
  }
}

// ============================================================================
// CARGADOR DINÁMICO DE SHEETJS (.XLSX) SIN DEPENDENCIAS EXTRA EN PACKAGE.JSON
// ============================================================================
function cargarSheetJs() {
  return new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && window.XLSX) {
      resolve(window.XLSX);
      return;
    }
    const existing = document.querySelector('script[data-sheetjs="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.XLSX));
      existing.addEventListener('error', () => reject(new Error('No se pudo cargar SheetJS')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
    script.async = true;
    script.dataset.sheetjs = 'true';
    script.onload = () => {
      if (window.XLSX) resolve(window.XLSX);
      else reject(new Error('SheetJS no disponible tras la carga'));
    };
    script.onerror = () => reject(new Error('Error descargando librería Excel (.xlsx)'));
    document.head.appendChild(script);
  });
}

// ============================================================================
// RUBROS PRINCIPALES Y CATÁLOGO BASE AMPLIADO
// ============================================================================
const RUBROS_PRINCIPALES_BASE = [
  { codigo: '01', nombre: '01. Implantación y trabajos preliminares' },
  { codigo: '02', nombre: '02. Cimentaciones y estructura HºAº' },
  { codigo: '03', nombre: '03. Mampostería y cerramientos' },
  { codigo: '04', nombre: '04. Construcción en seco' },
  { codigo: '05', nombre: '05. Revoques' },
  { codigo: '06', nombre: '06. Contrapisos y carpetas' },
  { codigo: '07', nombre: '07. Pisos y revestimientos' },
  { codigo: '08', nombre: '08. Cielorrasos' },
  { codigo: '09', nombre: '09. Carpinterías y aberturas' },
  { codigo: '10', nombre: '10. Instalación sanitaria' },
  { codigo: '11', nombre: '11. Instalación eléctrica' },
  { codigo: '12', nombre: '12. Pintura' },
  { codigo: '13', nombre: '13. Equipamiento y exteriores' }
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

const CAMPOS_EMPRESA = [
  'empresaNombre',
  'empresaRepresentante',
  'empresaDireccion',
  'empresaRut',
  'empresaCorreo',
  'empresaTelefono'
];

// Datos de empresa que salen impresos. Lo que falta en la obra se toma de "Mi empresa", salvo que en una obra
// con empresaPorObra se haya cargado otra empresa: ahí no se mezclan los datos de las dos.
const empresaParaImprimir = (cfg = {}, perfil = {}, cuenta = {}) => {
  const limpio = (v) => String(v ?? '').trim();
  const propio = {
    ...Object.fromEntries(CAMPOS_EMPRESA.map((c) => [c, limpio(perfil?.[c])])),
    empresaNombre: limpio(perfil?.empresaNombre) || limpio(cuenta?.nombre),
    empresaRepresentante: limpio(perfil?.empresaRepresentante) || limpio(cuenta?.nombre),
    empresaCorreo: limpio(perfil?.empresaCorreo) || limpio(cuenta?.email)
  };
  const nombre = limpio(cfg.empresaNombre);
  const esOtra = cfg.empresaPorObra && nombre && nombre.toLowerCase() !== propio.empresaNombre.toLowerCase();
  return Object.fromEntries(CAMPOS_EMPRESA.map((c) => [c, limpio(cfg[c]) || (esOtra ? '' : propio[c])]));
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
  tipoObra: 'CONTRATO',
  rendimientoMoPct: 90,
  desperdicioMatPct: 5,
  llssPct: 71.8,
  ubicacion: 'MONTEVIDEO / BUENOS AIRES',
  superficie: 120,
  moneda: 'USD',
  tcUyu: 42.5,
  valorUiBrou: 6.18,
  ivaPct: 22,
  gastosGeneralesPct: 0,
  beneficioPct: 20,
  vigenciaDias: 30,
  jornalesAlbaDia: 3,
  jornalesAlbaSemana: 15
};

// Un presupuesto nuevo arranca con los "Ajustes de obra" del último que creó la empresa.
// Superficie y versión del PDF no se copian: son de cada obra.
const AJUSTES_QUE_SE_COPIAN = [
  'moneda',
  'tipoObra',
  'llssPct',
  'ivaPct',
  'beneficioPct',
  'desperdicioMatPct',
  'rendimientoMoPct',
  'tcUyu',
  'valorUiBrou',
  'vigenciaDias'
];
const ajustesDelUltimoPresupuesto = (configs = []) => {
  const ultimo = configs.reduce((a, b) => ((Number(b?.codigo) || 0) > (Number(a?.codigo) || 0) ? b : a), configs[0]);
  return Object.fromEntries(AJUSTES_QUE_SE_COPIAN.map((c) => [c, ultimo?.[c] ?? INITIAL_CONFIG[c]]));
};

const INSUMO_NUEVO_VACIO = { tipo: 'MAT', nombre: '', unidad: 'u', precio: 10, cantidad: 1 };

const INITIAL_INSUMOS = [
  // $ 225 uruguayos la bolsa (dato de Alvaro, 12/2026) a 42,5 por dólar. sinPrecioAntes: ver cementoAnterior
  { id: 'ins-1', codigo: 'MAT-01', familia: 'Hormigones', nombre: 'Cemento Portland x 25kg', unidad: 'bolsa', precio: 5.2941, sinPrecioAntes: true, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-mo-peon', codigo: 'MO-PEON', familia: 'Mano de Obra', nombre: 'Hora Mano de Obra - Peón', unidad: 'hs', precio: 9.8, esPeonMatriz: true, ordenMatriz: 0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-mo-oficial', codigo: 'MO-OFIC', familia: 'Mano de Obra', nombre: 'Hora Mano de Obra - Oficial', unidad: 'hs', precio: 14.0, esOficialMatriz: true, ordenMatriz: 1, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-mo-herrero', codigo: 'MO-HERR', familia: 'Mano de Obra', nombre: 'Hora Mano de Obra - Oficial Herrero', unidad: 'hs', precio: 17.5, esHerreroMatriz: true, ordenMatriz: 2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-mo-instalador', codigo: 'MO-INST', familia: 'Mano de Obra', nombre: 'Jornal Instalador (Vidriero / Marmolero / Carpintero)', unidad: 'jornal', precio: 145.0, esInstaladorMatriz: true, ordenMatriz: 3, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-mo-capataz', codigo: 'MO-CAP', familia: 'Mano de Obra', nombre: 'Jornal Capataz de Obra', unidad: 'jornal', precio: 155.0, esCapatazMatriz: true, ordenMatriz: 4, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-2', codigo: 'MAT-02', familia: 'Hormigones', nombre: 'Hormigón Elaborado H21', unidad: 'm³', precio: 138, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-3', codigo: 'MAT-03', familia: 'Aceros', nombre: 'Hierro ADN 420 Ø12mm', unidad: 'barra', precio: 19.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-4', codigo: 'MAT-04', familia: 'Mampostería', nombre: 'Ticholo cerámico hueco 12x17x25', unidad: 'u', precio: 0.65, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-5', codigo: 'MAT-05', familia: 'Terminaciones', nombre: 'Porcelanato 60x60 rectificado', unidad: 'm²', precio: 24.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-6', codigo: 'MO-01', familia: 'Mano de Obra', nombre: 'Oficial Albañil / Encofrador', unidad: 'hs', precio: 14.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-7', codigo: 'MO-02', familia: 'Mano de Obra', nombre: 'Peón / Ayudante de Obra', unidad: 'hs', precio: 9.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-8', codigo: 'MAT-06', familia: 'Mampostería', nombre: 'Ladrillo de campo macizo', unidad: 'u', precio: 0.45, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-9', codigo: 'MAT-07', familia: 'Mampostería', nombre: 'Bloque hormigón vibrado 19x19x39', unidad: 'u', precio: 1.85, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-10', codigo: 'MAT-08', familia: 'Áridos', nombre: 'Arena gruesa', unidad: 'm³', precio: 34.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-11', codigo: 'MAT-09', familia: 'Aislaciones', nombre: 'Hidrófugo / emulsión asfáltica', unidad: 'lt', precio: 4.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-12', codigo: 'MAT-10', familia: 'Revoques', nombre: 'Cal hidratada x 25kg', unidad: 'bolsa', precio: 6.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-13', codigo: 'MAT-11', familia: 'Pintura', nombre: 'Pintura látex acrílico interior x 20L', unidad: 'balde', precio: 68.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-14', codigo: 'MAT-12', familia: 'Sanitaria', nombre: 'Cañería termofusión Ø25mm', unidad: 'ml', precio: 3.9, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-15', codigo: 'MO-03', familia: 'Mano de Obra', nombre: 'Oficial Sanitario', unidad: 'hs', precio: 16.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-16', codigo: 'MO-04', familia: 'Mano de Obra', nombre: 'Oficial Electricista', unidad: 'hs', precio: 16.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-17', codigo: 'MO-05', familia: 'Mano de Obra', nombre: 'Oficial Pintor / Yesero', unidad: 'hs', precio: 15.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-18', codigo: 'MAT-13', familia: 'Hormigones', nombre: 'Hormigón Elaborado H25', unidad: 'm³', precio: 148.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-19', codigo: 'MAT-14', familia: 'Revoques', nombre: 'Mortero premezclado revoque x 25kg', unidad: 'bolsa', precio: 7.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-20', codigo: 'MAT-15', familia: 'Áridos', nombre: 'Arena fina', unidad: 'm³', precio: 36.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-21', codigo: 'MAT-16', familia: 'Áridos', nombre: 'Pedregullo / cascote', unidad: 'm³', precio: 38.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-22', codigo: 'MAT-17', familia: 'Áridos', nombre: 'Balasto / tosca compactable', unidad: 'm³', precio: 26.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-23', codigo: 'MAT-18', familia: 'Aceros', nombre: 'Hierro ADN 420 Ø8mm', unidad: 'barra', precio: 8.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-24', codigo: 'MAT-19', familia: 'Aceros', nombre: 'Hierro ADN 420 Ø10mm', unidad: 'barra', precio: 13.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-25', codigo: 'MAT-20', familia: 'Aceros', nombre: 'Malla electrosoldada 15x15 Ø6mm', unidad: 'paño', precio: 54.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-26', codigo: 'MAT-21', familia: 'Aceros', nombre: 'Malla electrosoldada 15x15 Ø4.2mm', unidad: 'paño', precio: 32.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-27', codigo: 'MAT-22', familia: 'Materiales', nombre: 'Madera encofrado pino 1"', unidad: 'm²', precio: 14.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-28', codigo: 'MAT-23', familia: 'Aceros', nombre: 'Clavos y alambre recocido', unidad: 'kg', precio: 3.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-29', codigo: 'MAT-24', familia: 'Mampostería', nombre: 'Ticholo cerámico hueco 17x17x25', unidad: 'u', precio: 0.85, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-30', codigo: 'MAT-25', familia: 'Mampostería', nombre: 'Bloque hormigón celular HCCA 15cm', unidad: 'u', precio: 4.1, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-31', codigo: 'MAT-26', familia: 'Aislaciones', nombre: 'Membrana asfáltica 4mm rollo 10m²', unidad: 'rollo', precio: 62.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-32', codigo: 'MAT-27', familia: 'Aislaciones', nombre: 'Film polietileno 200 micrones', unidad: 'm²', precio: 1.4, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-33', codigo: 'MAT-28', familia: 'Aislaciones', nombre: 'Plancha EPS alta densidad 3cm', unidad: 'm²', precio: 4.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-34', codigo: 'MAT-29', familia: 'Terminaciones', nombre: 'Cerámico esmaltado 45x45', unidad: 'm²', precio: 13.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-35', codigo: 'MAT-30', familia: 'Terminaciones', nombre: 'Adhesivo porcelanato / HCCA x 25kg', unidad: 'bolsa', precio: 12.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-36', codigo: 'MAT-31', familia: 'Yesería', nombre: 'Placa de yeso estándar 12.5mm (2.88m²)', unidad: 'placa', precio: 13.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-37', codigo: 'MAT-32', familia: 'Yesería', nombre: 'Perfilería acero galvanizado montante/solera', unidad: 'perfil', precio: 5.9, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-38', codigo: 'MAT-33', familia: 'Materiales', nombre: 'Abertura aluminio Serie 25 c/ DVH', unidad: 'm²', precio: 265.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-39', codigo: 'MAT-34', familia: 'Materiales', nombre: 'Puerta interior madera completa c/ marco', unidad: 'u', precio: 210.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-40', codigo: 'MAT-35', familia: 'Sanitaria', nombre: 'Caño PVC desagüe Ø110 / 63mm', unidad: 'ml', precio: 5.4, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-41', codigo: 'MAT-36', familia: 'Eléctrica', nombre: 'Kit materiales puesto eléctrico completo', unidad: 'puesto', precio: 28.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-42', codigo: 'MAT-37', familia: 'Pintura', nombre: 'Pintura impermeabilizante exterior x 20L', unidad: 'balde', precio: 96.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-43', codigo: 'MAT-38', familia: 'Pintura', nombre: 'Enduido plástico interior x 20L', unidad: 'balde', precio: 42.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-acero-estructural', codigo: 'MAT-ACERO', familia: 'Aceros', nombre: 'Acero estructural / Perfiles de hierro (kg)', unidad: 'kg', precio: 2.35, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-acero-galvanizado', codigo: 'MAT-GALV', familia: 'Aceros', nombre: 'Perfiles de acero galvanizado C / PGC (kg)', unidad: 'kg', precio: 2.85, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-electrodos', codigo: 'MAT-ELEC', familia: 'Aceros', nombre: 'Electrodos soldadura E6013 / E7018 (kg)', unidad: 'kg', precio: 6.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-discos-corte', codigo: 'MAT-DISC', familia: 'Aceros', nombre: 'Discos de corte y desbaste para hierro (u)', unidad: 'u', precio: 2.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-antioxido', codigo: 'MAT-ANTI', familia: 'Pintura', nombre: 'Pintura antióxido / fondo convertidor (lt)', unidad: 'lt', precio: 14.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' }
];

// ============================================================================
// BIBLIOTECA DE PERFILES DE HIERRO Y GALVANIZADOS (MEDIDAS, KG/M, LARGO BARRA)
// Perfiles laminados de hierro: largo comercial 12 m | Tubos y Galvanizados: 6 m
// ============================================================================
// Completa cada serie con su peso por metro. Laminados: peso nominal de tabla (cotejado con el prontuario de
// Ferrolan). Ángulos: catálogo de Tubocenter. Tubos, planchuelas, PGC, PGU y C: peso teórico (desarrollo x
// espesor x densidad del acero). Las medidas que ya estaban en la biblioteca conservan su peso.
function completarBibliotecaPerfiles(yaCargados) {
  const DENSIDAD = 0.00785; // kg por metro y mm² de sección
  const esp = (t) => (Number.isInteger(t) ? t.toFixed(1) : String(t));
  const vistos = new Set(yaCargados.map((p) => p.nombre));
  const lista = [];
  const sumar = (id, nombre, familia, kgM, extra = {}) => {
    if (vistos.has(nombre)) return;
    vistos.add(nombre);
    lista.push({
      id, nombre, tipo: 'HIERRO', familia, pesoKgM: Number(kgM.toFixed(2)), largoBarra: 6, precioRefUsdKg: 2.35, ...extra
    });
  };

  const laminados = {
    IPN: { 280: 47.9, 320: 61, 340: 68, 360: 76.1, 380: 84, 400: 92.4, 450: 115, 500: 141, 550: 167, 600: 199 },
    UPN: { 240: 33.2, 260: 37.9, 280: 41.8, 300: 46.2, 320: 59.5, 350: 60.6, 380: 63.1, 400: 71.8 },
    IPE: { 80: 6, 270: 36.1, 300: 42.2, 330: 49.1, 360: 57.1, 400: 66.3, 450: 77.6, 500: 90.7, 550: 106, 600: 122 },
    HEB: {
      260: 93, 280: 103, 300: 117, 320: 127, 340: 134, 360: 142, 400: 155, 450: 171, 500: 187, 550: 199, 600: 212,
      650: 225, 700: 241, 800: 262, 900: 291, 1000: 314
    },
    HEA: {
      100: 16.7, 120: 19.9, 140: 24.7, 160: 30.4, 180: 35.5, 200: 42.3, 220: 50.5, 240: 60.3, 260: 68.2, 280: 76.4,
      300: 88.3, 320: 97.6, 340: 105, 360: 112, 400: 125, 450: 140, 500: 155, 550: 166, 600: 178, 650: 190, 700: 204,
      800: 224, 900: 252, 1000: 272
    }
  };
  Object.entries(laminados).forEach(([familia, medidas]) =>
    Object.entries(medidas).forEach(([h, kgM]) =>
      sumar(`${familia.toLowerCase()}-${h}`, `${familia} ${h}`, familia, kgM, { largoBarra: 12 })
    )
  );

  // Espesores que se fabrican según el tamaño: ni tan finos ni tan gruesos que el tubo no exista
  const espesoresDeTubo = (mayor, menor) => {
    const minimo = mayor <= 40 ? 0.9 : mayor <= 80 ? 1.25 : mayor <= 100 ? 1.6 : mayor <= 150 ? 2 : 3.2;
    return [0.9, 1.25, 1.6, 2, 2.5, 3.2, 4, 4.75, 6.35].filter((t) => t >= minimo && t <= menor / 8);
  };
  const tubo = (a, b, nombre) =>
    espesoresDeTubo(Math.max(a, b), Math.min(a, b)).forEach((t) =>
      sumar(`tubo-${a}x${b}x${t}`, `${nombre} ${a}x${b}x${esp(t)}`, 'TUBO', 2 * (a + b - 2 * t) * t * DENSIDAD)
    );
  [10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 120, 140, 150, 175, 200].forEach((a) => tubo(a, a, 'Tubo Estructural'));
  (
    '20x10 25x10 30x10 40x10 20x15 25x15 30x15 30x20 40x20 50x20 60x20 70x20 80x20 100x20 30x25 35x25 40x25 50x25 ' +
    '40x30 50x30 60x30 70x30 90x30 50x40 60x40 80x40 100x40 120x40 70x50 100x50 150x50 100x60 120x60 140x60 100x80 ' +
    '120x80 140x80 160x80 120x100 140x100 150x100 180x100 200x100 250x100 160x120 180x120 160x140 200x150'
  ).split(' ').forEach((m) => tubo(...m.split('x').map(Number), 'Tubo Rectangular'));
  [
    9.5, 12.7, 15.9, 19.1, 22.2, 25.4, 28.6, 31.8, 34.9, 38.1, 41.3, 44.5, 47.6, 50.8, 54, 57.2, 60.3, 63.5, 69.9, 73,
    76.2, 88.9, 101.6, 114.3, 127, 139.7, 152.4, 165.1, 168.3, 177.8, 190.5
  ].forEach((d) =>
    espesoresDeTubo(d, d).forEach((t) =>
      sumar(`tubo-red-${d}x${t}`, `Tubo Redondo ${d}x${esp(t)}`, 'REDONDO', Math.PI * (d - t) * t * DENSIDAD)
    )
  );

  const angulos = {
    13: { 3.2: 0.6 }, 16: { 3.2: 0.7 }, 19: { 3.2: 0.9 }, 22: { 3.2: 1 }, 25: { 3.2: 1.2, 4.8: 1.8, 6.35: 2.2 },
    32: { 3.2: 1.5, 4.8: 2.2 }, 38: { 3.2: 1.8, 4.8: 2.7, 6.35: 3.4 }, 44: { 3.2: 2.1, 4.8: 3.1 },
    50: { 3.2: 2.4, 6.35: 4.7 }, 57: { 4.8: 4.1, 6.35: 5.4 }, 63: { 4.8: 4.6 }, 76: { 6.35: 7.3, 7.9: 9.1, 9.5: 10.7 },
    89: { 6.35: 8.6, 7.9: 10.7, 9.5: 12.6 }, 102: { 6.35: 9.8, 7.9: 12.2, 9.5: 14.6, 12.7: 19 }
  };
  Object.entries(angulos).forEach(([a, espesores]) =>
    Object.entries(espesores).forEach(([t, kgM]) =>
      sumar(`ang-${a}x${a}x${t}`, `Ángulo Hierro L ${a}x${a}x${t}`, 'ANGULO', kgM)
    )
  );
  [12.7, 15.9, 19, 22, 25.4, 32, 38, 44, 50.8, 63.5, 76, 89, 102].forEach((a) =>
    [3.2, 4.75, 6.35, 7.9, 9.5, 12.7].filter((t) => t <= a / 2).forEach((t) =>
      sumar(`planch-${a}x${t}`, `Planchuela ${a}x${t}`, 'PLANCHUELA', a * t * DENSIDAD)
    )
  );

  const galv = { tipo: 'GALVANIZADO', precioRefUsdKg: 2.85 };
  [90, 100, 140, 150, 200, 250].forEach((h) =>
    [0.9, 1.25, 1.6, 2, 2.5].forEach((t) => {
      sumar(`pgc-${h}x40x${t}`, `PGC Galvanizado ${h}x40x${esp(t)}`, 'GALV', (h + 80 + 24 - 8 * t) * t * DENSIDAD, galv);
      sumar(`pgu-${h}x35x${t}`, `PGU Galvanizado ${h}x35x${esp(t)}`, 'GALV', (h + 70 - 4 * t) * t * DENSIDAD, galv);
    })
  );
  [[80, 40], [100, 50], [120, 50], [140, 50], [140, 60], [160, 60], [180, 60], [180, 70], [200, 60], [200, 70], [220, 80], [250, 80]].forEach(([h, b]) =>
    [1.6, 2, 2.5, 3.2].forEach((t) =>
      sumar(`c-galv-${h}x${b}x${esp(t)}`, `Perfil C Galvanizado ${h}x${b}x${esp(t)}`, 'GALV', (h + 2 * b + 30 - 8 * t) * t * DENSIDAD, galv)
    )
  );
  return lista;
}

const PERFILES_DE_SIEMPRE = [
  // PERFILES LAMINADOS IPN (HIERRO - BARRA 12 m)
  { id: 'ipn-80', nombre: 'IPN 80', tipo: 'HIERRO', familia: 'IPN', pesoKgM: 5.94, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'ipn-100', nombre: 'IPN 100', tipo: 'HIERRO', familia: 'IPN', pesoKgM: 8.34, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'ipn-120', nombre: 'IPN 120', tipo: 'HIERRO', familia: 'IPN', pesoKgM: 11.1, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'ipn-140', nombre: 'IPN 140', tipo: 'HIERRO', familia: 'IPN', pesoKgM: 14.3, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'ipn-160', nombre: 'IPN 160', tipo: 'HIERRO', familia: 'IPN', pesoKgM: 17.9, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'ipn-180', nombre: 'IPN 180', tipo: 'HIERRO', familia: 'IPN', pesoKgM: 21.9, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'ipn-200', nombre: 'IPN 200', tipo: 'HIERRO', familia: 'IPN', pesoKgM: 26.2, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'ipn-220', nombre: 'IPN 220', tipo: 'HIERRO', familia: 'IPN', pesoKgM: 31.1, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'ipn-240', nombre: 'IPN 240', tipo: 'HIERRO', familia: 'IPN', pesoKgM: 36.2, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'ipn-260', nombre: 'IPN 260', tipo: 'HIERRO', familia: 'IPN', pesoKgM: 41.9, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'ipn-300', nombre: 'IPN 300', tipo: 'HIERRO', familia: 'IPN', pesoKgM: 54.2, largoBarra: 12, precioRefUsdKg: 2.35 },
  // PERFILES LAMINADOS UPN (HIERRO - BARRA 12 m)
  { id: 'upn-80', nombre: 'UPN 80', tipo: 'HIERRO', familia: 'UPN', pesoKgM: 8.64, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'upn-100', nombre: 'UPN 100', tipo: 'HIERRO', familia: 'UPN', pesoKgM: 10.6, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'upn-120', nombre: 'UPN 120', tipo: 'HIERRO', familia: 'UPN', pesoKgM: 13.4, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'upn-140', nombre: 'UPN 140', tipo: 'HIERRO', familia: 'UPN', pesoKgM: 16.0, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'upn-160', nombre: 'UPN 160', tipo: 'HIERRO', familia: 'UPN', pesoKgM: 18.8, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'upn-180', nombre: 'UPN 180', tipo: 'HIERRO', familia: 'UPN', pesoKgM: 22.0, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'upn-200', nombre: 'UPN 200', tipo: 'HIERRO', familia: 'UPN', pesoKgM: 25.3, largoBarra: 12, precioRefUsdKg: 2.35 },
  { id: 'upn-220', nombre: 'UPN 220', tipo: 'HIERRO', familia: 'UPN', pesoKgM: 29.4, largoBarra: 12, precioRefUsdKg: 2.35 },
  // PERFILES LAMINADOS HEB (HIERRO - BARRA 12 m)
  { id: 'heb-100', nombre: 'HEB 100', tipo: 'HIERRO', familia: 'HEB', pesoKgM: 20.4, largoBarra: 12, precioRefUsdKg: 2.45 },
  { id: 'heb-120', nombre: 'HEB 120', tipo: 'HIERRO', familia: 'HEB', pesoKgM: 26.7, largoBarra: 12, precioRefUsdKg: 2.45 },
  { id: 'heb-140', nombre: 'HEB 140', tipo: 'HIERRO', familia: 'HEB', pesoKgM: 33.7, largoBarra: 12, precioRefUsdKg: 2.45 },
  { id: 'heb-160', nombre: 'HEB 160', tipo: 'HIERRO', familia: 'HEB', pesoKgM: 42.6, largoBarra: 12, precioRefUsdKg: 2.45 },
  { id: 'heb-180', nombre: 'HEB 180', tipo: 'HIERRO', familia: 'HEB', pesoKgM: 51.2, largoBarra: 12, precioRefUsdKg: 2.45 },
  { id: 'heb-200', nombre: 'HEB 200', tipo: 'HIERRO', familia: 'HEB', pesoKgM: 61.3, largoBarra: 12, precioRefUsdKg: 2.45 },
  { id: 'heb-220', nombre: 'HEB 220', tipo: 'HIERRO', familia: 'HEB', pesoKgM: 71.5, largoBarra: 12, precioRefUsdKg: 2.45 },
  { id: 'heb-240', nombre: 'HEB 240', tipo: 'HIERRO', familia: 'HEB', pesoKgM: 83.2, largoBarra: 12, precioRefUsdKg: 2.45 },
  // PERFILES LAMINADOS IPE (HIERRO - BARRA 12 m)
  { id: 'ipe-100', nombre: 'IPE 100', tipo: 'HIERRO', familia: 'IPE', pesoKgM: 8.1, largoBarra: 12, precioRefUsdKg: 2.4 },
  { id: 'ipe-120', nombre: 'IPE 120', tipo: 'HIERRO', familia: 'IPE', pesoKgM: 10.4, largoBarra: 12, precioRefUsdKg: 2.4 },
  { id: 'ipe-140', nombre: 'IPE 140', tipo: 'HIERRO', familia: 'IPE', pesoKgM: 12.9, largoBarra: 12, precioRefUsdKg: 2.4 },
  { id: 'ipe-160', nombre: 'IPE 160', tipo: 'HIERRO', familia: 'IPE', pesoKgM: 15.8, largoBarra: 12, precioRefUsdKg: 2.4 },
  { id: 'ipe-180', nombre: 'IPE 180', tipo: 'HIERRO', familia: 'IPE', pesoKgM: 18.8, largoBarra: 12, precioRefUsdKg: 2.4 },
  { id: 'ipe-200', nombre: 'IPE 200', tipo: 'HIERRO', familia: 'IPE', pesoKgM: 22.4, largoBarra: 12, precioRefUsdKg: 2.4 },
  { id: 'ipe-220', nombre: 'IPE 220', tipo: 'HIERRO', familia: 'IPE', pesoKgM: 26.2, largoBarra: 12, precioRefUsdKg: 2.4 },
  { id: 'ipe-240', nombre: 'IPE 240', tipo: 'HIERRO', familia: 'IPE', pesoKgM: 30.7, largoBarra: 12, precioRefUsdKg: 2.4 },
  // TUBOS ESTRUCTURALES DE HIERRO (BARRA 6 m / 12 m)
  { id: 'tubo-60x60x2', nombre: 'Tubo Estructural 60x60x2.0', tipo: 'HIERRO', familia: 'TUBO', pesoKgM: 3.62, largoBarra: 6, precioRefUsdKg: 2.35 },
  { id: 'tubo-80x80x2', nombre: 'Tubo Estructural 80x80x2.0', tipo: 'HIERRO', familia: 'TUBO', pesoKgM: 4.88, largoBarra: 6, precioRefUsdKg: 2.35 },
  { id: 'tubo-100x100x3.2', nombre: 'Tubo Estructural 100x100x3.2', tipo: 'HIERRO', familia: 'TUBO', pesoKgM: 9.65, largoBarra: 6, precioRefUsdKg: 2.35 },
  { id: 'tubo-120x120x3.2', nombre: 'Tubo Estructural 120x120x3.2', tipo: 'HIERRO', familia: 'TUBO', pesoKgM: 11.66, largoBarra: 6, precioRefUsdKg: 2.35 },
  { id: 'tubo-150x150x4', nombre: 'Tubo Estructural 150x150x4.0', tipo: 'HIERRO', familia: 'TUBO', pesoKgM: 18.2, largoBarra: 6, precioRefUsdKg: 2.35 },
  { id: 'tubo-100x50x2', nombre: 'Tubo Rectangular 100x50x2.0', tipo: 'HIERRO', familia: 'TUBO', pesoKgM: 4.56, largoBarra: 6, precioRefUsdKg: 2.35 },
  { id: 'tubo-120x60x3.2', nombre: 'Tubo Rectangular 120x60x3.2', tipo: 'HIERRO', familia: 'TUBO', pesoKgM: 8.64, largoBarra: 6, precioRefUsdKg: 2.35 },
  { id: 'tubo-200x100x4', nombre: 'Tubo Rectangular 200x100x4.0', tipo: 'HIERRO', familia: 'TUBO', pesoKgM: 18.2, largoBarra: 6, precioRefUsdKg: 2.35 },
  // PERFILES C Y PGC GALVANIZADOS (BARRA 6 m)
  { id: 'c-galv-80x40x1.6', nombre: 'Perfil C Galvanizado 80x40x1.6', tipo: 'GALVANIZADO', familia: 'GALV', pesoKgM: 2.15, largoBarra: 6, precioRefUsdKg: 2.85 },
  { id: 'c-galv-100x50x1.6', nombre: 'Perfil C Galvanizado 100x50x1.6', tipo: 'GALVANIZADO', familia: 'GALV', pesoKgM: 2.65, largoBarra: 6, precioRefUsdKg: 2.85 },
  { id: 'c-galv-100x50x2.0', nombre: 'Perfil C Galvanizado 100x50x2.0', tipo: 'GALVANIZADO', familia: 'GALV', pesoKgM: 3.26, largoBarra: 6, precioRefUsdKg: 2.85 },
  { id: 'c-galv-120x50x2.0', nombre: 'Perfil C Galvanizado 120x50x2.0', tipo: 'GALVANIZADO', familia: 'GALV', pesoKgM: 3.58, largoBarra: 6, precioRefUsdKg: 2.85 },
  { id: 'c-galv-140x50x2.0', nombre: 'Perfil C Galvanizado 140x50x2.0', tipo: 'GALVANIZADO', familia: 'GALV', pesoKgM: 3.9, largoBarra: 6, precioRefUsdKg: 2.85 },
  { id: 'c-galv-160x60x2.0', nombre: 'Perfil C Galvanizado 160x60x2.0', tipo: 'GALVANIZADO', familia: 'GALV', pesoKgM: 4.52, largoBarra: 6, precioRefUsdKg: 2.85 },
  { id: 'c-galv-200x60x2.0', nombre: 'Perfil C Galvanizado 200x60x2.0', tipo: 'GALVANIZADO', familia: 'GALV', pesoKgM: 5.15, largoBarra: 6, precioRefUsdKg: 2.85 },
  { id: 'c-galv-200x60x2.5', nombre: 'Perfil C Galvanizado 200x60x2.5', tipo: 'GALVANIZADO', familia: 'GALV', pesoKgM: 6.38, largoBarra: 6, precioRefUsdKg: 2.85 },
  { id: 'pgc-100x40x0.9', nombre: 'PGC Galvanizado 100x40x0.9', tipo: 'GALVANIZADO', familia: 'GALV', pesoKgM: 1.42, largoBarra: 6, precioRefUsdKg: 2.85 },
  { id: 'pgc-150x40x1.25', nombre: 'PGC Galvanizado 150x40x1.25', tipo: 'GALVANIZADO', familia: 'GALV', pesoKgM: 2.45, largoBarra: 6, precioRefUsdKg: 2.85 },
  { id: 'pgc-200x40x1.6', nombre: 'PGC Galvanizado 200x40x1.6', tipo: 'GALVANIZADO', familia: 'GALV', pesoKgM: 3.76, largoBarra: 6, precioRefUsdKg: 2.85 },
  // ÁNGULOS Y PLANCHUELAS DE HIERRO (BARRA 6 m)
  { id: 'ang-50x50x4.8', nombre: 'Ángulo Hierro L 50x50x4.8', tipo: 'HIERRO', familia: 'ANGULO', pesoKgM: 3.55, largoBarra: 6, precioRefUsdKg: 2.35 },
  { id: 'ang-63x63x6.35', nombre: 'Ángulo Hierro L 63x63x6.35', tipo: 'HIERRO', familia: 'ANGULO', pesoKgM: 5.95, largoBarra: 6, precioRefUsdKg: 2.35 }
];
const BIBLIOTECA_PERFILES_METALICOS = [...PERFILES_DE_SIEMPRE, ...completarBibliotecaPerfiles(PERFILES_DE_SIEMPRE)];

// 90x40x1.25 va antes que 90x40x1.6: se compara cada medida como número
const porMedida = (a, b) => {
  const [x, y] = [a, b].map((p) => (p.nombre.match(/\d+(\.\d+)?/g) || []).map(Number));
  const i = x.findIndex((v, k) => v !== y[k]);
  return i < 0 ? a.nombre.localeCompare(b.nombre) : x[i] - y[i];
};

// Tipos de perfil, en el orden en que se eligen y con el nombre que se usa en la barraca
const GRUPOS_PERFILES = [
  ['IPN', /^IPN/, 'ipn'], ['IPE', /^IPE/, 'ipe'], ['UPN', /^UPN/, 'upn'], ['HEB', /^HEB/, 'heb'], ['HEA', /^HEA/, 'hea'],
  ['Tubular redondo', /^Tubo Redondo/, 'tubo'], ['Tubular cuadrado', /^Tubo Estructural/, 'tubo'],
  ['Tubular rectangular', /^Tubo Rectangular/, 'tubo'], ['PGC', /^PGC/, 'pgc'], ['PGU', /^PGU/, 'pgc'],
  ['Perfil C', /^Perfil C/, 'pgc'], ['Ángulo L', /^Ángulo/, 'angulo'], ['Planchuela', /^Planchuela/, 'angulo']
].map(([titulo, patron, tipo]) => ({
  titulo,
  tipo, // con qué tipo de pilar, viga o reticulado va al presupuesto
  perfiles: BIBLIOTECA_PERFILES_METALICOS.filter((p) => patron.test(p.nombre)).sort(porMedida)
}));
const PERFIL_POR_NOMBRE = new Map(BIBLIOTECA_PERFILES_METALICOS.map((p) => [p.nombre, p]));
const TIPO_POR_PERFIL = new Map(GRUPOS_PERFILES.flatMap((g) => g.perfiles.map((p) => [p.id, g.tipo])));
const nombreEnBarraca = (nombre) =>
  String(nombre || '')
    .replace(/^Ángulo Hierro L/, 'L')
    .replace(/^(PGC|PGU) Galvanizado/, '$1')
    .replace(/^Tubo Estructural/, 'Tubular cuadrado')
    .replace(/^Tubo Rectangular/, 'Tubular rectangular')
    .replace(/^Tubo Redondo/, 'Tubular redondo');
// En obra se los nombra también PNI y PNU: el buscador entiende las dos formas
const normalizarBusquedaMaterial = (texto) => normalizarTexto(texto).replace(/\bpni\b/g, 'ipn').replace(/\bpnu\b/g, 'upn');
const medidaDePerfil = (nombre) => String(nombre).slice(String(nombre).search(/\d/));

// Cada perfil es también un material del catálogo, con su precio por kg. Mientras nadie le ponga un precio
// propio vale lo mismo que el acero genérico de su tipo.
const PREFIJO_INSUMO_PERFIL = 'perfil-';
const ACERO_GENERICO = { HIERRO: 'ins-acero-estructural', GALVANIZADO: 'ins-acero-galvanizado' };
const esInsumoPerfil = (id) => String(id || '').startsWith(PREFIJO_INSUMO_PERFIL);
const INSUMOS_PERFILES = GRUPOS_PERFILES.flatMap((g) =>
  g.perfiles.map((p) => ({
    id: PREFIJO_INSUMO_PERFIL + p.id,
    codigo: `PERF-${p.id.toUpperCase()}`,
    familia: 'Perfiles metálicos',
    nombre: nombreEnBarraca(p.nombre),
    unidad: 'kg',
    vigenciaDias: 60,
    actualizado: HOY_ISO,
    scope: 'GLOBAL',
    heredaDe: ACERO_GENERICO[p.tipo]
  }))
);
const KG_POR_METRO = new Map(BIBLIOTECA_PERFILES_METALICOS.map((p) => [PREFIJO_INSUMO_PERFIL + p.id, p.pesoKgM]));
const INSUMO_PERFIL_POR_ID = new Map(INSUMOS_PERFILES.map((i) => [i.id, i]));

// Cambia un material del catálogo del administrador. Un perfil recién entra al catálogo cuando se le pone precio.
function cambiarInsumoMaestro(lista, id, cambio) {
  if ((lista || []).some((i) => i.id === id)) return lista.map((i) => (i.id === id ? { ...i, ...cambio } : i));
  if (!INSUMO_PERFIL_POR_ID.has(id)) return lista || [];
  const { heredaDe: _hereda, ...perfil } = INSUMO_PERFIL_POR_ID.get(id);
  return [...(lista || []), { ...perfil, ...cambio }];
}

// Suma los perfiles a los materiales de la obra. Las obras que ya tenían precios fijados antes de que cada
// perfil tuviera el suyo siguen con el del acero genérico, para que su total no cambie.
function agregarPerfiles(lista, customInsumoPrices, preciosFijados) {
  const porId = new Map(lista.map((i) => [i.id, i]));
  const obraAnterior = Boolean(preciosFijados) && !preciosFijados.perfiles;
  const fijados = new Map((preciosFijados?.insumos || []).map((i) => [i.id, i]));
  INSUMOS_PERFILES.forEach((base) => {
    const actual = porId.get(base.id);
    const fijado = fijados.get(base.id);
    if (actual && (fijado ? !fijado.heredaDe : !obraAnterior)) return;
    const { heredaDe } = base;
    const generico = porId.get(heredaDe);
    const precio = Number(generico?.precio) || 0;
    const propio = customInsumoPrices[base.id];
    porId.set(base.id, {
      ...base,
      heredaDe,
      precio,
      precioEfectivo: propio !== undefined ? Number(propio) : Number(generico?.precioEfectivo ?? precio) || 0
    });
  });
  return Array.from(porId.values());
}

// ============================================================================
// RENDIMIENTOS POR PIEZA PARA CERCHAS (estimados de taller, ajustables)
// ============================================================================
const RINDE_CERCHA = {
  cordon: { 3: [0.07, 12], 4: [0.12, 18], 6: [0.26, 35] }, // mm: [kg electrodo/m, min herrero/m]
  armadoMin: 6, peonSobreHerrero: 0.7, pintadoMinM2: 15,
  antioxidoLtM2: 0.29, // dos manos a 7 m²/lt (ficha del fondo antióxido Cardenal)
  antioxidoLtM2Antes: 0.22, // cargas hechas antes de guardar perfilId: no cambian de total
  cm2PorDiscoCorte: 120, mPorDiscoDesbaste: 10, extraInclinada: 1.15
};
const ALAS_MM = {
  IPN: { 80: 42, 100: 50, 120: 58, 140: 66, 160: 74, 180: 82, 200: 90, 220: 98, 240: 106, 260: 113, 280: 119, 300: 125, 320: 131, 340: 137, 360: 143, 380: 149, 400: 155, 450: 170, 500: 185, 550: 200, 600: 215 },
  UPN: { 80: 45, 100: 50, 120: 55, 140: 60, 160: 65, 180: 70, 200: 75, 220: 80, 240: 85, 260: 90, 280: 95, 300: 100, 320: 100, 350: 100, 380: 102, 400: 110 },
  IPE: { 80: 46, 100: 55, 120: 64, 140: 73, 160: 82, 180: 91, 200: 100, 220: 110, 240: 120, 270: 135, 300: 150, 330: 160, 360: 170, 400: 180, 450: 190, 500: 200, 550: 210, 600: 220 }
};

function consumosCercha(ref) {
  const perf = BIBLIOTECA_PERFILES_METALICOS.find((q) => q.nombre === ref.perfilNombre);
  if (!perf) return null;
  const [a, b, t] = (perf.nombre.match(/\d+(\.\d+)?/g) || []).map(Number);
  let contorno, mm;
  if (perf.familia === 'TUBO') { contorno = 2 * (a + b); mm = t >= 3 ? 4 : 3; }
  else if (perf.familia === 'REDONDO') { contorno = Math.PI * a; mm = b >= 3 ? 4 : 3; }
  else if (perf.familia === 'PLANCHUELA') { contorno = 2 * (a + b); mm = b >= 6 ? 6 : b >= 4 ? 4 : 3; }
  else if (perf.familia === 'GALV') { contorno = 2 * (a + 2 * b); mm = 3; }
  else if (perf.familia === 'ANGULO') { contorno = 4 * a; mm = 4; }
  else { contorno = 2 * a + 4 * (['HEB', 'HEA'].includes(perf.familia) ? Math.min(a, 300) : ALAS_MM[perf.familia]?.[a] || a / 2); mm = 6; }
  contorno /= 1000;
  const R = RINDE_CERCHA;
  const piezas = parseNumeroSeguro(ref.veces);
  const cordonM = 2 * contorno * (ref.inclinada ? R.extraInclinada : 1);
  const m2 = perf.familia === 'GALV' ? cordonM * 0.05 : contorno * parseNumeroSeguro(ref.largo);
  const [electrodo, minM] = R.cordon[mm];
  const herreroMin = R.armadoMin + cordonM * minM;
  return {
    'ins-electrodos': piezas * cordonM * electrodo,
    'ins-discos-corte': piezas * ((perf.pesoKgM / 0.785) / R.cm2PorDiscoCorte + cordonM / R.mPorDiscoDesbaste),
    'ins-antioxido': piezas * m2 * (ref.perfilId ? R.antioxidoLtM2 : R.antioxidoLtM2Antes),
    'ins-mo-herrero': (piezas * herreroMin) / 60,
    'ins-mo-peon': (piezas * (herreroMin * R.peonSobreHerrero + m2 * R.pintadoMinM2)) / 60
  };
}

// Lo que gasta la cercha se calcula por pieza; si la empresa cambió el rendimiento de la receta, acompaña esa proporción
const ajusteDeReceta = (rec, insumoId) => {
  const original = RECETA_ESTRUCTURA_ORIGINAL.get(rec.id)?.insumos.find((c) => c.insumoId === insumoId)?.cantidad;
  if (!original) return 1;
  return parseNumeroSeguro(rec.insumos?.find((c) => c.insumoId === insumoId)?.cantidad) / original;
};

// La receta tal como se usa en un sub-rubro cargado: cerchas por pieza y cada perfil como un material aparte
const recetaDeSubrubro = (rec, sr) => detallarPerfiles(recetaConCercha(rec, sr), sr);

// Reemplaza el acero genérico de la receta por los perfiles cargados, según los kg de cada uno.
// Lo que se cargó en kg sin decir el perfil queda como acero genérico.
function detallarPerfiles(rec, sr) {
  const refs = sr?.referenciasCalc || [];
  if (!rec || !refs.length || tipoDimensionUnidad(sr.unidad) !== 'KG') return rec;
  const genericos = (rec.insumos || []).filter((c) => Object.values(ACERO_GENERICO).includes(c.insumoId));
  if (genericos.length !== 1) return rec;
  const [generico] = genericos;
  const kgPorPerfil = new Map();
  let kgRefs = 0;
  let kgDetallados = 0;
  refs.forEach((r) => {
    const kg = calcularMetrajeReferencia(r, sr.unidad);
    kgRefs += kg;
    const perf = PERFIL_POR_NOMBRE.get(r.perfilNombre);
    // Las cargas viejas no tienen perfilId: si el perfil no es del tipo de la receta, conservan su precio
    if (!perf || !kg || (!r.perfilId && ACERO_GENERICO[perf.tipo] !== generico.insumoId)) return;
    const id = PREFIJO_INSUMO_PERFIL + perf.id;
    kgPorPerfil.set(id, (kgPorPerfil.get(id) || 0) + kg);
    kgDetallados += kg;
  });
  if (!kgDetallados) return rec;
  const cantidad = parseNumeroSeguro(sr.cantidad);
  const kgTotal = cantidad - kgRefs > 0.02 ? cantidad : kgRefs;
  const porKg = parseNumeroSeguro(generico.cantidad);
  const resto = kgTotal - kgDetallados;
  return {
    ...rec,
    insumos: rec.insumos.flatMap((c) =>
      c !== generico
        ? [c]
        : [
            ...[...kgPorPerfil].map(([insumoId, kg]) => ({ insumoId, cantidad: (porKg * kg) / kgTotal })),
            ...(resto > 0.001 ? [{ ...c, cantidad: (porKg * resto) / kgTotal }] : [])
          ]
    )
  };
}

function recetaConCercha(rec, sr) {
  const refs = sr?.referenciasCalc || [];
  if (!rec || !refs.some((r) => r.cercha) || tipoDimensionUnidad(sr.unidad) !== 'KG') return rec;
  let kgTotal = 0, kgCercha = 0;
  const suma = {};
  refs.forEach((r) => {
    const kg = calcularMetrajeReferencia(r, sr.unidad);
    kgTotal += kg;
    const c = r.cercha && consumosCercha(r);
    if (!c) return;
    kgCercha += kg;
    Object.entries(c).forEach(([id, v]) => { suma[id] = (suma[id] || 0) + v * ajusteDeReceta(rec, id); });
  });
  if (!kgTotal || !kgCercha) return rec;
  const base = new Map((rec.insumos || []).map((c) => [c.insumoId, parseNumeroSeguro(c.cantidad)]));
  Object.entries(suma).forEach(([id, v]) => {
    base.set(id, ((base.get(id) || 0) * (kgTotal - kgCercha) + v) / kgTotal);
  });
  return { ...rec, insumos: [...base].map(([insumoId, cantidad]) => ({ insumoId, cantidad })) };
}

// ============================================================================
// ESTRUCTURA METÁLICA: UN SUB-RUBRO EN KG POR CADA PARTE Y TIPO DE PERFIL
// ============================================================================
const RUBRO_ESTRUCTURAS = '02.1 Estructuras metálicas'; // va detrás de las cimentaciones
const TIPOS_ESTRUCTURA = {
  ipn: 'IPN', ipe: 'IPE', upn: 'UPN', heb: 'HEB', hea: 'HEA', tubo: 'tubulares', pgc: 'PGC', angulo: 'de ángulo y planchuela'
};
// `partes` son las filas de cada cercha. El orden no se cambia: las cargas guardan el número de su parte.
const PARTES_ESTRUCTURA = [
  { id: 'pilares', cod: 'PIL', titulo: 'Pilares macizos', pestana: 'Pilar macizo', pieza: 'P', antioxidoLt: 0.012 },
  {
    id: 'pilaresret', cod: 'PRE', titulo: 'Pilares reticulados', pestana: 'Pilar reticulado', pieza: 'PR', antioxidoLt: 0.019,
    cercha: true, palabras: ['pilar', 'pilares', 'otro'], partes: [
      { nombre: 'Hierros verticales', cuantos: ['2', '4'] },
      { nombre: 'Hierros verticales (otro perfil)', soloSiEsta: true }, // cargas con los dos lados por separado
      { nombre: 'Travesaños' },
      { nombre: 'Diagonales', inclinada: true }
    ]
  },
  { id: 'vigas', cod: 'VIG', titulo: 'Vigas macizas', pestana: 'Viga maciza', pieza: 'V', antioxidoLt: 0.012 },
  {
    id: 'reticulados', cod: 'RET', titulo: 'Vigas reticuladas', pestana: 'Viga reticulada', pieza: 'VR', antioxidoLt: 0.019,
    cercha: true, palabras: ['cercha', 'cerchas', 'otra'], partes: [{ nombre: 'Cordón superior' }, { nombre: 'Cordón inferior' }, { nombre: 'Verticales' }, { nombre: 'Diagonales', inclinada: true }]
  }
];
// Largo de barra en Estructura metálica: PGC, PGU y C de 6 m; el resto, tubulares incluidos, de 12 m
const barraDeEstructura = (tipoPerfil) => (tipoPerfil === 'GALVANIZADO' ? 6 : 12);
const idRecetaEstructura = (parte, tipo) => `rec-est-${parte}-${tipo}`;
// Rendimientos por kg estimados con análisis de precios publicados: 0,03 kg de electrodo, 0,014 discos y
// 0,14 h; antióxido a dos manos de 7 m²/lt. En PGC, los que ya usaba la receta de galvanizado.
const RECETAS_ESTRUCTURA = PARTES_ESTRUCTURA.flatMap((parte) =>
  Object.entries(TIPOS_ESTRUCTURA).map(([tipo, titulo]) => {
    const galvanizado = tipo === 'pgc';
    const [electrodos, discos, antioxido, herrero, peon] = galvanizado
      ? [0.012, 0.01, 0.004, 0.045, 0.03]
      : [0.03, 0.014, parte.antioxidoLt, 0.08, 0.06];
    return {
      id: idRecetaEstructura(parte.id, tipo),
      codigo: `EST-${parte.cod}-${tipo}`.toUpperCase(),
      rubroPadre: RUBRO_ESTRUCTURAS,
      rubro: `${parte.titulo} ${titulo}`,
      unidad: 'kg',
      rendimientoHs: Number((herrero + peon).toFixed(3)),
      scope: 'GLOBAL',
      insumos: [
        { insumoId: galvanizado ? 'ins-acero-galvanizado' : 'ins-acero-estructural', cantidad: 1 },
        { insumoId: 'ins-electrodos', cantidad: electrodos },
        { insumoId: 'ins-discos-corte', cantidad: discos },
        { insumoId: 'ins-antioxido', cantidad: antioxido },
        { insumoId: 'ins-mo-herrero', cantidad: herrero },
        { insumoId: 'ins-mo-peon', cantidad: peon }
      ]
    };
  })
);
const RECETA_ESTRUCTURA_ORIGINAL = new Map(RECETAS_ESTRUCTURA.map((x) => [x.id, x]));

// Composición de un sub-rubro de estructura para editarla en el presupuesto: los perfiles cargados y lo que gasta
// cada kg. `aReceta` lleva lo editado de vuelta a los rendimientos de la receta.
function composicionDeEstructura(rec, sr) {
  const redondear = (receta) =>
    recetaDeSubrubro(receta, sr).insumos.map((c) => ({ ...c, cantidad: Number(c.cantidad.toFixed(6)) }));
  const insumos = redondear(rec);
  const mostrado = new Map(insumos.map((c) => [c.insumoId, c.cantidad]));
  const original = RECETA_ESTRUCTURA_ORIGINAL.get(rec.id);
  const conOriginal = original ? recetaDeSubrubro(original, sr).insumos : [];
  const esHierro = (id) => esInsumoPerfil(id) || Object.values(ACERO_GENERICO).includes(id);
  const generico = rec.insumos.find((c) => Object.values(ACERO_GENERICO).includes(c.insumoId));
  const aReceta = (editados) => {
    const hierro = editados.filter((c) => esHierro(c.insumoId));
    const igual = (c) => mostrado.get(c.insumoId) === c.cantidad;
    const hierroIgual = hierro.every(igual) && hierro.length === insumos.filter((c) => esHierro(c.insumoId)).length;
    const otros = editados.filter((c) => !esHierro(c.insumoId)).map((c) => {
      const antes = rec.insumos.find((x) => x.insumoId === c.insumoId);
      if (antes && igual(c)) return antes;
      const base = original?.insumos.find((x) => x.insumoId === c.insumoId)?.cantidad;
      const usado = conOriginal.find((x) => x.insumoId === c.insumoId)?.cantidad;
      return { insumoId: c.insumoId, cantidad: base && usado ? (c.cantidad * base) / usado : c.cantidad };
    });
    if (!generico || !hierro.length) return otros;
    const cantidad = hierroIgual ? generico.cantidad : Number(hierro.reduce((a, c) => a + c.cantidad, 0).toFixed(4));
    return [{ ...generico, cantidad }, ...otros];
  };
  return { insumos, aReceta };
}
// Sub-rubros de antes, sin separar por tipo de perfil: siguen sirviendo a los presupuestos que ya los tienen
const ESTRUCTURA_ANTERIOR = ['rec-pilares-hierro', 'rec-vigas-hierro', 'rec-vigas-galvanizado'];
const esEstructuraAnterior = (recetaId) => ESTRUCTURA_ANTERIOR.includes(recetaId);
const esRecetaEstructura = (recetaId) => String(recetaId || '').startsWith('rec-est-');
const parteDeReceta = (recetaId) => recetaId.split('-')[2];
const esDestinoEstructura = (x) => esRecetaEstructura(x?.recetaId) && tipoDimensionUnidad(x.unidad) === 'KG';

// Si el catálogo ya tiene un rubro de estructuras metálicas, se usa ese nombre y no se crea otro
function recetasEstructuraQueFaltan(recetas) {
  const ids = new Set(recetas.map((r) => r.id));
  const rubro = recetas.find((r) => /estructuras? met[aá]lic/i.test(r.rubroPadre || ''))?.rubroPadre;
  return RECETAS_ESTRUCTURA.filter((r) => !ids.has(r.id)).map((r) => (rubro ? { ...r, rubroPadre: rubro } : r));
}

const INITIAL_RECETAS = [
  // 01. IMPLANTACIÓN Y TRABAJOS PRELIMINARES
  { id: 'rec-capataz', codigo: 'ADM-01', rubroPadre: '01. IMPLANTACIÓN Y TRABAJOS PRELIMINARES', rubro: 'Capataz de Obra (1 jornal por día de trabajo)', unidad: 'jornal', rendimientoHs: 8, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-mo-capataz', cantidad: 1 }] },
  { id: 'rec-101', codigo: 'IMP-01', rubroPadre: '01. IMPLANTACIÓN Y TRABAJOS PRELIMINARES', rubro: 'Limpieza de terreno, replanteo y obrador inicial', unidad: 'm²', rendimientoHs: 0.35, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-27', cantidad: 0.15 }, { insumoId: 'ins-6', cantidad: 0.15 }, { insumoId: 'ins-7', cantidad: 0.2 }] },
  { id: 'rec-102', codigo: 'IMP-02', rubroPadre: '01. IMPLANTACIÓN Y TRABAJOS PRELIMINARES', rubro: 'Excavación manual de zanjas y pozos de fundación', unidad: 'm³', rendimientoHs: 3.2, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-7', cantidad: 3.2 }] },
  { id: 'rec-103', codigo: 'IMP-03', rubroPadre: '01. IMPLANTACIÓN Y TRABAJOS PRELIMINARES', rubro: 'Relleno y compactación con balasto / tosca en capas', unidad: 'm³', rendimientoHs: 1.4, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-22', cantidad: 1.25 }, { insumoId: 'ins-7', cantidad: 1.4 }] },
  // 02. Cimentaciones y Estructura HºAº
  { id: 'rec-1', codigo: 'EST-01', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Platea de fundación HºAº esp. 15 cm c/ malla y film', unidad: 'm²', rendimientoHs: 1.25, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-32', cantidad: 1.1 }, { insumoId: 'ins-2', cantidad: 0.16 }, { insumoId: 'ins-26', cantidad: 0.16 }, { insumoId: 'ins-25', cantidad: 0.35 }, { insumoId: 'ins-6', cantidad: 0.7 }, { insumoId: 'ins-7', cantidad: 0.55 }] },
  { id: 'rec-2', codigo: 'EST-02', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Patines y zapatas de fundación en HºAº H21', unidad: 'm³', rendimientoHs: 6.2, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-2', cantidad: 1.05 }, { insumoId: 'ins-3', cantidad: 5.5 }, { insumoId: 'ins-23', cantidad: 3.0 }, { insumoId: 'ins-28', cantidad: 0.8 }, { insumoId: 'ins-6', cantidad: 3.2 }, { insumoId: 'ins-7', cantidad: 3.0 }] },
  { id: 'rec-203', codigo: 'EST-03', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Vigas de fundación / riostras HºAº incl. encofrado', unidad: 'm³', rendimientoHs: 9.5, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-2', cantidad: 1.05 }, { insumoId: 'ins-3', cantidad: 7.0 }, { insumoId: 'ins-23', cantidad: 5.5 }, { insumoId: 'ins-27', cantidad: 4.5 }, { insumoId: 'ins-28', cantidad: 1.2 }, { insumoId: 'ins-6', cantidad: 5.5 }, { insumoId: 'ins-7', cantidad: 4.0 }] },
  { id: 'rec-204', codigo: 'EST-04', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Pilares y columnas HºAº H25 incl. encofrado y hierro', unidad: 'm³', rendimientoHs: 13.0, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-18', cantidad: 1.05 }, { insumoId: 'ins-3', cantidad: 9.0 }, { insumoId: 'ins-23', cantidad: 6.5 }, { insumoId: 'ins-27', cantidad: 7.5 }, { insumoId: 'ins-28', cantidad: 1.6 }, { insumoId: 'ins-6', cantidad: 7.5 }, { insumoId: 'ins-7', cantidad: 5.5 }] },
  { id: 'rec-205', codigo: 'EST-05', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Vigas superiores y carreras HºAº H25', unidad: 'm³', rendimientoHs: 12.0, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-18', cantidad: 1.05 }, { insumoId: 'ins-3', cantidad: 8.5 }, { insumoId: 'ins-24', cantidad: 4.0 }, { insumoId: 'ins-27', cantidad: 6.8 }, { insumoId: 'ins-6', cantidad: 7.0 }, { insumoId: 'ins-7', cantidad: 5.0 }] },
  { id: 'rec-206', codigo: 'EST-06', rubroPadre: '02. Cimentaciones y Estructura HºAº', rubro: 'Losa maciza de HºAº esp. 12 cm incl. apuntalamiento', unidad: 'm²', rendimientoHs: 2.35, scope: 'GLOBAL', insumos: [{ insumoId: 'ins-18', cantidad: 0.13 }, { insumoId: 'ins-25', cantidad: 0.9 }, { insumoId: 'ins-24', cantidad: 0.8 }, { insumoId: 'ins-27', cantidad: 0.95 }, { insumoId: 'ins-6', cantidad: 1.35 }, { insumoId: 'ins-7', cantidad: 1.0 }] },
  {
    id: 'rec-pilares-hierro',
    codigo: 'EST-H01',
    rubroPadre: '02. Cimentaciones y estructura HºAº',
    rubro: 'Pilares de hierro (perfiles, placas base, soldadura y antióxido)',
    unidad: 'kg',
    rendimientoHs: 0.11,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-acero-estructural', cantidad: 1.0 },
      { insumoId: 'ins-electrodos', cantidad: 0.025 },
      { insumoId: 'ins-discos-corte', cantidad: 0.015 },
      { insumoId: 'ins-antioxido', cantidad: 0.014 },
      { insumoId: 'ins-mo-herrero', cantidad: 0.065 },
      { insumoId: 'ins-mo-peon', cantidad: 0.045 }
    ]
  },
  {
    id: 'rec-vigas-hierro',
    codigo: 'EST-H02',
    rubroPadre: '02. Cimentaciones y estructura HºAº',
    rubro: 'Vigas de hierro (perfiles, soldadura, montaje y antióxido)',
    unidad: 'kg',
    rendimientoHs: 0.09,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-acero-estructural', cantidad: 1.0 },
      { insumoId: 'ins-electrodos', cantidad: 0.02 },
      { insumoId: 'ins-discos-corte', cantidad: 0.012 },
      { insumoId: 'ins-antioxido', cantidad: 0.012 },
      { insumoId: 'ins-mo-herrero', cantidad: 0.05 },
      { insumoId: 'ins-mo-peon', cantidad: 0.04 }
    ]
  },
  {
    id: 'rec-vigas-galvanizado',
    codigo: 'EST-H03',
    rubroPadre: '02. Cimentaciones y estructura HºAº',
    rubro: 'Correas y vigas perfil C galvanizado (corte, soldadura y montaje)',
    unidad: 'kg',
    rendimientoHs: 0.075,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-acero-galvanizado', cantidad: 1.0 },
      { insumoId: 'ins-electrodos', cantidad: 0.012 },
      { insumoId: 'ins-discos-corte', cantidad: 0.01 },
      { insumoId: 'ins-antioxido', cantidad: 0.004 },
      { insumoId: 'ins-mo-herrero', cantidad: 0.045 },
      { insumoId: 'ins-mo-peon', cantidad: 0.03 }
    ]
  },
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
  paywallEnabled: false,
  updatedAt: HOY_ISO
};

const IDS_INSUMOS_HIERRO_BASE = [
  'ins-mo-herrero',
  'ins-mo-instalador',
  'ins-mo-capataz',
  'ins-acero-estructural',
  'ins-acero-galvanizado',
  'ins-electrodos',
  'ins-discos-corte',
  'ins-antioxido'
];

const IDS_RECETAS_HIERRO_BASE = [
  'rec-capataz',
  'rec-pilares-hierro',
  'rec-vigas-hierro',
  'rec-vigas-galvanizado'
];

function asegurarModuloHierroEnCatalogo(catalogo) {
  const insList = Array.isArray(catalogo?.insumos) ? [...catalogo.insumos] : [];
  const recList = Array.isArray(catalogo?.recetas) ? [...catalogo.recetas] : [];

  const insIds = new Set(insList.map((i) => i.id));
  const tieneCapatazIns = insList.some(
    (i) => i.id === 'ins-mo-capataz' || i.esCapatazMatriz || normalizarTexto(i.nombre).includes('capataz')
  );
  const tieneInstaladorIns = insList.some(
    (i) => i.id === 'ins-mo-instalador' || i.esInstaladorMatriz || normalizarTexto(i.nombre).includes('instalador')
  );

  INITIAL_INSUMOS.filter((i) => IDS_INSUMOS_HIERRO_BASE.includes(i.id)).forEach((item) => {
    if (item.id === 'ins-mo-capataz' && tieneCapatazIns) return;
    if (item.id === 'ins-mo-instalador' && tieneInstaladorIns) return;
    if (!insIds.has(item.id)) {
      insList.push(item);
      insIds.add(item.id);
    }
  });

  const recIds = new Set(recList.map((r) => r.id));
  const tieneCapatazRec = recList.some(
    (r) => r.id === 'rec-capataz' || normalizarTexto(r.rubro).includes('capataz')
  );

  INITIAL_RECETAS.filter((r) => IDS_RECETAS_HIERRO_BASE.includes(r.id)).forEach((rec) => {
    if (rec.id === 'rec-capataz' && tieneCapatazRec) return;
    if (!recIds.has(rec.id)) {
      recList.push(rec);
      recIds.add(rec.id);
    }
  });

  recList.push(...recetasEstructuraQueFaltan(recList));

  // Los catálogos guardados antes no tienen el cemento que piden sus recetas
  if (!insIds.has('ins-1') && recList.some((r) => (r.insumos || []).some((c) => c.insumoId === 'ins-1'))) {
    insList.push(INITIAL_INSUMOS.find((i) => i.id === 'ins-1'));
  }

  return { insumos: insList, recetas: recList };
}

const MANUAL_PLACAS = [
  { titulo: '1. Tu empresa, con tu logo', texto: 'En Mi empresa subí tu logo y completá tus datos: nombre, representante, RUT, dirección, correo y teléfono. Se cargan una sola vez. Cada presupuesto sale personalizado con tu logo y tus datos, pronto para enviar a tu cliente.', imagen: guiaPaso1, alt: 'Página Mi empresa con el logo y los datos de la empresa' },
  { titulo: '2. Precios y rendimientos a tu medida', texto: 'Arrancás con precios y rendimientos recomendados, y todo se puede editar. En Insumos cargá los precios de tus proveedores. En Recetas ajustá los rendimientos a los de tu empresa o creá rubros nuevos completos, con sus materiales y su mano de obra.', imagen: guiaPaso2, alt: 'Precio de un material en Insumos y botones para editar o crear en Recetas' },
  { titulo: '3. Calculadora con referencias', texto: 'En Presupuesto, tocá “+ref” y cargá las medidas de cada parte con su nombre, por ejemplo “Muro norte”. La calculadora suma los m² y guarda las referencias, así podés revisarlas y corregirlas cuando quieras. También podés agregar, modificar o eliminar rubros.', imagen: guiaPaso3, alt: 'Calculadora de metrajes con tres muros y el total en m²' },
  { titulo: '4. Cronograma Gantt automático', texto: 'El Gantt se arma solo a partir de tu presupuesto. Cambiá las personas por día de cada tarea y la barra se ajusta. Podés dividirla en hasta 8 etapas, moverla de fecha y cambiar el orden de los rubros. Arriba ves cuántas personas de cada gremio hay por día, o los jornales por semana o por mes, y el tope de cada uno.', imagen: guiaPaso4, alt: 'Cronograma Gantt con personas por día, etapas y barras' },
  { titulo: '5. Impresión lista para tu cliente', texto: 'Tocá Imprimir y guardalo como PDF: un presupuesto claro, profesional y completo, con cantidad, precio unitario, subtotal y LLSS de cada rubro. Incluye los totales con IVA, el plazo de obra, la validez y la firma de tu representante.', imagen: guiaPaso5, alt: 'Presupuesto impreso con logo, cantidades, unitario, subtotal y LLSS' }
];

// ============================================================================
// UTILIDADES DE NÚMEROS, MONEDAS, COMPARACIÓN CANÓNICA, UNIFICACIÓN Y EXCEL
// ============================================================================
// Solo para el modo local (sin Firebase): las cuentas de la nube las valida Firebase Authentication.
const HASH_ADMIN = 'b26fac52c9160e0f10e2a563798970b1488fcf0c0de062bd6a9df74efa7f6514';

async function hashSeguro(texto) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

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

// Clave canónica segura: detecta duplicados exactos o con distinto orden de palabras
// respetando siempre medidas y espesores numéricos (ej: 12cm vs 18cm no se mezclan).
function claveCanonicaComparacion(str) {
  const tokens = tokenizarParaComparacion(str);
  if (!tokens.length) return normalizarTexto(str);
  return Array.from(new Set(tokens)).sort().join(' ');
}

// Lo que se compara de cada nombre se calcula una sola vez: el panel cruza todos contra todos
// cada vez que cambia el catálogo.
const DATOS_COMPARACION = new Map();
function datosParaComparar(texto) {
  let datos = DATOS_COMPARACION.get(texto);
  if (datos) return datos;
  const normal = normalizarTexto(texto);
  const tokens = tokenizarParaComparacion(texto);
  const limpio = normal.replace(/\s+/g, ' ');
  const pares = new Map();
  for (let i = 0; i < limpio.length - 1; i++) {
    const par = limpio.slice(i, i + 2);
    pares.set(par, (pares.get(par) || 0) + 1);
  }
  datos = {
    normal,
    clave: claveCanonicaComparacion(texto),
    palabras: new Set(tokens),
    numeros: tokens.filter((t) => /^\d+(\.\d+)?$/.test(t)).join('|'),
    pares,
    cantPares: Math.max(0, limpio.length - 1)
  };
  DATOS_COMPARACION.set(texto, datos);
  return datos;
}

function calcularSimilitudTextos(a, b) {
  const x = datosParaComparar(a);
  const y = datosParaComparar(b);
  if (!x.normal || !y.normal) return 0;
  if (x.normal === y.normal) return 1;
  if (x.clave === y.clave) return 0.98;

  const penalizacionNumeros = x.numeros && y.numeros && x.numeros !== y.numeros ? 0.22 : 0;
  let interTok = 0;
  x.palabras.forEach((t) => {
    if (y.palabras.has(t)) interTok += 1;
  });
  const jaccard = interTok / (x.palabras.size + y.palabras.size - interTok || 1);
  let interBi = 0;
  x.pares.forEach((cant, par) => {
    interBi += Math.min(cant, y.pares.get(par) || 0);
  });
  const dice = x.cantPares + y.cantPares > 0 ? (2 * interBi) / (x.cantPares + y.cantPares) : 0;

  return Math.max(0, Number((jaccard * 0.55 + dice * 0.45 - penalizacionNumeros).toFixed(3)));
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
  if (u === 'kg' || u === 'kilo' || u === 'kilos' || u.includes('kg')) return 'KG';
  if (u === 'm3' || u === 'm³' || u.includes('m3') || u.includes('m³')) return 'M3';
  if (u === 'm2' || u === 'm²' || u.includes('m2') || u.includes('m²')) return 'M2';
  if (u === 'ml' || u === 'm' || u.startsWith('metro')) return 'ML';
  return 'U';
}

function guiaMedidaPorUnidad(unidad) {
  const tipo = tipoDimensionUnidad(unidad);
  const uTxt = unidad || 'u';
  if (tipo === 'KG') {
    return {
      instruccion: `Unidad del rubro: ${uTxt} — Buscá el perfil metálico (hierro o galvanizado), ingresá Cantidad y Largo en metros (m). Calcula kg totales y cantidad de barras de 12 m / 6 m.`,
      medidaLabel: 'm'
    };
  }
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

  if (tipo === 'KG') {
    const pesoKgM = parseNumeroSeguro(fila.pesoKgM);
    return Number((cant * largo * pesoKgM).toFixed(2));
  }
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
        alto: '1',
        ...(tipo === 'KG' ? { perfilNombre: '', pesoKgM: '1' } : {})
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
        alto: '1',
        ...(tipo === 'KG' ? { perfilNombre: '', pesoKgM: '1' } : {})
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

function formatearTextoOracion(texto) {
  const limpio = String(texto || '').replace(/\s+/g, ' ').trim();
  if (!limpio) return '';

  // Separa prefijo numérico de rubro (ej: "01. ", "2. ", "12 - ")
  const matchPrefijo = limpio.match(/^(\d{1,2}\s*[.-]\s*)(.*)$/);
  const prefijo = matchPrefijo ? matchPrefijo[1] : '';
  const cuerpo = matchPrefijo ? matchPrefijo[2] : limpio;
  if (!cuerpo) return prefijo.trim();

  let res = cuerpo.toLowerCase();
  res = res.replace(/([a-záéíóúüñ])/i, (m) => m.toUpperCase());

  // Preserva siglas técnicas habituales de obra
  const siglas = [
    [/\bh°a°/gi, 'H°A°'],
    [/\bhºaº/gi, 'HºAº'],
    [/\bh\.a\./gi, 'H.A.'],
    [/\bp\.b\./gi, 'P.B.'],
    [/\bp\.a\./gi, 'P.A.'],
    [/\ba\/a\b/gi, 'A/A'],
    [/\bpvc\b/gi, 'PVC'],
    [/\bdvh\b/gi, 'DVH'],
    [/\bhcca\b/gi, 'HCCA'],
    [/\beps\b/gi, 'EPS'],
    [/\bpir\b/gi, 'PIR'],
    [/\bllss\b/gi, 'LLSS'],
    [/\biva\b/gi, 'IVA'],
    [/\bpcg\b/gi, 'PCG'],
    [/\b(ipn|upn|pgc|pgu|hea|heb)\b/gi, (m) => m.toUpperCase()],
    [/\b((?:pilares|vigas) (?:maciz|reticulad)[oa]s) ipe\b/gi, (m) => m.replace(/ipe$/i, 'IPE')],
    [/\bheb(\d+)/gi, 'HEB$1'],
    [/\bts\s*(\d+)/gi, 'TS $1'],
    [/\bwps\b/gi, 'WPS'],
    [/\bdsi\b/gi, 'DSI'],
    [/\bbtu\b/gi, 'BTU']
  ];
  siglas.forEach(([regex, rep]) => {
    res = res.replace(regex, rep);
  });

  return `${prefijo}${res}`;
}

function normalizarRubroPadre(nombre) {
  const limpio = String(nombre || '').trim();
  if (!limpio) return '';
  const norm = normalizarTexto(limpio);
  // Unifica todas las variantes del Rubro 01 (1. / 01., Implantación, Administración, Preliminares, Suelos)
  if (
    /^0?1\s*[.-]/.test(norm) &&
    (norm.includes('implant') ||
      norm.includes('prelimin') ||
      norm.includes('admin') ||
      norm.includes('movimiento de suelos'))
  ) {
    return '01. Implantación y trabajos preliminares';
  }
  const conCero = limpio.replace(/^(\d)\s*[.-]\s*/, '0$1. ');
  return formatearTextoOracion(conCero);
}

const RUBRO_MAMPOSTERIA = '03. Mampostería y cerramientos';
const RUBRO_SECO = '04. Construcción en seco';

// El rubro 04 juntaba albañilería, impermeabilizaciones y construcción en seco. Lo que todavía figura con
// ese nombre viejo queda en 04 si es yeso, durlock, cielorraso o poliuretano, y si no pasa a 03. Cualquier otro rubro,
// incluido el 04 nuevo elegido a mano, se respeta.
function reubicarRubro04(rubroPadre, nombre) {
  const rubro = normalizarTexto(rubroPadre || '');
  if (!/^0?4\s*[.-]/.test(rubro) || !/albanil|impermeab/.test(rubro)) return rubroPadre;
  const sub = normalizarTexto(nombre || '');
  const esSeco =
    /durlock|drywall|yeso|cielorraso|cielo raso|steel fram|placa cementicia|poliuretano|superboard|montante|solera/.test(sub) &&
    !/ladrillo|ticholo|bloque|\bblock|impermeab|membrana/.test(sub);
  return esSeco ? RUBRO_SECO : RUBRO_MAMPOSTERIA;
}

// El poliuretano proyectado estuvo un rato en 03 y alguna obra pudo guardarse así. Se corrige solo en la obra:
// el rubro que elija cada empresa se aplica después y sigue mandando.
function rubroDeSubrubroGuardado(rubroPadre, nombre) {
  const enMamposteria = normalizarTexto(rubroPadre || '') === normalizarTexto(RUBRO_MAMPOSTERIA);
  if (enMamposteria && /poliuretano proyect/.test(normalizarTexto(nombre || ''))) return RUBRO_SECO;
  return reubicarRubro04(rubroPadre, nombre);
}

// Junta las recetas por rubro, en el orden de los rubros. Dentro de cada uno se conserva el orden del catálogo.
function agruparRecetasPorRubro(recetas, filtro = '') {
  const palabras = normalizarTexto(filtro).split(/\s+/).filter(Boolean);
  const grupos = new Map();
  recetas.forEach((rec) => {
    const texto = normalizarTexto(`${rec.codigo} ${rec.rubro} ${rec.rubroPadre}`);
    if (!palabras.every((p) => texto.includes(p))) return;
    const nombre = rec.rubroPadre || 'Sin rubro';
    const clave = normalizarTexto(nombre);
    if (!grupos.has(clave)) grupos.set(clave, { clave, nombre, recetas: [] });
    grupos.get(clave).recetas.push(rec);
  });
  return Array.from(grupos.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
}

function inferirRubroPadre(receta) {
  if (receta?.rubroPadre && String(receta.rubroPadre).trim()) {
    return normalizarRubroPadre(reubicarRubro04(receta.rubroPadre, receta.rubro));
  }
  const txt = normalizarTexto(`${receta?.codigo || ''} ${receta?.rubro || ''}`);
  if (txt.includes('capataz') || txt.includes('admin') || txt.includes('prelimin') || txt.includes('excav') || txt.includes('suelo') || txt.includes('implant') || txt.includes('limpieza') || txt.includes('balasto'))
    return '01. Implantación y trabajos preliminares';
  if (txt.includes('platea') || txt.includes('patin') || txt.includes('viga') || txt.includes('pilar') || txt.includes('losa') || txt.includes('hormigon') || txt.includes('est-'))
    return '02. Cimentaciones y estructura HºAº';
  if (txt.includes('muro') || txt.includes('tabique') || txt.includes('ladrillo') || txt.includes('ticholo') || txt.includes('bloque') || txt.includes('mamp'))
    return RUBRO_MAMPOSTERIA;
  if (txt.includes('impermeab') || txt.includes('aisla') || txt.includes('membrana') || txt.includes('hidrof'))
    return RUBRO_MAMPOSTERIA;
  if (txt.includes('revoq') || txt.includes('azotado') || txt.includes('rev-'))
    return '05. Revoques';
  if (txt.includes('contrapiso') || txt.includes('carpeta'))
    return '06. Contrapisos y carpetas';
  if (txt.includes('piso') || txt.includes('porcelanato') || txt.includes('ceram') || txt.includes('revest') || txt.includes('zocalo'))
    return '07. Pisos y revestimientos';
  if (txt.includes('cielorraso') || txt.includes('yeso'))
    return '08. Cielorrasos';
  if (txt.includes('abertura') || txt.includes('puerta') || txt.includes('ventana') || txt.includes('carpint'))
    return '09. Carpinterías y aberturas';
  if (txt.includes('sanit') || txt.includes('agua') || txt.includes('desague') || txt.includes('termofus'))
    return '10. Instalación sanitaria';
  if (txt.includes('electr') || txt.includes('tablero') || txt.includes('cable') || txt.includes('puesto'))
    return '11. Instalación eléctrica';
  if (txt.includes('pint') || txt.includes('enduido'))
    return '12. Pintura';
  return '13. Equipamiento y exteriores';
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

// A: Albañilería | S: Sanitaria | E: Eléctrica | I: Instaladores
const GREMIOS_GANTT = ['A', 'S', 'E', 'I'];

// Carpintero, vidriero, marmolero y otras instalaciones: no son trabajo del albañil
function esTareaDeInstalador(rubroPadre = '', nombreSub = '') {
  return (
    /carpinter|abertura|instalacion/.test(normalizarTexto(rubroPadre)) ||
    /^(puerta|ventana|porton|abertura|mampara|vidrio|marmol|mesada|placard|aire acondicionado|calefaccion)/.test(normalizarTexto(nombreSub))
  );
}

function esInsumoManoDeObra(ins) {
  if (!ins) return false;
  if (typeof ins.esMoFijado === 'boolean') return ins.esMoFijado;
  const fam = normalizarTexto(ins.familia || '');
  const uni = normalizarTexto(ins.unidad || '');
  const cod = normalizarTexto(ins.codigo || '');
  const nom = normalizarTexto(ins.nombre || '');
  return (
    Boolean(ins.esPeonMatriz) ||
    Boolean(ins.esOficialMatriz) ||
    Boolean(ins.esHerreroMatriz) ||
    Boolean(ins.esInstaladorMatriz) ||
    Boolean(ins.esCapatazMatriz) ||
    fam.includes('mano de obra') ||
    nom.includes('mano de obra') ||
    nom.includes('oficial') ||
    nom.includes('peon') ||
    nom.includes('instalador') ||
    nom.includes('capataz') ||
    uni === 'hs' ||
    uni === 'h' ||
    uni === 'jornal' ||
    cod.startsWith('mo-')
  );
}

// Orden prioritario para listados de insumos:
// 0: Oficial | 1: Peón | 2: Instaladores / MO especializada | 3: Capataz | 10: Materiales
function prioridadOrdenInsumo(ins) {
  if (!esInsumoManoDeObra(ins)) return 10;
  const nom = normalizarTexto(ins?.nombre || '');
  if (ins?.esCapatazMatriz || nom.includes('capataz')) return 3;
  if (
    ins?.esInstaladorMatriz ||
    ins?.esHerreroMatriz ||
    nom.includes('instalador') ||
    nom.includes('herrero') ||
    nom.includes('sanitario') ||
    nom.includes('electricista') ||
    nom.includes('pintor') ||
    nom.includes('yesero')
  ) {
    return 2;
  }
  if (ins?.esPeonMatriz || nom.includes('peon') || nom.includes('ayudante')) return 1;
  if (ins?.esOficialMatriz || nom.includes('oficial')) return 0;
  return 2;
}

// La mano de obra que se llama "hs ..." u "Hora ..." ya tiene el precio por hora: la unidad es hs aunque diga otra cosa.
function unidadDeInsumo(ins) {
  const porHora = /^(hs?|horas?)\b/.test(normalizarTexto(ins?.nombre || '').trim());
  return porHora && normalizarTexto(ins.unidad) !== 'jornal' && esInsumoManoDeObra(ins) ? 'hs' : ins.unidad;
}

// Renglones de una receta en pantalla: la mano de obra siempre primero; los materiales conservan su orden.
function ordenarComponentesReceta(componentes, insumos) {
  const porId = new Map(insumos.map((i) => [i.id, i]));
  const orden = (c) => (c.tipo === 'MO' ? prioridadOrdenInsumo(porId.get(c.insumoId)) : 10);
  return [...componentes].sort((a, b) => orden(a) - orden(b));
}

function inferirFamiliaDesdeNombreMaterial(nombre) {
  const t = normalizarTexto(nombre);
  if (t.includes('jornal') || t.includes('peon') || t.includes('oficial') || t.includes('mano de obra')) return 'Mano de Obra';
  if (t.includes('hierro') || t.includes('acero') || t.includes('malla') || t.includes('alambre') || t.includes('clavo')) return 'Aceros';
  if (t.includes('arena') || t.includes('pedregullo') || t.includes('balasto') || t.includes('piedra') || t.includes('tosca')) return 'Áridos';
  if (t.includes('cemento') || t.includes('portland') || t.includes('hormigon') || t.includes('cal ')) return 'Hormigones';
  if (t.includes('ladrillo') || t.includes('ticholo') || t.includes('bloque')) return 'Mampostería';
  if (t.includes('yeso') || t.includes('placa') || t.includes('montante') || t.includes('solera') || t.includes('durlock')) return 'Yesería';
  if (t.includes('cano') || t.includes('pvc') || t.includes('termofus') || t.includes('sanit') || t.includes('grif') || t.includes('inodoro')) return 'Sanitaria';
  if (t.includes('cable') || t.includes('corrugado') || t.includes('termica') || t.includes('disyuntor') || t.includes('electr') || t.includes('toma')) return 'Eléctrica';
  if (t.includes('pintura') || t.includes('latex') || t.includes('enduido') || t.includes('esmalte') || t.includes('fijador')) return 'Pintura';
  if (t.includes('hidrofugo') || t.includes('membrana') || t.includes('asfalto') || t.includes('film') || t.includes('eps') || t.includes('lana')) return 'Aislaciones';
  if (t.includes('porcelanato') || t.includes('ceramica') || t.includes('piso') || t.includes('adhesivo') || t.includes('pastina')) return 'Terminaciones';
  return 'Materiales';
}

function inferirUnidadDesdeNombreMaterial(nombre) {
  const t = normalizarTexto(nombre);
  if (t.includes('jornal')) return 'jornal';
  if (t.includes('m3') || t.includes('m³') || t.includes('arena') || t.includes('pedregullo') || t.includes('balasto') || t.includes('hormigon')) return 'm³';
  if (t.includes('m2') || t.includes('m²') || t.includes('porcelanato') || t.includes('ceramica') || t.includes('membrana')) return 'm²';
  if (t.includes('bolsa') || t.includes('25kg') || t.includes('25 kg') || t.includes('50kg') || t.includes('cemento') || t.includes('cal ')) return 'bolsa';
  if (t.includes('kg') || t.includes('alambre') || t.includes('clavo')) return 'kg';
  if (t.includes('lt') || t.includes('litro') || t.includes('pintura') || t.includes('hidrofugo')) return 'lt';
  if (t.includes('ml') || t.includes('metro') || t.includes('cano') || t.includes('cable')) return 'ml';
  if (t.includes('barra') || t.includes('hierro')) return 'barra';
  return 'u';
}

// ============================================================================
// TEMÁTICAS DE MATERIALES
// ============================================================================
const TEMATICAS_MATERIALES = [
  { id: 'mano-de-obra', nombre: 'Mano de obra' },
  { id: 'hierros', nombre: 'Hierros' },
  { id: 'humedos', nombre: 'Húmedos (cemento, cal, morteros)' },
  { id: 'aridos', nombre: 'Áridos (arena, piedra, balasto)' },
  { id: 'ladrillos', nombre: 'Ladrillos y bloques' },
  { id: 'secos', nombre: 'Secos (yeso, durlock, cielorraso)' },
  { id: 'aislaciones', nombre: 'Aislaciones e impermeabilización' },
  { id: 'techos', nombre: 'Techos y zinguería' },
  { id: 'maderas', nombre: 'Maderas' },
  { id: 'ferreteria', nombre: 'Ferretería' },
  { id: 'sanitaria', nombre: 'Sanitaria' },
  { id: 'electrica', nombre: 'Eléctrica' },
  { id: 'pisos', nombre: 'Pisos y revestimientos' },
  { id: 'pinturas', nombre: 'Pinturas' },
  { id: 'aberturas', nombre: 'Aberturas y vidrios' },
  { id: 'equipos', nombre: 'Aire, calefacción, incendio y ascensores' },
  { id: 'alquileres', nombre: 'Andamios, volquetas y alquileres' },
  { id: 'otros', nombre: 'Otros materiales' }
];
const TEMATICA_POR_ID = new Map(TEMATICAS_MATERIALES.map((t, orden) => [t.id, { ...t, orden }]));

// Nombres cuya primera palabra engaña ("caño estructural" es hierro, no sanitaria). Se miran antes que el resto.
const TEMATICAS_EXCEPCIONES = [
  ['hierros', /^(cano|tubo|chapa|barra|perfil|malla)s?\b.*\b(estructural|hierro|negr[ao]|cuadrado|rectangular|electrosoldada|sima)\b/],
  ['secos', /^(perfil|perfileria|tornillo|cinta|masilla|placa|cielorraso|cielo ?raso)s?\b.*\b(yeso|durlock|drywall|montante|solera|omega|cementicia|pvc)\b/],
  ['sanitaria', /^(adhesivo|pegamento|cemento|cinta|soldadura|llave|grifo|canilla|bomba)s?\b.*\b(pvc|teflon|sanitari[ao]|paso|agua|desague|presurizadora)\b/],
  ['equipos', /\b(cano|caneria|bomba|equipo|puerta|detector|rociador|manguera)s?\b.*\b(gas|incendio|bomberos?|cortafuego|aire acondicionado|calefaccion|refrigeracion)\b/],
  ['electrica', /^(cano|tubo|cinta|llave|caja|bandeja)s?\b.*\b(electric[ao]s?|corrugad[ao]|aisladora|luz|luces|termica|termomagnetica|diferencial|portacables?)\b/],
  ['aislaciones', /^(pintura|imprimacion|emulsion|manto|cinta|panel|placa|plancha|espuma)s?\b.*\b(asfaltic[ao]|plast|eps|xps|isopor|poliuretano|poliestireno|lana de)\b/],
  ['pinturas', /^(cinta|papel)s?\b.*\b(pintor|enmascarar|lija)\b/],
  ['maderas', /^(tablero|placa|panel|puntal|chapa)s?\b.*\b(osb|fenolic[ao]|mdf|melamina|multilaminad[ao]|madera|pino|eucalipt(o|us)|compensado)\b/]
];

// Se busca primero al comienzo del nombre, que dice qué es ("Bloque de hormigón"), y después en el resto.
const TEMATICAS_PALABRAS = [
  ['alquileres', 'alquiler|volqueta|contenedor|andamio|puntal|flete|traslado|grua|retro(excavadora)?|excavadora|minicargador|bobcat|compactador|bano quimico|cerco de obra|valla'],
  ['equipos', 'aire acondicionado|split|calefaccion|radiador|losa radiante|piso radiante|estufa|caldera|ascensor|montacarga|extintor|incendio|sprinkler|hidrante|garrafa|extractor'],
  ['ferreteria', 'clavo|tornillo|tirafondo|taco|bulon|tuerca|arandela|remache|bisagra|cerradura|cerrojo|herraje|tirador|manija|picaporte|pomela|pasador|candado|electrodo|soldadura|disco|mecha|broca|fijacion|silicona|grampa|abrazadera|varilla roscada|escuadra|gancho|cadena|cuerda|piola|anclaje|guante|barral|espuma'],
  ['secos', 'yeso|durlock|drywall|montante|solera|cielo ?raso|cementicia|buna|cantonera|omega'],
  ['aislaciones', 'aislacion|aislante|membrana|asfalt(o|ic[ao])|impermeabilizacion|poliestireno|espumaplast|isopor|eps|xps|poliuretano|lana de (vidrio|roca)|polietileno|film|nylon|naylon|geotextil|barrera de vapor'],
  ['pinturas', 'pintura|latex|enduido|esmalte|fijador|barniz|antioxido|convertidor|aguarras|thinner|diluyente|rodillo|pincel|lija|imprimacion|entonador|lasur|impregnante'],
  ['humedos', 'cemento|portland|cal|hormigon|micro ?hormigon|mortero|mezcla|hidrofugo|adhesivo|pegamento|pastina|revoque|revestimiento plastico|aditivo|acelerante|plastificante|curador|grout|monocapa|articor'],
  ['aridos', 'arido|arena|pedregullo|gravilla|grava|canto rodado|balasto|tosca|piedra partida|piedra|cascote|granza|tierra|relleno|leca|arcilla expandida'],
  ['ladrillos', 'ladrillo|ladrillon|ticholo|bloque|block|air ?block|hcca|rejillon|bovedilla|vigueta|mamposteria|tejuela|dintel|prefabricad[ao]|premoldead[ao]'],
  ['techos', 'chapa|isopanel|panel sandwich|teja|cumbrera|canalon|zingueria|babeta|cenefa|policarbonato|quincha|paja|techo|cubierta'],
  ['maderas', 'madera|pino|eucalipt(o|us)|tirante|tirantillo|alfajia|tabla|tablon|liston|osb|fenolico|mdf|melamina|compensado|multilaminado|deck|encofrado'],
  ['aberturas', 'puerta|ventana|porton|abertura|mampara|vidrio|dvh|premarco|marco|persiana|cortina|celosia|espejo|claraboya|postigon|mosquitero|baranda|reja'],
  ['electrica', 'electric[ao]|cable|conductor|corrugado|disyuntor|llave termica|termica|termomagnetic[ao]|diferencial|tomacorriente|toma|interruptor|luminaria|lampara|led|portalampara|foco|spot|aplique|plafon|jabalina|puesta a tierra|tablero|portacable|coaxial|utp|telefon(o|ia|ico)|timbre|portero|camara de seguridad'],
  ['sanitaria', 'sanitari[ao]|termofusion|pvc|cano|caneria|desague|inodoro|bidet|lavatorio|lavamanos|griferia|grifo|canilla|ducha|duchero|banera|bacha|pileta|sifon|sopapa|cisterna|mochila|llave de paso|valvula|rejilla|codo|te|tee|cupla|union|niple|curva|ramal|reduccion|buje|teflon|tanque|flotador|camara de inspeccion|camara septica|interceptor|polipropileno|ppl?|bomba|calefon|termotanque|manguera|receptaculo|colilla|tapa'],
  ['pisos', 'porcelanato|ceramic[ao]|piso|baldosa|monolitic[ao]|azulejo|revestimiento|zocalo|parquet|flotante|vinilic[ao]|alfombra|moquete|marmol|granito|mesada|travertino|laja|adoquin|venecita|mosaico|escalon|umbral|antepecho|pavimento'],
  ['hierros', 'hierro|acero|adn|varilla|malla|alambre|estribo|perfil|perfileria|ipn|ipe|upn|pni|pnu|heb|hea|pgc|pgu|planchuela|angulo|tubular|metalic[ao]|galvanizad[ao]|fleje']
].map(([id, palabras]) => [id, new RegExp(`^(?:${palabras})(?:e?s)?(?![a-z])`), new RegExp(`(?<![a-z])(?:${palabras})(?:e?s)?(?![a-z])`)]);

const TEMATICA_POR_FAMILIA = {
  aceros: 'hierros', 'perfiles metalicos': 'hierros', hormigones: 'humedos', revoques: 'humedos', aridos: 'aridos',
  mamposteria: 'ladrillos', yeseria: 'secos', aislaciones: 'aislaciones', sanitaria: 'sanitaria', electrica: 'electrica',
  pintura: 'pinturas', terminaciones: 'pisos'
};

function tematicaAutomatica(ins) {
  const nombre = normalizarTexto(ins?.nombre).replace(/[^a-z0-9]+/g, ' ').trim();
  const regla =
    TEMATICAS_EXCEPCIONES.find(([, re]) => re.test(nombre)) ||
    TEMATICAS_PALABRAS.find(([, alComienzo]) => alComienzo.test(nombre)) ||
    TEMATICAS_PALABRAS.find(([, , enElResto]) => enElResto.test(nombre));
  return regla?.[0] || TEMATICA_POR_FAMILIA[normalizarTexto(ins?.familia)] || 'otros';
}

// La temática elegida a mano por el administrador manda sobre la que sale del nombre.
function tematicaDeMaterial(ins) {
  if (esInsumoPerfil(ins?.id)) return 'hierros';
  if (esInsumoManoDeObra(ins)) return 'mano-de-obra';
  return TEMATICA_POR_ID.has(ins?.tematica) ? ins.tematica : tematicaAutomatica(ins);
}

// Dentro de cada temática van por orden alfabético; la mano de obra conserva el suyo y los perfiles van al final de Hierros.
function agruparMaterialesPorTematica(lista) {
  const grupos = new Map();
  lista.forEach((ins) => {
    const id = tematicaDeMaterial(ins);
    if (!grupos.has(id)) grupos.set(id, { ...TEMATICA_POR_ID.get(id), materiales: [] });
    grupos.get(id).materiales.push(ins);
  });
  return Array.from(grupos.values())
    .sort((a, b) => a.orden - b.orden)
    .map((g) => ({
      ...g,
      materiales: g.materiales.sort((a, b) => {
        if (g.id === 'mano-de-obra') return prioridadOrdenInsumo(a) - prioridadOrdenInsumo(b);
        const perfiles = esInsumoPerfil(a.id) + esInsumoPerfil(b.id);
        if (perfiles === 2) return 0;
        if (perfiles === 1) return esInsumoPerfil(a.id) ? 1 : -1;
        return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { numeric: true });
      })
    }));
}

// ============================================================================
// UNIFICACIÓN DE MATERIALES Y SUB-RUBROS EN CATÁLOGO MAESTRO (CERO PÉRDIDA)
// ============================================================================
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
    if (!oficial) {
      return {
        ...sr,
        nombre: formatearTextoOracion(sr.nombre),
        rubroPadre: normalizarRubroPadre(sr.rubroPadre)
      };
    }
    return {
      ...sr,
      recetaId: oficial.id,
      codigo: oficial.codigo || sr.codigo,
      nombre: formatearTextoOracion(oficial.rubro || sr.nombre),
      rubroPadre: normalizarRubroPadre(inferirRubroPadre(oficial) || sr.rubroPadre),
      unidad: oficial.unidad || sr.unidad
    };
  });

  return unificarSubrubrosDuplicados(remapeados).lista;
}

// ============================================================================
// MOTOR DE MATRIZ EXCEL (rendimientos + materiales.xlsx)
// A: Rubro | B: Detalle | C: Sub-rubro | D: Unidad | E: Jornal Peón | F: Jornal Oficial | G+: Materiales
// Fila 2: Precios de jornales y materiales · Cruces: cantidades de insumo por unidad de rubro
// ============================================================================
function parsearMatrizExcelRendimientosMateriales(filas2D, factorADolar = 1) {
  if (!Array.isArray(filas2D) || filas2D.length < 3) {
    throw new Error('La planilla debe tener al menos Fila 1 (encabezados), Fila 2 (precios) y Fila 3+ (rubros).');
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

  // Columna E (índice 4): Mano de Obra Peón (cargado en horas; el sistema calcula jornales de 8 hs para Gantt/Capataz)
  const nombrePeon = String(filaHeaders[4] || '').trim() || 'Hora Mano de Obra - Peón';
  const precioPeonUsd = Number((parseNumeroSeguro(filaPrecios[4]) / divisor).toFixed(4));
  const idPeon = 'ins-mo-peon';
  insumosMatriz.push({
    id: idPeon,
    codigo: 'MO-PEON',
    familia: 'Mano de Obra',
    nombre: nombrePeon,
    unidad: 'hs',
    precio: precioPeonUsd > 0 ? precioPeonUsd : 9.8,
    esPeonMatriz: true,
    ordenMatriz: 0,
    actualizado: HOY_ISO,
    scope: 'GLOBAL'
  });
  colToInsumoId.set(4, idPeon);

  // Columna F (índice 5): Mano de Obra Oficial (cargado en horas; el sistema calcula jornales de 8 hs para Gantt/Capataz)
  const nombreOficial = String(filaHeaders[5] || '').trim() || 'Hora Mano de Obra - Oficial';
  const precioOficialUsd = Number((parseNumeroSeguro(filaPrecios[5]) / divisor).toFixed(4));
  const idOficial = 'ins-mo-oficial';
  insumosMatriz.push({
    id: idOficial,
    codigo: 'MO-OFIC',
    familia: 'Mano de Obra',
    nombre: nombreOficial,
    unidad: 'hs',
    precio: precioOficialUsd > 0 ? precioOficialUsd : 14.0,
    esOficialMatriz: true,
    ordenMatriz: 1,
    actualizado: HOY_ISO,
    scope: 'GLOBAL'
  });
  colToInsumoId.set(5, idOficial);

  // Columnas G en adelante (índice 6+): Materiales (unificando automáticamente columnas repetidas)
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
      existente.idsAnteriores = Array.from(
        new Set([...(existente.idsAnteriores || []), idColOriginal])
      );
      if (normalizarTexto(existente.nombre) !== normalizarTexto(nombreMat)) {
        existente.nombresAnteriores = Array.from(
          new Set([...(existente.nombresAnteriores || []), nombreMat])
        );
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

  // Filas 3 en adelante: A=Rubro | B=Detalle | C=Sub rubro | D=Unidad | E=Peón | F=Oficial | G+=Materiales
  const recetasMatriz = [];
  const claveRecToReceta = new Map();
  let rubrosUnificados = 0;
  let ultimoRubroA = '01. General';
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
      ultimoRubroA = normalizarRubroPadre(colA);
      if (!colB) ultimoDetalleB = '';
    }
    if (colB) {
      ultimoDetalleB = colB;
    }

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
          horasTotales += cant;
        }
      }
    });

    if (!colC && !colD && acumInsumosFila.size === 0) continue;

    contadorFilasValidas += 1;
    const idFilaOriginal = `rec-mat-${contadorFilasValidas}`;
    const codigoOriginal = `R-${String(contadorFilasValidas).padStart(3, '0')}`;
    const unidadFinal = colD || 'u';
    const detalleGuardar = colC ? (colB || ultimoDetalleB) : '';

    const claveSub = `${claveCanonicaComparacion(nombreSubrubro)}__${normalizarTexto(unidadFinal)}`;
    if (claveRecToReceta.has(claveSub)) {
      const existente = claveRecToReceta.get(claveSub);
      existente.idsAnteriores = Array.from(
        new Set([...(existente.idsAnteriores || []), idFilaOriginal])
      );
      existente.codigosAnteriores = Array.from(
        new Set([...(existente.codigosAnteriores || []), codigoOriginal])
      );
      if (normalizarTexto(existente.rubro) !== normalizarTexto(nombreSubrubro)) {
        existente.nombresAnteriores = Array.from(
          new Set([...(existente.nombresAnteriores || []), nombreSubrubro])
        );
      }

      const mapaExistente = new Map(
        (existente.insumos || []).map((c) => [c.insumoId, Number(c.cantidad) || 0])
      );
      acumInsumosFila.forEach((cant, insId) => {
        if (!mapaExistente.has(insId) || mapaExistente.get(insId) <= 0) {
          mapaExistente.set(insId, cant);
        }
      });
      existente.insumos = Array.from(mapaExistente.entries()).map(([insumoId, cantidad]) => ({
        insumoId,
        cantidad
      }));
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
  const peon =
    insumos.find((i) => i.esPeonMatriz || i.id === 'ins-mo-peon') ||
    insumos.find((i) => normalizarTexto(i.nombre).includes('peon')) ||
    { id: 'ins-mo-peon', nombre: 'Hora Mano de Obra - Peón', precio: 9.8 };

  const oficial =
    insumos.find((i) => i.esOficialMatriz || i.id === 'ins-mo-oficial') ||
    insumos.find((i) => normalizarTexto(i.nombre).includes('oficial')) ||
    { id: 'ins-mo-oficial', nombre: 'Hora Mano de Obra - Oficial', precio: 14.0 };

  const materialesCols = [...insumos]
    .filter((i) => i.id !== peon.id && i.id !== oficial.id)
    .sort((a, b) => (a.ordenMatriz ?? 999999) - (b.ordenMatriz ?? 999999));

  const fila1 = [
    'Rubro',
    'Detalle',
    'Sub rubro',
    'Unidad',
    peon.nombre || 'Jornal Peón',
    oficial.nombre || 'Jornal Oficial',
    ...materialesCols.map((m) => m.nombre)
  ];

  const fila2 = [
    `PRECIOS (${sufijoMoneda})`,
    '',
    '',
    '',
    Number(((Number(peon.precio) || 0) * factorMonedaExport).toFixed(2)),
    Number(((Number(oficial.precio) || 0) * factorMonedaExport).toFixed(2)),
    ...materialesCols.map((m) => Number(((Number(m.precio) || 0) * factorMonedaExport).toFixed(2)))
  ];

  const recetasOrdenadas = [...recetas].sort(
    (a, b) => (a.ordenMatriz ?? 999999) - (b.ordenMatriz ?? 999999)
  );

  const filasDatos = recetasOrdenadas.map((rec) => {
    const mapaComps = new Map((rec.insumos || []).map((c) => [c.insumoId, Number(c.cantidad) || 0]));
    return [
      rec.rubroPadre || '',
      rec.detalle || '',
      rec.rubro || '',
      rec.unidad || 'u',
      mapaComps.get(peon.id) || '',
      mapaComps.get(oficial.id) || '',
      ...materialesCols.map((m) => mapaComps.get(m.id) || '')
    ];
  });

  const aoa = [fila1, fila2, ...filasDatos];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rendimientos_Materiales');
  XLSX.writeFile(wb, `rendimientos_materiales_${sufijoMoneda}_${HOY_ISO}.xlsx`);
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
function DecimalTextInput({ value, onValueChange, className = '', placeholder = '', title = '', decimals = null }) {
  const formatearVal = (v) => {
    if (v === undefined || v === null || v === '') return '';
    if (decimals !== null) {
      return parseNumeroSeguro(v).toFixed(decimals);
    }
    return String(v);
  };

  const [texto, setTexto] = useState(() => formatearVal(value));
  const editandoRef = useRef(false);

  useEffect(() => {
    if (!editandoRef.current) {
      setTexto(formatearVal(value));
    }
  }, [value, decimals]);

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
        const formateado = decimals !== null ? num.toFixed(decimals) : String(num);
        setTexto(formateado);
        onValueChange(num, formateado);
      }}
      className={className}
    />
  );
}

// ============================================================================
// NOMBRES PROPIOS DE CADA EMPRESA
// Si una empresa cambia el título o el rubro de algo del catálogo, el cambio se guarda en su perfil:
// lo ve al instante en todas sus obras y el catálogo común queda igual para las demás.
// ============================================================================
function aplicarNombresPropios(lista = [], propios = {}) {
  if (!Object.keys(propios).length) return lista;
  return lista.map((item) => {
    const cambio =
      propios[item.id] ||
      (Array.isArray(item.idsAnteriores) ? item.idsAnteriores : []).map((id) => propios[id]).find(Boolean);
    if (!cambio) return item;
    const campoNombre = item.rubro !== undefined ? 'rubro' : 'nombre';
    const nuevo = { ...item };
    if (cambio.nombre && cambio.nombre !== item[campoNombre]) {
      nuevo[campoNombre] = cambio.nombre;
      // El nombre oficial queda como alias para no perder el vínculo de las obras guardadas
      nuevo.nombresAnteriores = Array.from(new Set([...(item.nombresAnteriores || []), item[campoNombre]]));
    }
    if (cambio.rubroPadre) nuevo.rubroPadre = reubicarRubro04(cambio.rubroPadre, nuevo[campoNombre]);
    return nuevo;
  });
}

// ============================================================================
// PRECIOS FIJADOS POR OBRA Y CÁLCULO COMPARTIDO
// Cada obra guarda una copia de los precios y rendimientos que usa (preciosFijados).
// La obra abierta, el monto de la lista y el PDF del administrador usan estas mismas funciones.
// ============================================================================
function extraerSubrubrosDeObraGuardada(obra) {
  if (Array.isArray(obra?.subrubrosObra)) {
    return obra.subrubrosObra.map((sr) =>
      sr ? { ...sr, rubroPadre: rubroDeSubrubroGuardado(sr.rubroPadre, sr.nombre) } : sr
    );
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
          rubroPadre: reubicarRubro04(sr.rubroPadre || nombrePadre, sr.nombre),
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
}

function factoresDeConfig(config) {
  const pctRendimiento = parseNumeroSeguro(config.rendimientoMoPct);
  return {
    factorRendimientoMO: pctRendimiento > 0 ? 100 / pctRendimiento : 1,
    factorDesperdicioMat: 1 + parseNumeroSeguro(config.desperdicioMatPct) / 100,
    factorBeneficio:
      1 + (parseNumeroSeguro(config.beneficioPct) + parseNumeroSeguro(config.gastosGeneralesPct)) / 100,
    factorLLSS: parseNumeroSeguro(config.llssPct) / 100
  };
}

function construirInsumosEfectivos({
  insumosMaestros,
  customInsumosExtra,
  customInsumoPrices = {},
  ownerId,
  isAdminSession = false,
  preciosFijados = null
}) {
  const globales = (insumosMaestros || []).filter(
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
    const oficial =
      globalesPorId.get(ins.id) ||
      globales.find((g) => Array.isArray(g.idsAnteriores) && g.idsAnteriores.includes(ins.id)) ||
      buscarGlobalPorAlias(ins.nombre);
    if (oficial) {
      mapa.set(oficial.id, { ...ins, ...oficial, nombre: oficial.nombre });
    } else {
      mapa.set(ins.id, ins);
    }
  });

  // Garantizar siempre disponibles Jornal Instalador y Jornal Capataz aunque la matriz Excel no los trajera
  const tieneInstalador = Array.from(mapa.values()).some(
    (i) => i.id === 'ins-mo-instalador' || i.esInstaladorMatriz || normalizarTexto(i.nombre).includes('instalador')
  );
  if (!tieneInstalador) {
    mapa.set('ins-mo-instalador', {
      id: 'ins-mo-instalador',
      codigo: 'MO-INST',
      familia: 'Mano de Obra',
      nombre: 'Jornal Instalador (Vidriero / Marmolero / Carpintero)',
      unidad: 'jornal',
      precio: 145.0,
      esInstaladorMatriz: true,
      ordenMatriz: 2,
      vigenciaDias: 60,
      actualizado: HOY_ISO,
      scope: 'GLOBAL'
    });
  }

  const tieneCapataz = Array.from(mapa.values()).some(
    (i) => i.id === 'ins-mo-capataz' || i.esCapatazMatriz || normalizarTexto(i.nombre).includes('capataz')
  );
  if (!tieneCapataz) {
    mapa.set('ins-mo-capataz', {
      id: 'ins-mo-capataz',
      codigo: 'MO-CAP',
      familia: 'Mano de Obra',
      nombre: 'Jornal Capataz de Obra',
      unidad: 'jornal',
      precio: 155.0,
      esCapatazMatriz: true,
      ordenMatriz: 3,
      vigenciaDias: 60,
      actualizado: HOY_ISO,
      scope: 'GLOBAL'
    });
  }

  // Garantizar siempre disponibles Oficial Herrero y consumibles/aceros para Vigas y Pilares de Hierro
  const insumosHierroGarantizados = [
    { id: 'ins-mo-herrero', codigo: 'MO-HERR', familia: 'Mano de Obra', nombre: 'Hora Mano de Obra - Oficial Herrero', unidad: 'hs', precio: 17.5, esHerreroMatriz: true, ordenMatriz: 4, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
    { id: 'ins-acero-estructural', codigo: 'MAT-ACERO', familia: 'Aceros', nombre: 'Acero estructural / Perfiles de hierro (kg)', unidad: 'kg', precio: 2.35, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
    { id: 'ins-acero-galvanizado', codigo: 'MAT-GALV', familia: 'Aceros', nombre: 'Perfiles de acero galvanizado C / PGC (kg)', unidad: 'kg', precio: 2.85, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
    { id: 'ins-electrodos', codigo: 'MAT-ELEC', familia: 'Aceros', nombre: 'Electrodos soldadura E6013 / E7018 (kg)', unidad: 'kg', precio: 6.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
    { id: 'ins-discos-corte', codigo: 'MAT-DISC', familia: 'Aceros', nombre: 'Discos de corte y desbaste para hierro (u)', unidad: 'u', precio: 2.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
    { id: 'ins-antioxido', codigo: 'MAT-ANTI', familia: 'Pintura', nombre: 'Pintura antióxido / fondo convertidor (lt)', unidad: 'lt', precio: 14.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' }
  ];
  insumosHierroGarantizados.forEach((itemGar) => {
    if (!mapa.has(itemGar.id)) {
      mapa.set(itemGar.id, itemGar);
    }
  });

  const lista = Array.from(mapa.values()).map((ins) => {
    const esMatrizHoras =
      Boolean(ins.esPeonMatriz) ||
      Boolean(ins.esOficialMatriz) ||
      Boolean(ins.esHerreroMatriz) ||
      ins.id === 'ins-mo-peon' ||
      ins.id === 'ins-mo-oficial' ||
      ins.id === 'ins-mo-herrero';
    return {
      ...ins,
      unidad: esMatrizHoras ? 'hs' : unidadDeInsumo(ins),
      precioEfectivo:
        customInsumoPrices[ins.id] !== undefined ? Number(customInsumoPrices[ins.id]) : Number(ins.precio) || 0
    };
  });

  // Los insumos fijados en la obra mandan sobre el catálogo: precio, unidad y tipo no cambian solos.
  const fijados = preciosFijados?.insumos || [];
  if (!fijados.length) return agregarPerfiles(lista, customInsumoPrices, preciosFijados);
  const porId = new Map(lista.map((i) => [i.id, i]));
  fijados.forEach((f) => {
    const actual = porId.get(f.id);
    porId.set(f.id, {
      ...f,
      ...(actual || {}),
      unidad: unidadDeInsumo({ ...f, esMoFijado: f.esMO }),
      precio: f.precio,
      esMoFijado: f.esMO,
      precioEfectivo:
        customInsumoPrices[f.id] !== undefined ? Number(customInsumoPrices[f.id]) : Number(f.precio) || 0
    });
  });
  return agregarPerfiles(Array.from(porId.values()), customInsumoPrices, preciosFijados);
}

function construirRecetasEfectivas({
  recetasMaestras,
  customRecetasExtra,
  ownerId,
  isAdminSession = false,
  preciosFijados = null
}) {
  const globales = (recetasMaestras || []).filter(
    (r) => !r.scope || r.scope === 'GLOBAL' || r.ownerId === ownerId || isAdminSession
  );
  const locales = (customRecetasExtra || []).filter(
    (r) => !r.ownerId || r.ownerId === ownerId || isAdminSession
  );
  const mapa = new Map();
  [...globales, ...locales].forEach((rec) => {
    mapa.set(rec.id, {
      ...rec,
      rubro: formatearTextoOracion(rec.rubro),
      rubroPadre: inferirRubroPadre(rec)
    });
  });

  if (!mapa.has('rec-capataz')) {
    mapa.set('rec-capataz', {
      id: 'rec-capataz',
      codigo: 'ADM-01',
      rubroPadre: '01. Implantación y trabajos preliminares',
      rubro: 'Capataz de obra (1 jornal por día de trabajo)',
      unidad: 'jornal',
      rendimientoHs: 8,
      scope: 'GLOBAL',
      insumos: [{ insumoId: 'ins-mo-capataz', cantidad: 1 }]
    });
  }

  // Garantizar rubros completos de Pilares de Hierro, Vigas de Hierro y Perfiles Galvanizados
  const recetasHierroGarantizadas = INITIAL_RECETAS.filter((r) =>
    esEstructuraAnterior(r.id)
  );
  [...recetasHierroGarantizadas, ...recetasEstructuraQueFaltan([...mapa.values()])].forEach((recGar) => {
    if (!mapa.has(recGar.id)) {
      mapa.set(recGar.id, {
        ...recGar,
        rubro: formatearTextoOracion(recGar.rubro),
        rubroPadre: inferirRubroPadre(recGar)
      });
    }
  });

  // La receta fijada en la obra manda sobre el catálogo, salvo que la empresa la haya editado en esta obra.
  const idsLocales = new Set(locales.map((r) => r.id));
  (preciosFijados?.recetas || []).forEach((f) => {
    if (idsLocales.has(f.id)) return;
    const actual = mapa.get(f.id);
    mapa.set(f.id, {
      scope: 'GLOBAL',
      ...f,
      ...(actual || {}),
      rubroPadre: inferirRubroPadre(actual || f),
      unidad: f.unidad,
      rendimientoHs: f.rendimientoHs,
      precioBaseMat: f.precioBaseMat,
      insumos: f.insumos
    });
  });

  return Array.from(mapa.values());
}

function crearDesgloseReceta({
  insumosEfectivos,
  recetaOverrides = {},
  factorDesperdicioMat,
  factorRendimientoMO,
  factorBeneficio
}) {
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
        const esMO = esInsumoManoDeObra(ins);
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
        : 0;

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
}

function precioUnitarioUsdDeSubrubro(sr, { recMap, desgloseReceta }) {
  if (sr.precioManualUsd !== undefined && sr.precioManualUsd !== null) {
    return Number(sr.precioManualUsd) || 0;
  }
  const rec = recetaDeSubrubro(sr.recetaId ? recMap.get(sr.recetaId) : null, sr);
  if (rec) {
    return desgloseReceta(rec).unitarioConBeneficio;
  }
  return Number(sr.precioUnitario) || 0;
}

function metricasDeSubrubro(sr, ctx) {
  const { recMap, desgloseReceta, factorBeneficio, factorLLSS } = ctx;
  const cant = parseNumeroSeguro(sr.cantidad);
  const pUnitUsd = precioUnitarioUsdDeSubrubro(sr, ctx);
  const subUsd = cant * pUnitUsd;

  const rec = recetaDeSubrubro(sr.recetaId ? recMap.get(sr.recetaId) : null, sr);
  const desglose = desgloseReceta(rec);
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
    matUsd = directoLinea * (1 - (sr.moPct ?? 0.4));
    moUsd = directoLinea * (sr.moPct ?? 0.4);
    horasMO = moUsd / 14;
  }

  const llssUsd = moUsd * factorLLSS;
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
}

function totalizarSubrubros(subrubros, ctx, config) {
  const { factorLLSS } = ctx;
  let sumaSubtotales = 0;
  let totalMateriales = 0;
  let totalManoObra = 0;
  let totalHorasMO = 0;

  subrubros.forEach((sr) => {
    const m = metricasDeSubrubro(sr, ctx);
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
}

// Agrega a la obra los precios y recetas que usa y todavía no tenía fijados.
// Nunca modifica lo ya fijado. Si no falta nada devuelve el mismo objeto.
function completarPreciosFijados(preciosFijados, subrubros, insumosEfectivos, recetasEfectivas) {
  if (!subrubros?.length) return preciosFijados;
  const recMap = new Map(recetasEfectivas.map((r) => [r.id, r]));
  const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
  const recetasFijadas = new Set((preciosFijados?.recetas || []).map((r) => r.id));
  const insumosFijados = new Set((preciosFijados?.insumos || []).map((i) => i.id));
  const nuevasRecetas = [];
  const nuevosInsumos = [];

  const fijarInsumo = (id) => {
    const i = insMap.get(id);
    if (!i || insumosFijados.has(id)) return;
    insumosFijados.add(id);
    nuevosInsumos.push({
      id,
      codigo: i.codigo || '',
      familia: i.familia || '',
      nombre: i.nombre || '',
      unidad: i.unidad || '',
      precio: Number(i.precio) || 0,
      esMO: esInsumoManoDeObra(i),
      ...(i.heredaDe ? { heredaDe: i.heredaDe } : {})
    });
    if (i.heredaDe) fijarInsumo(i.heredaDe);
  };

  subrubros.forEach((sr) => {
    const rec = sr.recetaId ? recMap.get(sr.recetaId) : null;
    if (!rec) return;
    if (!recetasFijadas.has(rec.id)) {
      recetasFijadas.add(rec.id);
      nuevasRecetas.push({
        id: rec.id,
        codigo: rec.codigo || '',
        rubro: rec.rubro || '',
        rubroPadre: rec.rubroPadre || '',
        unidad: rec.unidad || '',
        rendimientoHs: rec.rendimientoHs ?? 0,
        precioBaseMat: rec.precioBaseMat ?? 0,
        insumos: (rec.insumos || []).map((c) => ({ insumoId: c.insumoId, cantidad: c.cantidad ?? 0 }))
      });
    }
    (rec.insumos || []).forEach((c) => fijarInsumo(c.insumoId));
    (recetaDeSubrubro(rec, sr).insumos || []).forEach((c) => fijarInsumo(c.insumoId));
  });
  fijarInsumo('ins-6'); // hora de oficial: respaldo de las recetas sin mano de obra detallada

  if (preciosFijados?.perfiles && !nuevasRecetas.length && !nuevosInsumos.length) return preciosFijados;
  return {
    fecha: preciosFijados?.fecha || HOY_ISO,
    insumos: [...(preciosFijados?.insumos || []), ...nuevosInsumos],
    recetas: [...(preciosFijados?.recetas || []), ...nuevasRecetas],
    perfiles: true // desde acá, un perfil que se agregue toma su propio precio del catálogo
  };
}

// Los títulos y rubros que la empresa cambió valen en todas sus obras, aunque tengan precios fijados.
function nombrarSubrubrosPropios(lista, propios) {
  if (!propios) return lista;
  return lista.map((sr) => {
    const cambio = propios[sr.recetaId];
    if (!cambio) return sr;
    const nombre = cambio.nombre ? formatearTextoOracion(cambio.nombre) : sr.nombre;
    return { ...sr, nombre, rubroPadre: reubicarRubro04(cambio.rubroPadre || sr.rubroPadre, nombre) };
  });
}

// Vincula sub-rubros con el catálogo sin tocar los que ya tienen su receta fijada en la obra.
function reconciliarSubrubrosProtegidos(lista, recetasMaestras, preciosFijados) {
  if (!preciosFijados) return reconciliarSubrubrosDeObraConCatalogo(lista, recetasMaestras);
  const fijadas = new Set((preciosFijados.recetas || []).map((r) => r.id));
  return (lista || []).flatMap((sr) =>
    !sr.recetaId || fijadas.has(sr.recetaId)
      ? [sr]
      : reconciliarSubrubrosDeObraConCatalogo([sr], recetasMaestras)
  );
}

// El cemento no tenía precio y las obras hechas con la versión anterior no lo sumaron. Para que conserven
// su total se les fija en 0; "Actualizar" las pasa al precio de hoy. Las obras de esta versión siempre
// guardan el campo preciosFijados, aunque esté vacío.
function cementoAnterior(obra, subrubros, recetasPropias, catalogo) {
  const cemento = (catalogo?.insumos || []).find((i) => i.id === 'ins-1' && i.sinPrecioAntes);
  if (!cemento || 'preciosFijados' in obra) return null;
  if (obra.customInsumoPrices?.['ins-1'] !== undefined) return null;
  if ((obra.customInsumosExtra || []).some((i) => i.id === 'ins-1')) return null;
  const recetas = new Map([...(catalogo.recetas || []), ...recetasPropias].map((r) => [r.id, r]));
  const loUsa = subrubros.some((sr) => (recetas.get(sr.recetaId)?.insumos || []).some((c) => c.insumoId === 'ins-1'));
  if (!loUsa) return null;
  const { id, codigo, familia, nombre, unidad } = cemento;
  return { fecha: HOY_ISO, insumos: [{ id, codigo, familia, nombre, unidad, precio: 0, esMO: false }], recetas: [] };
}

// Deja una obra guardada lista para abrirse o calcularse: si un material o sub-rubro fue renombrado
// o unificado en la matriz, ningún presupuesto pierde sus ítems ni metrajes.
function reconciliarObraConCatalogo(obra, catalogo) {
  const maestros = catalogo?.insumos || [];
  const preciosFijados = obra.preciosFijados || null;
  const insumosFijados = new Set((preciosFijados?.insumos || []).map((i) => i.id));
  const buscarMaestroPorIdONombreViejo = (insLocal) => {
    if (!insLocal) return null;
    const porId = maestros.find(
      (m) =>
        m.id === insLocal.id ||
        (Array.isArray(m.idsAnteriores) && m.idsAnteriores.includes(insLocal.id))
    );
    if (porId) return porId;
    const nomNorm = normalizarTexto(insLocal.nombre || '');
    if (!nomNorm) return null;
    return (
      maestros.find((m) => {
        if (normalizarTexto(m.nombre) === nomNorm) return true;
        const anteriores = Array.isArray(m.nombresAnteriores) ? m.nombresAnteriores : [];
        return anteriores.some((viejo) => normalizarTexto(viejo) === nomNorm);
      }) || null
    );
  };

  const mapaRemapeoIds = new Map();
  maestros.forEach((m) => {
    (Array.isArray(m.idsAnteriores) ? m.idsAnteriores : []).forEach((oldId) => {
      if (!insumosFijados.has(oldId)) mapaRemapeoIds.set(oldId, m.id);
    });
  });

  const customInsumosExtra = (obra.customInsumosExtra || []).map((insLocal) => {
    if (insumosFijados.has(insLocal.id)) return insLocal;
    const maestro = buscarMaestroPorIdONombreViejo(insLocal);
    if (!maestro) return insLocal;
    if (insLocal.id !== maestro.id) mapaRemapeoIds.set(insLocal.id, maestro.id);
    return { ...insLocal, id: maestro.id, nombre: maestro.nombre };
  });

  const customInsumoPrices = {};
  Object.entries(obra.customInsumoPrices || {}).forEach(([k, v]) => {
    customInsumoPrices[mapaRemapeoIds.get(k) || k] = v;
  });

  const customRecetasExtra = (obra.customRecetasExtra || []).map((rec) => ({
    ...rec,
    insumos: (rec.insumos || []).map((c) => ({
      ...c,
      insumoId: mapaRemapeoIds.get(c.insumoId) || c.insumoId
    }))
  }));

  const subrubrosObra = nombrarSubrubrosPropios(
    reconciliarSubrubrosProtegidos(extraerSubrubrosDeObraGuardada(obra), catalogo?.recetas || [], preciosFijados),
    catalogo?.nombresPropios?.recetas
  );

  return {
    preciosFijados: preciosFijados || cementoAnterior(obra, subrubrosObra, customRecetasExtra, catalogo),
    customInsumosExtra,
    customInsumoPrices,
    customRecetasExtra,
    subrubrosObra
  };
}

// Calcula una obra guardada igual que si estuviera abierta.
function calcularObraGuardada(obra, catalogo, { ownerId = obra.ownerAccountId, isAdminSession = false } = {}) {
  const cfg = { ...INITIAL_CONFIG, ...(obra.config || {}) };
  if (cfg.moneda === 'ARS' || !cfg.moneda) cfg.moneda = 'USD';
  const datos = reconciliarObraConCatalogo(obra, catalogo);
  const comunes = {
    ownerId,
    isAdminSession,
    preciosFijados: isAdminSession ? null : datos.preciosFijados
  };
  const insumosEfectivos = construirInsumosEfectivos({
    ...comunes,
    insumosMaestros: catalogo?.insumos,
    customInsumosExtra: datos.customInsumosExtra,
    customInsumoPrices: datos.customInsumoPrices
  });
  const recetasEfectivas = construirRecetasEfectivas({
    ...comunes,
    recetasMaestras: catalogo?.recetas,
    customRecetasExtra: datos.customRecetasExtra
  });
  const factores = factoresDeConfig(cfg);
  const ctx = {
    recMap: new Map(recetasEfectivas.map((r) => [r.id, r])),
    desgloseReceta: crearDesgloseReceta({
      insumosEfectivos,
      recetaOverrides: obra.recetaOverrides || {},
      ...factores
    }),
    ...factores
  };
  return {
    cfg,
    datos,
    ctx,
    insumosEfectivos,
    recetasEfectivas,
    totales: totalizarSubrubros(datos.subrubrosObra, ctx, cfg)
  };
}

// Datos que faltan guardar en una obra para que conserve sus precios. Si ya los tiene todos, devuelve null.
function fijarObraGuardada(obra, catalogo, ownerId) {
  const r = calcularObraGuardada(obra, catalogo, { ownerId });
  const preciosFijados = completarPreciosFijados(
    r.datos.preciosFijados,
    r.datos.subrubrosObra,
    r.insumosEfectivos,
    r.recetasEfectivas
  );
  return preciosFijados === r.datos.preciosFijados ? null : { ...r.datos, preciosFijados };
}

// Suma a una obra los precios, materiales y rendimientos propios de la empresa (los propios mandan).
function sumarCatalogoPropio(obra, propio) {
  const unir = (lista = [], propios = []) => {
    const ids = new Set(propios.map((x) => x.id));
    return [...lista.filter((x) => !ids.has(x.id)), ...propios];
  };
  return {
    customInsumoPrices: { ...(obra.customInsumoPrices || {}), ...(propio?.precios || {}) },
    customInsumosExtra: unir(obra.customInsumosExtra, propio?.insumos),
    customRecetasExtra: unir(obra.customRecetasExtra, propio?.recetas)
  };
}

// Junta los renglones de una receta por material, con los identificadores vigentes del catálogo.
function cantidadesDeReceta(receta, idVigente) {
  const cantidades = new Map();
  (receta?.insumos || []).forEach((c) => {
    const id = idVigente(c.insumoId);
    cantidades.set(id, (cantidades.get(id) || 0) + parseNumeroSeguro(c.cantidad));
  });
  return cantidades;
}

// Dos recetas con la misma firma tienen igual nombre, rubro, unidad y cantidades.
function firmaReceta(receta, idVigente = (id) => id) {
  const cantidades = [...cantidadesDeReceta(receta, idVigente)]
    .map(([id, cant]) => `${id}:${Number(cant.toFixed(6))}`)
    .sort();
  return [
    normalizarTexto(receta?.rubro).trim(),
    normalizarTexto(normalizarRubroPadre(receta?.rubroPadre)),
    normalizarTexto(receta?.unidad),
    ...cantidades
  ].join('|');
}

// Lo que las empresas cambiaron y el administrador todavía no revisó: recetas modificadas, precios de materiales
// y sub-rubros nuevos. Las recetas modificadas salen de la cuenta de cada empresa (catalogoPropio), así que
// también aparecen las que se editaron antes de que existiera esta lista.
function listarCambiosDeEmpresas({ cuentas = [], propuestas = [], catalogo }) {
  const maestros = construirInsumosEfectivos({ insumosMaestros: catalogo?.insumos, isAdminSession: true });
  const recetas = construirRecetasEfectivas({ recetasMaestras: catalogo?.recetas, isAdminSession: true });
  const buscar = (lista, id) =>
    lista.find((x) => x.id === id) ||
    lista.find((x) => Array.isArray(x.idsAnteriores) && x.idsAnteriores.includes(id));
  const idVigente = (id) => buscar(maestros, id)?.id || id;
  const revisadas = new Set(
    propuestas
      .filter((p) => p.receta && p.status !== 'PENDIENTE')
      .map((p) => `${p.ownerId}|${p.receta.id}|${firmaReceta(p.receta)}`)
  );

  const armarReceta = (cuenta, receta, anterior, propuesta) => {
    const propio = cuenta?.companyProfile?.catalogoPropio || {};
    const privados = [...(propio.insumos || []), ...(propuesta?.insumosPrivados || [])]
      .filter((i, idx, todos) => todos.findIndex((x) => x.id === i.id) === idx && !buscar(maestros, i.id))
      .map((i) => {
        const precio = Number(propio.precios?.[i.id] ?? i.precio) || 0;
        return { ...i, precio, precioEfectivo: precio };
      });
    const insumos = new Map([...maestros, ...privados].map((i) => [i.id, i]));
    const desglose = crearDesgloseReceta({
      insumosEfectivos: [...insumos.values()],
      factorDesperdicioMat: 1,
      factorRendimientoMO: 1,
      factorBeneficio: 1
    });
    const vigente = (r) => r && { ...r, insumos: (r.insumos || []).map((c) => ({ ...c, insumoId: idVigente(c.insumoId) })) };
    const antes = cantidadesDeReceta(anterior, idVigente);
    const ahora = cantidadesDeReceta(receta, idVigente);
    const renglones = [...new Set([...antes.keys(), ...ahora.keys()])].map((id) => ({
      id,
      nombre: insumos.get(id)?.nombre || 'Material que ya no está en el catálogo',
      unidad: insumos.get(id)?.unidad || '',
      nuevo: privados.some((i) => i.id === id),
      antes: antes.get(id),
      ahora: ahora.get(id)
    }));
    return {
      titulo: receta.rubro,
      unidad: receta.unidad,
      rubroPadre: normalizarRubroPadre(receta.rubroPadre),
      receta,
      recetaAprobable: vigente(receta),
      anterior,
      insumosPrivados: privados.filter((i) => ahora.has(i.id)),
      renglones,
      faltaMaterial: [...ahora.keys()].some((id) => !insumos.has(id)),
      precioAntes: anterior ? desglose(vigente(anterior)).directoUnit : null,
      precioAhora: desglose(vigente(receta)).directoUnit
    };
  };

  const cambios = [];
  propuestas
    .filter((p) => p.status === 'PENDIENTE')
    .forEach((p) => {
      const cuenta = cuentas.find((c) => c.id === p.ownerId);
      const datos = { id: p.id, propuesta: p, ownerId: p.ownerId, empresa: p.ownerNombre || p.ownerEmail, fecha: p.createdAt };
      if (p.tipoPropuesta === 'PRECIO_INSUMO') {
        const insumo = buscar(maestros, p.insumoId) || INSUMO_PERFIL_POR_ID.get(p.insumoId);
        if (!insumo) return; // material propio de la empresa: se aprueba junto con su sub-rubro
        const precioAntes = Number(insumo.precio ?? p.precioAnteriorUsd) || 0;
        const precioAhora = Number(p.precioNuevoUsd) || 0;
        if (Math.abs(precioAhora - precioAntes) <= 0.0001) return;
        cambios.push({
          ...datos,
          tipo: 'PRECIO',
          insumo,
          titulo: insumo.nombre,
          unidad: insumo.unidad || 'u',
          precioAntes,
          precioAhora
        });
        return;
      }
      if (!p.receta || buscar(recetas, p.receta.id)) return;
      // Si la empresa la siguió editando después de enviarla, vale la última versión
      const ultima = (cuenta?.companyProfile?.catalogoPropio?.recetas || []).find((r) => r.id === p.receta.id);
      cambios.push({ ...datos, tipo: 'NUEVO', ...armarReceta(cuenta, ultima || p.receta, null, p) });
    });

  cuentas.forEach((cuenta) => {
    (cuenta.companyProfile?.catalogoPropio?.recetas || []).forEach((receta) => {
      const anterior = buscar(recetas, receta.id);
      if (!anterior || firmaReceta(receta, idVigente) === firmaReceta(anterior, idVigente)) return;
      if (revisadas.has(`${cuenta.id}|${receta.id}|${firmaReceta(receta)}`)) return;
      cambios.push({
        id: `rev-${cuenta.id}-${receta.id}`,
        tipo: 'RECETA',
        ownerId: cuenta.id,
        empresa: cuenta.companyProfile?.empresaNombre || cuenta.nombre || cuenta.email,
        fecha: receta.modificadaEl,
        ...armarReceta(cuenta, receta, anterior)
      });
    });
  });
  return cambios.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
}

// Catálogo común con el cambio de la empresa incorporado.
function catalogoConCambioAprobado(catalogo, cambio) {
  const insumos = catalogo?.insumos || [];
  const recetas = catalogo?.recetas || [];
  if (cambio.tipo === 'PRECIO') {
    // Los materiales de fábrica (acero, capataz) pueden no estar todavía en el catálogo guardado
    const { precioEfectivo: _e, ...insumo } = cambio.insumo;
    const enCatalogo = insumos.some((i) => i.id === insumo.id) || INSUMO_PERFIL_POR_ID.has(insumo.id);
    return {
      insumos: cambiarInsumoMaestro(enCatalogo ? insumos : [...insumos, insumo], insumo.id, {
        precio: cambio.precioAhora,
        actualizado: HOY_ISO
      }),
      recetas
    };
  }
  let orden = Math.max(2, ...insumos.map((i) => Number(i.ordenMatriz) || 0));
  const agregados = cambio.insumosPrivados.map(({ precioEfectivo: _p, ...i }) => ({
    ...i,
    ordenMatriz: ++orden,
    scope: 'GLOBAL',
    status: 'APROBADO'
  }));
  const { modificadaEl: _m, ...receta } = cambio.recetaAprobable;
  const idFinal = cambio.anterior?.id || receta.id;
  const previa = recetas.find((r) => r.id === idFinal) || cambio.anterior;
  const cambioNombre = previa && normalizarTexto(previa.rubro) !== normalizarTexto(receta.rubro);
  const aprobada = {
    ...(previa || receta),
    rubro: receta.rubro,
    rubroPadre: receta.rubroPadre,
    unidad: receta.unidad,
    rendimientoHs: receta.rendimientoHs,
    insumos: receta.insumos,
    ...(cambioNombre && { nombresAnteriores: [...new Set([...(previa.nombresAnteriores || []), previa.rubro])] }),
    ordenMatriz: previa?.ordenMatriz ?? Math.max(0, ...recetas.map((r) => Number(r.ordenMatriz) || 0)) + 1,
    scope: 'GLOBAL',
    status: 'APROBADO'
  };
  return {
    insumos: [...insumos, ...agregados],
    recetas: recetas.some((r) => r.id === idFinal)
      ? recetas.map((r) => (r.id === idFinal ? aprobada : r))
      : [...recetas, aprobada]
  };
}

// Vuelve a fijar la obra con los precios actuales del catálogo (solo cuando la empresa lo pide).
// Lo que ya no existe en el catálogo conserva su precio fijado.
function renovarPreciosFijados(obra, catalogo, ownerId) {
  const enCatalogo = (lista, id) =>
    (lista || []).some((x) => x.id === id || (Array.isArray(x.idsAnteriores) && x.idsAnteriores.includes(id)));
  const previos = obra.preciosFijados || {};
  const recetas = (previos.recetas || []).filter((r) => !enCatalogo(catalogo.recetas, r.id));
  const usadosPorHuerfanas = new Set(recetas.flatMap((r) => r.insumos.map((c) => c.insumoId)));
  const insumos = (previos.insumos || []).filter(
    (i) =>
      !esInsumoPerfil(i.id) &&
      !(catalogo.insumos || []).some((x) => x.id === i.id) &&
      (usadosPorHuerfanas.has(i.id) || !enCatalogo(catalogo.insumos, i.id))
  );
  const base = { ...obra, preciosFijados: { fecha: HOY_ISO, insumos, recetas, perfiles: true } };
  const r = calcularObraGuardada(base, catalogo, { ownerId });
  return {
    datos: {
      ...r.datos,
      preciosFijados: completarPreciosFijados(
        base.preciosFijados,
        r.datos.subrubrosObra,
        r.insumosEfectivos,
        r.recetasEfectivas
      )
    },
    totales: r.totales
  };
}

// Sin nube: cambia la lista de obras a partir de lo último guardado en el navegador, no de la memoria
// de esta ventana, para no pisar lo que haya guardado otra.
function modificarObrasLocales(coleccion, cambiar) {
  const clave = `presu_${coleccion}`;
  const actuales = JSON.parse(localStorage.getItem(clave) || '[]');
  const next = cambiar(Array.isArray(actuales) ? actuales : []);
  localStorage.setItem(clave, JSON.stringify(next));
  return next;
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
  // 0: Presupuesto, 1: Mi empresa, 2: Insumos, 3: Recetas, 4: Gantt, 5: Admin, 6: Obra
  const [vistaActiva, setVistaActiva] = useState(0);

  const [systemSettings, setSystemSettings] = useState(INITIAL_SETTINGS);
  const [catalogoComun, setMasterCatalog] = useState({
    insumos: INITIAL_INSUMOS,
    recetas: INITIAL_RECETAS
  });
  // Catálogo tal como lo ve quien ingresó: la empresa, con sus nombres propios; el administrador, el común.
  const nombresPropios = companyProfile.nombresPropios;
  const masterCatalog = useMemo(() => {
    const recetas = (catalogoComun.recetas || []).map((r) => ({
      ...r,
      rubroPadre: reubicarRubro04(r.rubroPadre, r.rubro)
    }));
    return isAdminSession || !nombresPropios
      ? { ...catalogoComun, recetas }
      : {
          ...catalogoComun,
          nombresPropios,
          insumos: aplicarNombresPropios(catalogoComun.insumos, nombresPropios.insumos),
          recetas: aplicarNombresPropios(recetas, nombresPropios.recetas)
        };
  }, [catalogoComun, nombresPropios, isAdminSession]);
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
  // Copia de precios y rendimientos con la que se calcula esta obra
  const [preciosFijados, setPreciosFijados] = useState(null);
  // 'pendiente' | 'listo' | 'sinConexion': solo se fijan precios con el catálogo real ya cargado
  const [estadoCatalogo, setEstadoCatalogo] = useState('pendiente');

  // Buscador inteligente en Presupuesto
  const [aberturasOpen, setAberturasOpen] = useState(false);
  const [estructuraOpen, setEstructuraOpen] = useState(null); // { parte, nueva }: dónde abre y si arranca con una fila para cargar
  const [filtroInsumos, setFiltroInsumos] = useState('');
  const [busquedaSubrubro, setBusquedaSubrubro] = useState('');
  const [subSeleccionadoId, setSubSeleccionadoId] = useState('');
  const [idxSugSubrubro, setIdxSugSubrubro] = useState(0);
  const [cantidadSeleccionada, setCantidadSeleccionada] = useState(1);
  const [precioSeleccionadoDisplay, setPrecioSeleccionadoDisplay] = useState(0);

  // Calculadora MODAL EN EL MEDIO DE LA PANTALLA (sin flechas, punto y coma)
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcContext, setCalcContext] = useState(null);
  const [calcRefs, setCalcRefs] = useState([
    { id: 'ref-1', referencia: 'Ref 1', veces: '1', largo: '1', ancho: '1', alto: '0.2', perfilNombre: '', pesoKgM: '0', largoBarra: 12, tipoPerfil: 'HIERRO' }
  ]);
  const [calcPerfilFocoIdx, setCalcPerfilFocoIdx] = useState(null);
  const [idxPerfilCalc, setIdxPerfilCalc] = useState(0);

  // Pantalla independiente UNIFICADA para crear o editar Sub-rubros (Presupuesto y Recetas)
  const [editorSubOpen, setEditorSubOpen] = useState(false);
  const [editorSubModo, setEditorSubModo] = useState('NEW'); // 'NEW' | 'EDIT'
  const [editorSubMoneda, setEditorSubMoneda] = useState('USD'); // 'USD' | 'URU'
  const [filtroRefNuevoSub, setFiltroRefNuevoSub] = useState('');
  const [mostrarListaRefNuevoSub, setMostrarListaRefNuevoSub] = useState(false);
  const [idxRefNuevoSub, setIdxRefNuevoSub] = useState(0);
  const [refUsadaNombre, setRefUsadaNombre] = useState('');
  const [editorSubForm, setEditorSubForm] = useState({
    recetaId: null,
    subrubroObraId: null,
    codigo: '',
    nombre: '',
    rubroPadre: '03. Mampostería y Cerramientos',
    unidad: 'm²',
    cantidadRubro: 1,
    modoCarga: 'UNIDAD', // 'UNIDAD' | 'TOTAL'
    componentes: []
  });
  const [editorLineaFocoId, setEditorLineaFocoId] = useState(null);
  const [idxMatEditor, setIdxMatEditor] = useState(0);
  const [editorNuevoInsumoOpen, setEditorNuevoInsumoOpen] = useState(false);
  const [editorNuevoInsumoForm, setEditorNuevoInsumoForm] = useState(INSUMO_NUEVO_VACIO);

  // Insumos y Recetas
  const [monedaInsumos, setMonedaInsumos] = useState('USD'); // 'USD' | 'URU'
  const [mostrarTodosInsumos, setMostrarTodosInsumos] = useState(false);
  const [filtroRecetasCliente, setFiltroRecetasCliente] = useState('');
  const [rubrosRecetasAbiertos, setRubrosRecetasAbiertos] = useState([]);
  // Doble clic para renombrar insumos/sub-rubros + edición con botón Editar/Guardar + modos de impresión
  const [obraParaImprimir, setObraParaImprimir] = useState(null);
  const [printMode, setPrintMode] = useState('PRESUPUESTO'); // 'PRESUPUESTO' | 'GANTT' | 'MATERIALES' | 'RECETAS'
  const [editingInsumoId, setEditingInsumoId] = useState(null);
  const [editingInsumoNombre, setEditingInsumoNombre] = useState('');
  const [editingInsumoUnidad, setEditingInsumoUnidad] = useState('');
  const [editingInsumoPrecio, setEditingInsumoPrecio] = useState(0);
  const [editingInsumoTematica, setEditingInsumoTematica] = useState('');
  const [tematicasAbiertas, setTematicasAbiertas] = useState(null); // null: todas en la obra, ninguna en el catálogo
  const [editingRecetaId, setEditingRecetaId] = useState(null);
  const [editingRecetaNombre, setEditingRecetaNombre] = useState('');

  // Modales
  const [modalMisObrasOpen, setModalMisObrasOpen] = useState(false);
  const [modalManualOpen, setModalManualOpen] = useState(false);
  const [placaManualIdx, setPlacaManualIdx] = useState(0);
  const [toast, setToast] = useState(null);

  const hidratandoObraRef = useRef(false);
  const saveTimerRef = useRef(null);
  // Valores siempre actuales para las suscripciones, que de otro modo recuerdan datos viejos
  const activeWorkIdRef = useRef(null);
  const versionesVistasRef = useRef(new Set());
  const obrasFijadasRef = useRef(new Set());
  const companyProfileRef = useRef(companyProfile);
  companyProfileRef.current = companyProfile;
  // El catálogo ya incluye los nombres propios de la empresa
  const masterCatalogRef = useRef(masterCatalog);
  masterCatalogRef.current = masterCatalog;
  const profileSaveTimerRef = useRef(null);
  const guardadoObraPendienteRef = useRef(null);
  const guardadoPerfilPendienteRef = useRef(null);
  const logoInputRef = useRef(null);

  const mostrarToast = (msg, tipo = 'ok') => {
    setToast({ msg, tipo });
    setTimeout(() => setToast(null), 3600);
  };

  // Al salir: termina de guardar lo pendiente, cierra la sesión y recarga para no dejar datos en memoria.
  const cerrarSesion = async () => {
    clearTimeout(saveTimerRef.current);
    clearTimeout(profileSaveTimerRef.current);
    if (!db) {
      // Se guarda antes de salir: después la lista de obras queda vacía y el guardado pendiente la borraría.
      guardadoObraPendienteRef.current?.();
      setCurrentAccount(null);
      setIsAdminSession(false);
      return;
    }
    await Promise.race([
      Promise.allSettled([guardadoObraPendienteRef.current?.(), guardadoPerfilPendienteRef.current?.()]),
      new Promise((listo) => setTimeout(listo, 4000))
    ]);
    try {
      await signOut(auth);
    } finally {
      window.location.reload();
    }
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
      // Con nube, el perfil se lee y se guarda solo en la nube
      const raw = db ? null : localStorage.getItem(storageKeyPerfilCuenta(currentAccount.id));
      if (raw) localProf = JSON.parse(raw) || {};
    } catch {}

    const remoteUserDoc = registeredUsers.find((u) => u.id === currentAccount.id) || {};
    const remoteProf = remoteUserDoc.companyProfile || currentAccount.companyProfile || {};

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
      empresaLogo: remoteProf.empresaLogo || localProf.empresaLogo || '',
      opcionesAbertura: remoteProf.opcionesAbertura || localProf.opcionesAbertura || null,
      nombresPropios: remoteProf.nombresPropios || localProf.nombresPropios || null,
      catalogoPropio: remoteProf.catalogoPropio || localProf.catalogoPropio || null
    };

    setCompanyProfile(combinado);
  }, [currentAccount?.id, registeredUsers]);

  const guardarPerfilEmpresaPersistente = (parcialPerfil) => {
    if (!currentAccount?.id) return;
    setCompanyProfile((prev) => {
      const actualizado = { ...prev, ...(typeof parcialPerfil === 'function' ? parcialPerfil(prev) : parcialPerfil) };
      try {
        if (!db) {
          localStorage.setItem(
            storageKeyPerfilCuenta(currentAccount.id),
            JSON.stringify(actualizado)
          );
        }
      } catch {}

      if (profileSaveTimerRef.current) clearTimeout(profileSaveTimerRef.current);
      const guardarPerfilAhora = async () => {
        guardadoPerfilPendienteRef.current = null;
        if (db) {
          try {
            await setDoc(
              doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', currentAccount.id),
              { companyProfile: actualizado, updatedAt: new Date().toISOString() },
              { merge: true }
            );
          } catch (err) {
            console.warn('Error sincronizando perfil empresa:', err);
            mostrarToast('No se pudieron guardar los datos de la empresa en la nube', 'warn');
          }
        }
      };
      guardadoPerfilPendienteRef.current = guardarPerfilAhora;
      profileSaveTimerRef.current = setTimeout(guardarPerfilAhora, 450);

      return actualizado;
    });
  };

  // tipo: 'insumos' | 'recetas' · cambio: { nombre?, rubroPadre? }
  const guardarNombrePropio = (tipo, id, cambio) => {
    const previos = companyProfile.nombresPropios || {};
    guardarPerfilEmpresaPersistente({
      nombresPropios: {
        ...previos,
        [tipo]: { ...previos[tipo], [id]: { ...previos[tipo]?.[id], ...cambio } }
      }
    });
    if (tipo !== 'recetas') return;
    setSubrubrosObra((prev) => nombrarSubrubrosPropios(prev, { [id]: cambio }));
  };

  // Las versiones propias de un sub-rubro guardadas en cada obra muestran también el nombre propio vigente
  useEffect(() => {
    const propios = isAdminSession ? null : nombresPropios?.recetas;
    if (!propios) return;
    setCustomRecetasExtra((prev) => {
      const next = aplicarNombresPropios(prev, propios);
      return next.some((r, i) => r.rubro !== prev[i].rubro || r.rubroPadre !== prev[i].rubroPadre) ? next : prev;
    });
  }, [nombresPropios, activeWorkId, isAdminSession]);

  // Lo que una empresa cambia (precio, rendimiento, rubro, materiales propios) rige al instante en la obra
  // abierta y queda como punto de partida de sus obras nuevas. Nunca toca el catálogo común.
  const recordarCambioPropio = ({ precio, insumo, receta }) => {
    if (isAdminSession) return;
    guardarPerfilEmpresaPersistente((prev) => {
      const propio = prev.catalogoPropio || {};
      const poner = (lista = [], item) => (item ? [...lista.filter((x) => x.id !== item.id), item] : lista);
      return {
        catalogoPropio: {
          precios: { ...(propio.precios || {}), ...(precio || {}) },
          insumos: poner(propio.insumos, insumo),
          recetas: poner(propio.recetas, receta && { ...receta, modificadaEl: new Date().toISOString() })
        }
      };
    });
  };

  const actualizarCampoEmpresaEnObraYPerfil = (campo, valor) => {
    setConfig((prev) => ({ ...prev, [campo]: valor }));
    if (!config.empresaPorObra) guardarPerfilEmpresaPersistente({ [campo]: valor });
  };

  const actualizarCampoMiEmpresa = (campo, valor) => {
    // La obra abierta acompaña solo si venía usando el dato de "Mi empresa"; si tiene otro, lo conserva
    if (!config.empresaPorObra && (config[campo] || '') === (companyProfile[campo] || '')) {
      setConfig((prev) => ({ ...prev, [campo]: valor }));
    }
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

  const cargarObraEnMemoria = (obra, perfilDefault = companyProfileRef.current) => {
    if (!obra) return;
    hidratandoObraRef.current = true;
    activeWorkIdRef.current = obra.id;
    versionesVistasRef.current.add(`${obra.id}|${obra.updatedAt}`);
    setActiveWorkId(obra.id);
    const cfgObra = obra.config || {};
    const jSem = parseNumeroSeguro(cfgObra.jornalesAlbaSemana) || 15;
    const jDia = parseNumeroSeguro(cfgObra.jornalesAlbaDia) || Math.max(1, Math.round(jSem / 5));
    setConfig({
      ...INITIAL_CONFIG,
      ...cfgObra,
      moneda: cfgObra.moneda === 'ARS' ? 'USD' : cfgObra.moneda || 'USD',
      ...(cfgObra.empresaPorObra
        ? {}
        : {
            empresaNombre: cfgObra.empresaNombre || perfilDefault.empresaNombre || currentAccount?.nombre || '',
            empresaRepresentante:
              cfgObra.empresaRepresentante || perfilDefault.empresaRepresentante || currentAccount?.nombre || '',
            empresaDireccion: cfgObra.empresaDireccion || perfilDefault.empresaDireccion || '',
            empresaRut: cfgObra.empresaRut || perfilDefault.empresaRut || '',
            empresaCorreo: cfgObra.empresaCorreo || perfilDefault.empresaCorreo || currentAccount?.email || '',
            empresaTelefono: cfgObra.empresaTelefono || perfilDefault.empresaTelefono || ''
          }),
      fechaPresupuesto: cfgObra.fechaPresupuesto || obra.updatedAt?.slice(0, 10) || HOY_ISO,
      fechaInicioObra: cfgObra.fechaInicioObra || cfgObra.fechaPresupuesto || HOY_ISO,
      jornalesAlbaDia: jDia,
      jornalesAlbaSemana: jDia * 5
    });

    // Se usa siempre el catálogo más reciente y se respetan los precios fijados de la obra.
    const datos = reconciliarObraConCatalogo(obra, masterCatalogRef.current);
    setPreciosFijados(datos.preciosFijados);
    setCustomInsumoPrices(datos.customInsumoPrices);
    setCustomInsumosExtra(datos.customInsumosExtra);
    setCustomRecetasExtra(datos.customRecetasExtra);
    setRecetaOverrides(obra.recetaOverrides || {});
    setSubrubrosObra(datos.subrubrosObra);
    setGanttPlan(obra.ganttPlan || {});
    setTimeout(() => {
      hidratandoObraRef.current = false;
    }, 80);
  };

  // Si la matriz global unifica o renombra sub-rubros mientras hay un presupuesto abierto,
  // actualiza en vivo sus referencias para que nunca quede huérfano ningún ítem cargado.
  useEffect(() => {
    if (!Array.isArray(masterCatalog?.recetas) || masterCatalog.recetas.length === 0) return;
    setSubrubrosObra((prev) => {
      if (!prev.length) return prev;
      const reconciliados = reconciliarSubrubrosProtegidos(prev, masterCatalog.recetas, preciosFijados);
      const cambio =
        reconciliados.length !== prev.length ||
        reconciliados.some(
          (item, idx) =>
            item.recetaId !== prev[idx]?.recetaId || item.nombre !== prev[idx]?.nombre
        );
      return cambio ? reconciliados : prev;
    });
  }, [masterCatalog.recetas]);

  // Completar campos vacíos de empresa en la obra activa si el perfil se cargó un instante después
  useEffect(() => {
    if (!currentAccount?.id) return;
    setConfig((prev) => (prev.empresaPorObra ? prev : {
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
            setMasterCatalog(asegurarModuloHierroEnCatalogo(parsed));
          }
        }
        const savedUsers = localStorage.getItem('presu_reg_users_v4');
        if (savedUsers) setRegisteredUsers(JSON.parse(savedUsers));
        const savedProps = localStorage.getItem('presu_proposals_v4');
        if (savedProps) setProposals(JSON.parse(savedProps));
      } catch {}
      setEstadoCatalogo('listo');
      setFbUser({ uid: 'local_preview_uid' });
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setFbUser(u);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Suscripción a datos globales (recién después de ingresar)
  useEffect(() => {
    if (!fbUser || !db || !currentAccount?.id) return;

    const configRef = doc(db, 'artifacts', appId, 'public', 'data', 'system_config', 'global');
    const catalogRef = doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1');
    const usersColRef = collection(db, 'artifacts', appId, 'public', 'data', 'registered_accounts');
    const propsColRef = collection(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals');

    const unsubCfg = onSnapshot(configRef, (snap) => {
      if (!snap.exists()) return;
      const { claveMaestra: _claveVieja, ...ajustes } = snap.data();
      setSystemSettings((p) => ({ ...p, ...ajustes }));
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

        setMasterCatalog(
          asegurarModuloHierroEnCatalogo({
            insumos: Array.from(mapIns.values()),
            recetas: Array.from(mapRec.values())
          })
        );
      }
      setEstadoCatalogo((prev) =>
        snap.exists() || !snap.metadata?.fromCache ? 'listo' : prev === 'listo' ? prev : 'sinConexion'
      );
    }, () => setEstadoCatalogo((prev) => (prev === 'listo' ? prev : 'sinConexion')));

    // El administrador ve todas las cuentas y propuestas; cada empresa, solo su propia cuenta.
    const unsubUsers = isAdminSession
      ? onSnapshot(usersColRef, (snap) => {
          setRegisteredUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        }, () => {})
      : onSnapshot(doc(usersColRef, currentAccount.id), (snap) => {
          setRegisteredUsers(snap.exists() ? [{ id: snap.id, ...snap.data() }] : []);
        }, () => {});

    const unsubProps = !isAdminSession ? () => {} : onSnapshot(propsColRef, (snap) => {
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
  }, [fbUser, currentAccount?.id, isAdminSession]);

  // Suscripción a obras de la cuenta (espera al catálogo para no abrir obras con precios de fábrica)
  const catalogoPendiente = estadoCatalogo === 'pendiente';
  useEffect(() => {
    if (!fbUser || !currentAccount || !coleccionObrasCuenta) {
      setUserWorks([]);
      setActiveWorkId(null);
      activeWorkIdRef.current = null;
      setWorksLoadedForAccount(false);
      return;
    }
    if (catalogoPendiente) return;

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
        cargarObraEnMemoria(obrasLocal.find((o) => o.id === activeWorkIdRef.current) || obrasLocal[0]);
      } catch {}

      // Otra ventana de este navegador guardó o borró obras de la misma cuenta
      const alCambiarOtraVentana = (e) => {
        if (e.key !== `presu_${coleccionObrasCuenta}` || !e.newValue) return;
        const lista = JSON.parse(e.newValue);
        if (!Array.isArray(lista) || !lista.length) return;
        setUserWorks(lista);
        const abierta = lista.find((o) => o.id === activeWorkIdRef.current);
        if (!abierta) cargarObraEnMemoria(lista[0]);
        else if (!versionesVistasRef.current.has(`${abierta.id}|${abierta.updatedAt}`) && !saveTimerRef.current) {
          cargarObraEnMemoria(abierta);
        }
      };
      window.addEventListener('storage', alCambiarOtraVentana);
      return () => window.removeEventListener('storage', alCambiarOtraVentana);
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

      const abierta = docs.find((d) => d.id === activeWorkIdRef.current);
      if (!abierta) {
        cargarObraEnMemoria(docs[0]);
        return;
      }
      // La obra elegida sigue abierta. Solo se recarga si otra ventana guardó cambios en esa misma obra
      // y acá no hay cambios pendientes de guardar.
      if (!versionesVistasRef.current.has(`${abierta.id}|${abierta.updatedAt}`) && !saveTimerRef.current) {
        cargarObraEnMemoria(abierta);
      }
    }, () => {});

    return () => unsubWorks();
  }, [fbUser, currentAccount, coleccionObrasCuenta, catalogoPendiente]);

  // Fija precios en las obras guardadas con versiones anteriores, aunque no se abran.
  // Agrega datos a la obra sin cambiar su fecha de modificación.
  useEffect(() => {
    if (estadoCatalogo !== 'listo' || isAdminSession || !coleccionObrasCuenta || !worksLoadedForAccount) return;
    const cambios = new Map();
    userWorks.forEach((obra) => {
      const clave = `${coleccionObrasCuenta}|${obra.id}|${obra.updatedAt}`;
      if (obrasFijadasRef.current.has(clave)) return;
      obrasFijadasRef.current.add(clave);
      const datos = fijarObraGuardada(obra, masterCatalog, currentAccount?.id);
      if (datos) cambios.set(obra.id, datos);
    });
    if (!cambios.size) return;
    if (!db) {
      try {
        setUserWorks(
          modificarObrasLocales(coleccionObrasCuenta, (lista) =>
            lista.map((o) => (cambios.has(o.id) ? { ...o, ...cambios.get(o.id) } : o))
          )
        );
      } catch (err) {
        console.warn('No se pudieron fijar los precios de las obras:', err);
      }
      return;
    }
    cambios.forEach((datos, id) => {
      setDoc(doc(db, 'artifacts', appId, 'public', 'data', coleccionObrasCuenta, id), datos, { merge: true }).catch(
        (err) => console.warn('No se pudieron fijar los precios de la obra:', err)
      );
    });
  }, [userWorks, estadoCatalogo, masterCatalog, isAdminSession, coleccionObrasCuenta, worksLoadedForAccount]);

  // Autoguardado de la obra activa
  useEffect(() => {
    if (!fbUser || !currentAccount || !coleccionObrasCuenta || !activeWorkId || !worksLoadedForAccount) return;
    if (hidratandoObraRef.current) return;

    setSyncState('guardando');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    const guardarObraAhora = async () => {
      saveTimerRef.current = null;
      guardadoObraPendienteRef.current = null;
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
        preciosFijados,
        updatedAt: new Date().toISOString()
      };
      versionesVistasRef.current.add(`${activeWorkId}|${payloadObra.updatedAt}`);

      if (!db) {
        try {
          setUserWorks(
            modificarObrasLocales(coleccionObrasCuenta, (lista) =>
              lista.map((o) => (o.id === activeWorkId ? { ...o, ...payloadObra } : o))
            )
          );
          setSyncState('sincronizado');
        } catch (err) {
          console.error('Error guardando obra en el navegador:', err);
          setSyncState('error');
        }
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
    };
    guardadoObraPendienteRef.current = guardarObraAhora;
    saveTimerRef.current = setTimeout(guardarObraAhora, 500);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    };
  }, [
    config,
    customInsumoPrices,
    customInsumosExtra,
    customRecetasExtra,
    recetaOverrides,
    subrubrosObra,
    ganttPlan,
    preciosFijados
  ]);

  // ============================================================================
  // PERSISTENCIA GLOBAL, FUSIÓN DE REPETIDOS Y RENOMBRADO CON DOBLE CLIC
  // ============================================================================
  const persistirCatalogoMaestroGlobal = async (nextCatalog) => {
    if (!isAdminSession) return false; // El catálogo común solo lo cambia el administrador
    setMasterCatalog(nextCatalog);
    if (db) {
      try {
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1'), {
          ...nextCatalog,
          updatedAt: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Error guardando catálogo maestro:', err);
        return false;
      }
    } else {
      try {
        localStorage.setItem('presu_master_catalog_v4', JSON.stringify(nextCatalog));
      } catch {}
    }
    return true;
  };

  const fusionarInsumosGlobalmente = async (idQueda, idAbsorbido, nombreFinalOpcional = null) => {
    const nextCatalog = unificarInsumoEnCatalogoMaestro(
      masterCatalog,
      idQueda,
      idAbsorbido,
      nombreFinalOpcional
    );
    await persistirCatalogoMaestroGlobal(nextCatalog);
    const absorbidoFijado = (preciosFijados?.insumos || []).some((i) => i.id === idAbsorbido);
    setCustomInsumosExtra((prev) => (absorbidoFijado ? prev : prev.filter((i) => i.id !== idAbsorbido)));
    setCustomInsumoPrices((prev) => {
      if (absorbidoFijado || prev[idAbsorbido] === undefined) return prev;
      const copia = { ...prev };
      if (copia[idQueda] === undefined) copia[idQueda] = copia[idAbsorbido];
      delete copia[idAbsorbido];
      return copia;
    });
    const sobreviviente = nextCatalog.insumos.find((i) => i.id === idQueda);
    mostrarToast(
      `Materiales unificados en "${sobreviviente?.nombre || 'Material'}" (presupuestos vinculados protegidos)`
    );
  };

  const fusionarRecetasGlobalmente = async (idQueda, idAbsorbido, nombreFinalOpcional = null) => {
    const nextCatalog = unificarRecetaEnCatalogoMaestro(
      masterCatalog,
      idQueda,
      idAbsorbido,
      nombreFinalOpcional
    );
    await persistirCatalogoMaestroGlobal(nextCatalog);
    const absorbidaFijada = (preciosFijados?.recetas || []).some((r) => r.id === idAbsorbido);
    setCustomRecetasExtra((prev) => (absorbidaFijada ? prev : prev.filter((r) => r.id !== idAbsorbido)));
    setSubrubrosObra((prev) => reconciliarSubrubrosProtegidos(prev, nextCatalog.recetas, preciosFijados));
    const sobreviviente = nextCatalog.recetas.find((r) => r.id === idQueda);
    mostrarToast(
      `Sub-rubros unificados en "${sobreviviente?.rubro || 'Sub-rubro'}" sin pérdida en presupuestos`
    );
  };

  // Renombrar insumo con doble clic: si el nuevo nombre coincide con otro material ya existente,
  // los unifica automáticamente en uno solo; si no, guarda el nombre anterior en el historial.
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

    if (coincidenteExistente && !isAdminSession) {
      mostrarToast(`"${coincidenteExistente.nombre}" ya existe en el catálogo: elegí otro nombre`, 'warn');
      return;
    }
    if (!isAdminSession && (masterCatalog.insumos || []).some((i) => i.id === insObj.id)) {
      guardarNombrePropio('insumos', insObj.id, { nombre: nuevoNombre });
      mostrarToast(`Ahora lo ves como "${nuevoNombre}" en todas tus obras`);
      return;
    }
    if (coincidenteExistente) {
      await fusionarInsumosGlobalmente(coincidenteExistente.id, insObj.id, nuevoNombre);
      return;
    }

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
      await persistirCatalogoMaestroGlobal({
        insumos: actualizarListaInsumos(masterCatalog.insumos || []),
        recetas: masterCatalog.recetas || []
      });
    }

    setCustomInsumosExtra((prev) => actualizarListaInsumos(prev));
    recordarCambioPropio({ insumo: actualizarListaInsumos(customInsumosExtra.filter((i) => i.id === insObj.id))[0] });
    mostrarToast(`Nombre actualizado a "${nuevoNombre}"`);
  };

  // Guardar edición completa de un material (nombre, unidad y precio) desde el botón Editar -> Guardar
  const guardarEdicionCompletaInsumo = async (insObj, nuevoNombreRaw, nuevaUnidadRaw, nuevoPrecioDisplay, esPesos) => {
    const tcActual = parseNumeroSeguro(config.tcUyu) || 42.5;
    const nuevoPrecioUsd = Number(
      Math.max(0, (esPesos ? (Number(nuevoPrecioDisplay) || 0) / tcActual : Number(nuevoPrecioDisplay) || 0)).toFixed(4)
    );
    // El nombre y la unidad de un perfil no se cambian: son los que lo unen con la pantalla de estructura
    const esPerfil = esInsumoPerfil(insObj.id);
    const nombrePedido = (!esPerfil && String(nuevoNombreRaw || '').trim()) || insObj.nombre;
    // Una empresa no puede usar el nombre de otro material del catálogo: quedarían dos iguales.
    const nombreBloqueado =
      !isAdminSession &&
      nombrePedido !== insObj.nombre &&
      (masterCatalog.insumos || []).some(
        (i) => i.id !== insObj.id && (normalizarTexto(i.nombre) === normalizarTexto(nombrePedido) ||
          claveCanonicaComparacion(i.nombre) === claveCanonicaComparacion(nombrePedido))
      );
    const nuevoNombre = nombreBloqueado ? insObj.nombre : nombrePedido;
    const nuevaUnidad = (!esPerfil && String(nuevaUnidadRaw || '').trim()) || insObj.unidad || 'u';

    setEditingInsumoId(null);

    // El administrador guarda todo junto: en pasos separados, cada uno pisaba al anterior en el catálogo.
    if (isAdminSession) {
      const cambiaNombre = nuevoNombre !== insObj.nombre;
      const yaExiste = (masterCatalog.insumos || []).some(
        (i) => i.id !== insObj.id && (normalizarTexto(i.nombre) === normalizarTexto(nuevoNombre) ||
          claveCanonicaComparacion(i.nombre) === claveCanonicaComparacion(nuevoNombre))
      );
      if (cambiaNombre && yaExiste) {
        await guardarRenombradoInsumoGlobal(insObj, nuevoNombre); // unifica los dos
        return;
      }
      const cambio = { precio: nuevoPrecioUsd, actualizado: HOY_ISO };
      if (cambiaNombre) {
        cambio.nombre = nuevoNombre;
        cambio.nombresAnteriores = Array.from(new Set([...(insObj.nombresAnteriores || []), insObj.nombre]));
      }
      if (nuevaUnidad !== insObj.unidad) cambio.unidad = nuevaUnidad;
      if (editingInsumoTematica && editingInsumoTematica !== tematicaDeMaterial(insObj)) {
        cambio.tematica = editingInsumoTematica;
      }
      setCustomInsumoPrices((prev) => ({ ...prev, [insObj.id]: nuevoPrecioUsd }));
      setCustomInsumosExtra((prev) => prev.map((i) => (i.id === insObj.id ? { ...i, ...cambio } : i)));
      await persistirCatalogoMaestroGlobal({
        insumos: cambiarInsumoMaestro(masterCatalog.insumos, insObj.id, cambio),
        recetas: masterCatalog.recetas || []
      });
      mostrarToast(`Material "${nuevoNombre}" guardado`);
      return;
    }

    if (nuevoNombre !== insObj.nombre) {
      await guardarRenombradoInsumoGlobal(insObj, nuevoNombre);
    }

    if (nuevaUnidad !== insObj.unidad) {
      const actualizarUnidad = (lista = []) =>
        lista.map((item) => (item.id === insObj.id ? { ...item, unidad: nuevaUnidad, actualizado: HOY_ISO } : item));
      setCustomInsumosExtra((prev) => actualizarUnidad(prev));
      if (customInsumosExtra.some((i) => i.id === insObj.id)) {
        setPreciosFijados((prev) => (prev ? { ...prev, insumos: actualizarUnidad(prev.insumos) } : prev));
        const propio = customInsumosExtra.find((i) => i.id === insObj.id);
        recordarCambioPropio({ insumo: { ...propio, nombre: nuevoNombre, unidad: nuevaUnidad, actualizado: HOY_ISO } });
      }
    }

    await actualizarPrecioInsumoConValidacion({ ...insObj, nombre: nuevoNombre, unidad: nuevaUnidad }, nuevoPrecioUsd);
    if (nombreBloqueado) {
      mostrarToast(`Se guardó el resto. Ya existe otro material llamado "${nombrePedido}": elegí otro nombre`, 'warn');
    } else {
      mostrarToast(`Material "${nuevoNombre}" guardado`);
    }
  };

  // Renombrar sub-rubro con doble clic: si coincide con otro sub-rubro existente de igual unidad,
  // los fusiona en uno solo protegiendo todos los presupuestos de constructores.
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

    if (coincidenteExistente && !isAdminSession) {
      mostrarToast(`"${coincidenteExistente.rubro}" ya existe en el catálogo: elegí otro nombre`, 'warn');
      return;
    }
    if (!isAdminSession && (masterCatalog.recetas || []).some((r) => r.id === recObj.id)) {
      guardarNombrePropio('recetas', recObj.id, { nombre: nuevoNombre });
      mostrarToast(`Ahora lo ves como "${nuevoNombre}" en todas tus obras`);
      return;
    }
    if (coincidenteExistente) {
      await fusionarRecetasGlobalmente(coincidenteExistente.id, recObj.id, nuevoNombre);
      return;
    }

    const actualizarListaRecetas = (lista = []) =>
      lista.map((item) => {
        if (item.id !== recObj.id) return item;
        const anteriores = Array.from(
          new Set([...(Array.isArray(item.nombresAnteriores) ? item.nombresAnteriores : []), item.rubro])
        );
        return {
          ...item,
          rubro: nuevoNombre,
          nombresAnteriores: anteriores
        };
      });

    const existeEnMaster = (masterCatalog.recetas || []).some((r) => r.id === recObj.id);
    if (existeEnMaster) {
      const nextRecetas = actualizarListaRecetas(masterCatalog.recetas || []);
      await persistirCatalogoMaestroGlobal({
        insumos: masterCatalog.insumos || [],
        recetas: nextRecetas
      });
      setSubrubrosObra((prev) =>
        reconciliarSubrubrosProtegidos(prev, nextRecetas, preciosFijados).map((x) =>
          x.recetaId === recObj.id ? { ...x, nombre: formatearTextoOracion(nuevoNombre) } : x
        )
      );
    }

    setCustomRecetasExtra((prev) => actualizarListaRecetas(prev));
    recordarCambioPropio({ receta: actualizarListaRecetas(customRecetasExtra.filter((r) => r.id === recObj.id))[0] });
    if (!existeEnMaster) {
      setSubrubrosObra((prev) => nombrarSubrubrosPropios(prev, { [recObj.id]: { nombre: nuevoNombre } }));
    }
    mostrarToast(`Sub-rubro actualizado a "${nuevoNombre}" (presupuestos anteriores quedan vinculados)`);
  };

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

  // El administrador trabaja sobre el catálogo vivo; las empresas, sobre los precios fijados en cada obra.
  const fijadosVigentes = isAdminSession ? null : preciosFijados;

  const insumosEfectivos = useMemo(
    () =>
      construirInsumosEfectivos({
        insumosMaestros: masterCatalog.insumos,
        customInsumosExtra,
        customInsumoPrices,
        ownerId: currentAccount?.id,
        isAdminSession,
        preciosFijados: fijadosVigentes
      }),
    [masterCatalog.insumos, customInsumosExtra, customInsumoPrices, currentAccount, isAdminSession, fijadosVigentes]
  );

  const recetasEfectivas = useMemo(
    () =>
      construirRecetasEfectivas({
        recetasMaestras: masterCatalog.recetas,
        customRecetasExtra,
        ownerId: currentAccount?.id,
        isAdminSession,
        preciosFijados: fijadosVigentes
      }),
    [masterCatalog.recetas, customRecetasExtra, currentAccount, isAdminSession, fijadosVigentes]
  );

  const insumosVinculadosMap = useMemo(() => {
    const recMap = new Map(recetasEfectivas.map((r) => [r.id, r]));
    const acumulado = new Map();

    subrubrosObra.forEach((sr) => {
      const cantRubro = parseNumeroSeguro(sr.cantidad);
      if (cantRubro <= 0) return;
      const rec = recetaDeSubrubro(sr.recetaId ? recMap.get(sr.recetaId) : null, sr);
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

  const { factorRendimientoMO, factorDesperdicioMat, factorBeneficio, factorLLSS } = factoresDeConfig(config);

  const calcularDesgloseUnitarioReceta = useMemo(
    () =>
      crearDesgloseReceta({
        insumosEfectivos,
        recetaOverrides,
        factorDesperdicioMat,
        factorRendimientoMO,
        factorBeneficio
      }),
    [insumosEfectivos, recetaOverrides, factorDesperdicioMat, factorRendimientoMO, factorBeneficio]
  );

  const recetasPorRubro = useMemo(
    () => agruparRecetasPorRubro(recetasEfectivas, filtroRecetasCliente),
    [recetasEfectivas, filtroRecetasCliente]
  );
  const buscandoRecetas = normalizarTexto(filtroRecetasCliente).trim() !== '';
  const todosLosRubrosAbiertos = recetasPorRubro.every((g) => rubrosRecetasAbiertos.includes(g.clave));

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
    const resto = catalogoSubrubros.filter((x) => !esAbertura(x) && !esDestinoEstructura(x) && !esEstructuraAnterior(x.recetaId));
    const opcion = { recetaId: 'ABERTURAS', nombre: 'ABERTURAS', rubroPadre: 'Configurar puerta, ventana o portón', unidad: 'u', unitarioConBeneficio: 0 };
    // El hierro se elige por parte; el tipo y la medida del perfil se eligen en su pantalla
    const estructura = PARTES_ESTRUCTURA.map((p) => ({
      recetaId: `ESTRUCTURA-${p.id}`,
      nombre: `${p.titulo.toUpperCase()} DE HIERRO`,
      rubroPadre: 'Elegir tipo de perfil, medida y largo',
      unidad: 'kg',
      unitarioConBeneficio: 0
    }));
    if (!q) return [opcion, ...estructura, ...resto.slice(0, 15)];
    const lista = resto.filter((x) => normalizarTexto(`${x.codigo} ${x.nombre} ${x.rubroPadre}`).includes(q));
    if (/abert|puerta|ventan|porton|carpint/.test(q)) return [opcion, ...lista];
    const pedido = q.replace(/cercha/g, 'reticulado');
    const grupos = [['pila', 'viga'], ['maci', 'reti']].filter((g) => g.some((t) => pedido.includes(t)));
    const nombradas = grupos.length
      ? estructura.filter((x) => grupos.every((g) => g.some((t) => pedido.includes(t) && normalizarTexto(x.nombre).includes(t))))
      : [];
    if (nombradas.length) return [...nombradas, ...lista];
    return /estruct|metal|hierro|perfil|\bpn|\bpg|\bip|\bhe|tubo|tubular/.test(q) ? [...estructura, ...lista] : lista;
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
    if (itemCat.recetaId === 'ABERTURAS') {
      setAberturasOpen(true);
      setBusquedaSubrubro('');
      return;
    }
    if (String(itemCat.recetaId).startsWith('ESTRUCTURA-')) {
      setEstructuraOpen({ parte: itemCat.recetaId.replace('ESTRUCTURA-', ''), nueva: true });
      setBusquedaSubrubro('');
      return;
    }
    setSubSeleccionadoId(itemCat.recetaId);
    setBusquedaSubrubro(itemCat.nombre);
    setCantidadSeleccionada(1);
    setPrecioSeleccionadoDisplay(Number((itemCat.unitarioConBeneficio * factorMoneda).toFixed(2)));
  };

  // ============================================================================
  // AGRUPACIÓN DE RUBROS, MÉTRICAS POR ÍTEM (LLSS + JORNALES) Y TOTALES
  // ============================================================================
  const recMapGlobal = useMemo(() => new Map(recetasEfectivas.map((r) => [r.id, r])), [recetasEfectivas]);

  const ctxMetricas = {
    recMap: recMapGlobal,
    desgloseReceta: calcularDesgloseUnitarioReceta,
    factorBeneficio,
    factorLLSS
  };
  const obtenerPrecioUnitarioUsdSubrubro = (sr) => precioUnitarioUsdDeSubrubro(sr, ctxMetricas);
  const calcularMetricasSubrubro = (sr) => metricasDeSubrubro(sr, ctxMetricas);
  // El capataz se carga por día: su cantidad ya son los jornales, sin la corrección por rendimiento
  const jornalesEnPantalla = (sr, m) =>
    sr.recetaId === 'rec-capataz' || normalizarTexto(sr.nombre).includes('capataz') ? m.cant : m.jornales;

  const rubrosActivosConSubrubros = useMemo(() => {
    const mapa = new Map();
    subrubrosObra.forEach((sr) => {
      const padre = normalizarRubroPadre(sr.rubroPadre) || '13. Equipamiento y Exteriores';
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
          jornalesRubro += jornalesEnPantalla(x, m);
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

  const totalesObra = useMemo(
    () => totalizarSubrubros(subrubrosObra, ctxMetricas, config),
    [
      subrubrosObra,
      recMapGlobal,
      calcularDesgloseUnitarioReceta,
      factorBeneficio,
      factorLLSS,
      config.tipoObra,
      config.ivaPct
    ]
  );

  // Fija en la obra abierta los precios de cada sub-rubro en el momento en que se carga
  useEffect(() => {
    if (estadoCatalogo !== 'listo' || isAdminSession || !activeWorkId) return;
    const completos = completarPreciosFijados(preciosFijados, subrubrosObra, insumosEfectivos, recetasEfectivas);
    if (completos !== preciosFijados) setPreciosFijados(completos);
  }, [estadoCatalogo, isAdminSession, activeWorkId, preciosFijados, subrubrosObra, insumosEfectivos, recetasEfectivas]);

  // Monto real de cada obra de la lista: el mismo cálculo que se ve al abrirla
  const montosObras = useMemo(() => {
    if (!modalMisObrasOpen && vistaActiva !== 1) return new Map();
    return new Map(
      userWorks.map((obra) => {
        const { cfg, totales } = calcularObraGuardada(obra, masterCatalog, {
          ownerId: currentAccount?.id,
          isAdminSession
        });
        return [obra.id, formatMoney(totales.totalCostoObra, cfg, 0)];
      })
    );
  }, [modalMisObrasOpen, vistaActiva, userWorks, masterCatalog, currentAccount, isAdminSession]);

  const actualizarPreciosDeObra = () => {
    const { datos, totales } = renovarPreciosFijados(
      {
        config,
        ...sumarCatalogoPropio(
          { customInsumoPrices, customInsumosExtra, customRecetasExtra },
          companyProfile.catalogoPropio
        ),
        recetaOverrides,
        subrubrosObra,
        preciosFijados
      },
      masterCatalog,
      currentAccount?.id
    );
    if (
      !window.confirm(
        `¿Actualizar esta obra a los precios de hoy del catálogo?\n\nTotal actual: ${fmtMoney(totalesObra.totalCostoObra)}\nTotal nuevo: ${fmtMoney(totales.totalCostoObra)}\n\nSe usan tus propios precios y rendimientos donde los hayas cambiado. Los unitarios escritos a mano en el presupuesto no cambian.`
      )
    )
      return;
    setPreciosFijados(datos.preciosFijados);
    setCustomInsumoPrices(datos.customInsumoPrices);
    setCustomInsumosExtra(datos.customInsumosExtra);
    setCustomRecetasExtra(datos.customRecetasExtra);
    setSubrubrosObra(datos.subrubrosObra);
    mostrarToast('Precios de la obra actualizados al catálogo de hoy');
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

    const tareasSinOrden = subrubrosObra.filter((sr) => sr.recetaId !== 'rec-capataz' && !normalizarTexto(sr.nombre).includes('capataz')).map((sr, idx) => {
      const m = calcularMetricasSubrubro(sr);
      const jornalesRedondeados = Math.max(1, Math.ceil(m.jornales || 1));
      const planGuardado = ganttPlan[sr.id] || {};
      const gremioRaw = String(
        planGuardado.gremio || inferirGremioPorRubro(sr.rubroPadre, sr.nombre)
      )
        .trim()
        .toUpperCase();
      const gremio = GREMIOS_GANTT.includes(gremioRaw) ? gremioRaw : 'A';

      const cuadrillaDefault = gremio === 'A' || gremio === 'I' ? Math.min(genteDefaultAlba, jornalesRedondeados) : 2;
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
    const personalPorSemana = Object.fromEntries(GREMIOS_GANTT.map((g) => [g, semanas.map(() => 0)]));

    tareas.forEach((t) => {
      for (let s = t.semanaInicio; s < t.semanaInicio + t.semanasDuracion; s++) {
        if (s >= 1 && s <= maxSemana) {
          personalPorSemana[t.gremio][s - 1] = Number(
            (personalPorSemana[t.gremio][s - 1] + t.cuadrillaDia).toFixed(1)
          );
        }
      }
    });

    return armarGantt(tareas, ganttPlan, config);
  }, [
    subrubrosObra,
    ganttPlan,
    config.fechaInicioObra,
    config.fechaPresupuesto,
    config.jornalesAlbaDia,
    config.jornalesAlbaSemana,
    config.genteS,
    config.genteE,
    config.genteI,
    recMapGlobal,
    calcularDesgloseUnitarioReceta,
    factorLLSS
  ]);

  // Cálculo de días de trabajo de la obra (duración de la obra = total jornales / gente por día)
  const diasTrabajoParaCapataz = useMemo(() => {
    const subrubrosSinCapataz = subrubrosObra.filter(
      (sr) => sr?.recetaId !== 'rec-capataz' && !normalizarTexto(sr?.nombre).includes('capataz')
    );
    if (subrubrosSinCapataz.length === 0) return 0;

    const totalJornalesSinCapataz = subrubrosSinCapataz.reduce((acc, sr) => {
      const m = calcularMetricasSubrubro(sr);
      return acc + (m.jornales || 0);
    }, 0);

    const gentePorDia = Math.max(
      1,
      Math.round(
        parseNumeroSeguro(config.jornalesAlbaDia) ||
          Math.max(1, Math.round((parseNumeroSeguro(config.jornalesAlbaSemana) || 15) / 5))
      )
    );

    return totalJornalesSinCapataz > 0
      ? Math.max(1, Math.ceil(totalJornalesSinCapataz / gentePorDia))
      : 0;
  }, [subrubrosObra, config.jornalesAlbaDia, config.jornalesAlbaSemana, recMapGlobal, calcularDesgloseUnitarioReceta, factorLLSS]);

  const capatazCargadoEnObra = useMemo(
    () =>
      subrubrosObra.find(
        (sr) => sr.recetaId === 'rec-capataz' || normalizarTexto(sr.nombre).includes('capataz')
      ) || null,
    [subrubrosObra]
  );

  // Si el Capataz ya está cargado en la obra, mantiene sus días actualizados automáticamente
  // según la relación (total de jornales / cantidad de gente trabajando por día)
  useEffect(() => {
    if (hidratandoObraRef.current) return;
    if (!capatazCargadoEnObra || diasTrabajoParaCapataz <= 0) return;
    const rubroObjetivoCapataz = '01. Implantación y trabajos preliminares';
    if (
      capatazCargadoEnObra.cantidad !== diasTrabajoParaCapataz ||
      capatazCargadoEnObra.rubroPadre !== rubroObjetivoCapataz
    ) {
      setSubrubrosObra((prev) =>
        prev.map((x) =>
          x.id === capatazCargadoEnObra.id
            ? { ...x, rubroPadre: rubroObjetivoCapataz, cantidad: diasTrabajoParaCapataz }
            : x
        )
      );
    }
  }, [capatazCargadoEnObra, diasTrabajoParaCapataz]);

  const cargarOActualizarCapatazEnRubro01 = () => {
    const dias = Math.max(1, diasTrabajoParaCapataz || 1);
    const rubroObjetivoCapataz = '01. Implantación y trabajos preliminares';
    const recCap = recMapGlobal.get('rec-capataz');
    const unitUsd = recCap ? calcularDesgloseUnitarioReceta(recCap).unitarioConBeneficio : 186;

    if (capatazCargadoEnObra) {
      setSubrubrosObra((prev) =>
        prev.map((x) =>
          x.id === capatazCargadoEnObra.id
            ? { ...x, rubroPadre: rubroObjetivoCapataz, cantidad: dias, precioManualUsd: null }
            : x
        )
      );
      mostrarToast(`Capataz actualizado en 01. Implantación y trabajos preliminares: ${dias} días (jornales ÷ gente/día, con LLSS)`);
    } else {
      setSubrubrosObra((prev) => [
        {
          id: 'sr-capataz-' + Date.now(),
          codigo: 'ADM-01',
          nombre: 'Capataz de obra (1 jornal por día de trabajo)',
          rubroPadre: rubroObjetivoCapataz,
          unidad: 'jornal',
          cantidad: dias,
          precioUnitario: Number(unitUsd.toFixed(2)),
          precioManualUsd: null,
          recetaId: 'rec-capataz',
          referenciasCalc: [],
          scope: 'GLOBAL'
        },
        ...prev
      ]);
      mostrarToast(`Capataz agregado en 01. Implantación y trabajos preliminares: ${dias} días (jornales ÷ gente/día, con LLSS)`);
    }
  };

  // Lista de materiales del presupuesto (SIN mano de obra), agrupada por temática
  const materialesImpresionPorTematica = useMemo(() => {
    const lista = insumosEfectivos
      // Los perfiles van aparte, en su tabla de barras: repetidos acá se pedirían dos veces
      .filter((ins) => insumosVinculadosMap.has(ins.id) && !esInsumoManoDeObra(ins) && !esInsumoPerfil(ins.id))
      .map((ins) => {
        const cantBase = insumosVinculadosMap.get(ins.id) || 0;
        const cantConDesperdicio = Number((cantBase * factorDesperdicioMat).toFixed(2));
        return {
          ...ins,
          cantidadObra: cantConDesperdicio
        };
      });

    let numero = 0;
    return agruparMaterialesPorTematica(lista).map((g) => ({
      ...g,
      materiales: g.materiales.map((mat) => ({ ...mat, numero: (numero += 1) }))
    }));
  }, [insumosEfectivos, insumosVinculadosMap, factorDesperdicioMat]);

  // Hoja "Imprimir Recetas": la composición de cada sub-rubro cargado en la obra, por unidad
  const recetasImpresion = useMemo(() => {
    if (printMode !== 'RECETAS') return [];
    const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
    return rubrosActivosConSubrubros.flatMap((g) =>
      g.subrubros.flatMap((sr) => {
        const rec = recetaDeSubrubro(sr.recetaId ? recMapGlobal.get(sr.recetaId) : null, sr);
        if (!rec) return [];
        return [{
          id: sr.id,
          nombre: sr.nombre,
          rubroPadre: g.rubroNombre,
          unidad: sr.unidad,
          unitario: obtenerPrecioUnitarioUsdSubrubro(sr),
          precioAMano: (sr.precioManualUsd ?? null) !== null || recetaOverrides[rec.id] !== undefined,
          componentes: (rec.insumos || [])
            .map((c) => ({ ins: insMap.get(c.insumoId), cantidad: parseNumeroSeguro(c.cantidad) }))
            .filter((c) => c.ins && c.cantidad > 0)
            .map(({ ins, cantidad }, i) => ({
              id: `${ins.id}-${i}`,
              nombre: ins.nombre,
              unidad: ins.unidad,
              cantidad,
              precio: Number(ins.precioEfectivo ?? ins.precio) || 0,
              orden: prioridadOrdenInsumo(ins)
            }))
            .sort((a, b) => a.orden - b.orden)
        }];
      })
    );
  }, [printMode, rubrosActivosConSubrubros, insumosEfectivos, recMapGlobal, recetaOverrides, calcularDesgloseUnitarioReceta]);

  // Listado detallado de Perfiles Metálicos a pedir (calculando barras de 12 m para hierro y 6 m para tubos/galvanizados)
  const listaPerfilesPedidoObra = useMemo(
    () => calcularPerfilesAPedir(subrubrosObra, factorDesperdicioMat),
    [subrubrosObra, factorDesperdicioMat]
  );
  const pedidoPorInsumo = new Map(listaPerfilesPedidoObra.map((p) => [p.insumoId, p]));

  const imprimirVistaActiva = () => {
    const modo =
      vistaActiva === 4
        ? 'GANTT'
        : vistaActiva === 2
        ? 'MATERIALES'
        : vistaActiva === 3
        ? 'RECETAS'
        : 'PRESUPUESTO';
    setPrintMode(modo);
    setTimeout(() => {
      const tituloPrevio = document.title;
      const tipo = { PRESUPUESTO: 'presupuesto', GANTT: 'cronograma', MATERIALES: 'materiales', RECETAS: 'recetas' }[modo];
      document.title = nombrePdf(tipo, config);
      window.addEventListener('afterprint', () => {
        document.title = tituloPrevio;
        if (modo !== 'PRESUPUESTO') return;
        setTimeout(() => {
          const version = Number(config.versionPdf) || 1;
          if (window.confirm(`¿Guardaste el PDF V${String(version).padStart(2, '0')}? Aceptar: el próximo será la V${String(version + 1).padStart(2, '0')}.`)) {
            setConfig((p) => ({ ...p, versionPdf: version + 1 }));
          }
        }, 200);
      }, { once: true });
      window.print();
    }, 120);
  };

  // "Mi empresa": abre una obra de la lista sin perder lo último escrito en la que estaba abierta
  const guardarObraPendienteYa = () => {
    if (!saveTimerRef.current) return;
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null;
    guardadoObraPendienteRef.current?.();
  };
  const abrirObraDeLista = (obra) => {
    if (obra.id === activeWorkId) return;
    guardarObraPendienteYa();
    cargarObraEnMemoria(obra);
  };

  // La impresión espera a que la obra elegida esté cargada en pantalla
  useEffect(() => {
    if (!obraParaImprimir || obraParaImprimir !== activeWorkId) return;
    setObraParaImprimir(null);
    imprimirVistaActiva();
  }, [obraParaImprimir, activeWorkId]);

  const actualizarPrecioInsumoConValidacion = async (insObj, nuevoPrecioUsdRaw) => {
    if (!insObj?.id) return;
    const precioAnteriorUsd = Number(insObj.precioEfectivo ?? insObj.precio) || 0;
    const precioNuevoUsd = Number(Math.max(0, Number(nuevoPrecioUsdRaw) || 0).toFixed(4));

    setCustomInsumoPrices((prev) => ({ ...prev, [insObj.id]: precioNuevoUsd }));

    if (isAdminSession) {
      const nextInsumos = cambiarInsumoMaestro(masterCatalog.insumos, insObj.id, {
        precio: precioNuevoUsd,
        actualizado: HOY_ISO
      });
      await persistirCatalogoMaestroGlobal({
        insumos: nextInsumos,
        recetas: masterCatalog.recetas || []
      });
      return;
    }

    if (precioNuevoUsd !== precioAnteriorUsd) recordarCambioPropio({ precio: { [insObj.id]: precioNuevoUsd } });

    if (Math.abs(precioNuevoUsd - precioAnteriorUsd) > 0.01) {
      const propId = `prop-precio-${insObj.id}-${currentAccount?.id || 'usr'}`;
      const propPrecio = {
        id: propId,
        tipoPropuesta: 'PRECIO_INSUMO',
        status: 'PENDIENTE',
        insumoId: insObj.id,
        insumoNombre: insObj.nombre,
        insumoUnidad: insObj.unidad || 'u',
        precioAnteriorUsd,
        precioNuevoUsd,
        ownerId: currentAccount?.id || 'anon',
        ownerEmail: currentAccount?.email || '',
        ownerNombre: config.empresaNombre || currentAccount?.nombre || 'Empresa',
        createdAt: new Date().toISOString()
      };

      setProposals((prev) => [propPrecio, ...prev.filter((p) => p.id !== propId)]);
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

  const cambiosEmpresas = useMemo(
    () =>
      isAdminSession
        ? listarCambiosDeEmpresas({ cuentas: registeredUsers, propuestas: proposals, catalogo: masterCatalog })
        : [],
    [isAdminSession, registeredUsers, proposals, masterCatalog]
  );

  const preciosParaRevisar = useMemo(
    () =>
      isAdminSession ? listarPreciosParaRevisar(masterCatalog, config.tcUyu, systemSettings?.preciosRevisados) : null,
    [isAdminSession, masterCatalog, config.tcUyu, systemSettings?.preciosRevisados]
  );

  const guardarPrecioRevisado = async (insumo, precioUsd) => {
    const precio = Number(precioUsd.toFixed(4));
    const anterior = masterCatalog;
    const guardado = await persistirCatalogoMaestroGlobal({
      insumos: cambiarInsumoMaestro(masterCatalog.insumos, insumo.id, { precio, actualizado: HOY_ISO }),
      recetas: masterCatalog.recetas || []
    });
    if (!guardado) {
      setMasterCatalog(anterior);
      mostrarToast('No se pudo guardar en la nube. Probá de nuevo.', 'warn');
      return;
    }
    setCustomInsumoPrices((prev) => ({ ...prev, [insumo.id]: precio }));
    mostrarToast(`Precio de "${insumo.nombre}" guardado`);
  };

  // Deja anotado que el administrador ya vio este cambio. Si la empresa lo vuelve a cambiar, aparece otra vez.
  const marcarCambioRevisado = async (cambio, status) => {
    const revision = {
      ...(cambio.propuesta || {
        id: cambio.id,
        tipoPropuesta: 'RECETA_EDITADA',
        ownerId: cambio.ownerId,
        ownerNombre: cambio.empresa,
        createdAt: cambio.fecha || new Date().toISOString()
      }),
      ...(cambio.receta && { receta: cambio.receta }),
      status,
      reviewedAt: new Date().toISOString()
    };
    if (db) await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', revision.id), revision);
    setProposals((prev) => {
      const next = [revision, ...prev.filter((p) => p.id !== revision.id)];
      if (!db) {
        try {
          localStorage.setItem('presu_proposals_v4', JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  };

  const resolverCambioEmpresa = async (cambio, aprobar) => {
    try {
      if (aprobar) {
        const guardado = await persistirCatalogoMaestroGlobal(catalogoConCambioAprobado(masterCatalog, cambio));
        if (!guardado) throw new Error('catálogo sin guardar');
      }
      await marcarCambioRevisado(cambio, aprobar ? 'APROBADO' : 'MANTENIDO_PRIVADO');
      mostrarToast(
        aprobar
          ? `"${cambio.titulo}" aprobado: ya vale para todas las empresas`
          : `"${cambio.titulo}" queda solo para ${cambio.empresa}`
      );
    } catch (err) {
      console.warn('No se pudo resolver el cambio:', err);
      mostrarToast('No se pudo guardar en la nube. Revisá la conexión y probá de nuevo', 'warn');
    }
  };

  // ============================================================================
  // PANTALLA INDEPENDIENTE UNIFICADA DE SUB-RUBRO (CREAR NUEVO Y EDITAR EXISTENTE)
  // ============================================================================
  const insumosSoloMateriales = useMemo(
    () => insumosEfectivos.filter((i) => !esInsumoManoDeObra(i)),
    [insumosEfectivos]
  );

  const insumosSoloMO = useMemo(() => {
    return insumosEfectivos
      .filter((i) => esInsumoManoDeObra(i))
      .sort((a, b) => prioridadOrdenInsumo(a) - prioridadOrdenInsumo(b));
  }, [insumosEfectivos]);

  const abrirEditorSubrubroNuevo = (nombreInicial = '') => {
    setEditorSubModo('NEW');
    setEditorSubMoneda(config.moneda === 'URU' ? 'URU' : 'USD');
    setFiltroRefNuevoSub('');
    setMostrarListaRefNuevoSub(false);
    setRefUsadaNombre('');
    setEditorSubForm({
      recetaId: null,
      subrubroObraId: null,
      codigo: `SUB-${recetasEfectivas.length + 1}`,
      nombre: String(nombreInicial || '').trim(),
      rubroPadre: '03. Mampostería y Cerramientos',
      unidad: 'm²',
      cantidadRubro: 1,
      modoCarga: 'UNIDAD',
      componentes: []
    });
    setEditorLineaFocoId(null);
    setEditorNuevoInsumoOpen(false);
    setEditorNuevoInsumoForm(INSUMO_NUEVO_VACIO);
    setEditorSubOpen(true);
  };

  // Carga los materiales y mano de obra de un rubro existente como punto de partida para crear uno nuevo
  const aplicarRubroDeReferenciaEnNuevo = (recRef) => {
    if (!recRef) return;
    const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
    const buscarInsumo = (insId) => {
      if (!insId) return null;
      if (insMap.has(insId)) return insMap.get(insId);
      return (
        insumosEfectivos.find(
          (i) => Array.isArray(i.idsAnteriores) && i.idsAnteriores.includes(insId)
        ) || null
      );
    };

    const cantRef = Math.max(0.0001, parseNumeroSeguro(editorSubForm.cantidadRubro) || 1);
    const compsCopiados = (recRef.insumos || []).map((linea, idx) => {
      const ins = buscarInsumo(linea.insumoId);
      const esMO = esInsumoManoDeObra(ins);
      const cantUnit = parseNumeroSeguro(linea.cantidad);
      return {
        id: `comp-ref-${Date.now()}-${idx}`,
        tipo: esMO ? 'MO' : 'MAT',
        insumoId: ins?.id || linea.insumoId || '',
        filtroTexto: ins?.nombre || '',
        cantPorUnidad: cantUnit,
        cantTotal: Number((cantUnit * cantRef).toFixed(4))
      };
    });

    setEditorSubForm((prev) => ({
      ...prev,
      nombre: prev.nombre?.trim() ? prev.nombre : `${recRef.rubro} (variante)`,
      rubroPadre: recRef.rubroPadre || inferirRubroPadre(recRef),
      unidad: recRef.unidad || 'm²',
      componentes: ordenarComponentesReceta(compsCopiados, insumosEfectivos)
    }));
    setRefUsadaNombre(recRef.rubro);
    setFiltroRefNuevoSub(recRef.rubro);
    setMostrarListaRefNuevoSub(false);
    mostrarToast(`Referencia cargada: "${recRef.rubro}". Corregí el material diferente y tocá Terminar.`);
  };

  const abrirEditorSubrubroExistente = (rec, subrubroObraId = null, cantidadInicial = 1) => {
    if (!rec) return;
    const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
    const buscarInsumo = (insId) => {
      if (!insId) return null;
      if (insMap.has(insId)) return insMap.get(insId);
      return (
        insumosEfectivos.find(
          (i) => Array.isArray(i.idsAnteriores) && i.idsAnteriores.includes(insId)
        ) || null
      );
    };

    const cantRef = Math.max(0.0001, parseNumeroSeguro(cantidadInicial) || 1);
    const comps = (rec.insumos || []).map((linea, idx) => {
      const ins = buscarInsumo(linea.insumoId);
      const esMO = esInsumoManoDeObra(ins);
      const cantUnit = parseNumeroSeguro(linea.cantidad);
      return {
        id: `comp-ed-${Date.now()}-${idx}`,
        tipo: esMO ? 'MO' : 'MAT',
        insumoId: ins?.id || linea.insumoId || '',
        filtroTexto: ins?.nombre || '',
        cantPorUnidad: cantUnit,
        cantTotal: Number((cantUnit * cantRef).toFixed(4))
      };
    });

    setEditorSubModo('EDIT');
    setEditorSubMoneda(config.moneda === 'URU' ? 'URU' : 'USD');
    setEditorSubForm({
      recetaId: rec.id,
      subrubroObraId,
      codigo: rec.codigo || `SUB-${recetasEfectivas.length + 1}`,
      nombre: rec.rubro || '',
      rubroPadre: rec.rubroPadre || inferirRubroPadre(rec),
      unidad: rec.unidad || 'm²',
      cantidadRubro: cantRef,
      modoCarga: 'UNIDAD',
      componentes: ordenarComponentesReceta(comps, insumosEfectivos)
    });
    setEditorLineaFocoId(null);
    setEditorNuevoInsumoOpen(false);
    setEditorNuevoInsumoForm(INSUMO_NUEVO_VACIO);
    setEditorSubOpen(true);
  };

  const abrirEditorDesdePresupuesto = (sr) => {
    if (!sr) return;
    const recEncontrada =
      (sr.recetaId && recMapGlobal.get(sr.recetaId)) ||
      recetasEfectivas.find(
        (r) =>
          normalizarTexto(r.rubro) === normalizarTexto(sr.nombre) &&
          normalizarTexto(r.unidad) === normalizarTexto(sr.unidad)
      ) || {
        id: sr.recetaId || `rec-custom-${Date.now()}`,
        codigo: sr.codigo || `SUB-${recetasEfectivas.length + 1}`,
        rubroPadre: sr.rubroPadre || '03. Mampostería y Cerramientos',
        rubro: sr.nombre || '',
        unidad: sr.unidad || 'm²',
        rendimientoHs: 0,
        scope: sr.scope || 'PRIVATE',
        insumos: []
      };

    if (esDestinoEstructura(sr) && recEncontrada.insumos.length) {
      // Se abre con los perfiles cargados y los totales de esos kg
      const composicion = composicionDeEstructura(recEncontrada, sr);
      abrirEditorSubrubroExistente({ ...recEncontrada, insumos: composicion.insumos }, sr.id, parseNumeroSeguro(sr.cantidad) || 1);
      setEditorSubForm((p) => ({
        ...p,
        modoCarga: 'TOTAL',
        aReceta: composicion.aReceta,
        componentes: p.componentes.map((c) => ({ ...c, cantTotal: Number(c.cantTotal.toFixed(2)) }))
      }));
      return;
    }
    abrirEditorSubrubroExistente(recEncontrada, sr.id, parseNumeroSeguro(sr.cantidad) || 1);
  };

  const agregarFilaMaterialEnEditor = () => {
    const cantRubro = Math.max(0.0001, parseNumeroSeguro(editorSubForm.cantidadRubro) || 1);
    const nuevaId = `comp-mat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setEditorSubForm((prev) => ({
      ...prev,
      componentes: [
        ...prev.componentes,
        {
          id: nuevaId,
          tipo: 'MAT',
          insumoId: '',
          filtroTexto: '',
          cantPorUnidad: 1,
          cantTotal: Number((1 * cantRubro).toFixed(3))
        }
      ]
    }));
    setEditorLineaFocoId(nuevaId);
  };

  const agregarFilaMOEnEditor = (rolPreferido = 'OFICIAL') => {
    const cantRubro = Math.max(0.0001, parseNumeroSeguro(editorSubForm.cantidadRubro) || 1);
    const insDefault =
      insumosSoloMO.find((i) => {
        const t = normalizarTexto(i.nombre || '');
        if (rolPreferido === 'PEON') return i.esPeonMatriz || t.includes('peon');
        if (rolPreferido === 'INSTALADOR') return i.esInstaladorMatriz || t.includes('instalador');
        if (rolPreferido === 'CAPATAZ') return i.esCapatazMatriz || t.includes('capataz');
        return i.esOficialMatriz || t.includes('oficial');
      }) || insumosSoloMO[0];

    const nuevaId = `comp-mo-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setEditorSubForm((prev) => ({
      ...prev,
      componentes: ordenarComponentesReceta(
        [
          ...prev.componentes,
          {
            id: nuevaId,
            tipo: 'MO',
            insumoId: insDefault?.id || '',
            filtroTexto: insDefault?.nombre || '',
            cantPorUnidad: 1,
            cantTotal: Number((1 * cantRubro).toFixed(3))
          }
        ],
        insumosEfectivos
      )
    }));
    setEditorLineaFocoId(null);
  };

  const actualizarCantidadRubroEnEditor = (nuevaCant) => {
    setEditorSubForm((prev) => ({
      ...prev,
      cantidadRubro: nuevaCant,
      // Cambiar la cantidad de verificación NUNCA altera el rendimiento por unidad (cantPorUnidad);
      // siempre conserva el rendimiento unitario y recalcula el total para esa cantidad.
      componentes: prev.componentes.map((c) => ({
        ...c,
        cantTotal: Number((parseNumeroSeguro(c.cantPorUnidad) * nuevaCant).toFixed(3))
      }))
    }));
  };

  const actualizarComponenteEnEditor = (compId, campoEditado, val) => {
    const cantRubro = Math.max(0.0001, parseNumeroSeguro(editorSubForm.cantidadRubro) || 1);
    setEditorSubForm((prev) => ({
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
          cantPorUnidad: Number((val / cantRubro).toFixed(prev.aReceta ? 6 : 4))
        };
      })
    }));
  };

  const crearInsumoNuevoDesdeEditor = async () => {
    const nombre = String(editorNuevoInsumoForm.nombre || '').trim();
    if (!nombre) {
      mostrarToast('Ingresá el nombre del insumo nuevo', 'warn');
      return;
    }

    const tcActual = parseNumeroSeguro(config.tcUyu) || 42.5;
    const factorEd = editorSubMoneda === 'URU' ? tcActual : 1;
    const precioUsd = (parseNumeroSeguro(editorNuevoInsumoForm.precio) || 0) / factorEd;
    const esMO = editorNuevoInsumoForm.tipo === 'MO';
    const maxOrdenMat = Math.max(2, ...insumosEfectivos.map((i) => Number(i.ordenMatriz) || 0));

    const nuevoIns = {
      id: `ins-f2-${Date.now()}`,
      codigo: `${esMO ? 'MO' : 'MAT'}-${insumosEfectivos.length + 1}`,
      familia: esMO ? 'Mano de Obra' : inferirFamiliaDesdeNombreMaterial(nombre),
      nombre,
      unidad: esMO ? 'hs' : editorNuevoInsumoForm.unidad || 'u',
      precio: Number(precioUsd.toFixed(4)),
      ordenMatriz: maxOrdenMat + 1,
      vigenciaDias: 60,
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
      recordarCambioPropio({ insumo: nuevoIns });
    }

    const cantRubro = Math.max(0.0001, parseNumeroSeguro(editorSubForm.cantidadRubro) || 1);
    const cantIngresada = parseNumeroSeguro(editorNuevoInsumoForm.cantidad) || 1;
    const cantPorUnidad =
      editorSubForm.modoCarga === 'TOTAL'
        ? Number((cantIngresada / cantRubro).toFixed(4))
        : cantIngresada;
    const cantTotal =
      editorSubForm.modoCarga === 'TOTAL'
        ? cantIngresada
        : Number((cantIngresada * cantRubro).toFixed(3));

    setEditorSubForm((prev) => ({
      ...prev,
      componentes: ordenarComponentesReceta(
        [
          ...prev.componentes,
          {
            id: `comp-new-${Date.now()}`,
            tipo: esInsumoManoDeObra(nuevoIns) ? 'MO' : 'MAT',
            insumoId: nuevoIns.id,
            filtroTexto: nuevoIns.nombre,
            cantPorUnidad,
            cantTotal
          }
        ],
        [...insumosEfectivos, nuevoIns]
      )
    }));

    setEditorNuevoInsumoForm(INSUMO_NUEVO_VACIO);
    setEditorNuevoInsumoOpen(false);
    mostrarToast(`"${nuevoIns.nombre}" agregado al catálogo (Fila 2) y sumado al sub-rubro`);
  };

  const terminarYGuardarEditorSubrubro = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const nombreLimpio = String(editorSubForm.nombre || '').trim();
    if (!nombreLimpio) {
      mostrarToast('Ingresá el nombre del sub-rubro', 'warn');
      return;
    }

    const compsValidos = (editorSubForm.componentes || []).filter((c) => Boolean(c.insumoId));
    if (compsValidos.length === 0) {
      mostrarToast('Agregá al menos un material (+ Mat) o mano de obra (+ MO)', 'warn');
      return;
    }

    const ownerId = currentAccount?.id || 'anon';
    const ownerEmail = currentAccount?.email || '';
    const ownerNombre = config.empresaNombre || currentAccount?.nombre || 'Empresa';
    const rubroPadreElegido =
      String(editorSubForm.rubroPadre || '03. Mampostería y Cerramientos').trim();

    const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
    let horasPorUnidad = 0;
    const insumosEditados = compsValidos.map((c) => ({ insumoId: c.insumoId, cantidad: parseNumeroSeguro(c.cantPorUnidad) }));
    const insumosReceta = (editorSubForm.aReceta?.(insumosEditados) || insumosEditados).map((c) => {
      const ins = insMap.get(c.insumoId);
      const cantUnit = c.cantidad;
      if (ins && esInsumoManoDeObra(ins)) {
        horasPorUnidad +=
          normalizarTexto(ins.unidad) === 'jornal' ? cantUnit * 8 : cantUnit;
      }
      return {
        insumoId: c.insumoId,
        cantidad: cantUnit
      };
    });

    if (editorSubModo === 'EDIT' && editorSubForm.recetaId) {
      const original = recetasEfectivas.find((r) => r.id === editorSubForm.recetaId) || {};
      const editada = {
        ...original,
        id: editorSubForm.recetaId,
        codigo: editorSubForm.codigo || original.codigo || 'SUB',
        rubroPadre: rubroPadreElegido,
        rubro: nombreLimpio,
        unidad: editorSubForm.unidad || 'm²',
        rendimientoHs: Number(horasPorUnidad.toFixed(2)),
        insumos: insumosReceta,
        scope: isAdminSession ? 'GLOBAL' : original.scope || 'PRIVATE',
        ownerId: original.ownerId || ownerId
      };

      if (isAdminSession) {
        const nextRecs = (masterCatalog.recetas || []).some((r) => r.id === editada.id)
          ? (masterCatalog.recetas || []).map((r) => (r.id === editada.id ? editada : r))
          : [...(masterCatalog.recetas || []), editada];
        await persistirCatalogoMaestroGlobal({
          insumos: masterCatalog.insumos || [],
          recetas: nextRecs
        });
        setCustomRecetasExtra((prev) =>
          prev.some((x) => x.id === editada.id)
            ? prev.map((x) => (x.id === editada.id ? editada : x))
            : prev
        );
      } else {
        const cambioPropio = {
          ...(nombreLimpio !== original.rubro && { nombre: nombreLimpio }),
          ...(rubroPadreElegido !== original.rubroPadre && { rubroPadre: rubroPadreElegido })
        };
        if (Object.keys(cambioPropio).length && (masterCatalog.recetas || []).some((r) => r.id === editada.id)) {
          guardarNombrePropio('recetas', editada.id, cambioPropio);
        }
        setCustomRecetasExtra((prev) => {
          const existe = prev.some((x) => x.id === editada.id);
          return existe ? prev.map((x) => (x.id === editada.id ? editada : x)) : [...prev, editada];
        });
        recordarCambioPropio({ receta: editada });
      }

      const nuevoDesglose = calcularDesgloseUnitarioReceta(editada);
      setSubrubrosObra((prev) =>
        prev.map((x) => {
          const coincide =
            x.recetaId === editada.id ||
            (editorSubForm.subrubroObraId && x.id === editorSubForm.subrubroObraId);
          if (!coincide) return x;
          return {
            ...x,
            recetaId: editada.id,
            nombre: editada.rubro,
            rubroPadre: editada.rubroPadre,
            unidad: editada.unidad,
            precioUnitario: Number(nuevoDesglose.unitarioConBeneficio.toFixed(2)),
            precioManualUsd: null
          };
        })
      );

      setEditorSubOpen(false);
      mostrarToast(`Sub-rubro "${nombreLimpio}" actualizado`);
      return;
    }

    // MODO 'NEW': crea la receta y la carga automáticamente al presupuesto de la obra
    const maxOrdenRec = Math.max(
      0,
      ...(masterCatalog.recetas || []).map((r) => Number(r.ordenMatriz) || 0)
    );
    const recetaIdNueva = 'rec-custom-' + Date.now();
    const nuevaReceta = {
      id: recetaIdNueva,
      codigo: editorSubForm.codigo?.trim() || `SUB-${recetasEfectivas.length + 1}`,
      rubroPadre: rubroPadreElegido,
      rubro: nombreLimpio,
      unidad: editorSubForm.unidad || 'm²',
      rendimientoHs: Number(horasPorUnidad.toFixed(2)),
      ordenMatriz: maxOrdenRec + 1,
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
      recordarCambioPropio({ receta: nuevaReceta });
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

    if (!isAdminSession) {
      const desglose = calcularDesgloseUnitarioReceta(nuevaReceta);
      const cantObra = parseNumeroSeguro(editorSubForm.cantidadRubro) || 1;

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
    }

    setEditorSubOpen(false);
    setBusquedaSubrubro('');
    mostrarToast(
      isAdminSession
        ? 'Sub-rubro guardado al final de la matriz'
        : 'Sub-rubro guardado, cargado a la obra y enviado a validación Admin'
    );
  };

  // ============================================================================
  // ACCIONES DE PRESUPUESTO Y CALCULADORA CENTRAL
  // ============================================================================
  const agregarSubrubroDirectoAlPresupuesto = () => {
    if (!subSeleccionadoObj) {
      mostrarToast('Elegí primero un sub-rubro del buscador', 'warn');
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

  // Deja en el presupuesto los kg de cada parte de la estructura, con sus perfiles como respaldo
  const guardarEstructura = (partes) => {
    setSubrubrosObra((prev) => {
      let lista = prev;
      partes.forEach(({ recetaId, cantidad, referenciasCalc }, i) => {
        const cargado = lista.find((x) => x.recetaId === recetaId && esDestinoEstructura(x));
        const cat = catalogoSubrubros.find((x) => x.recetaId === recetaId);
        if (!referenciasCalc.length) {
          if (cargado) lista = lista.filter((x) => x !== cargado);
          return;
        }
        if (cargado) {
          lista = lista.map((x) => (x === cargado ? { ...x, nombre: cat?.nombre || x.nombre, cantidad, referenciasCalc } : x));
          return;
        }
        if (!cat) return;
        lista = [...lista, {
          id: `sr-${Date.now()}-${i}`,
          codigo: cat.codigo || 'SUB',
          nombre: cat.nombre,
          rubroPadre: cat.rubroPadre,
          unidad: cat.unidad,
          cantidad,
          precioUnitario: Number(cat.unitarioConBeneficio) || 0,
          precioManualUsd: null,
          recetaId,
          referenciasCalc,
          scope: cat.scope || 'GLOBAL'
        }];
      });
      return lista;
    });
    setEstructuraOpen(null);
    setVistaActiva(0);
    mostrarToast('Estructura guardada: los kg en el presupuesto y los perfiles en Insumos');
  };

  const abrirCalculadoraParaCatalogo = (itemCat) => {
    if (esDestinoEstructura(itemCat)) return setEstructuraOpen({ parte: parteDeReceta(itemCat.recetaId), nueva: true });
    const pUnitUsd =
      subSeleccionadoId === itemCat.recetaId && precioSeleccionadoDisplay > 0
        ? precioSeleccionadoDisplay / (factorMoneda || 1)
        : Number(itemCat.unitarioConBeneficio.toFixed(4));
    const esGalv = normalizarTexto(itemCat.nombre).includes('galvaniz');
    const perfilDefault = esGalv
      ? BIBLIOTECA_PERFILES_METALICOS.find((p) => p.id === 'c-galv-120x50x2.0')
      : BIBLIOTECA_PERFILES_METALICOS.find((p) => p.id === 'ipn-160');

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
    setCalcPerfilFocoIdx(null);
    setCalcRefs([
      {
        id: 'ref-' + Date.now(),
        referencia: tipoDimensionUnidad(itemCat.unidad) === 'KG' ? 'V1 / P1' : 'Ref 1',
        veces: '1',
        largo: tipoDimensionUnidad(itemCat.unidad) === 'KG' ? '4' : '1',
        ancho: '1',
        alto: '0.2',
        perfilNombre: perfilDefault?.nombre || '',
        pesoKgM: String(perfilDefault?.pesoKgM ?? 17.9),
        largoBarra: perfilDefault?.largoBarra || 12,
        tipoPerfil: perfilDefault?.tipo || 'HIERRO'
      }
    ]);
    setCalcOpen(true);
  };

  const abrirCalculadoraParaSubrubroCargado = (sr) => {
    if (esDestinoEstructura(sr)) return setEstructuraOpen({ parte: parteDeReceta(sr.recetaId) });
    const esGalv = normalizarTexto(sr.nombre).includes('galvaniz');
    const perfilDefault = esGalv
      ? BIBLIOTECA_PERFILES_METALICOS.find((p) => p.id === 'c-galv-120x50x2.0')
      : BIBLIOTECA_PERFILES_METALICOS.find((p) => p.id === 'ipn-160');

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
    setCalcPerfilFocoIdx(null);
    if (Array.isArray(sr.referenciasCalc) && sr.referenciasCalc.length > 0) {
      setCalcRefs(
        sr.referenciasCalc.map((r) => ({
          ...r,
          veces: String(r.veces ?? '1'),
          largo: String(r.largo ?? '1'),
          ancho: String(r.ancho ?? '1'),
          alto: String(r.alto ?? '1'),
          perfilNombre: r.perfilNombre ?? '',
          pesoKgM: String(r.pesoKgM ?? '0'),
          largoBarra: parseNumeroSeguro(r.largoBarra) || 12,
          tipoPerfil: r.tipoPerfil || 'HIERRO'
        }))
      );
    } else {
      const tipo = tipoDimensionUnidad(sr.unidad);
      setCalcRefs([
        {
          id: 'ref-' + Date.now(),
          referencia: sr.nombre,
          veces: tipo === 'U' ? String(sr.cantidad ?? '1') : '1',
          largo: tipo === 'U' ? '1' : tipo === 'KG' ? '4' : String(sr.cantidad ?? '1'),
          ancho: '1',
          alto: '1',
          perfilNombre: tipo === 'KG' ? perfilDefault?.nombre || '' : '',
          pesoKgM: tipo === 'KG' ? String(perfilDefault?.pesoKgM ?? 17.9) : '0',
          largoBarra: tipo === 'KG' ? perfilDefault?.largoBarra || 12 : 12,
          tipoPerfil: tipo === 'KG' ? perfilDefault?.tipo || 'HIERRO' : 'HIERRO'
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

  const crearNuevaObraCloud = async () => {
    if (!fbUser || !currentAccount || !coleccionObrasCuenta) return;
    guardarObraPendienteYa();
    const nuevoCodigo = Math.max(580, ...userWorks.map((w) => Number(w.config?.codigo) || 580)) + 1;
    const nuevaId = 'obra_' + Date.now();
    const nuevaData = {
      ownerAccountId: currentAccount.id,
      ownerEmail: currentAccount.email,
      firebaseUid: fbUser.uid,
      config: {
        ...INITIAL_CONFIG,
        // La obra abierta puede tener cambios que todavía no llegaron a la lista
        ...ajustesDelUltimoPresupuesto(userWorks.map((w) => (w.id === activeWorkId ? config : w.config))),
        codigo: nuevoCodigo,
        proyecto: '',
        comitente: '',
        // Los datos de empresa arrancan vacíos y son solo de esta obra
        empresaPorObra: true,
        fechaPresupuesto: HOY_ISO
      },
      ...sumarCatalogoPropio({}, companyProfile.catalogoPropio),
      preciosFijados: null,
      recetaOverrides: {},
      subrubrosObra: [],
      ganttPlan: {},
      updatedAt: new Date().toISOString()
    };

    if (db) {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', coleccionObrasCuenta, nuevaId), nuevaData);
    } else {
      setUserWorks(
        modificarObrasLocales(coleccionObrasCuenta, (lista) => [{ id: nuevaId, ...nuevaData }, ...lista])
      );
    }
    cargarObraEnMemoria({ id: nuevaId, ...nuevaData });
    setModalMisObrasOpen(false);
    setVistaActiva(6);
    window.scrollTo(0, 0);
    mostrarToast(`Presupuesto #${nuevoCodigo} creado: completá los datos de la obra`);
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
        versionPdf: 1,
        proyecto: `${obra.config?.proyecto || 'OBRA'} (COPIA)`,
        fechaPresupuesto: HOY_ISO
      },
      updatedAt: new Date().toISOString()
    };
    if (db) {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', coleccionObrasCuenta, nuevaId), copia);
    } else {
      setUserWorks(
        modificarObrasLocales(coleccionObrasCuenta, (lista) => [{ id: nuevaId, ...copia }, ...lista])
      );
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
    if (obraId === activeWorkIdRef.current) {
      // Un guardado pendiente (también el que hace "Salir") volvería a crear la obra borrada
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      guardadoObraPendienteRef.current = null;
    }
    if (db) {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', coleccionObrasCuenta, obraId));
    } else {
      setUserWorks(
        modificarObrasLocales(coleccionObrasCuenta, (lista) => lista.filter((w) => w.id !== obraId))
      );
    }
    if (obraId === activeWorkIdRef.current) {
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

  const quitarDelCatalogo = async (tipo, item) => {
    const usos = tipo === 'insumos'
      ? recetasEfectivas.filter((r) => (r.insumos || []).some((c) => c.insumoId === item.id)).length : 0;
    if (!window.confirm(`¿Quitar "${item.nombre || item.rubro}" del catálogo?${usos ? ` Lo usan ${usos} sub-rubros.` : ''}`)) return;
    await persistirCatalogoMaestroGlobal({
      insumos: masterCatalog.insumos || [],
      recetas: masterCatalog.recetas || [],
      [tipo]: (masterCatalog[tipo] || []).filter((x) => x.id !== item.id)
    });
  };

  const eliminarEmpresa = async (u) => {
    if (u.id === 'acc_admin_obra') return;
    if (!window.confirm(`¿Eliminar ${u.email} y TODOS sus presupuestos? No se puede deshacer.`)) return;
    const col = `works_${String(u.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    try {
      if (db) {
        const snap = await getDocs(collection(db, 'artifacts', appId, 'public', 'data', col));
        for (const d of snap.docs) await deleteDoc(d.ref);
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', u.id));
      } else {
        localStorage.removeItem(`presu_${col}`);
        localStorage.setItem('presu_reg_users_v4', JSON.stringify(registeredUsers.filter((x) => x.id !== u.id)));
      }
      setRegisteredUsers((p) => p.filter((x) => x.id !== u.id));
      mostrarToast('Empresa eliminada');
    } catch {
      mostrarToast('No se pudo eliminar la empresa', 'warn');
    }
  };

  const imprimirPdfEmpresa = (obra) => {
    const cfg = { ...INITIAL_CONFIG, ...(obra.config || {}) };
    const n = parseNumeroSeguro;
    const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const cuenta = registeredUsers.find((u) => u.id === obra.ownerAccountId) || {};
    const perfil = cuenta.companyProfile || {};
    const empresa = empresaParaImprimir(cfg, perfil, cuenta);
    const dato = (k) => empresa[k];
    const { datos, ctx, totales } = calcularObraGuardada(obra, masterCatalog);
    const total = totales.sumaSubtotales;
    const llss = totales.llssMonto;
    const iva = totales.ivaMonto;
    const grupos = new Map();
    datos.subrubrosObra.forEach((s) => {
      const m = metricasDeSubrubro(s, ctx);
      const rubro = normalizarRubroPadre(s.rubroPadre) || '13. Equipamiento y exteriores';
      if (!grupos.has(rubro)) grupos.set(rubro, []);
      grupos.get(rubro).push({ s, cant: m.cant, unit: m.pUnitUsd, importe: m.subUsd, ll: m.llssUsd });
    });
    const $ = (v) => formatMoney(v, cfg, 0);
    const factor = obtenerFactorMoneda(cfg);
    let nro = 0;
    const filas = [...grupos].sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true })).map(([rubro, items]) =>
      `<tr class="rubro"><td colspan="5">${esc(rubro)}</td><td class="d">${$(items.reduce((a, x) => a + x.importe, 0))}</td><td class="d">${$(items.reduce((a, x) => a + x.ll, 0))}</td></tr>` +
      items.map((x) => `<tr><td>${++nro}</td><td>${esc(x.s.nombre)}</td><td>${esc(x.s.unidad)}</td><td class="d">${x.cant.toLocaleString('es-UY')}</td><td class="d">${simboloMoneda(cfg.moneda)} ${(x.unit * factor).toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td><td class="d">${$(x.importe)}</td><td class="d">${$(x.ll)}</td></tr>`).join('')
    ).join('');
    const fila = (t, v, extra = '') => `<tr class="tot"><td colspan="5" class="d">${t}</td><td class="d">${v}</td><td class="d">${extra}</td></tr>`;
    const logo = perfil.empresaLogo ? `<img src="${esc(perfil.empresaLogo)}" style="max-height:60px;max-width:160px">` : '';
    const w = window.open('', '_blank');
    if (!w) return mostrarToast('Permití las ventanas emergentes', 'warn');
    w.document.write(`<meta charset="utf-8"><title>${esc(nombrePdf('presupuesto', cfg))}</title>
<style>@page{size:A4 portrait;margin:12mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:9px Arial,sans-serif;color:#171717;margin:0}table{width:100%;border-collapse:collapse}
td,th{padding:5px 6px;border-bottom:1px solid #ddd;text-align:left}.d{text-align:right;white-space:nowrap}
th{font-size:7.5px;text-transform:uppercase;border-bottom:2px solid #111}
.rubro td{background:#404040;color:#fff;font-weight:bold;text-transform:uppercase}
.tot td{font-weight:bold;border:0}.fin td{font-size:10.5px;border-top:2px solid #111}
.cab{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #111;padding-bottom:12px}
.cli{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:10px 0;border-bottom:1px solid #bbb;margin-bottom:12px}</style>
<div class="cab"><div style="display:flex;gap:14px">${logo}<div><b style="font-size:12px;text-transform:uppercase">${esc(dato('empresaNombre'))}</b><br>${dato('empresaRut') ? `RUT: ${esc(dato('empresaRut'))}<br>` : ''}${esc(dato('empresaDireccion'))}<br>${esc(dato('empresaTelefono'))} ${esc(dato('empresaCorreo'))}</div></div>
<div class="d">PRESUPUESTO N° ${esc(cfg.codigo)}<br><b style="font-size:11px">${esc(cfg.proyecto)}</b><br>Fecha: ${esc(cfg.fechaPresupuesto)}<br>Moneda: ${etiquetaMonedaCompleta(cfg.moneda)}</div></div>
<div class="cli">${[['Cliente', cfg.comitente], ['Ubicación / Domicilio', cfg.domicilio], ['Teléfono', cfg.telefono], ['Correo', cfg.correo]].map(([t, v]) => `<div>${t}<br><b>${esc(v || '—')}</b></div>`).join('')}</div>
<table><thead><tr><th>N°</th><th>Sub-rubro</th><th>Unidad</th><th class="d">Cantidad</th><th class="d">Unitario</th><th class="d">Subtotal</th><th class="d">LLSS</th></tr></thead><tbody>${filas}
${fila('Subtotales', $(total), $(llss))}${fila(`Leyes sociales LLSS (${n(cfg.llssPct)}% s/ mano de obra)`, $(llss))}${fila(`IVA (${n(cfg.ivaPct)}%)`, $(iva))}
<tr class="tot fin"><td colspan="5" class="d">TOTAL PRESUPUESTO DE OBRA</td><td class="d">${$(total + llss + iva)}</td><td></td></tr></tbody></table>`);
    w.document.close();
    setTimeout(() => w.print(), 400);
  };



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
          onLoginSuccess={(cuenta, comoAdmin, aviso, conFallas) => {
            setCurrentAccount(cuenta);
            setIsAdminSession(Boolean(comoAdmin));
            setVistaActiva(comoAdmin ? 5 : 0);
            mostrarToast(
              aviso || (comoAdmin ? 'Sesión iniciada como Administrador' : `Bienvenido, ${cuenta.nombre}`),
              conFallas ? 'warn' : 'ok'
            );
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

  const avisosAdmin = cambiosEmpresas.length + (preciosParaRevisar?.total || 0);
  const navItems = isAdminSession
    ? [
        { id: 5, label: `Admin${avisosAdmin ? ` (${avisosAdmin})` : ''}`, icon: ShieldCheck, avisos: avisosAdmin },
        { id: 3, label: 'Recetas', icon: Layers },
        { id: 2, label: 'Insumos', icon: Package }
      ]
    : [
        { id: 1, label: 'Mi empresa', icon: Briefcase },
        { id: 6, label: 'Obra', icon: Building2 },
        { id: 0, label: 'Presupuesto', icon: FileText },
        { id: 2, label: 'Insumos', icon: Package },
        { id: 3, label: 'Recetas', icon: Layers },
        { id: 4, label: 'Cronograma Gantt', icon: CalendarRange }
      ];

  const insumosParaMostrar = mostrarTodosInsumos
    ? insumosEfectivos
    : insumosEfectivos.filter((ins) => insumosVinculadosMap.has(ins.id));

  const empresaImpresion = empresaParaImprimir(config, companyProfile, currentAccount);
  const nombreEmpresaImpresion = empresaImpresion.empresaNombre || 'Empresa Constructora';
  const representanteEmpresaImpresion = empresaImpresion.empresaRepresentante;
  const direccionEmpresaImpresion = empresaImpresion.empresaDireccion;
  const rutEmpresaImpresion = empresaImpresion.empresaRut;
  const correoEmpresaImpresion = empresaImpresion.empresaCorreo;
  const telefonoEmpresaImpresion = empresaImpresion.empresaTelefono;

  // Validez del presupuesto en días corridos desde su fecha. Con 0 no se imprime.
  const validezDiasImpresion = Math.max(0, Math.round(Number(config.vigenciaDias ?? INITIAL_CONFIG.vigenciaDias) || 0));

  const etiquetaImprimirActual =
    vistaActiva === 4
      ? 'Imprimir Gantt'
      : vistaActiva === 2
      ? 'Imprimir Insumos'
      : vistaActiva === 3
      ? 'Imprimir Recetas'
      : 'Imprimir';

  const esPresupuestoFijo = !isAdminSession && vistaActiva === 0;

  return (
    <div
      className={`bg-slate-100 print:bg-white text-slate-900 flex ${
        esPresupuestoFijo
          ? 'h-screen overflow-hidden print:h-auto print:overflow-visible'
          : 'min-h-screen'
      }`}
    >
      {/* INPUT OCULTO PARA SUBIR EL LOGO PERMANENTE DE LA EMPRESA */}
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        onChange={manejarSubidaLogoEmpresa}
        className="hidden"
      />

      {/* ====================================================================
          BARRA VERTICAL FLOTANTE CENTRADA A LA IZQUIERDA
          (SOLO SE DESPLIEGA EL BOTÓN SOBRE EL QUE SE APOYA EL MOUSE, POR ENCIMA DEL FORMULARIO)
      ==================================================================== */}
      <aside className="fixed left-2 top-1/2 -translate-y-1/2 z-50 w-12 bg-slate-950/95 backdrop-blur-md text-slate-300 border border-slate-800/90 rounded-2xl shadow-2xl flex flex-col items-center py-2.5 px-1.5 gap-2 print:hidden">
        <div className="flex flex-col items-center gap-1.5 pb-2 border-b border-slate-800 w-full">
          <button
            type="button"
            onClick={cerrarSesion}
            aria-label="Salir"
            className="relative group/btn w-9 h-9 rounded-xl bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white flex items-center justify-center transition"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 -translate-x-1 group-hover/btn:opacity-100 group-hover/btn:translate-x-0 transition-all duration-150 z-50">
              Salir
            </span>
          </button>

          {!isAdminSession && (
            <button
              type="button"
              onClick={imprimirVistaActiva}
              aria-label={etiquetaImprimirActual}
              className="relative group/btn w-9 h-9 rounded-xl bg-slate-800/90 hover:bg-blue-600 text-slate-200 hover:text-white flex items-center justify-center transition"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 -translate-x-1 group-hover/btn:opacity-100 group-hover/btn:translate-x-0 transition-all duration-150 z-50">
                {etiquetaImprimirActual}
              </span>
            </button>
          )}
        </div>

        <nav className="flex flex-col items-center gap-1.5 w-full">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = vistaActiva === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setVistaActiva(item.id)}
                aria-label={item.label}
                className={`relative group/btn w-9 h-9 rounded-xl flex items-center justify-center transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {Icon && <Icon className="w-4 h-4 shrink-0" />}
                {item.avisos > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[11px] font-bold flex items-center justify-center">
                    {item.avisos}
                  </span>
                )}
                <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 -translate-x-1 group-hover/btn:opacity-100 group-hover/btn:translate-x-0 transition-all duration-150 z-50">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="pt-2 border-t border-slate-800 flex flex-col items-center w-full">
          <button
            type="button"
            onClick={() => {
              setPlacaManualIdx(0);
              setModalManualOpen(true);
            }}
            aria-label="Guía rápida"
            className="relative group/btn w-9 h-9 rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white flex items-center justify-center transition"
          >
            <BookOpen className="w-4 h-4 shrink-0 text-blue-400" />
            <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 -translate-x-1 group-hover/btn:opacity-100 group-hover/btn:translate-x-0 transition-all duration-150 z-50">
              Guía
            </span>
          </button>
        </div>
      </aside>

      {/* CONTENEDOR DERECHO PRINCIPAL */}
      <div
        className={`flex-1 min-w-0 flex flex-col pl-16 print:pl-0 ${
          esPresupuestoFijo ? 'h-full overflow-hidden print:h-auto print:overflow-visible' : ''
        }`}
      >
        {/* CABECERA SUPERIOR EN NEGRO A JUEGO CON LA FAJA LATERAL */}
        <header className="bg-slate-950 text-white border-b border-slate-800/80 sticky top-0 z-30 print:hidden">
          <div className="max-w-7xl mx-auto px-4 py-1.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                title="Clic para subir o cambiar el logo permanente de tu empresa"
                className={`group relative h-8 min-w-[74px] max-w-[120px] px-2 rounded-lg border flex items-center justify-center overflow-hidden transition shrink-0 ${
                  companyProfile.empresaLogo
                    ? 'bg-white border-slate-700'
                    : 'bg-slate-900 hover:bg-slate-800 border-slate-700'
                }`}
              >
                {companyProfile.empresaLogo ? (
                  <>
                    <img
                      src={companyProfile.empresaLogo}
                      alt="Logo Empresa"
                      className="max-h-6 max-w-[104px] object-contain"
                    />
                    <span className="absolute inset-0 bg-slate-950/75 opacity-0 group-hover:opacity-100 text-[9px] font-semibold text-white flex items-center justify-center transition">
                      Logo
                    </span>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-300">
                    <Upload className="w-3 h-3" />
                    <span>Subir logo</span>
                  </span>
                )}
              </button>

              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-xs sm:text-sm text-white tracking-tight truncate">
                  {config.proyecto || `Presupuesto N° ${config.codigo}`}
                </span>
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-800 text-blue-300 border border-slate-700 shrink-0">
                  #{config.codigo}
                </span>
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 border border-slate-700 shrink-0">
                  {resumenPlazo(datosGanttCalculados.tareas).dias} días de obra
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-300 shrink-0">
              {syncState === 'guardando' && <Cloud className="w-3.5 h-3.5 text-amber-400 animate-pulse" />}
              {syncState === 'sincronizado' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
              {syncState === 'error' && <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />}
              <span className="hidden sm:inline">
                {syncState === 'guardando' ? 'Guardando' : syncState === 'error' ? 'Error' : 'Sincronizado'}
              </span>
            </div>
          </div>
        </header>

        {/* ====================================================================
            HOJAS DE IMPRESIÓN DEDICADAS SEGÚN LA PÁGINA ACTIVA
        ==================================================================== */}
        {printMode === 'PRESUPUESTO' && (
          <div style={{ zoom: 0.8 }} className="hidden print:block w-full max-w-5xl mx-auto p-6 text-neutral-900 bg-white">
            <div className="flex items-start justify-between gap-6 pb-5 border-b-2 border-neutral-900">
              <div className="flex items-start gap-4">
                {companyProfile.empresaLogo && (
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
                <div className="text-xs text-neutral-600">
                  Plazo de obra: <strong className="text-neutral-900">{resumenPlazo(datosGanttCalculados.tareas).dias} días laborables</strong>
                </div>
                {validezDiasImpresion > 0 && (
                  <div className="text-xs text-neutral-600">
                    Validez:{' '}
                    <strong className="text-neutral-900">
                      {validezDiasImpresion} {validezDiasImpresion === 1 ? 'día' : 'días'} (hasta {sumarDiasIso(config.fechaPresupuesto || HOY_ISO, validezDiasImpresion)})
                    </strong>
                  </div>
                )}
              </div>
            </div>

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
                  let nroCorrido = 0;
                  return rubrosActivosConSubrubros.map((g) => (
                    <React.Fragment key={g.rubroNombre}>
                      <tr className="bg-neutral-700 text-white" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                        <td
                          colSpan={5}
                          className="py-2 px-2 font-extrabold uppercase text-[11px] text-white tracking-wide"
                        >
                          {g.rubroNombre}
                        </td>
                        <td className="py-2 px-2 text-right font-extrabold text-white">
                          {fmtMoney(g.totalRubro)}
                        </td>
                        <td className="py-2 pl-2 text-right font-bold text-white">
                          {fmtMoney(g.llssRubro)}
                        </td>
                      </tr>
                      {g.subrubros.map((sr) => {
                        nroCorrido += 1;
                        const m = calcularMetricasSubrubro(sr);
                        const pUnitPrint = (m.pUnitUsd * factorMoneda).toLocaleString('es-UY', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        });
                        return (
                          <tr key={sr.id}>
                            <td className="py-1.5 pr-2 text-neutral-500">{nroCorrido}</td>
                            <td className="py-1.5 px-2 font-medium text-neutral-950">{sr.nombre}</td>
                            <td className="py-1.5 px-2 text-center text-neutral-600">{sr.unidad}</td>
                            <td className="py-1.5 px-2 text-right text-neutral-900">
                              {m.cant.toLocaleString('es-UY', { maximumFractionDigits: 2 })}
                            </td>
                            <td className="py-1.5 px-2 text-right text-neutral-900">
                              {simboloMoneda(config.moneda)} {pUnitPrint}
                            </td>
                            <td className="py-1.5 px-2 text-right font-semibold text-neutral-950">
                              {fmtMoney(m.subUsd)}
                            </td>
                            <td className="py-1.5 pl-2 text-right text-neutral-700">
                              {fmtMoney(m.llssUsd)}
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  ));
                })()}
              </tbody>
              <tbody className="border-t-2 border-neutral-900 break-inside-avoid">
                <tr>
                  <td
                    colSpan={5}
                    className="pt-2.5 pb-1 px-2 text-right uppercase text-[11px] font-semibold text-neutral-600"
                  >
                    Subtotales
                  </td>
                  <td className="pt-2.5 pb-1 px-2 text-right font-bold text-neutral-950">
                    {fmtMoney(totalesObra.sumaSubtotales)}
                  </td>
                  <td className="pt-2.5 pb-1 pl-2 text-right font-bold text-neutral-800">
                    {fmtMoney(totalesObra.llssMonto)}
                  </td>
                </tr>
                <tr>
                  <td
                    colSpan={5}
                    className="py-1 px-2 text-right uppercase text-[11px] font-semibold text-neutral-600"
                  >
                    Leyes Sociales — LLSS ({config.llssPct || 0}% s/ Mano de Obra)
                  </td>
                  <td className="py-1 px-2 text-right font-semibold text-neutral-900">
                    {fmtMoney(totalesObra.llssMonto)}
                  </td>
                  <td className="py-1 pl-2"></td>
                </tr>
                <tr>
                  <td
                    colSpan={5}
                    className="py-1 px-2 text-right uppercase text-[11px] font-semibold text-neutral-600"
                  >
                    IVA ({config.ivaPct || 0}% — {config.tipoObra === 'ADMINISTRACION' ? 'Administración' : 'Contrato'})
                  </td>
                  <td className="py-1 px-2 text-right font-semibold text-neutral-900">
                    {fmtMoney(totalesObra.ivaMonto)}
                  </td>
                  <td className="py-1 pl-2"></td>
                </tr>
                <tr className="border-t-2 border-neutral-900 text-sm font-extrabold text-neutral-950">
                  <td colSpan={5} className="pt-2 pb-1 px-2 text-right uppercase">
                    Total Presupuesto de Obra
                  </td>
                  <td className="pt-2 pb-1 px-2 text-right whitespace-nowrap">
                    {fmtMoney(totalesObra.totalCostoObra)}
                  </td>
                  <td className="pt-2 pb-1 pl-2"></td>
                </tr>
                {/* La firma va en el mismo bloque que los totales para no quedar sola en otra hoja */}
                <tr>
                  <td colSpan={7} className="pt-20">
                    <div className="ml-auto w-64 border-t border-neutral-900 pt-1.5 text-center text-xs text-neutral-600">
                      {representanteEmpresaImpresion && (
                        <div className="font-semibold text-neutral-950">{representanteEmpresaImpresion}</div>
                      )}
                      {nombreEmpresaImpresion !== representanteEmpresaImpresion && <div>{nombreEmpresaImpresion}</div>}
                      <div className="text-[10px] uppercase tracking-wider text-neutral-500">Firma del representante</div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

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
                  Inicio estimado: <strong>{formatearFechaCorta(config.fechaInicioObra || HOY_ISO)}</strong> · Fecha final: <strong>{formatearFechaCorta(resumenPlazo(datosGanttCalculados.tareas).fin)}</strong> · {resumenPlazo(datosGanttCalculados.tareas).dias} días laborables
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
                          <div style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }} className="h-4 rounded-full bg-blue-200 text-neutral-800 text-[9px] font-bold flex items-center justify-center">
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
                  Fecha: <strong>{config.fechaPresupuesto || HOY_ISO}</strong> (incl. +{config.desperdicioMatPct ?? 5}% desperdicio) · Plazo: {resumenPlazo(datosGanttCalculados.tareas).dias} días laborables
                </div>
              </div>
            </div>

            <table className="w-full text-xs mt-4 border-collapse">
              <thead>
                <tr className="border-b-2 border-neutral-900 text-[10px] uppercase tracking-wider text-neutral-600">
                  <th className="py-2 pr-2 text-left w-10 font-semibold">N°</th>
                  <th className="py-2 px-2 text-left font-semibold">Material / Insumo</th>
                  <th className="py-2 px-2 text-center w-20 font-semibold">Unidad</th>
                  <th className="py-2 pl-2 text-right w-32 font-semibold">Cantidad a Pedir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {materialesImpresionPorTematica.map((grupo) => (
                  <React.Fragment key={grupo.id}>
                    <tr className="break-inside-avoid break-after-avoid bg-neutral-100">
                      <td colSpan={4} className="py-1.5 px-2 font-extrabold text-neutral-950">{grupo.nombre}</td>
                    </tr>
                    {grupo.materiales.map((mat) => (
                      <tr key={mat.id} className="break-inside-avoid">
                        <td className="py-1.5 pr-2 text-neutral-500">{mat.numero}</td>
                        <td className="py-1.5 px-2 font-medium text-neutral-950">{mat.nombre}</td>
                        <td className="py-1.5 px-2 text-center text-neutral-600">{mat.unidad}</td>
                        <td className="py-1.5 pl-2 text-right font-semibold text-neutral-950">
                          {mat.cantidadObra.toLocaleString('es-UY', { maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>

            <TablaAberturas subrubros={subrubrosObra} />

            {listaPerfilesPedidoObra.length > 0 && (
              <div className="mt-6">
                <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-900 border-b-2 border-neutral-900 pb-1">
                  Detalle de Perfiles Metálicos a Pedir (Barras de 12 m / 6 m)
                </div>
                <table className="w-full text-xs mt-2 border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-400 text-[10px] uppercase text-neutral-600">
                      <th className="py-1.5 text-left font-semibold">Perfil</th>
                      <th className="py-1.5 text-center w-20 font-semibold">Tipo</th>
                      <th className="py-1.5 text-right w-20 font-semibold">Metros</th>
                      <th className="py-1.5 text-right w-20 font-semibold">Peso (kg)</th>
                      <th className="py-1.5 text-center w-20 font-semibold">Largo Barra</th>
                      <th className="py-1.5 text-right w-28 font-semibold">Cant. Barras</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {listaPerfilesPedidoObra.map((p) => (
                      <tr key={p.clave}>
                        <td className="py-1.5 font-semibold text-neutral-950">
                          {p.perfilNombre}
                          <div className="text-[10px] font-normal text-neutral-600">{p.cortesTexto}</div>
                        </td>
                        <td className="py-1.5 text-center text-neutral-600">{p.tipoPerfil}</td>
                        <td className="py-1.5 text-right text-neutral-800">{p.metrosConDesp} m</td>
                        <td className="py-1.5 text-right text-neutral-800">{p.kgConDesp} kg</td>
                        <td className="py-1.5 text-center text-neutral-700">{p.largoBarra} m</td>
                        <td className="py-1.5 text-right font-extrabold text-neutral-950">
                          {p.barrasConDesp} {p.barrasConDesp === 1 ? 'barra' : 'barras'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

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
                    Obra: <strong>{config.proyecto || '—'}</strong> · Cliente: {config.comitente || '—'}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500">
                  Recetas · Presupuesto N° {config.codigo || '—'}
                </div>
                <div className="text-xs text-neutral-600">
                  Fecha: <strong>{config.fechaPresupuesto || HOY_ISO}</strong> · Moneda: {etiquetaMonedaCompleta(config.moneda)}
                </div>
              </div>
            </div>

            {recetasImpresion.length === 0 ? (
              <p className="text-sm mt-6">Este presupuesto todavía no tiene sub-rubros con receta.</p>
            ) : (
              <p className="text-xs text-neutral-600 mt-3">
                Materiales y mano de obra para una unidad de cada sub-rubro del presupuesto. El unitario suma{' '}
                {config.desperdicioMatPct ?? 5}% de desperdicio, el rendimiento de mano de obra ({config.rendimientoMoPct ?? 90}%) y el beneficio.
              </p>
            )}

            {recetasImpresion.map((r) => (
              <table key={r.id} className="w-full text-xs mt-4 border-collapse break-inside-avoid">
                <thead>
                  <tr className="border-b-2 border-neutral-900">
                    <th colSpan={3} className="py-1.5 pr-2 text-left font-bold text-neutral-950">
                      <span className="block text-[10px] font-semibold text-neutral-500">{r.rubroPadre}</span>
                      {r.nombre}
                    </th>
                    <th colSpan={2} className="py-1.5 pl-2 text-right align-bottom font-bold text-neutral-950 whitespace-nowrap">
                      {fmtMoney(r.unitario, 2)} / {r.unidad}
                      {r.precioAMano && <span className="block text-[10px] font-semibold text-neutral-500">Precio cargado a mano</span>}
                    </th>
                  </tr>
                  <tr className="border-b border-neutral-400 text-[10px] uppercase text-neutral-600">
                    <th className="py-1 text-left font-semibold">Material / Mano de obra</th>
                    <th className="py-1 px-2 text-center w-20 font-semibold">Unidad</th>
                    <th className="py-1 px-2 text-right w-20 font-semibold">Cantidad</th>
                    <th className="py-1 px-2 text-right w-24 font-semibold">Precio</th>
                    <th className="py-1 pl-2 text-right w-24 font-semibold">Importe</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {r.componentes.map((c) => (
                    <tr key={c.id}>
                      <td className="py-1 font-medium text-neutral-950">{c.nombre}</td>
                      <td className="py-1 px-2 text-center text-neutral-600">{c.unidad}</td>
                      <td className="py-1 px-2 text-right text-neutral-900">
                        {c.cantidad.toLocaleString('es-UY', { maximumFractionDigits: 4 })}
                      </td>
                      <td className="py-1 px-2 text-right text-neutral-900">{fmtMoney(c.precio, 2)}</td>
                      <td className="py-1 pl-2 text-right font-semibold text-neutral-950">{fmtMoney(c.cantidad * c.precio, 2)}</td>
                    </tr>
                  ))}
                  {r.componentes.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-1 text-neutral-600">Sin materiales ni mano de obra detallados.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            ))}
          </div>
        )}

        {/* ====================================================================
            CONTENIDO INTERACTIVO EN PANTALLA
        ==================================================================== */}
        <main
          className={`flex-1 max-w-7xl w-full mx-auto px-4 py-2.5 space-y-2.5 print:hidden ${
            esPresupuestoFijo ? 'min-h-0 flex flex-col overflow-hidden' : ''
          }`}
        >
          {!isAdminSession && vistaActiva !== 5 && vistaActiva !== 1 && (
            <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 shrink-0">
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
              PESTAÑA "MI EMPRESA"
          ==================================================================== */}
          {vistaActiva === 1 && !isAdminSession && (
            <MiEmpresaView
              perfil={companyProfile}
              onCampo={actualizarCampoMiEmpresa}
              onCambiarLogo={() => logoInputRef.current?.click()}
              muestra={{
                nombre: nombreEmpresaImpresion,
                rut: rutEmpresaImpresion,
                direccion: direccionEmpresaImpresion,
                telefono: telefonoEmpresaImpresion,
                correo: correoEmpresaImpresion,
                representante: representanteEmpresaImpresion,
                proyecto: config.proyecto,
                codigo: config.codigo,
                validezDias: validezDiasImpresion,
                rubro: rubrosActivosConSubrubros[0]
              }}
              fmtMoney={fmtMoney}
              montoSubrubro={(sr) => calcularMetricasSubrubro(sr).subUsd}
              obras={userWorks}
              obraAbiertaId={activeWorkId}
              montoObra={(w) => (w.id === activeWorkId ? fmtMoney(totalesObra.totalCostoObra) : montosObras.get(w.id))}
              onNueva={crearNuevaObraCloud}
              onAbrir={(obra) => {
                abrirObraDeLista(obra);
                setVistaActiva(0);
              }}
              onImprimir={(obra) => {
                abrirObraDeLista(obra);
                setObraParaImprimir(obra.id);
              }}
            />
          )}

          {/* ====================================================================
              PESTAÑA "OBRA"
          ==================================================================== */}
          {vistaActiva === 6 && (
            <section className="space-y-3">
              <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 p-5 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider text-blue-300">
                      DATOS EMPRESA / PROPIETARIO / OBRA
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Completá los datos, revisá los ajustes y seguí al presupuesto.
                    </p>
                  </div>
                </div>

                <h3 className="text-sm font-bold text-white pt-1">Empresa</h3>
                {config.empresaPorObra && !isAdminSession && (
                  <p className="text-xs text-slate-400">Si los dejás vacíos, en la impresión salen los de Mi empresa.</p>
                )}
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

                <h3 className="text-sm font-bold text-white pt-1">Propietario y obra</h3>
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

                <h3 className="text-sm font-bold text-white border-t border-slate-800 pt-4">Ajustes de obra</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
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

                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Validez (días)</label>
                    <DecimalTextInput
                      value={config.vigenciaDias ?? INITIAL_CONFIG.vigenciaDias}
                      onValueChange={(num) => setConfig({ ...config, vigenciaDias: Math.max(0, Math.round(num || 0)) })}
                      title="Días corridos desde la fecha del presupuesto. Con 0 no se imprime."
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-blue-300 uppercase">Versión PDF</label>
                    <DecimalTextInput
                      value={config.versionPdf ?? 1}
                      onValueChange={(num) => setConfig({ ...config, versionPdf: Math.max(1, Math.round(num || 1)) })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end border-t border-slate-800 pt-4">
                  <button
                    type="button"
                    onClick={() => setVistaActiva(0)}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold"
                  >
                    Seguir al presupuesto →
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* ====================================================================
              PESTAÑA "PRESUPUESTO" (CÓMPUTO, BUSCADOR INTELIGENTE Y CALCULADORA)
          ==================================================================== */}
          {vistaActiva === 0 && (
            <section className="flex-1 min-h-0 flex flex-col gap-2.5">
              {/* BARRA DE ACCIONES Y BUSCADOR INTELIGENTE */}
              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-3 shadow-sm shrink-0 relative z-20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setModalMisObrasOpen(true)}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Obras Empresa ({userWorks.length})</span>
                    </button>
                    <CurrencySwitcher moneda={config.moneda} onChange={cambiarMonedaActiva} />
                    <button
                      type="button"
                      onClick={cargarOActualizarCapatazEnRubro01}
                      className="px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold"
                      title="Agrega o actualiza el Capataz según los días totales de la obra"
                    >
                      {capatazCargadoEnObra
                        ? `Capataz: ${diasTrabajoParaCapataz} días`
                        : '+ Capataz automático'}
                    </button>
                    <button type="button" onClick={() => setAberturasOpen(true)} className="px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold">
                      + Aberturas
                    </button>
                    <button type="button" onClick={() => setEstructuraOpen({})} className="px-3 py-1.5 rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-900 text-xs font-bold">
                      + Estructura metálica
                    </button>
                    {!isAdminSession && preciosFijados && subrubrosObra.length > 0 && (
                      <button
                        type="button"
                        onClick={actualizarPreciosDeObra}
                        disabled={estadoCatalogo !== 'listo'}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold disabled:opacity-50"
                        title="Esta obra conserva sus precios aunque cambie el catálogo. Tocá para pasarla a los precios de hoy."
                      >
                        Precios fijados al {formatearFechaCorta(preciosFijados.fecha)} · Actualizar
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => abrirEditorSubrubroNuevo(busquedaSubrubro)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Sub-rubro nuevo</span>
                    </button>
                    <button
                      type="button"
                      onClick={exportarCSV}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>CSV</span>
                    </button>
                  </div>
                </div>

                {/* BUSCADOR DE SUB-RUBROS + CANTIDAD + CALCULADORA + AGREGAR */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end text-xs">
                  <div className="md:col-span-6 relative">
                    <label className="text-[10px] font-bold uppercase text-slate-500">
                      Buscar sub-rubro ({catalogoSubrubros.length} disponibles — ↑/↓ y Enter para elegir)
                    </label>
                    <div className="relative mt-0.5">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={busquedaSubrubro}
                        onChange={(e) => {
                          setBusquedaSubrubro(e.target.value);
                          setSubSeleccionadoId('');
                          setIdxSugSubrubro(0);
                        }}
                        onKeyDown={(e) => {
                          const listaVisible = sugerenciasSubrubrosFiltradas.slice(0, 25);
                          if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            if (listaVisible.length > 0) {
                              setIdxSugSubrubro((prev) => (prev + 1) % listaVisible.length);
                            }
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            if (listaVisible.length > 0) {
                              setIdxSugSubrubro((prev) => (prev - 1 + listaVisible.length) % listaVisible.length);
                            }
                          } else if (e.key === 'Enter') {
                            if (busquedaSubrubro.trim().length > 0 && !subSeleccionadoId) {
                              e.preventDefault();
                              if (listaVisible.length > 0) {
                                const elegido = listaVisible[idxSugSubrubro] || listaVisible[0];
                                if (elegido) seleccionarSubrubroDelBuscador(elegido);
                              } else {
                                abrirEditorSubrubroNuevo(busquedaSubrubro);
                              }
                            } else if (subSeleccionadoId) {
                              e.preventDefault();
                              agregarSubrubroDirectoAlPresupuesto();
                            }
                          } else if (e.key === 'Escape') {
                            setBusquedaSubrubro('');
                            setSubSeleccionadoId('');
                          }
                        }}
                        placeholder="Escribí para filtrar sub-rubros..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 font-medium focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    {busquedaSubrubro.trim().length > 0 && !subSeleccionadoId && (
                      <div className="absolute z-40 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-2xl max-h-64 overflow-y-auto divide-y">
                        {sugerenciasSubrubrosFiltradas.length === 0 ? (
                          <div className="p-3 flex items-center justify-between gap-2 bg-amber-50">
                            <span className="text-amber-950 font-medium">
                              No se encontró "{busquedaSubrubro.trim()}"
                            </span>
                            <button
                              type="button"
                              onClick={() => abrirEditorSubrubroNuevo(busquedaSubrubro)}
                              className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold text-xs shrink-0"
                            >
                              + Crear sub-rubro
                            </button>
                          </div>
                        ) : (
                          sugerenciasSubrubrosFiltradas.slice(0, 25).map((item, idx) => (
                            <button
                              key={item.recetaId}
                              type="button"
                              onMouseEnter={() => setIdxSugSubrubro(idx)}
                              onClick={() => seleccionarSubrubroDelBuscador(item)}
                              className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition ${
                                idx === idxSugSubrubro ? 'bg-blue-100' : 'hover:bg-blue-50'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 truncate">{item.nombre}</div>
                                <div className="text-[10px] text-slate-500 truncate">{item.rubroPadre}</div>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="text-[10px] font-bold text-blue-700 block">
                                  {item.recetaId === 'ABERTURAS' || String(item.recetaId).startsWith('ESTRUCTURA-') ? 'Abrir' : `${fmtMoney(item.unitarioConBeneficio, 2)} / ${item.unidad}`}
                                </span>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-[10px] font-bold uppercase text-slate-500">
                      Cantidad ({subSeleccionadoObj?.unidad || 'u'})
                    </label>
                    <DecimalTextInput
                      value={cantidadSeleccionada}
                      onValueChange={(num) => setCantidadSeleccionada(num)}
                      className="mt-0.5 w-full rounded-xl border border-slate-300 px-3 py-1.5 text-right font-bold"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-[10px] font-bold uppercase text-slate-500">
                      Unitario ({simboloMoneda(config.moneda)})
                    </label>
                    <DecimalTextInput
                      value={precioSeleccionadoDisplay}
                      onValueChange={(num) => setPrecioSeleccionadoDisplay(num)}
                      className="mt-0.5 w-full rounded-xl border border-slate-300 px-3 py-1.5 text-right font-bold"
                    />
                  </div>

                  <div className="md:col-span-2 flex items-center gap-1.5">
                    {subSeleccionadoObj && (
                      <button
                        type="button"
                        onClick={() => abrirCalculadoraParaCatalogo(subSeleccionadoObj)}
                        className="px-2.5 py-1.5 rounded-xl border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold inline-flex items-center gap-1"
                        title="Abrir calculadora de metrajes / perfiles"
                      >
                        <Calculator className="w-3.5 h-3.5" />
                        <span>+ref</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={agregarSubrubroDirectoAlPresupuesto}
                      className="flex-1 py-1.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
                    >
                      Agregar
                    </button>
                  </div>
                </div>
              </div>

              {/* TABLA DE RUBROS Y SUB-RUBROS CARGADOS */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex-1 min-h-0 flex flex-col">
                {rubrosActivosConSubrubros.length === 0 ? (
                  <div className="p-10 text-center space-y-2 text-xs text-slate-500">
                    <div className="font-bold text-slate-700 text-sm">
                      Todavía no cargaste sub-rubros en este presupuesto
                    </div>
                    <p>
                      Usá el buscador de arriba para agregar tareas (por ejemplo <strong>Muro ticholo</strong>) o tocá{' '}
                      <strong>+ Estructura metálica</strong>, <strong>+ Aberturas</strong> o{' '}
                      <strong>+ Sub-rubro nuevo</strong>.
                    </p>
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 overflow-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-200 text-[10px] uppercase text-slate-700 border-b border-slate-300 sticky top-0 z-10">
                        <tr>
                          <th className="text-left px-3 py-2">Rubro / Sub-rubro</th>
                          <th className="text-center px-2 py-2 w-14">Unid.</th>
                          <th className="text-right px-2 py-2 w-28">Cantidad</th>
                          <th className="text-right px-2 py-2 w-28">Unitario</th>
                          <th className="text-right px-3 py-2 w-28">Subtotal</th>
                          <th className="text-right px-3 py-2 w-24">LLSS</th>
                          <th className="text-center px-2 py-2 w-24">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rubrosActivosConSubrubros.map((grupo) => (
                          <React.Fragment key={grupo.rubroNombre}>
                            <tr className="bg-slate-700 text-white border-t border-slate-600">
                              <td colSpan={4} className="px-3 py-2 font-extrabold text-white uppercase text-[11px] tracking-wide">
                                {grupo.rubroNombre}{' '}
                                <span title="Jornales de 8 horas" className="whitespace-nowrap text-sm text-amber-300">
                                  (J {grupo.jornalesRubro})
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right font-extrabold text-white">
                                {fmtMoney(grupo.totalRubro)}
                              </td>
                              <td className="px-3 py-2 text-right font-bold text-slate-200">
                                {fmtMoney(grupo.llssRubro)}
                              </td>
                              <td />
                            </tr>
                            {grupo.subrubros.map((sr) => {
                              const m = calcularMetricasSubrubro(sr);
                              const pUnitDisp = Number((m.pUnitUsd * factorMoneda).toFixed(2));
                              return (
                                <tr key={sr.id} className="hover:bg-blue-50/30">
                                  <td className="px-3 py-1.5">
                                    <div className="font-semibold text-slate-900">
                                      {sr.nombre}{' '}
                                      <span title="Jornales de 8 horas" className="whitespace-nowrap font-bold text-blue-700">
                                        (J {jornalesEnPantalla(sr, m)})
                                      </span>
                                    </div>
                                    {Array.isArray(sr.referenciasCalc) && sr.referenciasCalc.length > 0 && !esDestinoEstructura(sr) && (
                                      <div className="text-[10px] text-emerald-700 font-medium truncate max-w-md">
                                        {sr.referenciasCalc.length} ref.:{' '}
                                        {sr.referenciasCalc
                                          .slice(0, 3)
                                          .map((r) =>
                                            r.perfilNombre && tipoDimensionUnidad(sr.unidad) === 'KG'
                                              ? `${r.referencia} (${r.perfilNombre})`
                                              : r.referencia
                                          )
                                          .join(' · ')}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-2 py-1.5 text-center text-slate-500 font-semibold">
                                    {sr.unidad}
                                  </td>
                                  <td className="px-2 py-1.5">
                                    <div className="flex items-center justify-end gap-1">
                                      <DecimalTextInput
                                        value={m.cant}
                                        onValueChange={(num) =>
                                          setSubrubrosObra((prev) =>
                                            prev.map((x) => (x.id === sr.id ? { ...x, cantidad: num } : x))
                                          )
                                        }
                                        className="w-16 text-right rounded border border-slate-200 px-1.5 py-0.5 font-bold"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => abrirCalculadoraParaSubrubroCargado(sr)}
                                        title="Abrir calculadora de metrajes / perfiles"
                                        className="px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold"
                                      >
                                        +ref
                                      </button>
                                    </div>
                                  </td>
                                  <td className="px-2 py-1.5">
                                    <DecimalTextInput
                                      value={pUnitDisp}
                                      onValueChange={(num) => {
                                        const usd = num / (factorMoneda || 1);
                                        setSubrubrosObra((prev) =>
                                          prev.map((x) =>
                                            x.id === sr.id
                                              ? {
                                                  ...x,
                                                  precioUnitario: Number(usd.toFixed(4)),
                                                  precioManualUsd: Number(usd.toFixed(4))
                                                }
                                              : x
                                          )
                                        );
                                      }}
                                      className="w-24 text-right rounded border border-slate-200 px-1.5 py-0.5 font-semibold"
                                    />
                                  </td>
                                  <td className="px-3 py-1.5 text-right font-bold text-slate-900">
                                    {fmtMoney(m.subUsd)}
                                  </td>
                                  <td className="px-3 py-1.5 text-right text-slate-600 font-medium">
                                    {fmtMoney(m.llssUsd)}
                                  </td>
                                  <td className="px-2 py-1.5 text-center whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => abrirEditorDesdePresupuesto(sr)}
                                      title="Editar composición de materiales y mano de obra"
                                      className="p-1 text-indigo-600 hover:bg-indigo-50 rounded"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSubrubrosObra((prev) => prev.filter((x) => x.id !== sr.id))
                                      }
                                      title="Quitar sub-rubro"
                                      className="p-1 text-rose-500 hover:bg-rose-50 rounded ml-1"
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
                      <tfoot className="bg-slate-900 text-white font-bold">
                        <tr>
                          <td colSpan={4} className="px-3 py-2 text-right uppercase text-[11px] text-slate-300">
                            Subtotales + LLSS ({config.llssPct ?? 71.8}%) + IVA ({config.ivaPct ?? 22}%)
                          </td>
                          <td className="px-3 py-2 text-right text-sm font-extrabold text-white whitespace-nowrap">
                            {fmtMoney(totalesObra.totalCostoObra)}
                          </td>
                          <td className="px-3 py-2 text-right text-xs text-blue-300">
                            {fmtMoney(totalesObra.llssMonto)}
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
              PESTAÑA "INSUMOS"
          ==================================================================== */}
          {vistaActiva === 2 && (
            <section className="space-y-3">
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 bg-slate-50">
                  <div>
                    <h2 className="font-bold text-slate-800 text-xs sm:text-sm">
                      Insumos y Materiales
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Cambiá entre <strong>$</strong> y <strong>USD</strong> para verificar o cargar precios. Doble clic en el nombre para renombrar{isAdminSession ? ' o unificar si coincide con otro existente' : ': el cambio lo ves solo vos'}.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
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

                    <input
                      type="search"
                      value={filtroInsumos}
                      onChange={(e) => setFiltroInsumos(e.target.value)}
                      placeholder="Buscar: IPN 160, tubular, cemento..."
                      className="w-60 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
                    />

                    {!isAdminSession && (
                      <button
                        type="button"
                        onClick={() => {
                          setMostrarTodosInsumos((v) => !v);
                          setTematicasAbiertas(null);
                        }}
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
                  const verCatalogo = isAdminSession || mostrarTodosInsumos;
                  const palabras = normalizarBusquedaMaterial(filtroInsumos).split(/\s+/).filter(Boolean);
                  const listaTabla = (verCatalogo ? insumosEfectivos : insumosParaMostrar).filter((ins) => {
                    const tematica = TEMATICA_POR_ID.get(tematicaDeMaterial(ins)).nombre;
                    const texto = normalizarTexto(`${ins.nombre} ${ins.familia || ''} ${ins.codigo || ''} ${tematica}`);
                    return palabras.every((t) => texto.includes(t));
                  });
                  const grupos = agruparMaterialesPorTematica(listaTabla);
                  const buscando = palabras.length > 0;
                  const abiertas = tematicasAbiertas || (verCatalogo ? [] : grupos.map((g) => g.id));
                  const todasAbiertas = grupos.every((g) => abiertas.includes(g.id));
                  let numeroFila = 0;

                  if (listaTabla.length === 0 && filtroInsumos.trim()) {
                    return (
                      <div className="p-8 text-center text-xs text-slate-500">
                        No hay materiales que coincidan con "{filtroInsumos}"
                        {isAdminSession || mostrarTodosInsumos ? '' : ' en esta obra. Tocá "Ver todo el catálogo" para buscar en todos'}.
                      </div>
                    );
                  }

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
                            onClick={() => {
                              setMostrarTodosInsumos(true);
                              setTematicasAbiertas(null);
                            }}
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
                    <>
                    {!buscando && (
                      <div className="px-4 py-2 border-b flex items-center justify-between gap-3 text-[11px] text-slate-500">
                        <span>Tocá una temática para ver u ocultar sus materiales.</span>
                        <button
                          type="button"
                          onClick={() => setTematicasAbiertas(todasAbiertas ? [] : grupos.map((g) => g.id))}
                          className="shrink-0 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
                        >
                          {todasAbiertas ? 'Cerrar todas' : 'Abrir todas'}
                        </button>
                      </div>
                    )}
                    <div className="overflow-x-auto max-h-[calc(100vh-260px)] overflow-y-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-white text-[10px] uppercase text-slate-600 border-b sticky top-0 z-10">
                          <tr>
                            <th className="text-left px-3 py-2 w-12">N°</th>
                            <th className="text-left px-3 py-2">Material / Insumo</th>
                            <th className="text-center px-2 py-2 w-20">Unidad</th>
                            {!isAdminSession && (
                              <th className="text-right px-3 py-2 w-28">Cant. en Obra</th>
                            )}
                            <th className="text-right px-4 py-2 w-36">
                              Precio ({esPesos ? '$ UYU' : 'USD'})
                            </th>
                            <th className="text-center px-3 py-2 w-24">Acción</th>
                          </tr>
                        </thead>
                        {grupos.map((grupo) => {
                          const abierto = buscando || abiertas.includes(grupo.id);
                          const primeraFila = numeroFila;
                          numeroFila += grupo.materiales.length;
                          return (
                        <tbody key={grupo.id} className="divide-y divide-slate-100">
                          <tr>
                            <td colSpan={isAdminSession ? 5 : 6} className="p-0">
                              <button
                                type="button"
                                aria-expanded={abierto}
                                disabled={buscando}
                                onClick={() =>
                                  setTematicasAbiertas(
                                    abierto ? abiertas.filter((id) => id !== grupo.id) : [...abiertas, grupo.id]
                                  )
                                }
                                className="w-full px-4 py-2.5 bg-slate-100 enabled:hover:bg-slate-200 border-b border-slate-200 flex items-center gap-2 text-left text-xs"
                              >
                                <ChevronRight
                                  className={`w-4 h-4 shrink-0 text-slate-500 transition-transform ${abierto ? 'rotate-90' : ''}`}
                                />
                                <span className="font-extrabold text-slate-800 min-w-0 flex-1">{grupo.nombre}</span>
                                <span className="shrink-0 text-[11px] font-semibold text-slate-500">
                                  {grupo.materiales.length}
                                </span>
                              </button>
                            </td>
                          </tr>
                          {abierto && grupo.materiales.map((ins, idx) => {
                            const precioMostrado = Number(((ins.precioEfectivo || 0) * factorIns).toFixed(2));
                            const cantObra = insumosVinculadosMap.get(ins.id) || 0;
                            const editandoFila = editingInsumoId === ins.id;
                            const esPerfil = esInsumoPerfil(ins.id);
                            const pedido = isAdminSession ? null : pedidoPorInsumo.get(ins.id);
                            return (
                              <tr key={ins.id} className={editandoFila ? 'bg-blue-50/40' : 'hover:bg-slate-50'}>
                                <td className="px-3 py-1.5 text-slate-400 font-semibold">{primeraFila + idx + 1}</td>
                                <td className="px-3 py-1.5">
                                  {editandoFila && !esPerfil ? (
                                    <input
                                      autoFocus
                                      type="text"
                                      value={editingInsumoNombre}
                                      onChange={(e) => setEditingInsumoNombre(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          guardarEdicionCompletaInsumo(
                                            ins,
                                            editingInsumoNombre,
                                            editingInsumoUnidad,
                                            editingInsumoPrecio,
                                            esPesos
                                          );
                                        }
                                        if (e.key === 'Escape') setEditingInsumoId(null);
                                      }}
                                      className="w-full rounded border border-blue-500 bg-white px-2 py-1 font-bold text-slate-900"
                                    />
                                  ) : (
                                    <div
                                      onDoubleClick={() => {
                                        setEditingInsumoId(ins.id);
                                        setEditingInsumoNombre(ins.nombre);
                                        setEditingInsumoUnidad(ins.unidad || 'u');
                                        setEditingInsumoPrecio(precioMostrado);
                                        setEditingInsumoTematica(grupo.id);
                                      }}
                                      title="Tocá Editar o hacé doble clic para modificar"
                                      className="font-medium text-slate-800 cursor-pointer hover:text-blue-700 select-none"
                                    >
                                      {ins.nombre}
                                      {esPerfil && (
                                        <span className="ml-2 text-[11px] text-slate-500">
                                          {KG_POR_METRO.get(ins.id)?.toLocaleString('es-UY')} kg/m
                                        </span>
                                      )}
                                      {pedido && (
                                        <span className="ml-2 text-[11px] font-semibold text-blue-700">
                                          {pedido.barrasConDesp} {pedido.barrasConDesp === 1 ? 'barra' : 'barras'} de {pedido.largoBarra} m
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  {editandoFila && isAdminSession && !esPerfil && grupo.id !== 'mano-de-obra' && (
                                    <label className="mt-1.5 flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                                      Temática
                                      <select
                                        value={editingInsumoTematica}
                                        onChange={(e) => setEditingInsumoTematica(e.target.value)}
                                        className="rounded border border-blue-400 bg-white px-1.5 py-1 font-bold text-slate-800"
                                      >
                                        {TEMATICAS_MATERIALES.filter((t) => t.id !== 'mano-de-obra').map((t) => (
                                          <option key={t.id} value={t.id}>{t.nombre}</option>
                                        ))}
                                      </select>
                                    </label>
                                  )}
                                </td>
                                <td className="px-2 py-1.5 text-center text-slate-500 font-semibold">
                                  {editandoFila && !esPerfil ? (
                                    <input
                                      type="text"
                                      value={editingInsumoUnidad}
                                      disabled={ins.unidad === 'hs' && esInsumoManoDeObra({ ...ins, unidad: '' })}
                                      onChange={(e) => setEditingInsumoUnidad(e.target.value)}
                                      className="w-16 text-center rounded border border-blue-400 bg-white disabled:border-slate-200 disabled:bg-slate-100 px-1 py-1 font-bold text-slate-800"
                                    />
                                  ) : (
                                    ins.unidad
                                  )}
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
                                    value={editandoFila ? editingInsumoPrecio : precioMostrado}
                                    decimals={2}
                                    onValueChange={(num) => {
                                      if (editandoFila) {
                                        setEditingInsumoPrecio(num);
                                      } else {
                                        actualizarPrecioInsumoConValidacion(
                                          ins,
                                          esPesos ? num / tcUyuActual : num
                                        );
                                      }
                                    }}
                                    className={`w-full text-right rounded-lg border px-2.5 py-1 font-bold text-slate-900 ${
                                      editandoFila ? 'border-blue-500 bg-white' : 'border-slate-200'
                                    }`}
                                  />
                                </td>
                                <td className="px-3 py-1.5 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (editandoFila) {
                                        guardarEdicionCompletaInsumo(
                                          ins,
                                          editingInsumoNombre,
                                          editingInsumoUnidad,
                                          editingInsumoPrecio,
                                          esPesos
                                        );
                                      } else {
                                        setEditingInsumoId(ins.id);
                                        setEditingInsumoNombre(ins.nombre);
                                        setEditingInsumoUnidad(ins.unidad || 'u');
                                        setEditingInsumoPrecio(precioMostrado);
                                        setEditingInsumoTematica(grupo.id);
                                      }
                                    }}
                                    className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition ${
                                      editandoFila
                                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                        : 'border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700'
                                    }`}
                                  >
                                    {editandoFila ? 'Guardar' : 'Editar'}
                                  </button>
{isAdminSession && !esPerfil && (
<button type="button" onClick={() => quitarDelCatalogo('insumos', ins)} className="ml-2 text-rose-600 text-[11px] font-bold hover:underline">Quitar</button>)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                          );
                        })}
                      </table>
                    </div>
                    </>
                  );
                })()}
              </div>

              {!isAdminSession && <TablaAberturas subrubros={subrubrosObra} />}

              {!isAdminSession && listaPerfilesPedidoObra.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                  <div className="px-4 py-2.5 border-b bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-xs sm:text-sm">
                        Detalle de Perfiles de Hierro y Galvanizados a Pedir (Barras Comerciales)
                      </h3>
                      <p className="text-[11px] text-slate-300">
                        Sale de lo cargado en Estructura metálica (incl. +{config.desperdicioMatPct ?? 5}% desperdicio · 12 m para hierro laminado / 6 m para tubos y galvanizados).
                      </p>
                    </div>
                    <span className="text-xs font-bold text-blue-300">
                      Total acero: {listaPerfilesPedidoObra.reduce((a, p) => a + p.kgConDesp, 0).toLocaleString('es-UY', { maximumFractionDigits: 1 })} kg
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-100 text-[10px] uppercase text-slate-600 border-b">
                        <tr>
                          <th className="text-left px-3 py-2">Perfil</th>
                          <th className="text-left px-3 py-2">Aplicado en</th>
                          <th className="text-center px-2 py-2 w-20">Tipo</th>
                          <th className="text-right px-3 py-2 w-24">Metros (+desp)</th>
                          <th className="text-right px-3 py-2 w-24">Peso (+desp)</th>
                          <th className="text-center px-2 py-2 w-24">Largo Barra</th>
                          <th className="text-right px-4 py-2 w-32">Pedido Barras</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {listaPerfilesPedidoObra.map((p) => (
                          <tr key={p.clave} className="hover:bg-slate-50">
                            <td className="px-3 py-2 font-bold text-slate-900">
                              {p.perfilNombre}
                              <div className="text-[11px] font-medium text-slate-500">{p.cortesTexto}</div>
                            </td>
                            <td className="px-3 py-2 text-slate-500 truncate max-w-[220px]">{p.rubrosTexto}</td>
                            <td className="px-2 py-2 text-center">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${p.tipoPerfil === 'GALVANIZADO' ? 'bg-sky-100 text-sky-800' : 'bg-slate-200 text-slate-800'}`}>
                                {p.tipoPerfil}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right font-medium text-slate-700">
                              {p.metrosConDesp.toLocaleString('es-UY', { maximumFractionDigits: 2 })} m
                            </td>
                            <td className="px-3 py-2 text-right font-semibold text-slate-800">
                              {p.kgConDesp.toLocaleString('es-UY', { maximumFractionDigits: 1 })} kg
                            </td>
                            <td className="px-2 py-2 text-center font-semibold text-slate-600">{p.largoBarra} m</td>
                            <td className="px-4 py-2 text-right font-extrabold text-blue-700">
                              {p.barrasConDesp} {p.barrasConDesp === 1 ? 'barra' : 'barras'} de {p.largoBarra}m
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ====================================================================
              PESTAÑA "RECETAS"
          ==================================================================== */}
          {vistaActiva === 3 && (
            <section className="space-y-3">
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="px-4 py-2.5 border-b bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-slate-800 text-xs sm:text-sm">
                      Recetas y Rendimientos ({recetasEfectivas.length} sub-rubros)
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Tocá un rubro para ver sus sub-rubros, y <strong>Editar</strong> para modificar materiales y mano de obra.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!buscandoRecetas && (
                      <button
                        type="button"
                        onClick={() =>
                          setRubrosRecetasAbiertos(todosLosRubrosAbiertos ? [] : recetasPorRubro.map((g) => g.clave))
                        }
                        className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
                      >
                        {todosLosRubrosAbiertos ? 'Cerrar todos' : 'Abrir todos'}
                      </button>
                    )}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                      <input
                        type="text"
                        value={filtroRecetasCliente}
                        onChange={(e) => setFiltroRecetasCliente(e.target.value)}
                        placeholder="Filtrar recetas..."
                        className="pl-8 pr-3 py-1 rounded-lg border border-slate-300 text-xs w-56"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => abrirEditorSubrubroNuevo('')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Sub-rubro nuevo</span>
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 max-h-[calc(100vh-220px)] overflow-y-auto">
                  {recetasPorRubro.length === 0 && (
                    <p className="px-4 py-6 text-center text-xs text-slate-500">
                      No hay recetas que coincidan con la búsqueda.
                    </p>
                  )}
                  {recetasPorRubro.map((grupo) => {
                    const abierto = buscandoRecetas || rubrosRecetasAbiertos.includes(grupo.clave);
                    return (
                      <div key={grupo.clave}>
                        <button
                          type="button"
                          aria-expanded={abierto}
                          disabled={buscandoRecetas}
                          onClick={() =>
                            setRubrosRecetasAbiertos((prev) =>
                              abierto ? prev.filter((c) => c !== grupo.clave) : [...prev, grupo.clave]
                            )
                          }
                          className="sticky top-0 z-10 w-full px-4 py-2.5 bg-slate-100 enabled:hover:bg-slate-200 border-b border-slate-200 flex items-center gap-2 text-left text-xs"
                        >
                          <ChevronRight
                            className={`w-4 h-4 shrink-0 text-slate-500 transition-transform ${abierto ? 'rotate-90' : ''}`}
                          />
                          <span className="font-extrabold text-slate-800 min-w-0 flex-1">{grupo.nombre}</span>
                          <span className="shrink-0 text-[11px] font-semibold text-slate-500">
                            {grupo.recetas.length} {grupo.recetas.length === 1 ? 'sub-rubro' : 'sub-rubros'}
                          </span>
                        </button>
                        {abierto && (
                          <div className="divide-y divide-slate-100">
                            {grupo.recetas.map((rec) => {
                              const d = calcularDesgloseUnitarioReceta(rec);
                              return (
                                <div key={rec.id} className="px-4 py-2 hover:bg-slate-50 flex flex-wrap sm:flex-nowrap items-center justify-end sm:justify-between gap-x-3 gap-y-1 text-xs">
                                  <div className="min-w-0 w-full sm:w-auto sm:flex-1">
                                    {editingRecetaId === rec.id ? (
                                      <input
                                        autoFocus
                                        type="text"
                                        value={editingRecetaNombre}
                                        onChange={(e) => setEditingRecetaNombre(e.target.value)}
                                        onBlur={() => guardarRenombradoRecetaGlobal(rec, editingRecetaNombre)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') guardarRenombradoRecetaGlobal(rec, editingRecetaNombre);
                                          if (e.key === 'Escape') setEditingRecetaId(null);
                                        }}
                                        className="w-full rounded border border-blue-500 bg-blue-50 px-2 py-0.5 font-bold"
                                      />
                                    ) : (
                                      <div
                                        onDoubleClick={() => {
                                          setEditingRecetaId(rec.id);
                                          setEditingRecetaNombre(rec.rubro);
                                        }}
                                        title="Doble clic para renombrar"
                                        className="font-bold text-slate-800 sm:truncate cursor-pointer hover:text-blue-700"
                                      >
                                        <span className="text-blue-600 mr-1.5">{rec.codigo}</span>
                                        <span>{rec.rubro}</span>
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="text-slate-500 font-semibold w-12 text-center">{rec.unidad}</span>
                                    <span className="font-extrabold text-slate-900 w-24 text-right">
                                      {d.unitarioConBeneficio > 0 ? fmtMoney(d.unitarioConBeneficio, 2) : 'Sin precio'}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => abrirEditorSubrubroExistente(rec)}
                                      className="px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px]"
                                    >
                                      Editar
                                    </button>
{isAdminSession && (
<button type="button" onClick={() => quitarDelCatalogo('recetas', rec)} className="ml-2 text-rose-600 text-[11px] font-bold hover:underline">Quitar</button>)}
                                  </div>
                                </div>
                              );
                            })}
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
              PESTAÑA "CRONOGRAMA GANTT"
          ==================================================================== */}
          {vistaActiva === 4 && (
            <GanttPlanilla datos={datosGanttCalculados} config={config} setConfig={setConfig} setGanttPlan={setGanttPlan} />
          )}

          {/* ====================================================================
              PESTAÑA "ADMIN"
          ==================================================================== */}
          {vistaActiva === 5 && isAdminSession && (
            <PanelAdministradorView
              systemSettings={systemSettings}
              registeredUsers={registeredUsers}
              masterCatalog={masterCatalog}
              cambiosEmpresas={cambiosEmpresas}
              tcUyu={config.tcUyu}
              onResolverCambio={resolverCambioEmpresa}
              preciosParaRevisar={preciosParaRevisar}
              onGuardarPrecioMaterial={guardarPrecioRevisado}
              onAplicarAjustes={persistirCatalogoMaestroGlobal}
              onOpenNewSubrubro={() => abrirEditorSubrubroNuevo('')}
              onEditReceta={(rec) => abrirEditorSubrubroExistente(rec)}
              onRenameInsumoGlobal={guardarRenombradoInsumoGlobal}
              onRenameRecetaGlobal={guardarRenombradoRecetaGlobal}
              onMergeInsumosGlobal={fusionarInsumosGlobalmente}
              onMergeRecetasGlobal={fusionarRecetasGlobalmente}
              onUpdateSystemSettings={async (parcial) => {
                const { claveMaestra: _claveVieja, ...actuales } = systemSettings;
                const nuevo = { ...actuales, ...parcial, updatedAt: HOY_ISO };
                setSystemSettings(nuevo);
                if (db) {
                  await setDoc(
                    doc(db, 'artifacts', appId, 'public', 'data', 'system_config', 'global'),
                    nuevo,
                    { merge: true }
                  );
                } else {
                  localStorage.setItem('presu_sys_settings_v4', JSON.stringify(nuevo));
                }
                mostrarToast('Configuración global actualizada');
              }}
              onDeleteEmpresa={eliminarEmpresa}
onPdfObra={imprimirPdfEmpresa}
onSaveMasterCatalog={async (nuevoCatalogo) => {
                await persistirCatalogoMaestroGlobal(nuevoCatalogo);
                mostrarToast('Catálogo maestro publicado en la nube');
              }}
            />
          )}
        </main>
      </div>

      {/* ====================================================================
          PANTALLA INDEPENDIENTE UNIFICADA PARA CARGAR / EDITAR SUB-RUBRO:
          - UN SOLO CRITERIO PARA CREAR NUEVO Y EDITAR EXISTENTE
          - MONEDA $ / USD + RENDIMIENTO POR UNIDAD O POR CANTIDAD TOTAL
          - + MAT (FILTRO INTELIGENTE DESDE EL PRINCIPIO CON PRECIO Y UNIDAD)
          - + MO (JORNALES OFICIAL / PEÓN)
          - AL FINAL: + INSUMO Y TERMINAR
      ==================================================================== */}
      {editorSubOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 print:hidden">
          <form
            onSubmit={terminarYGuardarEditorSubrubro}
            className="bg-white rounded-2xl max-w-6xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden"
          >
            {(() => {
              const tcActual = parseNumeroSeguro(config.tcUyu) || 42.5;
              const esPesos = editorSubMoneda === 'URU';
              const factorEd = esPesos ? tcActual : 1;
              const symEd = esPesos ? '$' : 'US$';
              const insMapEd = new Map(insumosEfectivos.map((i) => [i.id, i]));
              const cantRubroNum = Math.max(0.0001, parseNumeroSeguro(editorSubForm.cantidadRubro) || 1);

              const costoDirectoUnitUsd = (editorSubForm.componentes || []).reduce((acc, c) => {
                const ins = insMapEd.get(c.insumoId);
                if (!ins) return acc;
                return acc + (Number(ins.precioEfectivo ?? ins.precio) || 0) * parseNumeroSeguro(c.cantPorUnidad);
              }, 0);

              return (
                <>
                  {/* CABECERA FIJA */}
                  <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                        {editorSubModo === 'NEW' ? 'Nuevo Sub-rubro y Rendimientos' : 'Editar Composición de Sub-rubro'}
                      </span>
                      <h3 className="text-sm sm:text-base font-extrabold text-white">
                        {editorSubForm.nombre?.trim() || 'Cargar datos del sub-rubro'}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setEditorSubMoneda('URU')}
                          className={`px-3 py-1 rounded-lg transition ${
                            esPesos ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          $ (Pesos)
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditorSubMoneda('USD')}
                          className={`px-3 py-1 rounded-lg transition ${
                            !esPesos ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          USD
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setEditorSubOpen(false)}
                        className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {/* CUERPO SCROLLABLE */}
                  <div className="p-5 pb-48 space-y-4 overflow-y-auto flex-1 text-xs">
                    {/* OPCIÓN: TOMAR OTRO SUB-RUBRO DE REFERENCIA AL CREAR UNO NUEVO */}
                    {editorSubModo === 'NEW' && (
                      <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3 space-y-2 relative">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-indigo-950 text-[11px] uppercase">
                            ¿Querés tomar otro sub-rubro de referencia? (Opcional)
                          </span>
                          {refUsadaNombre && (
                            <button
                              type="button"
                              onClick={() => {
                                setRefUsadaNombre('');
                                setFiltroRefNuevoSub('');
                                setEditorSubForm((p) => ({ ...p, componentes: [] }));
                              }}
                              className="text-[11px] font-semibold text-rose-600 hover:underline"
                            >
                              Quitar referencia
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                          {(() => {
                            const listaRefCands = recetasEfectivas
                              .filter((r) => {
                                const q = normalizarTexto(filtroRefNuevoSub);
                                if (!q) return true;
                                return q
                                  .split(/\s+/)
                                  .filter(Boolean)
                                  .every((tok) =>
                                    normalizarTexto(`${r.codigo} ${r.rubro} ${r.rubroPadre}`).includes(tok)
                                  );
                              })
                              .slice(0, 20);

                            return (
                              <>
                                <input
                                  type="text"
                                  value={filtroRefNuevoSub}
                                  onFocus={() => {
                                    setMostrarListaRefNuevoSub(true);
                                    setIdxRefNuevoSub(0);
                                  }}
                                  onBlur={() => setTimeout(() => setMostrarListaRefNuevoSub(false), 180)}
                                  onChange={(e) => {
                                    setFiltroRefNuevoSub(e.target.value);
                                    setMostrarListaRefNuevoSub(true);
                                    setIdxRefNuevoSub(0);
                                  }}
                                  onKeyDown={(e) => {
                                    if (!mostrarListaRefNuevoSub) return;
                                    if (e.key === 'ArrowDown') {
                                      e.preventDefault();
                                      if (listaRefCands.length > 0) {
                                        setIdxRefNuevoSub((p) => (p + 1) % listaRefCands.length);
                                      }
                                    } else if (e.key === 'ArrowUp') {
                                      e.preventDefault();
                                      if (listaRefCands.length > 0) {
                                        setIdxRefNuevoSub((p) => (p - 1 + listaRefCands.length) % listaRefCands.length);
                                      }
                                    } else if (e.key === 'Enter') {
                                      e.preventDefault();
                                      const elegido = listaRefCands[idxRefNuevoSub] || listaRefCands[0];
                                      if (elegido) aplicarRubroDeReferenciaEnNuevo(elegido);
                                    } else if (e.key === 'Escape') {
                                      setMostrarListaRefNuevoSub(false);
                                    }
                                  }}
                                  placeholder="Buscá un rubro parecido para copiar su lista de materiales y mano de obra (↑/↓ y Enter)..."
                                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-indigo-300 bg-white text-xs font-medium"
                                />
                                {mostrarListaRefNuevoSub && (
                                  <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-indigo-300 rounded-xl shadow-xl max-h-52 overflow-y-auto divide-y">
                                    {listaRefCands.map((cand, idx) => (
                                      <button
                                        key={cand.id}
                                        type="button"
                                        onMouseEnter={() => setIdxRefNuevoSub(idx)}
                                        onMouseDown={(e) => {
                                          e.preventDefault();
                                          aplicarRubroDeReferenciaEnNuevo(cand);
                                        }}
                                        className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                                          idx === idxRefNuevoSub ? 'bg-indigo-100' : 'hover:bg-indigo-50'
                                        }`}
                                      >
                                        <span className="font-semibold text-slate-800 truncate">{cand.rubro}</span>
                                        <span className="text-[10px] font-bold text-indigo-700 shrink-0">
                                          {cand.unidad} · {(cand.insumos || []).length} ins.
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </>
                            );
                          })()}
                        </div>
                        {refUsadaNombre && (
                          <div className="text-[11px] text-indigo-800">
                            Referencia cargada: <strong>{refUsadaNombre}</strong>. Escribí el nuevo nombre abajo, corregí el material que difiere y tocá <strong>Terminar</strong>.
                          </div>
                        )}
                      </div>
                    )}

                    {/* DATOS PRINCIPALES: RUBRO, SUB-RUBRO, UNIDAD, CANTIDAD */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-5">
                        <label className="text-[11px] font-bold uppercase text-slate-600">Nombre del Sub-rubro</label>
                        <input
                          required
                          type="text"
                          value={editorSubForm.nombre}
                          onChange={(e) => setEditorSubForm((p) => ({ ...p, nombre: e.target.value }))}
                          placeholder="Ej: Mampara vidrio templado puerta batiente"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label className="text-[11px] font-bold uppercase text-slate-600">Aplica al Rubro</label>
                        <input
                          type="text"
                          list="lista-rubros-editor-unificado"
                          value={editorSubForm.rubroPadre}
                          onChange={(e) => setEditorSubForm((p) => ({ ...p, rubroPadre: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                        <datalist id="lista-rubros-editor-unificado">
                          {rubrosPadreDisponibles.map((rp) => (
                            <option key={rp} value={rp} />
                          ))}
                        </datalist>
                      </div>

                      <div className="sm:col-span-1">
                        <label className="text-[11px] font-bold uppercase text-slate-600">Unidad</label>
                        <input
                          type="text"
                          list="lista-unidades-editor-unificado"
                          value={editorSubForm.unidad}
                          onChange={(e) => setEditorSubForm((p) => ({ ...p, unidad: e.target.value }))}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-center font-bold"
                        />
                        <datalist id="lista-unidades-editor-unificado">
                          <option value="m²" />
                          <option value="m³" />
                          <option value="ml" />
                          <option value="u" />
                          <option value="gl" />
                        </datalist>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="text-[11px] font-bold uppercase text-slate-600">
                          Cantidad ({editorSubForm.unidad || 'u'})
                        </label>
                        <DecimalTextInput
                          value={editorSubForm.cantidadRubro}
                          onValueChange={(num) => actualizarCantidadRubroEnEditor(num)}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-right font-bold"
                        />
                      </div>
                    </div>

                    {/* BARRA DE RENDIMIENTO + BOTONES + MAT / + MO */}
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-600 mr-1">Verificar rendimiento:</span>
                        <button
                          type="button"
                          onClick={() => setEditorSubForm((p) => ({ ...p, modoCarga: 'UNIDAD' }))}
                          className={`px-3 py-1.5 rounded-lg font-bold transition ${
                            editorSubForm.modoCarga === 'UNIDAD'
                              ? 'bg-blue-600 text-white shadow-2xs'
                              : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Por 1 {editorSubForm.unidad || 'u'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditorSubForm((p) => ({ ...p, modoCarga: 'TOTAL' }))}
                          className={`px-3 py-1.5 rounded-lg font-bold transition ${
                            editorSubForm.modoCarga === 'TOTAL'
                              ? 'bg-blue-600 text-white shadow-2xs'
                              : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Por el total ({editorSubForm.cantidadRubro} {editorSubForm.unidad || 'u'})
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={agregarFilaMaterialEnEditor}
                          className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center gap-1 shadow-2xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Mat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => agregarFilaMOEnEditor('OFICIAL')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 shadow-2xs"
                          title="Agregar horas de Oficial o Peón"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>MO</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => agregarFilaMOEnEditor('INSTALADOR')}
                          className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold inline-flex items-center gap-1 shadow-2xs"
                          title="Agregar Instalador (vidriero, marmolero, carpintero)"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Instalador</span>
                        </button>
                      </div>
                    </div>

                    {/* LISTADO DE COMPONENTES (MATERIALES Y MANO DE OBRA) */}
                    <div className="border border-slate-200 rounded-xl overflow-visible">
                      <div className="grid grid-cols-12 gap-2 bg-slate-100 px-3 py-2 font-bold text-slate-600 text-[10px] uppercase rounded-t-xl border-b">
                        <div className="col-span-4">Material / Mano de Obra</div>
                        <div className="col-span-1 text-center">Unid.</div>
                        <div className="col-span-2 text-right">Precio ({symEd})</div>
                        <div className="col-span-2 text-right">Cant. / 1 {editorSubForm.unidad || 'u'}</div>
                        <div className="col-span-2 text-right">Total ({editorSubForm.cantidadRubro})</div>
                        <div className="col-span-1 text-right">Parcial</div>
                      </div>

                      {editorSubForm.componentes.length === 0 ? (
                        <div className="p-6 text-center text-slate-500">
                          Tocá <strong>+ Mat</strong> para buscar materiales de la lista (con su precio y unidad) o{' '}
                          <strong>+ MO</strong> para agregar horas de Oficial o Peón.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {editorSubForm.componentes.map((comp) => {
                            const insActual = insMapEd.get(comp.insumoId);
                            const perfilCargado = Boolean(editorSubForm.aReceta) && esInsumoPerfil(comp.insumoId) && comp.id.startsWith('comp-ed-');
                            const precioUnitDisplay = insActual
                              ? Number(((Number(insActual.precioEfectivo ?? insActual.precio) || 0) * factorEd).toFixed(2))
                              : 0;
                            const parcialDisplay =
                              editorSubForm.modoCarga === 'TOTAL'
                                ? precioUnitDisplay * parseNumeroSeguro(comp.cantTotal)
                                : precioUnitDisplay * parseNumeroSeguro(comp.cantPorUnidad);

                            const coincidenciasMat =
                              comp.tipo === 'MAT'
                                ? insumosSoloMateriales
                                    .filter((m) => {
                                      const q = normalizarTexto(comp.filtroTexto);
                                      if (!q) return true;
                                      const textoBuscable = normalizarTexto(`${m.codigo} ${m.nombre} ${m.familia}`);
                                      const tokens = q.split(/\s+/).filter(Boolean);
                                      return tokens.every((tok) => textoBuscable.includes(tok));
                                    })
                                    .slice(0, 25)
                                : [];

                            return (
                              <div key={comp.id} className="grid grid-cols-12 gap-2 items-center px-3 py-2 relative">
                                {/* COLUMNA 1: SELECTOR INTELIGENTE DE MATERIAL O JORNAL OFICIAL/PEÓN/INSTALADOR */}
                                <div className="col-span-4 relative">
                                  {comp.tipo === 'MO' ? (
                                    <select
                                      value={comp.insumoId}
                                      onChange={(e) => {
                                        const elegido = insMapEd.get(e.target.value);
                                        setEditorSubForm((p) => ({
                                          ...p,
                                          componentes: p.componentes.map((x) =>
                                            x.id === comp.id
                                              ? {
                                                  ...x,
                                                  insumoId: e.target.value,
                                                  filtroTexto: elegido?.nombre || ''
                                                }
                                              : x
                                          )
                                        }));
                                      }}
                                      className="w-full rounded-lg border border-emerald-300 bg-emerald-50/40 px-2.5 py-1.5 font-semibold text-slate-900"
                                    >
                                      {insumosSoloMO.map((mo) => (
                                        <option key={mo.id} value={mo.id}>
                                          {mo.nombre} ({mo.unidad})
                                        </option>
                                      ))}
                                    </select>
                                  ) : perfilCargado ? (
                                    <span className="font-semibold text-slate-900" title="Se cambia en Estructura metálica">
                                      {comp.filtroTexto}
                                    </span>
                                  ) : (
                                    <>
                                      <input
                                        type="text"
                                        autoFocus={editorLineaFocoId === comp.id}
                                        value={comp.filtroTexto}
                                        onFocus={() => {
                                          setEditorLineaFocoId(comp.id);
                                          setIdxMatEditor(0);
                                        }}
                                        onBlur={() => {
                                          setTimeout(() => {
                                            setEditorLineaFocoId((actual) => (actual === comp.id ? null : actual));
                                          }, 160);
                                        }}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setEditorLineaFocoId(comp.id);
                                          setIdxMatEditor(0);
                                          setEditorSubForm((p) => ({
                                            ...p,
                                            componentes: p.componentes.map((x) =>
                                              x.id === comp.id
                                                ? { ...x, filtroTexto: val, insumoId: '' }
                                                : x
                                            )
                                          }));
                                        }}
                                        onKeyDown={(e) => {
                                          if (editorLineaFocoId !== comp.id) return;
                                          if (e.key === 'ArrowDown') {
                                            e.preventDefault();
                                            if (coincidenciasMat.length > 0) {
                                              setIdxMatEditor((p) => (p + 1) % coincidenciasMat.length);
                                            }
                                          } else if (e.key === 'ArrowUp') {
                                            e.preventDefault();
                                            if (coincidenciasMat.length > 0) {
                                              setIdxMatEditor((p) => (p - 1 + coincidenciasMat.length) % coincidenciasMat.length);
                                            }
                                          } else if (e.key === 'Enter') {
                                            e.preventDefault();
                                            const elegido = coincidenciasMat[idxMatEditor] || coincidenciasMat[0];
                                            if (elegido) {
                                              setEditorSubForm((p) => ({
                                                ...p,
                                                componentes: p.componentes.map((x) =>
                                                  x.id === comp.id
                                                    ? { ...x, insumoId: elegido.id, filtroTexto: elegido.nombre }
                                                    : x
                                                )
                                              }));
                                              setEditorLineaFocoId(null);
                                            }
                                          } else if (e.key === 'Escape') {
                                            setEditorLineaFocoId(null);
                                          }
                                        }}
                                        placeholder="Filtrar material (ej: vidrio 8, perfil, cemento)..."
                                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium"
                                      />

                                      {editorLineaFocoId === comp.id && (
                                        <div className="absolute z-40 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-xl max-h-56 overflow-y-auto divide-y">
                                          {coincidenciasMat.length === 0 ? (
                                            <div className="p-2.5 flex items-center justify-between gap-2 bg-amber-50">
                                              <span className="text-[11px] text-amber-950 font-medium">
                                                No existe "{comp.filtroTexto}"
                                              </span>
                                              <button
                                                type="button"
                                                onMouseDown={(e) => {
                                                  e.preventDefault();
                                                  setEditorNuevoInsumoForm((f) => ({
                                                    ...f,
                                                    tipo: 'MAT',
                                                    nombre: comp.filtroTexto
                                                  }));
                                                  setEditorNuevoInsumoOpen(true);
                                                  setEditorLineaFocoId(null);
                                                }}
                                                className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold text-[11px] shrink-0"
                                              >
                                                + Insumo
                                              </button>
                                            </div>
                                          ) : (
                                            coincidenciasMat.map((cand, idxCand) => {
                                              const pCand = Number(
                                                ((Number(cand.precioEfectivo ?? cand.precio) || 0) * factorEd).toFixed(2)
                                              );
                                              return (
                                                <button
                                                  key={cand.id}
                                                  type="button"
                                                  onMouseEnter={() => setIdxMatEditor(idxCand)}
                                                  onMouseDown={(e) => {
                                                    e.preventDefault();
                                                    setEditorSubForm((p) => ({
                                                      ...p,
                                                      componentes: p.componentes.map((x) =>
                                                        x.id === comp.id
                                                          ? {
                                                              ...x,
                                                              insumoId: cand.id,
                                                              filtroTexto: cand.nombre
                                                            }
                                                          : x
                                                      )
                                                    }));
                                                    setEditorLineaFocoId(null);
                                                  }}
                                                  className={`w-full text-left px-3 py-1.5 flex items-center justify-between gap-2 text-xs ${
                                                    idxCand === idxMatEditor ? 'bg-indigo-100' : 'hover:bg-indigo-50'
                                                  }`}
                                                >
                                                  <span className="font-medium text-slate-800 truncate">
                                                    {cand.nombre}
                                                  </span>
                                                  <span className="text-[11px] font-bold text-indigo-700 shrink-0">
                                                    {cand.unidad} · {symEd} {pCand.toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                  </span>
                                                </button>
                                              );
                                            })
                                          )}
                                        </div>
                                      )}
                                    </>
                                  )}
                                </div>

                                {/* UNIDAD */}
                                <div className="col-span-1 text-center font-bold text-indigo-700">
                                  {insActual?.unidad || '—'}
                                </div>

                                {/* PRECIO UNITARIO AUTOMÁTICO */}
                                <div className="col-span-2 text-right font-semibold text-slate-700">
                                  {insActual
                                    ? `${symEd} ${precioUnitDisplay.toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                                    : '—'}
                                </div>

                                {/* CANTIDAD POR UNIDAD */}
                                <div className="col-span-2">
                                  <DecimalTextInput
                                    value={comp.cantPorUnidad}
                                    onValueChange={(num) =>
                                      actualizarComponenteEnEditor(comp.id, 'UNIDAD', num)
                                    }
                                    className={`w-full rounded-lg border px-2 py-1 text-right ${
                                      editorSubForm.modoCarga === 'UNIDAD'
                                        ? 'border-blue-500 bg-blue-50/50 font-bold'
                                        : 'border-slate-200 bg-slate-50'
                                    }`}
                                  />
                                </div>

                                {/* CANTIDAD TOTAL */}
                                <div className="col-span-2">
                                  <DecimalTextInput
                                    value={comp.cantTotal}
                                    onValueChange={(num) =>
                                      actualizarComponenteEnEditor(comp.id, 'TOTAL', num)
                                    }
                                    className={`w-full rounded-lg border px-2 py-1 text-right ${
                                      editorSubForm.modoCarga === 'TOTAL'
                                        ? 'border-blue-500 bg-blue-50/50 font-bold'
                                        : 'border-slate-200 bg-slate-50'
                                    }`}
                                  />
                                </div>

                                {/* PARCIAL + QUITAR */}
                                <div className="col-span-1 flex items-center justify-end gap-1">
                                  <span className="font-bold text-slate-900 whitespace-nowrap">
                                    {insActual
                                      ? parcialDisplay.toLocaleString('es-UY', { maximumFractionDigits: 1 })
                                      : '—'}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={perfilCargado}
                                    onClick={() =>
                                      setEditorSubForm((p) => ({
                                        ...p,
                                        componentes: p.componentes.filter((x) => x.id !== comp.id)
                                      }))
                                    }
                                    className="text-rose-500 hover:text-rose-700 p-0.5 shrink-0 disabled:invisible"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* FORMULARIO RÁPIDO AL TOCAR "+ INSUMO" (CREA MATERIAL NUEVO EN FILA 2) */}
                    {editorNuevoInsumoOpen && (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-amber-50 p-3 rounded-xl border border-amber-300 items-end">
                        <div className="sm:col-span-12 flex flex-wrap items-center gap-2">
                          <strong className="mr-1 text-sm text-amber-950">Insumo nuevo</strong>
                          {[
                            ['MO', 'Mano de obra'],
                            ['MAT', 'Material']
                          ].map(([tipo, titulo]) => (
                            <button
                              key={tipo}
                              type="button"
                              aria-pressed={editorNuevoInsumoForm.tipo === tipo}
                              onClick={() => setEditorNuevoInsumoForm((p) => ({ ...p, tipo }))}
                              className={`px-3 py-1.5 rounded-lg border font-bold ${
                                editorNuevoInsumoForm.tipo === tipo
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {titulo}
                            </button>
                          ))}
                        </div>
                        <div className="sm:col-span-5">
                          <label className="text-[10px] font-bold uppercase text-amber-950">
                            Nombre
                          </label>
                          <input
                            type="text"
                            value={editorNuevoInsumoForm.nombre}
                            onChange={(e) =>
                              setEditorNuevoInsumoForm((p) => ({ ...p, nombre: e.target.value }))
                            }
                            placeholder={
                              editorNuevoInsumoForm.tipo === 'MO'
                                ? 'Ej: Colocador de pisos'
                                : 'Ej: Bisagra acero inoxidable vidrio templado'
                            }
                            className="mt-0.5 w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5"
                          />
                        </div>
                        <div className="sm:col-span-1">
                          <label className="text-[10px] font-bold uppercase text-slate-600">Unid.</label>
                          <input
                            type="text"
                            value={editorNuevoInsumoForm.tipo === 'MO' ? 'hs' : editorNuevoInsumoForm.unidad}
                            disabled={editorNuevoInsumoForm.tipo === 'MO'}
                            onChange={(e) =>
                              setEditorNuevoInsumoForm((p) => ({ ...p, unidad: e.target.value }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 px-2 py-1.5 text-center font-bold"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[10px] font-bold uppercase text-slate-600">
                            {editorNuevoInsumoForm.tipo === 'MO' ? 'Precio por hora' : 'Precio'} ({symEd})
                          </label>
                          <DecimalTextInput
                            value={editorNuevoInsumoForm.precio}
                            onValueChange={(num) =>
                              setEditorNuevoInsumoForm((p) => ({ ...p, precio: num }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-right font-bold"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[10px] font-bold uppercase text-slate-600">
                            {editorNuevoInsumoForm.tipo === 'MO' ? 'Horas' : 'Cantidad'}
                          </label>
                          <DecimalTextInput
                            value={editorNuevoInsumoForm.cantidad}
                            onValueChange={(num) =>
                              setEditorNuevoInsumoForm((p) => ({ ...p, cantidad: num }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-right font-bold"
                          />
                        </div>
                        <div className="sm:col-span-2 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={crearInsumoNuevoDesdeEditor}
                            className="flex-1 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
                          >
                            Agregar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditorNuevoInsumoOpen(false)}
                            className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-600 font-bold"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* PIE FIJO: COSTO DIRECTO + DOS BOTONES AL FINAL (+ INSUMO / TERMINAR) */}
                  <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="text-slate-700">
                      Costo directo por 1 {editorSubForm.unidad || 'u'}:{' '}
                      <strong className="text-slate-950 text-sm">
                        {symEd}{' '}
                        {(costoDirectoUnitUsd * factorEd).toLocaleString('es-UY', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}
                      </strong>
                      {cantRubroNum > 1 && (
                        <span className="ml-2 text-slate-500">
                          (Total {editorSubForm.cantidadRubro}:{' '}
                          <strong>
                            {symEd}{' '}
                            {(costoDirectoUnitUsd * cantRubroNum * factorEd).toLocaleString('es-UY', {
                              maximumFractionDigits: 0
                            })}
                          </strong>
                          )
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditorNuevoInsumoOpen((v) => !v)}
                        className="px-4 py-2 rounded-xl border border-amber-500 bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold inline-flex items-center gap-1"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Insumo</span>
                      </button>

                      <button
                        type="submit"
                        className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold shadow-sm"
                      >
                        Terminar
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </form>
        </div>
      )}

      {/* ====================================================================
          MODAL CENTRAL DE CALCULADORA (+ref / Guardar)
          SOPORTA M3, M2, ML, U Y MODO PERFILES METÁLICOS (KG) CON BIBLIOTECA
      ==================================================================== */}
      {calcOpen && calcContext && (() => {
        const tipoDim = tipoDimensionUnidad(calcContext.unidad);
        const esModoPerfiles = tipoDim === 'KG';
        const guia = guiaMedidaPorUnidad(calcContext.unidad);
        const sumaTotal = calcRefs.reduce(
          (s, r) => s + calcularMetrajeReferencia(r, calcContext.unidad),
          0
        );

        // Resumen instantáneo de barras a pedir cuando se computan perfiles en kg
        const resumenBarrasCalc = (() => {
          if (!esModoPerfiles) return [];
          const mapa = new Map();
          calcRefs.forEach((f) => {
            const nom = String(f.perfilNombre || '').trim();
            const v = parseNumeroSeguro(f.veces ?? 1);
            const l = parseNumeroSeguro(f.largo);
            const lb = parseNumeroSeguro(f.largoBarra) || 12;
            const kgm = parseNumeroSeguro(f.pesoKgM);
            if (!nom || v <= 0 || l <= 0) return;
            const k = `${nom}__${lb}`;
            if (!mapa.has(k)) mapa.set(k, { nombre: nom, largoBarra: lb, metros: 0, kg: 0, cortes: [] });
            const it = mapa.get(k);
            it.metros += v * l;
            for (let k = 0; k < Math.round(v); k++) it.cortes.push(l);
            it.kg += v * l * kgm;
          });
          return Array.from(mapa.values()).map((it) => ({
            ...it,
            metros: Number(it.metros.toFixed(2)),
            kg: Number(it.kg.toFixed(1)),
            barras: contarBarras(it.cortes, it.largoBarra || 12)
          }));
        })();

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
            <div
              className={`bg-white rounded-2xl w-full p-5 space-y-4 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto ${
                esModoPerfiles ? 'max-w-7xl' : 'max-w-5xl'
              }`}
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    {esModoPerfiles
                      ? 'Calculadora de Perfiles Metálicos (Hierro 12m / Galvanizado 6m)'
                      : `Calculadora de Metrajes (${calcContext.unidad})`}
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
                    {calcContext.nombre}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{guia.instruccion}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCalcOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {esModoPerfiles ? (
                <div className="space-y-2 pb-28">
                  <CerchaForm onAgregar={(filas) => setCalcRefs((p) => [...p.filter((r) => r.referencia !== 'V1 / P1'), ...filas])} />
                  <div className="grid grid-cols-12 gap-2 text-[10px] font-bold uppercase text-slate-500 px-1">
                    <div className="col-span-2">Referencia</div>
                    <div className="col-span-4">Perfil (Biblioteca Hierro / Galv.)</div>
                    <div className="col-span-1 text-right">Cant.</div>
                    <div className="col-span-1 text-right">Largo (m)</div>
                    <div className="col-span-1 text-right">kg/m</div>
                    <div className="col-span-1 text-center">Barra</div>
                    <div className="col-span-2 text-right">Parcial (kg)</div>
                  </div>

                  {calcRefs.map((fila, idx) => {
                    const parcial = calcularMetrajeReferencia(fila, calcContext.unidad);
                    const coincidenciasPerfiles = BIBLIOTECA_PERFILES_METALICOS.filter((p) => {
                      const q = normalizarBusquedaMaterial(fila.perfilNombre);
                      if (!q) return true;
                      return q
                        .split(/\s+/)
                        .filter(Boolean)
                        .every((tok) =>
                          normalizarTexto(`${p.nombre} ${nombreEnBarraca(p.nombre)} ${p.tipo} ${p.familia}`).includes(tok)
                        );
                    }).slice(0, 40);

                    return (
                      <div key={fila.id} className="grid grid-cols-12 gap-2 items-center text-xs relative">
                        <input
                          type="text"
                          value={fila.referencia}
                          onChange={(e) =>
                            setCalcRefs((p) =>
                              p.map((r, i) => (i === idx ? { ...r, referencia: e.target.value } : r))
                            )
                          }
                          placeholder="Ej: Viga V1"
                          className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5"
                        />

                        <div className="col-span-4 relative">
                          <input
                            type="text"
                            value={fila.perfilNombre || ''}
                            onFocus={() => {
                              setCalcPerfilFocoIdx(idx);
                              setIdxPerfilCalc(0);
                            }}
                            onBlur={() =>
                              setTimeout(() => {
                                setCalcPerfilFocoIdx((actual) => (actual === idx ? null : actual));
                              }, 170)
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              setCalcPerfilFocoIdx(idx);
                              setIdxPerfilCalc(0);
                              setCalcRefs((p) =>
                                p.map((r, i) => (i === idx ? { ...r, perfilNombre: val } : r))
                              );
                            }}
                            onKeyDown={(e) => {
                              if (calcPerfilFocoIdx !== idx) return;
                              if (e.key === 'ArrowDown') {
                                e.preventDefault();
                                if (coincidenciasPerfiles.length > 0) {
                                  setIdxPerfilCalc((p) => (p + 1) % coincidenciasPerfiles.length);
                                }
                              } else if (e.key === 'ArrowUp') {
                                e.preventDefault();
                                if (coincidenciasPerfiles.length > 0) {
                                  setIdxPerfilCalc((p) => (p - 1 + coincidenciasPerfiles.length) % coincidenciasPerfiles.length);
                                }
                              } else if (e.key === 'Enter') {
                                e.preventDefault();
                                const perf = coincidenciasPerfiles[idxPerfilCalc] || coincidenciasPerfiles[0];
                                if (perf) {
                                  setCalcRefs((p) =>
                                    p.map((r, i) =>
                                      i === idx
                                        ? {
                                            ...r,
                                            perfilNombre: perf.nombre,
                                            perfilId: perf.id,
                                            pesoKgM: String(perf.pesoKgM),
                                            largoBarra: perf.largoBarra,
                                            tipoPerfil: perf.tipo
                                          }
                                        : r
                                    )
                                  );
                                  setCalcPerfilFocoIdx(null);
                                }
                              } else if (e.key === 'Escape') {
                                setCalcPerfilFocoIdx(null);
                              }
                            }}
                            placeholder="Filtrar: IPN 160, UPN, HEB, Tubo, C Galv..."
                            className="w-full rounded-lg border border-indigo-300 bg-white px-2.5 py-1.5 font-semibold text-slate-900"
                          />
                          {calcPerfilFocoIdx === idx && (
                            <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-2xl max-h-56 overflow-y-auto divide-y">
                              {coincidenciasPerfiles.length === 0 ? (
                                <div className="p-2.5 text-[11px] text-slate-500">
                                  Perfil personalizado: ingresá el peso en <strong>kg/m</strong> al costado.
                                </div>
                              ) : (
                                coincidenciasPerfiles.map((perf, idxP) => (
                                  <button
                                    key={perf.id}
                                    type="button"
                                    onMouseEnter={() => setIdxPerfilCalc(idxP)}
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      setCalcRefs((p) =>
                                        p.map((r, i) =>
                                          i === idx
                                            ? {
                                                ...r,
                                                perfilNombre: perf.nombre,
                                                perfilId: perf.id,
                                                pesoKgM: String(perf.pesoKgM),
                                                largoBarra: perf.largoBarra,
                                                tipoPerfil: perf.tipo
                                              }
                                            : r
                                        )
                                      );
                                      setCalcPerfilFocoIdx(null);
                                    }}
                                    className={`w-full text-left px-3 py-1.5 flex items-center justify-between gap-2 text-xs ${
                                      idxP === idxPerfilCalc ? 'bg-indigo-100' : 'hover:bg-indigo-50'
                                    }`}
                                  >
                                    <span className="font-bold text-slate-800">{nombreEnBarraca(perf.nombre)}</span>
                                    <span className="text-[11px] font-semibold text-indigo-700 shrink-0">
                                      {perf.pesoKgM} kg/m · {perf.largoBarra}m · {perf.tipo}
                                    </span>
                                  </button>
                                ))
                              )}
                            </div>
                          )}
                        </div>

                        <DecimalTextInput
                          value={fila.veces ?? '1'}
                          onValueChange={(_num, txt) =>
                            setCalcRefs((p) =>
                              p.map((r, i) => (i === idx ? { ...r, veces: txt } : r))
                            )
                          }
                          className="col-span-1 rounded-lg border border-slate-300 px-2 py-1.5 text-right font-semibold"
                        />

                        <DecimalTextInput
                          value={fila.largo}
                          onValueChange={(_num, txt) =>
                            setCalcRefs((p) =>
                              p.map((r, i) => (i === idx ? { ...r, largo: txt } : r))
                            )
                          }
                          className="col-span-1 rounded-lg border border-slate-300 px-2 py-1.5 text-right"
                        />

                        <DecimalTextInput
                          value={fila.pesoKgM ?? '0'}
                          onValueChange={(_num, txt) =>
                            setCalcRefs((p) =>
                              p.map((r, i) => (i === idx ? { ...r, pesoKgM: txt } : r))
                            )
                          }
                          className="col-span-1 rounded-lg border border-slate-300 px-2 py-1.5 text-right font-bold text-indigo-700"
                        />

                        <select
                          value={fila.largoBarra || 12}
                          onChange={(e) =>
                            setCalcRefs((p) =>
                              p.map((r, i) =>
                                i === idx ? { ...r, largoBarra: Number(e.target.value) || 12 } : r
                              )
                            )
                          }
                          className="col-span-1 rounded-lg border border-slate-300 px-1 py-1.5 text-center font-semibold bg-slate-50"
                        >
                          <option value={12}>12m</option>
                          <option value={6}>6m</option>
                        </select>

                        <div className="col-span-2 flex items-center justify-end gap-1.5">
                          <span className="font-extrabold text-slate-900">
                            {parcial.toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg
                          </span>
                          {calcRefs.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setCalcRefs((p) => p.filter((_, i) => i !== idx))}
                              className="text-rose-500 hover:text-rose-700 p-0.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {resumenBarrasCalc.length > 0 && (
                    <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                      <div className="text-[10px] font-bold uppercase text-slate-600">
                        Resumen de Pedido a Barraca (barras comerciales)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {resumenBarrasCalc.map((b) => (
                          <span
                            key={`${b.nombre}-${b.largoBarra}`}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-800"
                          >
                            <strong>{b.nombre}:</strong> {b.metros} m ({b.kg} kg) →{' '}
                            <strong className="text-blue-700">
                              {b.barras} {b.barras === 1 ? 'barra' : 'barras'} de {b.largoBarra} m
                            </strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-12 gap-2 text-[10px] font-bold uppercase text-slate-500 px-1">
                    <div className="col-span-4">Referencia</div>
                    <div className="col-span-2 text-right">
                      {tipoDim === 'U' ? `Cant. (${guia.medidaLabel})` : 'Veces'}
                    </div>
                    {tipoDim !== 'U' && (
                      <div className="col-span-2 text-right">Largo ({guia.medidaLabel})</div>
                    )}
                    {(tipoDim === 'M2' || tipoDim === 'M3') && (
                      <div className="col-span-2 text-right">Ancho ({guia.medidaLabel})</div>
                    )}
                    {tipoDim === 'M3' && (
                      <div className="col-span-1 text-right">Alto ({guia.medidaLabel})</div>
                    )}
                    <div className={`${tipoDim === 'M3' ? 'col-span-1' : 'col-span-2'} text-right`}>
                      Parcial
                    </div>
                  </div>

                  {calcRefs.map((fila, idx) => {
                    const parcial = calcularMetrajeReferencia(fila, calcContext.unidad);
                    return (
                      <div key={fila.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                        <input
                          type="text"
                          value={fila.referencia}
                          onChange={(e) =>
                            setCalcRefs((p) =>
                              p.map((r, i) => (i === idx ? { ...r, referencia: e.target.value } : r))
                            )
                          }
                          placeholder="Ej: Muro Norte / Viga V1"
                          className="col-span-4 rounded-lg border border-slate-300 px-2.5 py-1.5"
                        />

                        <DecimalTextInput
                          value={fila.veces ?? '1'}
                          onValueChange={(_num, txt) =>
                            setCalcRefs((p) =>
                              p.map((r, i) => (i === idx ? { ...r, veces: txt } : r))
                            )
                          }
                          className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-right font-semibold"
                        />

                        {tipoDim !== 'U' && (
                          <DecimalTextInput
                            value={fila.largo}
                            onValueChange={(_num, txt) =>
                              setCalcRefs((p) =>
                                p.map((r, i) => (i === idx ? { ...r, largo: txt } : r))
                              )
                            }
                            className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-right"
                          />
                        )}

                        {(tipoDim === 'M2' || tipoDim === 'M3') && (
                          <DecimalTextInput
                            value={fila.ancho}
                            onValueChange={(_num, txt) =>
                              setCalcRefs((p) =>
                                p.map((r, i) => (i === idx ? { ...r, ancho: txt } : r))
                              )
                            }
                            className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-right"
                          />
                        )}

                        {tipoDim === 'M3' && (
                          <DecimalTextInput
                            value={fila.alto}
                            onValueChange={(_num, txt) =>
                              setCalcRefs((p) =>
                                p.map((r, i) => (i === idx ? { ...r, alto: txt } : r))
                              )
                            }
                            className="col-span-1 rounded-lg border border-slate-300 px-2 py-1.5 text-right"
                          />
                        )}

                        <div
                          className={`${
                            tipoDim === 'M3' ? 'col-span-1' : 'col-span-2'
                          } flex items-center justify-end gap-1`}
                        >
                          <span className="font-bold text-slate-900 truncate">
                            {parcial.toFixed(2)}
                          </span>
                          {calcRefs.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setCalcRefs((p) => p.filter((_, i) => i !== idx))
                              }
                              className="text-rose-500 hover:text-rose-700 p-0.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 text-xs">
                <div className="font-extrabold text-slate-900 text-sm">
                  Total: {sumaTotal.toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {calcContext.unidad}{' '}
                  <span className="text-emerald-700 ml-2">
                    ({fmtMoney(sumaTotal * (Number(calcContext.precioUnitario) || 0))})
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
                          referencia: esModoPerfiles ? `V${p.length + 1} / P${p.length + 1}` : `Ref ${p.length + 1}`,
                          veces: '1',
                          largo: esModoPerfiles ? '4' : '1',
                          ancho: '1',
                          alto: '0.2',
                          perfilNombre: esModoPerfiles ? p[p.length - 1]?.perfilNombre || '' : '',
                          pesoKgM: esModoPerfiles ? p[p.length - 1]?.pesoKgM || '0' : '0',
                          largoBarra: esModoPerfiles ? p[p.length - 1]?.largoBarra || 12 : 12,
                          tipoPerfil: esModoPerfiles ? p[p.length - 1]?.tipoPerfil || 'HIERRO' : 'HIERRO'
                        }
                      ])
                    }
                    className="px-3.5 py-1.5 rounded-xl border border-emerald-600 text-emerald-800 hover:bg-emerald-50 font-bold"
                  >
                    +ref
                  </button>
                  <button
                    type="button"
                    onClick={guardarCalculadoraEnPresupuesto}
                    className="px-5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm"
                  >
                    Guardar
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {estructuraOpen && (
        <EstructuraModal
          subrubros={subrubrosObra}
          nombres={Object.fromEntries(catalogoSubrubros.map((x) => [x.recetaId, x.nombre]))}
          factorDesperdicioMat={factorDesperdicioMat}
          parteInicial={estructuraOpen.parte}
          conFilaNueva={estructuraOpen.nueva}
          onGuardar={guardarEstructura}
          onClose={() => setEstructuraOpen(null)}
        />
      )}

      {aberturasOpen && (
        <AberturasModal
          catalogo={catalogoSubrubros.filter(esAbertura)}
          factor={factorMoneda}
          simbolo={simboloMoneda(config.moneda)}
          onClose={() => setAberturasOpen(false)}
          opciones={companyProfile.opcionesAbertura || OPCIONES_ABERTURA}
          onGuardarOpciones={(opcionesAbertura) => guardarPerfilEmpresaPersistente({ opcionesAbertura })}
          cargadas={subrubrosObra.filter((x) => / m$/.test(x.nombre) && !x.recetaId && esAbertura(x))}
          onQuitar={(id) => setSubrubrosObra((prev) => prev.filter((x) => x.id !== id))}
          onAgregar={(item, idEditado) => {
            setSubrubrosObra((prev) => unificarSubrubrosDuplicados(
              idEditado ? prev.map((x) => (x.id === idEditado ? { ...item, id: idEditado } : x)) : [...prev, item]
            ).lista);
            mostrarToast(idEditado ? 'Abertura actualizada' : 'Abertura agregada al presupuesto');
          }}
        />
      )}

      {/* MODAL OBRAS EMPRESA */}
      {modalMisObrasOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Obras Empresa ({config.empresaNombre || currentAccount?.nombre || 'Profesional'})
              </h3>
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
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Presupuesto en Blanco</span>
            </button>

            <div className="divide-y max-h-80 overflow-y-auto border rounded-xl">
              {userWorks.map((w) => (
                <div key={w.id} className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {w.config?.proyecto || 'Obra sin nombre'}
                    </div>
                    <div className="text-xs text-slate-500">
                      N° <strong>#{w.config?.codigo}</strong> · Cliente:{' '}
                      <strong>{w.config?.comitente || 'Particular'}</strong> · Monto:{' '}
                      <strong className="text-emerald-700">{w.id === activeWorkId ? fmtMoney(totalesObra.totalCostoObra) : montosObras.get(w.id)}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        cargarObraEnMemoria(w);
                        setModalMisObrasOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold"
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
              ))}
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
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl text-white text-xs font-semibold shadow-lg print:hidden ${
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
// SUBCOMPONENTES AUXILIARES
// ============================================================================
function CurrencySwitcher({ moneda, onChange }) {
  const opciones = [
    { id: 'USD', label: 'USD' },
    { id: 'URU', label: '$' },
    { id: 'UI', label: 'UI' },
    { id: 'ARS', label: '$ ARG' }
  ];
  return (
    <div className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 bg-slate-100 text-[11px] font-bold">
      {opciones.map((op) => {
        const activa = (moneda || 'USD') === op.id;
        return (
          <button
            key={op.id}
            type="button"
            onClick={() => onChange(op.id)}
            className={`px-2 py-0.5 rounded-md transition ${
              activa
                ? 'bg-blue-600 text-white shadow-2xs'
                : op.id === 'ARS'
                ? 'text-slate-400 hover:text-slate-600'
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

function MiEmpresaView({
  perfil,
  onCampo,
  onCambiarLogo,
  muestra,
  fmtMoney,
  montoSubrubro,
  obras,
  obraAbiertaId,
  montoObra,
  onNueva,
  onAbrir,
  onImprimir
}) {
  const caja = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';
  const etiqueta = 'block text-xs font-semibold text-slate-600';
  const campos = [
    ['empresaNombre', 'Nombre', 'Empresa o estudio', 'text'],
    ['empresaRut', 'RUT', 'N° de RUT', 'text'],
    ['empresaDireccion', 'Dirección', 'Dirección comercial', 'text'],
    ['empresaTelefono', 'Teléfono', 'Teléfono', 'tel'],
    ['empresaCorreo', 'Correo', 'correo@empresa.com', 'email'],
    ['empresaRepresentante', 'Representante que firma', 'Nombre de quien firma', 'text']
  ];

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] gap-5 py-2">
      <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-4 pb-5 border-b border-slate-200">
          {perfil.empresaLogo && (
            <div className="border border-slate-200 rounded-xl p-4">
              <img src={perfil.empresaLogo} alt="Logo de la empresa" className="max-h-16 max-w-[200px] object-contain" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-900 break-words">{perfil.empresaNombre || 'Tu empresa'}</h1>
            <button
              type="button"
              onClick={onCambiarLogo}
              className="mt-2 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold"
            >
              {perfil.empresaLogo ? 'Cambiar logo' : 'Subir logo'}
            </button>
          </div>
        </div>

        <h2 className="font-bold text-slate-900 mt-5">Datos de la empresa</h2>
        <p className="text-xs text-slate-500 mb-3">Se imprimen en los presupuestos que tengan vacíos los datos de empresa.</p>
        <div className="grid sm:grid-cols-2 gap-3">
          {campos.map(([campo, titulo, ayuda, tipo]) => (
            <label key={campo} className={etiqueta}>
              {titulo}
              <input
                type={tipo}
                value={perfil[campo] ?? ''}
                onChange={(e) => onCampo(campo, e.target.value)}
                placeholder={ayuda}
                className={caja}
              />
            </label>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-bold text-slate-900 mb-2">Así sale el presupuesto abierto</h2>
        <div className="bg-white shadow-lg border border-slate-200 p-4 sm:p-5">
          <div className="flex justify-between gap-3 border-b-2 border-slate-900 pb-3">
            <div className="min-w-0">
              {perfil.empresaLogo && <img src={perfil.empresaLogo} alt="" className="max-h-10 max-w-[140px] object-contain mb-2" />}
              <div className="font-bold text-sm uppercase break-words">{muestra.nombre}</div>
              <div className="text-[11px] text-slate-600 leading-snug break-words">
                {muestra.rut && <div>RUT: {muestra.rut}</div>}
                {muestra.direccion && <div>{muestra.direccion}</div>}
                {muestra.telefono && <div>Tel.: {muestra.telefono}</div>}
                {muestra.correo && <div>{muestra.correo}</div>}
              </div>
            </div>
            <div className="text-right text-[11px] text-slate-600 max-w-[45%]">
              <div className="font-bold text-sm text-slate-900 break-words">{muestra.proyecto || 'Obra'}</div>
              <div>Presupuesto N° {muestra.codigo || '—'}</div>
              {muestra.validezDias > 0 && (
                <div>
                  Validez: {muestra.validezDias} {muestra.validezDias === 1 ? 'día' : 'días'}
                </div>
              )}
            </div>
          </div>
          {muestra.rubro && (
            <div className="mt-3 text-[11px]">
              <div className="flex gap-2 bg-slate-700 text-white font-bold px-2 py-1.5 uppercase">
                <span className="flex-1 min-w-0">{muestra.rubro.rubroNombre}</span>
                <span className="whitespace-nowrap">{fmtMoney(muestra.rubro.totalRubro)}</span>
              </div>
              {muestra.rubro.subrubros.slice(0, 3).map((sr) => (
                <div key={sr.id} className="flex gap-2 px-2 py-1.5 border-b border-slate-200">
                  <span className="flex-1 min-w-0">{sr.nombre}</span>
                  <span className="font-bold whitespace-nowrap">{fmtMoney(montoSubrubro(sr))}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-12 ml-auto w-44 border-t border-slate-900 pt-1 text-center text-[11px]">
            {muestra.representante && <div className="font-bold">{muestra.representante}</div>}
            <div className="text-slate-500">Firma del representante</div>
          </div>
        </div>
      </section>

      <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-200">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200">
          <h2 className="font-bold text-slate-900 flex-1">Tus presupuestos ({obras.length})</h2>
          <button
            type="button"
            onClick={onNueva}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            + Presupuesto nuevo
          </button>
        </div>
        <div className="divide-y divide-slate-200">
          {obras.map((w) => (
            <div key={w.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="flex-1 min-w-[160px]">
                <div className="font-bold text-sm text-slate-900">
                  {w.config?.proyecto || 'Obra sin nombre'}
                  {w.id === obraAbiertaId && <span className="ml-2 text-[11px] font-semibold text-blue-700">Abierto</span>}
                </div>
                <div className="text-xs text-slate-500">
                  N° {w.config?.codigo} · {w.config?.comitente || 'Particular'}
                </div>
              </div>
              <div className="font-bold text-sm whitespace-nowrap">{montoObra(w)}</div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onAbrir(w)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold"
                >
                  Abrir
                </button>
                <button
                  type="button"
                  onClick={() => onImprimir(w)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  Imprimir PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ModalVisorManual({ placaIdx, setPlacaIdx, onClose }) {
  const actual = MANUAL_PLACAS[placaIdx] || MANUAL_PLACAS[0];
  const [ampliada, setAmpliada] = useState(false);

  if (ampliada) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col print:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-2 text-white">
          <span className="text-sm font-semibold">{actual.titulo}</span>
          <button
            type="button"
            onClick={() => setAmpliada(false)}
            className="px-3 py-2 rounded-lg bg-white text-slate-900 text-sm font-semibold shrink-0"
          >
            Volver a la guía
          </button>
        </div>
        {/* En el celular la captura queda a tamaño legible y se recorre con el dedo */}
        <div className="flex-1 overflow-auto">
          <img src={actual.imagen} alt={actual.alt} className="block mx-auto w-[760px] max-w-none lg:w-[1100px]" />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4 print:hidden">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-full overflow-y-auto p-4 sm:p-6 space-y-3 shadow-2xl">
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
        <button
          type="button"
          onClick={() => setAmpliada(true)}
          className="block w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-200"
        >
          <img key={actual.imagen} src={actual.imagen} alt={actual.alt} className="block w-full aspect-[25/18] max-h-[50vh] object-contain" />
          <span className="block bg-white py-1.5 text-xs font-semibold text-blue-700">Tocá la imagen para ampliarla</span>
        </button>
        <div className="flex items-center justify-between pt-1">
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

const CUENTA_ADMIN = {
  id: 'acc_admin_obra',
  nombre: 'Dirección / Administrador',
  email: 'administrador',
  isAdmin: true
};

function AuthPortalMinimalista({
  registeredUsers,
  systemSettings,
  onRegisterLocalUser,
  onAbrirManual,
  onLoginSuccess
}) {
  const [modoRegistro, setModoRegistro] = useState(false);
  const [nombre, setNombre] = useState('');
  const [movil, setMovil] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [avisoMsg, setAvisoMsg] = useState('');
  const [comoAdmin, setComoAdmin] = useState(false);
  // Primer ingreso de una cuenta nueva: faltan los datos de la empresa
  const [faltanDatos, setFaltanDatos] = useState(false);
  const [procesando, setProcesando] = useState(false);
  // "Creá tu cuenta" y "¿La olvidaste?" envían el mismo enlace; solo cambia el texto
  const [recuperando, setRecuperando] = useState(false);
  const [enlaceEnviadoA, setEnlaceEnviadoA] = useState('');
  const [verClave, setVerClave] = useState(false);

  const irA = ({ registro = false, recuperar = false, admin = false } = {}) => {
    setModoRegistro(registro);
    setRecuperando(recuperar);
    setComoAdmin(admin);
    setEnlaceEnviadoA('');
    setFaltanDatos(false);
    setErrorMsg('');
    setAvisoMsg('');
  };

  const reenviarEnlace = async () => {
    setErrorMsg('');
    setAvisoMsg('');
    setProcesando(true);
    try {
      await enviarEnlaceDeClave(enlaceEnviadoA);
      setAvisoMsg('Te lo enviamos otra vez.');
    } catch (err) {
      setErrorMsg(mensajeErrorAcceso(err));
    } finally {
      setProcesando(false);
    }
  };

  const entrarComoEmpresa = async (cuentaNube, mail) => {
    const { cuenta, subidas, fallidas } = await subirDatosDelNavegador(cuentaNube, mail);
    const aviso = fallidas
      ? `No se pudieron subir ${fallidas} elementos de este navegador. No borres sus datos y avisá al administrador`
      : subidas
      ? `Se subieron a la nube ${subidas} presupuestos de este navegador`
      : '';
    onLoginSuccess(cuenta, false, aviso, fallidas > 0);
  };

  const procesarEnNube = async (mail) => {
    if (!esCorreoValido(mail)) {
      setErrorMsg('Ingresá un correo electrónico válido.');
      return;
    }

    if (modoRegistro) {
      await enviarEnlaceDeClave(mail);
      setModoRegistro(false);
      setPassword('');
      setEnlaceEnviadoA(mail);
      return;
    }

    if (!password) {
      setErrorMsg('Completá correo y contraseña.');
      return;
    }
    const { user } = await signInWithEmailAndPassword(auth, mail, password);

    try {
      if (comoAdmin) {
        const permiso = await getDoc(doc(db, ...rutaDatos('admins', user.uid)));
        if (!permiso.exists()) {
          await signOut(auth);
          setErrorMsg('Ese usuario no tiene permiso de administrador.');
          return;
        }
        onLoginSuccess({ ...CUENTA_ADMIN }, true);
        return;
      }

      if (!user.emailVerified) {
        await sendEmailVerification(user);
        await signOut(auth);
        setAvisoMsg(`Falta confirmar tu correo. Te enviamos un enlace a ${mail}: abrilo y volvé a ingresar. Si no lo ves, mirá en Spam o correo no deseado.`);
        return;
      }

      // La cuenta se busca por correo: así cada empresa recupera la que ya tenía, con sus presupuestos.
      const cuentasRef = collection(db, ...rutaDatos('registered_accounts'));
      const propias = await getDocs(query(cuentasRef, where('email', '==', user.email)));
      const idAnterior = idCuentaPorCorreo(mail);
      const encontrada = propias.docs.find((d) => d.id === idAnterior) || propias.docs[0];
      if (encontrada) {
        const { passwordHash: _hashViejo, ...cuenta } = encontrada.data();
        await entrarComoEmpresa({ ...cuenta, id: encontrada.id }, mail);
        return;
      }

      const cuentaLocal = (leerDelNavegador('presu_reg_users_v4') || []).find((u) => u.id === idAnterior);
      const nombreEmpresa = nombre.trim() || cuentaLocal?.nombre || '';
      const telefono = movil.trim() || cuentaLocal?.companyProfile?.empresaTelefono || '';
      if (!nombreEmpresa || (!telefono && !cuentaLocal)) {
        await signOut(auth);
        if (faltanDatos) setErrorMsg('Completá el nombre de la empresa y el móvil.');
        else setAvisoMsg('Es tu primer ingreso: completá el nombre de tu empresa y el móvil, y tocá Ingresar.');
        setFaltanDatos(true);
        return;
      }
      const nuevaCuenta = {
        id: `acc_${user.uid}`,
        nombre: nombreEmpresa,
        email: user.email,
        companyProfile: cuentaLocal
          ? {}
          : { empresaNombre: nombreEmpresa, empresaCorreo: user.email, empresaTelefono: telefono },
        createdAt: HOY_ISO
      };
      await setDoc(doc(cuentasRef, nuevaCuenta.id), nuevaCuenta);
      await entrarComoEmpresa(nuevaCuenta, mail);
    } catch (err) {
      await signOut(auth);
      throw err;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setAvisoMsg('');
    setProcesando(true);

    try {
      const mailLimpio = email.trim().toLowerCase();

      if (db) {
        await procesarEnNube(mailLimpio);
        return;
      }

      // Modo local (sin Firebase): los datos no salen de este navegador.
      if (comoAdmin) {
        if ((await hashSeguro(password.trim())) !== HASH_ADMIN) {
          setErrorMsg('Contraseña incorrecta.');
          return;
        }
        onLoginSuccess({ ...CUENTA_ADMIN }, true);
        return;
      }
      if (!mailLimpio || !password.trim()) {
        setErrorMsg('Completá correo y contraseña.');
        return;
      }

      const accId = 'acc_' + mailLimpio.replace(/[^a-z0-9]/g, '_');
      const existente = registeredUsers.find((u) => u.id === accId || u.email === mailLimpio);
      const hash = await hashSeguro(password);

      if (modoRegistro) {
        if (existente) {
          setErrorMsg('Ese correo ya está registrado. Tocá "Volver al ingreso".');
          return;
        }
        if (!nombre.trim() || !movil.trim() || !/^\S+@\S+\.\S+$/.test(mailLimpio) || password.length < 8) {
          setErrorMsg('Completá empresa, correo válido, móvil y una clave de 8 caracteres o más.');
          return;
        }
        const nuevaCuenta = {
          id: accId,
          nombre: nombre.trim(),
          email: mailLimpio,
          passwordHash: hash,
          companyProfile: { empresaNombre: nombre.trim(), empresaCorreo: mailLimpio, empresaTelefono: movil.trim() },
          createdAt: HOY_ISO
        };
        onRegisterLocalUser?.(nuevaCuenta);
        onLoginSuccess(nuevaCuenta, false);
      } else {
        const viejo = hashClaveSimple(password);
        if (!existente || (existente.passwordHash !== hash && existente.passwordHash !== viejo)) {
          setErrorMsg('Correo o contraseña incorrectos.');
          return;
        }
        if (existente.passwordHash === viejo) {
          onRegisterLocalUser?.({ id: existente.id, passwordHash: hash });
        }
        onLoginSuccess(existente, false);
      }
    } catch (err) {
      setErrorMsg(mensajeErrorAcceso(err));
    } finally {
      setProcesando(false);
    }
  };

  const pideDatosEmpresa = db ? faltanDatos && !modoRegistro : modoRegistro;
  const pideClave = !(db && modoRegistro);
  const titulo = enlaceEnviadoA
    ? 'Revisá tu correo'
    : modoRegistro
    ? recuperando
      ? 'Recuperá tu contraseña'
      : 'Creá tu cuenta'
    : comoAdmin
    ? 'Ingreso del administrador'
    : faltanDatos
    ? 'Completá los datos de tu empresa'
    : 'Entrá a tu cuenta';
  const claseEtiqueta = 'block text-sm font-semibold text-slate-900 mb-1.5';
  const claseCampo =
    'w-full h-12 rounded-xl border border-slate-400 bg-white px-3.5 text-base text-slate-900 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-amber-400';
  const claseBoton =
    'w-full h-[52px] rounded-xl bg-[#f6b20a] hover:bg-[#ffc02e] text-slate-900 font-bold text-base disabled:opacity-60 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2';
  const claseEnlace = 'font-semibold text-blue-800 hover:underline';
  const claseEnlaceGris = 'py-1 font-semibold text-slate-600 hover:text-slate-900 hover:underline';

  return (
    <div className="ingreso relative min-h-screen bg-white lg:bg-[#1a1513] text-slate-900">
      <div
        aria-hidden="true"
        className="h-[30vh] min-h-[180px] max-h-[300px] lg:fixed lg:inset-0 lg:h-auto lg:max-h-none bg-[#7d6a68] bg-cover bg-[position:22%_100%] lg:bg-[position:0%_50%]"
        style={{ backgroundImage: `url(${fondoIngreso})` }}
      >
        <div className="hidden lg:block absolute inset-0 bg-[linear-gradient(to_top,rgba(18,12,10,.86),rgba(18,12,10,.5)_24%,transparent_46%)]" />
      </div>

      <div className="relative lg:min-h-screen lg:grid lg:grid-cols-[1fr_440px] lg:gap-10 lg:pl-14 lg:pr-[7vw] lg:py-8">
        <p className="hidden lg:block self-end pb-6 text-white font-bold tracking-tight leading-[1.04] text-[clamp(38px,4vw,64px)] max-w-[11.5em] [text-wrap:balance]">
          Presupuestá tu obra, de los cimientos al techo.
        </p>

        <div className="-mt-7 lg:mt-0 lg:self-center w-full bg-white rounded-t-3xl lg:rounded-3xl px-6 pt-8 pb-6 lg:px-9">
          <div className="max-w-md mx-auto">
            <div className="flex items-center gap-3">
              <div className="w-[42px] h-[42px] rounded-xl bg-[#f6b20a] flex items-center justify-center">
                <Building2 className="w-[22px] h-[22px]" />
              </div>
              <span className="font-bold text-lg">Presupuestador de Obra</span>
            </div>

            <div className="mt-7">
              <h1 className="text-[27px] leading-[1.15] font-bold tracking-tight mb-5 [text-wrap:balance]">
                {titulo}
              </h1>

              {!db && (
                <div className="text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-xl px-3.5 py-2.5 mb-5 font-semibold">
                  Sin conexión a la nube: lo que cargues queda solo en este navegador. Avisá al administrador.
                </div>
              )}

              {enlaceEnviadoA ? (
                <div className="space-y-5">
                  <div className="bg-emerald-50 rounded-xl p-4 text-[15px] leading-relaxed">
                    <p className="font-bold [overflow-wrap:anywhere]">Te enviamos un enlace a {enlaceEnviadoA}</p>
                    <p>Abrilo para elegir tu contraseña y después volvé a esta pantalla.</p>
                  </div>
                  <p className="text-[15px] leading-relaxed text-slate-600">
                    <strong className="text-slate-900">¿No lo ves?</strong> Mirá en la carpeta de Spam o correo no
                    deseado. A veces llega ahí.
                  </p>
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className={enlaceEnviadoA ? 'hidden' : 'space-y-4'}>
                {db && modoRegistro && (
                  <p className="text-[15px] leading-relaxed text-slate-600">
                    Escribí tu correo y te enviamos un enlace para elegir tu contraseña.
                    {!recuperando &&
                      ' Si tu empresa ya usaba el presupuestador, usá el mismo correo y esta misma computadora: tus presupuestos se suben solos.'}
                  </p>
                )}
                {pideDatosEmpresa && (
                  <div>
                    <label htmlFor="ingreso-empresa" className={claseEtiqueta}>
                      Nombre de la empresa o estudio
                    </label>
                    <input
                      id="ingreso-empresa"
                      type="text"
                      autoComplete="organization"
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      className={claseCampo}
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="ingreso-correo" className={claseEtiqueta}>
                    Correo electrónico
                  </label>
                  <input
                    id="ingreso-correo"
                    type="text"
                    inputMode="email"
                    autoCapitalize="none"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={claseCampo}
                  />
                </div>
                {pideDatosEmpresa && (
                  <div>
                    <label htmlFor="ingreso-movil" className={claseEtiqueta}>
                      Móvil
                    </label>
                    <input
                      id="ingreso-movil"
                      type="tel"
                      autoComplete="tel"
                      value={movil}
                      onChange={(e) => setMovil(e.target.value)}
                      className={claseCampo}
                    />
                  </div>
                )}
                {pideClave && (
                  <div>
                    <div className="flex items-baseline justify-between">
                      <label htmlFor="ingreso-clave" className={claseEtiqueta}>
                        Contraseña
                      </label>
                      {db && (
                        <button
                          type="button"
                          onClick={() => irA({ registro: true, recuperar: true })}
                          className={`text-sm ${claseEnlace}`}
                        >
                          ¿La olvidaste?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="ingreso-clave"
                        type={verClave ? 'text' : 'password'}
                        autoComplete={modoRegistro ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={`${claseCampo} pr-12`}
                      />
                      <button
                        type="button"
                        onClick={() => setVerClave((v) => !v)}
                        aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        className="absolute inset-y-0 right-0 w-12 flex items-center justify-center text-slate-600 hover:text-slate-900"
                      >
                        {verClave ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>
                )}

                <button type="submit" disabled={procesando} className={claseBoton}>
                  {procesando
                    ? modoRegistro
                      ? 'Enviando...'
                      : 'Ingresando...'
                    : modoRegistro
                    ? db
                      ? 'Enviarme el enlace'
                      : 'Crear cuenta'
                    : 'Ingresar'}
                </button>
              </form>

              <div aria-live="polite">
                {avisoMsg && (
                  <div className="mt-4 text-sm text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-xl px-3.5 py-2.5 font-semibold">
                    {avisoMsg}
                  </div>
                )}
                {errorMsg && (
                  <div className="mt-4 text-sm text-red-900 bg-red-50 border border-red-300 rounded-xl px-3.5 py-2.5 font-semibold">
                    {errorMsg}
                  </div>
                )}
              </div>

              {enlaceEnviadoA && (
                <button type="button" onClick={() => irA()} className={`${claseBoton} mt-5`}>
                  Volver al ingreso
                </button>
              )}

              {!modoRegistro && !comoAdmin && !enlaceEnviadoA && (
                <p className="mt-5 text-[15px] text-slate-600">
                  ¿Es la primera vez que entrás?{' '}
                  <button type="button" onClick={() => irA({ registro: true })} className={claseEnlace}>
                    Creá tu cuenta
                  </button>
                </p>
              )}

              <div className="mt-6 pt-4 border-t border-slate-200 flex justify-between text-sm">
                {enlaceEnviadoA ? (
                  <button
                    type="button"
                    onClick={reenviarEnlace}
                    disabled={procesando}
                    className={`${claseEnlaceGris} disabled:opacity-60`}
                  >
                    {procesando ? 'Enviando...' : 'Enviar de nuevo'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => irA({ admin: !modoRegistro && !comoAdmin })}
                    className={claseEnlaceGris}
                  >
                    {modoRegistro || comoAdmin ? 'Volver al ingreso' : 'Soy administrador'}
                  </button>
                )}
                <button type="button" onClick={onAbrirManual} className={claseEnlaceGris}>
                  Ver guía
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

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
// SEGURIDAD DE CUENTAS (SOLO ADMINISTRADOR): RESPALDO, ENLACES DE CONTRASEÑA Y LIMPIEZA
// ============================================================================
function CambiosDeEmpresas({ cambios, tcUyu, onResolver }) {
  const [resolviendo, setResolviendo] = useState(false);
  const [abiertos, setAbiertos] = useState([]);
  const moneda = { moneda: 'URU', tcUyu: parseNumeroSeguro(tcUyu) || 42.5 };
  const pesos = (usd) => formatMoney(usd, moneda, usd * moneda.tcUyu < 100 ? 2 : 0);
  const cantidad = (n) => (n === undefined ? '—' : n.toLocaleString('es-UY', { maximumFractionDigits: 4 }));
  const etiquetas = { RECETA: 'Receta modificada', PRECIO: 'Precio de material', NUEVO: 'Sub-rubro nuevo' };

  const resolver = async (cambio, aprobar) => {
    setResolviendo(true);
    try {
      await onResolver(cambio, aprobar);
    } finally {
      setResolviendo(false);
    }
  };

  const variacion = (c) => {
    if (c.tipo === 'NUEVO') return 'no estaba en el catálogo';
    if (!c.precioAntes) return 'antes sin precio';
    const pct = (c.precioAhora / c.precioAntes - 1) * 100;
    if (Math.abs(pct) < 0.05) return 'mismo costo';
    return `${pct > 0 ? 'sube' : 'baja'} ${Math.abs(pct).toLocaleString('es-UY', { maximumFractionDigits: Math.abs(pct) < 1 ? 1 : 0 })} %`;
  };

  if (!cambios.length) {
    return <p className="text-xs text-slate-500">No hay cambios de empresas para aprobar.</p>;
  }

  return (
    <div className="rounded-2xl border border-amber-300 overflow-hidden">
      <div className="bg-amber-50 px-4 py-3 border-b border-amber-300">
        <h3 className="text-sm font-bold text-amber-950">Cambios de empresas para aprobar ({cambios.length})</h3>
        <p className="text-xs text-amber-900 mt-0.5">
          Hoy cada cambio vale solo para la empresa que lo hizo. Al aprobarlo pasa al catálogo de todas. Los
          presupuestos ya cargados conservan sus precios.
        </p>
      </div>
      <div className="divide-y divide-slate-200">
        {cambios.map((c) => {
          const cambioNombre = c.anterior && normalizarTexto(c.anterior.rubro) !== normalizarTexto(c.titulo);
          const cambioRubro =
            c.anterior && normalizarTexto(normalizarRubroPadre(c.anterior.rubroPadre)) !== normalizarTexto(c.rubroPadre);
          const cambioUnidad = c.anterior && normalizarTexto(c.anterior.unidad) !== normalizarTexto(c.unidad);
          const verRenglones = c.tipo === 'RECETA' || abiertos.includes(c.id);
          return (
            <div key={c.id} className="p-4">
              <div className="sm:flex items-start justify-between gap-6">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-500">{etiquetas[c.tipo]}</div>
                  <div className="text-sm font-bold text-slate-900">{c.titulo}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {[
                      c.rubroPadre || `Unidad: ${c.unidad}`,
                      c.empresa,
                      c.fecha && new Date(c.fecha).toLocaleDateString('es-UY', { day: '2-digit', month: '2-digit', year: 'numeric' })
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                  {cambioNombre && <div className="text-xs text-slate-700 mt-1">Antes se llamaba: {c.anterior.rubro}</div>}
                  {cambioRubro && (
                    <div className="text-xs text-slate-700 mt-1">Antes estaba en: {normalizarRubroPadre(c.anterior.rubroPadre)}</div>
                  )}
                  {cambioUnidad && <div className="text-xs text-slate-700 mt-1">Antes se medía en: {c.anterior.unidad}</div>}
                </div>
                <div className="mt-2 sm:mt-0 sm:text-right shrink-0">
                  <div className="text-sm">
                    {c.tipo !== 'NUEVO' && (
                      <>
                        <span className="text-slate-500 line-through">{pesos(c.precioAntes)}</span>
                        <span className="text-slate-500 mx-1.5">a</span>
                      </>
                    )}
                    <strong className="text-base text-slate-900">{pesos(c.precioAhora)}</strong>
                  </div>
                  <div className="text-xs text-slate-500">
                    {c.tipo === 'PRECIO' ? 'por' : 'costo por'} {c.unidad} · {variacion(c)}
                  </div>
                </div>
              </div>

              {c.tipo === 'NUEVO' && (
                <button
                  type="button"
                  aria-expanded={verRenglones}
                  onClick={() =>
                    setAbiertos((prev) => (prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]))
                  }
                  className="mt-2 text-xs font-bold text-blue-700 hover:underline"
                >
                  {verRenglones ? 'Ocultar' : 'Ver'} materiales y mano de obra
                </button>
              )}
              {verRenglones && (
                <div className="mt-3 bg-slate-50 rounded-lg px-3 py-1">
                  <table className="w-full text-xs tabular-nums">
                    <thead>
                      <tr className="text-slate-500">
                        <th className="text-left font-semibold py-1.5 pr-2">Cantidad por {c.unidad}</th>
                        {c.tipo === 'RECETA' && <th className="text-right font-semibold px-2">Antes</th>}
                        <th className="text-right font-semibold pl-2">{c.tipo === 'RECETA' ? 'Ahora' : 'Cantidad'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {c.renglones.map((r) => {
                        const cambio = c.tipo === 'RECETA' && Math.abs((r.antes ?? -1) - (r.ahora ?? -1)) > 0.000001;
                        return (
                          <tr
                            key={r.id}
                            className={`border-t border-slate-200 ${cambio ? 'font-bold text-slate-900' : 'text-slate-600'}`}
                          >
                            <td className="py-1.5 pr-2">
                              {r.nombre}
                              {r.unidad && ` (${r.unidad})`}
                              {r.nuevo && <span className="text-blue-700"> · material nuevo</span>}
                            </td>
                            {c.tipo === 'RECETA' && <td className="text-right px-2">{cantidad(r.antes)}</td>}
                            <td className={`text-right pl-2 ${cambio ? 'text-emerald-700' : ''}`}>{cantidad(r.ahora)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {c.faltaMaterial && (
                <p className="mt-2 text-xs font-semibold text-rose-700">
                  Usa un material que ya no está en el catálogo, por eso no se puede aprobar.
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                <button
                  type="button"
                  disabled={resolviendo || c.faltaMaterial}
                  onClick={() => resolver(c, true)}
                  className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                >
                  Aprobar para todos
                </button>
                <button
                  type="button"
                  disabled={resolviendo}
                  onClick={() => resolver(c, false)}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Dejar solo para esta empresa
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// AJUSTES DE RECETAS DESDE UN ARCHIVO
// Cambia solo las cantidades que trae el archivo. Cada cantidad viene con el valor que tenía
// al prepararlo: si en el catálogo ya es otra, esa receta no se toca.
// Archivo: { tipo: 'ajustes-recetas', nombre, recetas: [{ rubro, unidad, cambios: [{ material, antes, despues }] }] }
// ============================================================================
function compararAjustesConCatalogo(archivo, catalogo) {
  const clave = (t) => normalizarTexto(t).replace(/\s+/g, ' ');
  const igual = (a, b) => Math.abs(a - b) < 0.00001;
  const insumos = catalogo?.insumos || [];
  const recetas = catalogo?.recetas || [];
  const precios = new Map(insumos.map((i) => [i.id, Number(i.precio) || 0]));
  const costo = (lista) => lista.reduce((t, c) => t + (Number(c.cantidad) || 0) * (precios.get(c.insumoId) || 0), 0);

  return archivo.recetas.map((ajuste) => {
    const candidatas = recetas.filter(
      (r) => clave(r.rubro) === clave(ajuste.rubro) && clave(r.unidad) === clave(ajuste.unidad)
    );
    const fila = { rubro: ajuste.rubro, unidad: ajuste.unidad, renglones: ajuste.cambios };
    if (candidatas.length !== 1) {
      return { ...fila, estado: candidatas.length ? 'está repetida en el catálogo' : 'no está en el catálogo' };
    }

    const receta = candidatas[0];
    const renglones = ajuste.cambios.map((c) => {
      const ids = insumos.filter((i) => clave(i.nombre) === clave(c.material)).map((i) => i.id);
      const enReceta = (receta.insumos || []).filter((x) => ids.includes(x.insumoId));
      return {
        ...c,
        insumoId: enReceta.length === 1 ? enReceta[0].insumoId : ids.length === 1 && !enReceta.length ? ids[0] : null,
        actual: enReceta.reduce((t, x) => t + (Number(x.cantidad) || 0), 0)
      };
    });
    const base = { ...fila, renglones, recetaId: receta.id };
    if (renglones.every((c) => igual(c.actual, c.despues))) return { ...base, estado: 'ya tiene estos valores' };
    if (renglones.some((c) => !c.insumoId)) return { ...base, estado: 'usa un material que no está en el catálogo' };
    if (renglones.some((c) => !igual(c.actual, c.antes))) {
      return { ...base, estado: 'cambió después de preparar el archivo' };
    }

    const nuevas = new Map(renglones.map((c) => [c.insumoId, c.despues]));
    const lista = (receta.insumos || [])
      .map((c) => (nuevas.has(c.insumoId) ? { ...c, cantidad: nuevas.get(c.insumoId) } : c))
      .concat(
        renglones
          .filter((c) => !(receta.insumos || []).some((x) => x.insumoId === c.insumoId))
          .map((c) => ({ insumoId: c.insumoId, cantidad: c.despues }))
      )
      .filter((c) => Number(c.cantidad) > 0);
    const porId = new Map(insumos.map((i) => [i.id, i]));
    const horas = lista.reduce((t, c) => {
      const ins = porId.get(c.insumoId);
      if (!ins || !esInsumoManoDeObra(ins)) return t;
      return t + (normalizarTexto(ins.unidad) === 'jornal' ? c.cantidad * 8 : c.cantidad);
    }, 0);
    return {
      ...base,
      estado: '',
      costoAntes: costo(receta.insumos || []),
      costoDespues: costo(lista),
      nueva: { ...receta, insumos: lista, rendimientoHs: Number(horas.toFixed(2)) }
    };
  });
}

function AjustesDeRecetas({ catalogo, tcUyu, onAplicar }) {
  const [archivo, setArchivo] = useState(null);
  const [aviso, setAviso] = useState('');
  const [aplicando, setAplicando] = useState(false);
  const moneda = { moneda: 'URU', tcUyu: parseNumeroSeguro(tcUyu) || 42.5 };
  const pesos = (usd) => formatMoney(usd, moneda, 0);
  const cantidad = (n) => Number(n).toLocaleString('es-UY', { maximumFractionDigits: 4 });
  const filas = useMemo(() => (archivo ? compararAjustesConCatalogo(archivo, catalogo) : []), [archivo, catalogo]);
  const listas = filas.filter((f) => f.nueva);

  const abrir = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setArchivo(null);
    setAviso('');
    try {
      const datos = JSON.parse(await file.text());
      const valido =
        datos?.tipo === 'ajustes-recetas' &&
        datos.recetas?.length > 0 &&
        datos.recetas.every(
          (r) =>
            r.rubro &&
            r.cambios?.length > 0 &&
            r.cambios.every((c) => c.material && Number.isFinite(c.antes) && Number.isFinite(c.despues) && c.despues >= 0)
        );
      if (!valido) throw new Error('formato');
      setArchivo(datos);
    } catch {
      setAviso(`"${file.name}" no es un archivo de ajustes de recetas.`);
    }
  };

  const aplicar = async () => {
    setAplicando(true);
    try {
      const nuevas = new Map(listas.map((f) => [f.recetaId, f.nueva]));
      const guardado = await onAplicar({
        ...catalogo,
        recetas: catalogo.recetas.map((r) => nuevas.get(r.id) || r)
      });
      if (guardado) {
        setArchivo(null);
        setAviso(`Listo: ${nuevas.size} recetas ajustadas para todas las empresas.`);
      } else {
        setAviso('No se pudo guardar en la nube. Revisá la conexión, recargá la página y probá de nuevo.');
      }
    } finally {
      setAplicando(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-300 overflow-hidden text-xs">
      <div className="px-4 py-3 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900">Ajustes de recetas</h3>
          <p className="text-slate-600 mt-0.5">
            Abrí un archivo de ajustes para ver los cambios antes de aplicarlos. El resto del catálogo no se toca.
          </p>
        </div>
        <label className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-800 cursor-pointer">
          Abrir ajustes
          <input type="file" accept=".json,application/json" onChange={abrir} className="hidden" />
        </label>
      </div>
      {aviso && <p className="px-4 py-3 border-t border-slate-200 font-bold text-slate-800">{aviso}</p>}
      {archivo && (
        <div className="border-t border-slate-200">
          <p className="px-4 pt-3 font-bold text-slate-900">
            {archivo.nombre}: {listas.length} de {filas.length} recetas para ajustar
          </p>
          <div className="divide-y divide-slate-200">
            {filas.map((f, i) => (
              <div key={i} className={`px-4 py-3 ${f.nueva ? '' : 'opacity-70'}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="font-bold text-slate-900">{f.rubro}</span>
                  {f.nueva ? (
                    <span className="text-slate-500 tabular-nums">
                      costo por {f.unidad}: {pesos(f.costoAntes)} a{' '}
                      <strong className="text-slate-900">{pesos(f.costoDespues)}</strong>
                    </span>
                  ) : (
                    <span className="font-semibold text-amber-800">No se toca: {f.estado}</span>
                  )}
                </div>
                <table className="w-full max-w-xl mt-1 tabular-nums">
                  <tbody>
                    {f.renglones.map((c) => (
                      <tr key={c.material} className="text-slate-700">
                        <td className="py-0.5 pr-2">{c.material}</td>
                        <td className="py-0.5 px-2 text-right text-slate-500 w-20">{cantidad(c.actual ?? c.antes)}</td>
                        <td className="py-0.5 pl-2 text-right font-bold text-emerald-700 w-20">{cantidad(c.despues)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
          <div className="px-4 py-3 border-t border-slate-200 flex flex-wrap items-center gap-2 font-bold">
            <button
              type="button"
              disabled={aplicando || !listas.length}
              onClick={aplicar}
              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
            >
              Aplicar {listas.length} ajustes para todos
            </button>
            <button
              type="button"
              disabled={aplicando}
              onClick={() => setArchivo(null)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <span className="font-normal text-slate-500">
              Los presupuestos ya cargados de las empresas conservan sus precios. Los tuyos usan los valores nuevos.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function PanelSeguridadCuentas({ registeredUsers }) {
  const [resumen, setResumen] = useState('');
  const [trabajando, setTrabajando] = useState(false);

  const empresas = registeredUsers.filter((u) => u.id !== CUENTA_ADMIN.id);
  const cantidadPorCorreo = new Map();
  empresas.forEach((u) => {
    const mail = String(u.email || '').toLowerCase();
    cantidadPorCorreo.set(mail, (cantidadPorCorreo.get(mail) || 0) + 1);
  });
  // Cuentas que las reglas nuevas no podrían vincular bien con su correo
  const aRevisar = empresas.filter(
    (u) =>
      !esCorreoValido(u.email) ||
      u.email !== u.email.trim().toLowerCase() ||
      cantidadPorCorreo.get(u.email) > 1 ||
      coleccionObrasDe(u.id) !== `works_${u.id}`
  );
  const sinEnlace = empresas.filter((u) => u.passwordHash && !u.enlaceEnviadoEl && !aRevisar.includes(u));
  const conClaveVieja = registeredUsers.filter((u) => u.passwordHash);

  const ejecutar = async (tarea) => {
    setTrabajando(true);
    try {
      await tarea();
    } catch (err) {
      setResumen(`No se pudo completar: ${mensajeErrorAcceso(err)}`);
    } finally {
      setTrabajando(false);
    }
  };

  const descargarRespaldo = () =>
    ejecutar(async () => {
      setResumen('Preparando el respaldo...');
      const leer = async (nombre) => {
        const snap = await getDocs(collection(db, ...rutaDatos(nombre)));
        return Object.fromEntries(
          snap.docs.map((d) => {
            const { passwordHash: _h, claveMaestra: _c, ...datos } = d.data();
            return [d.id, datos];
          })
        );
      };
      const respaldo = {};
      for (const nombre of ['registered_accounts', 'master_catalog', 'catalog_proposals', 'system_config']) {
        respaldo[nombre] = await leer(nombre);
      }
      let obras = 0;
      for (const id of Object.keys(respaldo.registered_accounts)) {
        const nombre = coleccionObrasDe(id);
        respaldo[nombre] = await leer(nombre);
        obras += Object.keys(respaldo[nombre]).length;
      }
      const url = URL.createObjectURL(new Blob([JSON.stringify(respaldo, null, 1)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `respaldo_presupuestador_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setResumen(`Respaldo descargado: ${Object.keys(respaldo.registered_accounts).length} cuentas y ${obras} presupuestos.`);
    });

  const enviarEnlaces = () => {
    if (!window.confirm(`Se enviará un correo real a ${sinEnlace.length} empresas para que elijan su contraseña. ¿Continuar?`)) return;
    ejecutar(async () => {
      let enviados = 0;
      const fallidos = [];
      for (const u of sinEnlace) {
        setResumen(`Enviando ${enviados + 1} de ${sinEnlace.length}...`);
        try {
          await enviarEnlaceDeClave(u.email);
        } catch (err) {
          if (['auth/too-many-requests', 'auth/quota-exceeded', 'auth/network-request-failed', 'auth/operation-not-allowed'].includes(err?.code)) {
            setResumen(`Se enviaron ${enviados}. ${mensajeErrorAcceso(err)} Después tocá de nuevo: sigue con las que faltan.`);
            return;
          }
          fallidos.push(u.email);
          continue;
        }
        await setDoc(
          doc(db, ...rutaDatos('registered_accounts', u.id)),
          { enlaceEnviadoEl: new Date().toISOString() },
          { merge: true }
        );
        enviados += 1;
      }
      setResumen(`Enlaces enviados: ${enviados}.${fallidos.length ? ` No se pudo con: ${fallidos.join(', ')}.` : ''}`);
    });
  };

  const catalogoLocal = leerDelNavegador('presu_master_catalog_v4');
  // Sirve para el catálogo de este navegador y para una copia guardada en un archivo
  const publicarCatalogo = (catalogo, ajustesGuardados, origen) => {
    const completo = asegurarModuloHierroEnCatalogo(catalogo);
    const cantidades = `${completo.recetas.length} sub-rubros y ${completo.insumos.length} materiales`;
    if (!window.confirm(`Se publicará para todas las empresas el catálogo ${origen} (${cantidades}). Reemplaza al de la nube. ¿Continuar?`)) return;
    ejecutar(async () => {
      await setDoc(doc(db, ...rutaDatos('master_catalog', 'v1')), { ...completo, updatedAt: new Date().toISOString() });
      const { claveMaestra: _c, ...ajustes } = ajustesGuardados || {};
      if (Object.keys(ajustes).length) await setDoc(doc(db, ...rutaDatos('system_config', 'global')), ajustes, { merge: true });
      setResumen(`Catálogo publicado en la nube: ${cantidades}.`);
    });
  };

  const subirCatalogo = () =>
    publicarCatalogo(catalogoLocal, leerDelNavegador('presu_sys_settings_v4'), 'guardado en este navegador');

  // Acepta la copia del navegador y también el archivo de "Descargar respaldo"
  const cargarCatalogoDeArchivo = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    try {
      const copia = JSON.parse(await archivo.text());
      const catalogo = copia.presu_master_catalog_v4 || copia.master_catalog?.v1;
      if (!catalogo?.insumos?.length || !catalogo?.recetas?.length) {
        setResumen(`"${archivo.name}" no tiene un catálogo guardado.`);
        return;
      }
      publicarCatalogo(catalogo, copia.presu_sys_settings_v4 || copia.system_config?.global, `del archivo "${archivo.name}"`);
    } catch {
      setResumen(`No se pudo leer "${archivo.name}": no es una copia del presupuestador.`);
    }
  };

  const borrarClavesViejas = () => {
    if (!window.confirm(`Se borrarán las contraseñas viejas de ${conClaveVieja.length} cuentas. Los presupuestos no se tocan. ¿Continuar?`)) return;
    ejecutar(async () => {
      for (const u of conClaveVieja) {
        await setDoc(doc(db, ...rutaDatos('registered_accounts', u.id)), { passwordHash: deleteField() }, { merge: true });
      }
      await setDoc(doc(db, ...rutaDatos('system_config', 'global')), { claveMaestra: deleteField() }, { merge: true });
      setResumen('Contraseñas viejas borradas.');
    });
  };

  const claseBoton = 'px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-semibold disabled:opacity-50';
  return (
    <div className="bg-slate-50 border border-slate-300 rounded-2xl p-4 space-y-3 text-xs">
      <div className="font-extrabold text-slate-900">Seguridad de las cuentas</div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={trabajando} onClick={descargarRespaldo} className={claseBoton}>
          Descargar respaldo
        </button>
        {sinEnlace.length > 0 && (
          <button type="button" disabled={trabajando} onClick={enviarEnlaces} className={claseBoton}>
            Enviar enlace de contraseña ({sinEnlace.length})
          </button>
        )}
        {conClaveVieja.length > 0 && (
          <button type="button" disabled={trabajando} onClick={borrarClavesViejas} className={claseBoton}>
            Borrar contraseñas viejas ({conClaveVieja.length})
          </button>
        )}
        {catalogoLocal?.insumos?.length > 0 && (
          <button type="button" disabled={trabajando} onClick={subirCatalogo} className={claseBoton}>
            Subir el catálogo de este navegador
          </button>
        )}
        <label className={`${claseBoton} cursor-pointer ${trabajando ? 'opacity-50 pointer-events-none' : ''}`}>
          Cargar catálogo desde una copia
          <input type="file" accept=".json,application/json" onChange={cargarCatalogoDeArchivo} className="hidden" />
        </label>
      </div>
      {resumen && <div className="font-bold text-slate-700">{resumen}</div>}
      {aRevisar.length > 0 && (
        <div className="text-amber-900 bg-amber-50 border border-amber-300 rounded-lg p-2">
          Cuentas para revisar a mano (correo repetido, inválido o con mayúsculas):{' '}
          {aRevisar.map((u) => `${u.nombre || 'Sin nombre'} (${u.email || 'sin correo'})`).join(', ')}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// PANEL ADMINISTRADOR:
// - CARGA Y DESCARGA DIRECTA DE MATRIZ EXCEL (rendimientos + materiales.xlsx)
// - DEPURADOR / UNIFICADOR DE RUBROS Y MATERIALES REPETIDOS O SIMILARES (SIN PÉRDIDA)
// - VER EMPRESAS INSCRIPTAS Y VER PRESUPUESTOS DE EMPRESAS
// - DOBLE CLIC EN MATERIALES O SUB-RUBROS PARA RENOMBRAR O FUSIONAR
// ============================================================================
// ============================================================================
// PRECIOS PARA REVISAR (solo el administrador)
// ============================================================================
const PRECIO_MUY_BAJO = { material: 10, subrubro: 100 }; // en pesos, por unidad
// Tareas que normalmente no llevan materiales. Incluye las erratas del catálogo ("escavacion", "demlicion").
const SOLO_MANO_DE_OBRA = /e[xs]cavac|dem(o)?lici|traslado|desmonte|retiro|picado|limpieza|capataz/;

function listarPreciosParaRevisar(catalogo, tcUyu, revisados = {}) {
  const tc = parseNumeroSeguro(tcUyu) || 42.5;
  const enPesos = (usd) => Number((usd * tc).toFixed(2));
  const insumos = construirInsumosEfectivos({ insumosMaestros: catalogo?.insumos, isAdminSession: true });
  const insMap = new Map(insumos.map((i) => [i.id, i]));
  const desglose = crearDesgloseReceta({
    insumosEfectivos: insumos,
    factorDesperdicioMat: 1,
    factorRendimientoMO: 1,
    factorBeneficio: 1
  });
  const usos = new Map();
  const subrubros = [];
  let incompletos = 0;

  (catalogo?.recetas || []).forEach((rec) => {
    const usados = (rec.insumos || [])
      .filter((c) => parseNumeroSeguro(c.cantidad) > 0 && insMap.has(c.insumoId))
      .map((c) => insMap.get(c.insumoId));
    new Set(usados).forEach((ins) => usos.set(ins.id, [...(usos.get(ins.id) || []), formatearTextoOracion(rec.rubro)]));
    // Si le falta el precio de un material ya sale en esa lista
    if (usados.some((ins) => !(ins.precioEfectivo > 0))) {
      incompletos += 1;
      return;
    }
    const clave = `R_${rec.id}`;
    if (revisados[clave]) return;
    const costo = enPesos(desglose(rec).directoUnit);
    const conMateriales = usados.some((ins) => !esInsumoManoDeObra(ins)) || parseNumeroSeguro(rec.precioBaseMat) > 0;
    const motivo = !(costo > 0)
      ? 'Sin materiales ni mano de obra'
      : costo < PRECIO_MUY_BAJO.subrubro
      ? 'Costo muy bajo'
      : !conMateriales && !SOLO_MANO_DE_OBRA.test(normalizarTexto(rec.rubro))
      ? 'Solo tiene mano de obra'
      : null;
    if (motivo) subrubros.push({ clave, rec, costo, motivo });
  });

  const materiales = insumos
    .filter((i) => usos.has(i.id))
    .map((i) => ({ clave: `M_${i.id}`, insumo: i, pesos: enPesos(i.precioEfectivo), usos: usos.get(i.id) }));
  const sinPrecio = materiales.filter((m) => !(m.insumo.precioEfectivo > 0)).sort((a, b) => b.usos.length - a.usos.length);
  const muyBajos = materiales
    .filter((m) => m.insumo.precioEfectivo > 0 && m.pesos < PRECIO_MUY_BAJO.material && !revisados[m.clave])
    .sort((a, b) => a.pesos - b.pesos);
  const orden = ['Sin materiales ni mano de obra', 'Costo muy bajo', 'Solo tiene mano de obra'];
  subrubros.sort((a, b) => orden.indexOf(a.motivo) - orden.indexOf(b.motivo));
  return { sinPrecio, muyBajos, subrubros, incompletos, total: sinPrecio.length + muyBajos.length + subrubros.length };
}

const BOTON_REVISAR =
  'px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold whitespace-nowrap disabled:opacity-50';

function MaterialParaRevisar({ material, ocupado, onGuardar, onEstaBien }) {
  const { insumo, pesos, usos } = material;
  const original = pesos > 0 ? String(pesos).replace('.', ',') : '';
  const [texto, setTexto] = useState(original);
  useEffect(() => setTexto(original), [original]);
  // "1.200" son mil doscientos pesos, igual que como se muestran los precios
  const nuevo = parseNumeroSeguro(/^\d{1,3}(\.\d{3})+$/.test(texto) ? texto.replace(/\./g, '') : texto);
  const cambio = nuevo > 0 && nuevo !== pesos;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (cambio && !ocupado) onGuardar(insumo, nuevo);
      }}
      className="px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-2"
    >
      <div className="min-w-0 flex-1 basis-full sm:basis-0">
        <div className="text-sm font-bold text-slate-900">{insumo.nombre}</div>
        <div className="text-xs text-slate-500">
          {usos.length === 1 ? 'Lo usa' : 'Lo usan'}: {usos.slice(0, 2).join(', ')}
          {usos.length > 2 && ` y ${usos.length - 2} más`}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        <label className="flex items-center gap-1.5 text-sm text-slate-500">
          $
          <input
            type="text"
            inputMode="decimal"
            aria-label={`Precio en pesos de ${insumo.nombre}`}
            value={texto}
            placeholder="0"
            onChange={(e) => setTexto(limpiarTextoDecimalInput(e.target.value))}
            className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-right font-bold text-slate-900"
          />
        </label>
        <span className="text-xs text-slate-500">por {insumo.unidad || 'u'}</span>
        {onEstaBien && !cambio ? (
          <button type="button" disabled={ocupado} onClick={onEstaBien} className={BOTON_REVISAR}>
            Está bien
          </button>
        ) : (
          <button
            type="submit"
            disabled={ocupado || !cambio}
            className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
          >
            Guardar
          </button>
        )}
      </div>
    </form>
  );
}

function SeccionParaRevisar({ titulo, explicacion, color, lista, fila }) {
  const [todos, setTodos] = useState(false);
  if (!lista.length) return null;
  return (
    <div className="border-t border-slate-200">
      <div className="px-4 pt-4 pb-1 flex gap-2">
        <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${color}`} />
        <div>
          <h4 className="text-sm font-bold text-slate-900">
            {titulo} ({lista.length})
          </h4>
          <p className="text-xs text-slate-600 mt-0.5">{explicacion}</p>
        </div>
      </div>
      <div className="divide-y divide-slate-100">{(todos ? lista : lista.slice(0, 4)).map(fila)}</div>
      {lista.length > 4 && (
        <button
          type="button"
          aria-expanded={todos}
          onClick={() => setTodos(!todos)}
          className="px-4 pb-3 pt-1 text-xs font-bold text-blue-700 hover:underline"
        >
          {todos ? 'Ver menos' : `Ver los ${lista.length}`}
        </button>
      )}
    </div>
  );
}

function PreciosParaRevisar({ alertas, revisados = {}, tcUyu, onGuardarPrecio, onEditReceta, onCambiarRevisados }) {
  const [ocupado, setOcupado] = useState(false);
  const moneda = { moneda: 'URU', tcUyu: 1 }; // los costos ya vienen en pesos
  const marcados = Object.keys(revisados).filter((k) => revisados[k]);
  const hacer = async (accion) => {
    setOcupado(true);
    try {
      await accion();
    } finally {
      setOcupado(false);
    }
  };
  const estaBien = (clave) => hacer(() => onCambiarRevisados({ ...revisados, [clave]: true }));
  const guardar = (insumo, pesos) => hacer(() => onGuardarPrecio(insumo, pesos / (parseNumeroSeguro(tcUyu) || 42.5)));
  // La nube suma campos, no los borra: para volver a mostrarlos se guardan en false
  const mostrarDeNuevo = marcados.length > 0 && (
    <button
      type="button"
      disabled={ocupado}
      onClick={() => hacer(() => onCambiarRevisados(Object.fromEntries(marcados.map((k) => [k, false]))))}
      className="text-xs font-bold text-slate-600 hover:underline disabled:opacity-50"
    >
      Volver a mostrar lo que marcaste "Está bien" ({marcados.length})
    </button>
  );

  if (!alertas.total) {
    return (
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        <p className="text-xs text-slate-500">No hay precios para revisar.</p>
        {mostrarDeNuevo}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-rose-200 overflow-hidden">
      <div className="bg-rose-50 px-4 py-3">
        <h3 className="text-sm font-bold text-rose-950">Precios para revisar ({alertas.total})</h3>
        <p className="text-xs text-rose-900 mt-0.5">
          {alertas.incompletos > 0 &&
            (alertas.incompletos === 1
              ? 'Hay 1 sub-rubro que da menos de lo que cuesta porque usa un material sin precio. '
              : `Hay ${alertas.incompletos} sub-rubros que dan menos de lo que cuestan porque usan un material sin precio. `)}
          Lo que cargues acá pasa al catálogo de todas las empresas. Los presupuestos ya cargados conservan sus precios.
        </p>
      </div>
      <SeccionParaRevisar
        titulo="Materiales sin precio"
        explicacion="Están en $ 0 y algún sub-rubro los usa. Al cargar el precio, la alerta se va sola."
        color="text-rose-600"
        lista={alertas.sinPrecio}
        fila={(m) => <MaterialParaRevisar key={m.clave} material={m} ocupado={ocupado} onGuardar={guardar} />}
      />
      <SeccionParaRevisar
        titulo="Materiales con precio muy bajo"
        explicacion={`Cuestan menos de $ ${PRECIO_MUY_BAJO.material}. Si el precio es correcto, tocá "Está bien" y no te avisa más.`}
        color="text-amber-600"
        lista={alertas.muyBajos}
        fila={(m) => (
          <MaterialParaRevisar
            key={m.clave}
            material={m}
            ocupado={ocupado}
            onGuardar={guardar}
            onEstaBien={() => estaBien(m.clave)}
          />
        )}
      />
      <SeccionParaRevisar
        titulo="Sub-rubros con costo muy bajo o incompleto"
        explicacion={`Están vacíos, cuestan menos de $ ${PRECIO_MUY_BAJO.subrubro} por unidad o solo tienen mano de obra. No cuenta excavaciones, demoliciones ni traslados.`}
        color="text-amber-600"
        lista={alertas.subrubros}
        fila={({ clave, rec, costo, motivo }) => (
          <div key={clave} className="px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-2">
            <div className="min-w-0 flex-1 basis-full sm:basis-0">
              <div className="text-sm font-bold text-slate-900">{formatearTextoOracion(rec.rubro)}</div>
              <div className="text-xs text-slate-500">
                {motivo} · {inferirRubroPadre(rec)}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <span className="text-sm font-bold text-slate-900 mr-2">
                {formatMoney(costo, moneda, costo > 0 && costo < 100 ? 2 : 0)}{' '}
                <span className="text-xs font-medium text-slate-500">por {rec.unidad}</span>
              </span>
              <button type="button" disabled={ocupado} onClick={() => onEditReceta(rec)} className={BOTON_REVISAR}>
                Editar
              </button>
              <button type="button" disabled={ocupado} onClick={() => estaBien(clave)} className={BOTON_REVISAR}>
                Está bien
              </button>
            </div>
          </div>
        )}
      />
      {mostrarDeNuevo && <div className="px-4 py-3 border-t border-slate-200">{mostrarDeNuevo}</div>}
    </div>
  );
}

function PanelAdministradorView({
  preciosParaRevisar,
  onGuardarPrecioMaterial,
  systemSettings,
  registeredUsers,
  masterCatalog,
  cambiosEmpresas = [],
  tcUyu,
  onResolverCambio,
  onAplicarAjustes,
  onOpenNewSubrubro,
  onEditReceta,
  onRenameInsumoGlobal,
  onRenameRecetaGlobal,
  onMergeInsumosGlobal,
  onMergeRecetasGlobal,
  onUpdateSystemSettings,
  onSaveMasterCatalog,
  onDeleteEmpresa,
  onPdfObra
}) {
  const [filtroRendimientos, setFiltroRendimientos] = useState('');
  const [filtroMateriales, setFiltroMateriales] = useState('');
  const [monedaMatAdmin, setMonedaMatAdmin] = useState('USD'); // 'URU' | 'USD'
  const [csvResumen, setCsvResumen] = useState('');
  const [monedaFila2Excel, setMonedaFila2Excel] = useState('URU');
  const [tcExcelImport, setTcExcelImport] = useState(42.5);
  const [procesandoMatrizExcel, setProcesandoMatrizExcel] = useState(false);
  const [vistaAdminExtra, setVistaAdminExtra] = useState(null);
  const [presupuestosEmpresas, setPresupuestosEmpresas] = useState([]);
  const [cargandoPresupuestos, setCargandoPresupuestos] = useState(false);
  const [editRecId, setEditRecId] = useState(null);
  const [editRecNombre, setEditRecNombre] = useState('');
  const [editMatId, setEditMatId] = useState(null);
  const [editMatNombre, setEditMatNombre] = useState('');

  // Estados del unificador manual y pares ignorados en el Depurador (persistidos en nube y local)
  const [tipoFusionManual, setTipoFusionManual] = useState('MATERIAL');
  const [idPrincipalManual, setIdPrincipalManual] = useState('');
  const [idAbsorberManual, setIdAbsorberManual] = useState('');
  const [paresIgnorados, setParesIgnorados] = useState(() => {
    let locales = {};
    try {
      const raw = localStorage.getItem('presu_pares_ignorados_v1');
      if (raw) locales = JSON.parse(raw) || {};
    } catch {}
    return { ...locales, ...(systemSettings?.paresIgnoradosDepurador || {}) };
  });

  useEffect(() => {
    if (systemSettings?.paresIgnoradosDepurador) {
      setParesIgnorados((prev) => ({ ...prev, ...systemSettings.paresIgnoradosDepurador }));
    }
  }, [systemSettings?.paresIgnoradosDepurador]);

  const ignorarParPermanentemente = async (keyPar) => {
    const next = { ...paresIgnorados, [keyPar]: true };
    setParesIgnorados(next);
    try {
      localStorage.setItem('presu_pares_ignorados_v1', JSON.stringify(next));
    } catch {}
    await onUpdateSystemSettings?.({ paresIgnoradosDepurador: next });
  };

  const [insumosEdit, setInsumosEdit] = useState(
    () => asegurarModuloHierroEnCatalogo(masterCatalog).insumos
  );
  const [recetasEdit, setRecetasEdit] = useState(
    () => asegurarModuloHierroEnCatalogo(masterCatalog).recetas
  );

  useEffect(() => {
    const completo = asegurarModuloHierroEnCatalogo(masterCatalog);
    setInsumosEdit(completo.insumos);
    setRecetasEdit(completo.recetas);
  }, [masterCatalog]);

  // Detector automático de Materiales y Sub-rubros repetidos o muy parecidos
  const sugerenciasSimilares = useMemo(() => {
    const paresMat = [];
    const mats = insumosEdit.filter((i) => !esInsumoManoDeObra(i) && !esInsumoPerfil(i.id));
    for (let i = 0; i < mats.length; i++) {
      for (let j = i + 1; j < mats.length; j++) {
        const [id1, id2] = [String(mats[i].id), String(mats[j].id)].sort();
        const keyPar = `M_${id1}_${id2}`;
        if (paresIgnorados[keyPar] || paresIgnorados[`M_${mats[i].id}_${mats[j].id}`]) continue;
        const sim = calcularSimilitudTextos(mats[i].nombre, mats[j].nombre);
        if (sim >= 0.72) {
          paresMat.push({ keyPar, sim, a: mats[i], b: mats[j] });
        }
      }
    }
    paresMat.sort((x, y) => y.sim - x.sim);

    const paresRec = [];
    for (let i = 0; i < recetasEdit.length; i++) {
      for (let j = i + 1; j < recetasEdit.length; j++) {
        const [id1, id2] = [String(recetasEdit[i].id), String(recetasEdit[j].id)].sort();
        const keyPar = `R_${id1}_${id2}`;
        if (paresIgnorados[keyPar] || paresIgnorados[`R_${recetasEdit[i].id}_${recetasEdit[j].id}`]) continue;
        if (esRecetaEstructura(id1) && esRecetaEstructura(id2)) continue;
        const sim = calcularSimilitudTextos(recetasEdit[i].rubro, recetasEdit[j].rubro);
        if (sim >= 0.74) {
          paresRec.push({ keyPar, sim, a: recetasEdit[i], b: recetasEdit[j] });
        }
      }
    }
    paresRec.sort((x, y) => y.sim - x.sim);

    return {
      materiales: paresMat.slice(0, 60),
      recetas: paresRec.slice(0, 60),
      total: paresMat.length + paresRec.length
    };
  }, [insumosEdit, recetasEdit, paresIgnorados]);

  const unificarTodosLosIdenticosDeUnClic = async () => {
    let catActual = { insumos: [...insumosEdit], recetas: [...recetasEdit] };
    let matFusionados = 0;
    let recFusionadas = 0;

    const vistosMat = new Map();
    for (const m of [...catActual.insumos]) {
      if (esInsumoManoDeObra(m)) continue;
      const k = claveCanonicaComparacion(m.nombre);
      if (!k) continue;
      if (vistosMat.has(k)) {
        catActual = unificarInsumoEnCatalogoMaestro(catActual, vistosMat.get(k), m.id);
        matFusionados += 1;
      } else {
        vistosMat.set(k, m.id);
      }
    }

    const vistosRec = new Map();
    for (const r of [...catActual.recetas]) {
      const k = `${claveCanonicaComparacion(r.rubro)}__${normalizarTexto(r.unidad || '')}`;
      if (!k) continue;
      if (vistosRec.has(k)) {
        catActual = unificarRecetaEnCatalogoMaestro(catActual, vistosRec.get(k), r.id);
        recFusionadas += 1;
      } else {
        vistosRec.set(k, r.id);
      }
    }

    setInsumosEdit(catActual.insumos);
    setRecetasEdit(catActual.recetas);
    await onSaveMasterCatalog(catActual);
    setCsvResumen(
      `Unificación automática lista: ${recFusionadas} sub-rubros repetidos y ${matFusionados} materiales repetidos fusionados sin pérdida.`
    );
  };

  const importarPlanillaMatrizExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcesandoMatrizExcel(true);
    setCsvResumen('Leyendo matriz Excel (Filas, Precios Fila 2, Intersecciones y depurando repetidos)...');

    try {
      const XLSX = await cargarSheetJs();
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheetName = wb.SheetNames[0];
      const ws = wb.Sheets[sheetName];
      const filas2D = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

      const factorADolar = monedaFila2Excel === 'URU' ? (parseNumeroSeguro(tcExcelImport) || 42.5) : 1;
      const resultado = parsearMatrizExcelRendimientosMateriales(filas2D, factorADolar);
      const catalogoConHierro = asegurarModuloHierroEnCatalogo(resultado);

      setInsumosEdit(catalogoConHierro.insumos);
      setRecetasEdit(catalogoConHierro.recetas);
      await onSaveMasterCatalog({
        insumos: catalogoConHierro.insumos,
        recetas: catalogoConHierro.recetas
      });

      setCsvResumen(
        `Matriz "${file.name}" publicada: ${catalogoConHierro.recetas.length} sub-rubros únicos y ${catalogoConHierro.insumos.length} insumos únicos ` +
          `(depurados automáticamente ${resultado.rubrosUnificados || 0} rubros repetidos y ${resultado.materialesUnificados || 0} materiales repetidos).`
      );
    } catch (err) {
      console.error('Error importando matriz Excel:', err);
      setCsvResumen(`Error al leer "${file.name}": ${err?.message || 'formato inválido'}`);
    } finally {
      setProcesandoMatrizExcel(false);
      e.target.value = '';
    }
  };

  const descargarPlanillaMatrizExcel = async () => {
    try {
      const factorExport = monedaFila2Excel === 'URU' ? (parseNumeroSeguro(tcExcelImport) || 42.5) : 1;
      const sufijo = monedaFila2Excel === 'URU' ? 'UYU' : 'USD';
      await exportarMatrizExcelRendimientosMateriales(insumosEdit, recetasEdit, factorExport, sufijo);
      setCsvResumen(`Matriz Excel descargada en ${sufijo} con todos los rubros y materiales actualizados.`);
    } catch (err) {
      setCsvResumen(`No se pudo generar el Excel: ${err?.message || 'error'}`);
    }
  };

  const cargarPresupuestosDeTodasLasEmpresas = async (soloId) => {
    setVistaAdminExtra('PRESUPUESTOS');
    setCargandoPresupuestos(true);
    const acumulados = [];

    try {
      for (const acc of registeredUsers.filter((u) => !soloId || u.id === soloId)) {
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
    const tokens = q.split(/\s+/).filter(Boolean);
    return recetasEdit.filter((r) => {
      const txt = normalizarTexto(`${r.codigo || ''} ${r.rubro || ''} ${r.rubroPadre || ''}`);
      return tokens.every((t) => txt.includes(t));
    });
  }, [recetasEdit, filtroRendimientos]);

  const materialesFiltrados = useMemo(() => {
    const q = normalizarTexto(filtroMateriales);
    const base = !q
      ? insumosEdit
      : insumosEdit.filter((i) => {
          const txt = normalizarTexto(`${i.codigo || ''} ${i.familia || ''} ${i.nombre || ''}`);
          return q.split(/\s+/).filter(Boolean).every((t) => txt.includes(t));
        });

    return [...base].sort((a, b) => prioridadOrdenInsumo(a) - prioridadOrdenInsumo(b));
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
              setVistaAdminExtra((prev) => (prev === 'DEPURADOR' ? null : 'DEPURADOR'))
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
              vistaAdminExtra === 'DEPURADOR'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
            }`}
          >
            Unificar Repetidos / Similares ({sugerenciasSimilares.total})
          </button>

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
          <button
            type="button"
            onClick={() => onSaveMasterCatalog({ insumos: insumosEdit, recetas: recetasEdit })}
            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
          >
            Publicar Catálogo ({recetasEdit.length} sub · {insumosEdit.length} mat)
          </button>
        </div>
      </div>

      <CambiosDeEmpresas cambios={cambiosEmpresas} tcUyu={tcUyu} onResolver={onResolverCambio} />

      <PreciosParaRevisar
        alertas={preciosParaRevisar}
        revisados={systemSettings?.preciosRevisados}
        tcUyu={tcUyu}
        onGuardarPrecio={onGuardarPrecioMaterial}
        onEditReceta={onEditReceta}
        onCambiarRevisados={(preciosRevisados) => onUpdateSystemSettings({ preciosRevisados })}
      />

      <AjustesDeRecetas catalogo={masterCatalog} tcUyu={tcUyu} onAplicar={onAplicarAjustes} />

      {db && <PanelSeguridadCuentas registeredUsers={registeredUsers} />}

      {/* MOTOR DIRECTO DE MATRIZ EXCEL (rendimientos + materiales.xlsx) */}
      <div className="bg-blue-50/70 border-2 border-blue-200 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-extrabold text-blue-950 uppercase tracking-wide">
              Matriz Excel: rendimientos + materiales.xlsx (A: Rubro · B: Detalle · C: Sub-rubro · D: Unidad · E: Peón · F: Oficial · G+: Materiales · Fila 2: Precios)
            </div>
            <div className="text-slate-600 mt-0.5">
              Al cargar tu Excel se importan todas las intersecciones y se unifican automáticamente copias repetidas. Podés descargar el Excel actualizado en cualquier momento.
            </div>
            {csvResumen && <div className="text-emerald-700 font-bold mt-1.5">{csvResumen}</div>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={monedaFila2Excel}
              onChange={(e) => setMonedaFila2Excel(e.target.value)}
              className="rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 font-bold text-slate-800"
            >
              <option value="URU">Fila 2 en $ (Pesos UYU)</option>
              <option value="USD">Fila 2 en US$ (Dólares)</option>
            </select>

            {monedaFila2Excel === 'URU' && (
              <div className="flex items-center gap-1 bg-white border border-blue-300 rounded-lg px-2 py-1">
                <span className="text-slate-500 font-semibold">TC:</span>
                <DecimalTextInput
                  value={tcExcelImport}
                  onValueChange={(num) => setTcExcelImport(num || 42.5)}
                  className="w-12 text-right font-bold text-slate-800 focus:outline-none"
                />
              </div>
            )}

            <label
              className={`px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                procesandoMatrizExcel ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{procesandoMatrizExcel ? 'Importando...' : 'Cargar Matriz .XLSX'}</span>
              <input
                type="file"
                accept=".xlsx,.xls,.xlsm"
                onChange={importarPlanillaMatrizExcel}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={descargarPlanillaMatrizExcel}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar Matriz .XLSX</span>
            </button>
          </div>
        </div>
      </div>

      {/* PANEL: DEPURADOR Y UNIFICADOR DE RUBROS Y MATERIALES REPETIDOS O SIMILARES */}
      {vistaAdminExtra === 'DEPURADOR' && (
        <div className="border-2 border-amber-300 bg-amber-50/50 rounded-2xl p-4 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 pb-2.5">
            <div>
              <h3 className="text-xs font-extrabold uppercase text-amber-950">
                Unificador de Rubros y Materiales Repetidos o Escritos Distinto (Sin Pérdida en Presupuestos)
              </h3>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Al eliminar una copia, su código, ID y nombre quedan guardados dentro del ítem oficial: cuando cualquier constructor abre su presupuesto, se actualiza solo al ítem que quedó sin perder cantidades ni metrajes.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={unificarTodosLosIdenticosDeUnClic}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
              >
                Unificar todos los idénticos (1 clic)
              </button>
              <button
                type="button"
                onClick={() => setVistaAdminExtra(null)}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white font-semibold text-slate-700"
              >
                Cerrar
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-amber-200 p-3 space-y-2">
            <div className="font-bold text-slate-800">
              Unificación manual libre (para ítems escritos muy distinto o con marcas diferentes)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
              <div className="md:col-span-2">
                <label className="text-[10px] font-bold uppercase text-slate-500">Tipo</label>
                <select
                  value={tipoFusionManual}
                  onChange={(e) => {
                    setTipoFusionManual(e.target.value);
                    setIdPrincipalManual('');
                    setIdAbsorberManual('');
                  }}
                  className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white font-bold"
                >
                  <option value="MATERIAL">Materiales</option>
                  <option value="RUBRO">Sub-rubros</option>
                </select>
              </div>

              <div className="md:col-span-4">
                <label className="text-[10px] font-bold uppercase text-emerald-700">
                  1) Ítem Oficial que QUEDA
                </label>
                <select
                  value={idPrincipalManual}
                  onChange={(e) => setIdPrincipalManual(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-emerald-300 px-2 py-1.5 bg-white"
                >
                  <option value="">Seleccionar el que queda...</option>
                  {tipoFusionManual === 'MATERIAL'
                    ? insumosEdit.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nombre} ({m.unidad} · US$ {Number(m.precio || 0).toFixed(2)})
                        </option>
                      ))
                    : recetasEdit.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.codigo} — {r.rubro} ({r.unidad})
                        </option>
                      ))}
                </select>
              </div>

              <div className="md:col-span-4">
                <label className="text-[10px] font-bold uppercase text-rose-700">
                  2) Copia repetida que SE ABSORBE Y ELIMINA
                </label>
                <select
                  value={idAbsorberManual}
                  onChange={(e) => setIdAbsorberManual(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-rose-300 px-2 py-1.5 bg-white"
                >
                  <option value="">Seleccionar la copia a eliminar...</option>
                  {tipoFusionManual === 'MATERIAL'
                    ? insumosEdit
                        .filter((m) => m.id !== idPrincipalManual)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nombre} ({m.unidad} · US$ {Number(m.precio || 0).toFixed(2)})
                          </option>
                        ))
                    : recetasEdit
                        .filter((r) => r.id !== idPrincipalManual)
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.codigo} — {r.rubro} ({r.unidad})
                          </option>
                        ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <button
                  type="button"
                  disabled={!idPrincipalManual || !idAbsorberManual || idPrincipalManual === idAbsorberManual}
                  onClick={async () => {
                    if (tipoFusionManual === 'MATERIAL') {
                      await onMergeInsumosGlobal?.(idPrincipalManual, idAbsorberManual);
                    } else {
                      await onMergeRecetasGlobal?.(idPrincipalManual, idAbsorberManual);
                    }
                    setIdAbsorberManual('');
                  }}
                  className="w-full py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold"
                >
                  Unificar en 1 solo
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
              <div className="font-bold text-slate-800">
                Sub-rubros repetidos o muy parecidos detectados ({sugerenciasSimilares.recetas.length})
              </div>
              {sugerenciasSimilares.recetas.length === 0 ? (
                <div className="text-slate-500 py-3">No se detectaron sub-rubros repetidos o similares pendientes.</div>
              ) : (
                <div className="divide-y max-h-64 overflow-y-auto">
                  {sugerenciasSimilares.recetas.map((par) => (
                    <div key={par.keyPar} className="py-2 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-amber-800 font-bold">
                        <span>Coincidencia {Math.round(par.sim * 100)}%</span>
                        <button
                          type="button"
                          onClick={() => ignorarParPermanentemente(par.keyPar)}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          Son distintos (ignorar)
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-800">
                        <div>
                          <strong>1:</strong> {par.a.codigo} — {par.a.rubro} ({par.a.unidad})
                        </div>
                        <div>
                          <strong>2:</strong> {par.b.codigo} — {par.b.rubro} ({par.b.unidad})
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => onMergeRecetasGlobal?.(par.a.id, par.b.id)}
                          className="px-2 py-0.5 rounded bg-emerald-600 text-white font-semibold text-[11px]"
                        >
                          Dejar 1° (absorber 2°)
                        </button>
                        <button
                          type="button"
                          onClick={() => onMergeRecetasGlobal?.(par.b.id, par.a.id)}
                          className="px-2 py-0.5 rounded bg-blue-600 text-white font-semibold text-[11px]"
                        >
                          Dejar 2° (absorber 1°)
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
              <div className="font-bold text-slate-800">
                Materiales repetidos o muy parecidos detectados ({sugerenciasSimilares.materiales.length})
              </div>
              {sugerenciasSimilares.materiales.length === 0 ? (
                <div className="text-slate-500 py-3">No se detectaron materiales repetidos o similares pendientes.</div>
              ) : (
                <div className="divide-y max-h-64 overflow-y-auto">
                  {sugerenciasSimilares.materiales.map((par) => (
                    <div key={par.keyPar} className="py-2 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-amber-800 font-bold">
                        <span>Coincidencia {Math.round(par.sim * 100)}%</span>
                        <button
                          type="button"
                          onClick={() => ignorarParPermanentemente(par.keyPar)}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          Son distintos (ignorar)
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-800">
                        <div>
                          <strong>1:</strong> {par.a.nombre} ({par.a.unidad} · US$ {Number(par.a.precio || 0).toFixed(2)})
                        </div>
                        <div>
                          <strong>2:</strong> {par.b.nombre} ({par.b.unidad} · US$ {Number(par.b.precio || 0).toFixed(2)})
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => onMergeInsumosGlobal?.(par.a.id, par.b.id)}
                          className="px-2 py-0.5 rounded bg-emerald-600 text-white font-semibold text-[11px]"
                        >
                          Dejar 1° (absorber 2°)
                        </button>
                        <button
                          type="button"
                          onClick={() => onMergeInsumosGlobal?.(par.b.id, par.a.id)}
                          className="px-2 py-0.5 rounded bg-blue-600 text-white font-semibold text-[11px]"
                        >
                          Dejar 2° (absorber 1°)
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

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
<th className="px-3 py-2">Acciones</th>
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
<td className="px-3 py-2 whitespace-nowrap">
<button type="button" onClick={() => cargarPresupuestosDeTodasLasEmpresas(u.id)} className="text-blue-600 font-bold mr-3">Presupuestos</button>
{u.id !== 'acc_admin_obra' && <button type="button" onClick={() => onDeleteEmpresa(u)} className="text-rose-600 font-bold">Eliminar</button>}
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
<th className="px-3 py-2">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {presupuestosEmpresas.map((obra) => {
                    const cfg = { ...INITIAL_CONFIG, ...(obra.config || {}) };
                    const subs = Array.isArray(obra.subrubrosObra) ? obra.subrubrosObra : [];
                    const sumaUsd = calcularObraGuardada(obra, masterCatalog).totales.sumaSubtotales;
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
<td className="px-3 py-2"><button type="button" onClick={() => onPdfObra(obra)} className="text-blue-600 font-bold">Ver PDF</button></td>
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
          <div className="font-bold text-slate-800">Importar CSV complementarios (opcional)</div>
          <div className="text-slate-500">
            Subí archivos CSV con "rendimientos" o "materiales" en el nombre si querés anexar listados adicionales.
          </div>
        </div>
        <label className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
          <span>Subir archivos .CSV</span>
          <input type="file" accept=".csv,.txt" multiple onChange={importarArchivosListadosCsv} className="hidden" />
        </label>
      </div>

      </section>
  );
}

// Reparte los cortes en barras (primero los más largos) para aprovechar sobrantes
// Con `tolerancia` (m), lo que se come el disco no obliga a comprar otra barra: de una de 12 m salen dos de 6 m.
function contarBarras(cortes, largoBarra, tolerancia = 0) {
  let enteras = 0;
  const libres = [];
  [...cortes].sort((a, b) => b - a).forEach((largo) => {
    enteras += Math.floor(largo / largoBarra);
    const resto = Number((largo % largoBarra).toFixed(3));
    if (!resto) return;
    const i = libres.findIndex((l) => l + tolerancia >= resto);
    if (i >= 0) libres[i] -= resto + 0.003;
    else libres.push(largoBarra - resto - 0.003);
  });
  return enteras + libres.length;
}

// "8 de 3 m · 2 de 4,5 m"
function textoCortes(cortes) {
  const veces = new Map();
  cortes.forEach((l) => veces.set(l, (veces.get(l) || 0) + 1));
  return [...veces]
    .sort(([a], [b]) => b - a)
    .map(([l, n]) => `${n} de ${l.toLocaleString('es-UY', { maximumFractionDigits: 3 })} m`)
    .join(' · ');
}

// Despiece para la barraca: cada perfil de los sub-rubros en kg, con sus cortes y las barras a pedir
function calcularPerfilesAPedir(subrubros, factorDesperdicioMat) {
  const acum = new Map();

  subrubros.forEach((sr) => {
    if (tipoDimensionUnidad(sr.unidad) !== 'KG') return;
    const refs = Array.isArray(sr.referenciasCalc) ? sr.referenciasCalc : [];
    refs.forEach((ref) => {
      const nombrePerfil = String(ref.perfilNombre || '').trim();
      const pesoKgM = parseNumeroSeguro(ref.pesoKgM);
      const veces = parseNumeroSeguro(ref.veces ?? 1);
      const largo = parseNumeroSeguro(ref.largo);
      if (!nombrePerfil || veces <= 0 || largo <= 0) return;

      const tipoPerfil = ref.tipoPerfil || (normalizarTexto(nombrePerfil).includes('galv') || normalizarTexto(nombrePerfil).includes('pgc') ? 'GALVANIZADO' : 'HIERRO');
      const largoBarra = esRecetaEstructura(sr.recetaId)
        ? barraDeEstructura(tipoPerfil)
        : parseNumeroSeguro(ref.largoBarra) || (tipoPerfil === 'HIERRO' ? 12 : 6);
      const clave = `${normalizarTexto(nombrePerfil)}__${largoBarra}`;

      const metrosLinea = veces * largo;
      const kgLinea = metrosLinea * pesoKgM;

      if (!acum.has(clave)) {
        acum.set(clave, {
          clave,
          perfilNombre: nombreEnBarraca(nombrePerfil),
          tipoPerfil,
          pesoKgM,
          largoBarra,
          metrosNetos: 0,
          kgNetos: 0,
          piezas: 0,
          cortes: [],
          rubros: new Set(),
          insumoId: PERFIL_POR_NOMBRE.has(nombrePerfil) ? PREFIJO_INSUMO_PERFIL + PERFIL_POR_NOMBRE.get(nombrePerfil).id : null
        });
      }
      const entry = acum.get(clave);
      if (esRecetaEstructura(sr.recetaId)) entry.deEstructura = true;
      entry.metrosNetos += metrosLinea;
      entry.kgNetos += kgLinea;
      entry.piezas += veces;
      for (let k = 0; k < Math.round(veces); k++) entry.cortes.push(largo);
      entry.rubros.add(sr.nombre);
    });
  });

  return Array.from(acum.values())
    .map((item) => {
      const metrosConDesp = item.metrosNetos * factorDesperdicioMat;
      const kgConDesp = item.kgNetos * factorDesperdicioMat;
      const barrasNetas = Math.ceil(item.metrosNetos / (item.largoBarra || 12));
      const barrasConDesp = contarBarras(item.cortes, item.largoBarra || 12, item.deEstructura ? 0.04 : 0);
      return {
        ...item,
        metrosNetos: Number(item.metrosNetos.toFixed(2)),
        metrosConDesp: Number(metrosConDesp.toFixed(2)),
        kgNetos: Number(item.kgNetos.toFixed(2)),
        kgConDesp: Number(kgConDesp.toFixed(2)),
        barrasNetas,
        barrasConDesp,
        rubrosTexto: Array.from(item.rubros).join(', '),
        cortesTexto: textoCortes(item.cortes)
      };
    })
    .sort((a, b) => a.perfilNombre.localeCompare(b.perfilNombre, 'es', { numeric: true }));
}

const PARTES_CERCHA = [
  ['Cordón superior', 'n'], ['Cordón inferior', 'n'], ['Intermedios verticales', 'c'], ['Intermedios inclinados', 'c']
];

// Dos listas: primero el tipo (IPN, UPN, tubular, PGC...) y después la medida, con toda la serie
function SelectorPerfil({ perfilId, nombre = '', tipoInicial = '', onElegir, className = '', opcional = false }) {
  const [tipo, setTipo] = useState(tipoInicial);
  const grupo =
    GRUPOS_PERFILES.find((g) => g.perfiles.some((p) => p.id === perfilId)) || GRUPOS_PERFILES.find((g) => g.titulo === tipo);
  const caja = 'min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-semibold text-slate-900';
  return (
    <div className={`grid grid-cols-2 gap-1.5 ${className}`}>
      <select
        aria-label="Tipo de perfil"
        value={grupo?.titulo || ''}
        onChange={(e) => {
          // La medida queda sin elegir: así no se carga la más chica sin querer
          setTipo(e.target.value);
          onElegir(null);
        }}
        className={caja}
      >
        {(opcional || !grupo) && <option value="">{nombre || 'Tipo de perfil...'}</option>}
        {GRUPOS_PERFILES.map((g) => <option key={g.titulo} value={g.titulo}>{g.titulo}</option>)}
      </select>
      <select
        aria-label="Medida del perfil"
        value={grupo ? perfilId || '' : ''}
        disabled={!grupo}
        onChange={(e) => onElegir(grupo.perfiles.find((p) => p.id === e.target.value))}
        className={`${caja} disabled:bg-slate-100`}
      >
        {!perfilId && <option value="">Medida...</option>}
        {(grupo?.perfiles || []).map((p) => (
          <option key={p.id} value={p.id}>{medidaDePerfil(p.nombre)} ({p.pesoKgM.toLocaleString('es-UY')} kg/m)</option>
        ))}
      </select>
    </div>
  );
}

const datosDePerfil = (perf) =>
  perf
    ? {
        perfilNombre: perf.nombre,
        perfilId: perf.id,
        pesoKgM: String(perf.pesoKgM),
        largoBarra: barraDeEstructura(perf.tipo),
        tipoPerfil: perf.tipo
      }
    : { perfilNombre: '', perfilId: '', pesoKgM: '' }; // falta elegir la medida

let nroFilaEstructura = 0;
const filaDeEstructuraNueva = (seccion, cuantas) => {
  nroFilaEstructura += 1;
  return {
    id: `perf-${Date.now()}-${nroFilaEstructura}`,
    referencia: `${seccion.pieza}${cuantas + 1}`,
    veces: '1',
    largo: '',
    ancho: '1',
    alto: '1',
    ...datosDePerfil(null)
  };
};
const sinTocar = (fila) => !fila.perfilNombre && !fila.pesoKgM && !fila.largo;

// Una cercha son varias filas con el mismo cerchaId, una por parte; `veces` sale de cerchas × perfiles por cercha
const filaDeCercha = (seccion, datos, parteCercha) => {
  const { nombre, inclinada = false, cuantos = ['1'] } = seccion.partes[parteCercha];
  const fila = { veces: '', largo: '', ancho: '1', alto: '1', ...datosDePerfil(null), porCercha: cuantos.at(-1), ...datos, parteCercha };
  return {
    ...fila,
    id: `${fila.cerchaId}-${parteCercha}`,
    referencia: `${fila.cerchaNombre} x${fila.cerchaCant || 0}: ${nombre}`,
    veces: String(parseNumeroSeguro(fila.cerchaCant) * parseNumeroSeguro(fila.porCercha)),
    cercha: true,
    inclinada
  };
};
const cerchaNueva = (seccion, cuantas) => {
  nroFilaEstructura += 1;
  const datos = { cerchaId: `cercha-${Date.now()}${nroFilaEstructura}`, cerchaNombre: `${seccion.pieza}${cuantas + 1}`, cerchaCant: '1' };
  return seccion.partes.flatMap((p, i) => (p.soloSiEsta ? [] : [filaDeCercha(seccion, datos, i)]));
};
const cerchasDe = (lista) => {
  const grupos = new Map();
  lista.forEach((f) => f.cerchaId && grupos.set(f.cerchaId, [...(grupos.get(f.cerchaId) || []), f]));
  return [...grupos.values()].map((g) => g.sort((a, b) => a.parteCercha - b.parteCercha));
};
// Reconoce las cerchas cargadas (también las que no guardaban a cuál pertenecía cada fila) y completa las partes sin usar
function armarCerchas(seccion, lista) {
  const conDatos = lista.map((f) => {
    if (f.cerchaId) return f;
    const [, marca, parte] = /^(cercha-\d+)-([0-3])$/.exec(f.id) || [];
    const cant = parseNumeroSeguro(/^Cercha x([\d.]+):/.exec(f.referencia || '')?.[1]);
    if (!marca || !cant) return f;
    return {
      ...f, cerchaId: marca, parteCercha: Number(parte), cerchaNombre: 'Cercha', cerchaCant: String(cant),
      porCercha: String(parseNumeroSeguro(f.veces) / cant)
    };
  });
  return [
    ...conDatos.filter((f) => !f.cerchaId),
    ...cerchasDe(conDatos).flatMap((g) => {
      const { cerchaId, cerchaNombre, cerchaCant } = g[0];
      return seccion.partes.flatMap((p, i) => {
        const cargada = g.find((f) => f.parteCercha === i);
        if (!cargada && p.soloSiEsta) return [];
        return [cargada || filaDeCercha(seccion, { cerchaId, cerchaNombre, cerchaCant }, i)];
      });
    })
  ];
}

// Las partes de la estructura, con los sub-rubros del presupuesto a los que va cada una
const SECCIONES_ESTRUCTURA = PARTES_ESTRUCTURA.map((p) => ({
  ...p,
  recetas: Object.keys(TIPOS_ESTRUCTURA).map((t) => idRecetaEstructura(p.id, t)),
  recetaDe: (fila) => idRecetaEstructura(p.id, TIPO_POR_PERFIL.get(fila.perfilId) || fila.tipoEstructura)
}));

// Filas con las que abre cada sección. Los kg puestos a mano, sin perfil, van en una fila propia.
function filasDeEstructura(subrubros) {
  return Object.fromEntries(
    SECCIONES_ESTRUCTURA.map((s) => {
      const lista = subrubros
        .filter((x) => s.recetas.includes(x.recetaId) && esDestinoEstructura(x) && parseNumeroSeguro(x.cantidad) > 0)
        .flatMap((sr) =>
          obtenerReferenciasNormalizadasSubrubro(sr, 'kg sin detallar').map((r) => ({
            ...r,
            perfilId: PERFIL_POR_NOMBRE.get(r.perfilNombre)?.id || '',
            tipoEstructura: sr.recetaId.split('-').pop(),
            veces: String(r.veces ?? '1'),
            largo: String(r.largo ?? '1')
          }))
        );
      return [s.id, s.cercha ? armarCerchas(s, lista) : lista];
    })
  );
}

// Pantalla para cargar todos los perfiles de la obra, con una pestaña por parte. En el presupuesto quedan solo los kg
// de cada parte y tipo de perfil, y ahí se editan sus costos; el detalle va a la lista de materiales.
function EstructuraModal({ subrubros, nombres, factorDesperdicioMat, parteInicial, conFilaNueva, onGuardar, onClose }) {
  const filaNueva = useRef(null);
  const secciones = SECCIONES_ESTRUCTURA;
  const [inicial] = useState(() => filasDeEstructura(subrubros));
  const vacia = (d, lista) =>
    d.cercha ? cerchaNueva(d, cerchasDe(lista).length) : [filaDeEstructuraNueva(d, lista.length)];
  // Lo ya cargado queda arriba; las pestañas sin nada, y la que se abre para agregar, terminan en una fila para completar
  const [filas, setFilas] = useState(() =>
    Object.fromEntries(secciones.map((d) => {
      const lista = inicial[d.id];
      return [d.id, !lista.length || (conFilaNueva && d.id === parteInicial) ? [...lista, ...vacia(d, lista)] : lista];
    }))
  );
  const [activa, setActiva] = useState(
    () => parteInicial || secciones.find((d) => inicial[d.id].length)?.id || secciones[0].id
  );
  // { id, tipo }: la última fila o cercha agregada; la fila arranca con el tipo de la anterior
  const [nueva, setNueva] = useState(() => {
    const ultima = conFilaNueva && filas[parteInicial]?.at(-1);
    return ultima ? { id: ultima.cerchaId || ultima.id, tipo: '' } : null;
  });
  // Al agregar una fila quedan a la vista ella y el botón para cargar otra
  useEffect(() => {
    const fila = filaNueva.current;
    if (!fila) return;
    fila.nextElementSibling?.scrollIntoView({ block: 'nearest' });
    fila.querySelector(`select[aria-label="${nueva.tipo ? 'Medida del perfil' : 'Tipo de perfil'}"]`)?.focus({ preventScroll: true });
  }, [nueva]);
  const num = (v, d = 1) => v.toLocaleString('es-UY', { maximumFractionDigits: d });
  const poner = (seccionId, cambio) => setFilas((p) => ({ ...p, [seccionId]: cambio(p[seccionId]) }));
  const cambiarFila = (seccionId, id, datos) =>
    poner(seccionId, (l) =>
      l.some((x) => x.id === id && Object.entries(datos).some(([k, v]) => x[k] !== v))
        ? l.map((x) => (x.id === id ? { ...x, ...datos } : x))
        : l
    );
  // Cambia una parte de la cercha o, sin parte, lo que comparten todas
  const cambiarCercha = (d, cerchaId, datos, parte = null) =>
    poner(d.id, (l) => {
      const toca = (x) =>
        x.cerchaId === cerchaId && (parte === null || x.parteCercha === parte) && Object.entries(datos).some(([k, v]) => x[k] !== v);
      return l.some(toca) ? l.map((x) => (toca(x) ? filaDeCercha(d, { ...x, ...datos }, x.parteCercha) : x)) : l;
    });

  const agregar = (d) => {
    const agregadas = vacia(d, filas[d.id]);
    const anterior = filas[d.id].at(-1)?.perfilId;
    poner(d.id, (l) => [...l, ...agregadas]);
    setNueva({
      id: agregadas[0].cerchaId || agregadas[0].id,
      tipo: (!d.cercha && GRUPOS_PERFILES.find((g) => g.perfiles.some((p) => p.id === anterior))?.titulo) || ''
    });
  };

  const kgDeFila = (f) => calcularMetrajeReferencia(f, 'kg');
  const validas = (seccionId) => filas[seccionId].filter((f) => kgDeFila(f) > 0);
  const kgDeFilas = (lista) => Number(lista.reduce((a, f) => a + kgDeFila(f), 0).toFixed(2));
  const kgDe = (seccionId) => kgDeFilas(validas(seccionId));
  const incompletas = secciones.reduce(
    (a, d) => a + filas[d.id].filter((f) => !sinTocar(f)).length - validas(d.id).length, 0
  );
  const pedido = calcularPerfilesAPedir(
    secciones.map((d) => ({ unidad: 'kg', recetaId: d.recetas[0], nombre: d.titulo, referenciasCalc: filas[d.id] })),
    factorDesperdicioMat
  );
  const total = secciones.reduce((a, d) => a + kgDe(d.id), 0);
  const huboCambios = secciones.some((d) => {
    const [antes, ahora] = [inicial[d.id], filas[d.id]].map((l) => l.filter((f) => !sinTocar(f)));
    return ahora.length !== antes.length || ahora.some((f, i) => f !== antes[i]);
  });

  // [sub-rubro del presupuesto, filas que van ahí]
  const porReceta = (d, lista) => d.recetas.map((id) => [id, lista.filter((f) => d.recetaDe(f) === id)]);

  const guardar = () => {
    if (incompletas && !window.confirm(`Hay ${incompletas} ${incompletas === 1 ? 'fila sin medida, cantidad o largo, que no se va a guardar' : 'filas sin medida, cantidad o largo, que no se van a guardar'}. ¿Seguir?`)) return;
    onGuardar(
      secciones.flatMap((d) => {
        const antes = new Map(porReceta(d, inicial[d.id]));
        return porReceta(d, validas(d.id))
          .filter(([id, lista]) => lista.length !== antes.get(id).length || lista.some((f, i) => f !== antes.get(id)[i]))
          .map(([recetaId, referenciasCalc]) => ({ recetaId, cantidad: kgDeFilas(referenciasCalc), referenciasCalc }));
      })
    );
  };
  const cerrar = () => {
    if (huboCambios && !window.confirm('¿Salir sin guardar los perfiles?')) return;
    onClose();
  };
  const campo = 'w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-right font-semibold';
  const titulos = 'hidden sm:grid grid-cols-12 gap-2 text-[10px] font-bold uppercase text-slate-500';

  const filaSuelta = (d, f) => {
    const sinPerfil = !String(f.perfilNombre || '').trim() && parseNumeroSeguro(f.pesoKgM) > 0;
    return (
      <div key={f.id} ref={f.id === nueva?.id ? filaNueva : null} className="grid grid-cols-12 gap-2 items-center border-b border-slate-100 pb-2">
        <input
          type="text"
          aria-label="Referencia"
          value={f.referencia || ''}
          onChange={(e) => cambiarFila(d.id, f.id, { referencia: e.target.value })}
          className="col-span-12 sm:col-span-2 min-w-0 rounded-lg border border-slate-300 px-2 py-1.5"
        />
        {sinPerfil ? (
          <span className="col-span-6 text-slate-500">Kg cargados sin decir el perfil</span>
        ) : (
          <>
            <SelectorPerfil
              perfilId={f.perfilId}
              nombre={f.perfilNombre}
              tipoInicial={f.id === nueva?.id ? nueva.tipo : ''}
              onElegir={(perf) => cambiarFila(d.id, f.id, datosDePerfil(perf))}
              className="col-span-12 sm:col-span-5"
            />
            <DecimalTextInput
              title="Cantidad de piezas"
              value={f.veces}
              onValueChange={(_n, txt) => cambiarFila(d.id, f.id, { veces: txt })}
              className={`${campo} col-span-3 sm:col-span-1`}
            />
          </>
        )}
        <DecimalTextInput
          title={sinPerfil ? 'Kilos' : 'Largo de cada pieza (m)'}
          placeholder={sinPerfil ? 'kg' : 'm'}
          value={f.largo}
          onValueChange={(_n, txt) => cambiarFila(d.id, f.id, { largo: txt })}
          className={`${campo} col-span-3 sm:col-span-1`}
        />
        <div className="col-span-6 sm:col-span-3 flex items-center justify-end gap-2 font-extrabold text-slate-900">
          <span className="whitespace-nowrap">{num(kgDeFila(f))} kg</span>
          <button
            type="button"
            aria-label={`Quitar ${f.referencia || 'fila'}`}
            onClick={() => poner(d.id, (l) => l.filter((x) => x.id !== f.id))}
            className="text-rose-500 hover:text-rose-700"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const tarjetaCercha = (d, grupo) => {
    const { cerchaId, cerchaNombre, cerchaCant } = grupo[0];
    const cuantas = parseNumeroSeguro(cerchaCant);
    const [uno, varios] = d.palabras;
    const kg = kgDeFilas(grupo);
    return (
      <div key={cerchaId} ref={cerchaId === nueva?.id ? filaNueva : null} role="group" aria-label={`${uno} ${cerchaNombre}`} className="rounded-xl border border-slate-300 p-3 space-y-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-semibold text-slate-700">
          <label className="flex items-center gap-2">{uno[0].toUpperCase() + uno.slice(1)}
            <input
              type="text"
              value={cerchaNombre}
              onChange={(e) => cambiarCercha(d, cerchaId, { cerchaNombre: e.target.value })}
              className="w-28 rounded-lg border border-slate-300 px-2 py-1.5"
            />
          </label>
          <label className="flex items-center gap-2">Cantidad de {varios} iguales
            <span className="w-16">
              <DecimalTextInput
                title={`Cantidad de ${varios} iguales`}
                value={cerchaCant}
                onValueChange={(_n, txt) => cambiarCercha(d, cerchaId, { cerchaCant: txt })}
                className={campo}
              />
            </span>
          </label>
          <button
            type="button"
            aria-label={`Quitar ${uno} ${cerchaNombre}`}
            onClick={() => poner(d.id, (l) => l.filter((x) => x.cerchaId !== cerchaId))}
            className="ml-auto text-rose-500 hover:text-rose-700"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className={titulos}>
          <span className="col-span-2">Parte</span>
          <span className="col-span-2 text-right">Cant. de perfiles</span>
          <span className="col-span-5 grid grid-cols-2 gap-1.5"><span>Tipo</span><span>Medida</span></span>
          <span className="text-right">Largo (m)</span>
          <span className="col-span-2 text-right">kg</span>
        </div>
        {grupo.map((f) => (
          <div key={f.id} className="grid grid-cols-12 gap-2 items-center border-b border-slate-100 pb-2 sm:border-0 sm:pb-0">
            <span className="col-span-12 sm:col-span-2 font-semibold text-slate-900">{d.partes[f.parteCercha].nombre}</span>
            <SelectorPerfil
              perfilId={f.perfilId}
              onElegir={(perf) => cambiarCercha(d, cerchaId, datosDePerfil(perf), f.parteCercha)}
              className="col-span-12 sm:col-span-5 sm:order-1"
            />
            <div className="col-span-4 sm:col-span-2">
              <span className="sm:hidden text-[11px] text-slate-600">Cantidad</span>
              {d.partes[f.parteCercha].cuantos ? (
                <select
                  aria-label="Cantidad de hierros verticales"
                  value={f.porCercha}
                  onChange={(e) => cambiarCercha(d, cerchaId, { porCercha: e.target.value }, f.parteCercha)}
                  className={campo}
                >
                  {[...new Set([...d.partes[f.parteCercha].cuantos, f.porCercha])].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              ) : (
                <DecimalTextInput
                  title="Cantidad de perfiles por cercha"
                  value={f.porCercha}
                  onValueChange={(_n, txt) => cambiarCercha(d, cerchaId, { porCercha: txt }, f.parteCercha)}
                  className={campo}
                />
              )}
            </div>
            <div className="col-span-4 sm:col-span-1 sm:order-2">
              <span className="sm:hidden text-[11px] text-slate-600">Largo (m)</span>
              <DecimalTextInput
                title="Largo de cada perfil (m)"
                placeholder="m"
                value={f.largo}
                onValueChange={(_n, txt) => cambiarCercha(d, cerchaId, { largo: txt }, f.parteCercha)}
                className={campo}
              />
            </div>
            <span className="col-span-4 sm:col-span-2 sm:order-3 text-right font-extrabold text-slate-900 whitespace-nowrap">{num(kgDeFila(f))} kg</span>
          </div>
        ))}
        <div className="border-t border-slate-200 pt-2 text-right text-slate-600">
          {cuantas > 1 && kg > 0 && `${num(kg / cuantas)} kg cada ${uno} · `}
          <strong className="text-slate-900">{cuantas === 1 ? 'Total' : `Total ${num(cuantas)} ${varios}`}: {num(kg)} kg</strong>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2 sm:p-4 print:hidden">
      <div role="dialog" aria-label="Estructura metálica" className="bg-white rounded-2xl w-full max-w-6xl shadow-2xl border border-slate-200 max-h-[94vh] flex flex-col text-xs">
        <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Estructura metálica</h3>
            <p className="text-slate-500">
              Acá se cargan los perfiles y salen los kg. El hierro, la mano de obra, la pintura, los electrodos y los discos se editan en el presupuesto, con el lápiz de cada renglón.
            </p>
          </div>
          <button type="button" aria-label="Cerrar" onClick={cerrar} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div role="tablist" aria-label="Partes de la estructura" className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 border-b border-slate-200 px-4 pb-3">
          {secciones.map((d) => (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={d.id === activa}
              onClick={() => setActiva(d.id)}
              className={`rounded-lg border px-3 py-1.5 text-left font-bold ${
                d.id === activa ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
              }`}
            >
              {d.pestana}
              <span className="block text-[11px] font-semibold">{num(kgDe(d.id))} kg</span>
            </button>
          ))}
        </div>

        <div className="overflow-y-auto p-4">
          {secciones.map((d) => {
            const sueltas = filas[d.id].filter((f) => !f.cerchaId);
            const cerchas = cerchasDe(filas[d.id]);
            const porTipo = porReceta(d, validas(d.id)).filter(([, lista]) => lista.length);
            return (
              <section key={d.id} role="tabpanel" aria-label={d.titulo} className={d.id === activa ? 'space-y-2' : 'hidden'}>
                {sueltas.length > 0 && (
                  <div className={titulos}>
                    <span className="col-span-2">Referencia</span>
                    <span className="col-span-5 grid grid-cols-2 gap-1.5"><span>Tipo</span><span>Medida</span></span>
                    <span className="text-right">Cantidad</span>
                    <span className="text-right">Largo (m)</span>
                    <span className="col-span-3 text-right pr-6">Peso</span>
                  </div>
                )}
                {sueltas.map((f) => filaSuelta(d, f))}
                {cerchas.map((g) => tarjetaCercha(d, g))}
                <button type="button" onClick={() => agregar(d)} className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-bold">
                  {d.cercha ? `+ Cargar ${cerchas.length ? `${d.palabras[2]} ` : ''}${d.palabras[0]}` : `+ Cargar ${sueltas.length ? 'otro ' : ''}perfil`}
                </button>
                {porTipo.length > 0 && (
                  <p className="text-slate-600">
                    En el presupuesto: {porTipo.map(([id, lista]) => `${nombres[id] || d.titulo} ${num(kgDeFilas(lista))} kg`).join(' · ')}
                  </p>
                )}
              </section>
            );
          })}

          {pedido.length > 0 && (
            <section aria-label="Despiece" className="mt-4 rounded-xl border border-slate-200 p-3">
              <h4 className="font-extrabold text-slate-900 pb-1">Despiece para la barraca (toda la estructura)</h4>
              <div className="divide-y divide-slate-100">
                {pedido.map((p) => (
                  <div key={p.clave} className="flex flex-wrap items-baseline justify-between gap-x-4 py-1.5">
                    <span className="font-bold text-slate-900">{p.perfilNombre}</span>
                    <span className="text-slate-500 flex-1 min-w-[140px]">{p.cortesTexto}</span>
                    <span className="font-extrabold text-blue-700">
                      {p.barrasConDesp} {p.barrasConDesp === 1 ? 'barra' : 'barras'} de {p.largoBarra} m
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4">
          <strong className="text-sm text-slate-900">Total: {num(total)} kg</strong>
          <div className="flex gap-2">
            <button type="button" onClick={cerrar} className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700">Cancelar</button>
            <button type="button" onClick={guardar} disabled={!huboCambios} className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50">
              Guardar en el presupuesto
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CerchaForm({ onAgregar }) {
  const [abierto, setAbierto] = useState(false);
  const [cantidad, setCantidad] = useState(1);
  const [partes, setPartes] = useState(PARTES_CERCHA.map(() => ({ n: 1, perfil: '', largo: 0 })));
  const cambiar = (i, k, v) => setPartes((p) => p.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const caja = 'rounded-lg border border-slate-300 bg-white px-2 py-1';

  const agregar = () => {
    const marca = Date.now();
    const filas = partes.flatMap((x, i) => {
      const perf = BIBLIOTECA_PERFILES_METALICOS.find((q) => q.id === x.perfil);
      if (!perf || !(x.n > 0) || !(x.largo > 0)) return [];
      return [{ id: `cercha-${marca}-${i}`, referencia: `Cercha x${cantidad}: ${PARTES_CERCHA[i][0]}`, veces: String(cantidad * x.n), largo: String(x.largo), ancho: '1', alto: '1', perfilNombre: perf.nombre, perfilId: perf.id, pesoKgM: String(perf.pesoKgM), largoBarra: perf.largoBarra, tipoPerfil: perf.tipo, cercha: true, inclinada: i === 3 }];
    });
    if (filas.length) { onAgregar(filas); setAbierto(false); }
  };

  return (
    <div className="border border-indigo-200 bg-indigo-50 rounded-xl p-2 text-xs space-y-2">
      <button type="button" onClick={() => setAbierto(!abierto)} className="font-bold text-indigo-800">
        {abierto ? 'Cerrar cercha' : '+ Cercha o reticulado'}
      </button>
      {abierto && (
        <>
          <label className="flex items-center gap-2 font-semibold">Cantidad de cerchas
            <DecimalTextInput value={cantidad} onValueChange={setCantidad} className={`${caja} w-16 text-right`} />
          </label>
          {PARTES_CERCHA.map(([titulo, tipo], i) => (
            <div key={titulo} className="grid grid-cols-12 gap-2 items-center">
              <span className="col-span-3 font-semibold">{titulo}</span>
              {tipo === 'n' ? (
                <select value={partes[i].n} onChange={(e) => cambiar(i, 'n', Number(e.target.value))} className={`${caja} col-span-2`}>
                  <option value={1}>1 perfil</option><option value={2}>2 perfiles</option>
                </select>
              ) : (
                <DecimalTextInput value={partes[i].n} onValueChange={(v) => cambiar(i, 'n', v)} title="Cantidad por cercha" className={`${caja} col-span-2 text-right`} />
              )}
              <SelectorPerfil perfilId={partes[i].perfil} onElegir={(q) => cambiar(i, 'perfil', q?.id || '')} className="col-span-5" opcional />
              <DecimalTextInput value={partes[i].largo} onValueChange={(v) => cambiar(i, 'largo', v)} title="Largo de cada pieza (m)" className={`${caja} col-span-2 text-right`} />
            </div>
          ))}
          <p className="text-slate-500">Cantidad de piezas por cercha y largo de cada una en metros.</p>
          <button type="button" onClick={agregar} className="px-3 py-1 rounded-lg bg-indigo-600 text-white font-bold">Agregar cercha</button>
        </>
      )}
    </div>
  );
}

function diasHabiles(base, cantidad) {
  const fechas = [];
  for (let d = 0; fechas.length < cantidad; d++) {
    const iso = sumarDiasIso(base, d);
    const dia = new Date(`${iso}T00:00:00Z`).getUTCDay();
    if (dia > 0 && dia < 6) fechas.push(iso);
  }
  return fechas;
}

// Días de lunes a viernes desde esa fecha hasta fin de mes
function diasHabilesHastaFinDeMes(iso) {
  let dias = 0;
  for (let f = iso; f.slice(0, 7) === iso.slice(0, 7); f = sumarDiasIso(f, 1)) {
    const dia = new Date(`${f}T00:00:00Z`).getUTCDay();
    if (dia > 0 && dia < 6) dias++;
  }
  return dias;
}

const capacidadGremios = (config) => ({
  A: Math.max(1, Math.round(parseNumeroSeguro(config.jornalesAlbaDia) || 3)),
  S: Math.max(1, Math.round(parseNumeroSeguro(config.genteS) || 2)),
  E: Math.max(1, Math.round(parseNumeroSeguro(config.genteE) || 2)),
  I: Math.max(1, Math.round(parseNumeroSeguro(config.genteI) || 2))
});

const resumenPlazo = (tareas) => ({
  dias: Math.max(0, ...tareas.map((t) => t.inicio + t.diasTrabajo)),
  fin: tareas.map((t) => t.fechaFinIso).sort().pop()
});

const nombrePdf = (tipo, cfg) =>
  `${tipo} obra_${String(cfg.proyecto || 'obra').replace(/[\\/:*?"<>|]/g, '-').trim()}_V${String(cfg.versionPdf || 1).padStart(2, '0')}`;

// En el Gantt las aberturas se juntan en un renglón por tipo
function resumirAberturas(tareas) {
  const grupos = new Map();
  const resto = [];
  tareas.forEach((t) => {
    const d = / m$/.test(t.nombre) && normalizarTexto(t.nombre).match(/^(ventana|puerta|porton)/);
    if (!d) return resto.push(t);
    const g = grupos.get(d[1]);
    if (g) g.jornales += t.jornales;
    else grupos.set(d[1], { ...t, id: `abert-${d[1]}`, nombre: { ventana: 'Ventanas', puerta: 'Puertas', porton: 'Portones' }[d[1]] });
  });
  return [...resto, ...grupos.values()];
}

// Divide en etapas, aplica el orden elegido y calcula plazos (días hábiles)
function armarGantt(tareas, plan, config) {
  const cap = capacidadGremios(config);
  const filas = resumirAberturas(tareas)
    .sort((a, b) => a.rubroPadre.localeCompare(b.rubroPadre, 'es', { numeric: true }) || a.ordenOriginal - b.ordenOriginal)
    .flatMap((t) => {
      const etapas = Math.min(8, Math.max(1, plan[t.id]?.etapas || 1));
      const jornales = Math.ceil(t.jornales / etapas);
      // Las aberturas agrupadas guardan su gremio en el renglón del grupo
      const propio = plan[t.id]?.gremio === 'I' ? plan[t.id] : {};
      const gremio = propio.gremio || t.gremio;
      const cuadrillaDia = Math.min(propio.cuadrillaDia || t.cuadrillaDia, cap[gremio]);
      const diasTrabajo = Math.max(1, Math.ceil(jornales / cuadrillaDia));
      return Array.from({ length: etapas }, (_, k) => {
        const id = k ? `${t.id}#${k}` : t.id;
        return {
          ...t, id, base: t.id, etapa: k, etapas, jornales, gremio, cuadrillaDia, diasTrabajo,
          nombre: etapas > 1 ? `${t.nombre} (etapa ${k + 1}/${etapas})` : t.nombre,
          inicio: plan[id]?.inicio ?? (t.semanaInicio - 1) * 5 + k * diasTrabajo
        };
      });
    });
  const orden = plan.__orden || [];
  const pos = (f) => { const i = orden.indexOf(f.id); return i < 0 ? orden.length : i; };
  filas.sort((a, b) => pos(a) - pos(b));
  const fechas = diasHabiles(config.fechaInicioObra || config.fechaPresupuesto || HOY_ISO, Math.max(20, ...filas.map((f) => f.inicio + f.diasTrabajo)));
  const listas = filas.map((f, i) => {
    const semanaInicio = Math.floor(f.inicio / 5) + 1;
    return {
      ...f, numero: i + 1, semanaInicio,
      semanasDuracion: Math.ceil((f.inicio + f.diasTrabajo) / 5) - semanaInicio + 1,
      fechaInicioIso: fechas[f.inicio], fechaFinIso: fechas[f.inicio + f.diasTrabajo - 1]
    };
  });
  return { tareas: listas, fechas, semanas: Array.from({ length: Math.ceil(fechas.length / 5) }, (_, i) => i + 1) };
}

const compararRubros = (a, b) => a.rubroPadre.localeCompare(b.rubroPadre, 'es', { numeric: true });

// Deja las tareas nuevas junto a su rubro y no al final de la lista
function ordenarTareasNuevas(tareas, orden = []) {
  const lista = tareas.filter((t) => orden.includes(t.id));
  if (!lista.length) return tareas;
  tareas.filter((t) => !orden.includes(t.id)).forEach((t) => {
    // Una etapa nueva va justo después de la etapa anterior de la misma tarea
    const previa = lista.map((x) => x.base).lastIndexOf(t.base);
    const i = previa >= 0 ? previa + 1 : lista.findIndex((x) => compararRubros(x, t) > 0);
    lista.splice(i < 0 ? lista.length : i, 0, t);
  });
  // Las etapas de una misma tarea siempre van de la primera a la última
  const etapas = {};
  [...lista].sort((x, y) => x.etapa - y.etapa).forEach((t) => { (etapas[t.base] = etapas[t.base] || []).push(t); });
  return lista.map((t) => etapas[t.base].shift());
}

// Rubro de albañilería con el que conviene que se superponga cada gremio
function rubroDeApoyo(t) {
  if (t.gremio === 'I') return 7; // pisos y revestimientos
  if (t.gremio === 'S' && /desague|saneamiento|cloaca/.test(normalizarTexto(t.nombre))) return 2; // cimentaciones
  return 5; // revoques
}

// Primera tarea de ese rubro; si no hay, la del rubro siguiente más cercano
function tareaDeApoyo(alba, t) {
  const numero = (x) => parseInt(x.rubroPadre, 10);
  const siguientes = alba.filter((x) => numero(x) >= rubroDeApoyo(t));
  const cercano = Math.min(...siguientes.map(numero));
  return siguientes.find((x) => numero(x) === cercano) || alba[alba.length - 1];
}

// La albañilería va en fila, en el orden de la lista y según la gente disponible.
// Los demás gremios se superponen con ella y, si hay lugar, terminan dentro de su plazo.
function organizarPlazos(tareas, cap) {
  const uso = Object.fromEntries(GREMIOS_GANTT.map((g) => [g, []]));
  const finBase = {};
  const inicios = {};
  const libre = (t, desde) => Array.from({ length: t.diasTrabajo }).every((_, k) => (uso[t.gremio][desde + k] || 0) + t.cuadrillaDia <= cap[t.gremio]);
  const ubicar = (t, d) => {
    for (let k = d; k < d + t.diasTrabajo; k++) uso[t.gremio][k] = (uso[t.gremio][k] || 0) + t.cuadrillaDia;
    inicios[t.id] = d;
    finBase[t.base] = d + t.diasTrabajo;
  };

  const alba = tareas.filter((t) => t.gremio === 'A');
  let ultimoInicio = 0;
  alba.forEach((t) => {
    let d = Math.max(ultimoInicio, finBase[t.base] || 0);
    while (!libre(t, d)) d++;
    ubicar(t, d);
    ultimoInicio = d;
  });
  const finAlba = Math.max(0, ...alba.map((t) => inicios[t.id] + t.diasTrabajo));

  tareas.forEach((t, i) => {
    if (t.gremio === 'A') return;
    const arriba = tareas.slice(0, i).filter((x) => x.gremio === 'A').pop();
    const abajo = tareas.slice(i + 1).find((x) => x.gremio === 'A');
    // Si está fuera del orden de los rubros es porque la movieron: acompaña a la albañilería que tiene arriba
    const movida = (arriba && compararRubros(arriba, t) > 0) || (abajo && compararRubros(abajo, t) < 0);
    const apoyo = movida ? arriba : tareaDeApoyo(alba, t);
    const minimo = finBase[t.base] || 0;
    let d = Math.max(minimo, apoyo ? inicios[apoyo.id] : 0);
    while (!libre(t, d)) d++;
    if (d + t.diasTrabajo > finAlba) {
      let antes = Math.min(d, finAlba - t.diasTrabajo);
      while (antes >= minimo && !libre(t, antes)) antes--;
      if (antes >= minimo) d = antes;
    }
    ubicar(t, d);
  });
  return inicios;
}

function GanttPlanilla({ datos, config, setConfig, setGanttPlan }) {
  const [escala, setEscala] = useState('SEMANA');
  const [nivel, setNivel] = useState('SUB');
  const { tareas, fechas } = datos;
  const cap = capacidadGremios(config);
  const plazo = resumenPlazo(tareas);
  const guardar = (id, cambio) => setGanttPlan((p) => ({ ...p, [id]: { ...p[id], ...cambio } }));
  const columnas = [];
  fechas.forEach((iso, i) => {
    const clave = escala === 'DIA' ? iso : escala === 'SEMANA' ? Math.floor(i / 5) : iso.slice(0, 7);
    const ultima = columnas[columnas.length - 1];
    if (ultima && ultima.clave === clave) ultima.fin = i + 1;
    else columnas.push({ clave, ini: i, fin: i + 1, titulo: escala === 'DIA' ? `${iso.slice(8)}/${iso.slice(5, 7)}` : escala === 'SEMANA' ? `S${clave + 1}` : `${iso.slice(5, 7)}/${iso.slice(2, 4)}` });
  });
  const rubros = [...new Set(tareas.map((t) => t.rubroPadre))];
  const filas = nivel === 'SUB'
    ? tareas.map((t) => ({ ...t, items: [t] }))
    : rubros.map((r) => {
        const items = tareas.filter((t) => t.rubroPadre === r);
        return { id: r, nombre: r, gremio: items[0].gremio, jornales: items.reduce((a, t) => a + t.jornales, 0), items };
      });
  const subir = (i, delta) => {
    const bloques = filas.map((f) => f.items.map((t) => t.id));
    const j = i + delta;
    if (j < 0 || j >= bloques.length) return;
    [bloques[i], bloques[j]] = [bloques[j], bloques[i]];
    setGanttPlan((p) => ({ ...p, __orden: bloques.flat() }));
  };
  const organizar = () => {
    setGanttPlan((p) => {
      const nuevo = { ...p };
      const lista = ordenarTareasNuevas(tareas, p.__orden).map((t) => {
        if (t.gremio !== 'A' || p[t.base]?.gremio || !esTareaDeInstalador(t.rubroPadre, t.nombre)) return t;
        const cuadrillaDia = Math.min(t.cuadrillaDia, cap.I);
        nuevo[t.base] = { ...nuevo[t.base], gremio: 'I', cuadrillaDia };
        return { ...t, gremio: 'I', cuadrillaDia, diasTrabajo: Math.max(1, Math.ceil(t.jornales / cuadrillaDia)) };
      });
      nuevo.__orden = lista.map((t) => t.id);
      Object.entries(organizarPlazos(lista, cap)).forEach(([id, inicio]) => { nuevo[id] = { ...nuevo[id], inicio }; });
      return nuevo;
    });
  };
  const activa = (f, c) => !!c && f.items.some((t) => t.inicio < c.fin && t.inicio + t.diasTrabajo > c.ini);
  // Por día se cuentan personas; por semana y por mes, jornales. El último día de una tarea puede llevar menos
  const uso = (g, c) => tareas.filter((t) => t.gremio === g).reduce((total, t) => {
    const desde = Math.max(c.ini, t.inicio) - t.inicio;
    const hasta = Math.min(c.fin, t.inicio + t.diasTrabajo) - t.inicio;
    if (hasta <= desde) return total;
    if (escala === 'DIA') return total + t.cuadrillaDia;
    return total + Math.min(t.jornales, hasta * t.cuadrillaDia) - desde * t.cuadrillaDia;
  }, 0);
  const diasDeColumna = (c) => (escala === 'DIA' ? 1 : escala === 'SEMANA' ? 5 : diasHabilesHastaFinDeMes(fechas[c.ini]));
  const tituloUso = { DIA: 'Personas/día', SEMANA: 'Jornales/semana', MES: 'Jornales/mes' }[escala];
  const colores = { A: 'bg-blue-300', S: 'bg-teal-300', E: 'bg-amber-300', I: 'bg-violet-300' };
  const ancho = nivel === 'SUB' ? 'w-[440px] min-w-[440px]' : 'w-[300px] min-w-[300px]';
  const fija = `sticky left-0 border-r border-slate-300 px-2 py-1 text-left ${ancho}`;
  const caja = 'rounded-lg border border-slate-300 bg-white px-2 py-1 font-bold';

  return (
    <section className="bg-white rounded-2xl border border-slate-200 min-w-0 text-xs">
      <div className="p-3 flex flex-wrap items-center gap-3 border-b">
        <div className="mr-auto">
          <h2 className="font-bold text-sm">Cronograma Gantt</h2>
          <div className="font-semibold text-slate-600">Fecha final: {formatearFechaCorta(plazo.fin)} · {plazo.dias} días laborables</div>
        </div>
        <select value={escala} onChange={(e) => setEscala(e.target.value)} className={caja}>
          <option value="DIA">Por día (L a V)</option><option value="SEMANA">Por semana</option><option value="MES">Por mes</option>
        </select>
        <select value={nivel} onChange={(e) => setNivel(e.target.value)} className={caja}>
          <option value="SUB">Sub-rubros</option><option value="RUBRO">Rubros</option>
        </select>
        <label>Inicio <input type="date" value={config.fechaInicioObra || HOY_ISO} onChange={(e) => setConfig((p) => ({ ...p, fechaInicioObra: e.target.value }))} className={caja} /></label>
        {[['A', 'jornalesAlbaDia', 'Albañiles'], ['S', 'genteS', 'Sanitarios'], ['E', 'genteE', 'Electricistas'], ['I', 'genteI', 'Instaladores']].map(([g, campo, titulo]) => (
          <label key={g}>{titulo}/día <DecimalTextInput value={cap[g]} onValueChange={(v) => setConfig((p) => ({ ...p, [campo]: v }))} className={`${caja} w-12 text-right`} /></label>
        ))}
        <button type="button" onClick={organizar} className="rounded-lg bg-blue-600 text-white font-bold px-3 py-1.5">Organizar plazos</button>
      </div>
      <div className="overflow-auto max-h-[65vh]">
        <table className="text-[11px] border-separate border-spacing-0">
          <thead className="sticky top-0 z-20">
            <tr className="bg-slate-700 text-white">
              <th className={`${fija} bg-slate-700`}>
                <div className="flex items-center gap-1">
                  <span className="flex-1">Orden y {nivel === 'SUB' ? 'sub-rubro' : 'rubro'}</span>
                  <span className="w-9 text-center">Jorn.</span>
                  {nivel === 'SUB' && <><span className="w-9 text-center">Grem.</span><span className="w-10 text-center">Pers/d</span><span className="w-10 text-center">Etapas</span><span className="w-12 text-center">Mover</span></>}
                </div>
              </th>
              {columnas.map((c) => <th key={c.clave} className="px-1 py-2 min-w-[36px]">{c.titulo}</th>)}
            </tr>
            {GREMIOS_GANTT.map((g) => (
              <tr key={g} className="bg-slate-100">
                <td className={`${fija} bg-slate-100 font-bold`}>
                  {tituloUso} {g} <span className="font-semibold text-slate-500">· tope {escala === 'MES' ? `${cap[g]} por día hábil` : cap[g] * (escala === 'SEMANA' ? 5 : 1)}</span>
                </td>
                {columnas.map((c) => {
                  const n = uso(g, c);
                  const tope = cap[g] * diasDeColumna(c);
                  return (
                    <td key={c.clave} title={`${n} de ${tope}`} className={`px-1 text-center font-bold whitespace-nowrap ${n > tope ? 'text-rose-600' : 'text-slate-600'}`}>
                      {n || '·'}{n > 0 && escala === 'MES' && <span className="font-normal">/{tope}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={f.id}>
                <td className={`${fija} z-10 bg-white border-b`}>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => subir(i, -1)} aria-label="Subir" className="text-slate-500">▲</button>
                    <button type="button" onClick={() => subir(i, 1)} aria-label="Bajar" className="text-slate-500">▼</button>
                    <span title={f.nombre} className="flex-1 min-w-0 truncate">{f.nombre}</span>
                    <span className="w-9 text-center">{f.jornales}</span>
                    {nivel === 'SUB' && (
                      <>
                        <select value={f.gremio} onChange={(e) => guardar(f.base, { gremio: e.target.value })} className="w-9">
                          {GREMIOS_GANTT.map((g) => <option key={g}>{g}</option>)}
                        </select>
                        <DecimalTextInput value={f.cuadrillaDia} onValueChange={(v) => guardar(f.base, { cuadrillaDia: Math.max(1, Math.round(v || 1)) })} className="w-10 text-center border rounded" />
                        <select value={f.etapas} onChange={(e) => guardar(f.base, { etapas: Number(e.target.value) })} className="w-10">
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n}>{n}</option>)}
                        </select>
                        <span className="w-12 flex justify-center gap-0.5">
                          <button type="button" onClick={() => guardar(f.id, { inicio: Math.max(0, f.inicio - (escala === 'DIA' ? 1 : 5)) })} className="px-1.5 border rounded">‹</button>
                          <button type="button" onClick={() => guardar(f.id, { inicio: f.inicio + (escala === 'DIA' ? 1 : 5) })} className="px-1.5 border rounded">›</button>
                        </span>
                      </>
                    )}
                  </div>
                </td>
                {columnas.map((c, k) => (
                  <td key={c.clave} className="border-b p-0">
                    {activa(f, c) && <div className={`h-3.5 ${colores[f.gremio]} ${activa(f, columnas[k - 1]) ? '' : 'rounded-l-full'} ${activa(f, columnas[k + 1]) ? '' : 'rounded-r-full'}`} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ============================================================================
// ABERTURAS: precio por m² según combinación
// ============================================================================
const esAbertura = (x) => /carpinter|abertura/.test(normalizarTexto(x.rubroPadre)) || /^(puerta|ventana|porton|abertura)/.test(normalizarTexto(x.nombre));

// [título, [[opción, factor]]]. En "material" el número es el precio base en US$/m². Valores orientativos
const OPCIONES_ABERTURA = {
  material: ['Material', [['Aluminio', 220], ['Madera', 200], ['Hierro', 180], ['Vidrio', 260], ['PVC', 240]]],
  tipo: ['Tipo', [['Ventana', 1], ['Puerta', 1.15], ['Portón', 1.2]]],
  apertura: ['Apertura', [['Batiente', 1], ['Corrediza', 1], ['Tabaquera', 1.05], ['Guillotina', 1.2], ['Basculante', 1.25], ['Oscilobatiente', 1.35], ['Fija', 0.7]]],
  vidrio: ['Vidrio', [['Simple', 1], ['DVH', 1.25], ['Esmerilado', 1.08], ['Sin vidrio', 0.85]]],
  sistema: ['Sistema', [['Común', 1], ['Monoblock', 1.2]]],
  color: ['Color', [['Blanco', 1], ['Anolok', 1.12], ['Gris', 1.08]]]
};
const BASICAS = { tipo: 'Ventana', apertura: 'Batiente', vidrio: 'Simple', sistema: 'Común', color: 'Blanco' };
const factorDe = (ops, campo, valor) => ops[campo]?.[1].find(([n]) => n === valor)?.[1] ?? 1;
const factorCombinado = (ops, c) => Object.keys(ops).filter((k) => k !== 'material').reduce((f, k) => f * factorDe(ops, k, c[k]), 1);

// Busca en el catálogo la abertura más parecida y ajusta su precio a la combinación pedida
function precioRecomendado(catalogo, ops, sel) {
  let mejor = null;
  catalogo.forEach((x) => {
    const nombre = normalizarTexto(x.nombre);
    if (!nombre.includes(normalizarTexto(sel.material))) return;
    let area = 1;
    if (tipoDimensionUnidad(x.unidad) !== 'M2') {
      const d = nombre.replace(/,/g, '.').match(/(\d+\.\d+)\s*x\s*(\d+\.\d+)/);
      if (!d) return;
      area = Number(d[1]) * Number(d[2]);
    }
    const ref = { ...BASICAS };
    let puntos = 0;
    Object.keys(ops).filter((k) => k !== 'material').forEach((k) => {
      const hallado = ops[k][1].find(([n]) => n !== BASICAS[k] && nombre.includes(normalizarTexto(n)));
      if (!hallado) return;
      ref[k] = hallado[0];
      puntos += hallado[0] === sel[k] ? 2 : -1;
    });
    if (area > 0 && x.unitarioConBeneficio > 0 && (!mejor || puntos > mejor.puntos)) {
      const mo = x.moUnit / (x.matUnit + x.moUnit);
      mejor = { puntos, precio: (x.unitarioConBeneficio / area) * (factorCombinado(ops, sel) / factorCombinado(ops, ref)), origen: x.nombre, moPct: mo >= 0 ? mo : 0.1, rubroPadre: x.rubroPadre };
    }
  });
  return mejor || { precio: factorDe(ops, 'material', sel.material) * factorCombinado(ops, sel), origen: null, moPct: 0.1, rubroPadre: '09. Carpinterías y aberturas' };
}

function AberturasModal({ catalogo, factor, simbolo, opciones, onGuardarOpciones, cargadas, onQuitar, onClose, onAgregar }) {
  const [ops, setOps] = useState(opciones);
  const [elegido, setElegido] = useState({ ...BASICAS, material: 'Aluminio', apertura: 'Corrediza' });
  const [medidas, setMedidas] = useState({ cantidad: 1, ancho: 1.2, alto: 1.2 });
  const [manual, setManual] = useState(null);
  const [editando, setEditando] = useState(false);
  const [nuevas, setNuevas] = useState({});
  const [editId, setEditId] = useState(null);

  const editar = (c) => {
    const nombre = normalizarTexto(c.nombre);
    const d = nombre.match(/(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?) m$/);
    const ancho = Number(d?.[1]) || 1;
    const alto = Number(d?.[2]) || 1;
    // Las cargadas antes no guardaban la elección: se recupera desde el nombre
    const desdeNombre = Object.fromEntries(Object.entries(ops).map(([k, [titulo, lista]]) => {
      const prefijo = ['vidrio', 'sistema', 'color'].includes(k) || k.startsWith('extra') ? `${normalizarTexto(titulo)}: ` : '';
      return [k, lista.find(([n]) => nombre.includes(prefijo + normalizarTexto(n)))?.[0]];
    }));
    setElegido(c.abertura || desdeNombre);
    setMedidas({ cantidad: parseNumeroSeguro(c.cantidad), ancho, alto });
    setManual(Number(((c.precioUnitario * factor) / (ancho * alto)).toFixed(2)));
    setEditId(c.id);
  };
  const sel = Object.fromEntries(Object.entries(ops).map(([k, [, lista]]) => [k, lista.some(([n]) => n === elegido[k]) ? elegido[k] : lista[0]?.[0] || '']));
  const rec = precioRecomendado(catalogo, ops, sel);
  const m2 = manual ?? Number((rec.precio * factor).toFixed(2));
  const unitario = m2 * medidas.ancho * medidas.alto;
  const caja = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-semibold';
  const guardar = (nuevo) => { setOps(nuevo); onGuardarOpciones(nuevo); };

  const sumarOpcion = (campo) => {
    const nombre = String(nuevas[campo] || '').trim();
    if (!nombre || ops[campo][1].some(([n]) => normalizarTexto(n) === normalizarTexto(nombre))) return;
    guardar({ ...ops, [campo]: [ops[campo][0], [...ops[campo][1], [nombre, campo === 'material' ? 200 : 1]]] });
    setNuevas({ ...nuevas, [campo]: '' });
  };
  const sumarCaracteristica = () => {
    const titulo = String(nuevas.titulo || '').trim();
    if (!titulo) return;
    guardar({ ...ops, [`extra${Date.now()}`]: [titulo, [['Común', 1]]] });
    setNuevas({ ...nuevas, titulo: '' });
  };

  const agregar = () => {
    if (!(unitario > 0) || !(medidas.cantidad > 0)) return;
    const usd = Number((unitario / factor).toFixed(4));
    const extras = Object.keys(ops).filter((k) => k.startsWith('extra')).map((k) => `, ${ops[k][0]}: ${sel[k]}`).join('');
    onAgregar({
      id: 'sr-' + Date.now(), codigo: '', recetaId: null, referenciasCalc: [], scope: 'PRIVATE', abertura: sel,
      nombre: `${sel.tipo} ${sel.material} ${sel.apertura}, vidrio: ${sel.vidrio}, sistema: ${sel.sistema}, color: ${sel.color}${extras} ${medidas.ancho}x${medidas.alto} m`,
      rubroPadre: rec.rubroPadre, unidad: 'u', cantidad: medidas.cantidad, precioUnitario: usd, precioManualUsd: usd, moPct: rec.moPct
    }, editId);
    setEditId(null);
    setManual(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 print:hidden">
      <div className="bg-white rounded-2xl w-full max-w-6xl p-5 space-y-3 text-xs shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-extrabold text-base mr-auto">Aberturas</h3>
          <button type="button" onClick={() => setEditando(!editando)} className="font-bold text-indigo-700">{editando ? 'Volver' : 'Editar características'}</button>
          <button type="button" onClick={onClose} aria-label="Cerrar"><X className="w-5 h-5" /></button>
        </div>

        {editando ? (
          <div className="space-y-3">
            <p className="text-slate-500">En Material el número es el precio base en US$/m². En el resto es un coeficiente (1 = sin recargo, 1.2 = 20% más).</p>
            {Object.entries(ops).map(([campo, [titulo, lista]]) => (
              <div key={campo} className="border rounded-xl p-2 space-y-1">
                <b>{titulo}</b>
                {lista.map(([nombre, valor], i) => (
                  <div key={nombre} className="flex items-center gap-2">
                    <span className="flex-1">{nombre}</span>
                    <DecimalTextInput value={valor} onValueChange={(v) => guardar({ ...ops, [campo]: [titulo, lista.map((o, j) => (j === i ? [nombre, v] : o))] })} className="w-20 border rounded px-2 py-0.5 text-right" />
                    <button type="button" disabled={lista.length === 1} onClick={() => guardar({ ...ops, [campo]: [titulo, lista.filter((_, j) => j !== i)] })} className="text-rose-600">Quitar</button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <input value={nuevas[campo] || ''} onChange={(e) => setNuevas({ ...nuevas, [campo]: e.target.value })} placeholder="Nueva opción" className="flex-1 border rounded px-2 py-1" />
                  <button type="button" onClick={() => sumarOpcion(campo)} className="font-bold text-blue-600">+ Opción</button>
                </div>
              </div>
            ))}
            <div className="flex gap-2">
              <input value={nuevas.titulo || ''} onChange={(e) => setNuevas({ ...nuevas, titulo: e.target.value })} placeholder="Nueva característica (ej: Mosquitero)" className="flex-1 border rounded px-2 py-1" />
              <button type="button" onClick={sumarCaracteristica} className="font-bold text-blue-600">+ Característica</button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.entries(ops).map(([campo, [titulo, lista]]) => (
                <label key={campo} className="font-bold text-slate-600">{titulo}
                  <select value={sel[campo]} onChange={(e) => { setElegido({ ...sel, [campo]: e.target.value }); setManual(null); }} className={caja}>
                    {lista.map(([n]) => <option key={n}>{n}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[['cantidad', 'Cantidad'], ['ancho', 'Ancho (m)'], ['alto', 'Alto (m)']].map(([campo, titulo]) => (
                <label key={campo} className="font-bold text-slate-600">{titulo}
                  <DecimalTextInput value={medidas[campo]} onValueChange={(v) => setMedidas((p) => ({ ...p, [campo]: v }))} className={`${caja} text-right`} />
                </label>
              ))}
              <label className="font-bold text-slate-600">{simbolo} por m²
                <DecimalTextInput value={m2} onValueChange={(v) => setManual(v)} className={`${caja} text-right`} />
              </label>
            </div>
            <p className={rec.origen ? 'text-emerald-700' : 'text-amber-700 font-bold'}>
              {rec.origen ? `Precio recomendado a partir de: ${rec.origen}` : 'Sin referencia en el catálogo: precio orientativo, verificalo.'}
            </p>
            <div>Cada una: <b>{simbolo} {unitario.toFixed(2)}</b>. Total: <b>{simbolo} {(unitario * medidas.cantidad).toFixed(2)}</b></div>

            {cargadas.length > 0 && (
              <div className="border rounded-xl overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-100 text-[10px] uppercase text-slate-600">
                    <tr>
                      <th className="text-left px-2 py-1.5">Listado de aberturas</th>
                      <th className="text-right px-2">Cant.</th>
                      <th className="text-right px-2">Precio unitario</th>
                      <th className="text-right px-2">Precio total</th>
                      <th className="px-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {cargadas.map((c) => (
                      <tr key={c.id} className={c.id === editId ? 'bg-blue-50' : ''}>
                        <td className="px-2 py-1.5">{c.nombre}</td>
                        <td className="text-right px-2 font-bold">{c.cantidad}</td>
                        <td className="text-right px-2 whitespace-nowrap">{simbolo} {(c.precioUnitario * factor).toFixed(2)}</td>
                        <td className="text-right px-2 whitespace-nowrap font-bold">{simbolo} {(c.cantidad * c.precioUnitario * factor).toFixed(2)}</td>
                        <td className="px-2 text-center whitespace-nowrap">
                          <button type="button" onClick={() => editar(c)} className="text-indigo-700 font-bold mr-3">Editar</button>
                          <button type="button" onClick={() => { onQuitar(c.id); if (c.id === editId) setEditId(null); }} className="text-rose-600 font-bold">Quitar</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-800 text-white font-bold">
                    <tr>
                      <td className="px-2 py-1.5">Total de aberturas</td>
                      <td className="text-right px-2">{cargadas.reduce((a, c) => a + parseNumeroSeguro(c.cantidad), 0)}</td>
                      <td></td>
                      <td className="text-right px-2 whitespace-nowrap">{simbolo} {cargadas.reduce((a, c) => a + c.cantidad * c.precioUnitario * factor, 0).toFixed(2)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t pt-3">
              <button type="button" onClick={agregar} className="px-4 py-2 rounded-xl border border-blue-600 text-blue-700 font-bold">{editId ? 'Guardar cambios' : 'Agregar más'}</button>
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold">Terminar</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function TablaAberturas({ subrubros }) {
  const grupos = new Map();
  subrubros.forEach((sr) => {
    const d = String(sr.nombre).match(/^(.*) (\d+(?:\.\d+)?)x(\d+(?:\.\d+)?) m$/i);
    if (!d) return;
    const g = grupos.get(sr.nombre) || { nombre: d[1], ancho: Number(d[2]), alto: Number(d[3]), cantidad: 0 };
    g.cantidad += parseNumeroSeguro(sr.cantidad);
    grupos.set(sr.nombre, g);
  });
  if (!grupos.size) return null;
  const lista = [...grupos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const num = (v) => v.toLocaleString('es-UY', { maximumFractionDigits: 2 });

  return (
    <div className="mt-4 bg-white rounded-2xl border border-slate-200 overflow-x-auto p-3">
      <h3 className="font-extrabold uppercase text-xs border-b-2 border-slate-900 pb-1">Aberturas a pedir</h3>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-[10px] uppercase text-slate-600 border-b">
            <th className="text-left py-1.5">Tipo</th>
            <th className="text-right px-2">Ancho (m)</th>
            <th className="text-right px-2">Alto (m)</th>
            <th className="text-right px-2">Cantidad</th>
            <th className="text-right">Total m²</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {lista.map((g) => (
            <tr key={`${g.nombre}-${g.ancho}-${g.alto}`}>
              <td className="py-1.5 font-semibold">{g.nombre}</td>
              <td className="text-right px-2">{num(g.ancho)}</td>
              <td className="text-right px-2">{num(g.alto)}</td>
              <td className="text-right px-2 font-bold">{num(g.cantidad)}</td>
              <td className="text-right">{num(g.ancho * g.alto * g.cantidad)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
