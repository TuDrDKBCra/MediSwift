import { useEffect, useState } from 'react';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Patient } from '../types';

export function useClinicalPredictions(medicoId?: string) {
  const [motivos, setMotivos] = useState<string[]>([]);
  const [medicamentos, setMedicamentos] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function fetchPredictions() {
      try {
        setLoading(true);
        // Traer hasta 300 pacientes recientes para extraer estadísticas.
        const q = medicoId 
          ? query(collection(db, 'patients'), where('medicoAtencion', '==', medicoId), limit(300))
          : query(collection(db, 'patients'), limit(300));
        
        const snap = await getDocs(q);
        const motivosCount: Record<string, number> = {};
        const medsCount: Record<string, number> = {};

        snap.forEach((doc) => {
          const p = doc.data() as Patient;
          
          // 1. Extraer motivoConsulta
          const motivo = p.historiaClinicaNom004?.motivoConsulta?.trim();
          if (motivo && motivo.length > 2 && motivo.length < 50) {
            // Normalizar (minúsculas y quitar espacios extra)
            const key = motivo.toLowerCase().replace(/\s+/g, ' ');
            motivosCount[key] = (motivosCount[key] || 0) + 1;
          } else if (motivo) {
            // Si es largo, intentar extraer las primeras palabras
            const words = motivo.split(' ');
            if (words.length > 0) {
              const short = words.slice(0, 4).join(' ').replace(/[,.\n]/g, '').toLowerCase();
              if (short.length > 2) motivosCount[short] = (motivosCount[short] || 0) + 1;
            }
          }

          // 2. Extraer Medicamentos
          // Priorizamos extraerlos del array estructurado de receta si existe
          if (Array.isArray(p.receta)) {
             p.receta.forEach(r => {
               if (r.medicamento) {
                 const m = r.medicamento.trim().toLowerCase().replace(/\s+/g, ' ');
                 if (m.length > 2) medsCount[m] = (medsCount[m] || 0) + 1;
               }
             });
          }
          // Si no, extraer heurísticamente del tratamientoPlan
          else if (p.historiaClinicaNom004?.tratamientoPlan) {
            const plan = p.historiaClinicaNom004.tratamientoPlan;
            // Buscar patrones comunes como viñetas "- Paracetamol" o "1. Ketorolaco"
            const lines = plan.split('\n');
            lines.forEach(line => {
               const cleanLine = line.replace(/^[\-•1-9.\s]+/, '').trim();
               if (cleanLine.length > 3 && cleanLine.length < 30 && !cleanLine.includes('reposo') && !cleanLine.includes('dieta')) {
                  const m = cleanLine.split(' ')[0].toLowerCase(); // primer palabra suele ser el med
                  if (m.length > 3) medsCount[m] = (medsCount[m] || 0) + 1;
               }
            });
          }
        });

        if (!mounted) return;

        // Ordenar y tomar los top
        const topMotivos = Object.entries(motivosCount)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(e => e[0].charAt(0).toUpperCase() + e[0].slice(1));
        
        const topMeds = Object.entries(medsCount)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(e => e[0].charAt(0).toUpperCase() + e[0].slice(1));

        // Si no hay datos suficientes, ponemos fallbacks basados en data realista
        setMotivos(topMotivos.length > 0 ? topMotivos : ['Dolor abdominal', 'Cefalea', 'Fiebre', 'Infección de vías respiratorias', 'Control']);
        setMedicamentos(topMeds.length > 0 ? topMeds : ['Paracetamol', 'Ketorolaco', 'Omeprazol', 'Ceftriaxona', 'Dexametasona']);
      } catch (err) {
        console.error('Error fetching clinical predictions:', err);
        if (!mounted) return;
        setMotivos(['Dolor abdominal', 'Cefalea', 'Fiebre', 'Control']);
        setMedicamentos(['Paracetamol', 'Ketorolaco', 'Omeprazol']);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    fetchPredictions();
    return () => { mounted = false; };
  }, [medicoId]);

  return { motivos, medicamentos, loading };
}
