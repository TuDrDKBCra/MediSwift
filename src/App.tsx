import { useState, useEffect, type FC, type FormEvent } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged, type User } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, onSnapshot, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { type Patient, type Med, type Notification, type Theme } from './types';
import { SignosVitalesTab } from './components/SignosVitalesTab';
import { NotaMedicaTab } from './components/NotaMedicaTab';
import { SolicitudesTab } from './components/SolicitudesTab';
import { RecetaTab } from './components/RecetaTab';
import { FinanzasTab } from './components/FinanzasTab';
import { Nom004Tab } from './components/Nom004Tab';


// === FIREBASE ===
const firebaseConfig = {
    apiKey: "AIzaSyDXdYJitkWce4HGzw-o0Pw9dZuuyoKTVuA", // Replace with your actual API key
    authDomain: "mediswift-hospital.firebaseapp.com",
    projectId: "mediswift-hospital",
    storageBucket: "mediswift-hospital.firebasestorage.app",
    messagingSenderId: "286501352631",
    appId: "1:286501352631:web:fc414c9599c0d210b2c932",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export default function App() {
    const [user, setUser] = useState<User | null>(null);
    const [patients, setPatients] = useState<Patient[]>([]);
    const [medStock, setMedStock] = useState<Med[]>([]);

    const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState('signos');
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('Todos');
    const [showReceptionModal, setShowReceptionModal] = useState(false);
    const [notification, setNotification] = useState<Notification | null>(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);


    const triggerNotification = (text: string, type = 'success') => {
        setNotification({ text, type });
        setTimeout(() => setNotification(null), 3200);
    };

    // Auth
    useEffect(() => {
        signInAnonymously(auth).catch(console.error);
        const unsub = onAuthStateChanged(auth, (user) => setUser(user));
        return unsub;
    }, []);


    // Pacientes realtime
    useEffect(() => {
        if (!user) return;
        const unsub = onSnapshot(collection(db, 'patients'), (snapshot) => {
            const list: Patient[] = [];
            snapshot.forEach(doc => list.push({ id: doc.id, ...doc.data() } as Patient));
            list.sort((a, b) => {
                const order = { Rojo: 1, Amarillo: 2, Verde: 3 };
                return (order[a.prioridad] || 4) - (order[b.prioridad] || 4) || new Date(b.fechaIngreso).getTime() - new Date(a.fechaIngreso).getTime();
            });
            setPatients(list);
        });
        return unsub;
    }, [user]);

    // Stock
    useEffect(() => {
        if (!user) return;
        const unsub = onSnapshot(collection(db, 'meds'), (snapshot) => {
            const list: Med[] = [];
            snapshot.forEach(doc => list.push({ id: doc.id, ...doc.data() } as Med));
            setMedStock(list);
        });
        return unsub;
    }, [user]);

    const savePatient = async (updatedPatient: Partial<Patient> & { id: string }) => {
        if (!user) return;
        try {
            await setDoc(doc(db, 'patients', updatedPatient.id), { ...updatedPatient, updatedAt: serverTimestamp() }, { merge: true });
            triggerNotification(`✓ Guardado: ${updatedPatient.nombre || 'Paciente'}`);
        } catch (e) {
            console.error("Error saving patient:", e);
            triggerNotification("Error al guardar", "error");
        }
    };
    
    const deletePatient = async (patientId: string) => {
        if (!user) return;
        try {
            await deleteDoc(doc(db, 'patients', patientId));
            triggerNotification(`✓ Paciente eliminado`);
            setSelectedPatientId(null); // Deselect patient
        } catch (e) {
            console.error("Error deleting patient:", e);
            triggerNotification("Error al eliminar", "error");
        }
        setShowDeleteConfirmation(false);
    };

    const activePatient = patients.find(p => p.id === selectedPatientId);

    const filteredPatients = patients.filter(p => {
        const match = (p.nombre || '').toLowerCase().includes(searchQuery.toLowerCase()) || (p.id || '').toLowerCase().includes(searchQuery.toLowerCase());
        const statusMatch = statusFilter === 'Todos' || p.estado === statusFilter;
        return match && statusMatch;
    });

    // === DARK THEME + COLORES CLÍNICA ===
    const theme: Theme = {
        bg: 'bg-[#0F172A]',
        panel: 'bg-[#1E293B] border-[#334155]',
        input: 'bg-[#0F172A] border-[#475569] text-slate-100',
        text: 'text-slate-100',
        muted: 'text-slate-400',
        accent: 'bg-[#0EA5E9] hover:bg-[#0284C8]',
        accentGreen: 'bg-emerald-500 hover:bg-emerald-600',
    };

    const getPrioridadColor = (p?: 'Rojo' | 'Amarillo' | 'Verde') => {
        if (p === 'Rojo') return 'bg-red-500 text-white';
        if (p === 'Amarillo') return 'bg-amber-500 text-black';
        return 'bg-emerald-500 text-white';
    };

    return (
        <div className={`h-screen w-screen ${theme.bg} ${theme.text} font-sans flex flex-col overflow-hidden`}>

            {/* HEADER */}
            <header className={`h-16 px-4 flex items-center justify-between border-b shrink-0 ${theme.panel}`}>
                <div className="flex items-center gap-2">
                    <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 rounded-lg hover:bg-slate-700">
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
                    </button>
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center">
                            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v12m-6-6h12" /></svg>
                        </div>
                        <div>
                            <div className="font-black text-2xl tracking-tight">Médica de la Ciudad</div>
                            <div className="text-[10px] text-emerald-400 -mt-1 font-bold">CUIDAMOS LA VIDA • MEXICALI</div>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="px-3 py-1 text-xs rounded-full bg-emerald-500/10 text-emerald-400 font-bold">Firebase Sync Activo</div>
                    <button onClick={() => setShowReceptionModal(true)} className={`${theme.accent} px-5 py-2 rounded-lg text-sm font-bold text-white flex items-center gap-2`}>
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M10 2a1 1 0 011 1v6h6a1 1 0 110 2h-6v6a1 1 0 11-2 0v-6H3a1 1 0 110-2h6V3a1 1 0 011-1z" /></svg>
                        Nuevo Ingreso
                    </button>
                </div>
            </header>

            {/* NOTIFICACIÓN */}
            {notification && (
                <div className={`fixed top-20 right-6 z-50 px-4 py-2.5 rounded-lg shadow-xl text-white text-sm font-bold ${notification.type === 'success' ? 'bg-emerald-600' : 'bg-red-600'}`}>
                    {notification.text}
                </div>
            )}

            <div className="flex-1 flex overflow-hidden">

                {/* SIDEBAR PACIENTES */}
                <aside className={`transition-all duration-300 border-r flex flex-col shrink-0 ${theme.panel} ${isSidebarOpen ? 'w-80' : 'w-0'}`}>
                    <div className="p-3 border-b border-[#334155]">
                        <input
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            placeholder="Buscar paciente..."
                            className={`w-full px-4 py-2.5 rounded-lg text-sm border ${theme.input}`}
                        />
                        <div className="flex gap-1 mt-2 flex-wrap">
                            {['Todos', 'Espera Triage', 'En Consulta', 'Espera Aseguradora', 'Alta'].map(f => (
                                <button key={f} onClick={() => setStatusFilter(f)}
                                    className={`px-3 py-1 text-xs rounded-md font-medium ${statusFilter === f ? 'bg-[#0EA5E9] text-white' : 'bg-[#334155] text-slate-300'}`}>
                                    {f}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-2 space-y-1">
                        {filteredPatients.map(pat => (
                            <div key={pat.id} onClick={() => { setSelectedPatientId(pat.id); setActiveTab('signos'); }}
                                className={`p-3 rounded-lg border cursor-pointer transition ${selectedPatientId === pat.id ? 'border-[#0EA5E9] bg-[#0EA5E9]`/10`' : 'border-transparent hover:`bg-slate-700/50`'}`}>
                                <div className="flex justify-between items-start">
                                    <div>
                                        <div className="font-bold text-base whitespace-nowrap">{pat.nombre}</div>
                                        <div className="text-xs text-emerald-400 font-mono">{pat.id}</div>
                                    </div>
                                    <div className="flex flex-col items-end gap-1">
                                        <span className={`px-2.5 py-0.5 text-xs rounded-full font-bold ${getPrioridadColor(pat.prioridad)}`}>
                                            {pat.prioridad}
                                        </span>
                                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-700 text-slate-300">{pat.estado}</span>
                                    </div>
                                </div>
                                <div className="text-xs mt-2 text-slate-400">{pat.aseguradora} • {pat.edad} años</div>
                            </div>
                        ))}
                    </div>
                </aside>

                {/* MAIN AREA */}
                <main className="flex-1 flex flex-col overflow-y-hidden">
                    {activePatient ? (
                        <>
                            {/* Patient Header */}
                            <div className={`px-6 py-3 border-b flex items-center justify-between shrink-0 ${theme.panel}`}>
                                <div className="flex items-center gap-3">
                                    <span className="text-2xl font-black">{activePatient.nombre}</span>
                                    <span className={`px-4 py-1 rounded-full text-sm font-bold ${getPrioridadColor(activePatient.prioridad)}`}>
                                        {activePatient.prioridad}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <select value={activePatient.estado} onChange={e => savePatient({ id: activePatient.id, estado: e.target.value })}
                                        className={`px-4 py-2 rounded-lg text-sm border ${theme.input}`}>
                                        <option>Espera Triage</option>
                                        <option>En Consulta</option>
                                        <option>Espera Aseguradora</option>
                                        <option>Alta</option>
                                    </select>
                                    <button onClick={() => setShowDeleteConfirmation(true)} className="p-2 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30">
                                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clipRule="evenodd" /></svg>
                                    </button>
                                </div>
                            </div>

                            {/* Tabs */}
                            <div className="px-6 flex gap-1 border-b border-[#334155] bg-[#1E293B] overflow-x-auto shrink-0">
                                {[
                                    { id: 'signos', label: '🩺 Signos Vitales' },
                                    { id: 'nota', label: '📝 Nota Médica' },
                                    { id: 'solicitudes', label: '🧪 Solicitudes' },
                                    { id: 'receta', label: '💊 Recetas' },
                                    { id: 'finanzas', label: '💰 Finanzas' },
                                    { id: 'nom004', label: '📋 Expediente' }
                                ].map(tab => (
                                    <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                                        className={`px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap ${activeTab === tab.id ? 'border-[#0EA5E9] text-[#38BDF8]' : 'border-transparent text-slate-400 hover:text-slate-200'}`}>
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Tab Content */}
                            <div className="flex-1 overflow-y-auto p-6 bg-[#0F172A]">
                                {activeTab === 'signos' && <SignosVitalesTab patient={activePatient} onSave={savePatient} theme={theme} />}
                                {activeTab === 'nota' && <NotaMedicaTab patient={activePatient} onSave={savePatient} theme={theme} />}
                                {activeTab === 'solicitudes' && <SolicitudesTab patient={activePatient} onSave={savePatient} theme={theme} />}
                                {activeTab === 'receta' && <RecetaTab patient={activePatient} onSave={savePatient} theme={theme} />}
                                {activeTab === 'receta' && <RecetaTab patient={activePatient} onSave={savePatient} medStock={medStock} theme={theme} />}
                                {activeTab === 'finanzas' && <FinanzasTab patient={activePatient} onSave={savePatient} theme={theme} />}
                                {activeTab === 'nom004' && <Nom004Tab patient={activePatient} theme={theme} />}
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex items-center justify-center text-center text-slate-500">
                            <div>
                                <div className="text-7xl mb-4 opacity-20">🏥</div>
                                <h2 className="text-3xl font-black text-slate-400">Médica de la Ciudad</h2>
                                <p className="mt-2">Selecciona un paciente o registra uno nuevo para comenzar.</p>
                            </div>
                        </div>
                    )}
                </main>
            </div>

            {showReceptionModal && <ReceptionModal onClose={() => setShowReceptionModal(false)} onAddPatient={(p) => { savePatient(p); setSelectedPatientId(p.id); }} theme={theme} />}
            {showDeleteConfirmation && activePatient && (
                <ConfirmationModal
                    title="Eliminar Paciente"
                    message={`¿Estás seguro de que quieres eliminar a ${activePatient.nombre}? Esta acción es permanente y no se puede deshacer.`}
                    onConfirm={() => deletePatient(activePatient.id)}
                    onCancel={() => setShowDeleteConfirmation(false)}
                    theme={theme}
                />
            )}
        </div>
    );
}