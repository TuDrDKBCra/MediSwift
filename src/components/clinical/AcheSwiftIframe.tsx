import React, { useEffect, useRef } from 'react';
import type { Patient } from '../../types';

interface Props {
  patient: Patient;
}

export function AcheSwiftIframe({ patient }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'object' || !event.data.type) return;

      if (event.data.type === 'ACHE_SWIFT_DATA_SAVED') {
        console.log('[AcheSwiftIframe] Datos recibidos del iframe para guardar:', event.data.payload);
        
        // El usuario dio clic en Guardar en el iframe.
        // Como el iframe apunta a ache-swift.firebaseapp.com, nosotros interceptamos 
        // el evento aquí y lo guardamos en mediswift-hospital.firebaseapp.com
        try {
          const { doc, setDoc } = await import('firebase/firestore');
          const { db } = await import('../../lib/firebase');
          const patientId = event.data.patientId || patient.id;
          
          if (!patientId) return;

          // Guardamos en hc_pacientes_global usando el modelo de datos de MediSwift
          await setDoc(doc(db, 'hc_pacientes_global', patientId), {
            data: event.data.payload,
            updatedAt: new Date().toISOString()
          }, { merge: true });

          console.log('[AcheSwiftIframe] Sincronización exitosa con MediSwift Firebase.');
        } catch (error) {
          console.error('[AcheSwiftIframe] Error al guardar datos en Firebase:', error);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [patient.id]);

  // Enviar paciente al iframe cada vez que cambie
  useEffect(() => {
    if (!iframeRef.current || !iframeRef.current.contentWindow) return;
    
    const iframeWindow = iframeRef.current.contentWindow;

    const syncPatient = () => {
      // Transformar patient a formato AcheSwift
      const payload = {
        id: patient.id,
        folio: patient.id,
        nombre: patient.nombre,
        edad: patient.edad,
        sexo: patient.sexo,
        fechaNacimiento: patient.fechaNacimiento,
        data: patient.data || {} // Los campos granulares de AcheSwift
      };

      iframeWindow.postMessage({
        type: 'MEDISWIFT_PATIENT_UPDATED',
        payload
      }, '*');
      
      // Enviar comando para que se posicione en "doc_hc" si es necesario
      iframeWindow.postMessage({
        type: 'ACHE_SWIFT_SET_DOC_TIPO',
        value: 'doc_hc'
      }, '*');
    };

    // Usar onLoad del iframe la primera vez, o inyectar directamente si ya cargó
    if (iframeRef.current) {
      iframeRef.current.onload = () => {
        syncPatient();
        // Inyectar CSS para ocultar el left-rail y encabezados que sobran
        try {
          iframeWindow.postMessage({ type: 'INJECT_EMBEDDED_CSS' }, '*');
          const style = iframeWindow.document.createElement('style');
          style.innerHTML = `
            .his-patient-bar, .lr-nav, .sb-panel-head, .lr-brand, header { display: none !important; }
            .app-main { left: 0 !important; top: 0 !important; padding: 0 !important; }
            #print-area { margin-top: 0 !important; }
            body { background: transparent !important; }
          `;
          iframeWindow.document.head.appendChild(style);
        } catch(e) {
          console.warn('CORS o iframe cross-origin', e);
        }
      };
      
      // Si ya está cargado
      if (iframeRef.current.contentDocument && iframeRef.current.contentDocument.readyState === 'complete') {
        syncPatient();
      }
    }
  }, [patient]);

  return (
    <div className="w-full h-full bg-[#f1f5f9] dark:bg-slate-900 rounded-xl overflow-hidden relative shadow-inner">
      <iframe
        ref={iframeRef}
        src="/ache-swift-his/index.html?doc=hc&embedded=1"
        className="w-full h-full border-0 absolute inset-0"
        title="Ache-Swift Historia Clínica"
      />
    </div>
  );
}
