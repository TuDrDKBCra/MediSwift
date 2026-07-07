import { useRef } from 'react';
import type { Patient, Theme } from '../types';

interface Props {
    patient: Patient;
    theme: Theme;
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="mb-4">
        <h3 className="font-bold text-emerald-400 border-b border-slate-600 pb-1 mb-2">{title}</h3>
        <div className="text-slate-300 whitespace-pre-wrap">{children}</div>
    </div>
);

const DataPoint: React.FC<{ label: string; value?: string | number | null }> = ({ label, value }) => (
    <div className="flex">
        <span className="w-40 text-slate-400">{label}:</span>
        <span className="font-medium">{value || 'N/A'}</span>
    </div>
);

export const Nom004Tab = ({ patient, theme }: Props) => {
    const printRef = useRef<HTMLDivElement>(null);
    const {
        nombre,
        edad,
        fechaIngreso,
        aseguradora,
        poliza,
        siniestro,
        signosVitales,
        notaMedica,
        solicitudes,
        receta,
    } = patient;

    const handlePrint = () => {
        if (printRef.current) {
            const printWindow = window.open('', '_blank', 'height=800,width=800');
            if (printWindow) {
                printWindow.document.write('<html><head><title>Expediente Clínico</title>');
                printWindow.document.write(`
                    <style>
                        body { font-family: sans-serif; color: #333; }
                        .summary-container { max-width: 800px; margin: 20px; }
                        h2 { font-size: 1.5rem; margin-bottom: 1.5rem; color: #111; }
                        h3 { font-size: 1.1rem; border-bottom: 1px solid #ccc; padding-bottom: 4px; margin-bottom: 8px; color: #059669; }
                        .section { margin-bottom: 1rem; }
                        .data-point { display: flex; margin-bottom: 4px; }
                        .data-point-label { width: 160px; color: #555; }
                        .data-point-value { font-weight: 500; }
                        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; }
                        p { margin-top: 8px; white-space: pre-wrap; }
                    </style>
                `);
                printWindow.document.write('</head><body>');
                printWindow.document.write(printRef.current.innerHTML);
                printWindow.document.write('</body></html>');
                printWindow.document.close();
                printWindow.print();
            }
        }
    };

    return (
        <div className={`p-6 rounded-xl border max-w-4xl ${theme.panel} font-mono text-sm`}>
            <div className="flex justify-between items-center mb-6">
                <h2 className="font-sans font-black text-2xl text-slate-200">Expediente Clínico (Resumen NOM-004)</h2>
                <button onClick={handlePrint} className={`${theme.accent} px-5 py-2 rounded-lg text-sm font-bold text-white flex items-center gap-2`}>
                    🖨️ Imprimir Resumen
                </button>
            </div>

            <div ref={printRef}>
                {/* A hidden title for the print view */}
                <div className="hidden print:block">
                    <h2>Expediente Clínico: {nombre}</h2>
                </div>
                <Section title="FICHA DE IDENTIFICACIÓN">
                    <DataPoint label="Nombre" value={nombre} />
                    <DataPoint label="Edad" value={`${edad} años`} />
                    <DataPoint label="Fecha de Ingreso" value={fechaIngreso} />
                    <DataPoint label="Aseguradora" value={aseguradora} />
                    <DataPoint label="Póliza" value={poliza} />
                    <DataPoint label="Siniestro" value={siniestro} />
                </Section>

                <Section title="SIGNOS VITALES Y TRIAGE">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                        <DataPoint label="T/A" value={signosVitales?.ta} />
                        <DataPoint label="Frec. Cardiaca" value={signosVitales?.fc ? `${signosVitales.fc} lpm` : 'N/A'} />
                        <DataPoint label="Frec. Respiratoria" value={signosVitales?.fr ? `${signosVitales.fr} rpm` : 'N/A'} />
                        <DataPoint label="Temperatura" value={signosVitales?.temp ? `${signosVitales.temp} °C` : 'N/A'} />
                        <DataPoint label="Glucosa" value={signosVitales?.glucosa ? `${signosVitales.glucosa} mg/dL` : 'N/A'} />
                        <DataPoint label="Sat O₂" value={signosVitales?.satO2 ? `${signosVitales.satO2} %` : 'N/A'} />
                    </div>
                    {signosVitales?.notasTriage && <p className="mt-2 text-slate-300">{signosVitales.notasTriage}</p>}
                </Section>

                <Section title="NOTA MÉDICA DE URGENCIAS">
                    {notaMedica || 'Sin registrar.'}
                </Section>

                <Section title="SOLICITUDES">
                    <DataPoint label="Laboratorio" value={solicitudes?.lab || 'Sin registrar.'} />
                    <DataPoint label="Imagenología" value={solicitudes?.imaging || 'Sin registrar.'} />
                </Section>

                <Section title="RECETA MÉDICA">{receta || 'Sin registrar.'}</Section>
            </div>
        </div>
    );
};