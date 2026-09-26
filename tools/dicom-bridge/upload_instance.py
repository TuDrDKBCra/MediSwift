"""
Puente entre Orthanc y Firebase Storage / Firestore de MediSwift.

Lo llama el callback de Orthanc, una placa a la vez:
    python upload_instance.py IDENTIFICADOR_DE_ORTHANC

Si el plugin de Python de Orthanc no está disponible, el mismo archivo
vigila la lista de cambios:
    python upload_instance.py --watch

La cuenta de servicio (JSON de Firebase) no va en este archivo.
Se lee de la variable GOOGLE_APPLICATION_CREDENTIALS o de
tools/dicom-bridge/service-account.json.
La contraseña de Orthanc se lee de ORTHANC_PASSWORD o de config.local.json.
"""

import json
import os
import sys
import time
from pathlib import Path

import requests
import firebase_admin
from firebase_admin import credentials, firestore, storage

CARPETA = Path(__file__).resolve().parent
LEDGER = CARPETA / "uploaded.json"
CURSOR = CARPETA / "since.txt"
TEMP = CARPETA / "tmp"

# CR Image Storage y Digital X-Ray For Presentation.
# La consola Fuji, en "Processed", manda una de estas dos clases.
SOP_ACEPTADAS = {
    "1.2.840.10008.5.1.4.1.1.1",
    "1.2.840.10008.5.1.4.1.1.1.1",
}


def cargar_config():
    """Junta el ejemplo, config.local.json y las variables de entorno."""
    config = {
        "orthancUrl": "http://127.0.0.1:8042",
        "orthancUser": "mediswift",
        "orthancPassword": "",
        "storageBucket": "mediswift-hospital.firebasestorage.app",
        "serviceAccount": "",
    }
    for nombre in ("config.example.json", "config.local.json"):
        ruta = CARPETA / nombre
        if ruta.exists():
            config.update(json.loads(ruta.read_text(encoding="utf-8")))

    if os.environ.get("ORTHANC_URL"):
        config["orthancUrl"] = os.environ["ORTHANC_URL"]
    if os.environ.get("ORTHANC_USER"):
        config["orthancUser"] = os.environ["ORTHANC_USER"]
    if os.environ.get("ORTHANC_PASSWORD"):
        config["orthancPassword"] = os.environ["ORTHANC_PASSWORD"]
    if os.environ.get("FIREBASE_STORAGE_BUCKET"):
        config["storageBucket"] = os.environ["FIREBASE_STORAGE_BUCKET"]
    if os.environ.get("GOOGLE_APPLICATION_CREDENTIALS"):
        config["serviceAccount"] = os.environ["GOOGLE_APPLICATION_CREDENTIALS"]

    if not config["serviceAccount"]:
        candidata = CARPETA / "service-account.json"
        if candidata.exists():
            config["serviceAccount"] = str(candidata)
    return config


CONFIG = cargar_config()


def iniciar_firebase():
    """Abre Storage y Firestore una sola vez en este proceso."""
    if not CONFIG["serviceAccount"] or not Path(CONFIG["serviceAccount"]).exists():
        raise SystemExit(
            "Falta la cuenta de servicio de Firebase.\n"
            "Consola Firebase -> Cuentas de servicio -> Generar nueva clave privada.\n"
            "Guárdala como tools/dicom-bridge/service-account.json "
            "o apunta GOOGLE_APPLICATION_CREDENTIALS a ese archivo."
        )
    if firebase_admin._apps:
        return
    cred = credentials.Certificate(CONFIG["serviceAccount"])
    firebase_admin.initialize_app(cred, {"storageBucket": CONFIG["storageBucket"]})


def sesion_orthanc():
    """Cliente HTTP hacia la API local de Orthanc, con usuario y clave."""
    sesion = requests.Session()
    if CONFIG["orthancUser"]:
        sesion.auth = (CONFIG["orthancUser"], CONFIG["orthancPassword"])
    return sesion


SESION = sesion_orthanc()


def tags_de(instance_id):
    """Pide a Orthanc el diccionario corto: paciente, fecha y UIDs."""
    respuesta = SESION.get(
        f"{CONFIG['orthancUrl']}/instances/{instance_id}/simplified-tags",
        timeout=60,
    )
    respuesta.raise_for_status()
    return respuesta.json()


