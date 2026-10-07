// Visor de radiografía digital unificado y de alto rendimiento
import React from 'react';
import { DicomViewer } from './DicomViewer';

interface Props {
  /** URL https o blob del archivo .dcm o imagenología */
  dicomUrl: string;
  onClose: () => void;
}

export function RadiografiaViewer({ dicomUrl, onClose }: Props) {
  return <DicomViewer url={dicomUrl} title="Radiografía Digital · Fuji" onClose={onClose} />;
}
