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
  RotateCcw,
  Users
} from 'lucide-react';

// ============================================================================
// INICIALIZACIÓN SEGURA DE FIREBASE (FUERA DEL COMPONENTE)
// ============================================================================
const ENV_FIREBASE_CONFIG = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || ''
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
  console.warn('Firebase en respaldo local:', err);
}

const appId =
  typeof __app_id !== 'undefined' && __app_id ? __app_id : 'presupuestador-de-obra';

const HOY_ISO = new Date().toISOString().slice(0, 10);

// ============================================================================
// CATÁLOGO MAESTRO BASE (ARQUITECTURA EXCEL: INSUMOS, RENDIMIENTOS Y RUBROS)
// ============================================================================
const INITIAL_CONFIG = {
  codigo: 581,
  proyecto: 'VIVIENDA UNIFAMILIAR — ESTUDIO',
  comitente: 'Cliente Particular',
  domicilio: '',
  telefono: '',
  correo: '',
  tipoObra: 'CONTRATO',
  rendimientoMoPct: 100,
  desperdicioMatPct: 0,
  ubicacion: 'MONTE GRANDE, BUENOS AIRES',
  superficie: 120,
  moneda: 'USD',
  tipoCambio: 1150,
  ivaPct: 21,
  gastosGeneralesPct: 12,
  beneficioPct: 15,
  vigenciaDias: 60
};

const INITIAL_INSUMOS = [
  { id: 'ins-1', codigo: 'MAT-01', familia: 'Hormigones', nombre: 'Cemento Portland x 50kg', unidad: 'bolsa', precio: 11.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-2', codigo: 'MAT-02', familia: 'Hormigones', nombre: 'Hormigón Elaborado H21', unidad: 'm³', precio: 138, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-3', codigo: 'MAT-03', familia: 'Aceros', nombre: 'Hierro ADN 420 Ø12mm', unidad: 'barra', precio: 19.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-4', codigo: 'MAT-04', familia: 'Mampostería', nombre: 'Ladrillo Cerámico Hueco 18x18x33', unidad: 'u', precio: 0.72, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-5', codigo: 'MAT-05', familia: 'Terminaciones', nombre: 'Porcelanato 60x60 Primera Calidad', unidad: 'm²', precio: 24.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-6', codigo: 'MO-01', familia: 'Mano de Obra', nombre: 'Oficial Albañil / Encofrador', unidad: 'hs', precio: 14.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-7', codigo: 'MO-02', familia: 'Mano de Obra', nombre: 'Ayudante de Obra', unidad: 'hs', precio: 9.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-8', codigo: 'MAT-06', familia: 'Mampostería', nombre: 'Ladrillo Común Macizo', unidad: 'u', precio: 0.45, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-9', codigo: 'MAT-07', familia: 'Mampostería', nombre: 'Bloque Hormigón 20x20x40', unidad: 'u', precio: 1.85, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-10', codigo: 'MAT-08', familia: 'Revoques', nombre: 'Arena Fina / Gruesa', unidad: 'm³', precio: 32.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-11', codigo: 'MAT-09', familia: 'Aislaciones', nombre: 'Membrana Hidrófuga / Azotado', unidad: 'm²', precio: 6.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-12', codigo: 'MAT-10', familia: 'Revoques', nombre: 'Cal Hidratada x 25kg', unidad: 'bolsa', precio: 6.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-13', codigo: 'MAT-11', familia: 'Terminaciones', nombre: 'Pintura Látex Interior x 20L', unidad: 'balde', precio: 64.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-14', codigo: 'MAT-12', familia: 'Instalaciones', nombre: 'Cañería Termofusión Ø25mm', unidad: 'm', precio: 3.9, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-15', codigo: 'MO-03', familia: 'Mano de Obra', nombre: 'Oficial Electricista / Sanitario', unidad: 'hs', precio: 16.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' }
];

const INITIAL_RECETAS = [
  {
    id: 'rec-1',
    codigo: 'RUB-01',
    rubro: 'Movimiento de suelos y platea',
    unidad: 'm²',
    rendimientoHs: 1.2,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-2', cantidad: 0.18 },
      { insumoId: 'ins-3', cantidad: 0.45 },
      { insumoId: 'ins-6', cantidad: 0.8 }
    ]
  },
  {
    id: 'rec-2',
    codigo: 'RUB-02',
    rubro: 'Mampostería y estructura',
    unidad: 'm²',
    rendimientoHs: 2.1,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-4', cantidad: 16 },
      { insumoId: 'ins-1', cantidad: 0.35 },
      { insumoId: 'ins-6', cantidad: 1.4 },
      { insumoId: 'ins-7', cantidad: 1.1 }
    ]
  },
  {
    id: 'rec-3',
    codigo: 'RUB-03',
    rubro: 'Instalaciones, revoques y terminaciones',
    unidad: 'm²',
    rendimientoHs: 2.5,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-5', cantidad: 1.08 },
      { insumoId: 'ins-1', cantidad: 0.25 },
      { insumoId: 'ins-6', cantidad: 1.6 }
    ]
  },
  {
    id: 'rec-4',
    codigo: 'SUB-MURO-01',
    rubro: 'Muro exterior ladrillo hueco 18 cm',
    unidad: 'm²',
    rendimientoHs: 1.8,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-4', cantidad: 16 },
      { insumoId: 'ins-1', cantidad: 0.22 },
      { insumoId: 'ins-6', cantidad: 1.1 },
      { insumoId: 'ins-7', cantidad: 0.9 }
    ]
  },
  {
    id: 'rec-5',
    codigo: 'SUB-MURO-02',
    rubro: 'Muro interior ladrillo hueco 12 cm',
    unidad: 'm²',
    rendimientoHs: 1.5,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-4', cantidad: 14 },
      { insumoId: 'ins-1', cantidad: 0.18 },
      { insumoId: 'ins-6', cantidad: 0.95 },
      { insumoId: 'ins-7', cantidad: 0.75 }
    ]
  },
  {
    id: 'rec-6',
    codigo: 'SUB-MURO-03',
    rubro: 'Muro de contención / bloque HºAº',
    unidad: 'm²',
    rendimientoHs: 2.4,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-9', cantidad: 12.5 },
      { insumoId: 'ins-2', cantidad: 0.2 },
      { insumoId: 'ins-6', cantidad: 1.5 }
    ]
  },
  {
    id: 'rec-7',
    codigo: 'SUB-REV-01',
    rubro: 'Revoque grueso y fino en muros',
    unidad: 'm²',
    rendimientoHs: 1.3,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-10', cantidad: 0.04 },
      { insumoId: 'ins-12', cantidad: 0.25 },
      { insumoId: 'ins-1', cantidad: 0.15 },
      { insumoId: 'ins-11', cantidad: 1 },
      { insumoId: 'ins-6', cantidad: 0.85 }
    ]
  },
  {
    id: 'rec-8',
    codigo: 'SUB-INST-01',
    rubro: 'Instalación sanitaria agua fría/caliente',
    unidad: 'm²',
    rendimientoHs: 0.9,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-14', cantidad: 1.5 },
      { insumoId: 'ins-15', cantidad: 0.9 }
    ]
  },
  {
    id: 'rec-9',
    codigo: 'SUB-PINT-01',
    rubro: 'Pintura látex interior en muros y cielorrasos',
    unidad: 'm²',
    rendimientoHs: 0.45,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-13', cantidad: 0.02 },
      { insumoId: 'ins-6', cantidad: 0.45 }
    ]
  }
];

const INITIAL_ITEMS_PRESUPUESTO = [
  { id: 'it-1', recetaId: 'rec-1', codigo: 'RUB-01', rubro: 'Movimiento de suelos y platea', unidad: 'm²', cantidad: 120, precioUnitario: 180, avancePct: 100 },
  { id: 'it-2', recetaId: 'rec-2', codigo: 'RUB-02', rubro: 'Mampostería y estructura', unidad: 'm²', cantidad: 120, precioUnitario: 340, avancePct: 65 },
  { id: 'it-3', recetaId: 'rec-3', codigo: 'RUB-03', rubro: 'Instalaciones, revoques y terminaciones', unidad: 'm²', cantidad: 120, precioUnitario: 330, avancePct: 20 }
];

const INITIAL_DETALLE_CALCULADORA = {
  perimetroM: 44,
  alturaMurosM: 2.9,
  aberturasM2: 18,
  losasM2: 120,
  renglonesPorRubro: {}
};

const INITIAL_GANTT = {
  'it-1': { inicio: 1, duracion: 3 },
  'it-2': { inicio: 3, duracion: 6 },
  'it-3': { inicio: 7, duracion: 7 }
};

const INITIAL_SETTINGS = {
  brandName: 'Estudio Presupuestador Pro',
  trialDays: 30,
  claveMaestra: 'admin123',
  paywallEnabled: false,
  updatedAt: HOY_ISO
};

const MANUAL_PLACAS = [
  { titulo: '1. Portal de Acceso', texto: 'Ingresá como Profesional (con cuenta o registro) o como Administrador con la clave maestra.' },
  { titulo: '2. Cómputo y Presupuesto', texto: 'Editá datos de obra, tipo de obra, rendimientos, desperdicios, cantidades, precios unitarios y avance.' },
  { titulo: '3. Sub-rubros e Insumos Privados', texto: 'Si un sub-rubro o insumo no existe, cargalo en tu obra: queda privado para tu cuenta y pasa a aprobación del Administrador.' },
  { titulo: '4. Insumos y Recetas', texto: 'Filtrá recetas, editá sus componentes y guardá. Abrí la calculadora junto al rubro para guardar metrajes por renglón.' },
  { titulo: '5. Cronograma Gantt y Exportación', texto: 'Ajustá semanas de inicio y duración por rubro, exportá CSV o imprimí el informe.' }
];

function hashClaveSimple(str) {
  let h = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return `h_${Math.abs(h)}`;
}

