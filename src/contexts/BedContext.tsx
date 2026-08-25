import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { useBeds } from '../hooks/useBeds';
import type { CensusStats } from '../hooks/useBeds';
import type { HospitalBed, HospitalAreaConfig, BedMaintenanceStatus, ClinicalAreaId } from '../types/beds';
import type { Patient } from '../types';

export interface BedContextValue {
  beds: HospitalBed[];
  areas: HospitalAreaConfig[];
  loading: boolean;
  syncError: string | null;
  censusStats: CensusStats;
  addBed: (bedData: Omit<HospitalBed, 'id' | 'updatedAt'> & { id?: string }) => Promise<HospitalBed>;
  updateBed: (id: string, updates: Partial<HospitalBed>) => Promise<void>;
  deleteBed: (id: string) => Promise<void>;
  deleteBedsBulk: (ids: string[]) => Promise<void>;
  setBedStatus: (id: string, status: BedMaintenanceStatus, notes?: string) => Promise<void>;
  setBedsStatusBulk: (ids: string[], status: BedMaintenanceStatus, notes?: string) => Promise<void>;
  assignPatientToBed: (bedId: string, patient: Patient, staffName?: string) => Promise<void>;
  transferPatientBed: (
    fromBedId: string,
    toBedId: string,
    patient: Patient,
    staffName?: string,
    reason?: string,
  ) => Promise<void>;
  unassignPatientFromBed: (
    bedId: string,
    nextStatus?: BedMaintenanceStatus,
    staffName?: string,
  ) => Promise<void>;
  unassignPatientsFromBedsBulk: (
    ids: string[],
    nextStatus?: BedMaintenanceStatus,
    staffName?: string,
  ) => Promise<void>;
  resetToDefaultBeds: () => Promise<void>;
  getBedById: (id: string) => HospitalBed | undefined;
  getBedsByArea: (areaId: ClinicalAreaId | string) => HospitalBed[];
  getBedForPatient: (patientId: string) => HospitalBed | undefined;
}

const BedContext = createContext<BedContextValue | null>(null);

export function BedProvider({ children }: { children: ReactNode }) {
  const bedState = useBeds();

  return <BedContext.Provider value={bedState}>{children}</BedContext.Provider>;
}

export function useBedContext(): BedContextValue {
  const context = useContext(BedContext);
  if (!context) {
    throw new Error('useBedContext must be used within a BedProvider');
  }
  return context;
}
