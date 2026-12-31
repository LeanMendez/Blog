---
title: "Cuando el proceso deja de ayudar"
date: 2026-12-18
description: "Un proceso sirve mientras acorta el camino entre una duda y una decisión. Cuando empieza a pedir pruebas de que trabajamos, ya está estorbando."
publish: true
tipo: guia
tema: equipos
tags:
  - equipos
  - delivery
  - ejemplo
---

Hay una semana en la que el equipo deja de discutir el problema y empieza a discutir el tablero. Nadie lo anuncia. Simplemente, la daily se llena de estados, la review pide capturas de cada paso y el cierre de sprint se parece más a una auditoría que a una conversación sobre lo que salió a producción.

Me pasó en un equipo que entregaba bien. El proceso había nacido para otra cosa: que nadie se enterara tarde de un bloqueo, que el alcance no se moviera en silencio y que una persona nueva pudiera entender en qué estábamos. Durante unos meses cumplió. Después alguien pidió un campo más, después otro, y el costo de mover una tarjeta empezó a parecerse al costo de hacer el trabajo.

## La señal no es el desorden

Cuando un proceso se pone pesado, la reacción habitual es sumar control. Si una entrega llegó tarde, se agrega un checklist. Si un bug pasó a producción, se agrega una aprobación. Cada agregado parece razonable por separado. El problema aparece cuando nadie puede decir qué decisión concreta habilita ese paso.

Un proceso útil deja rastro de decisiones, no de actividad. Si para saber por qué cambiamos el alcance tengo que reconstruir una cadena de comentarios, el rastro no está. Si para saber si algo está listo alcanza con mirar el criterio de aceptación y el resultado en el ambiente de prueba, el proceso está haciendo su trabajo aunque el tablero se vea simple.

En San Rafael, como en cualquier equipo distribuido, el tiempo de ida y vuelta es caro. Una pregunta que espera hasta la próxima ceremonia ya llegó tarde. Por eso prefiero acuerdos cortos y visibles: qué vamos a entregar, cómo vamos a saber que está bien y quién decide si hay que frenar. Lo demás puede vivir en la conversación del día.

## Qué conviene sacar primero

Antes de inventar un ritual nuevo, miro tres cosas.

La primera es el tiempo entre que alguien se traba y alguien más se entera. Si ese tiempo se mide en días, el proceso no está acompañando el trabajo.

La segunda es la cantidad de lugares donde vive la misma verdad. Si el estado de una tarea está en el ticket, en un mensaje y en una planilla, alguien va a actualizar uno solo y el resto va a mentir.

La tercera es si una persona que no estuvo en la reunión puede retomar el hilo. Si no puede, falta contexto escrito. Eso no se arregla con más reuniones: se arregla dejando la decisión donde el próximo la va a buscar.

![Tres preguntas para revisar un paso del proceso: qué decisión protege, cuánto tarda en verse un bloqueo y si otra persona puede retomar el hilo.](./ejemplo-decision-del-proceso.png)

Sacar un paso da miedo porque parece que bajamos el estándar. A veces es al revés. El estándar sube cuando el equipo puede explicar el trabajo sin actuar una ceremonia. El proceso vuelve a ayudar cuando deja de pedir pruebas de que existimos y vuelve a acortar el camino entre una duda y una decisión.

## Lo que sí vale la pena dejar escrito

No estoy proponiendo trabajar sin acuerdos. Estoy proponiendo distinguir el acuerdo del trámite. Un criterio de aceptación escrito evita discutir el gusto personal el día de la entrega. Una nota corta de decisión evita reabrir la misma conversación dos semanas después. Un responsable claro evita que un bloqueo circule por el chat hasta que alguien se canse.

Lo que no suma es el registro que existe para demostrar que el registro existe. Si nadie lee el campo, el campo no es información: es peaje. En un equipo chico ese peaje se nota enseguida, porque las mismas personas escriben, revisan y entregan. Cada minuto dedicado a copiar un estado es un minuto que no se usa para mirar el cambio.

También conviene separar lo urgente de lo ceremonial. Si producción está caída, el canal es la conversación directa y una nota breve cuando el incidente cierra. Pedir el formulario completo en ese momento no ordena el trabajo: lo atrasa. El proceso sano admite esa excepción y deja escrito, después, qué se aprendió.

## Cómo lo reviso con el equipo

Cada tanto propongo una pregunta sola: ¿qué paso sacaríamos mañana sin perder una decisión importante? Si la respuesta es inmediata, ese paso ya estaba de más. Si la respuesta cuesta, el paso todavía está cuidando algo y conviene dejarlo hasta entender qué.

Esa revisión no necesita una ceremonia nueva. Alcanza con mirar la última entrega que dolió y seguir el hilo hacia atrás. Dónde se trabó, quién no se enteró, qué dato faltaba. Casi siempre el arreglo es más chico que el proceso que se armó alrededor del dolor.

El proceso vuelve a ser una herramienta cuando el equipo puede nombrar la decisión que protege. Mientras eso no se pueda decir en una frase, el tablero está pidiendo atención para sí mismo. Y un equipo que entrega software no necesita un proceso que se mire el ombligo: necesita un camino corto entre el problema, la decisión y lo que sale a producción.
