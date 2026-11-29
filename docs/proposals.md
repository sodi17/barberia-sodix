# PROPOSALS — Propuestas de cambio o desviación

> **Estado:** vivo. Este es el único canal permitido para que un agente (o un humano) sugiera tocar algo que `spec.md`, `architecture.md`, `database.md`, `api.md`, `ui.md` o `coding-standards.md` ya dejaron cerrado. **Nunca** se modifica directamente uno de esos documentos para resolver un problema de implementación — se escribe la propuesta acá primero.
>
> Una propuesta no es una decisión todavía. Se vuelve decisión (y pasa a `decisions.md`) recién cuando el humano (tú) la aprueba.

---

## Cuándo crear una propuesta

- El agente encuentra que una regla de negocio (`RN-XX`) es ambigua o contradictoria al implementarla.
- Una tarea del backlog requiere, en la práctica, una dependencia no autorizada (ver `coding-standards.md`: no se agregan dependencias sin autorización).
- El stack definido en `architecture.md` no alcanza para algo puntual (ej. una librería de calendario no cubre un caso que sí pide `ui.md`).
- Se detecta que el alcance de `spec.md` (sección "Qué NO hará el sistema") debería moverse — como ya pasó una vez en este proyecto con los pagos online.
- Cualquier caso donde seguir adelante "a criterio propio" del agente sería alterar silenciosamente lo ya aprobado.

## Cuándo NO hace falta una propuesta

- Decisiones ya delegadas explícitamente a `decisions.md` (ver la tabla de pendientes ahí) — esas se resuelven directo en `decisions.md`, no necesitan pasar por acá primero, salvo que impliquen también tocar `spec.md` o `architecture.md`.
- Detalles de implementación dentro de lo ya definido (nombrar una variable, organizar un componente interno) — eso es criterio normal del desarrollo, no una propuesta.

---

## Formato de cada propuesta

```markdown
## P-0XX: [Título corto de la propuesta]
**Fecha:** AAAA-MM-DD
**Estado:** Pendiente | Aprobada (ver D-0YY) | Rechazada
**Origen:** Qué tarea del backlog o qué situación disparó esta propuesta.
**Problema:** Qué no se puede resolver dentro de lo ya definido en spec.md/architecture.md/etc., y por qué.
**Propuesta:** Qué se sugiere hacer en concreto.
**Alternativas evaluadas:** Otras formas de resolver el mismo problema sin desviarse (aunque se hayan descartado).
**Documentos que se verían afectados si se aprueba:** ej. "Agregaría F-43 a spec.md", "Sumaría `date-fns` a architecture.md §1".
**Riesgo de no resolverlo:** Qué pasa si esto queda sin decidir (¿bloquea el backlog? ¿es un rodeo temporal aceptable?).
```

Numeración: `P-001`, `P-002`, ... — consecutiva y estable, igual que en `decisions.md`. Cuando una propuesta se aprueba, se crea la entrada correspondiente en `decisions.md` (ej. `D-005`) y se actualiza el `Estado` acá para que quede el rastro completo: *problema → propuesta → decisión final*.

---

## Propuestas

*(vacío por ahora — la primera propuesta se agrega apenas un agente se encuentre con algo que no puede resolver dentro de los documentos ya aprobados)*