function formatMoney(val, moneda = 'USD') {
  const num = Number(val) || 0;
  const symbol = moneda === 'ARS' ? '$' : 'US$';
  return `${symbol} ${num.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function normalizarTexto(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function App() {
  const [fbUser, setFbUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [currentAccount, setCurrentAccount] = useState(null);
  const [isAdminSession, setIsAdminSession] = useState(false);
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

  const [config, setConfig] = useState(INITIAL_CONFIG);
  const [customInsumoPrices, setCustomInsumoPrices] = useState({});
  const [customInsumosExtra, setCustomInsumosExtra] = useState([]);
  const [customRecetasExtra, setCustomRecetasExtra] = useState([]);
  const [recetaOverrides, setRecetaOverrides] = useState({});
  const [itemsPresupuesto, setItemsPresupuesto] = useState(INITIAL_ITEMS_PRESUPUESTO);
  const [detalleCalculadora, setDetalleCalculadora] = useState(INITIAL_DETALLE_CALCULADORA);
  const [ganttPlan, setGanttPlan] = useState(INITIAL_GANTT);
  const [subrubrosPorItem, setSubrubrosPorItem] = useState({});

  const [filtroRecetasCliente, setFiltroRecetasCliente] = useState('');
  const [recetaClienteEditId, setRecetaClienteEditId] = useState(null);
  const [recetaClienteDraft, setRecetaClienteDraft] = useState(null);

  const [filtroRubro, setFiltroRubro] = useState('');
  const [busquedaSubrubro, setBusquedaSubrubro] = useState('');
  const [rubroDestinoId, setRubroDestinoId] = useState('');
  const [rubroCalcId, setRubroCalcId] = useState(null);
  const [rubroCalcInlineId, setRubroCalcInlineId] = useState(null);
  const [calcMat, setCalcMat] = useState({
    largoM: 10,
    anchoM: 10,
    espesorM: 0.15,
    desperdicioPct: 10,
    precioUnitario: 120,
    unidad: 'm²'
  });

  const [modalNuevoSubrubroOpen, setModalNuevoSubrubroOpen] = useState(false);
  const [nuevoSubForm, setNuevoSubForm] = useState({
    rubroPadreCodigo: 'RUB-02',
    codigo: 'SUB-NEW',
    nombre: '',
    unidad: 'm²',
    rendimientoHs: 1.5,
    insumoExistenteId: 'ins-1',
    cantidadInsumo: 1,
    crearInsumoPrivado: false,
    insumoPrivadoNombre: '',
    insumoPrivadoFamilia: 'Materiales',
    insumoPrivadoUnidad: 'u',
    insumoPrivadoPrecio: 15
  });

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

  const cargarObraEnMemoria = (obra) => {
    if (!obra) return;
    hidratandoObraRef.current = true;
    setActiveWorkId(obra.id);
    setConfig({ ...INITIAL_CONFIG, ...(obra.config || {}) });
    setCustomInsumoPrices(obra.customInsumoPrices || {});
    setCustomInsumosExtra(obra.customInsumosExtra || []);
    setCustomRecetasExtra(obra.customRecetasExtra || []);
    setRecetaOverrides(obra.recetaOverrides || {});
    const itemsCargados = Array.isArray(obra.itemsPresupuesto) ? obra.itemsPresupuesto : [];
    setItemsPresupuesto(itemsCargados);
    setRubroDestinoId(itemsCargados[0]?.id || '');
    setDetalleCalculadora({ ...INITIAL_DETALLE_CALCULADORA, ...(obra.detalleCalculadora || {}) });
    setGanttPlan(obra.ganttPlan || INITIAL_GANTT);
    setSubrubrosPorItem(obra.subrubrosPorItem || {});
    setTimeout(() => {
      hidratandoObraRef.current = false;
    }, 80);
  };

  useEffect(() => {
    if (!auth || !db) {
      try {
        const savedSettings = localStorage.getItem('presu_sys_settings_v2');
        if (savedSettings) setSystemSettings((p) => ({ ...p, ...JSON.parse(savedSettings) }));
        const savedCatalog = localStorage.getItem('presu_master_catalog_v2');
        if (savedCatalog) setMasterCatalog(JSON.parse(savedCatalog));
        const savedUsers = localStorage.getItem('presu_reg_users_v2');
        if (savedUsers) setRegisteredUsers(JSON.parse(savedUsers));
        const savedProps = localStorage.getItem('presu_proposals_v1');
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
          setMasterCatalog({ insumos: data.insumos, recetas: data.recetas });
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
            itemsPresupuesto: INITIAL_ITEMS_PRESUPUESTO,
            detalleCalculadora: INITIAL_DETALLE_CALCULADORA,
            ganttPlan: INITIAL_GANTT,
            subrubrosPorItem: {},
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
          itemsPresupuesto: INITIAL_ITEMS_PRESUPUESTO,
          detalleCalculadora: INITIAL_DETALLE_CALCULADORA,
          ganttPlan: INITIAL_GANTT,
          subrubrosPorItem: {},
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
        itemsPresupuesto,
        detalleCalculadora,
        ganttPlan,
        subrubrosPorItem,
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
    }, 550);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    config,
    customInsumoPrices,
    customInsumosExtra,
    customRecetasExtra,
    recetaOverrides,
    itemsPresupuesto,
    detalleCalculadora,
    ganttPlan,
    subrubrosPorItem
  ]);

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
      precioEfectivo: customInsumoPrices[ins.id] !== undefined ? Number(customInsumoPrices[ins.id]) : Number(ins.precio)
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
    [...globales, ...locales].forEach((rec) => mapa.set(rec.id, rec));
    return Array.from(mapa.values());
  }, [masterCatalog.recetas, customRecetasExtra, currentAccount, isAdminSession]);

  const registrarPropuestaEnNube = async (propuesta) => {
    setProposals((prev) => [propuesta, ...prev]);
    if (!db) {
      try {
        const prev = JSON.parse(localStorage.getItem('presu_proposals_v1') || '[]');
        localStorage.setItem('presu_proposals_v1', JSON.stringify([propuesta, ...prev]));
      } catch {}
      return;
    }
    try {
      await setDoc(
        doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', propuesta.id),
        propuesta
      );
    } catch (err) {
      console.warn('Propuesta guardada en respaldo local:', err);
    }
  };

  const guardarSubrubroPrivadoYEnviarAprobacion = async (e) => {
    e.preventDefault();
    if (!nuevoSubForm.nombre.trim()) return;

    const ownerId = currentAccount?.id || 'anon';
    const ownerEmail = currentAccount?.email || '';
    const ownerNombre = currentAccount?.nombre || 'Cliente';

    let insumoIdUsado = nuevoSubForm.insumoExistenteId;
    let insumoPrivadoObj = null;
    let precioInsumoUsado = 0;

    if (nuevoSubForm.crearInsumoPrivado && nuevoSubForm.insumoPrivadoNombre.trim()) {
      insumoIdUsado = `ins-priv-${Date.now()}`;
      precioInsumoUsado = Number(nuevoSubForm.insumoPrivadoPrecio) || 0;
      insumoPrivadoObj = {
        id: insumoIdUsado,
        codigo: `MAT-PRIV-${Date.now().toString().slice(-4)}`,
        familia: nuevoSubForm.insumoPrivadoFamilia || 'Materiales',
        nombre: nuevoSubForm.insumoPrivadoNombre.trim(),
        unidad: nuevoSubForm.insumoPrivadoUnidad || 'u',
        precio: precioInsumoUsado,
        vigenciaDias: 60,
        actualizado: HOY_ISO,
        scope: 'PRIVATE',
        ownerId,
        ownerEmail,
        status: 'PENDIENTE'
      };
      setCustomInsumosExtra((prev) => [...prev, insumoPrivadoObj]);
    } else {
      const insFound = insumosEfectivos.find((i) => i.id === insumoIdUsado);
      precioInsumoUsado = insFound ? insFound.precioEfectivo : 0;
    }

    const cantIns = Number(nuevoSubForm.cantidadInsumo) || 1;
    const rendHs = Number(nuevoSubForm.rendimientoHs) || 0;
    const costoMO = rendHs * (insumosEfectivos.find((i) => i.id === 'ins-6')?.precioEfectivo || 14);
    const costoUnitarioEstimado = Number((precioInsumoUsado * cantIns + costoMO).toFixed(2));

    const recetaIdNueva = `rec-priv-${Date.now()}`;
    const nuevaReceta = {
      id: recetaIdNueva,
      codigo: nuevoSubForm.codigo.trim() || 'SUB-PRIV',
      rubro: nuevoSubForm.nombre.trim(),
      unidad: nuevoSubForm.unidad || 'm²',
      rendimientoHs: rendHs,
      scope: 'PRIVATE',
      ownerId,
      ownerEmail,
      status: 'PENDIENTE',
      rubroPadreCodigo: nuevoSubForm.rubroPadreCodigo || 'RUB-02',
      insumos: [{ insumoId: insumoIdUsado, cantidad: cantIns }]
    };

    setCustomRecetasExtra((prev) => [...prev, nuevaReceta]);

    let destinoId =
      itemsPresupuesto.find((it) => it.codigo === nuevoSubForm.rubroPadreCodigo)?.id ||
      rubroDestinoId ||
      itemsPresupuesto[0]?.id;

    if (!destinoId) {
      destinoId = 'it-padre-' + Date.now();
      setItemsPresupuesto([
        {
          id: destinoId,
          codigo: nuevoSubForm.rubroPadreCodigo || 'RUB-01',
          rubro: 'Rubro Principal (Suma de subrubros)',
          unidad: 'gl',
          cantidad: 0,
          precioUnitario: 0,
          avancePct: 0
        }
      ]);
    }

    const nuevoSubFila = {
      id: 'sub-' + Date.now(),
      codigo: nuevaReceta.codigo,
      nombre: `${nuevaReceta.rubro} (Privado · Pendiente Admin)`,
      unidad: nuevaReceta.unidad,
      cantidad: 1,
      precioUnitario: costoUnitarioEstimado || 50,
      recetaId: recetaIdNueva,
      scope: 'PRIVATE'
    };

    setSubrubrosPorItem((prev) => ({
      ...prev,
      [destinoId]: [...(prev[destinoId] || []), nuevoSubFila]
    }));
    setRubroDestinoId(destinoId);

    await registrarPropuestaEnNube({
      id: 'prop-' + Date.now(),
      status: 'PENDIENTE',
      ownerId,
      ownerEmail,
      ownerNombre,
      createdAt: new Date().toISOString(),
      receta: nuevaReceta,
      insumoPrivado: insumoPrivadoObj
    });

    setModalNuevoSubrubroOpen(false);
    setNuevoSubForm((p) => ({
      ...p,
      nombre: '',
      crearInsumoPrivado: false,
      insumoPrivadoNombre: ''
    }));
    mostrarToast('Sub-rubro privado creado y enviado a aprobación del Administrador');
  };

  const aprobarPropuestaAdmin = async (prop) => {
    const nextInsumos = [...(masterCatalog.insumos || [])];
    if (prop.insumoPrivado && !nextInsumos.some((i) => i.id === prop.insumoPrivado.id)) {
      nextInsumos.push({ ...prop.insumoPrivado, scope: 'GLOBAL', status: 'APROBADO' });
    }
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
      localStorage.setItem('presu_master_catalog_v2', JSON.stringify(nuevoCatalogo));
    }

    setProposals((prev) => prev.map((p) => (p.id === prop.id ? { ...p, status: 'APROBADO' } : p)));
    mostrarToast('Propuesta aprobada: ahora es de uso global para todos');
  };

  const crearNuevaObraCloud = async (enBlanco = true) => {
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
        proyecto: enBlanco ? `NUEVA OBRA #${nuevoCodigo}` : `VIVIENDA DEMO #${nuevoCodigo}`,
        superficie: 110
      },
      customInsumoPrices: {},
      customInsumosExtra: [],
      customRecetasExtra: [],
      recetaOverrides: {},
      itemsPresupuesto: enBlanco ? [] : INITIAL_ITEMS_PRESUPUESTO,
      detalleCalculadora: enBlanco ? {} : INITIAL_DETALLE_CALCULADORA,
      ganttPlan: enBlanco ? {} : INITIAL_GANTT,
      subrubrosPorItem: {},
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
    mostrarToast(`Obra #${nuevoCodigo} creada`);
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
      ['Codigo', 'Rubro', 'Unidad', 'Cantidad', 'PrecioUnitario', 'AvancePct', 'Subtotal'],
      ...itemsPresupuesto.map((it) => {
        const subs = subrubrosPorItem[it.id] || [];
        const base = (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
        const totalSub = subs.reduce((s, r) => s + (Number(r.cantidad) || 0) * (Number(r.precioUnitario) || 0), 0);
        return [
          it.codigo || '',
          `"${String(it.rubro || '').replace(/"/g, '""')}"`,
          it.unidad || '',
          it.cantidad || 0,
          it.precioUnitario || 0,
          it.avancePct || 0,
          base + totalSub
        ];
      })
    ];
    const csv = filas.map((r) => r.join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `presupuesto_${config.codigo || 'obra'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    mostrarToast('CSV exportado');
  };

  const factorRendimientoMO = useMemo(() => {
    const pct = Number(config.rendimientoMoPct);
    if (!Number.isFinite(pct) || pct <= 0) return 1;
    return 100 / pct;
  }, [config.rendimientoMoPct]);

  const factorDesperdicioMat = useMemo(() => {
    const pct = Number(config.desperdicioMatPct) || 0;
    return 1 + pct / 100;
  }, [config.desperdicioMatPct]);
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
  RotateCcw,
  Users
} from 'lucide-react';

// ============================================================================
// INICIALIZACIÓN SEGURA DE FIREBASE (FUERA DEL COMPONENTE)
// ============================================================================
const ENV_FIREBASE_CONFIG = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || ''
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
  console.warn('Firebase en respaldo local:', err);
}

const appId =
  typeof __app_id !== 'undefined' && __app_id ? __app_id : 'presupuestador-de-obra';

const HOY_ISO = new Date().toISOString().slice(0, 10);

// ============================================================================
// CATÁLOGO MAESTRO BASE (ARQUITECTURA EXCEL: INSUMOS, RENDIMIENTOS Y RUBROS)
// ============================================================================
const INITIAL_CONFIG = {
  codigo: 581,
  proyecto: 'VIVIENDA UNIFAMILIAR — ESTUDIO',
  comitente: 'Cliente Particular',
  domicilio: '',
  telefono: '',
  correo: '',
  tipoObra: 'CONTRATO',
  rendimientoMoPct: 100,
  desperdicioMatPct: 0,
  ubicacion: 'MONTE GRANDE, BUENOS AIRES',
  superficie: 120,
  moneda: 'USD',
  tipoCambio: 1150,
  ivaPct: 21,
  gastosGeneralesPct: 12,
  beneficioPct: 15,
  vigenciaDias: 60
};

const INITIAL_INSUMOS = [
  { id: 'ins-1', codigo: 'MAT-01', familia: 'Hormigones', nombre: 'Cemento Portland x 50kg', unidad: 'bolsa', precio: 11.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-2', codigo: 'MAT-02', familia: 'Hormigones', nombre: 'Hormigón Elaborado H21', unidad: 'm³', precio: 138, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-3', codigo: 'MAT-03', familia: 'Aceros', nombre: 'Hierro ADN 420 Ø12mm', unidad: 'barra', precio: 19.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-4', codigo: 'MAT-04', familia: 'Mampostería', nombre: 'Ladrillo Cerámico Hueco 18x18x33', unidad: 'u', precio: 0.72, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-5', codigo: 'MAT-05', familia: 'Terminaciones', nombre: 'Porcelanato 60x60 Primera Calidad', unidad: 'm²', precio: 24.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-6', codigo: 'MO-01', familia: 'Mano de Obra', nombre: 'Oficial Albañil / Encofrador', unidad: 'hs', precio: 14.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-7', codigo: 'MO-02', familia: 'Mano de Obra', nombre: 'Ayudante de Obra', unidad: 'hs', precio: 9.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-8', codigo: 'MAT-06', familia: 'Mampostería', nombre: 'Ladrillo Común Macizo', unidad: 'u', precio: 0.45, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-9', codigo: 'MAT-07', familia: 'Mampostería', nombre: 'Bloque Hormigón 20x20x40', unidad: 'u', precio: 1.85, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-10', codigo: 'MAT-08', familia: 'Revoques', nombre: 'Arena Fina / Gruesa', unidad: 'm³', precio: 32.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-11', codigo: 'MAT-09', familia: 'Aislaciones', nombre: 'Membrana Hidrófuga / Azotado', unidad: 'm²', precio: 6.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-12', codigo: 'MAT-10', familia: 'Revoques', nombre: 'Cal Hidratada x 25kg', unidad: 'bolsa', precio: 6.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-13', codigo: 'MAT-11', familia: 'Terminaciones', nombre: 'Pintura Látex Interior x 20L', unidad: 'balde', precio: 64.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-14', codigo: 'MAT-12', familia: 'Instalaciones', nombre: 'Cañería Termofusión Ø25mm', unidad: 'm', precio: 3.9, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-15', codigo: 'MO-03', familia: 'Mano de Obra', nombre: 'Oficial Electricista / Sanitario', unidad: 'hs', precio: 16.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' }
];

const INITIAL_RECETAS = [
  {
    id: 'rec-1',
    codigo: 'RUB-01',
    rubro: 'Movimiento de suelos y platea',
    unidad: 'm²',
    rendimientoHs: 1.2,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-2', cantidad: 0.18 },
      { insumoId: 'ins-3', cantidad: 0.45 },
      { insumoId: 'ins-6', cantidad: 0.8 }
    ]
  },
  {
    id: 'rec-2',
    codigo: 'RUB-02',
    rubro: 'Mampostería y estructura',
    unidad: 'm²',
    rendimientoHs: 2.1,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-4', cantidad: 16 },
      { insumoId: 'ins-1', cantidad: 0.35 },
      { insumoId: 'ins-6', cantidad: 1.4 },
      { insumoId: 'ins-7', cantidad: 1.1 }
    ]
  },
  {
    id: 'rec-3',
    codigo: 'RUB-03',
    rubro: 'Instalaciones, revoques y terminaciones',
    unidad: 'm²',
    rendimientoHs: 2.5,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-5', cantidad: 1.08 },
      { insumoId: 'ins-1', cantidad: 0.25 },
      { insumoId: 'ins-6', cantidad: 1.6 }
    ]
  },
  {
    id: 'rec-4',
    codigo: 'SUB-MURO-01',
    rubro: 'Muro exterior ladrillo hueco 18 cm',
    unidad: 'm²',
    rendimientoHs: 1.8,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-4', cantidad: 16 },
      { insumoId: 'ins-1', cantidad: 0.22 },
      { insumoId: 'ins-6', cantidad: 1.1 },
      { insumoId: 'ins-7', cantidad: 0.9 }
    ]
  },
  {
    id: 'rec-5',
    codigo: 'SUB-MURO-02',
    rubro: 'Muro interior ladrillo hueco 12 cm',
    unidad: 'm²',
    rendimientoHs: 1.5,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-4', cantidad: 14 },
      { insumoId: 'ins-1', cantidad: 0.18 },
      { insumoId: 'ins-6', cantidad: 0.95 },
      { insumoId: 'ins-7', cantidad: 0.75 }
    ]
  },
  {
    id: 'rec-6',
    codigo: 'SUB-MURO-03',
    rubro: 'Muro de contención / bloque HºAº',
    unidad: 'm²',
    rendimientoHs: 2.4,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-9', cantidad: 12.5 },
      { insumoId: 'ins-2', cantidad: 0.2 },
      { insumoId: 'ins-6', cantidad: 1.5 }
    ]
  },
  {
    id: 'rec-7',
    codigo: 'SUB-REV-01',
    rubro: 'Revoque grueso y fino en muros',
    unidad: 'm²',
    rendimientoHs: 1.3,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-10', cantidad: 0.04 },
      { insumoId: 'ins-12', cantidad: 0.25 },
      { insumoId: 'ins-1', cantidad: 0.15 },
      { insumoId: 'ins-11', cantidad: 1 },
      { insumoId: 'ins-6', cantidad: 0.85 }
    ]
  },
  {
    id: 'rec-8',
    codigo: 'SUB-INST-01',
    rubro: 'Instalación sanitaria agua fría/caliente',
    unidad: 'm²',
    rendimientoHs: 0.9,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-14', cantidad: 1.5 },
      { insumoId: 'ins-15', cantidad: 0.9 }
    ]
  },
  {
    id: 'rec-9',
    codigo: 'SUB-PINT-01',
    rubro: 'Pintura látex interior en muros y cielorrasos',
    unidad: 'm²',
    rendimientoHs: 0.45,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-13', cantidad: 0.02 },
      { insumoId: 'ins-6', cantidad: 0.45 }
    ]
  }
];

const INITIAL_ITEMS_PRESUPUESTO = [
  { id: 'it-1', recetaId: 'rec-1', codigo: 'RUB-01', rubro: 'Movimiento de suelos y platea', unidad: 'm²', cantidad: 120, precioUnitario: 180, avancePct: 100 },
  { id: 'it-2', recetaId: 'rec-2', codigo: 'RUB-02', rubro: 'Mampostería y estructura', unidad: 'm²', cantidad: 120, precioUnitario: 340, avancePct: 65 },
  { id: 'it-3', recetaId: 'rec-3', codigo: 'RUB-03', rubro: 'Instalaciones, revoques y terminaciones', unidad: 'm²', cantidad: 120, precioUnitario: 330, avancePct: 20 }
];

const INITIAL_DETALLE_CALCULADORA = {
  perimetroM: 44,
  alturaMurosM: 2.9,
  aberturasM2: 18,
  losasM2: 120,
  renglonesPorRubro: {}
};

const INITIAL_GANTT = {
  'it-1': { inicio: 1, duracion: 3 },
  'it-2': { inicio: 3, duracion: 6 },
  'it-3': { inicio: 7, duracion: 7 }
};

const INITIAL_SETTINGS = {
  brandName: 'Estudio Presupuestador Pro',
  trialDays: 30,
  claveMaestra: 'admin123',
  paywallEnabled: false,
  updatedAt: HOY_ISO
};

const MANUAL_PLACAS = [
  { titulo: '1. Portal de Acceso', texto: 'Ingresá como Profesional (con cuenta o registro) o como Administrador con la clave maestra.' },
  { titulo: '2. Cómputo y Presupuesto', texto: 'Editá datos de obra, tipo de obra, rendimientos, desperdicios, cantidades, precios unitarios y avance.' },
  { titulo: '3. Sub-rubros e Insumos Privados', texto: 'Si un sub-rubro o insumo no existe, cargalo en tu obra: queda privado para tu cuenta y pasa a aprobación del Administrador.' },
  { titulo: '4. Insumos y Recetas', texto: 'Filtrá recetas, editá sus componentes y guardá. Abrí la calculadora junto al rubro para guardar metrajes por renglón.' },
  { titulo: '5. Cronograma Gantt y Exportación', texto: 'Ajustá semanas de inicio y duración por rubro, exportá CSV o imprimí el informe.' }
];

function hashClaveSimple(str) {
  let h = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return `h_${Math.abs(h)}`;
}

function formatMoney(val, moneda = 'USD') {
  const num = Number(val) || 0;
  const symbol = moneda === 'ARS' ? '$' : 'US$';
  return `${symbol} ${num.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function normalizarTexto(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function App() {
  const [fbUser, setFbUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [currentAccount, setCurrentAccount] = useState(null);
  const [isAdminSession, setIsAdminSession] = useState(false);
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

  const [config, setConfig] = useState(INITIAL_CONFIG);
  const [customInsumoPrices, setCustomInsumoPrices] = useState({});
  const [customInsumosExtra, setCustomInsumosExtra] = useState([]);
  const [customRecetasExtra, setCustomRecetasExtra] = useState([]);
  const [recetaOverrides, setRecetaOverrides] = useState({});
  const [itemsPresupuesto, setItemsPresupuesto] = useState(INITIAL_ITEMS_PRESUPUESTO);
  const [detalleCalculadora, setDetalleCalculadora] = useState(INITIAL_DETALLE_CALCULADORA);
  const [ganttPlan, setGanttPlan] = useState(INITIAL_GANTT);
  const [subrubrosPorItem, setSubrubrosPorItem] = useState({});

  const [filtroRecetasCliente, setFiltroRecetasCliente] = useState('');
  const [recetaClienteEditId, setRecetaClienteEditId] = useState(null);
  const [recetaClienteDraft, setRecetaClienteDraft] = useState(null);

  const [filtroRubro, setFiltroRubro] = useState('');
  const [busquedaSubrubro, setBusquedaSubrubro] = useState('');
  const [rubroDestinoId, setRubroDestinoId] = useState('');
  const [rubroCalcId, setRubroCalcId] = useState(null);
  const [rubroCalcInlineId, setRubroCalcInlineId] = useState(null);
  const [calcMat, setCalcMat] = useState({
    largoM: 10,
    anchoM: 10,
    espesorM: 0.15,
    desperdicioPct: 10,
    precioUnitario: 120,
    unidad: 'm²'
  });

  const [modalNuevoSubrubroOpen, setModalNuevoSubrubroOpen] = useState(false);
  const [nuevoSubForm, setNuevoSubForm] = useState({
    rubroPadreCodigo: 'RUB-02',
    codigo: 'SUB-NEW',
    nombre: '',
    unidad: 'm²',
    rendimientoHs: 1.5,
    insumoExistenteId: 'ins-1',
    cantidadInsumo: 1,
    crearInsumoPrivado: false,
    insumoPrivadoNombre: '',
    insumoPrivadoFamilia: 'Materiales',
    insumoPrivadoUnidad: 'u',
    insumoPrivadoPrecio: 15
  });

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

  const cargarObraEnMemoria = (obra) => {
    if (!obra) return;
    hidratandoObraRef.current = true;
    setActiveWorkId(obra.id);
    setConfig({ ...INITIAL_CONFIG, ...(obra.config || {}) });
    setCustomInsumoPrices(obra.customInsumoPrices || {});
    setCustomInsumosExtra(obra.customInsumosExtra || []);
    setCustomRecetasExtra(obra.customRecetasExtra || []);
    setRecetaOverrides(obra.recetaOverrides || {});
    const itemsCargados = Array.isArray(obra.itemsPresupuesto) ? obra.itemsPresupuesto : [];
    setItemsPresupuesto(itemsCargados);
    setRubroDestinoId(itemsCargados[0]?.id || '');
    setDetalleCalculadora({ ...INITIAL_DETALLE_CALCULADORA, ...(obra.detalleCalculadora || {}) });
    setGanttPlan(obra.ganttPlan || INITIAL_GANTT);
    setSubrubrosPorItem(obra.subrubrosPorItem || {});
    setTimeout(() => {
      hidratandoObraRef.current = false;
    }, 80);
  };

  useEffect(() => {
    if (!auth || !db) {
      try {
        const savedSettings = localStorage.getItem('presu_sys_settings_v2');
        if (savedSettings) setSystemSettings((p) => ({ ...p, ...JSON.parse(savedSettings) }));
        const savedCatalog = localStorage.getItem('presu_master_catalog_v2');
        if (savedCatalog) setMasterCatalog(JSON.parse(savedCatalog));
        const savedUsers = localStorage.getItem('presu_reg_users_v2');
        if (savedUsers) setRegisteredUsers(JSON.parse(savedUsers));
        const savedProps = localStorage.getItem('presu_proposals_v1');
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
          setMasterCatalog({ insumos: data.insumos, recetas: data.recetas });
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
            itemsPresupuesto: INITIAL_ITEMS_PRESUPUESTO,
            detalleCalculadora: INITIAL_DETALLE_CALCULADORA,
            ganttPlan: INITIAL_GANTT,
            subrubrosPorItem: {},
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
          itemsPresupuesto: INITIAL_ITEMS_PRESUPUESTO,
          detalleCalculadora: INITIAL_DETALLE_CALCULADORA,
          ganttPlan: INITIAL_GANTT,
          subrubrosPorItem: {},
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
        itemsPresupuesto,
        detalleCalculadora,
        ganttPlan,
        subrubrosPorItem,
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
    }, 550);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    config,
    customInsumoPrices,
    customInsumosExtra,
    customRecetasExtra,
    recetaOverrides,
    itemsPresupuesto,
    detalleCalculadora,
    ganttPlan,
    subrubrosPorItem
  ]);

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
      precioEfectivo: customInsumoPrices[ins.id] !== undefined ? Number(customInsumoPrices[ins.id]) : Number(ins.precio)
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
    [...globales, ...locales].forEach((rec) => mapa.set(rec.id, rec));
    return Array.from(mapa.values());
  }, [masterCatalog.recetas, customRecetasExtra, currentAccount, isAdminSession]);

  const registrarPropuestaEnNube = async (propuesta) => {
    setProposals((prev) => [propuesta, ...prev]);
    if (!db) {
      try {
        const prev = JSON.parse(localStorage.getItem('presu_proposals_v1') || '[]');
        localStorage.setItem('presu_proposals_v1', JSON.stringify([propuesta, ...prev]));
      } catch {}
      return;
    }
    try {
      await setDoc(
        doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', propuesta.id),
        propuesta
      );
    } catch (err) {
      console.warn('Propuesta guardada en respaldo local:', err);
    }
  };

  const guardarSubrubroPrivadoYEnviarAprobacion = async (e) => {
    e.preventDefault();
    if (!nuevoSubForm.nombre.trim()) return;

    const ownerId = currentAccount?.id || 'anon';
    const ownerEmail = currentAccount?.email || '';
    const ownerNombre = currentAccount?.nombre || 'Cliente';

    let insumoIdUsado = nuevoSubForm.insumoExistenteId;
    let insumoPrivadoObj = null;
    let precioInsumoUsado = 0;

    if (nuevoSubForm.crearInsumoPrivado && nuevoSubForm.insumoPrivadoNombre.trim()) {
      insumoIdUsado = `ins-priv-${Date.now()}`;
      precioInsumoUsado = Number(nuevoSubForm.insumoPrivadoPrecio) || 0;
      insumoPrivadoObj = {
        id: insumoIdUsado,
        codigo: `MAT-PRIV-${Date.now().toString().slice(-4)}`,
        familia: nuevoSubForm.insumoPrivadoFamilia || 'Materiales',
        nombre: nuevoSubForm.insumoPrivadoNombre.trim(),
        unidad: nuevoSubForm.insumoPrivadoUnidad || 'u',
        precio: precioInsumoUsado,
        vigenciaDias: 60,
        actualizado: HOY_ISO,
        scope: 'PRIVATE',
        ownerId,
        ownerEmail,
        status: 'PENDIENTE'
      };
      setCustomInsumosExtra((prev) => [...prev, insumoPrivadoObj]);
    } else {
      const insFound = insumosEfectivos.find((i) => i.id === insumoIdUsado);
      precioInsumoUsado = insFound ? insFound.precioEfectivo : 0;
    }

    const cantIns = Number(nuevoSubForm.cantidadInsumo) || 1;
    const rendHs = Number(nuevoSubForm.rendimientoHs) || 0;
    const costoMO = rendHs * (insumosEfectivos.find((i) => i.id === 'ins-6')?.precioEfectivo || 14);
    const costoUnitarioEstimado = Number((precioInsumoUsado * cantIns + costoMO).toFixed(2));

    const recetaIdNueva = `rec-priv-${Date.now()}`;
    const nuevaReceta = {
      id: recetaIdNueva,
      codigo: nuevoSubForm.codigo.trim() || 'SUB-PRIV',
      rubro: nuevoSubForm.nombre.trim(),
      unidad: nuevoSubForm.unidad || 'm²',
      rendimientoHs: rendHs,
      scope: 'PRIVATE',
      ownerId,
      ownerEmail,
      status: 'PENDIENTE',
      rubroPadreCodigo: nuevoSubForm.rubroPadreCodigo || 'RUB-02',
      insumos: [{ insumoId: insumoIdUsado, cantidad: cantIns }]
    };

    setCustomRecetasExtra((prev) => [...prev, nuevaReceta]);

    let destinoId =
      itemsPresupuesto.find((it) => it.codigo === nuevoSubForm.rubroPadreCodigo)?.id ||
      rubroDestinoId ||
      itemsPresupuesto[0]?.id;

    if (!destinoId) {
      destinoId = 'it-padre-' + Date.now();
      setItemsPresupuesto([
        {
          id: destinoId,
          codigo: nuevoSubForm.rubroPadreCodigo || 'RUB-01',
          rubro: 'Rubro Principal (Suma de subrubros)',
          unidad: 'gl',
          cantidad: 0,
          precioUnitario: 0,
          avancePct: 0
        }
      ]);
    }

    const nuevoSubFila = {
      id: 'sub-' + Date.now(),
      codigo: nuevaReceta.codigo,
      nombre: `${nuevaReceta.rubro} (Privado · Pendiente Admin)`,
      unidad: nuevaReceta.unidad,
      cantidad: 1,
      precioUnitario: costoUnitarioEstimado || 50,
      recetaId: recetaIdNueva,
      scope: 'PRIVATE'
    };

    setSubrubrosPorItem((prev) => ({
      ...prev,
      [destinoId]: [...(prev[destinoId] || []), nuevoSubFila]
    }));
    setRubroDestinoId(destinoId);

    await registrarPropuestaEnNube({
      id: 'prop-' + Date.now(),
      status: 'PENDIENTE',
      ownerId,
      ownerEmail,
      ownerNombre,
      createdAt: new Date().toISOString(),
      receta: nuevaReceta,
      insumoPrivado: insumoPrivadoObj
    });

    setModalNuevoSubrubroOpen(false);
    setNuevoSubForm((p) => ({
      ...p,
      nombre: '',
      crearInsumoPrivado: false,
      insumoPrivadoNombre: ''
    }));
    mostrarToast('Sub-rubro privado creado y enviado a aprobación del Administrador');
  };

  const aprobarPropuestaAdmin = async (prop) => {
    const nextInsumos = [...(masterCatalog.insumos || [])];
    if (prop.insumoPrivado && !nextInsumos.some((i) => i.id === prop.insumoPrivado.id)) {
      nextInsumos.push({ ...prop.insumoPrivado, scope: 'GLOBAL', status: 'APROBADO' });
    }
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
      localStorage.setItem('presu_master_catalog_v2', JSON.stringify(nuevoCatalogo));
    }

    setProposals((prev) => prev.map((p) => (p.id === prop.id ? { ...p, status: 'APROBADO' } : p)));
    mostrarToast('Propuesta aprobada: ahora es de uso global para todos');
  };

  const crearNuevaObraCloud = async (enBlanco = true) => {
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
        proyecto: enBlanco ? `NUEVA OBRA #${nuevoCodigo}` : `VIVIENDA DEMO #${nuevoCodigo}`,
        superficie: 110
      },
      customInsumoPrices: {},
      customInsumosExtra: [],
      customRecetasExtra: [],
      recetaOverrides: {},
      itemsPresupuesto: enBlanco ? [] : INITIAL_ITEMS_PRESUPUESTO,
      detalleCalculadora: enBlanco ? {} : INITIAL_DETALLE_CALCULADORA,
      ganttPlan: enBlanco ? {} : INITIAL_GANTT,
      subrubrosPorItem: {},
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
    mostrarToast(`Obra #${nuevoCodigo} creada`);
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
      ['Codigo', 'Rubro', 'Unidad', 'Cantidad', 'PrecioUnitario', 'AvancePct', 'Subtotal'],
      ...itemsPresupuesto.map((it) => {
        const subs = subrubrosPorItem[it.id] || [];
        const base = (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
        const totalSub = subs.reduce((s, r) => s + (Number(r.cantidad) || 0) * (Number(r.precioUnitario) || 0), 0);
        return [
          it.codigo || '',
          `"${String(it.rubro || '').replace(/"/g, '""')}"`,
          it.unidad || '',
          it.cantidad || 0,
          it.precioUnitario || 0,
          it.avancePct || 0,
          base + totalSub
        ];
      })
    ];
    const csv = filas.map((r) => r.join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `presupuesto_${config.codigo || 'obra'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    mostrarToast('CSV exportado');
  };

  const factorRendimientoMO = useMemo(() => {
    const pct = Number(config.rendimientoMoPct);
    if (!Number.isFinite(pct) || pct <= 0) return 1;
    return 100 / pct;
  }, [config.rendimientoMoPct]);

  const factorDesperdicioMat = useMemo(() => {
    const pct = Number(config.desperdicioMatPct) || 0;
    return 1 + pct / 100;
  }, [config.desperdicioMatPct]);

  const resumenExcel = useMemo(() => {
    const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
    const recMap = new Map(recetasEfectivas.map((r) => [r.id, r]));

    let totalHorasMO = 0;
    let totalMateriales = 0;
    let totalManoObra = 0;

    const acumularLinea = (cantidad, precioUnitario, recetaId) => {
      const cant = Number(cantidad) || 0;
      if (cant <= 0) return;
      const rec = recetaId ? recMap.get(recetaId) : null;

      if (rec && Array.isArray(rec.insumos) && rec.insumos.length > 0) {
        const horasRec = (Number(rec.rendimientoHs) || 0) * cant * factorRendimientoMO;
        totalHorasMO += horasRec;

        rec.insumos.forEach((comp) => {
          const ins = insMap.get(comp.insumoId);
          if (!ins) return;
          const esMO =
            normalizarTexto(ins.familia).includes('mano de obra') ||
            normalizarTexto(ins.unidad) === 'hs';
          const cantComp = Number(comp.cantidad) || 0;
          const precio = Number(ins.precioEfectivo ?? ins.precio) || 0;

          if (esMO) {
            totalManoObra += cantComp * cant * precio * factorRendimientoMO;
          } else {
            totalMateriales += cantComp * cant * precio * factorDesperdicioMat;
          }
        });
      } else {
        const horasRec = (Number(rec?.rendimientoHs) || 0) * cant * factorRendimientoMO;
        totalHorasMO += horasRec;
        const monto = cant * (Number(precioUnitario) || 0);
        const moEst = horasRec * (Number(insMap.get('ins-6')?.precioEfectivo) || 14);
        totalManoObra += moEst;
        totalMateriales += Math.max(0, monto * factorDesperdicioMat - moEst);
      }
    };

    itemsPresupuesto.forEach((it) => {
      acumularLinea(it.cantidad, it.precioUnitario, it.recetaId);
      (subrubrosPorItem[it.id] || []).forEach((sr) => {
        acumularLinea(sr.cantidad, sr.precioUnitario, sr.recetaId);
      });
    });

    return {
      totalHorasMO: Number(totalHorasMO.toFixed(1)),
      totalMateriales: Number(totalMateriales.toFixed(2)),
      totalManoObra: Number(totalManoObra.toFixed(2))
    };
  }, [
    itemsPresupuesto,
    subrubrosPorItem,
    insumosEfectivos,
    recetasEfectivas,
    factorRendimientoMO,
    factorDesperdicioMat
  ]);

  const subtotalDirecto = useMemo(
    () =>
      itemsPresupuesto.reduce((acc, it) => {
        const subs = subrubrosPorItem[it.id] || [];
        const base = (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
        const totalSub = subs.reduce((s, r) => s + (Number(r.cantidad) || 0) * (Number(r.precioUnitario) || 0), 0);
        const factorTipo =
          (config.tipoObra || 'CONTRATO') === 'ADMINISTRACION'
            ? factorDesperdicioMat
            : (factorDesperdicioMat + factorRendimientoMO) / 2;
        return acc + (base + totalSub) * factorTipo;
      }, 0),
    [itemsPresupuesto, subrubrosPorItem, config.tipoObra, factorDesperdicioMat, factorRendimientoMO]
  );

  const catalogoSugerenciasSubrubros = useMemo(() => {
    const base = [
      ...recetasEfectivas.map((r) => ({
        id: `rec-${r.id}`,
        codigo: r.codigo,
        nombre: r.rubro,
        unidad: r.unidad || 'm²',
        rendimientoHs: r.rendimientoHs || 0,
        scope: r.scope || 'GLOBAL',
        precioUnitario: recetaOverrides[r.id] ?? 150,
        rubroSugerido: r.rubroPadreCodigo || (r.codigo?.startsWith('SUB-REV') ? 'RUB-03' : r.codigo?.startsWith('SUB-MURO') ? 'RUB-02' : r.codigo)
      })),
      ...insumosEfectivos.map((i) => ({
        id: `ins-${i.id}`,
        codigo: i.codigo,
        nombre: i.nombre,
        unidad: i.unidad || 'u',
        rendimientoHs: 0,
        scope: i.scope || 'GLOBAL',
        precioUnitario: i.precioEfectivo ?? i.precio ?? 25,
        rubroSugerido: i.familia === 'Hormigones' ? 'RUB-01' : i.familia === 'Mampostería' ? 'RUB-02' : 'RUB-03'
      }))
    ];
    const q = normalizarTexto(busquedaSubrubro);
    if (!q) return base.slice(0, 8);
    return base.filter((x) => normalizarTexto(`${x.codigo || ''} ${x.nombre || ''}`).includes(q));
  }, [recetasEfectivas, insumosEfectivos, recetaOverrides, busquedaSubrubro]);

  const cantidadCalculadaMat = useMemo(() => {
    const area = (Number(calcMat.largoM) || 0) * (Number(calcMat.anchoM) || 0);
    const baseQty = calcMat.unidad === 'm³' ? area * (Number(calcMat.espesorM) || 0) : area;
    return Number((baseQty * (1 + (Number(calcMat.desperdicioPct) || 0) / 100)).toFixed(2));
  }, [calcMat]);

  const calcularCantidadRenglon = (renglon, unidad) => {
    const u = normalizarTexto(unidad || 'm²');
    const ancho = Number(renglon.ancho) || 0;
    const largo = Number(renglon.largo) || 0;
    const alto = Number(renglon.alto) || 0;
    const mult = Number(renglon.multiplicador) || 1;

    let base = 0;
    if (u.includes('m3') || u.includes('m³')) {
      base = ancho * largo * alto;
    } else if (u.includes('m2') || u.includes('m²')) {
      base = ancho > 0 && largo > 0 ? ancho * largo : largo > 0 && alto > 0 ? largo * alto : ancho || largo || alto;
    } else if (u.includes('ml') || u.includes('m')) {
      base = largo || ancho || alto;
    } else {
      const dims = [ancho, largo, alto].filter((v) => v > 0);
      base = dims.length ? dims.reduce((a, b) => a * b, 1) : 1;
    }
    return Number((base * mult).toFixed(2));
  };

  const renglonesPorRubro = useMemo(
    () => detalleCalculadora?.renglonesPorRubro || {},
    [detalleCalculadora]
  );

  const obtenerRenglonesRubro = (rubroObj) => {
    if (!rubroObj) return [];
    const existentes = renglonesPorRubro[rubroObj.id];
    if (Array.isArray(existentes) && existentes.length > 0) return existentes;
    return [
      {
        id: 'rng-init',
        referencia: rubroObj.rubro || 'Tramo principal',
        ancho: 1,
        largo: Number(rubroObj.cantidad) || 1,
        alto: 1,
        multiplicador: 1,
        unidad: rubroObj.unidad || 'm²'
      }
    ];
  };

  const agregarRenglonCalculadoraRubro = (rubroObj) => {
    if (!rubroObj) return;
    const actuales = obtenerRenglonesRubro(rubroObj);
    const nuevoRenglon = {
      id: 'rng-' + Date.now(),
      referencia: `Renglón ${actuales.length + 1}`,
      ancho: 0,
      largo: 0,
      alto: 0,
      multiplicador: 1,
      unidad: rubroObj.unidad || 'm²'
    };
    setDetalleCalculadora((prev) => ({
      ...prev,
      renglonesPorRubro: {
        ...(prev.renglonesPorRubro || {}),
        [rubroObj.id]: [...actuales, nuevoRenglon]
      }
    }));
  };

  const actualizarRenglonCalculadoraRubro = (rubroId, renglonId, campo, valor) => {
    const rubroObj = itemsPresupuesto.find((i) => i.id === rubroId);
    const actuales = obtenerRenglonesRubro(rubroObj);
    const next = actuales.map((r) => (r.id === renglonId ? { ...r, [campo]: valor } : r));
    setDetalleCalculadora((prev) => ({
      ...prev,
      renglonesPorRubro: {
        ...(prev.renglonesPorRubro || {}),
        [rubroId]: next
      }
    }));
  };

  const eliminarRenglonCalculadoraRubro = (rubroId, renglonId) => {
    const rubroObj = itemsPresupuesto.find((i) => i.id === rubroId);
    const actuales = obtenerRenglonesRubro(rubroObj);
    const next = actuales.filter((r) => r.id !== renglonId);
    setDetalleCalculadora((prev) => ({
      ...prev,
      renglonesPorRubro: {
        ...(prev.renglonesPorRubro || {}),
        [rubroId]: next
      }
    }));
  };

  const calcularYEnviarRenglonesAlPresupuesto = (rubroObj, cerrarInline = false) => {
    if (!rubroObj) return;
    const actuales = obtenerRenglonesRubro(rubroObj);
    const totalCalculado = actuales.reduce(
      (acc, r) => acc + calcularCantidadRenglon(r, rubroObj.unidad),
      0
    );
    const totalRedondeado = Number(totalCalculado.toFixed(2));

    setDetalleCalculadora((prev) => ({
      ...prev,
      renglonesPorRubro: {
        ...(prev.renglonesPorRubro || {}),
        [rubroObj.id]: actuales
      }
    }));

    setItemsPresupuesto((prev) =>
      prev.map((it) => (it.id === rubroObj.id ? { ...it, cantidad: totalRedondeado } : it))
    );
    if (cerrarInline) setRubroCalcInlineId(null);
    setVistaActiva(0);
    mostrarToast(`Calculado y guardado en ${rubroObj.codigo || 'rubro'}: ${totalRedondeado} ${rubroObj.unidad || 'u'}`);
  };

  const agregarSubrubroDesdeCalculadora = (sugerenciaSeleccionada = null) => {
    let destinoId = rubroDestinoId || itemsPresupuesto[0]?.id;

    if (!destinoId) {
      const nuevoPadreId = 'it-padre-' + Date.now();
      const padreInicial = {
        id: nuevoPadreId,
        codigo: 'RUB-01',
        rubro: 'Rubro Principal (Suma de subrubros)',
        unidad: 'gl',
        cantidad: 0,
        precioUnitario: 0,
        avancePct: 0
      };
      setItemsPresupuesto([padreInicial]);
      destinoId = nuevoPadreId;
      setRubroDestinoId(nuevoPadreId);
    }

    const nombreSub =
      sugerenciaSeleccionada?.nombre ||
      busquedaSubrubro.trim() ||
      'Subrubro calculado de materiales';
    const unidadSub = sugerenciaSeleccionada?.unidad || calcMat.unidad || 'm²';
    const precioSub =
      sugerenciaSeleccionada?.precioUnitario !== undefined
        ? Number(sugerenciaSeleccionada.precioUnitario) || 0
        : Number(calcMat.precioUnitario) || 0;
    const cantSub = cantidadCalculadaMat > 0 ? cantidadCalculadaMat : 1;

    const nuevoSub = {
      id: 'sub-' + Date.now(),
      codigo: sugerenciaSeleccionada?.codigo || 'SUB',
      nombre: nombreSub,
      unidad: unidadSub,
      cantidad: cantSub,
      precioUnitario: precioSub,
      scope: sugerenciaSeleccionada?.scope || 'GLOBAL'
    };

    setSubrubrosPorItem((prev) => ({
      ...prev,
      [destinoId]: [...(prev[destinoId] || []), nuevoSub]
    }));
    mostrarToast('Subrubro agregado debajo del rubro seleccionado');
  };

  const limpiarFormularioPresupuesto = () => {
    setItemsPresupuesto([]);
    setSubrubrosPorItem({});
    setFiltroRubro('');
    setBusquedaSubrubro('');
    setRubroCalcId(null);
    setRubroCalcInlineId(null);
    mostrarToast('Formulario limpiado');
  };

  const gastosGenerales = subtotalDirecto * ((Number(config.gastosGeneralesPct) || 0) / 100);
  const beneficio = (subtotalDirecto + gastosGenerales) * ((Number(config.beneficioPct) || 0) / 100);
  const netoConMargen = subtotalDirecto + gastosGenerales + beneficio;
  const ivaBase =
    (config.tipoObra || 'CONTRATO') === 'ADMINISTRACION'
      ? subtotalDirecto * factorDesperdicioMat
      : netoConMargen;
  const iva = ivaBase * ((Number(config.ivaPct) || 0) / 100);
  const totalFinal = netoConMargen + iva;

  const avanceGlobalPct = useMemo(() => {
    if (!itemsPresupuesto.length || subtotalDirecto <= 0) return 0;
    const ponderado = itemsPresupuesto.reduce((acc, it) => {
      const subs = subrubrosPorItem[it.id] || [];
      const base = (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
      const totalSub = subs.reduce((s, r) => s + (Number(r.cantidad) || 0) * (Number(r.precioUnitario) || 0), 0);
      return acc + (base + totalSub) * ((Number(it.avancePct) || 0) / 100);
    }, 0);
    return Math.round((ponderado / subtotalDirecto) * 100);
  }, [itemsPresupuesto, subrubrosPorItem, subtotalDirecto]);

  const propuestasPendientesCount = useMemo(
    () => proposals.filter((p) => p.status === 'PENDIENTE').length,
    [proposals]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="flex items-center gap-3 text-sm">
          <Cloud className="w-5 h-5 animate-pulse text-blue-400" />
          Cargando entorno de presupuestos...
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
                localStorage.setItem('presu_reg_users_v2', JSON.stringify(next));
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
    { id: 0, label: 'Presupuesto', icon: FileText },
    { id: 1, label: 'Calculadora', icon: Calculator },
    { id: 2, label: 'Insumos', icon: Package },
    { id: 3, label: 'Recetas', icon: Layers },
    { id: 4, label: 'Cronograma Gantt', icon: CalendarRange },
    ...(isAdminSession ? [{ id: 5, label: `Admin${propuestasPendientesCount ? ` (${propuestasPendientesCount})` : ''}`, icon: ShieldCheck }] : [])
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30 print:hidden">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow">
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
                <span className="inline-flex items-center gap-1">
                  {syncState === 'guardando' && <Cloud className="w-3.5 h-3.5 text-amber-400 animate-pulse" />}
                  {syncState === 'sincronizado' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  {syncState === 'error' && <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />}
                  {syncState === 'guardando' ? 'Guardando...' : syncState === 'error' ? 'Error sync' : 'Sincronizado'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setModalMisObrasOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <FolderOpen className="w-4 h-4 text-blue-400" />
              Mis Obras ({userWorks.length})
            </button>
            <button
              onClick={exportarCSV}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-amber-400" />
              CSV
            </button>
            <button
              onClick={() => {
                setPlacaManualIdx(0);
                setModalManualOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              Guía
            </button>
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              Imprimir
            </button>
            <button
              onClick={() => {
                setCurrentAccount(null);
                setIsAdminSession(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              Salir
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
                onClick={() => setVistaActiva(item.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition ${
                  active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {Icon && <Icon className="w-4 h-4" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-6">
        {vistaActiva !== 5 && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="Costo Directo" value={formatMoney(subtotalDirecto, config.moneda)} sub={`${itemsPresupuesto.length} rubros`} />
            <KpiCard label="Neto c/ GG y Beneficio" value={formatMoney(netoConMargen, config.moneda)} sub={`GG ${config.gastosGeneralesPct}% · Ben ${config.beneficioPct}%`} />
            <KpiCard label={`Total Final (IVA ${config.ivaPct}%)`} value={formatMoney(totalFinal, config.moneda)} sub={`${config.superficie || 0} m² declarados`} highlight />
            <KpiCard label="Avance Ponderado" value={`${avanceGlobalPct}%`} sub={`Vigencia ${config.vigenciaDias} días`} />
          </section>
        )}

        {vistaActiva === 0 && (
          <section className="space-y-4">
            <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-300">
                  Datos de Obra e Indicadores Globales (aplican a todos los rubros)
                </span>
                <span className="text-[11px] text-slate-400">
                  Rend. MO: {config.rendimientoMoPct}% (x{factorRendimientoMO.toFixed(2)}) · Desp. Mat: +{config.desperdicioMatPct || 0}% · Tipo: {config.tipoObra || 'CONTRATO'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Cliente</label>
                  <input
                    value={config.comitente || ''}
                    onChange={(e) => setConfig({ ...config, comitente: e.target.value })}
                    placeholder="Nombre del cliente"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Domicilio</label>
                  <input
                    value={config.domicilio || ''}
                    onChange={(e) => setConfig({ ...config, domicilio: e.target.value })}
                    placeholder="Dirección de obra"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Tel</label>
                  <input
                    value={config.telefono || ''}
                    onChange={(e) => setConfig({ ...config, telefono: e.target.value })}
                    placeholder="Teléfono"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Correo</label>
                  <input
                    value={config.correo || ''}
                    onChange={(e) => setConfig({ ...config, correo: e.target.value })}
                    placeholder="correo@cliente.com"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Superficie (m²)</label>
                  <input
                    type="number"
                    value={config.superficie}
                    onChange={(e) => setConfig({ ...config, superficie: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Tipo de Obra</label>
                  <select
                    value={config.tipoObra || 'CONTRATO'}
                    onChange={(e) => setConfig({ ...config, tipoObra: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-2.5 py-2 text-sm"
                  >
                    <option value="ADMINISTRACION">Administración</option>
                    <option value="CONTRATO">Contrato</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">IVA (%)</label>
                  <input
                    type="number"
                    value={config.ivaPct}
                    onChange={(e) => setConfig({ ...config, ivaPct: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Beneficio (%)</label>
                  <input
                    type="number"
                    value={config.beneficioPct}
                    onChange={(e) => setConfig({ ...config, beneficioPct: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Rendimiento MO %</label>
                  <input
                    type="number"
                    value={config.rendimientoMoPct ?? 100}
                    onChange={(e) => setConfig({ ...config, rendimientoMoPct: Number(e.target.value) || 100 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Desperdicio Mat. %</label>
                  <input
                    type="number"
                    value={config.desperdicioMatPct ?? 0}
                    onChange={(e) => setConfig({ ...config, desperdicioMatPct: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Moneda</label>
                  <select
                    value={config.moneda || 'USD'}
                    onChange={(e) => setConfig({ ...config, moneda: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-2.5 py-2 text-sm"
                  >
                    <option value="USD">USD</option>
                    <option value="ARS">ARS</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-bold text-slate-800">Cómputo y Presupuesto Editable</h2>
                  <input
                    value={filtroRubro}
                    onChange={(e) => setFiltroRubro(e.target.value)}
                    placeholder="Buscar rubro o subrubro..."
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-64"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                    Horas MO: <strong>{resumenExcel.totalHorasMO} hs</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold">
                    Materiales: <strong>{formatMoney(resumenExcel.totalMateriales, config.moneda)}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 font-semibold">
                    Mano de Obra: <strong>{formatMoney(resumenExcel.totalManoObra, config.moneda)}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalNuevoSubrubroOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Sub-rubro nuevo / privado
                  </button>
                  <button
                    type="button"
                    onClick={limpiarFormularioPresupuesto}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Limpiar formulario
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b">
                    <tr>
                      <th className="text-left px-4 py-3">Rubro Principal / Subrubros</th>
                      <th className="text-center px-3 py-3 w-24">Unidad</th>
                      <th className="text-right px-3 py-3 w-28">Cantidad</th>
                      <th className="text-right px-3 py-3 w-32">Precio Unit.</th>
                      <th className="text-right px-3 py-3 w-28">Avance %</th>
                      <th className="text-right px-4 py-3 w-36">Subtotal</th>
                      <th className="w-24 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {itemsPresupuesto
                      .filter((it) => {
                        const q = normalizarTexto(filtroRubro);
                        if (!q) return true;
                        const matchPadre = normalizarTexto(`${it.codigo || ''} ${it.rubro || ''}`).includes(q);
                        const matchSub = (subrubrosPorItem[it.id] || []).some((sr) =>
                          normalizarTexto(`${sr.codigo || ''} ${sr.nombre || ''}`).includes(q)
                        );
                        return matchPadre || matchSub;
                      })
                      .map((item) => {
                        const subs = subrubrosPorItem[item.id] || [];
                        const subBase = (Number(item.cantidad) || 0) * (Number(item.precioUnitario) || 0);
                        const subHijos = subs.reduce(
                          (s, r) => s + (Number(r.cantidad) || 0) * (Number(r.precioUnitario) || 0),
                          0
                        );
                        const sub = subBase + subHijos;
                        return (
                          <React.Fragment key={item.id}>
                            <tr className="hover:bg-slate-50/70 bg-slate-50/40">
                              <td className="px-4 py-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                                    {item.codigo || 'RUB'}
                                  </span>
                                  <input
                                    value={item.rubro}
                                    onChange={(e) =>
                                      setItemsPresupuesto((prev) =>
                                        prev.map((x) => (x.id === item.id ? { ...x, rubro: e.target.value } : x))
                                      )
                                    }
                                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold"
                                  />
                                </div>
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  value={item.unidad}
                                  onChange={(e) =>
                                    setItemsPresupuesto((prev) =>
                                      prev.map((x) => (x.id === item.id ? { ...x, unidad: e.target.value } : x))
                                    )
                                  }
                                  className="w-full text-center rounded-lg border border-slate-200 bg-white px-2 py-1.5"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  value={item.cantidad}
                                  onChange={(e) =>
                                    setItemsPresupuesto((prev) =>
                                      prev.map((x) =>
                                        x.id === item.id ? { ...x, cantidad: Number(e.target.value) || 0 } : x
                                      )
                                    )
                                  }
                                  className="w-full text-right rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  value={item.precioUnitario}
                                  onChange={(e) =>
                                    setItemsPresupuesto((prev) =>
                                      prev.map((x) =>
                                        x.id === item.id ? { ...x, precioUnitario: Number(e.target.value) || 0 } : x
                                      )
                                    )
                                  }
                                  className="w-full text-right rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={item.avancePct || 0}
                                  onChange={(e) =>
                                    setItemsPresupuesto((prev) =>
                                      prev.map((x) =>
                                        x.id === item.id
                                          ? { ...x, avancePct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }
                                          : x
                                      )
                                    )
                                  }
                                  className="w-full text-right rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                                />
                              </td>
                              <td className="px-4 py-2 text-right font-bold text-slate-900">
                                {formatMoney(sub, config.moneda)}
                                {subHijos > 0 && (
                                  <div className="text-[10px] font-normal text-blue-600">
                                    incl. subrubros {formatMoney(subHijos, config.moneda)}
                                  </div>
                                )}
                              </td>
                              <td className="px-2 py-2 text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRubroDestinoId(item.id);
                                    setRubroCalcInlineId((prev) => (prev === item.id ? null : item.id));
                                  }}
                                  className={`p-1.5 rounded-lg ${
                                    rubroCalcInlineId === item.id
                                      ? 'text-emerald-700 bg-emerald-50'
                                      : 'text-slate-400 hover:text-emerald-600'
                                  }`}
                                  title="Calculadora de metrajes del rubro"
                                >
                                  <Calculator className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setItemsPresupuesto((prev) => {
                                      const idx = prev.findIndex((x) => x.id === item.id);
                                      const copia = { ...item, id: 'it-' + Date.now(), rubro: `${item.rubro} (copia)` };
                                      const next = [...prev];
                                      next.splice(idx + 1, 0, copia);
                                      return next;
                                    })
                                  }
                                  className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg"
                                  title="Duplicar rubro"
                                >
                                  <Copy className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setItemsPresupuesto((prev) => prev.filter((x) => x.id !== item.id))}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                                  title="Eliminar rubro"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                            {rubroCalcInlineId === item.id && (
                              <tr className="bg-emerald-50/50 border-b border-emerald-200">
                                <td colSpan={7} className="px-4 py-3 space-y-2.5">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-emerald-900">
                                      Calculadora de metrajes — {item.codigo} {item.rubro} (Unidad: {item.unidad || 'm²'})
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setRubroCalcInlineId(null)}
                                      className="text-slate-500 hover:text-slate-800 font-semibold"
                                    >
                                      Ocultar
                                    </button>
                                  </div>
                                  {(() => {
                                    const u = item.unidad || 'm²';
                                    const uNorm = normalizarTexto(u);
                                    const esM3 = uNorm.includes('m3') || uNorm.includes('m³');
                                    const esM2 = uNorm.includes('m2') || uNorm.includes('m²');
                                    const renglones = obtenerRenglonesRubro(item);
                                    const sumaR = renglones.reduce(
                                      (acc, r) => acc + calcularCantidadRenglon(r, u),
                                      0
                                    );

                                    return (
                                      <div className="space-y-2">
                                        {renglones.map((rng) => {
                                          const cantR = calcularCantidadRenglon(rng, u);
                                          return (
                                            <div key={rng.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                                              <input
                                                value={rng.referencia || ''}
                                                onChange={(e) =>
                                                  actualizarRenglonCalculadoraRubro(item.id, rng.id, 'referencia', e.target.value)
                                                }
                                                placeholder="Referencia"
                                                className="col-span-3 rounded border bg-white px-2 py-1.5"
                                              />
                                              <input
                                                value={u}
                                                readOnly
                                                className="col-span-1 rounded border bg-slate-100 text-center py-1.5 font-semibold text-slate-600"
                                              />
                                              {(esM3 || esM2) && (
                                                <input
                                                  type="number"
                                                  step="0.01"
                                                  value={rng.ancho ?? 0}
                                                  onChange={(e) =>
                                                    actualizarRenglonCalculadoraRubro(
                                                      item.id,
                                                      rng.id,
                                                      'ancho',
                                                      Number(e.target.value) || 0
                                                    )
                                                  }
                                                  placeholder="Ancho"
                                                  className="col-span-2 rounded border bg-white px-2 py-1.5 text-right"
                                                />
                                              )}
                                              <input
                                                type="number"
                                                step="0.01"
                                                value={rng.largo ?? 0}
                                                onChange={(e) =>
                                                  actualizarRenglonCalculadoraRubro(
                                                    item.id,
                                                    rng.id,
                                                    'largo',
                                                    Number(e.target.value) || 0
                                                  )
                                                }
                                                placeholder="Largo"
                                                className="col-span-2 rounded border bg-white px-2 py-1.5 text-right"
                                              />
                                              {esM3 && (
                                                <input
                                                  type="number"
                                                  step="0.01"
                                                  value={rng.alto ?? 0}
                                                  onChange={(e) =>
                                                    actualizarRenglonCalculadoraRubro(
                                                      item.id,
                                                      rng.id,
                                                      'alto',
                                                      Number(e.target.value) || 0
                                                    )
                                                  }
                                                  placeholder="Alto"
                                                  className="col-span-1 rounded border bg-white px-2 py-1.5 text-right"
                                                />
                                              )}
                                              <div className="col-span-2 rounded border bg-white px-2 py-1.5 text-right font-bold text-slate-900">
                                                {cantR.toFixed(2)} {u}
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => eliminarRenglonCalculadoraRubro(item.id, rng.id)}
                                                className="col-span-1 text-rose-600 hover:text-rose-800 justify-self-center"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          );
                                        })}
                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                                          <span className="font-semibold text-slate-700">
                                            Total renglones: <strong>{sumaR.toFixed(2)} {u}</strong>
                                          </span>
                                          <div className="flex items-center gap-2">
                                            <button
                                              type="button"
                                              onClick={() => agregarRenglonCalculadoraRubro(item)}
                                              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-semibold"
                                            >
                                              + Agregar
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => calcularYEnviarRenglonesAlPresupuesto(item, true)}
                                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                                            >
                                              Calcular
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })()}
                                </td>
                              </tr>
                            )}
                            <tr className="bg-white">
                              <td colSpan={7} className="px-6 py-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 mb-1.5">
                                  <span className="font-semibold">
                                    Subrubros de {item.codigo || 'Rubro'} ({subs.length}) · Suma subrubros:{' '}
                                    <strong className="text-slate-900">{formatMoney(subHijos, config.moneda)}</strong>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRubroDestinoId(item.id);
                                      setSubrubrosPorItem((prev) => ({
                                        ...prev,
                                        [item.id]: [
                                          ...(prev[item.id] || []),
                                          { id: 'sub-' + Date.now(), codigo: 'SUB', nombre: 'Nuevo subrubro', unidad: 'm²', cantidad: 1, precioUnitario: 50 }
                                        ]
                                      }));
                                    }}
                                    className="text-blue-600 hover:underline font-semibold"
                                  >
                                    + Subrubro aquí
                                  </button>
                                </div>
                                {subs.map((sr) => (
                                  <div key={sr.id} className="grid grid-cols-12 gap-2 items-center py-1 text-xs">
                                    <div className="col-span-6 flex items-center gap-1.5">
                                      <input
                                        value={sr.nombre}
                                        onChange={(e) =>
                                          setSubrubrosPorItem((prev) => ({
                                            ...prev,
                                            [item.id]: (prev[item.id] || []).map((r) =>
                                              r.id === sr.id ? { ...r, nombre: e.target.value } : r
                                            )
                                          }))
                                        }
                                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1"
                                      />
                                      {sr.scope === 'PRIVATE' && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold shrink-0">
                                          Privado
                                        </span>
                                      )}
                                    </div>
                                    <input
                                      type="number"
                                      value={sr.cantidad}
                                      onChange={(e) =>
                                        setSubrubrosPorItem((prev) => ({
                                          ...prev,
                                          [item.id]: (prev[item.id] || []).map((r) =>
                                            r.id === sr.id ? { ...r, cantidad: Number(e.target.value) || 0 } : r
                                          )
                                        }))
                                      }
                                      className="col-span-2 text-right rounded border border-slate-200 bg-slate-50 px-2 py-1"
                                    />
                                    <input
                                      type="number"
                                      value={sr.precioUnitario}
                                      onChange={(e) =>
                                        setSubrubrosPorItem((prev) => ({
                                          ...prev,
                                          [item.id]: (prev[item.id] || []).map((r) =>
                                            r.id === sr.id ? { ...r, precioUnitario: Number(e.target.value) || 0 } : r
                                          )
                                        }))
                                      }
                                      className="col-span-3 text-right rounded border border-slate-200 bg-slate-50 px-2 py-1"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSubrubrosPorItem((prev) => ({
                                          ...prev,
                                          [item.id]: (prev[item.id] || []).filter((r) => r.id !== sr.id)
                                        }))
                                      }
                                      className="col-span-1 text-rose-500 hover:text-rose-700 justify-self-center"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </td>
                            </tr>
                          </React.Fragment>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-4 bg-slate-50 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                    <select
                      value={rubroDestinoId || itemsPresupuesto[0]?.id || ''}
                      onChange={(e) => setRubroDestinoId(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
                    >
                      {itemsPresupuesto.map((it) => (
                        <option key={it.id} value={it.id}>
                          Rubro destino: {it.codigo} — {it.rubro}
                        </option>
                      ))}
                    </select>
                    <div className="relative flex-1 min-w-[220px]">
                      <input
                        value={busquedaSubrubro}
                        onChange={(e) => setBusquedaSubrubro(e.target.value)}
                        placeholder="Buscador con filtro inteligente (ej: muro, revoque, cemento)..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => agregarSubrubroDesdeCalculadora(null)}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    + Agregar subrubro
                  </button>
                </div>

                {busquedaSubrubro.trim().length > 0 && (
                  <div className="bg-white rounded-xl border border-slate-200 p-2 space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500 px-2">
                      Coincidencias inteligentes ({catalogoSugerenciasSubrubros.length}) — clic para ubicar debajo del rubro correspondiente:
                    </div>
                    {catalogoSugerenciasSubrubros.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-slate-400 flex items-center justify-between">
                        <span>Sin coincidencias para "{busquedaSubrubro}".</span>
                        <button
                          type="button"
                          onClick={() => {
                            setNuevoSubForm((p) => ({ ...p, nombre: busquedaSubrubro }));
                            setModalNuevoSubrubroOpen(true);
                          }}
                          className="text-indigo-600 font-semibold hover:underline"
                        >
                          Crear sub-rubro privado con este nombre
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto">
                        {catalogoSugerenciasSubrubros.map((sug) => (
                          <button
                            key={sug.id}
                            type="button"
                            onClick={() => {
                              const matchPadre = itemsPresupuesto.find((it) => it.codigo === sug.rubroSugerido);
                              if (matchPadre) setRubroDestinoId(matchPadre.id);
                              setCalcMat((prev) => ({
                                ...prev,
                                unidad: sug.unidad || prev.unidad,
                                precioUnitario: sug.precioUnitario || prev.precioUnitario
                              }));
                              agregarSubrubroDesdeCalculadora(sug);
                            }}
                            className="text-left px-3 py-2 rounded-lg hover:bg-blue-50 border border-slate-100 flex items-center justify-between text-xs"
                          >
                            <span className="font-medium text-slate-800 truncate">
                              <strong className="text-blue-600 mr-1.5">{sug.codigo}</strong>
                              {sug.nombre}
                            </span>
                            <span className="text-slate-500 ml-2 shrink-0">
                              {formatMoney(sug.precioUnitario, config.moneda)}/{sug.unidad}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="bg-white rounded-xl border border-slate-200 p-3 grid grid-cols-2 sm:grid-cols-6 gap-2 items-end text-xs">
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Largo (m)</label>
                    <input
                      type="number"
                      value={calcMat.largoM}
                      onChange={(e) => setCalcMat((p) => ({ ...p, largoM: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Ancho (m)</label>
                    <input
                      type="number"
                      value={calcMat.anchoM}
                      onChange={(e) => setCalcMat((p) => ({ ...p, anchoM: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Espesor (m)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={calcMat.espesorM}
                      onChange={(e) => setCalcMat((p) => ({ ...p, espesorM: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Desperdicio %</label>
                    <input
                      type="number"
                      value={calcMat.desperdicioPct}
                      onChange={(e) => setCalcMat((p) => ({ ...p, desperdicioPct: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Precio Unit.</label>
                    <input
                      type="number"
                      value={calcMat.precioUnitario}
                      onChange={(e) => setCalcMat((p) => ({ ...p, precioUnitario: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => agregarSubrubroDesdeCalculadora(null)}
                    className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    Agregar a presupuesto ({cantidadCalculadaMat} {calcMat.unidad})
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {vistaActiva === 1 && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            {(() => {
              const rubroObjetivo =
                itemsPresupuesto.find((i) => i.id === rubroCalcId) || itemsPresupuesto[0] || null;
              const unidadObjetivo = rubroObjetivo?.unidad || 'm²';
              const renglones = rubroObjetivo ? obtenerRenglonesRubro(rubroObjetivo) : [];
              const sumaRenglones = renglones.reduce(
                (acc, r) => acc + calcularCantidadRenglon(r, unidadObjetivo),
                0
              );

              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-800">
                        Calculadora por Rubro — {rubroObjetivo ? `${rubroObjetivo.codigo || ''} ${rubroObjetivo.rubro}` : 'Sin rubro'}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Unidad automática: <strong className="text-blue-600">{unidadObjetivo}</strong> · Los renglones quedan guardados en la obra.
                      </p>
                    </div>
                    {itemsPresupuesto.length > 0 && (
                      <select
                        value={rubroObjetivo?.id || ''}
                        onChange={(e) => setRubroCalcId(e.target.value)}
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"
                      >
                        {itemsPresupuesto.map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.codigo} — {it.rubro} ({it.unidad})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {!rubroObjetivo ? (
                    <div className="text-sm text-slate-500 bg-slate-50 rounded-xl p-4 border">
                      Agregá al menos un rubro en la pestaña Presupuesto para calcular sus renglones.
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto border rounded-xl">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                            <tr>
                              <th className="text-left px-3 py-2.5">Referencia</th>
                              <th className="text-center px-2 py-2.5 w-20">Unidad</th>
                              <th className="text-right px-2 py-2.5 w-24">Ancho</th>
                              <th className="text-right px-2 py-2.5 w-24">Largo</th>
                              <th className="text-right px-2 py-2.5 w-24">Alto</th>
                              <th className="text-right px-2 py-2.5 w-28">Cantidad</th>
                              <th className="text-center px-2 py-2.5 w-14"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {renglones.map((rng) => {
                              const cantRng = calcularCantidadRenglon(rng, unidadObjetivo);
                              return (
                                <tr key={rng.id} className="bg-white">
                                  <td className="px-3 py-2">
                                    <input
                                      value={rng.referencia || ''}
                                      onChange={(e) =>
                                        actualizarRenglonCalculadoraRubro(
                                          rubroObjetivo.id,
                                          rng.id,
                                          'referencia',
                                          e.target.value
                                        )
                                      }
                                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                                    />
                                  </td>
                                  <td className="px-2 py-2 text-center font-semibold text-slate-600">
                                    {unidadObjetivo}
                                  </td>
                                  <td className="px-2 py-2">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={rng.ancho ?? 0}
                                      onChange={(e) =>
                                        actualizarRenglonCalculadoraRubro(
                                          rubroObjetivo.id,
                                          rng.id,
                                          'ancho',
                                          Number(e.target.value) || 0
                                        )
                                      }
                                      className="w-full text-right rounded-lg border border-slate-200 px-2 py-1.5"
                                    />
                                  </td>
                                  <td className="px-2 py-2">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={rng.largo ?? 0}
                                      onChange={(e) =>
                                        actualizarRenglonCalculadoraRubro(
                                          rubroObjetivo.id,
                                          rng.id,
                                          'largo',
                                          Number(e.target.value) || 0
                                        )
                                      }
                                      className="w-full text-right rounded-lg border border-slate-200 px-2 py-1.5"
                                    />
                                  </td>
                                  <td className="px-2 py-2">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={rng.alto ?? 0}
                                      onChange={(e) =>
                                        actualizarRenglonCalculadoraRubro(
                                          rubroObjetivo.id,
                                          rng.id,
                                          'alto',
                                          Number(e.target.value) || 0
                                        )
                                      }
                                      className="w-full text-right rounded-lg border border-slate-200 px-2 py-1.5"
                                    />
                                  </td>
                                  <td className="px-2 py-2 text-right font-bold text-slate-900">
                                    {cantRng.toFixed(2)} {unidadObjetivo}
                                  </td>
                                  <td className="px-2 py-2 text-center">
                                    <button
                                      type="button"
                                      onClick={() => eliminarRenglonCalculadoraRubro(rubroObjetivo.id, rng.id)}
                                      className="p-1 text-rose-500 hover:text-rose-700"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 rounded-xl p-4 border border-slate-200">
                        <div className="text-sm text-slate-700">
                          Suma de renglones: <strong>{sumaRenglones.toFixed(2)} {unidadObjetivo}</strong>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => agregarRenglonCalculadoraRubro(rubroObjetivo)}
                            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Plus className="w-4 h-4" />
                            Agregar renglón
                          </button>
                          <button
                            type="button"
                            onClick={() => calcularYEnviarRenglonesAlPresupuesto(rubroObjetivo)}
                            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                          >
                            Calcular y aplicar al presupuesto
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </>
              );
            })()}
          </section>
        )}

        {vistaActiva === 2 && (
          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <h2 className="font-bold text-slate-800">Catálogo de Insumos y Precios</h2>
              <button
                type="button"
                onClick={() => {
                  const nuevo = {
                    id: 'ins-extra-' + Date.now(),
                    codigo: `MAT-${insumosEfectivos.length + 1}`,
                    familia: 'Varios',
                    nombre: 'Nuevo insumo privado de obra',
                    unidad: 'u',
                    precio: 25,
                    vigenciaDias: 60,
                    actualizado: HOY_ISO,
                    scope: 'PRIVATE',
                    ownerId: currentAccount?.id
                  };
                  setCustomInsumosExtra((prev) => [...prev, nuevo]);
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Nuevo Insumo Privado
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                  <tr>
                    <th className="text-left px-4 py-3">Insumo</th>
                    <th className="text-left px-3 py-3">Familia</th>
                    <th className="text-center px-3 py-3">Alcance</th>
                    <th className="text-center px-3 py-3">Unidad</th>
                    <th className="text-right px-4 py-3">Precio (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {insumosEfectivos.map((ins) => (
                    <tr key={ins.id}>
                      <td className="px-4 py-2 font-medium">{ins.nombre}</td>
                      <td className="px-3 py-2 text-slate-500">{ins.familia}</td>
                      <td className="px-3 py-2 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            ins.scope === 'PRIVATE' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {ins.scope === 'PRIVATE' ? 'Privado' : 'Global'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center">{ins.unidad}</td>
                      <td className="px-4 py-2 text-right">
                        <input
                          type="number"
                          step="0.1"
                          value={ins.precioEfectivo}
                          onChange={(e) =>
                            setCustomInsumoPrices((prev) => ({
                              ...prev,
                              [ins.id]: Number(e.target.value) || 0
                            }))
                          }
                          className="w-28 text-right rounded-lg border border-slate-200 px-2.5 py-1"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {vistaActiva === 3 && (
          <section className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[260px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  value={filtroRecetasCliente}
                  onChange={(e) => setFiltroRecetasCliente(e.target.value)}
                  placeholder="Buscar tarea / rubro en recetas (ej: muro, platea, revoque)..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <span className="text-xs text-slate-500">
                Clic en <strong>Editar componentes</strong> para ver, modificar y guardar insumos/rendimientos.
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recetasEfectivas
                .filter((rec) => {
                  const q = normalizarTexto(filtroRecetasCliente);
                  if (!q) return true;
                  return normalizarTexto(`${rec.codigo || ''} ${rec.rubro || ''}`).includes(q);
                })
                .map((rec) => {
                  const estaEditando = recetaClienteEditId === rec.id && recetaClienteDraft;
                  const baseRec = estaEditando ? recetaClienteDraft : rec;
                  const costoCalc = (baseRec.insumos || []).reduce((acc, line) => {
                    const ins = insumosEfectivos.find((i) => i.id === line.insumoId);
                    return acc + (ins ? ins.precioEfectivo * (Number(line.cantidad) || 0) : 0);
                  }, 0);
                  const precioFinal = recetaOverrides[rec.id] ?? Math.max(120, Math.round(costoCalc * 1.35));

                  return (
                    <div
                      key={rec.id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-blue-600">{rec.codigo}</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (estaEditando) {
                                setRecetaClienteEditId(null);
                                setRecetaClienteDraft(null);
                              } else {
                                setRecetaClienteEditId(rec.id);
                                setRecetaClienteDraft({
                                  ...rec,
                                  insumos: [...(rec.insumos || [])]
                                });
                              }
                            }}
                            className="text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            {estaEditando ? 'Cerrar editor' : 'Editar componentes'}
                          </button>
                        </div>
                        <h3 className="font-bold text-slate-800">{rec.rubro}</h3>
                        <p className="text-xs text-slate-500">
                          Costo insumos calculado: <strong>{formatMoney(costoCalc, config.moneda)}</strong> / {baseRec.unidad}
                          {baseRec.rendimientoHs ? ` · Rend: ${baseRec.rendimientoHs} hs/${baseRec.unidad}` : ''}
                        </p>

                        {estaEditando && (
                          <div className="border rounded-xl p-3 bg-slate-50 space-y-2 text-xs">
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                value={recetaClienteDraft.unidad || 'm²'}
                                onChange={(e) =>
                                  setRecetaClienteDraft((p) => ({ ...p, unidad: e.target.value }))
                                }
                                className="border rounded px-2 py-1 bg-white"
                              />
                              <input
                                type="number"
                                step="0.1"
                                value={recetaClienteDraft.rendimientoHs || 0}
                                onChange={(e) =>
                                  setRecetaClienteDraft((p) => ({
                                    ...p,
                                    rendimientoHs: Number(e.target.value) || 0
                                  }))
                                }
                                className="border rounded px-2 py-1 bg-white"
                              />
                            </div>

                            {(recetaClienteDraft.insumos || []).map((linea, idxLinea) => (
                              <div key={idxLinea} className="grid grid-cols-12 gap-1.5 items-center">
                                <select
                                  value={linea.insumoId}
                                  onChange={(e) =>
                                    setRecetaClienteDraft((p) => {
                                      const next = [...(p.insumos || [])];
                                      next[idxLinea] = { ...next[idxLinea], insumoId: e.target.value };
                                      return { ...p, insumos: next };
                                    })
                                  }
                                  className="col-span-7 border rounded px-1.5 py-1 bg-white"
                                >
                                  {insumosEfectivos.map((ins) => (
                                    <option key={ins.id} value={ins.id}>
                                      {ins.nombre}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="number"
                                  step="0.01"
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
                                  className="col-span-3 border rounded px-1.5 py-1 bg-white text-right"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRecetaClienteDraft((p) => ({
                                      ...p,
                                      insumos: (p.insumos || []).filter((_, i) => i !== idxLinea)
                                    }))
                                  }
                                  className="col-span-2 text-rose-600 text-center"
                                >
                                  ×
                                </button>
                              </div>
                            ))}

                            <div className="flex items-center justify-between pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setRecetaClienteDraft((p) => ({
                                    ...p,
                                    insumos: [
                                      ...(p.insumos || []),
                                      { insumoId: insumosEfectivos[0]?.id || 'ins-1', cantidad: 1 }
                                    ]
                                  }))
                                }
                                className="text-blue-600 font-semibold"
                              >
                                + Componente
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const editada = {
                                    ...recetaClienteDraft,
                                    scope: isAdminSession ? 'GLOBAL' : 'PRIVATE',
                                    ownerId: currentAccount?.id,
                                    ownerEmail: currentAccount?.email,
                                    status: isAdminSession ? 'APROBADO' : 'PENDIENTE'
                                  };
                                  setCustomRecetasExtra((prev) => {
                                    const existe = prev.some((x) => x.id === editada.id);
                                    return existe
                                      ? prev.map((x) => (x.id === editada.id ? editada : x))
                                      : [...prev, editada];
                                  });
                                  if (!isAdminSession) {
                                    await registrarPropuestaEnNube({
                                      id: 'prop-edit-' + Date.now(),
                                      status: 'PENDIENTE',
                                      ownerId: currentAccount?.id || 'anon',
                                      ownerEmail: currentAccount?.email || '',
                                      ownerNombre: currentAccount?.nombre || 'Cliente',
                                      createdAt: new Date().toISOString(),
                                      receta: editada,
                                      insumoPrivado: null
                                    });
                                  }
                                  setRecetaClienteEditId(null);
                                  setRecetaClienteDraft(null);
                                  mostrarToast(
                                    isAdminSession
                                      ? 'Receta guardada'
                                      : 'Cambios guardados en tu obra y enviados a aprobación Admin'
                                  );
                                }}
                                className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                              >
                                Guardar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs text-slate-500">Precio unitario aplicado</label>
                        <input
                          type="number"
                          value={precioFinal}
                          onChange={(e) =>
                            setRecetaOverrides((prev) => ({ ...prev, [rec.id]: Number(e.target.value) || 0 }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const nuevoId = 'it-' + Date.now();
                            const cantidadInicial = Number(config.superficie) || 100;
                            setItemsPresupuesto((prev) => [
                              ...prev,
                              {
                                id: nuevoId,
                                recetaId: rec.id,
                                codigo: rec.codigo,
                                rubro: rec.rubro,
                                unidad: baseRec.unidad || 'm²',
                                cantidad: cantidadInicial,
                                precioUnitario: precioFinal,
                                avancePct: 0
                              }
                            ]);
                            setVistaActiva(0);
                            mostrarToast('Receta agregada al presupuesto');
                          }}
                          className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                        >
                          Enviar al Presupuesto
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </section>
        )}

        {vistaActiva === 4 && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-800">Cronograma Gantt de Obra (12 Semanas)</h2>
            <div className="space-y-3">
              {itemsPresupuesto.map((item) => {
                const plan = ganttPlan[item.id] || { inicio: 1, duracion: 3 };
                return (
                  <div key={item.id} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center border-b pb-3">
                    <div className="md:col-span-4 text-sm font-medium text-slate-800">{item.rubro}</div>
                    <div className="md:col-span-2 flex items-center gap-2 text-xs">
                      <label>Inicio</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={plan.inicio}
                        onChange={(e) =>
                          setGanttPlan((prev) => ({
                            ...prev,
                            [item.id]: { ...plan, inicio: Math.min(12, Math.max(1, Number(e.target.value) || 1)) }
                          }))
                        }
                        className="w-16 rounded border px-2 py-1"
                      />
                    </div>
                    <div className="md:col-span-2 flex items-center gap-2 text-xs">
                      <label>Sem.</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={plan.duracion}
                        onChange={(e) =>
                          setGanttPlan((prev) => ({
                            ...prev,
                            [item.id]: { ...plan, duracion: Math.min(12, Math.max(1, Number(e.target.value) || 1)) }
                          }))
                        }
                        className="w-16 rounded border px-2 py-1"
                      />
                    </div>
                    <div className="md:col-span-4 grid grid-cols-12 gap-1">
                      {Array.from({ length: 12 }).map((_, idx) => {
                        const sem = idx + 1;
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
          </section>
        )}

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
              mostrarToast('Se mantiene privado: solo lo ve el cliente');
            }}
            onDeleteProposalGlobal={async (prop) => {
              const nextInsumos = (masterCatalog.insumos || []).filter(
                (i) => i.id !== prop.insumoPrivado?.id
              );
              const nextRecetas = (masterCatalog.recetas || []).filter(
                (r) => r.id !== prop.receta?.id
              );
              const nuevoCatalogo = { insumos: nextInsumos, recetas: nextRecetas };
              setMasterCatalog(nuevoCatalogo);
              if (db) {
                await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1'), {
                  ...nuevoCatalogo,
                  updatedAt: new Date().toISOString()
                });
                await deleteDoc(
                  doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', prop.id)
                );
              } else {
                localStorage.setItem('presu_master_catalog_v2', JSON.stringify(nuevoCatalogo));
              }
              setProposals((prev) => prev.filter((p) => p.id !== prop.id));
              mostrarToast('Eliminado de la base de datos para todos', 'warn');
            }}
            onUpdateSystemSettings={async (parcial) => {
              const nuevo = { ...systemSettings, ...parcial, updatedAt: HOY_ISO };
              setSystemSettings(nuevo);
              if (db) {
                const ref = doc(db, 'artifacts', appId, 'public', 'data', 'system_config', 'global');
                await setDoc(ref, nuevo, { merge: true });
              } else {
                localStorage.setItem('presu_sys_settings_v2', JSON.stringify(nuevo));
              }
              mostrarToast('Configuración global actualizada');
            }}
            onSaveMasterCatalog={async (nuevoCatalogo) => {
              setMasterCatalog(nuevoCatalogo);
              if (db) {
                const ref = doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1');
                await setDoc(ref, { ...nuevoCatalogo, updatedAt: new Date().toISOString() });
              } else {
                localStorage.setItem('presu_master_catalog_v2', JSON.stringify(nuevoCatalogo));
              }
              mostrarToast('Catálogo maestro guardado en la nube');
            }}
          />
        )}
      </main>

      {modalNuevoSubrubroOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={guardarSubrubroPrivadoYEnviarAprobacion}
            className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Nuevo Sub-rubro e Insumo Privado</h3>
                <p className="text-xs text-slate-500">
                  Queda disponible para tu obra al instante y pasa a aprobación del Administrador para hacerlo global.
                </p>
              </div>
              <button type="button" onClick={() => setModalNuevoSubrubroOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="font-semibold text-slate-600">Rubro Padre</label>
                <select
                  value={nuevoSubForm.rubroPadreCodigo}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, rubroPadreCodigo: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-2.5 py-2 bg-white"
                >
                  <option value="RUB-01">RUB-01 · Platea</option>
                  <option value="RUB-02">RUB-02 · Mampostería</option>
                  <option value="RUB-03">RUB-03 · Terminaciones</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-600">Código</label>
                <input
                  value={nuevoSubForm.codigo}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, codigo: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-2.5 py-2"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600">Unidad</label>
                <input
                  value={nuevoSubForm.unidad}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, unidad: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-2.5 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="sm:col-span-3">
                <label className="font-semibold text-slate-600">Nombre del Sub-rubro</label>
                <input
                  required
                  value={nuevoSubForm.nombre}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, nombre: e.target.value }))}
                  placeholder="Ej: Tabique placa yeso acústico"
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600">Rend. (hs/u)</label>
                <input
                  type="number"
                  step="0.1"
                  value={nuevoSubForm.rendimientoHs}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, rendimientoHs: Number(e.target.value) || 0 }))}
                  className="mt-1 w-full rounded-lg border px-2.5 py-2"
                />
              </div>
            </div>

            <div className="border rounded-xl p-3 bg-slate-50 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">Insumo asociado</span>
                <label className="inline-flex items-center gap-1.5 text-indigo-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={nuevoSubForm.crearInsumoPrivado}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, crearInsumoPrivado: e.target.checked }))}
                  />
                  El insumo no existe (crear privado)
                </label>
              </div>

              {!nuevoSubForm.crearInsumoPrivado ? (
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={nuevoSubForm.insumoExistenteId}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, insumoExistenteId: e.target.value }))}
                    className="col-span-2 rounded-lg border px-2.5 py-2 bg-white"
                  >
                    {insumosEfectivos.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.nombre} ({i.unidad})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    value={nuevoSubForm.cantidadInsumo}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, cantidadInsumo: Number(e.target.value) || 0 }))}
                    placeholder="Cant."
                    className="rounded-lg border px-2.5 py-2 bg-white"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    required
                    value={nuevoSubForm.insumoPrivadoNombre}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, insumoPrivadoNombre: e.target.value }))}
                    placeholder="Nombre insumo"
                    className="sm:col-span-2 rounded-lg border px-2.5 py-2 bg-white"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={nuevoSubForm.insumoPrivadoPrecio}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, insumoPrivadoPrecio: Number(e.target.value) || 0 }))}
                    placeholder="Precio USD"
                    className="rounded-lg border px-2.5 py-2 bg-white"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={nuevoSubForm.cantidadInsumo}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, cantidadInsumo: Number(e.target.value) || 0 }))}
                    placeholder="Rend. insumo"
                    className="rounded-lg border px-2.5 py-2 bg-white"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalNuevoSubrubroOpen(false)}
                className="px-4 py-2 rounded-xl border text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                Guardar y Enviar a Aprobación
              </button>
            </div>
          </form>
        </div>
      )}

      {modalMisObrasOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Mis Obras en la Nube</h3>
              <button onClick={() => setModalMisObrasOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => crearNuevaObraCloud(true)}
                className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Nueva Obra en Blanco
              </button>
              <button
                onClick={() => crearNuevaObraCloud(false)}
                className="px-3 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Nueva con Plantilla Demo
              </button>
            </div>
            <div className="divide-y max-h-80 overflow-y-auto border rounded-xl">
              {userWorks.map((w) => (
                <div key={w.id} className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{w.config?.proyecto || 'Obra'}</div>
                    <div className="text-xs text-slate-500">
                      #{w.config?.codigo} · {w.itemsPresupuesto?.length || 0} rubros
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        cargarObraEnMemoria(w);
                        setModalMisObrasOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold"
                    >
                      Abrir
                    </button>
                    <button
                      onClick={() => duplicarObraCloud(w)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => eliminarObraCloud(w.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"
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
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl text-white text-sm font-medium shadow-lg ${
            toast.tipo === 'warn' ? 'bg-amber-600' : 'bg-slate-900'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, sub, highlight = false }) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        highlight ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-900 border-slate-200'
      }`}
    >
      <div className={`text-xs font-semibold uppercase ${highlight ? 'text-blue-100' : 'text-slate-500'}`}>
        {String(label ?? '')}
      </div>
      <div className="text-2xl font-extrabold mt-1">{String(value ?? '')}</div>
      <div className={`text-xs mt-1 ${highlight ? 'text-blue-100' : 'text-slate-400'}`}>{String(sub ?? '')}</div>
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

  const setDocConTimeout = async (ref, payload, opts = {}) => {
    if (!db) return;
    await Promise.race([
      setDoc(ref, payload, opts),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Tiempo de espera agotado en Firestore')), 6000)
      )
    ]);
  };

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
        try {
          await setDocConTimeout(
            doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', accId),
            { ...cuentaAdmin, lastLoginAt: new Date().toISOString() },
            { merge: true }
          );
        } catch {}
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
        try {
          await setDocConTimeout(
            doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', accId),
            nuevaCuenta
          );
        } catch {}
        onRegisterLocalUser?.(nuevaCuenta);
        onLoginSuccess(nuevaCuenta, false);
      } else {
        if (!existente) {
          setErrorMsg('No encontramos una cuenta. Activá "Crear cuenta nueva".');
          return;
        }
        if (existente.passwordHash && existente.passwordHash !== hashClaveSimple(password)) {
          setErrorMsg('Contraseña incorrecta.');
          return;
        }
        try {
          await setDocConTimeout(
            doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', accId),
            { lastLoginAt: new Date().toISOString() },
            { merge: true }
          );
        } catch {}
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
              <p className="text-xs text-slate-500">Sistema Integral Editable</p>
            </div>
          </div>
          <button onClick={onAbrirManual} className="text-xs text-blue-600 hover:underline font-medium">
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
            Profesional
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
            Administrador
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
            {procesando ? 'Ingresando...' : pestanaAcceso === 'ADMIN' ? 'Entrar como Admin' : modoRegistro ? 'Crear cuenta' : 'Ingresar'}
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
          Sesión Firebase: {fbUser?.uid ? 'activa' : 'local'}
        </div>
      </div>
    </div>
  );
}