def descargar_dcm(instance_id, destino):
    """Baja el DICOM tal como llegó, sin recomprimirlo."""
    respuesta = SESION.get(
        f"{CONFIG['orthancUrl']}/instances/{instance_id}/file",
        timeout=180,
    )
    respuesta.raise_for_status()
    destino.write_bytes(respuesta.content)


def ya_subida(instance_id):
    if not LEDGER.exists():
        return False
    return instance_id in json.loads(LEDGER.read_text(encoding="utf-8"))


def marcar_subida(instance_id):
    datos = {}
    if LEDGER.exists():
        datos = json.loads(LEDGER.read_text(encoding="utf-8"))
    datos[instance_id] = int(time.time())
    LEDGER.write_text(json.dumps(datos), encoding="utf-8")


def limpiar(texto, reserva="sin-dato"):
    """Una carpeta de Storage no puede llevar barras ni caracteres raros."""
    if not texto:
        return reserva
    permitido = "".join(c if c.isalnum() or c in "-_." else "_" for c in str(texto))
    return permitido.strip("._") or reserva


def procesar(instance_id):
    """Descarga la placa, la sube a Storage y anota el documento en Firestore."""
    if ya_subida(instance_id):
        print(f"ya estaba subida: {instance_id}")
        return

    tags = tags_de(instance_id)
    sop = tags.get("SOPClassUID", "")
    if sop and sop not in SOP_ACEPTADAS:
        print(f"aviso: SOP Class no prevista ({sop}). Se sube igual.")

    paciente = limpiar(tags.get("PatientID"), "sin-paciente")
    fecha = limpiar(tags.get("StudyDate"), "sin-fecha")
    sop_uid = limpiar(tags.get("SOPInstanceUID"), instance_id)
    ruta = f"dicom/{paciente}/{fecha}/{sop_uid}.dcm"

    TEMP.mkdir(parents=True, exist_ok=True)
    local = TEMP / f"{instance_id}.dcm"
    descargar_dcm(instance_id, local)

    iniciar_firebase()
    blob = storage.bucket().blob(ruta)
    blob.upload_from_filename(str(local), content_type="application/dicom")

    # El id del documento es el id de Orthanc: si el script se repite, no duplica.
    firestore.client().collection("radiografias").document(instance_id).set(
        {
            "orthancId": instance_id,
            "storagePath": ruta,
            "patientId": tags.get("PatientID", ""),
            "patientName": tags.get("PatientName", ""),
            "studyDate": tags.get("StudyDate", ""),
            "studyDescription": tags.get("StudyDescription", ""),
            "sopClassUid": sop,
            "sopInstanceUid": tags.get("SOPInstanceUID", ""),
            "seriesInstanceUid": tags.get("SeriesInstanceUID", ""),
            "studyInstanceUid": tags.get("StudyInstanceUID", ""),
            "uploadedAt": firestore.SERVER_TIMESTAMP,
        }
    )

    local.unlink(missing_ok=True)
    marcar_subida(instance_id)
    print(f"subida: {ruta}")


def vigilar():
    """Lee /changes y procesa cada instancia nueva.

    since.txt guarda hasta dónde se leyó, para no repetir al reiniciar.
    """
    since = CURSOR.read_text(encoding="utf-8").strip() if CURSOR.exists() else "0"
    print(f"vigilando {CONFIG['orthancUrl']} desde el cambio {since}")

    while True:
        respuesta = SESION.get(
            f"{CONFIG['orthancUrl']}/changes",
            params={"since": since, "limit": 50},
            timeout=60,
        )
        respuesta.raise_for_status()
        cuerpo = respuesta.json()

        for cambio in cuerpo.get("Changes", []):
            if cambio.get("ChangeType") == "NewInstance":
                try:
                    procesar(cambio["ID"])
                except Exception as error:
                    print(f"error con {cambio.get('ID')}: {error}")

        since = str(cuerpo.get("Last", since))
        CURSOR.write_text(since, encoding="utf-8")
        if cuerpo.get("Done"):
            time.sleep(3)


if __name__ == "__main__":
    if len(sys.argv) == 2 and sys.argv[1] == "--watch":
        vigilar()
    elif len(sys.argv) == 2:
        procesar(sys.argv[1])
    else:
        print("uso: python upload_instance.py <orthancInstanceId>")
        print("     python upload_instance.py --watch")
        sys.exit(1)
