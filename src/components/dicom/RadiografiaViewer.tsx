// Visor de radiografía digital e imagenología diagnóstica (PACS)
import React from 'react';
import { DicomViewer } from './DicomViewer';

interface Props {
  /** URL https o blob del archivo .dcm o imagenología */
  dicomUrl?: string;
  title?: string;
  studyInstanceUid?: string;
  orthancId?: string;
  initialMode?: 'integrated' | 'stone';
  onClose: () => void;
}

export function RadiografiaViewer({
  dicomUrl,
  title,
  studyInstanceUid,
  orthancId,
  initialMode = 'integrated',
  onClose,
}: Props) {
  return (
    <DicomViewer
      url={dicomUrl}
      title={title || 'Estudio de Imagenología · MediSwift PACS'}
      studyInstanceUid={studyInstanceUid}
      orthancId={orthancId}
      initialMode={initialMode}
      onClose={onClose}
    />
  );
}
