# BBOXING · Sistema de gestión

Sistema web propio para la administración del gimnasio BBOXING: alumnos, servicios,
puerta de ingreso por DNI, caja por turno, clases, biblioteca de ejercicios, armado
de rutinas y entrenamiento guiado desde el celular.

No necesita instalar nada. Funciona en la computadora del gimnasio, en una tablet
en la puerta y en el celular de cada alumno.

---

## Puesta en marcha

Son cuatro pasos y se hacen una sola vez.

### 1. Crear la estructura de la base

Entrá a tu proyecto en Supabase, andá a **SQL Editor → New query**, pegá todo el
contenido de [`esquema.sql`](esquema.sql) y tocá **Run**.

Eso crea las tablas, las reglas de quién puede ver y tocar qué, el lugar donde se
guardan las fotos de los ejercicios, y la actualización en vivo entre dispositivos.

### 2. Publicar la página

En GitHub, dentro de este repositorio: **Settings → Pages**. En **Source** elegí
**Deploy from a branch**, rama `main` y carpeta `/ (root)`. Guardá.

A los dos o tres minutos el sistema queda disponible en:

```
https://gonzagz13.github.io/BBOXING/
```

### 3. Crear tu usuario y hacerte administrador

Abrí esa dirección, escribí tu correo y una contraseña, y tocá **Crear mi cuenta**.

Vas a entrar como alumno, que es lo que recibe todo usuario nuevo. Para convertirte
en administrador, volvé al **SQL Editor** de Supabase y corré esto con tu correo:

```sql
insert into public.perfiles (id, rol, nombre)
select id, 'admin', email from auth.users where email = 'tu@mail.com'
on conflict (id) do update set rol = 'admin';
```

Recargá la página y ya vas a ver toda la administración.

### 4. Traer los datos

Primero el catálogo: pegá el contenido de [`catalogo.sql`](catalogo.sql) en el
**SQL Editor** y tocá **Run**. Eso carga los servicios, las clases, la biblioteca
de ejercicios y las rutinas.

Los datos de los alumnos **no están en este repositorio y no deben estarlo**:
es público, y los nombres, DNI y teléfonos no pueden quedar expuestos. Para
traerlos usá **Ajustes → Importar respaldo del sistema anterior** dentro del
sistema, que los manda directo a tu base sin pasar por acá.

---

## Los roles

| Rol     | Qué puede hacer                                                        |
|---------|------------------------------------------------------------------------|
| `admin` | Todo: alumnos, cobros, caja, clases, rutinas y ajustes.                  |
| `staff` | Lo mismo que admin. Para recepción y profesores.                         |
| `alumno`| Solo ve sus propias rutinas, su ficha y el catálogo de clases.           |

Todo esto se maneja desde la pantalla **Accesos** del sistema, sin tocar SQL.

Cuando alguien se registra desde la pantalla de ingreso, aparece ahí como
**Esperando**: entró, pero la base no le muestra nada. Tocás esa cuenta,
elegís la ficha del alumno que le corresponde y queda habilitada. En la misma
pantalla le das rol de recepción o profe si hace falta.

El panel te avisa cuántas cuentas están esperando.

---

## Cómo está armado

| Archivo         | Qué es                                                     |
|-----------------|------------------------------------------------------------|
| `index.html`    | Toda la interfaz y los estilos.                             |
| `js/config.js`  | Dirección del proyecto de Supabase y clave publishable.     |
| `js/app.js`     | Toda la lógica: datos, pantallas, rutinas y cronómetros.    |
| `esquema.sql`   | Estructura de la base y reglas de acceso.                   |

Los datos viven en una sola tabla, `docs`, con una fila por registro: la columna
`coll` dice de qué se trata (`socios`, `pagos`, `rutinas`…) y `data` guarda el
contenido. Es simple de leer, de respaldar y de consultar con SQL:

```sql
select data->>'nombre' as alumno, data->>'vencimiento' as vence
from docs where coll = 'socios'
order by 2;
```

---

## Sobre la seguridad

La clave que está en `js/config.js` es la **publishable**, hecha para vivir en el
navegador. No da acceso a nada por sí sola: quien decide qué puede ver y escribir
cada persona son las reglas de la base definidas en `esquema.sql`.

La clave **secret** nunca va en este repositorio.

Un alumno que inicia sesión solo puede **leer** su propia ficha, sus rutinas y el
catálogo común. No puede ver los datos de otros alumnos ni modificar nada.

---

## Respaldos

Supabase no hace respaldos automáticos en el plan gratuito. El sistema te avisa
en **Ajustes** cuando pasaron más de 7 días sin bajar uno, y el botón
**Descargar respaldo completo** te deja un archivo `.json` con todo: alumnos,
cobros, gastos, asistencias, clases, ejercicios y rutinas.

Guardalo donde tengas tus cosas importantes. Es lo único que te salva si alguien
borra algo por error.

## Detalles a tener en cuenta

El plan gratuito de Supabase **pausa los proyectos después de una semana sin
actividad**. Con el gimnasio usándolo a diario no pasa, pero si cierran por
vacaciones hay que reactivarlo desde el panel de Supabase.

La puerta de ingreso tiene que correr en un dispositivo con sesión de `admin` o
`staff` iniciada. Los alumnos no necesitan cuenta para entrar por la puerta: marcan
el DNI y listo.