function PanelAdministradorView({
  systemSettings,
  registeredUsers,
  masterCatalog,
  proposals = [],
  onApproveProposal,
  onKeepPrivateProposal,
  onDeleteProposalGlobal,
  onUpdateSystemSettings,
  onSaveMasterCatalog
}) {
  const [clave, setClave] = useState(systemSettings.claveMaestra || 'admin123');
  const [busquedaClientes, setBusquedaClientes] = useState('');
  const [filtroRendimientos, setFiltroRendimientos] = useState('');
  const [filtroMateriales, setFiltroMateriales] = useState('');
  const [recetaSeleccionadaId, setRecetaSeleccionadaId] = useState(null);

  const [insumosEdit, setInsumosEdit] = useState(masterCatalog?.insumos || INITIAL_INSUMOS);
  const [recetasEdit, setRecetasEdit] = useState(masterCatalog?.recetas || INITIAL_RECETAS);

  useEffect(() => {
    setInsumosEdit(masterCatalog?.insumos || INITIAL_INSUMOS);
    setRecetasEdit(masterCatalog?.recetas || INITIAL_RECETAS);
  }, [masterCatalog]);

  const [excelRefName, setExcelRefName] = useState(systemSettings?.excelSourceName || 'presu_obra_limpio.xlsm');
  const [textoPegadoExcel, setTextoPegadoExcel] = useState('');
  const [csvResumen, setCsvResumen] = useState('');

  const parsearLineasCsv = (texto) => {
    const lineas = String(texto || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lineas.length) return [];
    const sep = lineas[0].includes(';') ? ';' : lineas[0].includes('\t') ? '\t' : ',';
    return lineas.map((fila) =>
      fila.split(sep).map((c) => c.replace(/^"|"$/g, '').trim())
    );
  };

  const importarArchivosListadosCsv = async (e) => {
    const archivos = Array.from(e.target.files || []);
    if (!archivos.length) return;

    let insumosMerge = [...insumosEdit];
    let recetasMerge = [...recetasEdit];
    let matCount = 0;
    let recCount = 0;
    let filasIgnoradas = 0;

    for (const file of archivos) {
      const texto = await file.text();
      const filas = parsearLineasCsv(texto);
      if (!filas.length) continue;

      const nombreLower = file.name.toLowerCase();
      const esMateriales = nombreLower.includes('material');
      const esRendimientos =
        nombreLower.includes('rendim') || nombreLower.includes('recet') || nombreLower.includes('rubro');

      // Si se sube un archivo de materiales o rendimientos con encabezados propios,
      // permitimos detectar columnas por nombre o posición
      const header = filas[0].map((h) => normalizarTexto(h));
      const tieneHeader =
        header.some((h) => ['tipo', 'codigo', 'cod', 'nombre', 'insumo', 'rubro', 'precio', 'rendimiento'].includes(h));

      const idxCodigo = header.findIndex((h) => h.includes('cod'));
      const idxNombre = header.findIndex((h) => h.includes('nombre') || h.includes('insumo') || h.includes('rubro') || h.includes('descrip'));
      const idxUnidad = header.findIndex((h) => h.includes('unid') || h === 'u');
      const idxPrecio = header.findIndex((h) => h.includes('precio') || h.includes('costo') || h.includes('usd') || h.includes('valor'));
      const idxRend = header.findIndex((h) => h.includes('rend') || h.includes('hs'));
      const idxFamilia = header.findIndex((h) => h.includes('fam') || h.includes('categ'));

      filas.forEach((cols, idx) => {
        if (idx === 0 && tieneHeader) return;
        const c0 = (cols[0] || '').toUpperCase();

        if (esMateriales || c0 === 'INSUMO' || c0 === 'MAT' || c0 === 'MO') {
          const offset = c0 === 'INSUMO' || c0 === 'MAT' || c0 === 'MO' ? 1 : 0;
          const codigo = (idxCodigo >= 0 ? cols[idxCodigo] : cols[offset]) || `MAT-${insumosMerge.length + 1}`;
          const nombre = (idxNombre >= 0 ? cols[idxNombre] : cols[offset + 1]) || '';
          const unidad = (idxUnidad >= 0 ? cols[idxUnidad] : cols[offset + 2]) || 'u';
          const familia = (idxFamilia >= 0 ? cols[idxFamilia] : c0 === 'MO' ? 'Mano de Obra' : 'Materiales') || 'Materiales';
          const precioRaw = (idxPrecio >= 0 ? cols[idxPrecio] : cols[offset + 3]) ?? '0';
          const precio = Number(String(precioRaw).replace(/[^0-9,.-]/g, '').replace(',', '.')) || 0;

          if (!nombre) {
            filasIgnoradas += 1;
            return;
          }
          insumosMerge.push({
            id: `ins-csv-${Date.now()}-${matCount}`,
            codigo,
            familia,
            nombre,
            unidad,
            precio,
            vigenciaDias: 60,
            actualizado: HOY_ISO,
            scope: 'GLOBAL'
          });
          matCount += 1;
        } else if (esRendimientos || c0 === 'RECETA' || c0 === 'RUBRO' || c0 === 'SUBRUBRO') {
          const offset = c0 === 'RECETA' || c0 === 'RUBRO' || c0 === 'SUBRUBRO' ? 1 : 0;
          const codigo = (idxCodigo >= 0 ? cols[idxCodigo] : cols[offset]) || `RUB-${recetasMerge.length + 1}`;
          const rubro = (idxNombre >= 0 ? cols[idxNombre] : cols[offset + 1]) || '';
          const unidad = (idxUnidad >= 0 ? cols[idxUnidad] : cols[offset + 2]) || 'm²';
          const rendRaw = (idxRend >= 0 ? cols[idxRend] : cols[offset + 3]) ?? '0';
          const rendimientoHs = Number(String(rendRaw).replace(/[^0-9,.-]/g, '').replace(',', '.')) || 0;

          if (!rubro) {
            filasIgnoradas += 1;
            return;
          }
          recetasMerge.push({
            id: `rec-csv-${Date.now()}-${recCount}`,
            codigo,
            rubro,
            unidad,
            rendimientoHs,
            scope: 'GLOBAL',
            insumos: []
          });
          recCount += 1;
        } else {
          filasIgnoradas += 1;
        }
      });
    }

    setInsumosEdit(insumosMerge);
    setRecetasEdit(recetasMerge);
    await onSaveMasterCatalog({ insumos: insumosMerge, recetas: recetasMerge });
    setCsvResumen(
      `Importados ${matCount} materiales y ${recCount} rendimientos/rubros a la nube` +
        (filasIgnoradas ? ` (${filasIgnoradas} filas sin nombre/encabezado omitidas).` : '.')
    );
    e.target.value = '';
  };

  const limpiarCatalogoEdit = async () => {
    setInsumosEdit([]);
    setRecetasEdit([]);
    await onSaveMasterCatalog({ insumos: [], recetas: [] });
    setCsvResumen('Catálogo maestro vaciado en la nube. Ya podés subir tus CSV limpios.');
  };

  const importarTextoPegadoPresuObra = async () => {
    const lineas = textoPegadoExcel
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lineas.length) return;

    const sep = lineas[0].includes('\t') ? '\t' : lineas[0].includes(';') ? ';' : ',';
    const insumosMerge = [...insumosEdit];
    const recetasMerge = [...recetasEdit];

    lineas.forEach((fila, idx) => {
      const cols = fila.split(sep).map((c) => c.replace(/^"|"$/g, '').trim());
      const tipo = (cols[0] || '').toUpperCase();
      if (idx === 0 && tipo === 'TIPO') return;

      if (tipo === 'INSUMO' || tipo === 'MAT' || tipo === 'MO') {
        insumosMerge.push({
          id: `ins-xl-${idx}-${Date.now()}`,
          codigo: cols[1] || `MAT-${insumosMerge.length + 1}`,
          familia: cols[2] || 'General',
          nombre: cols[3] || 'Insumo presu_obra_limpio',
          unidad: tipo === 'MO' ? 'hs' : 'u',
          precio: Number(String(cols[4] || '0').replace(',', '.')) || 0,
          vigenciaDias: 60,
          actualizado: HOY_ISO,
          scope: 'GLOBAL'
        });
      } else if (tipo === 'RECETA' || tipo === 'RUBRO' || tipo === 'SUBRUBRO') {
        recetasMerge.push({
          id: `rec-xl-${idx}-${Date.now()}`,
          codigo: cols[1] || `RUB-${recetasMerge.length + 1}`,
          rubro: cols[3] || 'Rubro presu_obra_limpio',
          unidad: cols[2] || 'm²',
          rendimientoHs: Number(String(cols[4] || '0').replace(',', '.')) || 0,
          scope: 'GLOBAL',
          insumos: []
        });
      }
    });

    setInsumosEdit(insumosMerge);
    setRecetasEdit(recetasMerge);
    await onUpdateSystemSettings({ excelSourceName: excelRefName });
    await onSaveMasterCatalog({ insumos: insumosMerge, recetas: recetasMerge });
    setTextoPegadoExcel('');
  };

  const recetasFiltradas = useMemo(() => {
    const q = normalizarTexto(filtroRendimientos);
    if (!q) return recetasEdit;
    return recetasEdit.filter((r) => normalizarTexto(`${r.codigo || ''} ${r.rubro || ''}`).includes(q));
  }, [recetasEdit, filtroRendimientos]);

  const materialesFiltrados = useMemo(() => {
    const q = normalizarTexto(filtroMateriales);
    if (!q) return insumosEdit;
    return insumosEdit.filter((i) =>
      normalizarTexto(`${i.codigo || ''} ${i.familia || ''} ${i.nombre || ''}`).includes(q)
    );
  }, [insumosEdit, filtroMateriales]);

  const clientesFiltrados = useMemo(() => {
    const q = normalizarTexto(busquedaClientes);
    if (!q) return registeredUsers;
    return registeredUsers.filter((u) =>
      normalizarTexto(`${u.nombre || ''} ${u.email || ''} ${u.id || ''}`).includes(q)
    );
  }, [registeredUsers, busquedaClientes]);

  const recetaActiva = recetasEdit.find((r) => r.id === recetaSeleccionadaId) || null;

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5 text-blue-600" />
          Panel de Administración — Catálogo Maestro en la Nube
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            placeholder="Nueva clave maestra"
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
            Publicar Catálogo Maestro ({insumosEdit.length} mat · {recetasEdit.length} rub)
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
    </div>
  );
}
  const subtotalDirecto = useMemo(
    () =>
      itemsPresupuesto.reduce((acc, it) => {
        const subs = subrubrosPorItem[it.id] || [];
        const base = (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
        const totalSub = subs.reduce((s, r) => s + (Number(r.cantidad) || 0) * (Number(r.precioUnitario) || 0), 0);
        const factorTipo =
          (config.tipoObra || 'CONTRATO') === 'ADMINISTRACION'
            ? factorDesperdicioMat
            : (factorDesperdicioMat + factorRendimientoMO) / 2;
        return acc + (base + totalSub) * factorTipo;
      }, 0),
    [itemsPresupuesto, subrubrosPorItem, config.tipoObra, factorDesperdicioMat, factorRendimientoMO]
  );

  const catalogoSugerenciasSubrubros = useMemo(() => {
    const base = [
      ...recetasEfectivas.map((r) => ({
        id: `rec-${r.id}`,
        codigo: r.codigo,
        nombre: r.rubro,
        unidad: r.unidad || 'm²',
        rendimientoHs: r.rendimientoHs || 0,
        scope: r.scope || 'GLOBAL',
        precioUnitario: recetaOverrides[r.id] ?? 150,
        rubroSugerido: r.rubroPadreCodigo || (r.codigo?.startsWith('SUB-REV') ? 'RUB-03' : r.codigo?.startsWith('SUB-MURO') ? 'RUB-02' : r.codigo)
      })),
      ...insumosEfectivos.map((i) => ({
        id: `ins-${i.id}`,
        codigo: i.codigo,
        nombre: i.nombre,
        unidad: i.unidad || 'u',
        rendimientoHs: 0,
        scope: i.scope || 'GLOBAL',
        precioUnitario: i.precioEfectivo ?? i.precio ?? 25,
        rubroSugerido: i.familia === 'Hormigones' ? 'RUB-01' : i.familia === 'Mampostería' ? 'RUB-02' : 'RUB-03'
      }))
    ];
    const q = normalizarTexto(busquedaSubrubro);
    if (!q) return base.slice(0, 8);
    return base.filter((x) => normalizarTexto(`${x.codigo || ''} ${x.nombre || ''}`).includes(q));
  }, [recetasEfectivas, insumosEfectivos, recetaOverrides, busquedaSubrubro]);

  const cantidadCalculadaMat = useMemo(() => {
    const area = (Number(calcMat.largoM) || 0) * (Number(calcMat.anchoM) || 0);
    const baseQty = calcMat.unidad === 'm³' ? area * (Number(calcMat.espesorM) || 0) : area;
    return Number((baseQty * (1 + (Number(calcMat.desperdicioPct) || 0) / 100)).toFixed(2));
  }, [calcMat]);

  const calcularCantidadRenglon = (renglon, unidad) => {
    const u = normalizarTexto(unidad || 'm²');
    const ancho = Number(renglon.ancho) || 0;
    const largo = Number(renglon.largo) || 0;
    const alto = Number(renglon.alto) || 0;
    const mult = Number(renglon.multiplicador) || 1;

    let base = 0;
    if (u.includes('m3') || u.includes('m³')) {
      base = ancho * largo * alto;
    } else if (u.includes('m2') || u.includes('m²')) {
      base = ancho > 0 && largo > 0 ? ancho * largo : largo > 0 && alto > 0 ? largo * alto : ancho || largo || alto;
    } else if (u.includes('ml') || u.includes('m')) {
      base = largo || ancho || alto;
    } else {
      const dims = [ancho, largo, alto].filter((v) => v > 0);
      base = dims.length ? dims.reduce((a, b) => a * b, 1) : 1;
    }
    return Number((base * mult).toFixed(2));
  };

  const renglonesPorRubro = useMemo(
    () => detalleCalculadora?.renglonesPorRubro || {},
    [detalleCalculadora]
  );

  const obtenerRenglonesRubro = (rubroObj) => {
    if (!rubroObj) return [];
    const existentes = renglonesPorRubro[rubroObj.id];
    if (Array.isArray(existentes) && existentes.length > 0) return existentes;
    return [
      {
        id: 'rng-init',
        referencia: rubroObj.rubro || 'Tramo principal',
        ancho: 1,
        largo: Number(rubroObj.cantidad) || 1,
        alto: 1,
        multiplicador: 1,
        unidad: rubroObj.unidad || 'm²'
      }
    ];
  };

  const agregarRenglonCalculadoraRubro = (rubroObj) => {
    if (!rubroObj) return;
    const actuales = obtenerRenglonesRubro(rubroObj);
    const nuevoRenglon = {
      id: 'rng-' + Date.now(),
      referencia: `Renglón ${actuales.length + 1}`,
      ancho: 0,
      largo: 0,
      alto: 0,
      multiplicador: 1,
      unidad: rubroObj.unidad || 'm²'
    };
    setDetalleCalculadora((prev) => ({
      ...prev,
      renglonesPorRubro: {
        ...(prev.renglonesPorRubro || {}),
        [rubroObj.id]: [...actuales, nuevoRenglon]
      }
    }));
  };

  const actualizarRenglonCalculadoraRubro = (rubroId, renglonId, campo, valor) => {
    const rubroObj = itemsPresupuesto.find((i) => i.id === rubroId);
    const actuales = obtenerRenglonesRubro(rubroObj);
    const next = actuales.map((r) => (r.id === renglonId ? { ...r, [campo]: valor } : r));
    setDetalleCalculadora((prev) => ({
      ...prev,
      renglonesPorRubro: {
        ...(prev.renglonesPorRubro || {}),
        [rubroId]: next
      }
    }));
  };

  const eliminarRenglonCalculadoraRubro = (rubroId, renglonId) => {
    const rubroObj = itemsPresupuesto.find((i) => i.id === rubroId);
    const actuales = obtenerRenglonesRubro(rubroObj);
    const next = actuales.filter((r) => r.id !== renglonId);
    setDetalleCalculadora((prev) => ({
      ...prev,
      renglonesPorRubro: {
        ...(prev.renglonesPorRubro || {}),
        [rubroId]: next
      }
    }));
  };

  const calcularYEnviarRenglonesAlPresupuesto = (rubroObj, cerrarInline = false) => {
    if (!rubroObj) return;
    const actuales = obtenerRenglonesRubro(rubroObj);
    const totalCalculado = actuales.reduce(
      (acc, r) => acc + calcularCantidadRenglon(r, rubroObj.unidad),
      0
    );
    const totalRedondeado = Number(totalCalculado.toFixed(2));

    setDetalleCalculadora((prev) => ({
      ...prev,
      renglonesPorRubro: {
        ...(prev.renglonesPorRubro || {}),
        [rubroObj.id]: actuales
      }
    }));

    setItemsPresupuesto((prev) =>
      prev.map((it) => (it.id === rubroObj.id ? { ...it, cantidad: totalRedondeado } : it))
    );
    if (cerrarInline) setRubroCalcInlineId(null);
    setVistaActiva(0);
    mostrarToast(`Calculado y guardado en ${rubroObj.codigo || 'rubro'}: ${totalRedondeado} ${rubroObj.unidad || 'u'}`);
  };

  const agregarSubrubroDesdeCalculadora = (sugerenciaSeleccionada = null) => {
    let destinoId = rubroDestinoId || itemsPresupuesto[0]?.id;

    if (!destinoId) {
      const nuevoPadreId = 'it-padre-' + Date.now();
      const padreInicial = {
        id: nuevoPadreId,
        codigo: 'RUB-01',
        rubro: 'Rubro Principal (Suma de subrubros)',
        unidad: 'gl',
        cantidad: 0,
        precioUnitario: 0,
        avancePct: 0
      };
      setItemsPresupuesto([padreInicial]);
      destinoId = nuevoPadreId;
      setRubroDestinoId(nuevoPadreId);
    }

    const nombreSub =
      sugerenciaSeleccionada?.nombre ||
      busquedaSubrubro.trim() ||
      'Subrubro calculado de materiales';
    const unidadSub = sugerenciaSeleccionada?.unidad || calcMat.unidad || 'm²';
    const precioSub =
      sugerenciaSeleccionada?.precioUnitario !== undefined
        ? Number(sugerenciaSeleccionada.precioUnitario) || 0
        : Number(calcMat.precioUnitario) || 0;
    const cantSub = cantidadCalculadaMat > 0 ? cantidadCalculadaMat : 1;

    const nuevoSub = {
      id: 'sub-' + Date.now(),
      codigo: sugerenciaSeleccionada?.codigo || 'SUB',
      nombre: nombreSub,
      unidad: unidadSub,
      cantidad: cantSub,
      precioUnitario: precioSub,
      scope: sugerenciaSeleccionada?.scope || 'GLOBAL'
    };

    setSubrubrosPorItem((prev) => ({
      ...prev,
      [destinoId]: [...(prev[destinoId] || []), nuevoSub]
    }));
    mostrarToast('Subrubro agregado debajo del rubro seleccionado');
  };

  const limpiarFormularioPresupuesto = () => {
    setItemsPresupuesto([]);
    setSubrubrosPorItem({});
    setFiltroRubro('');
    setBusquedaSubrubro('');
    setRubroCalcId(null);
    setRubroCalcInlineId(null);
    mostrarToast('Formulario limpiado');
  };

  const gastosGenerales = subtotalDirecto * ((Number(config.gastosGeneralesPct) || 0) / 100);
  const beneficio = (subtotalDirecto + gastosGenerales) * ((Number(config.beneficioPct) || 0) / 100);
  const netoConMargen = subtotalDirecto + gastosGenerales + beneficio;
  const ivaBase =
    (config.tipoObra || 'CONTRATO') === 'ADMINISTRACION'
      ? subtotalDirecto * factorDesperdicioMat
      : netoConMargen;
  const iva = ivaBase * ((Number(config.ivaPct) || 0) / 100);
  const totalFinal = netoConMargen + iva;

  const avanceGlobalPct = useMemo(() => {
    if (!itemsPresupuesto.length || subtotalDirecto <= 0) return 0;
    const ponderado = itemsPresupuesto.reduce((acc, it) => {
      const subs = subrubrosPorItem[it.id] || [];
      const base = (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
      const totalSub = subs.reduce((s, r) => s + (Number(r.cantidad) || 0) * (Number(r.precioUnitario) || 0), 0);
      return acc + (base + totalSub) * ((Number(it.avancePct) || 0) / 100);
    }, 0);
    return Math.round((ponderado / subtotalDirecto) * 100);
  }, [itemsPresupuesto, subrubrosPorItem, subtotalDirecto]);

  const propuestasPendientesCount = useMemo(
    () => proposals.filter((p) => p.status === 'PENDIENTE').length,
    [proposals]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="flex items-center gap-3 text-sm">
          <Cloud className="w-5 h-5 animate-pulse text-blue-400" />
          Cargando entorno de presupuestos...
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
                localStorage.setItem('presu_reg_users_v2', JSON.stringify(next));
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
    { id: 0, label: 'Presupuesto', icon: FileText },
    { id: 1, label: 'Calculadora', icon: Calculator },
    { id: 2, label: 'Insumos', icon: Package },
    { id: 3, label: 'Recetas', icon: Layers },
    { id: 4, label: 'Cronograma Gantt', icon: CalendarRange },
    ...(isAdminSession ? [{ id: 5, label: `Admin${propuestasPendientesCount ? ` (${propuestasPendientesCount})` : ''}`, icon: ShieldCheck }] : [])
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30 print:hidden">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow">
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
                <span className="inline-flex items-center gap-1">
                  {syncState === 'guardando' && <Cloud className="w-3.5 h-3.5 text-amber-400 animate-pulse" />}
                  {syncState === 'sincronizado' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  {syncState === 'error' && <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />}
                  {syncState === 'guardando' ? 'Guardando...' : syncState === 'error' ? 'Error sync' : 'Sincronizado'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setModalMisObrasOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <FolderOpen className="w-4 h-4 text-blue-400" />
              Mis Obras ({userWorks.length})
            </button>
            <button
              onClick={exportarCSV}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-amber-400" />
              CSV
            </button>
            <button
              onClick={() => {
                setPlacaManualIdx(0);
                setModalManualOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              Guía
            </button>
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              Imprimir
            </button>
            <button
              onClick={() => {
                setCurrentAccount(null);
                setIsAdminSession(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              Salir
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
                onClick={() => setVistaActiva(item.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition ${
                  active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {Icon && <Icon className="w-4 h-4" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-6">
        {vistaActiva !== 5 && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="Costo Directo" value={formatMoney(subtotalDirecto, config.moneda)} sub={`${itemsPresupuesto.length} rubros`} />
            <KpiCard label="Neto c/ GG y Beneficio" value={formatMoney(netoConMargen, config.moneda)} sub={`GG ${config.gastosGeneralesPct}% · Ben ${config.beneficioPct}%`} />
            <KpiCard label={`Total Final (IVA ${config.ivaPct}%)`} value={formatMoney(totalFinal, config.moneda)} sub={`${config.superficie || 0} m² declarados`} highlight />
            <KpiCard label="Avance Ponderado" value={`${avanceGlobalPct}%`} sub={`Vigencia ${config.vigenciaDias} días`} />
          </section>
        )}

        {vistaActiva === 0 && (
          <section className="space-y-4">
            <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-300">
                  Datos de Obra e Indicadores Globales (aplican a todos los rubros)
                </span>
                <span className="text-[11px] text-slate-400">
                  Rend. MO: {config.rendimientoMoPct}% (x{factorRendimientoMO.toFixed(2)}) · Desp. Mat: +{config.desperdicioMatPct || 0}% · Tipo: {config.tipoObra || 'CONTRATO'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Cliente</label>
                  <input
                    value={config.comitente || ''}
                    onChange={(e) => setConfig({ ...config, comitente: e.target.value })}
                    placeholder="Nombre del cliente"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Domicilio</label>
                  <input
                    value={config.domicilio || ''}
                    onChange={(e) => setConfig({ ...config, domicilio: e.target.value })}
                    placeholder="Dirección de obra"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Tel</label>
                  <input
                    value={config.telefono || ''}
                    onChange={(e) => setConfig({ ...config, telefono: e.target.value })}
                    placeholder="Teléfono"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Correo</label>
                  <input
                    value={config.correo || ''}
                    onChange={(e) => setConfig({ ...config, correo: e.target.value })}
                    placeholder="correo@cliente.com"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Superficie (m²)</label>
                  <input
                    type="number"
                    value={config.superficie}
                    onChange={(e) => setConfig({ ...config, superficie: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Tipo de Obra</label>
                  <select
                    value={config.tipoObra || 'CONTRATO'}
                    onChange={(e) => setConfig({ ...config, tipoObra: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-2.5 py-2 text-sm"
                  >
                    <option value="ADMINISTRACION">Administración</option>
                    <option value="CONTRATO">Contrato</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">IVA (%)</label>
                  <input
                    type="number"
                    value={config.ivaPct}
                    onChange={(e) => setConfig({ ...config, ivaPct: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Beneficio (%)</label>
                  <input
                    type="number"
                    value={config.beneficioPct}
                    onChange={(e) => setConfig({ ...config, beneficioPct: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Rendimiento MO %</label>
                  <input
                    type="number"
                    value={config.rendimientoMoPct ?? 100}
                    onChange={(e) => setConfig({ ...config, rendimientoMoPct: Number(e.target.value) || 100 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Desperdicio Mat. %</label>
                  <input
                    type="number"
                    value={config.desperdicioMatPct ?? 0}
                    onChange={(e) => setConfig({ ...config, desperdicioMatPct: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Moneda</label>
                  <select
                    value={config.moneda || 'USD'}
                    onChange={(e) => setConfig({ ...config, moneda: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-2.5 py-2 text-sm"
                  >
                    <option value="USD">USD</option>
                    <option value="ARS">ARS</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-bold text-slate-800">Cómputo y Presupuesto Editable</h2>
                  <input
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
  RotateCcw,
  Users
} from 'lucide-react';

// ============================================================================
// INICIALIZACIÓN SEGURA DE FIREBASE (FUERA DEL COMPONENTE)
// ============================================================================
const ENV_FIREBASE_CONFIG = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || ''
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
  console.warn('Firebase en respaldo local:', err);
}

const appId =
  typeof __app_id !== 'undefined' && __app_id ? __app_id : 'presupuestador-de-obra';

const HOY_ISO = new Date().toISOString().slice(0, 10);

// ============================================================================
// CATÁLOGO MAESTRO BASE (ARQUITECTURA EXCEL: INSUMOS, RENDIMIENTOS Y RUBROS)
// ============================================================================
const INITIAL_CONFIG = {
  codigo: 581,
  proyecto: 'VIVIENDA UNIFAMILIAR — ESTUDIO',
  comitente: 'Cliente Particular',
  domicilio: '',
  telefono: '',
  correo: '',
  tipoObra: 'CONTRATO',
  rendimientoMoPct: 100,
  desperdicioMatPct: 0,
  ubicacion: 'MONTE GRANDE, BUENOS AIRES',
  superficie: 120,
  moneda: 'USD',
  tipoCambio: 1150,
  ivaPct: 21,
  gastosGeneralesPct: 12,
  beneficioPct: 15,
  vigenciaDias: 60
};

const INITIAL_INSUMOS = [
  { id: 'ins-1', codigo: 'MAT-01', familia: 'Hormigones', nombre: 'Cemento Portland x 50kg', unidad: 'bolsa', precio: 11.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-2', codigo: 'MAT-02', familia: 'Hormigones', nombre: 'Hormigón Elaborado H21', unidad: 'm³', precio: 138, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-3', codigo: 'MAT-03', familia: 'Aceros', nombre: 'Hierro ADN 420 Ø12mm', unidad: 'barra', precio: 19.2, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-4', codigo: 'MAT-04', familia: 'Mampostería', nombre: 'Ladrillo Cerámico Hueco 18x18x33', unidad: 'u', precio: 0.72, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-5', codigo: 'MAT-05', familia: 'Terminaciones', nombre: 'Porcelanato 60x60 Primera Calidad', unidad: 'm²', precio: 24.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-6', codigo: 'MO-01', familia: 'Mano de Obra', nombre: 'Oficial Albañil / Encofrador', unidad: 'hs', precio: 14.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-7', codigo: 'MO-02', familia: 'Mano de Obra', nombre: 'Ayudante de Obra', unidad: 'hs', precio: 9.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-8', codigo: 'MAT-06', familia: 'Mampostería', nombre: 'Ladrillo Común Macizo', unidad: 'u', precio: 0.45, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-9', codigo: 'MAT-07', familia: 'Mampostería', nombre: 'Bloque Hormigón 20x20x40', unidad: 'u', precio: 1.85, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-10', codigo: 'MAT-08', familia: 'Revoques', nombre: 'Arena Fina / Gruesa', unidad: 'm³', precio: 32.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-11', codigo: 'MAT-09', familia: 'Aislaciones', nombre: 'Membrana Hidrófuga / Azotado', unidad: 'm²', precio: 6.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-12', codigo: 'MAT-10', familia: 'Revoques', nombre: 'Cal Hidratada x 25kg', unidad: 'bolsa', precio: 6.8, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-13', codigo: 'MAT-11', familia: 'Terminaciones', nombre: 'Pintura Látex Interior x 20L', unidad: 'balde', precio: 64.0, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-14', codigo: 'MAT-12', familia: 'Instalaciones', nombre: 'Cañería Termofusión Ø25mm', unidad: 'm', precio: 3.9, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' },
  { id: 'ins-15', codigo: 'MO-03', familia: 'Mano de Obra', nombre: 'Oficial Electricista / Sanitario', unidad: 'hs', precio: 16.5, vigenciaDias: 60, actualizado: HOY_ISO, scope: 'GLOBAL' }
];

const INITIAL_RECETAS = [
  {
    id: 'rec-1',
    codigo: 'RUB-01',
    rubro: 'Movimiento de suelos y platea',
    unidad: 'm²',
    rendimientoHs: 1.2,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-2', cantidad: 0.18 },
      { insumoId: 'ins-3', cantidad: 0.45 },
      { insumoId: 'ins-6', cantidad: 0.8 }
    ]
  },
  {
    id: 'rec-2',
    codigo: 'RUB-02',
    rubro: 'Mampostería y estructura',
    unidad: 'm²',
    rendimientoHs: 2.1,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-4', cantidad: 16 },
      { insumoId: 'ins-1', cantidad: 0.35 },
      { insumoId: 'ins-6', cantidad: 1.4 },
      { insumoId: 'ins-7', cantidad: 1.1 }
    ]
  },
  {
    id: 'rec-3',
    codigo: 'RUB-03',
    rubro: 'Instalaciones, revoques y terminaciones',
    unidad: 'm²',
    rendimientoHs: 2.5,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-5', cantidad: 1.08 },
      { insumoId: 'ins-1', cantidad: 0.25 },
      { insumoId: 'ins-6', cantidad: 1.6 }
    ]
  },
  {
    id: 'rec-4',
    codigo: 'SUB-MURO-01',
    rubro: 'Muro exterior ladrillo hueco 18 cm',
    unidad: 'm²',
    rendimientoHs: 1.8,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-4', cantidad: 16 },
      { insumoId: 'ins-1', cantidad: 0.22 },
      { insumoId: 'ins-6', cantidad: 1.1 },
      { insumoId: 'ins-7', cantidad: 0.9 }
    ]
  },
  {
    id: 'rec-5',
    codigo: 'SUB-MURO-02',
    rubro: 'Muro interior ladrillo hueco 12 cm',
    unidad: 'm²',
    rendimientoHs: 1.5,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-4', cantidad: 14 },
      { insumoId: 'ins-1', cantidad: 0.18 },
      { insumoId: 'ins-6', cantidad: 0.95 },
      { insumoId: 'ins-7', cantidad: 0.75 }
    ]
  },
  {
    id: 'rec-6',
    codigo: 'SUB-MURO-03',
    rubro: 'Muro de contención / bloque HºAº',
    unidad: 'm²',
    rendimientoHs: 2.4,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-9', cantidad: 12.5 },
      { insumoId: 'ins-2', cantidad: 0.2 },
      { insumoId: 'ins-6', cantidad: 1.5 }
    ]
  },
  {
    id: 'rec-7',
    codigo: 'SUB-REV-01',
    rubro: 'Revoque grueso y fino en muros',
    unidad: 'm²',
    rendimientoHs: 1.3,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-10', cantidad: 0.04 },
      { insumoId: 'ins-12', cantidad: 0.25 },
      { insumoId: 'ins-1', cantidad: 0.15 },
      { insumoId: 'ins-11', cantidad: 1 },
      { insumoId: 'ins-6', cantidad: 0.85 }
    ]
  },
  {
    id: 'rec-8',
    codigo: 'SUB-INST-01',
    rubro: 'Instalación sanitaria agua fría/caliente',
    unidad: 'm²',
    rendimientoHs: 0.9,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-14', cantidad: 1.5 },
      { insumoId: 'ins-15', cantidad: 0.9 }
    ]
  },
  {
    id: 'rec-9',
    codigo: 'SUB-PINT-01',
    rubro: 'Pintura látex interior en muros y cielorrasos',
    unidad: 'm²',
    rendimientoHs: 0.45,
    scope: 'GLOBAL',
    insumos: [
      { insumoId: 'ins-13', cantidad: 0.02 },
      { insumoId: 'ins-6', cantidad: 0.45 }
    ]
  }
];

const INITIAL_ITEMS_PRESUPUESTO = [
  { id: 'it-1', recetaId: 'rec-1', codigo: 'RUB-01', rubro: 'Movimiento de suelos y platea', unidad: 'm²', cantidad: 120, precioUnitario: 180, avancePct: 100 },
  { id: 'it-2', recetaId: 'rec-2', codigo: 'RUB-02', rubro: 'Mampostería y estructura', unidad: 'm²', cantidad: 120, precioUnitario: 340, avancePct: 65 },
  { id: 'it-3', recetaId: 'rec-3', codigo: 'RUB-03', rubro: 'Instalaciones, revoques y terminaciones', unidad: 'm²', cantidad: 120, precioUnitario: 330, avancePct: 20 }
];

const INITIAL_DETALLE_CALCULADORA = {
  perimetroM: 44,
  alturaMurosM: 2.9,
  aberturasM2: 18,
  losasM2: 120,
  renglonesPorRubro: {}
};

const INITIAL_GANTT = {
  'it-1': { inicio: 1, duracion: 3 },
  'it-2': { inicio: 3, duracion: 6 },
  'it-3': { inicio: 7, duracion: 7 }
};

const INITIAL_SETTINGS = {
  brandName: 'Estudio Presupuestador Pro',
  trialDays: 30,
  claveMaestra: 'admin123',
  paywallEnabled: false,
  updatedAt: HOY_ISO
};

const MANUAL_PLACAS = [
  { titulo: '1. Portal de Acceso', texto: 'Ingresá como Profesional (con cuenta o registro) o como Administrador con la clave maestra.' },
  { titulo: '2. Cómputo y Presupuesto', texto: 'Editá datos de obra, tipo de obra, rendimientos, desperdicios, cantidades, precios unitarios y avance.' },
  { titulo: '3. Sub-rubros e Insumos Privados', texto: 'Si un sub-rubro o insumo no existe, cargalo en tu obra: queda privado para tu cuenta y pasa a aprobación del Administrador.' },
  { titulo: '4. Insumos y Recetas', texto: 'Filtrá recetas, editá sus componentes y guardá. Abrí la calculadora junto al rubro para guardar metrajes por renglón.' },
  { titulo: '5. Cronograma Gantt y Exportación', texto: 'Ajustá semanas de inicio y duración por rubro, exportá CSV o imprimí el informe.' }
];

function hashClaveSimple(str) {
  let h = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return `h_${Math.abs(h)}`;
}

function formatMoney(val, moneda = 'USD') {
  const num = Number(val) || 0;
  const symbol = moneda === 'ARS' ? '$' : 'US$';
  return `${symbol} ${num.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function normalizarTexto(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function App() {
  const [fbUser, setFbUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [currentAccount, setCurrentAccount] = useState(null);
  const [isAdminSession, setIsAdminSession] = useState(false);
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

  const [config, setConfig] = useState(INITIAL_CONFIG);
  const [customInsumoPrices, setCustomInsumoPrices] = useState({});
  const [customInsumosExtra, setCustomInsumosExtra] = useState([]);
  const [customRecetasExtra, setCustomRecetasExtra] = useState([]);
  const [recetaOverrides, setRecetaOverrides] = useState({});
  const [itemsPresupuesto, setItemsPresupuesto] = useState(INITIAL_ITEMS_PRESUPUESTO);
  const [detalleCalculadora, setDetalleCalculadora] = useState(INITIAL_DETALLE_CALCULADORA);
  const [ganttPlan, setGanttPlan] = useState(INITIAL_GANTT);
  const [subrubrosPorItem, setSubrubrosPorItem] = useState({});

  const [filtroRecetasCliente, setFiltroRecetasCliente] = useState('');
  const [recetaClienteEditId, setRecetaClienteEditId] = useState(null);
  const [recetaClienteDraft, setRecetaClienteDraft] = useState(null);

  const [filtroRubro, setFiltroRubro] = useState('');
  const [busquedaSubrubro, setBusquedaSubrubro] = useState('');
  const [rubroDestinoId, setRubroDestinoId] = useState('');
  const [rubroCalcId, setRubroCalcId] = useState(null);
  const [rubroCalcInlineId, setRubroCalcInlineId] = useState(null);
  const [calcMat, setCalcMat] = useState({
    largoM: 10,
    anchoM: 10,
    espesorM: 0.15,
    desperdicioPct: 10,
    precioUnitario: 120,
    unidad: 'm²'
  });

  const [modalNuevoSubrubroOpen, setModalNuevoSubrubroOpen] = useState(false);
  const [nuevoSubForm, setNuevoSubForm] = useState({
    rubroPadreCodigo: 'RUB-02',
    codigo: 'SUB-NEW',
    nombre: '',
    unidad: 'm²',
    rendimientoHs: 1.5,
    insumoExistenteId: 'ins-1',
    cantidadInsumo: 1,
    crearInsumoPrivado: false,
    insumoPrivadoNombre: '',
    insumoPrivadoFamilia: 'Materiales',
    insumoPrivadoUnidad: 'u',
    insumoPrivadoPrecio: 15
  });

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

  const cargarObraEnMemoria = (obra) => {
    if (!obra) return;
    hidratandoObraRef.current = true;
    setActiveWorkId(obra.id);
    setConfig({ ...INITIAL_CONFIG, ...(obra.config || {}) });
    setCustomInsumoPrices(obra.customInsumoPrices || {});
    setCustomInsumosExtra(obra.customInsumosExtra || []);
    setCustomRecetasExtra(obra.customRecetasExtra || []);
    setRecetaOverrides(obra.recetaOverrides || {});
    const itemsCargados = Array.isArray(obra.itemsPresupuesto) ? obra.itemsPresupuesto : [];
    setItemsPresupuesto(itemsCargados);
    setRubroDestinoId(itemsCargados[0]?.id || '');
    setDetalleCalculadora({ ...INITIAL_DETALLE_CALCULADORA, ...(obra.detalleCalculadora || {}) });
    setGanttPlan(obra.ganttPlan || INITIAL_GANTT);
    setSubrubrosPorItem(obra.subrubrosPorItem || {});
    setTimeout(() => {
      hidratandoObraRef.current = false;
    }, 80);
  };

  useEffect(() => {
    if (!auth || !db) {
      try {
        const savedSettings = localStorage.getItem('presu_sys_settings_v2');
        if (savedSettings) setSystemSettings((p) => ({ ...p, ...JSON.parse(savedSettings) }));
        const savedCatalog = localStorage.getItem('presu_master_catalog_v2');
        if (savedCatalog) setMasterCatalog(JSON.parse(savedCatalog));
        const savedUsers = localStorage.getItem('presu_reg_users_v2');
        if (savedUsers) setRegisteredUsers(JSON.parse(savedUsers));
        const savedProps = localStorage.getItem('presu_proposals_v1');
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
          setMasterCatalog({ insumos: data.insumos, recetas: data.recetas });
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
            itemsPresupuesto: INITIAL_ITEMS_PRESUPUESTO,
            detalleCalculadora: INITIAL_DETALLE_CALCULADORA,
            ganttPlan: INITIAL_GANTT,
            subrubrosPorItem: {},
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
          itemsPresupuesto: INITIAL_ITEMS_PRESUPUESTO,
          detalleCalculadora: INITIAL_DETALLE_CALCULADORA,
          ganttPlan: INITIAL_GANTT,
          subrubrosPorItem: {},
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
        itemsPresupuesto,
        detalleCalculadora,
        ganttPlan,
        subrubrosPorItem,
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
    }, 550);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    config,
    customInsumoPrices,
    customInsumosExtra,
    customRecetasExtra,
    recetaOverrides,
    itemsPresupuesto,
    detalleCalculadora,
    ganttPlan,
    subrubrosPorItem
  ]);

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
      precioEfectivo: customInsumoPrices[ins.id] !== undefined ? Number(customInsumoPrices[ins.id]) : Number(ins.precio)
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
    [...globales, ...locales].forEach((rec) => mapa.set(rec.id, rec));
    return Array.from(mapa.values());
  }, [masterCatalog.recetas, customRecetasExtra, currentAccount, isAdminSession]);

  const registrarPropuestaEnNube = async (propuesta) => {
    setProposals((prev) => [propuesta, ...prev]);
    if (!db) {
      try {
        const prev = JSON.parse(localStorage.getItem('presu_proposals_v1') || '[]');
        localStorage.setItem('presu_proposals_v1', JSON.stringify([propuesta, ...prev]));
      } catch {}
      return;
    }
    try {
      await setDoc(
        doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', propuesta.id),
        propuesta
      );
    } catch (err) {
      console.warn('Propuesta guardada en respaldo local:', err);
    }
  };

  const guardarSubrubroPrivadoYEnviarAprobacion = async (e) => {
    e.preventDefault();
    if (!nuevoSubForm.nombre.trim()) return;

    const ownerId = currentAccount?.id || 'anon';
    const ownerEmail = currentAccount?.email || '';
    const ownerNombre = currentAccount?.nombre || 'Cliente';

    let insumoIdUsado = nuevoSubForm.insumoExistenteId;
    let insumoPrivadoObj = null;
    let precioInsumoUsado = 0;

    if (nuevoSubForm.crearInsumoPrivado && nuevoSubForm.insumoPrivadoNombre.trim()) {
      insumoIdUsado = `ins-priv-${Date.now()}`;
      precioInsumoUsado = Number(nuevoSubForm.insumoPrivadoPrecio) || 0;
      insumoPrivadoObj = {
        id: insumoIdUsado,
        codigo: `MAT-PRIV-${Date.now().toString().slice(-4)}`,
        familia: nuevoSubForm.insumoPrivadoFamilia || 'Materiales',
        nombre: nuevoSubForm.insumoPrivadoNombre.trim(),
        unidad: nuevoSubForm.insumoPrivadoUnidad || 'u',
        precio: precioInsumoUsado,
        vigenciaDias: 60,
        actualizado: HOY_ISO,
        scope: 'PRIVATE',
        ownerId,
        ownerEmail,
        status: 'PENDIENTE'
      };
      setCustomInsumosExtra((prev) => [...prev, insumoPrivadoObj]);
    } else {
      const insFound = insumosEfectivos.find((i) => i.id === insumoIdUsado);
      precioInsumoUsado = insFound ? insFound.precioEfectivo : 0;
    }

    const cantIns = Number(nuevoSubForm.cantidadInsumo) || 1;
    const rendHs = Number(nuevoSubForm.rendimientoHs) || 0;
    const costoMO = rendHs * (insumosEfectivos.find((i) => i.id === 'ins-6')?.precioEfectivo || 14);
    const costoUnitarioEstimado = Number((precioInsumoUsado * cantIns + costoMO).toFixed(2));

    const recetaIdNueva = `rec-priv-${Date.now()}`;
    const nuevaReceta = {
      id: recetaIdNueva,
      codigo: nuevoSubForm.codigo.trim() || 'SUB-PRIV',
      rubro: nuevoSubForm.nombre.trim(),
      unidad: nuevoSubForm.unidad || 'm²',
      rendimientoHs: rendHs,
      scope: 'PRIVATE',
      ownerId,
      ownerEmail,
      status: 'PENDIENTE',
      rubroPadreCodigo: nuevoSubForm.rubroPadreCodigo || 'RUB-02',
      insumos: [{ insumoId: insumoIdUsado, cantidad: cantIns }]
    };

    setCustomRecetasExtra((prev) => [...prev, nuevaReceta]);

    let destinoId =
      itemsPresupuesto.find((it) => it.codigo === nuevoSubForm.rubroPadreCodigo)?.id ||
      rubroDestinoId ||
      itemsPresupuesto[0]?.id;

    if (!destinoId) {
      destinoId = 'it-padre-' + Date.now();
      setItemsPresupuesto([
        {
          id: destinoId,
          codigo: nuevoSubForm.rubroPadreCodigo || 'RUB-01',
          rubro: 'Rubro Principal (Suma de subrubros)',
          unidad: 'gl',
          cantidad: 0,
          precioUnitario: 0,
          avancePct: 0
        }
      ]);
    }

    const nuevoSubFila = {
      id: 'sub-' + Date.now(),
      codigo: nuevaReceta.codigo,
      nombre: `${nuevaReceta.rubro} (Privado · Pendiente Admin)`,
      unidad: nuevaReceta.unidad,
      cantidad: 1,
      precioUnitario: costoUnitarioEstimado || 50,
      recetaId: recetaIdNueva,
      scope: 'PRIVATE'
    };

    setSubrubrosPorItem((prev) => ({
      ...prev,
      [destinoId]: [...(prev[destinoId] || []), nuevoSubFila]
    }));
    setRubroDestinoId(destinoId);

    await registrarPropuestaEnNube({
      id: 'prop-' + Date.now(),
      status: 'PENDIENTE',
      ownerId,
      ownerEmail,
      ownerNombre,
      createdAt: new Date().toISOString(),
      receta: nuevaReceta,
      insumoPrivado: insumoPrivadoObj
    });

    setModalNuevoSubrubroOpen(false);
    setNuevoSubForm((p) => ({
      ...p,
      nombre: '',
      crearInsumoPrivado: false,
      insumoPrivadoNombre: ''
    }));
    mostrarToast('Sub-rubro privado creado y enviado a aprobación del Administrador');
  };

  const aprobarPropuestaAdmin = async (prop) => {
    const nextInsumos = [...(masterCatalog.insumos || [])];
    if (prop.insumoPrivado && !nextInsumos.some((i) => i.id === prop.insumoPrivado.id)) {
      nextInsumos.push({ ...prop.insumoPrivado, scope: 'GLOBAL', status: 'APROBADO' });
    }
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
      localStorage.setItem('presu_master_catalog_v2', JSON.stringify(nuevoCatalogo));
    }

    setProposals((prev) => prev.map((p) => (p.id === prop.id ? { ...p, status: 'APROBADO' } : p)));
    mostrarToast('Propuesta aprobada: ahora es de uso global para todos');
  };

  const crearNuevaObraCloud = async (enBlanco = true) => {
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
        proyecto: enBlanco ? `NUEVA OBRA #${nuevoCodigo}` : `VIVIENDA DEMO #${nuevoCodigo}`,
        superficie: 110
      },
      customInsumoPrices: {},
      customInsumosExtra: [],
      customRecetasExtra: [],
      recetaOverrides: {},
      itemsPresupuesto: enBlanco ? [] : INITIAL_ITEMS_PRESUPUESTO,
      detalleCalculadora: enBlanco ? {} : INITIAL_DETALLE_CALCULADORA,
      ganttPlan: enBlanco ? {} : INITIAL_GANTT,
      subrubrosPorItem: {},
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
    mostrarToast(`Obra #${nuevoCodigo} creada`);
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
      ['Codigo', 'Rubro', 'Unidad', 'Cantidad', 'PrecioUnitario', 'AvancePct', 'Subtotal'],
      ...itemsPresupuesto.map((it) => {
        const subs = subrubrosPorItem[it.id] || [];
        const base = (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
        const totalSub = subs.reduce((s, r) => s + (Number(r.cantidad) || 0) * (Number(r.precioUnitario) || 0), 0);
        return [
          it.codigo || '',
          `"${String(it.rubro || '').replace(/"/g, '""')}"`,
          it.unidad || '',
          it.cantidad || 0,
          it.precioUnitario || 0,
          it.avancePct || 0,
          base + totalSub
        ];
      })
    ];
    const csv = filas.map((r) => r.join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `presupuesto_${config.codigo || 'obra'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    mostrarToast('CSV exportado');
  };

  const factorRendimientoMO = useMemo(() => {
    const pct = Number(config.rendimientoMoPct);
    if (!Number.isFinite(pct) || pct <= 0) return 1;
    return 100 / pct;
  }, [config.rendimientoMoPct]);

  const factorDesperdicioMat = useMemo(() => {
    const pct = Number(config.desperdicioMatPct) || 0;
    return 1 + pct / 100;
  }, [config.desperdicioMatPct]);

  const resumenExcel = useMemo(() => {
    const insMap = new Map(insumosEfectivos.map((i) => [i.id, i]));
    const recMap = new Map(recetasEfectivas.map((r) => [r.id, r]));

    let totalHorasMO = 0;
    let totalMateriales = 0;
    let totalManoObra = 0;

    const acumularLinea = (cantidad, precioUnitario, recetaId) => {
      const cant = Number(cantidad) || 0;
      if (cant <= 0) return;
      const rec = recetaId ? recMap.get(recetaId) : null;

      if (rec && Array.isArray(rec.insumos) && rec.insumos.length > 0) {
        const horasRec = (Number(rec.rendimientoHs) || 0) * cant * factorRendimientoMO;
        totalHorasMO += horasRec;

        rec.insumos.forEach((comp) => {
          const ins = insMap.get(comp.insumoId);
          if (!ins) return;
          const esMO =
            normalizarTexto(ins.familia).includes('mano de obra') ||
            normalizarTexto(ins.unidad) === 'hs';
          const cantComp = Number(comp.cantidad) || 0;
          const precio = Number(ins.precioEfectivo ?? ins.precio) || 0;

          if (esMO) {
            totalManoObra += cantComp * cant * precio * factorRendimientoMO;
          } else {
            totalMateriales += cantComp * cant * precio * factorDesperdicioMat;
          }
        });
      } else {
        const horasRec = (Number(rec?.rendimientoHs) || 0) * cant * factorRendimientoMO;
        totalHorasMO += horasRec;
        const monto = cant * (Number(precioUnitario) || 0);
        const moEst = horasRec * (Number(insMap.get('ins-6')?.precioEfectivo) || 14);
        totalManoObra += moEst;
        totalMateriales += Math.max(0, monto * factorDesperdicioMat - moEst);
      }
    };

    itemsPresupuesto.forEach((it) => {
      acumularLinea(it.cantidad, it.precioUnitario, it.recetaId);
      (subrubrosPorItem[it.id] || []).forEach((sr) => {
        acumularLinea(sr.cantidad, sr.precioUnitario, sr.recetaId);
      });
    });

    return {
      totalHorasMO: Number(totalHorasMO.toFixed(1)),
      totalMateriales: Number(totalMateriales.toFixed(2)),
      totalManoObra: Number(totalManoObra.toFixed(2))
    };
  }, [
    itemsPresupuesto,
    subrubrosPorItem,
    insumosEfectivos,
    recetasEfectivas,
    factorRendimientoMO,
    factorDesperdicioMat
  ]);

  const subtotalDirecto = useMemo(
    () =>
      itemsPresupuesto.reduce((acc, it) => {
        const subs = subrubrosPorItem[it.id] || [];
        const base = (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
        const totalSub = subs.reduce((s, r) => s + (Number(r.cantidad) || 0) * (Number(r.precioUnitario) || 0), 0);
        const factorTipo =
          (config.tipoObra || 'CONTRATO') === 'ADMINISTRACION'
            ? factorDesperdicioMat
            : (factorDesperdicioMat + factorRendimientoMO) / 2;
        return acc + (base + totalSub) * factorTipo;
      }, 0),
    [itemsPresupuesto, subrubrosPorItem, config.tipoObra, factorDesperdicioMat, factorRendimientoMO]
  );

  const catalogoSugerenciasSubrubros = useMemo(() => {
    const base = [
      ...recetasEfectivas.map((r) => ({
        id: `rec-${r.id}`,
        codigo: r.codigo,
        nombre: r.rubro,
        unidad: r.unidad || 'm²',
        rendimientoHs: r.rendimientoHs || 0,
        scope: r.scope || 'GLOBAL',
        precioUnitario: recetaOverrides[r.id] ?? 150,
        rubroSugerido: r.rubroPadreCodigo || (r.codigo?.startsWith('SUB-REV') ? 'RUB-03' : r.codigo?.startsWith('SUB-MURO') ? 'RUB-02' : r.codigo)
      })),
      ...insumosEfectivos.map((i) => ({
        id: `ins-${i.id}`,
        codigo: i.codigo,
        nombre: i.nombre,
        unidad: i.unidad || 'u',
        rendimientoHs: 0,
        scope: i.scope || 'GLOBAL',
        precioUnitario: i.precioEfectivo ?? i.precio ?? 25,
        rubroSugerido: i.familia === 'Hormigones' ? 'RUB-01' : i.familia === 'Mampostería' ? 'RUB-02' : 'RUB-03'
      }))
    ];
    const q = normalizarTexto(busquedaSubrubro);
    if (!q) return base.slice(0, 8);
    return base.filter((x) => normalizarTexto(`${x.codigo || ''} ${x.nombre || ''}`).includes(q));
  }, [recetasEfectivas, insumosEfectivos, recetaOverrides, busquedaSubrubro]);

  const cantidadCalculadaMat = useMemo(() => {
    const area = (Number(calcMat.largoM) || 0) * (Number(calcMat.anchoM) || 0);
    const baseQty = calcMat.unidad === 'm³' ? area * (Number(calcMat.espesorM) || 0) : area;
    return Number((baseQty * (1 + (Number(calcMat.desperdicioPct) || 0) / 100)).toFixed(2));
  }, [calcMat]);

  const calcularCantidadRenglon = (renglon, unidad) => {
    const u = normalizarTexto(unidad || 'm²');
    const ancho = Number(renglon.ancho) || 0;
    const largo = Number(renglon.largo) || 0;
    const alto = Number(renglon.alto) || 0;
    const mult = Number(renglon.multiplicador) || 1;

    let base = 0;
    if (u.includes('m3') || u.includes('m³')) {
      base = ancho * largo * alto;
    } else if (u.includes('m2') || u.includes('m²')) {
      base = ancho > 0 && largo > 0 ? ancho * largo : largo > 0 && alto > 0 ? largo * alto : ancho || largo || alto;
    } else if (u.includes('ml') || u.includes('m')) {
      base = largo || ancho || alto;
    } else {
      const dims = [ancho, largo, alto].filter((v) => v > 0);
      base = dims.length ? dims.reduce((a, b) => a * b, 1) : 1;
    }
    return Number((base * mult).toFixed(2));
  };

  const renglonesPorRubro = useMemo(
    () => detalleCalculadora?.renglonesPorRubro || {},
    [detalleCalculadora]
  );

  const obtenerRenglonesRubro = (rubroObj) => {
    if (!rubroObj) return [];
    const existentes = renglonesPorRubro[rubroObj.id];
    if (Array.isArray(existentes) && existentes.length > 0) return existentes;
    return [
      {
        id: 'rng-init',
        referencia: rubroObj.rubro || 'Tramo principal',
        ancho: 1,
        largo: Number(rubroObj.cantidad) || 1,
        alto: 1,
        multiplicador: 1,
        unidad: rubroObj.unidad || 'm²'
      }
    ];
  };

  const agregarRenglonCalculadoraRubro = (rubroObj) => {
    if (!rubroObj) return;
    const actuales = obtenerRenglonesRubro(rubroObj);
    const nuevoRenglon = {
      id: 'rng-' + Date.now(),
      referencia: `Renglón ${actuales.length + 1}`,
      ancho: 0,
      largo: 0,
      alto: 0,
      multiplicador: 1,
      unidad: rubroObj.unidad || 'm²'
    };
    setDetalleCalculadora((prev) => ({
      ...prev,
      renglonesPorRubro: {
        ...(prev.renglonesPorRubro || {}),
        [rubroObj.id]: [...actuales, nuevoRenglon]
      }
    }));
  };

  const actualizarRenglonCalculadoraRubro = (rubroId, renglonId, campo, valor) => {
    const rubroObj = itemsPresupuesto.find((i) => i.id === rubroId);
    const actuales = obtenerRenglonesRubro(rubroObj);
    const next = actuales.map((r) => (r.id === renglonId ? { ...r, [campo]: valor } : r));
    setDetalleCalculadora((prev) => ({
      ...prev,
      renglonesPorRubro: {
        ...(prev.renglonesPorRubro || {}),
        [rubroId]: next
      }
    }));
  };

  const eliminarRenglonCalculadoraRubro = (rubroId, renglonId) => {
    const rubroObj = itemsPresupuesto.find((i) => i.id === rubroId);
    const actuales = obtenerRenglonesRubro(rubroObj);
    const next = actuales.filter((r) => r.id !== renglonId);
    setDetalleCalculadora((prev) => ({
      ...prev,
      renglonesPorRubro: {
        ...(prev.renglonesPorRubro || {}),
        [rubroId]: next
      }
    }));
  };

  const calcularYEnviarRenglonesAlPresupuesto = (rubroObj, cerrarInline = false) => {
    if (!rubroObj) return;
    const actuales = obtenerRenglonesRubro(rubroObj);
    const totalCalculado = actuales.reduce(
      (acc, r) => acc + calcularCantidadRenglon(r, rubroObj.unidad),
      0
    );
    const totalRedondeado = Number(totalCalculado.toFixed(2));

    setDetalleCalculadora((prev) => ({
      ...prev,
      renglonesPorRubro: {
        ...(prev.renglonesPorRubro || {}),
        [rubroObj.id]: actuales
      }
    }));

    setItemsPresupuesto((prev) =>
      prev.map((it) => (it.id === rubroObj.id ? { ...it, cantidad: totalRedondeado } : it))
    );
    if (cerrarInline) setRubroCalcInlineId(null);
    setVistaActiva(0);
    mostrarToast(`Calculado y guardado en ${rubroObj.codigo || 'rubro'}: ${totalRedondeado} ${rubroObj.unidad || 'u'}`);
  };

  const agregarSubrubroDesdeCalculadora = (sugerenciaSeleccionada = null) => {
    let destinoId = rubroDestinoId || itemsPresupuesto[0]?.id;

    if (!destinoId) {
      const nuevoPadreId = 'it-padre-' + Date.now();
      const padreInicial = {
        id: nuevoPadreId,
        codigo: 'RUB-01',
        rubro: 'Rubro Principal (Suma de subrubros)',
        unidad: 'gl',
        cantidad: 0,
        precioUnitario: 0,
        avancePct: 0
      };
      setItemsPresupuesto([padreInicial]);
      destinoId = nuevoPadreId;
      setRubroDestinoId(nuevoPadreId);
    }

    const nombreSub =
      sugerenciaSeleccionada?.nombre ||
      busquedaSubrubro.trim() ||
      'Subrubro calculado de materiales';
    const unidadSub = sugerenciaSeleccionada?.unidad || calcMat.unidad || 'm²';
    const precioSub =
      sugerenciaSeleccionada?.precioUnitario !== undefined
        ? Number(sugerenciaSeleccionada.precioUnitario) || 0
        : Number(calcMat.precioUnitario) || 0;
    const cantSub = cantidadCalculadaMat > 0 ? cantidadCalculadaMat : 1;

    const nuevoSub = {
      id: 'sub-' + Date.now(),
      codigo: sugerenciaSeleccionada?.codigo || 'SUB',
      nombre: nombreSub,
      unidad: unidadSub,
      cantidad: cantSub,
      precioUnitario: precioSub,
      scope: sugerenciaSeleccionada?.scope || 'GLOBAL'
    };

    setSubrubrosPorItem((prev) => ({
      ...prev,
      [destinoId]: [...(prev[destinoId] || []), nuevoSub]
    }));
    mostrarToast('Subrubro agregado debajo del rubro seleccionado');
  };

  const limpiarFormularioPresupuesto = () => {
    setItemsPresupuesto([]);
    setSubrubrosPorItem({});
    setFiltroRubro('');
    setBusquedaSubrubro('');
    setRubroCalcId(null);
    setRubroCalcInlineId(null);
    mostrarToast('Formulario limpiado');
  };

  const gastosGenerales = subtotalDirecto * ((Number(config.gastosGeneralesPct) || 0) / 100);
  const beneficio = (subtotalDirecto + gastosGenerales) * ((Number(config.beneficioPct) || 0) / 100);
  const netoConMargen = subtotalDirecto + gastosGenerales + beneficio;
  const ivaBase =
    (config.tipoObra || 'CONTRATO') === 'ADMINISTRACION'
      ? subtotalDirecto * factorDesperdicioMat
      : netoConMargen;
  const iva = ivaBase * ((Number(config.ivaPct) || 0) / 100);
  const totalFinal = netoConMargen + iva;

  const avanceGlobalPct = useMemo(() => {
    if (!itemsPresupuesto.length || subtotalDirecto <= 0) return 0;
    const ponderado = itemsPresupuesto.reduce((acc, it) => {
      const subs = subrubrosPorItem[it.id] || [];
      const base = (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
      const totalSub = subs.reduce((s, r) => s + (Number(r.cantidad) || 0) * (Number(r.precioUnitario) || 0), 0);
      return acc + (base + totalSub) * ((Number(it.avancePct) || 0) / 100);
    }, 0);
    return Math.round((ponderado / subtotalDirecto) * 100);
  }, [itemsPresupuesto, subrubrosPorItem, subtotalDirecto]);

  const propuestasPendientesCount = useMemo(
    () => proposals.filter((p) => p.status === 'PENDIENTE').length,
    [proposals]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
        <div className="flex items-center gap-3 text-sm">
          <Cloud className="w-5 h-5 animate-pulse text-blue-400" />
          Cargando entorno de presupuestos...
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
                localStorage.setItem('presu_reg_users_v2', JSON.stringify(next));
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
    { id: 0, label: 'Presupuesto', icon: FileText },
    { id: 1, label: 'Calculadora', icon: Calculator },
    { id: 2, label: 'Insumos', icon: Package },
    { id: 3, label: 'Recetas', icon: Layers },
    { id: 4, label: 'Cronograma Gantt', icon: CalendarRange },
    ...(isAdminSession ? [{ id: 5, label: `Admin${propuestasPendientesCount ? ` (${propuestasPendientesCount})` : ''}`, icon: ShieldCheck }] : [])
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30 print:hidden">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow">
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
                <span className="inline-flex items-center gap-1">
                  {syncState === 'guardando' && <Cloud className="w-3.5 h-3.5 text-amber-400 animate-pulse" />}
                  {syncState === 'sincronizado' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  {syncState === 'error' && <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />}
                  {syncState === 'guardando' ? 'Guardando...' : syncState === 'error' ? 'Error sync' : 'Sincronizado'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setModalMisObrasOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <FolderOpen className="w-4 h-4 text-blue-400" />
              Mis Obras ({userWorks.length})
            </button>
            <button
              onClick={exportarCSV}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-amber-400" />
              CSV
            </button>
            <button
              onClick={() => {
                setPlacaManualIdx(0);
                setModalManualOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              Guía
            </button>
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              Imprimir
            </button>
            <button
              onClick={() => {
                setCurrentAccount(null);
                setIsAdminSession(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              Salir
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
                onClick={() => setVistaActiva(item.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition ${
                  active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {Icon && <Icon className="w-4 h-4" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-6">
        {vistaActiva !== 5 && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard label="Costo Directo" value={formatMoney(subtotalDirecto, config.moneda)} sub={`${itemsPresupuesto.length} rubros`} />
            <KpiCard label="Neto c/ GG y Beneficio" value={formatMoney(netoConMargen, config.moneda)} sub={`GG ${config.gastosGeneralesPct}% · Ben ${config.beneficioPct}%`} />
            <KpiCard label={`Total Final (IVA ${config.ivaPct}%)`} value={formatMoney(totalFinal, config.moneda)} sub={`${config.superficie || 0} m² declarados`} highlight />
            <KpiCard label="Avance Ponderado" value={`${avanceGlobalPct}%`} sub={`Vigencia ${config.vigenciaDias} días`} />
          </section>
        )}

        {vistaActiva === 0 && (
          <section className="space-y-4">
            <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-300">
                  Datos de Obra e Indicadores Globales (aplican a todos los rubros)
                </span>
                <span className="text-[11px] text-slate-400">
                  Rend. MO: {config.rendimientoMoPct}% (x{factorRendimientoMO.toFixed(2)}) · Desp. Mat: +{config.desperdicioMatPct || 0}% · Tipo: {config.tipoObra || 'CONTRATO'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Cliente</label>
                  <input
                    value={config.comitente || ''}
                    onChange={(e) => setConfig({ ...config, comitente: e.target.value })}
                    placeholder="Nombre del cliente"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Domicilio</label>
                  <input
                    value={config.domicilio || ''}
                    onChange={(e) => setConfig({ ...config, domicilio: e.target.value })}
                    placeholder="Dirección de obra"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Tel</label>
                  <input
                    value={config.telefono || ''}
                    onChange={(e) => setConfig({ ...config, telefono: e.target.value })}
                    placeholder="Teléfono"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Correo</label>
                  <input
                    value={config.correo || ''}
                    onChange={(e) => setConfig({ ...config, correo: e.target.value })}
                    placeholder="correo@cliente.com"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Superficie (m²)</label>
                  <input
                    type="number"
                    value={config.superficie}
                    onChange={(e) => setConfig({ ...config, superficie: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Tipo de Obra</label>
                  <select
                    value={config.tipoObra || 'CONTRATO'}
                    onChange={(e) => setConfig({ ...config, tipoObra: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-2.5 py-2 text-sm"
                  >
                    <option value="ADMINISTRACION">Administración</option>
                    <option value="CONTRATO">Contrato</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">IVA (%)</label>
                  <input
                    type="number"
                    value={config.ivaPct}
                    onChange={(e) => setConfig({ ...config, ivaPct: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Beneficio (%)</label>
                  <input
                    type="number"
                    value={config.beneficioPct}
                    onChange={(e) => setConfig({ ...config, beneficioPct: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Rendimiento MO %</label>
                  <input
                    type="number"
                    value={config.rendimientoMoPct ?? 100}
                    onChange={(e) => setConfig({ ...config, rendimientoMoPct: Number(e.target.value) || 100 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Desperdicio Mat. %</label>
                  <input
                    type="number"
                    value={config.desperdicioMatPct ?? 0}
                    onChange={(e) => setConfig({ ...config, desperdicioMatPct: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 uppercase">Moneda</label>
                  <select
                    value={config.moneda || 'USD'}
                    onChange={(e) => setConfig({ ...config, moneda: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 text-white px-2.5 py-2 text-sm"
                  >
                    <option value="USD">USD</option>
                    <option value="ARS">ARS</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-bold text-slate-800">Cómputo y Presupuesto Editable</h2>
                  <input
                    value={filtroRubro}
                    onChange={(e) => setFiltroRubro(e.target.value)}
                    placeholder="Buscar rubro o subrubro..."
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-64"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                    Horas MO: <strong>{resumenExcel.totalHorasMO} hs</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold">
                    Materiales: <strong>{formatMoney(resumenExcel.totalMateriales, config.moneda)}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 font-semibold">
                    Mano de Obra: <strong>{formatMoney(resumenExcel.totalManoObra, config.moneda)}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalNuevoSubrubroOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Sub-rubro nuevo / privado
                  </button>
                  <button
                    type="button"
                    onClick={limpiarFormularioPresupuesto}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Limpiar formulario
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b">
                    <tr>
                      <th className="text-left px-4 py-3">Rubro Principal / Subrubros</th>
                      <th className="text-center px-3 py-3 w-24">Unidad</th>
                      <th className="text-right px-3 py-3 w-28">Cantidad</th>
                      <th className="text-right px-3 py-3 w-32">Precio Unit.</th>
                      <th className="text-right px-3 py-3 w-28">Avance %</th>
                      <th className="text-right px-4 py-3 w-36">Subtotal</th>
                      <th className="w-24 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {itemsPresupuesto
                      .filter((it) => {
                        const q = normalizarTexto(filtroRubro);
                        if (!q) return true;
                        const matchPadre = normalizarTexto(`${it.codigo || ''} ${it.rubro || ''}`).includes(q);
                        const matchSub = (subrubrosPorItem[it.id] || []).some((sr) =>
                          normalizarTexto(`${sr.codigo || ''} ${sr.nombre || ''}`).includes(q)
                        );
                        return matchPadre || matchSub;
                      })
                      .map((item) => {
                        const subs = subrubrosPorItem[item.id] || [];
                        const subBase = (Number(item.cantidad) || 0) * (Number(item.precioUnitario) || 0);
                        const subHijos = subs.reduce(
                          (s, r) => s + (Number(r.cantidad) || 0) * (Number(r.precioUnitario) || 0),
                          0
                        );
                        const sub = subBase + subHijos;
                        return (
                          <React.Fragment key={item.id}>
                            <tr className="hover:bg-slate-50/70 bg-slate-50/40">
                              <td className="px-4 py-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                                    {item.codigo || 'RUB'}
                                  </span>
                                  <input
                                    value={item.rubro}
                                    onChange={(e) =>
                                      setItemsPresupuesto((prev) =>
                                        prev.map((x) => (x.id === item.id ? { ...x, rubro: e.target.value } : x))
                                      )
                                    }
                                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold"
                                  />
                                </div>
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  value={item.unidad}
                                  onChange={(e) =>
                                    setItemsPresupuesto((prev) =>
                                      prev.map((x) => (x.id === item.id ? { ...x, unidad: e.target.value } : x))
                                    )
                                  }
                                  className="w-full text-center rounded-lg border border-slate-200 bg-white px-2 py-1.5"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  value={item.cantidad}
                                  onChange={(e) =>
                                    setItemsPresupuesto((prev) =>
                                      prev.map((x) =>
                                        x.id === item.id ? { ...x, cantidad: Number(e.target.value) || 0 } : x
                                      )
                                    )
                                  }
                                  className="w-full text-right rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  value={item.precioUnitario}
                                  onChange={(e) =>
                                    setItemsPresupuesto((prev) =>
                                      prev.map((x) =>
                                        x.id === item.id ? { ...x, precioUnitario: Number(e.target.value) || 0 } : x
                                      )
                                    )
                                  }
                                  className="w-full text-right rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={item.avancePct || 0}
                                  onChange={(e) =>
                                    setItemsPresupuesto((prev) =>
                                      prev.map((x) =>
                                        x.id === item.id
                                          ? { ...x, avancePct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }
                                          : x
                                      )
                                    )
                                  }
                                  className="w-full text-right rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                                />
                              </td>
                              <td className="px-4 py-2 text-right font-bold text-slate-900">
                                {formatMoney(sub, config.moneda)}
                                {subHijos > 0 && (
                                  <div className="text-[10px] font-normal text-blue-600">
                                    incl. subrubros {formatMoney(subHijos, config.moneda)}
                                  </div>
                                )}
                              </td>
                              <td className="px-2 py-2 text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRubroDestinoId(item.id);
                                    setRubroCalcInlineId((prev) => (prev === item.id ? null : item.id));
                                  }}
                                  className={`p-1.5 rounded-lg ${
                                    rubroCalcInlineId === item.id
                                      ? 'text-emerald-700 bg-emerald-50'
                                      : 'text-slate-400 hover:text-emerald-600'
                                  }`}
                                  title="Calculadora de metrajes del rubro"
                                >
                                  <Calculator className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setItemsPresupuesto((prev) => {
                                      const idx = prev.findIndex((x) => x.id === item.id);
                                      const copia = { ...item, id: 'it-' + Date.now(), rubro: `${item.rubro} (copia)` };
                                      const next = [...prev];
                                      next.splice(idx + 1, 0, copia);
                                      return next;
                                    })
                                  }
                                  className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg"
                                  title="Duplicar rubro"
                                >
                                  <Copy className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setItemsPresupuesto((prev) => prev.filter((x) => x.id !== item.id))}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                                  title="Eliminar rubro"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                            {rubroCalcInlineId === item.id && (
                              <tr className="bg-emerald-50/50 border-b border-emerald-200">
                                <td colSpan={7} className="px-4 py-3 space-y-2.5">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-emerald-900">
                                      Calculadora de metrajes — {item.codigo} {item.rubro} (Unidad: {item.unidad || 'm²'})
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setRubroCalcInlineId(null)}
                                      className="text-slate-500 hover:text-slate-800 font-semibold"
                                    >
                                      Ocultar
                                    </button>
                                  </div>
                                  {(() => {
                                    const u = item.unidad || 'm²';
                                    const uNorm = normalizarTexto(u);
                                    const esM3 = uNorm.includes('m3') || uNorm.includes('m³');
                                    const esM2 = uNorm.includes('m2') || uNorm.includes('m²');
                                    const renglones = obtenerRenglonesRubro(item);
                                    const sumaR = renglones.reduce(
                                      (acc, r) => acc + calcularCantidadRenglon(r, u),
                                      0
                                    );

                                    return (
                                      <div className="space-y-2">
                                        {renglones.map((rng) => {
                                          const cantR = calcularCantidadRenglon(rng, u);
                                          return (
                                            <div key={rng.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                                              <input
                                                value={rng.referencia || ''}
                                                onChange={(e) =>
                                                  actualizarRenglonCalculadoraRubro(item.id, rng.id, 'referencia', e.target.value)
                                                }
                                                placeholder="Referencia"
                                                className="col-span-3 rounded border bg-white px-2 py-1.5"
                                              />
                                              <input
                                                value={u}
                                                readOnly
                                                className="col-span-1 rounded border bg-slate-100 text-center py-1.5 font-semibold text-slate-600"
                                              />
                                              {(esM3 || esM2) && (
                                                <input
                                                  type="number"
                                                  step="0.01"
                                                  value={rng.ancho ?? 0}
                                                  onChange={(e) =>
                                                    actualizarRenglonCalculadoraRubro(
                                                      item.id,
                                                      rng.id,
                                                      'ancho',
                                                      Number(e.target.value) || 0
                                                    )
                                                  }
                                                  placeholder="Ancho"
                                                  className="col-span-2 rounded border bg-white px-2 py-1.5 text-right"
                                                />
                                              )}
                                              <input
                                                type="number"
                                                step="0.01"
                                                value={rng.largo ?? 0}
                                                onChange={(e) =>
                                                  actualizarRenglonCalculadoraRubro(
                                                    item.id,
                                                    rng.id,
                                                    'largo',
                                                    Number(e.target.value) || 0
                                                  )
                                                }
                                                placeholder="Largo"
                                                className="col-span-2 rounded border bg-white px-2 py-1.5 text-right"
                                              />
                                              {esM3 && (
                                                <input
                                                  type="number"
                                                  step="0.01"
                                                  value={rng.alto ?? 0}
                                                  onChange={(e) =>
                                                    actualizarRenglonCalculadoraRubro(
                                                      item.id,
                                                      rng.id,
                                                      'alto',
                                                      Number(e.target.value) || 0
                                                    )
                                                  }
                                                  placeholder="Alto"
                                                  className="col-span-1 rounded border bg-white px-2 py-1.5 text-right"
                                                />
                                              )}
                                              <div className="col-span-2 rounded border bg-white px-2 py-1.5 text-right font-bold text-slate-900">
                                                {cantR.toFixed(2)} {u}
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => eliminarRenglonCalculadoraRubro(item.id, rng.id)}
                                                className="col-span-1 text-rose-600 hover:text-rose-800 justify-self-center"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          );
                                        })}
                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                                          <span className="font-semibold text-slate-700">
                                            Total renglones: <strong>{sumaR.toFixed(2)} {u}</strong>
                                          </span>
                                          <div className="flex items-center gap-2">
                                            <button
                                              type="button"
                                              onClick={() => agregarRenglonCalculadoraRubro(item)}
                                              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-semibold"
                                            >
                                              + Agregar
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => calcularYEnviarRenglonesAlPresupuesto(item, true)}
                                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                                            >
                                              Calcular
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })()}
                                </td>
                              </tr>
                            )}
                            <tr className="bg-white">
                              <td colSpan={7} className="px-6 py-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 mb-1.5">
                                  <span className="font-semibold">
                                    Subrubros de {item.codigo || 'Rubro'} ({subs.length}) · Suma subrubros:{' '}
                                    <strong className="text-slate-900">{formatMoney(subHijos, config.moneda)}</strong>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRubroDestinoId(item.id);
                                      setSubrubrosPorItem((prev) => ({
                                        ...prev,
                                        [item.id]: [
                                          ...(prev[item.id] || []),
                                          { id: 'sub-' + Date.now(), codigo: 'SUB', nombre: 'Nuevo subrubro', unidad: 'm²', cantidad: 1, precioUnitario: 50 }
                                        ]
                                      }));
                                    }}
                                    className="text-blue-600 hover:underline font-semibold"
                                  >
                                    + Subrubro aquí
                                  </button>
                                </div>
                                {subs.map((sr) => (
                                  <div key={sr.id} className="grid grid-cols-12 gap-2 items-center py-1 text-xs">
                                    <div className="col-span-6 flex items-center gap-1.5">
                                      <input
                                        value={sr.nombre}
                                        onChange={(e) =>
                                          setSubrubrosPorItem((prev) => ({
                                            ...prev,
                                            [item.id]: (prev[item.id] || []).map((r) =>
                                              r.id === sr.id ? { ...r, nombre: e.target.value } : r
                                            )
                                          }))
                                        }
                                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1"
                                      />
                                      {sr.scope === 'PRIVATE' && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold shrink-0">
                                          Privado
                                        </span>
                                      )}
                                    </div>
                                    <input
                                      type="number"
                                      value={sr.cantidad}
                                      onChange={(e) =>
                                        setSubrubrosPorItem((prev) => ({
                                          ...prev,
                                          [item.id]: (prev[item.id] || []).map((r) =>
                                            r.id === sr.id ? { ...r, cantidad: Number(e.target.value) || 0 } : r
                                          )
                                        }))
                                      }
                                      className="col-span-2 text-right rounded border border-slate-200 bg-slate-50 px-2 py-1"
                                    />
                                    <input
                                      type="number"
                                      value={sr.precioUnitario}
                                      onChange={(e) =>
                                        setSubrubrosPorItem((prev) => ({
                                          ...prev,
                                          [item.id]: (prev[item.id] || []).map((r) =>
                                            r.id === sr.id ? { ...r, precioUnitario: Number(e.target.value) || 0 } : r
                                          )
                                        }))
                                      }
                                      className="col-span-3 text-right rounded border border-slate-200 bg-slate-50 px-2 py-1"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSubrubrosPorItem((prev) => ({
                                          ...prev,
                                          [item.id]: (prev[item.id] || []).filter((r) => r.id !== sr.id)
                                        }))
                                      }
                                      className="col-span-1 text-rose-500 hover:text-rose-700 justify-self-center"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </td>
                            </tr>
                          </React.Fragment>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-4 bg-slate-50 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                    <select
                      value={rubroDestinoId || itemsPresupuesto[0]?.id || ''}
                      onChange={(e) => setRubroDestinoId(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
                    >
                      {itemsPresupuesto.map((it) => (
                        <option key={it.id} value={it.id}>
                          Rubro destino: {it.codigo} — {it.rubro}
                        </option>
                      ))}
                    </select>
                    <div className="relative flex-1 min-w-[220px]">
                      <input
                        value={busquedaSubrubro}
                        onChange={(e) => setBusquedaSubrubro(e.target.value)}
                        placeholder="Buscador con filtro inteligente (ej: muro, revoque, cemento)..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => agregarSubrubroDesdeCalculadora(null)}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    + Agregar subrubro
                  </button>
                </div>

                {busquedaSubrubro.trim().length > 0 && (
                  <div className="bg-white rounded-xl border border-slate-200 p-2 space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500 px-2">
                      Coincidencias inteligentes ({catalogoSugerenciasSubrubros.length}) — clic para ubicar debajo del rubro correspondiente:
                    </div>
                    {catalogoSugerenciasSubrubros.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-slate-400 flex items-center justify-between">
                        <span>Sin coincidencias para "{busquedaSubrubro}".</span>
                        <button
                          type="button"
                          onClick={() => {
                            setNuevoSubForm((p) => ({ ...p, nombre: busquedaSubrubro }));
                            setModalNuevoSubrubroOpen(true);
                          }}
                          className="text-indigo-600 font-semibold hover:underline"
                        >
                          Crear sub-rubro privado con este nombre
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto">
                        {catalogoSugerenciasSubrubros.map((sug) => (
                          <button
                            key={sug.id}
                            type="button"
                            onClick={() => {
                              const matchPadre = itemsPresupuesto.find((it) => it.codigo === sug.rubroSugerido);
                              if (matchPadre) setRubroDestinoId(matchPadre.id);
                              setCalcMat((prev) => ({
                                ...prev,
                                unidad: sug.unidad || prev.unidad,
                                precioUnitario: sug.precioUnitario || prev.precioUnitario
                              }));
                              agregarSubrubroDesdeCalculadora(sug);
                            }}
                            className="text-left px-3 py-2 rounded-lg hover:bg-blue-50 border border-slate-100 flex items-center justify-between text-xs"
                          >
                            <span className="font-medium text-slate-800 truncate">
                              <strong className="text-blue-600 mr-1.5">{sug.codigo}</strong>
                              {sug.nombre}
                            </span>
                            <span className="text-slate-500 ml-2 shrink-0">
                              {formatMoney(sug.precioUnitario, config.moneda)}/{sug.unidad}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="bg-white rounded-xl border border-slate-200 p-3 grid grid-cols-2 sm:grid-cols-6 gap-2 items-end text-xs">
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Largo (m)</label>
                    <input
                      type="number"
                      value={calcMat.largoM}
                      onChange={(e) => setCalcMat((p) => ({ ...p, largoM: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Ancho (m)</label>
                    <input
                      type="number"
                      value={calcMat.anchoM}
                      onChange={(e) => setCalcMat((p) => ({ ...p, anchoM: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Espesor (m)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={calcMat.espesorM}
                      onChange={(e) => setCalcMat((p) => ({ ...p, espesorM: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Desperdicio %</label>
                    <input
                      type="number"
                      value={calcMat.desperdicioPct}
                      onChange={(e) => setCalcMat((p) => ({ ...p, desperdicioPct: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Precio Unit.</label>
                    <input
                      type="number"
                      value={calcMat.precioUnitario}
                      onChange={(e) => setCalcMat((p) => ({ ...p, precioUnitario: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => agregarSubrubroDesdeCalculadora(null)}
                    className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    Agregar a presupuesto ({cantidadCalculadaMat} {calcMat.unidad})
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {vistaActiva === 1 && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            {(() => {
              const rubroObjetivo =
                itemsPresupuesto.find((i) => i.id === rubroCalcId) || itemsPresupuesto[0] || null;
              const unidadObjetivo = rubroObjetivo?.unidad || 'm²';
              const renglones = rubroObjetivo ? obtenerRenglonesRubro(rubroObjetivo) : [];
              const sumaRenglones = renglones.reduce(
                (acc, r) => acc + calcularCantidadRenglon(r, unidadObjetivo),
                0
              );

              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-800">
                        Calculadora por Rubro — {rubroObjetivo ? `${rubroObjetivo.codigo || ''} ${rubroObjetivo.rubro}` : 'Sin rubro'}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Unidad automática: <strong className="text-blue-600">{unidadObjetivo}</strong> · Los renglones quedan guardados en la obra.
                      </p>
                    </div>
                    {itemsPresupuesto.length > 0 && (
                      <select
                        value={rubroObjetivo?.id || ''}
                        onChange={(e) => setRubroCalcId(e.target.value)}
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"
                      >
                        {itemsPresupuesto.map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.codigo} — {it.rubro} ({it.unidad})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {!rubroObjetivo ? (
                    <div className="text-sm text-slate-500 bg-slate-50 rounded-xl p-4 border">
                      Agregá al menos un rubro en la pestaña Presupuesto para calcular sus renglones.
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto border rounded-xl">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                            <tr>
                              <th className="text-left px-3 py-2.5">Referencia</th>
                              <th className="text-center px-2 py-2.5 w-20">Unidad</th>
                              <th className="text-right px-2 py-2.5 w-24">Ancho</th>
                              <th className="text-right px-2 py-2.5 w-24">Largo</th>
                              <th className="text-right px-2 py-2.5 w-24">Alto</th>
                              <th className="text-right px-2 py-2.5 w-28">Cantidad</th>
                              <th className="text-center px-2 py-2.5 w-14"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {renglones.map((rng) => {
                              const cantRng = calcularCantidadRenglon(rng, unidadObjetivo);
                              return (
                                <tr key={rng.id} className="bg-white">
                                  <td className="px-3 py-2">
                                    <input
                                      value={rng.referencia || ''}
                                      onChange={(e) =>
                                        actualizarRenglonCalculadoraRubro(
                                          rubroObjetivo.id,
                                          rng.id,
                                          'referencia',
                                          e.target.value
                                        )
                                      }
                                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                                    />
                                  </td>
                                  <td className="px-2 py-2 text-center font-semibold text-slate-600">
                                    {unidadObjetivo}
                                  </td>
                                  <td className="px-2 py-2">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={rng.ancho ?? 0}
                                      onChange={(e) =>
                                        actualizarRenglonCalculadoraRubro(
                                          rubroObjetivo.id,
                                          rng.id,
                                          'ancho',
                                          Number(e.target.value) || 0
                                        )
                                      }
                                      className="w-full text-right rounded-lg border border-slate-200 px-2 py-1.5"
                                    />
                                  </td>
                                  <td className="px-2 py-2">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={rng.largo ?? 0}
                                      onChange={(e) =>
                                        actualizarRenglonCalculadoraRubro(
                                          rubroObjetivo.id,
                                          rng.id,
                                          'largo',
                                          Number(e.target.value) || 0
                                        )
                                      }
                                      className="w-full text-right rounded-lg border border-slate-200 px-2 py-1.5"
                                    />
                                  </td>
                                  <td className="px-2 py-2">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={rng.alto ?? 0}
                                      onChange={(e) =>
                                        actualizarRenglonCalculadoraRubro(
                                          rubroObjetivo.id,
                                          rng.id,
                                          'alto',
                                          Number(e.target.value) || 0
                                        )
                                      }
                                      className="w-full text-right rounded-lg border border-slate-200 px-2 py-1.5"
                                    />
                                  </td>
                                  <td className="px-2 py-2 text-right font-bold text-slate-900">
                                    {cantRng.toFixed(2)} {unidadObjetivo}
                                  </td>
                                  <td className="px-2 py-2 text-center">
                                    <button
                                      type="button"
                                      onClick={() => eliminarRenglonCalculadoraRubro(rubroObjetivo.id, rng.id)}
                                      className="p-1 text-rose-500 hover:text-rose-700"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 rounded-xl p-4 border border-slate-200">
                        <div className="text-sm text-slate-700">
                          Suma de renglones: <strong>{sumaRenglones.toFixed(2)} {unidadObjetivo}</strong>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => agregarRenglonCalculadoraRubro(rubroObjetivo)}
                            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Plus className="w-4 h-4" />
                            Agregar renglón
                          </button>
                          <button
                            type="button"
                            onClick={() => calcularYEnviarRenglonesAlPresupuesto(rubroObjetivo)}
                            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                          >
                            Calcular y aplicar al presupuesto
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </>
              );
            })()}
          </section>
        )}

        {vistaActiva === 2 && (
          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <h2 className="font-bold text-slate-800">Catálogo de Insumos y Precios</h2>
              <button
                type="button"
                onClick={() => {
                  const nuevo = {
                    id: 'ins-extra-' + Date.now(),
                    codigo: `MAT-${insumosEfectivos.length + 1}`,
                    familia: 'Varios',
                    nombre: 'Nuevo insumo privado de obra',
                    unidad: 'u',
                    precio: 25,
                    vigenciaDias: 60,
                    actualizado: HOY_ISO,
                    scope: 'PRIVATE',
                    ownerId: currentAccount?.id
                  };
                  setCustomInsumosExtra((prev) => [...prev, nuevo]);
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Nuevo Insumo Privado
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                  <tr>
                    <th className="text-left px-4 py-3">Insumo</th>
                    <th className="text-left px-3 py-3">Familia</th>
                    <th className="text-center px-3 py-3">Alcance</th>
                    <th className="text-center px-3 py-3">Unidad</th>
                    <th className="text-right px-4 py-3">Precio (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {insumosEfectivos.map((ins) => (
                    <tr key={ins.id}>
                      <td className="px-4 py-2 font-medium">{ins.nombre}</td>
                      <td className="px-3 py-2 text-slate-500">{ins.familia}</td>
                      <td className="px-3 py-2 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            ins.scope === 'PRIVATE' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {ins.scope === 'PRIVATE' ? 'Privado' : 'Global'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center">{ins.unidad}</td>
                      <td className="px-4 py-2 text-right">
                        <input
                          type="number"
                          step="0.1"
                          value={ins.precioEfectivo}
                          onChange={(e) =>
                            setCustomInsumoPrices((prev) => ({
                              ...prev,
                              [ins.id]: Number(e.target.value) || 0
                            }))
                          }
                          className="w-28 text-right rounded-lg border border-slate-200 px-2.5 py-1"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {vistaActiva === 3 && (
          <section className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[260px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  value={filtroRecetasCliente}
                  onChange={(e) => setFiltroRecetasCliente(e.target.value)}
                  placeholder="Buscar tarea / rubro en recetas (ej: muro, platea, revoque)..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <span className="text-xs text-slate-500">
                Clic en <strong>Editar componentes</strong> para ver, modificar y guardar insumos/rendimientos.
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recetasEfectivas
                .filter((rec) => {
                  const q = normalizarTexto(filtroRecetasCliente);
                  if (!q) return true;
                  return normalizarTexto(`${rec.codigo || ''} ${rec.rubro || ''}`).includes(q);
                })
                .map((rec) => {
                  const estaEditando = recetaClienteEditId === rec.id && recetaClienteDraft;
                  const baseRec = estaEditando ? recetaClienteDraft : rec;
                  const costoCalc = (baseRec.insumos || []).reduce((acc, line) => {
                    const ins = insumosEfectivos.find((i) => i.id === line.insumoId);
                    return acc + (ins ? ins.precioEfectivo * (Number(line.cantidad) || 0) : 0);
                  }, 0);
                  const precioFinal = recetaOverrides[rec.id] ?? Math.max(120, Math.round(costoCalc * 1.35));

                  return (
                    <div
                      key={rec.id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-blue-600">{rec.codigo}</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (estaEditando) {
                                setRecetaClienteEditId(null);
                                setRecetaClienteDraft(null);
                              } else {
                                setRecetaClienteEditId(rec.id);
                                setRecetaClienteDraft({
                                  ...rec,
                                  insumos: [...(rec.insumos || [])]
                                });
                              }
                            }}
                            className="text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            {estaEditando ? 'Cerrar editor' : 'Editar componentes'}
                          </button>
                        </div>
                        <h3 className="font-bold text-slate-800">{rec.rubro}</h3>
                        <p className="text-xs text-slate-500">
                          Costo insumos calculado: <strong>{formatMoney(costoCalc, config.moneda)}</strong> / {baseRec.unidad}
                          {baseRec.rendimientoHs ? ` · Rend: ${baseRec.rendimientoHs} hs/${baseRec.unidad}` : ''}
                        </p>

                        {estaEditando && (
                          <div className="border rounded-xl p-3 bg-slate-50 space-y-2 text-xs">
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                value={recetaClienteDraft.unidad || 'm²'}
                                onChange={(e) =>
                                  setRecetaClienteDraft((p) => ({ ...p, unidad: e.target.value }))
                                }
                                className="border rounded px-2 py-1 bg-white"
                              />
                              <input
                                type="number"
                                step="0.1"
                                value={recetaClienteDraft.rendimientoHs || 0}
                                onChange={(e) =>
                                  setRecetaClienteDraft((p) => ({
                                    ...p,
                                    rendimientoHs: Number(e.target.value) || 0
                                  }))
                                }
                                className="border rounded px-2 py-1 bg-white"
                              />
                            </div>

                            {(recetaClienteDraft.insumos || []).map((linea, idxLinea) => (
                              <div key={idxLinea} className="grid grid-cols-12 gap-1.5 items-center">
                                <select
                                  value={linea.insumoId}
                                  onChange={(e) =>
                                    setRecetaClienteDraft((p) => {
                                      const next = [...(p.insumos || [])];
                                      next[idxLinea] = { ...next[idxLinea], insumoId: e.target.value };
                                      return { ...p, insumos: next };
                                    })
                                  }
                                  className="col-span-7 border rounded px-1.5 py-1 bg-white"
                                >
                                  {insumosEfectivos.map((ins) => (
                                    <option key={ins.id} value={ins.id}>
                                      {ins.nombre}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="number"
                                  step="0.01"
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
                                  className="col-span-3 border rounded px-1.5 py-1 bg-white text-right"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRecetaClienteDraft((p) => ({
                                      ...p,
                                      insumos: (p.insumos || []).filter((_, i) => i !== idxLinea)
                                    }))
                                  }
                                  className="col-span-2 text-rose-600 text-center"
                                >
                                  ×
                                </button>
                              </div>
                            ))}

                            <div className="flex items-center justify-between pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setRecetaClienteDraft((p) => ({
                                    ...p,
                                    insumos: [
                                      ...(p.insumos || []),
                                      { insumoId: insumosEfectivos[0]?.id || 'ins-1', cantidad: 1 }
                                    ]
                                  }))
                                }
                                className="text-blue-600 font-semibold"
                              >
                                + Componente
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const editada = {
                                    ...recetaClienteDraft,
                                    scope: isAdminSession ? 'GLOBAL' : 'PRIVATE',
                                    ownerId: currentAccount?.id,
                                    ownerEmail: currentAccount?.email,
                                    status: isAdminSession ? 'APROBADO' : 'PENDIENTE'
                                  };
                                  setCustomRecetasExtra((prev) => {
                                    const existe = prev.some((x) => x.id === editada.id);
                                    return existe
                                      ? prev.map((x) => (x.id === editada.id ? editada : x))
                                      : [...prev, editada];
                                  });
                                  if (!isAdminSession) {
                                    await registrarPropuestaEnNube({
                                      id: 'prop-edit-' + Date.now(),
                                      status: 'PENDIENTE',
                                      ownerId: currentAccount?.id || 'anon',
                                      ownerEmail: currentAccount?.email || '',
                                      ownerNombre: currentAccount?.nombre || 'Cliente',
                                      createdAt: new Date().toISOString(),
                                      receta: editada,
                                      insumoPrivado: null
                                    });
                                  }
                                  setRecetaClienteEditId(null);
                                  setRecetaClienteDraft(null);
                                  mostrarToast(
                                    isAdminSession
                                      ? 'Receta guardada'
                                      : 'Cambios guardados en tu obra y enviados a aprobación Admin'
                                  );
                                }}
                                className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                              >
                                Guardar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs text-slate-500">Precio unitario aplicado</label>
                        <input
                          type="number"
                          value={precioFinal}
                          onChange={(e) =>
                            setRecetaOverrides((prev) => ({ ...prev, [rec.id]: Number(e.target.value) || 0 }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const nuevoId = 'it-' + Date.now();
                            const cantidadInicial = Number(config.superficie) || 100;
                            setItemsPresupuesto((prev) => [
                              ...prev,
                              {
                                id: nuevoId,
                                recetaId: rec.id,
                                codigo: rec.codigo,
                                rubro: rec.rubro,
                                unidad: baseRec.unidad || 'm²',
                                cantidad: cantidadInicial,
                                precioUnitario: precioFinal,
                                avancePct: 0
                              }
                            ]);
                            setVistaActiva(0);
                            mostrarToast('Receta agregada al presupuesto');
                          }}
                          className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                        >
                          Enviar al Presupuesto
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </section>
        )}

        {vistaActiva === 4 && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-800">Cronograma Gantt de Obra (12 Semanas)</h2>
            <div className="space-y-3">
              {itemsPresupuesto.map((item) => {
                const plan = ganttPlan[item.id] || { inicio: 1, duracion: 3 };
                return (
                  <div key={item.id} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center border-b pb-3">
                    <div className="md:col-span-4 text-sm font-medium text-slate-800">{item.rubro}</div>
                    <div className="md:col-span-2 flex items-center gap-2 text-xs">
                      <label>Inicio</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={plan.inicio}
                        onChange={(e) =>
                          setGanttPlan((prev) => ({
                            ...prev,
                            [item.id]: { ...plan, inicio: Math.min(12, Math.max(1, Number(e.target.value) || 1)) }
                          }))
                        }
                        className="w-16 rounded border px-2 py-1"
                      />
                    </div>
                    <div className="md:col-span-2 flex items-center gap-2 text-xs">
                      <label>Sem.</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={plan.duracion}
                        onChange={(e) =>
                          setGanttPlan((prev) => ({
                            ...prev,
                            [item.id]: { ...plan, duracion: Math.min(12, Math.max(1, Number(e.target.value) || 1)) }
                          }))
                        }
                        className="w-16 rounded border px-2 py-1"
                      />
                    </div>
                    <div className="md:col-span-4 grid grid-cols-12 gap-1">
                      {Array.from({ length: 12 }).map((_, idx) => {
                        const sem = idx + 1;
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
          </section>
        )}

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
              mostrarToast('Se mantiene privado: solo lo ve el cliente');
            }}
            onDeleteProposalGlobal={async (prop) => {
              const nextInsumos = (masterCatalog.insumos || []).filter(
                (i) => i.id !== prop.insumoPrivado?.id
              );
              const nextRecetas = (masterCatalog.recetas || []).filter(
                (r) => r.id !== prop.receta?.id
              );
              const nuevoCatalogo = { insumos: nextInsumos, recetas: nextRecetas };
              setMasterCatalog(nuevoCatalogo);
              if (db) {
                await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1'), {
                  ...nuevoCatalogo,
                  updatedAt: new Date().toISOString()
                });
                await deleteDoc(
                  doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', prop.id)
                );
              } else {
                localStorage.setItem('presu_master_catalog_v2', JSON.stringify(nuevoCatalogo));
              }
              setProposals((prev) => prev.filter((p) => p.id !== prop.id));
              mostrarToast('Eliminado de la base de datos para todos', 'warn');
            }}
            onUpdateSystemSettings={async (parcial) => {
              const nuevo = { ...systemSettings, ...parcial, updatedAt: HOY_ISO };
              setSystemSettings(nuevo);
              if (db) {
                const ref = doc(db, 'artifacts', appId, 'public', 'data', 'system_config', 'global');
                await setDoc(ref, nuevo, { merge: true });
              } else {
                localStorage.setItem('presu_sys_settings_v2', JSON.stringify(nuevo));
              }
              mostrarToast('Configuración global actualizada');
            }}
            onSaveMasterCatalog={async (nuevoCatalogo) => {
              setMasterCatalog(nuevoCatalogo);
              if (db) {
                const ref = doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1');
                await setDoc(ref, { ...nuevoCatalogo, updatedAt: new Date().toISOString() });
              } else {
                localStorage.setItem('presu_master_catalog_v2', JSON.stringify(nuevoCatalogo));
              }
              mostrarToast('Catálogo maestro guardado en la nube');
            }}
          />
        )}
      </main>

      {modalNuevoSubrubroOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={guardarSubrubroPrivadoYEnviarAprobacion}
            className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Nuevo Sub-rubro e Insumo Privado</h3>
                <p className="text-xs text-slate-500">
                  Queda disponible para tu obra al instante y pasa a aprobación del Administrador para hacerlo global.
                </p>
              </div>
              <button type="button" onClick={() => setModalNuevoSubrubroOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="font-semibold text-slate-600">Rubro Padre</label>
                <select
                  value={nuevoSubForm.rubroPadreCodigo}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, rubroPadreCodigo: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-2.5 py-2 bg-white"
                >
                  <option value="RUB-01">RUB-01 · Platea</option>
                  <option value="RUB-02">RUB-02 · Mampostería</option>
                  <option value="RUB-03">RUB-03 · Terminaciones</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-600">Código</label>
                <input
                  value={nuevoSubForm.codigo}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, codigo: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-2.5 py-2"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600">Unidad</label>
                <input
                  value={nuevoSubForm.unidad}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, unidad: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-2.5 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="sm:col-span-3">
                <label className="font-semibold text-slate-600">Nombre del Sub-rubro</label>
                <input
                  required
                  value={nuevoSubForm.nombre}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, nombre: e.target.value }))}
                  placeholder="Ej: Tabique placa yeso acústico"
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600">Rend. (hs/u)</label>
                <input
                  type="number"
                  step="0.1"
                  value={nuevoSubForm.rendimientoHs}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, rendimientoHs: Number(e.target.value) || 0 }))}
                  className="mt-1 w-full rounded-lg border px-2.5 py-2"
                />
              </div>
            </div>

            <div className="border rounded-xl p-3 bg-slate-50 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">Insumo asociado</span>
                <label className="inline-flex items-center gap-1.5 text-indigo-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={nuevoSubForm.crearInsumoPrivado}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, crearInsumoPrivado: e.target.checked }))}
                  />
                  El insumo no existe (crear privado)
                </label>
              </div>

              {!nuevoSubForm.crearInsumoPrivado ? (
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={nuevoSubForm.insumoExistenteId}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, insumoExistenteId: e.target.value }))}
                    className="col-span-2 rounded-lg border px-2.5 py-2 bg-white"
                  >
                    {insumosEfectivos.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.nombre} ({i.unidad})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    value={nuevoSubForm.cantidadInsumo}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, cantidadInsumo: Number(e.target.value) || 0 }))}
                    placeholder="Cant."
                    className="rounded-lg border px-2.5 py-2 bg-white"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    required
                    value={nuevoSubForm.insumoPrivadoNombre}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, insumoPrivadoNombre: e.target.value }))}
                    placeholder="Nombre insumo"
                    className="sm:col-span-2 rounded-lg border px-2.5 py-2 bg-white"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={nuevoSubForm.insumoPrivadoPrecio}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, insumoPrivadoPrecio: Number(e.target.value) || 0 }))}
                    placeholder="Precio USD"
                    className="rounded-lg border px-2.5 py-2 bg-white"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={nuevoSubForm.cantidadInsumo}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, cantidadInsumo: Number(e.target.value) || 0 }))}
                    placeholder="Rend. insumo"
                    className="rounded-lg border px-2.5 py-2 bg-white"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalNuevoSubrubroOpen(false)}
                className="px-4 py-2 rounded-xl border text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                Guardar y Enviar a Aprobación
              </button>
            </div>
          </form>
        </div>
      )}

      {modalMisObrasOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Mis Obras en la Nube</h3>
              <button onClick={() => setModalMisObrasOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => crearNuevaObraCloud(true)}
                className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Nueva Obra en Blanco
              </button>
              <button
                onClick={() => crearNuevaObraCloud(false)}
                className="px-3 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Nueva con Plantilla Demo
              </button>
            </div>
            <div className="divide-y max-h-80 overflow-y-auto border rounded-xl">
              {userWorks.map((w) => (
                <div key={w.id} className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{w.config?.proyecto || 'Obra'}</div>
                    <div className="text-xs text-slate-500">
                      #{w.config?.codigo} · {w.itemsPresupuesto?.length || 0} rubros
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        cargarObraEnMemoria(w);
                        setModalMisObrasOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold"
                    >
                      Abrir
                    </button>
                    <button
                      onClick={() => duplicarObraCloud(w)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => eliminarObraCloud(w.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"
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
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl text-white text-sm font-medium shadow-lg ${
            toast.tipo === 'warn' ? 'bg-amber-600' : 'bg-slate-900'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, sub, highlight = false }) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        highlight ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-900 border-slate-200'
      }`}
    >
      <div className={`text-xs font-semibold uppercase ${highlight ? 'text-blue-100' : 'text-slate-500'}`}>
        {String(label ?? '')}
      </div>
      <div className="text-2xl font-extrabold mt-1">{String(value ?? '')}</div>
      <div className={`text-xs mt-1 ${highlight ? 'text-blue-100' : 'text-slate-400'}`}>{String(sub ?? '')}</div>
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

  const setDocConTimeout = async (ref, payload, opts = {}) => {
    if (!db) return;
    await Promise.race([
      setDoc(ref, payload, opts),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Tiempo de espera agotado en Firestore')), 6000)
      )
    ]);
  };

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
        try {
          await setDocConTimeout(
            doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', accId),
            { ...cuentaAdmin, lastLoginAt: new Date().toISOString() },
            { merge: true }
          );
        } catch {}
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
        try {
          await setDocConTimeout(
            doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', accId),
            nuevaCuenta
          );
        } catch {}
        onRegisterLocalUser?.(nuevaCuenta);
        onLoginSuccess(nuevaCuenta, false);
      } else {
        if (!existente) {
          setErrorMsg('No encontramos una cuenta. Activá "Crear cuenta nueva".');
          return;
        }
        if (existente.passwordHash && existente.passwordHash !== hashClaveSimple(password)) {
          setErrorMsg('Contraseña incorrecta.');
          return;
        }
        try {
          await setDocConTimeout(
            doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', accId),
            { lastLoginAt: new Date().toISOString() },
            { merge: true }
          );
        } catch {}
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
              <p className="text-xs text-slate-500">Sistema Integral Editable</p>
            </div>
          </div>
          <button onClick={onAbrirManual} className="text-xs text-blue-600 hover:underline font-medium">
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
            Profesional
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
            Administrador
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
            {procesando ? 'Ingresando...' : pestanaAcceso === 'ADMIN' ? 'Entrar como Admin' : modoRegistro ? 'Crear cuenta' : 'Ingresar'}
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
          Sesión Firebase: {fbUser?.uid ? 'activa' : 'local'}
        </div>
      </div>
    </div>
  );
}

function PanelAdministradorView({
  systemSettings,
  registeredUsers,
  masterCatalog,
  proposals = [],
  onApproveProposal,
  onKeepPrivateProposal,
  onDeleteProposalGlobal,
  onUpdateSystemSettings,
  onSaveMasterCatalog
}) {
  const [clave, setClave] = useState(systemSettings.claveMaestra || 'admin123');
  const [busquedaClientes, setBusquedaClientes] = useState('');
  const [filtroRendimientos, setFiltroRendimientos] = useState('');
  const [filtroMateriales, setFiltroMateriales] = useState('');
  const [recetaSeleccionadaId, setRecetaSeleccionadaId] = useState(null);

  const [insumosEdit, setInsumosEdit] = useState(masterCatalog?.insumos || INITIAL_INSUMOS);
  const [recetasEdit, setRecetasEdit] = useState(masterCatalog?.recetas || INITIAL_RECETAS);

  useEffect(() => {
    setInsumosEdit(masterCatalog?.insumos || INITIAL_INSUMOS);
    setRecetasEdit(masterCatalog?.recetas || INITIAL_RECETAS);
  }, [masterCatalog]);

  const [excelRefName, setExcelRefName] = useState(systemSettings?.excelSourceName || 'presu_obra_limpio.xlsm');
  const [textoPegadoExcel, setTextoPegadoExcel] = useState('');
  const [csvResumen, setCsvResumen] = useState('');

  const parsearLineasCsv = (texto) => {
    const lineas = String(texto || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lineas.length) return [];
    const sep = lineas[0].includes(';') ? ';' : lineas[0].includes('\t') ? '\t' : ',';
    return lineas.map((fila) =>
      fila.split(sep).map((c) => c.replace(/^"|"$/g, '').trim())
    );
  };

  const importarArchivosListadosCsv = async (e) => {
    const archivos = Array.from(e.target.files || []);
    if (!archivos.length) return;

    let insumosMerge = [...insumosEdit];
    let recetasMerge = [...recetasEdit];
    let matCount = 0;
    let recCount = 0;
    let filasIgnoradas = 0;

    for (const file of archivos) {
      const texto = await file.text();
      const filas = parsearLineasCsv(texto);
      if (!filas.length) continue;

      const nombreLower = file.name.toLowerCase();
      const esMateriales = nombreLower.includes('material');
      const esRendimientos =
        nombreLower.includes('rendim') || nombreLower.includes('recet') || nombreLower.includes('rubro');

      // Si se sube un archivo de materiales o rendimientos con encabezados propios,
      // permitimos detectar columnas por nombre o posición
      const header = filas[0].map((h) => normalizarTexto(h));
      const tieneHeader =
        header.some((h) => ['tipo', 'codigo', 'cod', 'nombre', 'insumo', 'rubro', 'precio', 'rendimiento'].includes(h));

      const idxCodigo = header.findIndex((h) => h.includes('cod'));
      const idxNombre = header.findIndex((h) => h.includes('nombre') || h.includes('insumo') || h.includes('rubro') || h.includes('descrip'));
      const idxUnidad = header.findIndex((h) => h.includes('unid') || h === 'u');
      const idxPrecio = header.findIndex((h) => h.includes('precio') || h.includes('costo') || h.includes('usd') || h.includes('valor'));
      const idxRend = header.findIndex((h) => h.includes('rend') || h.includes('hs'));
      const idxFamilia = header.findIndex((h) => h.includes('fam') || h.includes('categ'));

      filas.forEach((cols, idx) => {
        if (idx === 0 && tieneHeader) return;
        const c0 = (cols[0] || '').toUpperCase();

        if (esMateriales || c0 === 'INSUMO' || c0 === 'MAT' || c0 === 'MO') {
          const offset = c0 === 'INSUMO' || c0 === 'MAT' || c0 === 'MO' ? 1 : 0;
          const codigo = (idxCodigo >= 0 ? cols[idxCodigo] : cols[offset]) || `MAT-${insumosMerge.length + 1}`;
          const nombre = (idxNombre >= 0 ? cols[idxNombre] : cols[offset + 1]) || '';
          const unidad = (idxUnidad >= 0 ? cols[idxUnidad] : cols[offset + 2]) || 'u';
          const familia = (idxFamilia >= 0 ? cols[idxFamilia] : c0 === 'MO' ? 'Mano de Obra' : 'Materiales') || 'Materiales';
          const precioRaw = (idxPrecio >= 0 ? cols[idxPrecio] : cols[offset + 3]) ?? '0';
          const precio = Number(String(precioRaw).replace(/[^0-9,.-]/g, '').replace(',', '.')) || 0;

          if (!nombre) {
            filasIgnoradas += 1;
            return;
          }
          insumosMerge.push({
            id: `ins-csv-${Date.now()}-${matCount}`,
            codigo,
            familia,
            nombre,
            unidad,
            precio,
            vigenciaDias: 60,
            actualizado: HOY_ISO,
            scope: 'GLOBAL'
          });
          matCount += 1;
        } else if (esRendimientos || c0 === 'RECETA' || c0 === 'RUBRO' || c0 === 'SUBRUBRO') {
          const offset = c0 === 'RECETA' || c0 === 'RUBRO' || c0 === 'SUBRUBRO' ? 1 : 0;
          const codigo = (idxCodigo >= 0 ? cols[idxCodigo] : cols[offset]) || `RUB-${recetasMerge.length + 1}`;
          const rubro = (idxNombre >= 0 ? cols[idxNombre] : cols[offset + 1]) || '';
          const unidad = (idxUnidad >= 0 ? cols[idxUnidad] : cols[offset + 2]) || 'm²';
          const rendRaw = (idxRend >= 0 ? cols[idxRend] : cols[offset + 3]) ?? '0';
          const rendimientoHs = Number(String(rendRaw).replace(/[^0-9,.-]/g, '').replace(',', '.')) || 0;

          if (!rubro) {
            filasIgnoradas += 1;
            return;
          }
          recetasMerge.push({
            id: `rec-csv-${Date.now()}-${recCount}`,
            codigo,
            rubro,
            unidad,
            rendimientoHs,
            scope: 'GLOBAL',
            insumos: []
          });
          recCount += 1;
        } else {
          filasIgnoradas += 1;
        }
      });
    }

    setInsumosEdit(insumosMerge);
    setRecetasEdit(recetasMerge);
    await onSaveMasterCatalog({ insumos: insumosMerge, recetas: recetasMerge });
    setCsvResumen(
      `Importados ${matCount} materiales y ${recCount} rendimientos/rubros a la nube` +
        (filasIgnoradas ? ` (${filasIgnoradas} filas sin nombre/encabezado omitidas).` : '.')
    );
    e.target.value = '';
  };

  const limpiarCatalogoEdit = async () => {
    setInsumosEdit([]);
    setRecetasEdit([]);
    await onSaveMasterCatalog({ insumos: [], recetas: [] });
    setCsvResumen('Catálogo maestro vaciado en la nube. Ya podés subir tus CSV limpios.');
  };

  const importarTextoPegadoPresuObra = async () => {
    const lineas = textoPegadoExcel
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lineas.length) return;

    const sep = lineas[0].includes('\t') ? '\t' : lineas[0].includes(';') ? ';' : ',';
    const insumosMerge = [...insumosEdit];
    const recetasMerge = [...recetasEdit];

    lineas.forEach((fila, idx) => {
      const cols = fila.split(sep).map((c) => c.replace(/^"|"$/g, '').trim());
      const tipo = (cols[0] || '').toUpperCase();
      if (idx === 0 && tipo === 'TIPO') return;

      if (tipo === 'INSUMO' || tipo === 'MAT' || tipo === 'MO') {
        insumosMerge.push({
          id: `ins-xl-${idx}-${Date.now()}`,
          codigo: cols[1] || `MAT-${insumosMerge.length + 1}`,
          familia: cols[2] || 'General',
          nombre: cols[3] || 'Insumo presu_obra_limpio',
          unidad: tipo === 'MO' ? 'hs' : 'u',
          precio: Number(String(cols[4] || '0').replace(',', '.')) || 0,
          vigenciaDias: 60,
          actualizado: HOY_ISO,
          scope: 'GLOBAL'
        });
      } else if (tipo === 'RECETA' || tipo === 'RUBRO' || tipo === 'SUBRUBRO') {
        recetasMerge.push({
          id: `rec-xl-${idx}-${Date.now()}`,
          codigo: cols[1] || `RUB-${recetasMerge.length + 1}`,
          rubro: cols[3] || 'Rubro presu_obra_limpio',
          unidad: cols[2] || 'm²',
          rendimientoHs: Number(String(cols[4] || '0').replace(',', '.')) || 0,
          scope: 'GLOBAL',
          insumos: []
        });
      }
    });

    setInsumosEdit(insumosMerge);
    setRecetasEdit(recetasMerge);
    await onUpdateSystemSettings({ excelSourceName: excelRefName });
    await onSaveMasterCatalog({ insumos: insumosMerge, recetas: recetasMerge });
    setTextoPegadoExcel('');
  };

  const recetasFiltradas = useMemo(() => {
    const q = normalizarTexto(filtroRendimientos);
    if (!q) return recetasEdit;
    return recetasEdit.filter((r) => normalizarTexto(`${r.codigo || ''} ${r.rubro || ''}`).includes(q));
  }, [recetasEdit, filtroRendimientos]);

  const materialesFiltrados = useMemo(() => {
    const q = normalizarTexto(filtroMateriales);
    if (!q) return insumosEdit;
    return insumosEdit.filter((i) =>
      normalizarTexto(`${i.codigo || ''} ${i.familia || ''} ${i.nombre || ''}`).includes(q)
    );
  }, [insumosEdit, filtroMateriales]);

  const clientesFiltrados = useMemo(() => {
    const q = normalizarTexto(busquedaClientes);
    if (!q) return registeredUsers;
    return registeredUsers.filter((u) =>
      normalizarTexto(`${u.nombre || ''} ${u.email || ''} ${u.id || ''}`).includes(q)
    );
  }, [registeredUsers, busquedaClientes]);

  const recetaActiva = recetasEdit.find((r) => r.id === recetaSeleccionadaId) || null;

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5 text-blue-600" />
          Panel de Administración — Catálogo Maestro en la Nube
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            placeholder="Nueva clave maestra"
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
            Publicar Catálogo Maestro ({insumosEdit.length} mat · {recetasEdit.length} rub)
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
    </div>
  );
}
                    value={filtroRubro}
                    onChange={(e) => setFiltroRubro(e.target.value)}
                    placeholder="Buscar rubro o subrubro..."
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-64"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalNuevoSubrubroOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Sub-rubro nuevo / privado
                  </button>
                  <button
                    type="button"
                    onClick={limpiarFormularioPresupuesto}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Limpiar formulario
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b">
                    <tr>
                      <th className="text-left px-4 py-3">Rubro Principal / Subrubros</th>
                      <th className="text-center px-3 py-3 w-24">Unidad</th>
                      <th className="text-right px-3 py-3 w-28">Cantidad</th>
                      <th className="text-right px-3 py-3 w-32">Precio Unit.</th>
                      <th className="text-right px-3 py-3 w-28">Avance %</th>
                      <th className="text-right px-4 py-3 w-36">Subtotal</th>
                      <th className="w-24 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {itemsPresupuesto
                      .filter((it) => {
                        const q = normalizarTexto(filtroRubro);
                        if (!q) return true;
                        const matchPadre = normalizarTexto(`${it.codigo || ''} ${it.rubro || ''}`).includes(q);
                        const matchSub = (subrubrosPorItem[it.id] || []).some((sr) =>
                          normalizarTexto(`${sr.codigo || ''} ${sr.nombre || ''}`).includes(q)
                        );
                        return matchPadre || matchSub;
                      })
                      .map((item) => {
                        const subs = subrubrosPorItem[item.id] || [];
                        const subBase = (Number(item.cantidad) || 0) * (Number(item.precioUnitario) || 0);
                        const subHijos = subs.reduce(
                          (s, r) => s + (Number(r.cantidad) || 0) * (Number(r.precioUnitario) || 0),
                          0
                        );
                        const sub = subBase + subHijos;
                        return (
                          <React.Fragment key={item.id}>
                            <tr className="hover:bg-slate-50/70 bg-slate-50/40">
                              <td className="px-4 py-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                                    {item.codigo || 'RUB'}
                                  </span>
                                  <input
                                    value={item.rubro}
                                    onChange={(e) =>
                                      setItemsPresupuesto((prev) =>
                                        prev.map((x) => (x.id === item.id ? { ...x, rubro: e.target.value } : x))
                                      )
                                    }
                                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold"
                                  />
                                </div>
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  value={item.unidad}
                                  onChange={(e) =>
                                    setItemsPresupuesto((prev) =>
                                      prev.map((x) => (x.id === item.id ? { ...x, unidad: e.target.value } : x))
                                    )
                                  }
                                  className="w-full text-center rounded-lg border border-slate-200 bg-white px-2 py-1.5"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  value={item.cantidad}
                                  onChange={(e) =>
                                    setItemsPresupuesto((prev) =>
                                      prev.map((x) =>
                                        x.id === item.id ? { ...x, cantidad: Number(e.target.value) || 0 } : x
                                      )
                                    )
                                  }
                                  className="w-full text-right rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  value={item.precioUnitario}
                                  onChange={(e) =>
                                    setItemsPresupuesto((prev) =>
                                      prev.map((x) =>
                                        x.id === item.id ? { ...x, precioUnitario: Number(e.target.value) || 0 } : x
                                      )
                                    )
                                  }
                                  className="w-full text-right rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                                />
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={item.avancePct || 0}
                                  onChange={(e) =>
                                    setItemsPresupuesto((prev) =>
                                      prev.map((x) =>
                                        x.id === item.id
                                          ? { ...x, avancePct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }
                                          : x
                                      )
                                    )
                                  }
                                  className="w-full text-right rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                                />
                              </td>
                              <td className="px-4 py-2 text-right font-bold text-slate-900">
                                {formatMoney(sub, config.moneda)}
                                {subHijos > 0 && (
                                  <div className="text-[10px] font-normal text-blue-600">
                                    incl. subrubros {formatMoney(subHijos, config.moneda)}
                                  </div>
                                )}
                              </td>
                              <td className="px-2 py-2 text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRubroDestinoId(item.id);
                                    setRubroCalcInlineId((prev) => (prev === item.id ? null : item.id));
                                  }}
                                  className={`p-1.5 rounded-lg ${
                                    rubroCalcInlineId === item.id
                                      ? 'text-emerald-700 bg-emerald-50'
                                      : 'text-slate-400 hover:text-emerald-600'
                                  }`}
                                  title="Calculadora de metrajes del rubro"
                                >
                                  <Calculator className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setItemsPresupuesto((prev) => {
                                      const idx = prev.findIndex((x) => x.id === item.id);
                                      const copia = { ...item, id: 'it-' + Date.now(), rubro: `${item.rubro} (copia)` };
                                      const next = [...prev];
                                      next.splice(idx + 1, 0, copia);
                                      return next;
                                    })
                                  }
                                  className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg"
                                  title="Duplicar rubro"
                                >
                                  <Copy className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setItemsPresupuesto((prev) => prev.filter((x) => x.id !== item.id))}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                                  title="Eliminar rubro"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                            {rubroCalcInlineId === item.id && (
                              <tr className="bg-emerald-50/50 border-b border-emerald-200">
                                <td colSpan={7} className="px-4 py-3 space-y-2.5">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-emerald-900">
                                      Calculadora de metrajes — {item.codigo} {item.rubro} (Unidad: {item.unidad || 'm²'})
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setRubroCalcInlineId(null)}
                                      className="text-slate-500 hover:text-slate-800 font-semibold"
                                    >
                                      Ocultar
                                    </button>
                                  </div>
                                  {(() => {
                                    const u = item.unidad || 'm²';
                                    const uNorm = normalizarTexto(u);
                                    const esM3 = uNorm.includes('m3') || uNorm.includes('m³');
                                    const esM2 = uNorm.includes('m2') || uNorm.includes('m²');
                                    const renglones = obtenerRenglonesRubro(item);
                                    const sumaR = renglones.reduce(
                                      (acc, r) => acc + calcularCantidadRenglon(r, u),
                                      0
                                    );

                                    return (
                                      <div className="space-y-2">
                                        {renglones.map((rng) => {
                                          const cantR = calcularCantidadRenglon(rng, u);
                                          return (
                                            <div key={rng.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                                              <input
                                                value={rng.referencia || ''}
                                                onChange={(e) =>
                                                  actualizarRenglonCalculadoraRubro(item.id, rng.id, 'referencia', e.target.value)
                                                }
                                                placeholder="Referencia"
                                                className="col-span-3 rounded border bg-white px-2 py-1.5"
                                              />
                                              <input
                                                value={u}
                                                readOnly
                                                className="col-span-1 rounded border bg-slate-100 text-center py-1.5 font-semibold text-slate-600"
                                              />
                                              {(esM3 || esM2) && (
                                                <input
                                                  type="number"
                                                  step="0.01"
                                                  value={rng.ancho ?? 0}
                                                  onChange={(e) =>
                                                    actualizarRenglonCalculadoraRubro(
                                                      item.id,
                                                      rng.id,
                                                      'ancho',
                                                      Number(e.target.value) || 0
                                                    )
                                                  }
                                                  placeholder="Ancho"
                                                  className="col-span-2 rounded border bg-white px-2 py-1.5 text-right"
                                                />
                                              )}
                                              <input
                                                type="number"
                                                step="0.01"
                                                value={rng.largo ?? 0}
                                                onChange={(e) =>
                                                  actualizarRenglonCalculadoraRubro(
                                                    item.id,
                                                    rng.id,
                                                    'largo',
                                                    Number(e.target.value) || 0
                                                  )
                                                }
                                                placeholder="Largo"
                                                className="col-span-2 rounded border bg-white px-2 py-1.5 text-right"
                                              />
                                              {esM3 && (
                                                <input
                                                  type="number"
                                                  step="0.01"
                                                  value={rng.alto ?? 0}
                                                  onChange={(e) =>
                                                    actualizarRenglonCalculadoraRubro(
                                                      item.id,
                                                      rng.id,
                                                      'alto',
                                                      Number(e.target.value) || 0
                                                    )
                                                  }
                                                  placeholder="Alto"
                                                  className="col-span-1 rounded border bg-white px-2 py-1.5 text-right"
                                                />
                                              )}
                                              <div className="col-span-2 rounded border bg-white px-2 py-1.5 text-right font-bold text-slate-900">
                                                {cantR.toFixed(2)} {u}
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => eliminarRenglonCalculadoraRubro(item.id, rng.id)}
                                                className="col-span-1 text-rose-600 hover:text-rose-800 justify-self-center"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          );
                                        })}
                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                                          <span className="font-semibold text-slate-700">
                                            Total renglones: <strong>{sumaR.toFixed(2)} {u}</strong>
                                          </span>
                                          <div className="flex items-center gap-2">
                                            <button
                                              type="button"
                                              onClick={() => agregarRenglonCalculadoraRubro(item)}
                                              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-semibold"
                                            >
                                              + Agregar
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => calcularYEnviarRenglonesAlPresupuesto(item, true)}
                                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                                            >
                                              Calcular
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })()}
                                </td>
                              </tr>
                            )}
                            <tr className="bg-white">
                              <td colSpan={7} className="px-6 py-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 mb-1.5">
                                  <span className="font-semibold">
                                    Subrubros de {item.codigo || 'Rubro'} ({subs.length}) · Suma subrubros:{' '}
                                    <strong className="text-slate-900">{formatMoney(subHijos, config.moneda)}</strong>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRubroDestinoId(item.id);
                                      setSubrubrosPorItem((prev) => ({
                                        ...prev,
                                        [item.id]: [
                                          ...(prev[item.id] || []),
                                          { id: 'sub-' + Date.now(), codigo: 'SUB', nombre: 'Nuevo subrubro', unidad: 'm²', cantidad: 1, precioUnitario: 50 }
                                        ]
                                      }));
                                    }}
                                    className="text-blue-600 hover:underline font-semibold"
                                  >
                                    + Subrubro aquí
                                  </button>
                                </div>
                                {subs.map((sr) => (
                                  <div key={sr.id} className="grid grid-cols-12 gap-2 items-center py-1 text-xs">
                                    <div className="col-span-6 flex items-center gap-1.5">
                                      <input
                                        value={sr.nombre}
                                        onChange={(e) =>
                                          setSubrubrosPorItem((prev) => ({
                                            ...prev,
                                            [item.id]: (prev[item.id] || []).map((r) =>
                                              r.id === sr.id ? { ...r, nombre: e.target.value } : r
                                            )
                                          }))
                                        }
                                        className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1"
                                      />
                                      {sr.scope === 'PRIVATE' && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold shrink-0">
                                          Privado
                                        </span>
                                      )}
                                    </div>
                                    <input
                                      type="number"
                                      value={sr.cantidad}
                                      onChange={(e) =>
                                        setSubrubrosPorItem((prev) => ({
                                          ...prev,
                                          [item.id]: (prev[item.id] || []).map((r) =>
                                            r.id === sr.id ? { ...r, cantidad: Number(e.target.value) || 0 } : r
                                          )
                                        }))
                                      }
                                      className="col-span-2 text-right rounded border border-slate-200 bg-slate-50 px-2 py-1"
                                    />
                                    <input
                                      type="number"
                                      value={sr.precioUnitario}
                                      onChange={(e) =>
                                        setSubrubrosPorItem((prev) => ({
                                          ...prev,
                                          [item.id]: (prev[item.id] || []).map((r) =>
                                            r.id === sr.id ? { ...r, precioUnitario: Number(e.target.value) || 0 } : r
                                          )
                                        }))
                                      }
                                      className="col-span-3 text-right rounded border border-slate-200 bg-slate-50 px-2 py-1"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSubrubrosPorItem((prev) => ({
                                          ...prev,
                                          [item.id]: (prev[item.id] || []).filter((r) => r.id !== sr.id)
                                        }))
                                      }
                                      className="col-span-1 text-rose-500 hover:text-rose-700 justify-self-center"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </td>
                            </tr>
                          </React.Fragment>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-4 bg-slate-50 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                    <select
                      value={rubroDestinoId || itemsPresupuesto[0]?.id || ''}
                      onChange={(e) => setRubroDestinoId(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
                    >
                      {itemsPresupuesto.map((it) => (
                        <option key={it.id} value={it.id}>
                          Rubro destino: {it.codigo} — {it.rubro}
                        </option>
                      ))}
                    </select>
                    <div className="relative flex-1 min-w-[220px]">
                      <input
                        value={busquedaSubrubro}
                        onChange={(e) => setBusquedaSubrubro(e.target.value)}
                        placeholder="Buscador con filtro inteligente (ej: muro, revoque, cemento)..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => agregarSubrubroDesdeCalculadora(null)}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    + Agregar subrubro
                  </button>
                </div>

                {busquedaSubrubro.trim().length > 0 && (
                  <div className="bg-white rounded-xl border border-slate-200 p-2 space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500 px-2">
                      Coincidencias inteligentes ({catalogoSugerenciasSubrubros.length}) — clic para ubicar debajo del rubro correspondiente:
                    </div>
                    {catalogoSugerenciasSubrubros.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-slate-400 flex items-center justify-between">
                        <span>Sin coincidencias para "{busquedaSubrubro}".</span>
                        <button
                          type="button"
                          onClick={() => {
                            setNuevoSubForm((p) => ({ ...p, nombre: busquedaSubrubro }));
                            setModalNuevoSubrubroOpen(true);
                          }}
                          className="text-indigo-600 font-semibold hover:underline"
                        >
                          Crear sub-rubro privado con este nombre
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto">
                        {catalogoSugerenciasSubrubros.map((sug) => (
                          <button
                            key={sug.id}
                            type="button"
                            onClick={() => {
                              const matchPadre = itemsPresupuesto.find((it) => it.codigo === sug.rubroSugerido);
                              if (matchPadre) setRubroDestinoId(matchPadre.id);
                              setCalcMat((prev) => ({
                                ...prev,
                                unidad: sug.unidad || prev.unidad,
                                precioUnitario: sug.precioUnitario || prev.precioUnitario
                              }));
                              agregarSubrubroDesdeCalculadora(sug);
                            }}
                            className="text-left px-3 py-2 rounded-lg hover:bg-blue-50 border border-slate-100 flex items-center justify-between text-xs"
                          >
                            <span className="font-medium text-slate-800 truncate">
                              <strong className="text-blue-600 mr-1.5">{sug.codigo}</strong>
                              {sug.nombre}
                            </span>
                            <span className="text-slate-500 ml-2 shrink-0">
                              {formatMoney(sug.precioUnitario, config.moneda)}/{sug.unidad}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="bg-white rounded-xl border border-slate-200 p-3 grid grid-cols-2 sm:grid-cols-6 gap-2 items-end text-xs">
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Largo (m)</label>
                    <input
                      type="number"
                      value={calcMat.largoM}
                      onChange={(e) => setCalcMat((p) => ({ ...p, largoM: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Ancho (m)</label>
                    <input
                      type="number"
                      value={calcMat.anchoM}
                      onChange={(e) => setCalcMat((p) => ({ ...p, anchoM: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Espesor (m)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={calcMat.espesorM}
                      onChange={(e) => setCalcMat((p) => ({ ...p, espesorM: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Desperdicio %</label>
                    <input
                      type="number"
                      value={calcMat.desperdicioPct}
                      onChange={(e) => setCalcMat((p) => ({ ...p, desperdicioPct: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 uppercase">Precio Unit.</label>
                    <input
                      type="number"
                      value={calcMat.precioUnitario}
                      onChange={(e) => setCalcMat((p) => ({ ...p, precioUnitario: Number(e.target.value) || 0 }))}
                      className="mt-1 w-full rounded border px-2 py-1.5"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => agregarSubrubroDesdeCalculadora(null)}
                    className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    Agregar a presupuesto ({cantidadCalculadaMat} {calcMat.unidad})
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {vistaActiva === 1 && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            {(() => {
              const rubroObjetivo =
                itemsPresupuesto.find((i) => i.id === rubroCalcId) || itemsPresupuesto[0] || null;
              const unidadObjetivo = rubroObjetivo?.unidad || 'm²';
              const renglones = rubroObjetivo ? obtenerRenglonesRubro(rubroObjetivo) : [];
              const sumaRenglones = renglones.reduce(
                (acc, r) => acc + calcularCantidadRenglon(r, unidadObjetivo),
                0
              );

              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-800">
                        Calculadora por Rubro — {rubroObjetivo ? `${rubroObjetivo.codigo || ''} ${rubroObjetivo.rubro}` : 'Sin rubro'}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Unidad automática: <strong className="text-blue-600">{unidadObjetivo}</strong> · Los renglones quedan guardados en la obra.
                      </p>
                    </div>
                    {itemsPresupuesto.length > 0 && (
                      <select
                        value={rubroObjetivo?.id || ''}
                        onChange={(e) => setRubroCalcId(e.target.value)}
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"
                      >
                        {itemsPresupuesto.map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.codigo} — {it.rubro} ({it.unidad})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {!rubroObjetivo ? (
                    <div className="text-sm text-slate-500 bg-slate-50 rounded-xl p-4 border">
                      Agregá al menos un rubro en la pestaña Presupuesto para calcular sus renglones.
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto border rounded-xl">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 text-slate-500 uppercase border-b">
                            <tr>
                              <th className="text-left px-3 py-2.5">Referencia</th>
                              <th className="text-center px-2 py-2.5 w-20">Unidad</th>
                              <th className="text-right px-2 py-2.5 w-24">Ancho</th>
                              <th className="text-right px-2 py-2.5 w-24">Largo</th>
                              <th className="text-right px-2 py-2.5 w-24">Alto</th>
                              <th className="text-right px-2 py-2.5 w-28">Cantidad</th>
                              <th className="text-center px-2 py-2.5 w-14"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {renglones.map((rng) => {
                              const cantRng = calcularCantidadRenglon(rng, unidadObjetivo);
                              return (
                                <tr key={rng.id} className="bg-white">
                                  <td className="px-3 py-2">
                                    <input
                                      value={rng.referencia || ''}
                                      onChange={(e) =>
                                        actualizarRenglonCalculadoraRubro(
                                          rubroObjetivo.id,
                                          rng.id,
                                          'referencia',
                                          e.target.value
                                        )
                                      }
                                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                                    />
                                  </td>
                                  <td className="px-2 py-2 text-center font-semibold text-slate-600">
                                    {unidadObjetivo}
                                  </td>
                                  <td className="px-2 py-2">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={rng.ancho ?? 0}
                                      onChange={(e) =>
                                        actualizarRenglonCalculadoraRubro(
                                          rubroObjetivo.id,
                                          rng.id,
                                          'ancho',
                                          Number(e.target.value) || 0
                                        )
                                      }
                                      className="w-full text-right rounded-lg border border-slate-200 px-2 py-1.5"
                                    />
                                  </td>
                                  <td className="px-2 py-2">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={rng.largo ?? 0}
                                      onChange={(e) =>
                                        actualizarRenglonCalculadoraRubro(
                                          rubroObjetivo.id,
                                          rng.id,
                                          'largo',
                                          Number(e.target.value) || 0
                                        )
                                      }
                                      className="w-full text-right rounded-lg border border-slate-200 px-2 py-1.5"
                                    />
                                  </td>
                                  <td className="px-2 py-2">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={rng.alto ?? 0}
                                      onChange={(e) =>
                                        actualizarRenglonCalculadoraRubro(
                                          rubroObjetivo.id,
                                          rng.id,
                                          'alto',
                                          Number(e.target.value) || 0
                                        )
                                      }
                                      className="w-full text-right rounded-lg border border-slate-200 px-2 py-1.5"
                                    />
                                  </td>
                                  <td className="px-2 py-2 text-right font-bold text-slate-900">
                                    {cantRng.toFixed(2)} {unidadObjetivo}
                                  </td>
                                  <td className="px-2 py-2 text-center">
                                    <button
                                      type="button"
                                      onClick={() => eliminarRenglonCalculadoraRubro(rubroObjetivo.id, rng.id)}
                                      className="p-1 text-rose-500 hover:text-rose-700"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 rounded-xl p-4 border border-slate-200">
                        <div className="text-sm text-slate-700">
                          Suma de renglones: <strong>{sumaRenglones.toFixed(2)} {unidadObjetivo}</strong>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => agregarRenglonCalculadoraRubro(rubroObjetivo)}
                            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Plus className="w-4 h-4" />
                            Agregar renglón
                          </button>
                          <button
                            type="button"
                            onClick={() => calcularYEnviarRenglonesAlPresupuesto(rubroObjetivo)}
                            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                          >
                            Calcular y aplicar al presupuesto
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </>
              );
            })()}
          </section>
        )}

        {vistaActiva === 2 && (
          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <h2 className="font-bold text-slate-800">Catálogo de Insumos y Precios</h2>
              <button
                type="button"
                onClick={() => {
                  const nuevo = {
                    id: 'ins-extra-' + Date.now(),
                    codigo: `MAT-${insumosEfectivos.length + 1}`,
                    familia: 'Varios',
                    nombre: 'Nuevo insumo privado de obra',
                    unidad: 'u',
                    precio: 25,
                    vigenciaDias: 60,
                    actualizado: HOY_ISO,
                    scope: 'PRIVATE',
                    ownerId: currentAccount?.id
                  };
                  setCustomInsumosExtra((prev) => [...prev, nuevo]);
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Nuevo Insumo Privado
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                  <tr>
                    <th className="text-left px-4 py-3">Insumo</th>
                    <th className="text-left px-3 py-3">Familia</th>
                    <th className="text-center px-3 py-3">Alcance</th>
                    <th className="text-center px-3 py-3">Unidad</th>
                    <th className="text-right px-4 py-3">Precio (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {insumosEfectivos.map((ins) => (
                    <tr key={ins.id}>
                      <td className="px-4 py-2 font-medium">{ins.nombre}</td>
                      <td className="px-3 py-2 text-slate-500">{ins.familia}</td>
                      <td className="px-3 py-2 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            ins.scope === 'PRIVATE' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {ins.scope === 'PRIVATE' ? 'Privado' : 'Global'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center">{ins.unidad}</td>
                      <td className="px-4 py-2 text-right">
                        <input
                          type="number"
                          step="0.1"
                          value={ins.precioEfectivo}
                          onChange={(e) =>
                            setCustomInsumoPrices((prev) => ({
                              ...prev,
                              [ins.id]: Number(e.target.value) || 0
                            }))
                          }
                          className="w-28 text-right rounded-lg border border-slate-200 px-2.5 py-1"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {vistaActiva === 3 && (
          <section className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[260px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  value={filtroRecetasCliente}
                  onChange={(e) => setFiltroRecetasCliente(e.target.value)}
                  placeholder="Buscar tarea / rubro en recetas (ej: muro, platea, revoque)..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <span className="text-xs text-slate-500">
                Clic en <strong>Editar componentes</strong> para ver, modificar y guardar insumos/rendimientos.
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recetasEfectivas
                .filter((rec) => {
                  const q = normalizarTexto(filtroRecetasCliente);
                  if (!q) return true;
                  return normalizarTexto(`${rec.codigo || ''} ${rec.rubro || ''}`).includes(q);
                })
                .map((rec) => {
                  const estaEditando = recetaClienteEditId === rec.id && recetaClienteDraft;
                  const baseRec = estaEditando ? recetaClienteDraft : rec;
                  const costoCalc = (baseRec.insumos || []).reduce((acc, line) => {
                    const ins = insumosEfectivos.find((i) => i.id === line.insumoId);
                    return acc + (ins ? ins.precioEfectivo * (Number(line.cantidad) || 0) : 0);
                  }, 0);
                  const precioFinal = recetaOverrides[rec.id] ?? Math.max(120, Math.round(costoCalc * 1.35));

                  return (
                    <div
                      key={rec.id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-blue-600">{rec.codigo}</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (estaEditando) {
                                setRecetaClienteEditId(null);
                                setRecetaClienteDraft(null);
                              } else {
                                setRecetaClienteEditId(rec.id);
                                setRecetaClienteDraft({
                                  ...rec,
                                  insumos: [...(rec.insumos || [])]
                                });
                              }
                            }}
                            className="text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            {estaEditando ? 'Cerrar editor' : 'Editar componentes'}
                          </button>
                        </div>
                        <h3 className="font-bold text-slate-800">{rec.rubro}</h3>
                        <p className="text-xs text-slate-500">
                          Costo insumos calculado: <strong>{formatMoney(costoCalc, config.moneda)}</strong> / {baseRec.unidad}
                          {baseRec.rendimientoHs ? ` · Rend: ${baseRec.rendimientoHs} hs/${baseRec.unidad}` : ''}
                        </p>

                        {estaEditando && (
                          <div className="border rounded-xl p-3 bg-slate-50 space-y-2 text-xs">
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                value={recetaClienteDraft.unidad || 'm²'}
                                onChange={(e) =>
                                  setRecetaClienteDraft((p) => ({ ...p, unidad: e.target.value }))
                                }
                                className="border rounded px-2 py-1 bg-white"
                              />
                              <input
                                type="number"
                                step="0.1"
                                value={recetaClienteDraft.rendimientoHs || 0}
                                onChange={(e) =>
                                  setRecetaClienteDraft((p) => ({
                                    ...p,
                                    rendimientoHs: Number(e.target.value) || 0
                                  }))
                                }
                                className="border rounded px-2 py-1 bg-white"
                              />
                            </div>

                            {(recetaClienteDraft.insumos || []).map((linea, idxLinea) => (
                              <div key={idxLinea} className="grid grid-cols-12 gap-1.5 items-center">
                                <select
                                  value={linea.insumoId}
                                  onChange={(e) =>
                                    setRecetaClienteDraft((p) => {
                                      const next = [...(p.insumos || [])];
                                      next[idxLinea] = { ...next[idxLinea], insumoId: e.target.value };
                                      return { ...p, insumos: next };
                                    })
                                  }
                                  className="col-span-7 border rounded px-1.5 py-1 bg-white"
                                >
                                  {insumosEfectivos.map((ins) => (
                                    <option key={ins.id} value={ins.id}>
                                      {ins.nombre}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="number"
                                  step="0.01"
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
                                  className="col-span-3 border rounded px-1.5 py-1 bg-white text-right"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRecetaClienteDraft((p) => ({
                                      ...p,
                                      insumos: (p.insumos || []).filter((_, i) => i !== idxLinea)
                                    }))
                                  }
                                  className="col-span-2 text-rose-600 text-center"
                                >
                                  ×
                                </button>
                              </div>
                            ))}

                            <div className="flex items-center justify-between pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setRecetaClienteDraft((p) => ({
                                    ...p,
                                    insumos: [
                                      ...(p.insumos || []),
                                      { insumoId: insumosEfectivos[0]?.id || 'ins-1', cantidad: 1 }
                                    ]
                                  }))
                                }
                                className="text-blue-600 font-semibold"
                              >
                                + Componente
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const editada = {
                                    ...recetaClienteDraft,
                                    scope: isAdminSession ? 'GLOBAL' : 'PRIVATE',
                                    ownerId: currentAccount?.id,
                                    ownerEmail: currentAccount?.email,
                                    status: isAdminSession ? 'APROBADO' : 'PENDIENTE'
                                  };
                                  setCustomRecetasExtra((prev) => {
                                    const existe = prev.some((x) => x.id === editada.id);
                                    return existe
                                      ? prev.map((x) => (x.id === editada.id ? editada : x))
                                      : [...prev, editada];
                                  });
                                  if (!isAdminSession) {
                                    await registrarPropuestaEnNube({
                                      id: 'prop-edit-' + Date.now(),
                                      status: 'PENDIENTE',
                                      ownerId: currentAccount?.id || 'anon',
                                      ownerEmail: currentAccount?.email || '',
                                      ownerNombre: currentAccount?.nombre || 'Cliente',
                                      createdAt: new Date().toISOString(),
                                      receta: editada,
                                      insumoPrivado: null
                                    });
                                  }
                                  setRecetaClienteEditId(null);
                                  setRecetaClienteDraft(null);
                                  mostrarToast(
                                    isAdminSession
                                      ? 'Receta guardada'
                                      : 'Cambios guardados en tu obra y enviados a aprobación Admin'
                                  );
                                }}
                                className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                              >
                                Guardar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs text-slate-500">Precio unitario aplicado</label>
                        <input
                          type="number"
                          value={precioFinal}
                          onChange={(e) =>
                            setRecetaOverrides((prev) => ({ ...prev, [rec.id]: Number(e.target.value) || 0 }))
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const nuevoId = 'it-' + Date.now();
                            const cantidadInicial = Number(config.superficie) || 100;
                            setItemsPresupuesto((prev) => [
                              ...prev,
                              {
                                id: nuevoId,
                                recetaId: rec.id,
                                codigo: rec.codigo,
                                rubro: rec.rubro,
                                unidad: baseRec.unidad || 'm²',
                                cantidad: cantidadInicial,
                                precioUnitario: precioFinal,
                                avancePct: 0
                              }
                            ]);
                            setVistaActiva(0);
                            mostrarToast('Receta agregada al presupuesto');
                          }}
                          className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                        >
                          Enviar al Presupuesto
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </section>
        )}

        {vistaActiva === 4 && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-800">Cronograma Gantt de Obra (12 Semanas)</h2>
            <div className="space-y-3">
              {itemsPresupuesto.map((item) => {
                const plan = ganttPlan[item.id] || { inicio: 1, duracion: 3 };
                return (
                  <div key={item.id} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center border-b pb-3">
                    <div className="md:col-span-4 text-sm font-medium text-slate-800">{item.rubro}</div>
                    <div className="md:col-span-2 flex items-center gap-2 text-xs">
                      <label>Inicio</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={plan.inicio}
                        onChange={(e) =>
                          setGanttPlan((prev) => ({
                            ...prev,
                            [item.id]: { ...plan, inicio: Math.min(12, Math.max(1, Number(e.target.value) || 1)) }
                          }))
                        }
                        className="w-16 rounded border px-2 py-1"
                      />
                    </div>
                    <div className="md:col-span-2 flex items-center gap-2 text-xs">
                      <label>Sem.</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={plan.duracion}
                        onChange={(e) =>
                          setGanttPlan((prev) => ({
                            ...prev,
                            [item.id]: { ...plan, duracion: Math.min(12, Math.max(1, Number(e.target.value) || 1)) }
                          }))
                        }
                        className="w-16 rounded border px-2 py-1"
                      />
                    </div>
                    <div className="md:col-span-4 grid grid-cols-12 gap-1">
                      {Array.from({ length: 12 }).map((_, idx) => {
                        const sem = idx + 1;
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
          </section>
        )}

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
              mostrarToast('Se mantiene privado: solo lo ve el cliente');
            }}
            onDeleteProposalGlobal={async (prop) => {
              const nextInsumos = (masterCatalog.insumos || []).filter(
                (i) => i.id !== prop.insumoPrivado?.id
              );
              const nextRecetas = (masterCatalog.recetas || []).filter(
                (r) => r.id !== prop.receta?.id
              );
              const nuevoCatalogo = { insumos: nextInsumos, recetas: nextRecetas };
              setMasterCatalog(nuevoCatalogo);
              if (db) {
                await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1'), {
                  ...nuevoCatalogo,
                  updatedAt: new Date().toISOString()
                });
                await deleteDoc(
                  doc(db, 'artifacts', appId, 'public', 'data', 'catalog_proposals', prop.id)
                );
              } else {
                localStorage.setItem('presu_master_catalog_v2', JSON.stringify(nuevoCatalogo));
              }
              setProposals((prev) => prev.filter((p) => p.id !== prop.id));
              mostrarToast('Eliminado de la base de datos para todos', 'warn');
            }}
            onUpdateSystemSettings={async (parcial) => {
              const nuevo = { ...systemSettings, ...parcial, updatedAt: HOY_ISO };
              setSystemSettings(nuevo);
              if (db) {
                const ref = doc(db, 'artifacts', appId, 'public', 'data', 'system_config', 'global');
                await setDoc(ref, nuevo, { merge: true });
              } else {
                localStorage.setItem('presu_sys_settings_v2', JSON.stringify(nuevo));
              }
              mostrarToast('Configuración global actualizada');
            }}
            onSaveMasterCatalog={async (nuevoCatalogo) => {
              setMasterCatalog(nuevoCatalogo);
              if (db) {
                const ref = doc(db, 'artifacts', appId, 'public', 'data', 'master_catalog', 'v1');
                await setDoc(ref, { ...nuevoCatalogo, updatedAt: new Date().toISOString() });
              } else {
                localStorage.setItem('presu_master_catalog_v2', JSON.stringify(nuevoCatalogo));
              }
              mostrarToast('Catálogo maestro guardado en la nube');
            }}
          />
        )}
      </main>

      {modalNuevoSubrubroOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={guardarSubrubroPrivadoYEnviarAprobacion}
            className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Nuevo Sub-rubro e Insumo Privado</h3>
                <p className="text-xs text-slate-500">
                  Queda disponible para tu obra al instante y pasa a aprobación del Administrador para hacerlo global.
                </p>
              </div>
              <button type="button" onClick={() => setModalNuevoSubrubroOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="font-semibold text-slate-600">Rubro Padre</label>
                <select
                  value={nuevoSubForm.rubroPadreCodigo}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, rubroPadreCodigo: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-2.5 py-2 bg-white"
                >
                  <option value="RUB-01">RUB-01 · Platea</option>
                  <option value="RUB-02">RUB-02 · Mampostería</option>
                  <option value="RUB-03">RUB-03 · Terminaciones</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-600">Código</label>
                <input
                  value={nuevoSubForm.codigo}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, codigo: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-2.5 py-2"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600">Unidad</label>
                <input
                  value={nuevoSubForm.unidad}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, unidad: e.target.value }))}
                  className="mt-1 w-full rounded-lg border px-2.5 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="sm:col-span-3">
                <label className="font-semibold text-slate-600">Nombre del Sub-rubro</label>
                <input
                  required
                  value={nuevoSubForm.nombre}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, nombre: e.target.value }))}
                  placeholder="Ej: Tabique placa yeso acústico"
                  className="mt-1 w-full rounded-lg border px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600">Rend. (hs/u)</label>
                <input
                  type="number"
                  step="0.1"
                  value={nuevoSubForm.rendimientoHs}
                  onChange={(e) => setNuevoSubForm((p) => ({ ...p, rendimientoHs: Number(e.target.value) || 0 }))}
                  className="mt-1 w-full rounded-lg border px-2.5 py-2"
                />
              </div>
            </div>

            <div className="border rounded-xl p-3 bg-slate-50 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">Insumo asociado</span>
                <label className="inline-flex items-center gap-1.5 text-indigo-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={nuevoSubForm.crearInsumoPrivado}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, crearInsumoPrivado: e.target.checked }))}
                  />
                  El insumo no existe (crear privado)
                </label>
              </div>

              {!nuevoSubForm.crearInsumoPrivado ? (
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={nuevoSubForm.insumoExistenteId}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, insumoExistenteId: e.target.value }))}
                    className="col-span-2 rounded-lg border px-2.5 py-2 bg-white"
                  >
                    {insumosEfectivos.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.nombre} ({i.unidad})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    value={nuevoSubForm.cantidadInsumo}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, cantidadInsumo: Number(e.target.value) || 0 }))}
                    placeholder="Cant."
                    className="rounded-lg border px-2.5 py-2 bg-white"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    required
                    value={nuevoSubForm.insumoPrivadoNombre}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, insumoPrivadoNombre: e.target.value }))}
                    placeholder="Nombre insumo"
                    className="sm:col-span-2 rounded-lg border px-2.5 py-2 bg-white"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={nuevoSubForm.insumoPrivadoPrecio}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, insumoPrivadoPrecio: Number(e.target.value) || 0 }))}
                    placeholder="Precio USD"
                    className="rounded-lg border px-2.5 py-2 bg-white"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={nuevoSubForm.cantidadInsumo}
                    onChange={(e) => setNuevoSubForm((p) => ({ ...p, cantidadInsumo: Number(e.target.value) || 0 }))}
                    placeholder="Rend. insumo"
                    className="rounded-lg border px-2.5 py-2 bg-white"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalNuevoSubrubroOpen(false)}
                className="px-4 py-2 rounded-xl border text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                Guardar y Enviar a Aprobación
              </button>
            </div>
          </form>
        </div>
      )}

      {modalMisObrasOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Mis Obras en la Nube</h3>
              <button onClick={() => setModalMisObrasOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => crearNuevaObraCloud(true)}
                className="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Nueva Obra en Blanco
              </button>
              <button
                onClick={() => crearNuevaObraCloud(false)}
                className="px-3 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Nueva con Plantilla Demo
              </button>
            </div>
            <div className="divide-y max-h-80 overflow-y-auto border rounded-xl">
              {userWorks.map((w) => (
                <div key={w.id} className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{w.config?.proyecto || 'Obra'}</div>
                    <div className="text-xs text-slate-500">
                      #{w.config?.codigo} · {w.itemsPresupuesto?.length || 0} rubros
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        cargarObraEnMemoria(w);
                        setModalMisObrasOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold"
                    >
                      Abrir
                    </button>
                    <button
                      onClick={() => duplicarObraCloud(w)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => eliminarObraCloud(w.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"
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
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl text-white text-sm font-medium shadow-lg ${
            toast.tipo === 'warn' ? 'bg-amber-600' : 'bg-slate-900'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, sub, highlight = false }) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        highlight ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-900 border-slate-200'
      }`}
    >
      <div className={`text-xs font-semibold uppercase ${highlight ? 'text-blue-100' : 'text-slate-500'}`}>
        {String(label ?? '')}
      </div>
      <div className="text-2xl font-extrabold mt-1">{String(value ?? '')}</div>
      <div className={`text-xs mt-1 ${highlight ? 'text-blue-100' : 'text-slate-400'}`}>{String(sub ?? '')}</div>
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

  const setDocConTimeout = async (ref, payload, opts = {}) => {
    if (!db) return;
    await Promise.race([
      setDoc(ref, payload, opts),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Tiempo de espera agotado en Firestore')), 6000)
      )
    ]);
  };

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
        try {
          await setDocConTimeout(
            doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', accId),
            { ...cuentaAdmin, lastLoginAt: new Date().toISOString() },
            { merge: true }
          );
        } catch {}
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
        try {
          await setDocConTimeout(
            doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', accId),
            nuevaCuenta
          );
        } catch {}
        onRegisterLocalUser?.(nuevaCuenta);
        onLoginSuccess(nuevaCuenta, false);
      } else {
        if (!existente) {
          setErrorMsg('No encontramos una cuenta. Activá "Crear cuenta nueva".');
          return;
        }
        if (existente.passwordHash && existente.passwordHash !== hashClaveSimple(password)) {
          setErrorMsg('Contraseña incorrecta.');
          return;
        }
        try {
          await setDocConTimeout(
            doc(db, 'artifacts', appId, 'public', 'data', 'registered_accounts', accId),
            { lastLoginAt: new Date().toISOString() },
            { merge: true }
          );
        } catch {}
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
              <p className="text-xs text-slate-500">Sistema Integral Editable</p>
            </div>
          </div>
          <button onClick={onAbrirManual} className="text-xs text-blue-600 hover:underline font-medium">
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
            Profesional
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
            Administrador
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
            {procesando ? 'Ingresando...' : pestanaAcceso === 'ADMIN' ? 'Entrar como Admin' : modoRegistro ? 'Crear cuenta' : 'Ingresar'}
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
          Sesión Firebase: {fbUser?.uid ? 'activa' : 'local'}
        </div>
      </div>
    </div>
  );
}

function PanelAdministradorView({
  systemSettings,
  registeredUsers,
  masterCatalog,
  proposals = [],
  onApproveProposal,
  onKeepPrivateProposal,
  onDeleteProposalGlobal,
  onUpdateSystemSettings,
  onSaveMasterCatalog
}) {
  const [clave, setClave] = useState(systemSettings.claveMaestra || 'admin123');
  const [busquedaClientes, setBusquedaClientes] = useState('');
  const [filtroRendimientos, setFiltroRendimientos] = useState('');
  const [filtroMateriales, setFiltroMateriales] = useState('');
  const [recetaSeleccionadaId, setRecetaSeleccionadaId] = useState(null);

  const [insumosEdit, setInsumosEdit] = useState(masterCatalog?.insumos || INITIAL_INSUMOS);
  const [recetasEdit, setRecetasEdit] = useState(masterCatalog?.recetas || INITIAL_RECETAS);

  useEffect(() => {
    setInsumosEdit(masterCatalog?.insumos || INITIAL_INSUMOS);
    setRecetasEdit(masterCatalog?.recetas || INITIAL_RECETAS);
  }, [masterCatalog]);

  const [excelRefName, setExcelRefName] = useState(systemSettings?.excelSourceName || 'presu_obra_limpio.xlsm');
  const [textoPegadoExcel, setTextoPegadoExcel] = useState('');
  const [csvResumen, setCsvResumen] = useState('');

  const parsearLineasCsv = (texto) => {
    const lineas = String(texto || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lineas.length) return [];
    const sep = lineas[0].includes(';') ? ';' : lineas[0].includes('\t') ? '\t' : ',';
    return lineas.map((fila) =>
      fila.split(sep).map((c) => c.replace(/^"|"$/g, '').trim())
    );
  };

  const importarArchivosListadosCsv = async (e) => {
    const archivos = Array.from(e.target.files || []);
    if (!archivos.length) return;

    let insumosMerge = [...insumosEdit];
    let recetasMerge = [...recetasEdit];
    let matCount = 0;
    let recCount = 0;
    let filasIgnoradas = 0;

    for (const file of archivos) {
      const texto = await file.text();
      const filas = parsearLineasCsv(texto);
      if (!filas.length) continue;

      const nombreLower = file.name.toLowerCase();
      const esMateriales = nombreLower.includes('material');
      const esRendimientos =
        nombreLower.includes('rendim') || nombreLower.includes('recet') || nombreLower.includes('rubro');

      const header = filas[0].map((h) => normalizarTexto(h));
      const tieneHeader =
        header.some((h) => ['tipo', 'codigo', 'cod', 'nombre', 'insumo', 'rubro', 'precio', 'rendimiento'].includes(h));

      const idxCodigo = header.findIndex((h) => h.includes('cod'));
      const idxNombre = header.findIndex((h) => h.includes('nombre') || h.includes('insumo') || h.includes('rubro') || h.includes('descrip'));
      const idxUnidad = header.findIndex((h) => h.includes('unid') || h === 'u');
      const idxPrecio = header.findIndex((h) => h.includes('precio') || h.includes('costo') || h.includes('usd') || h.includes('valor'));
      const idxRend = header.findIndex((h) => h.includes('rend') || h.includes('hs'));
      const idxFamilia = header.findIndex((h) => h.includes('fam') || h.includes('categ'));

      filas.forEach((cols, idx) => {
        if (idx === 0 && tieneHeader) return;
        const c0 = (cols[0] || '').toUpperCase();

        if (esMateriales || c0 === 'INSUMO' || c0 === 'MAT' || c0 === 'MO') {
          const offset = c0 === 'INSUMO' || c0 === 'MAT' || c0 === 'MO' ? 1 : 0;
          const codigo = (idxCodigo >= 0 ? cols[idxCodigo] : cols[offset]) || `MAT-${insumosMerge.length + 1}`;
          const nombre = (idxNombre >= 0 ? cols[idxNombre] : cols[offset + 1]) || '';
          const unidad = (idxUnidad >= 0 ? cols[idxUnidad] : cols[offset + 2]) || 'u';
          const familia = (idxFamilia >= 0 ? cols[idxFamilia] : c0 === 'MO' ? 'Mano de Obra' : 'Materiales') || 'Materiales';
          const precioRaw = (idxPrecio >= 0 ? cols[idxPrecio] : cols[offset + 3]) ?? '0';
          const precio = Number(String(precioRaw).replace(/[^0-9,.-]/g, '').replace(',', '.')) || 0;

          if (!nombre) {
            filasIgnoradas += 1;
            return;
          }
          insumosMerge.push({
            id: `ins-csv-${Date.now()}-${matCount}`,
            codigo,
            familia,
            nombre,
            unidad,
            precio,
            vigenciaDias: 60,
            actualizado: HOY_ISO,
            scope: 'GLOBAL'
          });
          matCount += 1;
        } else if (esRendimientos || c0 === 'RECETA' || c0 === 'RUBRO' || c0 === 'SUBRUBRO') {
          const offset = c0 === 'RECETA' || c0 === 'RUBRO' || c0 === 'SUBRUBRO' ? 1 : 0;
          const codigo = (idxCodigo >= 0 ? cols[idxCodigo] : cols[offset]) || `RUB-${recetasMerge.length + 1}`;
          const rubro = (idxNombre >= 0 ? cols[idxNombre] : cols[offset + 1]) || '';
          const unidad = (idxUnidad >= 0 ? cols[idxUnidad] : cols[offset + 2]) || 'm²';
          const rendRaw = (idxRend >= 0 ? cols[idxRend] : cols[offset + 3]) ?? '0';
          const rendimientoHs = Number(String(rendRaw).replace(/[^0-9,.-]/g, '').replace(',', '.')) || 0;

          if (!rubro) {
            filasIgnoradas += 1;
            return;
          }
          recetasMerge.push({
            id: `rec-csv-${Date.now()}-${recCount}`,
            codigo,
            rubro,
            unidad,
            rendimientoHs,
            scope: 'GLOBAL',
            insumos: []
          });
          recCount += 1;
        } else {
          filasIgnoradas += 1;
        }
      });
    }

    setInsumosEdit(insumosMerge);
    setRecetasEdit(recetasMerge);
    await onSaveMasterCatalog({ insumos: insumosMerge, recetas: recetasMerge });
    setCsvResumen(
      `Importados ${matCount} materiales y ${recCount} rendimientos/rubros a la nube` +
        (filasIgnoradas ? ` (${filasIgnoradas} filas sin nombre/encabezado omitidas).` : '.')
    );
    e.target.value = '';
  };

  const limpiarCatalogoEdit = async () => {
    setInsumosEdit([]);
    setRecetasEdit([]);
    await onSaveMasterCatalog({ insumos: [], recetas: [] });
    setCsvResumen('Catálogo maestro vaciado en la nube. Ya podés subir tus CSV limpios.');
  };


    const lineas = textoPegadoExcel
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lineas.length) return;

    const sep = lineas[0].includes('\t') ? '\t' : lineas[0].includes(';') ? ';' : ',';
    const insumosMerge = [...insumosEdit];
    const recetasMerge = [...recetasEdit];

    lineas.forEach((fila, idx) => {
      const cols = fila.split(sep).map((c) => c.replace(/^"|"$/g, '').trim());
      const tipo = (cols[0] || '').toUpperCase();
      if (idx === 0 && tipo === 'TIPO') return;

      if (tipo === 'INSUMO' || tipo === 'MAT' || tipo === 'MO') {
        insumosMerge.push({
          id: `ins-xl-${idx}-${Date.now()}`,
          codigo: cols[1] || `MAT-${insumosMerge.length + 1}`,
          familia: cols[2] || 'General',
          nombre: cols[3] || 'Insumo presu_obra_limpio',
          unidad: tipo === 'MO' ? 'hs' : 'u',
          precio: Number(String(cols[4] || '0').replace(',', '.')) || 0,
          vigenciaDias: 60,
          actualizado: HOY_ISO,
          scope: 'GLOBAL'
        });
      } else if (tipo === 'RECETA' || tipo === 'RUBRO' || tipo === 'SUBRUBRO') {
        recetasMerge.push({
          id: `rec-xl-${idx}-${Date.now()}`,
          codigo: cols[1] || `RUB-${recetasMerge.length + 1}`,
          rubro: cols[3] || 'Rubro presu_obra_limpio',
          unidad: cols[2] || 'm²',
          rendimientoHs: Number(String(cols[4] || '0').replace(',', '.')) || 0,
          scope: 'GLOBAL',
          insumos: []
        });
      }
    });

    setInsumosEdit(insumosMerge);
    setRecetasEdit(recetasMerge);
    await onUpdateSystemSettings({ excelSourceName: excelRefName });
    await onSaveMasterCatalog({ insumos: insumosMerge, recetas: recetasMerge });
    setTextoPegadoExcel('');
  };

  const recetasFiltradas = useMemo(() => {
    const q = normalizarTexto(filtroRendimientos);
    if (!q) return recetasEdit;
    return recetasEdit.filter((r) => normalizarTexto(`${r.codigo || ''} ${r.rubro || ''}`).includes(q));
  }, [recetasEdit, filtroRendimientos]);

  const materialesFiltrados = useMemo(() => {
    const q = normalizarTexto(filtroMateriales);
    if (!q) return insumosEdit;
    return insumosEdit.filter((i) =>
      normalizarTexto(`${i.codigo || ''} ${i.familia || ''} ${i.nombre || ''}`).includes(q)
    );
  }, [insumosEdit, filtroMateriales]);

  const clientesFiltrados = useMemo(() => {
    const q = normalizarTexto(busquedaClientes);
    if (!q) return registeredUsers;
    return registeredUsers.filter((u) =>
      normalizarTexto(`${u.nombre || ''} ${u.email || ''} ${u.id || ''}`).includes(q)
    );
  }, [registeredUsers, busquedaClientes]);

  const recetaActiva = recetasEdit.find((r) => r.id === recetaSeleccionadaId) || null;

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5 text-blue-600" />
          Panel de Administración — Catálogo Maestro en la Nube
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            placeholder="Nueva clave maestra"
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
            Publicar Catálogo Maestro ({insumosEdit.length} mat · {recetasEdit.length} rub)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800">1) Buscador de Rendimientos / Rubros</h3>
            <button
              type="button"
              onClick={() => {
                const nueva = {
                  id: 'rec-' + Date.now(),
                  codigo: `RUB-${recetasEdit.length + 1}`,
                  rubro: 'Nuevo rubro con rendimiento',
                  unidad: 'm²',
                  rendimientoHs: 1.5,
                  scope: 'GLOBAL',
                  insumos: []
                };
                setRecetasEdit((p) => [nueva, ...p]);
                setRecetaSeleccionadaId(nueva.id);
              }}
              className="text-xs text-blue-600 font-semibold"
            >
              + Nuevo rubro
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={filtroRendimientos}
              onChange={(e) => setFiltroRendimientos(e.target.value)}
              placeholder="Filtrar rendimientos (ej: muro, platea, revoque)..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div className="max-h-56 overflow-y-auto divide-y border rounded-lg">
            {recetasFiltradas.map((rec) => (
              <button
                key={rec.id}
                type="button"
                onClick={() => setRecetaSeleccionadaId(rec.id)}
                className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-blue-50 ${
                  recetaSeleccionadaId === rec.id ? 'bg-blue-50 font-semibold' : ''
                }`}
              >
                <span className="truncate">
                  <strong className="text-blue-600 mr-1.5">{rec.codigo}</strong>
                  {rec.rubro}
                </span>
                <span className="text-slate-500 shrink-0 ml-2">
                  {rec.rendimientoHs || 0} hs/{rec.unidad}
                </span>
              </button>
            ))}
          </div>

          {recetaActiva && (
            <div className="border-t pt-3 space-y-2 text-xs bg-slate-50 rounded-lg p-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">
                  Editar materiales y mano de obra: {recetaActiva.rubro}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRecetasEdit((prev) =>
                      prev.map((r) =>
                        r.id === recetaActiva.id
                          ? { ...r, insumos: [...(r.insumos || []), { insumoId: insumosEdit[0]?.id || 'ins-1', cantidad: 1 }] }
                          : r
                      )
                    )
                  }
                  className="text-blue-600 font-semibold"
                >
                  + Agregar elemento
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={recetaActiva.rubro}
                  onChange={(e) =>
                    setRecetasEdit((p) =>
                      p.map((x) => (x.id === recetaActiva.id ? { ...x, rubro: e.target.value } : x))
                    )
                  }
                  className="border rounded px-2 py-1 bg-white"
                />
                <input
                  type="number"
                  step="0.1"
                  value={recetaActiva.rendimientoHs || 0}
                  onChange={(e) =>
                    setRecetasEdit((p) =>
                      p.map((x) =>
                        x.id === recetaActiva.id ? { ...x, rendimientoHs: Number(e.target.value) || 0 } : x
                      )
                    )
                  }
                  className="border rounded px-2 py-1 bg-white"
                />
              </div>
              {(recetaActiva.insumos || []).map((linea, idxLinea) => (
                <div key={idxLinea} className="grid grid-cols-12 gap-1.5 items-center">
                  <select
                    value={linea.insumoId}
                    onChange={(e) =>
                      setRecetasEdit((prev) =>
                        prev.map((r) => {
                          if (r.id !== recetaActiva.id) return r;
                          const next = [...(r.insumos || [])];
                          next[idxLinea] = { ...next[idxLinea], insumoId: e.target.value };
                          return { ...r, insumos: next };
                        })
                      )
                    }
                    className="col-span-7 border rounded px-2 py-1 bg-white"
                  >
                    {insumosEdit.map((ins) => (
                      <option key={ins.id} value={ins.id}>
                        {ins.nombre} ({ins.familia})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    value={linea.cantidad}
                    onChange={(e) =>
                      setRecetasEdit((prev) =>
                        prev.map((r) => {
                          if (r.id !== recetaActiva.id) return r;
                          const next = [...(r.insumos || [])];
                          next[idxLinea] = { ...next[idxLinea], cantidad: Number(e.target.value) || 0 };
                          return { ...r, insumos: next };
                        })
                      )
                    }
                    className="col-span-3 border rounded px-2 py-1 bg-white text-right"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setRecetasEdit((prev) =>
                        prev.map((r) =>
                          r.id === recetaActiva.id
                            ? { ...r, insumos: (r.insumos || []).filter((_, i) => i !== idxLinea) }
                            : r
                        )
                      )
                    }
                    className="col-span-2 text-rose-600 text-center"
                  >
                    Quitar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800">2) Buscador de Materiales (Nombre, Unidad y Costo)</h3>
            <button
              type="button"
              onClick={() =>
                setInsumosEdit((prev) => [
                  {
                    id: 'ins-' + Date.now(),
                    codigo: `MAT-${prev.length + 1}`,
                    familia: 'General',
                    nombre: 'Nuevo material',
                    unidad: 'u',
                    precio: 10,
                    vigenciaDias: 60,
                    actualizado: HOY_ISO,
                    scope: 'GLOBAL'
                  },
                  ...prev
                ])
              }
              className="text-xs text-blue-600 font-semibold"
            >
              + Nuevo material
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={filtroMateriales}
              onChange={(e) => setFiltroMateriales(e.target.value)}
              placeholder="Filtrar materiales (ej: cemento, ladrillo, oficial)..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div className="max-h-80 overflow-y-auto space-y-1.5 text-xs">
            {materialesFiltrados.map((ins) => (
              <div key={ins.id} className="grid grid-cols-12 gap-1.5 items-center">
                <input
                  value={ins.nombre}
                  onChange={(e) =>
                    setInsumosEdit((p) => p.map((x) => (x.id === ins.id ? { ...x, nombre: e.target.value } : x)))
                  }
                  className="col-span-6 border rounded px-2 py-1"
                />
                <input
                  value={ins.unidad || 'u'}
                  onChange={(e) =>
                    setInsumosEdit((p) => p.map((x) => (x.id === ins.id ? { ...x, unidad: e.target.value } : x)))
                  }
                  className="col-span-2 border rounded px-2 py-1 text-center"
                />
                <input
                  type="number"
                  step="0.1"
                  value={ins.precio}
                  onChange={(e) =>
                    setInsumosEdit((p) =>
                      p.map((x) => (x.id === ins.id ? { ...x, precio: Number(e.target.value) || 0 } : x))
                    )
                  }
                  className="col-span-2 border rounded px-2 py-1 text-right"
                />
                <button
                  type="button"
                  onClick={() => setInsumosEdit((p) => p.filter((x) => x.id !== ins.id))}
                  className="col-span-2 text-rose-600 text-center"
                >
                  Quitar
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="border border-slate-200 bg-slate-50 rounded-xl p-4 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-slate-800">Ingreso directo desde Excel ({excelRefName})</span>
          <div className="flex flex-wrap items-center gap-2">
            <label className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer">
              Subir CSV Materiales / Rendimientos
              <input
                type="file"
                accept=".csv,text/csv"
                multiple
                onChange={importarArchivosListadosCsv}
                className="hidden"
              />
            </label>
            <input
              value={excelRefName}
              onChange={(e) => setExcelRefName(e.target.value)}
              className="border rounded-lg px-2.5 py-1 bg-white w-56"
            />
            <button
              type="button"
              onClick={importarTextoPegadoPresuObra}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
            >
              Cargar y Publicar
            </button>
          </div>
        </div>
        {csvResumen && (
          <div className="text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 font-medium">
            {csvResumen}
          </div>
        )}
        <textarea
          rows={3}
          value={textoPegadoExcel}
          onChange={(e) => setTextoPegadoExcel(e.target.value)}
          placeholder="Pegá acá filas copiadas de Excel (TIPO;CODIGO;FAMILIA_O_UNIDAD;NOMBRE_O_RUBRO;PRECIO_O_REND_HS)"
          className="w-full border rounded-lg p-2.5 bg-white font-mono text-[11px]"
        />
      </div>

      <div className="border border-amber-200 bg-amber-50/40 rounded-xl p-4 space-y-3">
        <h3 className="font-bold text-sm text-slate-900">
          Cambios o Agregados Propuestos por Clientes ({proposals.filter((p) => p.status === 'PENDIENTE').length} pendientes)
        </h3>
        {proposals.length === 0 ? (
          <p className="text-xs text-slate-500">No hay propuestas cargadas por clientes todavía.</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {proposals.map((prop) => (
              <div
                key={prop.id}
                className="bg-white border rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-800">
                    {prop.receta?.codigo} · {prop.receta?.rubro}
                    <span className="ml-2 text-[10px] font-normal text-slate-500">
                      (Cliente: {prop.ownerNombre || prop.ownerEmail})
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Estado: <strong>{prop.status}</strong>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onApproveProposal?.(prop)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    Validar (Global)
                  </button>
                  <button
                    type="button"
                    onClick={() => onKeepPrivateProposal?.(prop)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold"
                  >
                    Mantener (Privado)
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProposalGlobal?.(prop)}
                    className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 font-semibold"
                  >
                    Eliminar (Todos)
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Users className="w-4 h-4 text-slate-400" />
          <span>Clientes registrados: <strong>{registeredUsers.length}</strong></span>
        </div>

        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={busquedaClientes}
            onChange={(e) => setBusquedaClientes(e.target.value)}
            placeholder="Buscar cliente por nombre o email..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <div className="border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="text-left px-4 py-2.5">Cliente / Estudio</th>
                <th className="text-left px-4 py-2.5">Email</th>
                <th className="text-left px-4 py-2.5">Alta</th>
                <th className="text-left px-4 py-2.5">Rol</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {clientesFiltrados.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2.5 font-medium">{u.nombre || '—'}</td>
                  <td className="px-4 py-2.5 text-slate-600">{u.email || '—'}</td>
                  <td className="px-4 py-2.5 text-slate-500 text-xs">{u.createdAt || '—'}</td>
                  <td className="px-4 py-2.5">{u.isAdmin ? 'Admin' : 'Profesional'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function ModalVisorManual({ placaIdx, setPlacaIdx, onClose }) {
  const placa = MANUAL_PLACAS[placaIdx] || MANUAL_PLACAS[0];
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-blue-600">GUÍA RÁPIDA</span>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>
        <h3 className="text-lg font-bold text-slate-900">{placa.titulo}</h3>
        <p className="text-sm text-slate-600 leading-relaxed">{placa.texto}</p>
        <div className="flex items-center justify-between pt-2">
          <button
            disabled={placaIdx === 0}
            onClick={() => setPlacaIdx((i) => Math.max(0, i - 1))}
            className="px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            Anterior
          </button>
          <span className="text-xs text-slate-400">
            {placaIdx + 1} / {MANUAL_PLACAS.length}
          </span>
          <button
            disabled={placaIdx === MANUAL_PLACAS.length - 1}
            onClick={() => setPlacaIdx((i) => Math.min(MANUAL_PLACAS.length - 1, i + 1))}
            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40"
          >
            Siguiente
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
