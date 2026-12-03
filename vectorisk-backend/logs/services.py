from .models import RegistroLog

def registrar_log(modulo, accion, descripcion, nivel='INFO', usuario='Administrador', ip=None):
    try:
        return RegistroLog.objects.create(
            modulo=str(modulo).upper(),
            accion=str(accion).upper(),
            descripcion=str(descripcion),
            nivel=str(nivel).upper(),
            usuario=str(usuario),
            ip_address=ip
        )
    except Exception as e:
        print(f"Error al registrar log: {e}")
        return None
