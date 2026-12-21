# Amigo secreto — Diseño (corto)

- **Fecha:** 2026-12-21
- **Estado:** aprobado por el usuario en la conversación ("Vamos con la B", "empieza")

## Por qué
Una página de amigo secreto para Navidad que cualquiera abre desde el celular, sin cuenta de Claude ni de nada. Cada persona escribe su propia lista de deseos y ve en secreto a quién le tocó. Además, es la primera "aplicación virtual" del usuario: sirve a grupos de cualquier lugar, no solo a Huánuco.

## Enfoques considerados
| Enfoque | Por qué no / sí |
|---|---|
| A. El organizador junta las listas y genera enlaces secretos, sin base de datos | Rápido, pero nadie puede editar su propia lista. **Descartado por el usuario.** |
| **B. Sitio propio + base de datos: cada uno escribe su lista y entra con un código** | **Elegido.** Más cómodo y sirve como producto. |
| C. Página dentro de Claude con datos compartidos | Cada participante necesitaría cuenta de Claude. Descartado. |

## Objetivos
1. **El organizador crea el grupo:** nombre, su propio nombre, fecha del intercambio (opcional) y precio máximo en soles (opcional). Recibe el enlace de invitación y **su código**. El organizador también participa.
2. **Un participante abre el enlace,** escribe su nombre y recibe **su código personal** (8 caracteres). El código queda guardado en su celular y lo puede anotar para entrar desde otro.
3. **Cada uno edita su lista de deseos** hasta el día del intercambio: hasta 10 deseos, cada uno con texto y, si quiere, precio aproximado y link.
4. **El organizador ve quiénes se unieron** y si ya escribieron su lista. Puede quitar a alguien antes del sorteo y tocar **Sortear**, que pide 3 personas como mínimo.
5. **Después del sorteo, cada uno ve solo:** a quién le tocó, la lista de deseos de esa persona, el precio máximo y la fecha.
6. **Nadie puede ver el sorteo completo,** ni siquiera el organizador, ni leyendo la base de datos con la clave pública.

## Fuera de esta versión
- Personas que no se pueden tocar entre sí (parejas).
- Avisos automáticos y correos.
- Cobros o planes de pago.
- Varios idiomas.
- Rehacer el sorteo o sumar gente después de sortear.

## Anti-objetivos (fracaso aunque funcione)
- Que alguien pueda saber a quién le tocó otra persona.
- Que haya que crear una cuenta o instalar algo.
- Que alguien se saque a sí mismo.

## Cómo se construye
- **Página estática:** HTML, CSS y JS sin framework, con supabase-js desde CDN con versión fija. Se publica gratis con su propia dirección (GitHub Pages).
- **Base de datos:** Supabase, proyecto nuevo `amigo-secreto` (región São Paulo). Las tablas tienen RLS sin políticas. Todo pasa por funciones `SECURITY DEFINER` con `search_path ''`, que el rol `anon` puede ejecutar, igual que en Kutimuy.
- **Códigos:** 8 caracteres del alfabeto sin caracteres confusos. Se guardan como hash (`extensions.crypt`, bf). El enlace de invitación es un slug aleatorio de 10 caracteres.
- **Sorteo:** se barajan los participantes y cada uno le regala al siguiente de la lista (el último al primero). Así forman un solo círculo y nadie se saca a sí mismo.
- **Funciones:** `crear_grupo`, `ver_grupo`, `unirse`, `entrar`, `guardar_deseos`, `quitar_participante`, `sortear`.

## Decisiones tomadas por Claude (revisar)
- El organizador participa del sorteo y se identifica con su mismo código personal.
- Para una próxima versión queda limitar los intentos de código. Hoy, adivinar un código de 8 caracteres sin conocer también el enlace del grupo es impracticable.
- Los links de los deseos solo se muestran si empiezan con https://.
