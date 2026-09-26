# Orthanc carga este archivo al arrancar. El módulo "orthanc" solo existe
# dentro del proceso de Orthanc; no se instala con pip.
#
# En orthanc.json:
#   "PythonScript" : "C:/Users/Jose/Desktop/Proyectos/MedicaCiudad/tools/dicom-bridge/orthanc_callback.py"

import subprocess
from pathlib import Path

import orthanc

CARPETA = Path(__file__).resolve().parent
# El Python del entorno virtual sí tiene firebase-admin. El de Orthanc no.
PYTHON = CARPETA / ".venv" / "Scripts" / "python.exe"
SCRIPT = CARPETA / "upload_instance.py"


def al_guardar_instancia(*args):
    """Orthanc llama esta función cuando terminó de guardar una placa.

    Plugin 4.x: al_guardar_instancia(dicom, instance_id)
    Plugin viejo: al_guardar_instancia(instance_id, tags, metadata, origin)
    En las dos firmas el identificador de Orthanc es el argumento de tipo str.
    """
    instance_id = None
    for arg in args:
        if isinstance(arg, str):
            instance_id = arg
            break
    if not instance_id:
        return

    # Popen no espera. Si este callback se bloquea, Orthanc deja de recibir placas.
    subprocess.Popen(
        [str(PYTHON), str(SCRIPT), instance_id],
        cwd=str(CARPETA),
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )


orthanc.RegisterOnStoredInstanceCallback(al_guardar_instancia)
