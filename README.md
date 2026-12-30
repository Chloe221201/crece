# Crece · Juego de la vida

Una app para Mac que convierte tu día a día en un juego tranquilo. Completas pequeñas tareas, ganas experiencia y monedas, ves crecer un árbol y te das caprichos cuando llegas a ellos. Todo se guarda en tu propio ordenador.

![Inicio](docs/inicio.jpg)

## Qué incluye

- **Tareas diarias** con dificultad (fácil, normal o reto), repetición y prioridad. Cada tarea suma experiencia (XP) y monedas.
- **Seis atributos:** Carrera, Finanzas, Salud, Crecimiento, Felicidad y Social. Reflejan tu estado reciente: si dejas de practicar uno, baja poco a poco, y vuelve a subir cuando retomas. La experiencia acumulada nunca se resta.
- **Mi árbol:** pasa de semilla a árbol frondoso en siete etapas según tu experiencia.
- **Recompensas:** canjea tus monedas por los caprichos que tú elijas.
- **Calendario** con el ánimo del día, una frase de diario y días de descanso que no rompen la racha.
- **Propósitos del año y del mes,** divididos en pasos. Un propósito mensual puede formar parte de uno anual.
- **20 logros** que se desbloquean solos.
- **Informe** semanal, mensual y anual, que se puede guardar como PDF.
- **Modo demo** con datos de ejemplo, separado de tus datos reales.

| Calendario | Atributos |
|---|---|
| ![Calendario](docs/calendario.jpg) | ![Atributos](docs/atributos.jpg) |

## Descargar e instalar

1. Descarga **Crece.zip** desde [Releases](../../releases/latest) y descomprímelo.
2. Arrastra **Crece.app** a la carpeta Aplicaciones.
3. La primera vez macOS la bloqueará, porque no está firmada por un desarrollador registrado en Apple. Para abrirla:
   - Haz doble clic en la app y cierra el aviso.
   - Ve a **Ajustes del Sistema → Privacidad y seguridad**, baja hasta el final y pulsa **Abrir igualmente**.

   Solo hace falta la primera vez.

Funciona en macOS 11 o posterior, con Apple Silicon o Intel.

## Tus datos

Se guardan automáticamente en una base de datos SQLite **solo en tu Mac**:

```
~/Library/Application Support/Crece/crece.db
```

Cada día se guarda una copia automática y se conservan las 30 últimas. En la sección **Datos** de la app puedes:

- restaurar una copia automática,
- exportar todo a JSON (o el historial de tareas a CSV),
- importar una copia,
- abrir la carpeta de la base de datos en Finder.

La app no se conecta a internet.

## Compilar desde el código

Solo necesitas las herramientas de línea de comandos de Xcode (`xcode-select --install`).

```bash
./build.sh
```

Esto genera `Crece.app` y `Crece.zip` en la misma carpeta.

| Carpeta | Contenido |
|---|---|
| `web/` | La interfaz: HTML, CSS y JavaScript, sin dependencias. También funciona abriendo `web/index.html` en un navegador, aunque entonces guarda en el navegador y no en la base de datos. |
| `mac/` | La app nativa en Swift (ventana con WebKit y base de datos SQLite) y el generador del icono. |
| `build.sh` | Compila el ejecutable universal, crea el icono, firma la app y la comprime. |

Para publicar una versión nueva, ejecuta `./build.sh`, crea una *release* en GitHub y adjunta el `Crece.zip`.
