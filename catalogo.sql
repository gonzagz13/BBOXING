-- ============================================================
--  BBOXING · catálogo inicial
--  Servicios, clases, biblioteca de ejercicios, rutinas y
--  combinaciones de boxeo. NO contiene datos de alumnos:
--  este repositorio es público y los nombres, DNI y teléfonos
--  nunca van acá.
--
--  Pegar en Supabase → SQL Editor → New query → Run.
--  Se puede correr más de una vez sin duplicar nada.
-- ============================================================

insert into public.docs (coll, id, data) values
  ('planes', 'p1', '{"dias": 30, "ingresos": 8, "nombre": "2 veces por semana", "precio": 18000}'::jsonb),
  ('planes', 'p2', '{"dias": 30, "ingresos": 12, "nombre": "3 veces por semana", "precio": 24000}'::jsonb),
  ('planes', 'p3', '{"dias": 30, "ingresos": 0, "nombre": "Libre", "precio": 30000}'::jsonb),
  ('planes', 'p4', '{"dias": 30, "ingresos": 0, "nombre": "PREMIUM", "precio": 70000}'::jsonb),
  ('clases', 'c1', '{"cupo": 18, "dia": 0, "hora": "18:00", "nombre": "Boxeo inicial", "profe": ""}'::jsonb),
  ('clases', 'c2', '{"cupo": 14, "dia": 0, "hora": "20:00", "nombre": "Boxeo avanzado", "profe": ""}'::jsonb),
  ('clases', 'c3', '{"cupo": 20, "dia": 1, "hora": "19:00", "nombre": "Funcional y bolsa", "profe": ""}'::jsonb),
  ('clases', 'c4', '{"cupo": 18, "dia": 2, "hora": "18:00", "nombre": "Boxeo inicial", "profe": ""}'::jsonb),
  ('clases', 'c5', '{"cupo": 14, "dia": 2, "hora": "20:00", "nombre": "Boxeo avanzado", "profe": ""}'::jsonb),
  ('clases', 'c6', '{"cupo": 12, "dia": 3, "hora": "19:00", "nombre": "Guanteo controlado", "profe": ""}'::jsonb),
  ('clases', 'c7', '{"cupo": 20, "dia": 4, "hora": "18:00", "nombre": "Boxeo libre", "profe": ""}'::jsonb),
  ('clases', 'c8', '{"cupo": 22, "dia": 5, "hora": "10:00", "nombre": "Boxeo general", "profe": ""}'::jsonb),
  ('ejercicios', 'e1', '{"assetId": "", "descripcion": "Salto continuo, codos cerca del cuerpo, rebote corto sobre la punta del pie.", "grupo": "Cardio", "nombre": "Soga", "variantes": "Pie alternado\nDoble salto\nCarrera en el lugar"}'::jsonb),
  ('ejercicios', 'e2', '{"assetId": "", "descripcion": "Boxeo sin elemento. Guardia alta, mentón abajo, siempre volver a la guardia después de cada golpe.", "grupo": "Boxeo", "nombre": "Sombra", "variantes": "Solo rectos\nCon desplazamiento\nCon defensas entre combinaciones"}'::jsonb),
  ('ejercicios', 'e3', '{"assetId": "", "descripcion": "Trabajo en la bolsa con vendas y guantes. Golpe pleno, puño firme al impacto.", "grupo": "Boxeo", "nombre": "Bolsa", "variantes": "Por volumen\nPor potencia\nCombinaciones al cuerpo"}'::jsonb),
  ('ejercicios', 'e4', '{"assetId": "", "descripcion": "Manos al ancho de los hombros, cuerpo en línea recta, bajar hasta que el pecho casi toque el piso.", "grupo": "Tren superior", "nombre": "Flexiones", "variantes": "Apoyando rodillas\nManos juntas (diamante)\nCon palmada"}'::jsonb),
  ('ejercicios', 'e5', '{"assetId": "", "descripcion": "Pies al ancho de los hombros, bajar llevando la cola atrás, rodillas en línea con la punta del pie.", "grupo": "Tren inferior", "nombre": "Sentadilla", "variantes": "Con salto\nBúlgara\nCon peso"}'::jsonb),
  ('ejercicios', 'e6', '{"assetId": "", "descripcion": "Antebrazos y punta de pies. Cadera a la altura de los hombros, abdomen y glúteos firmes.", "grupo": "Core", "nombre": "Plancha", "variantes": "Lateral\nCon toque de hombro\nCon apoyo de rodillas"}'::jsonb),
  ('ejercicios', 'e7', '{"assetId": "", "descripcion": "Boca arriba, llevar codo a la rodilla contraria alternando, sin tirar del cuello.", "grupo": "Core", "nombre": "Abdominales bicicleta", "variantes": "Lento y controlado\nIsométrico con piernas suspendidas"}'::jsonb),
  ('ejercicios', 'e8', '{"assetId": "", "descripcion": "Moverse en guardia sin cruzar los pies: adelante, atrás y a los costados.", "grupo": "Boxeo", "nombre": "Desplazamientos en guardia", "variantes": "En cuadrado\nCon pivot\nCon salida lateral"}'::jsonb),
  ('ejercicios', 'e9', '{"assetId": "", "descripcion": "Sentadilla, plancha, flexión, volver y saltar. Ritmo constante.", "grupo": "Cardio", "nombre": "Burpees", "variantes": "Sin flexión\nCon salto al cajón"}'::jsonb),
  ('ejercicios', 'e10', '{"assetId": "", "descripcion": "Círculos amplios de brazos adelante y atrás, y rotaciones de muñeca y cuello.", "grupo": "Movilidad", "nombre": "Movilidad de hombros", "variantes": "Con banda elástica\nCon palo de escoba"}'::jsonb),
  ('ejercicios', 'e11', '{"assetId": "", "descripcion": "De pie, codos pegados al cuerpo. Subí girando la muñeca hacia afuera y bajá despacio contando dos tiempos.", "grupo": "Tren superior", "nombre": "Curl de bíceps con mancuernas", "variantes": "Alternado\nSentado en banco\nCon banda elástica"}'::jsonb),
  ('ejercicios', 'e12', '{"assetId": "", "descripcion": "Igual que el curl pero con las palmas enfrentadas todo el recorrido. Trabaja el braquial y el antebrazo.", "grupo": "Tren superior", "nombre": "Curl martillo", "variantes": "Cruzado al pecho\nAlternado\nCon soga en polea"}'::jsonb),
  ('ejercicios', 'e13', '{"assetId": "", "descripcion": "Agarre al ancho de los hombros, espalda firme, sin impulsar con la cintura.", "grupo": "Tren superior", "nombre": "Curl con barra", "variantes": "Barra Z\nAgarre cerrado\nAgarre abierto"}'::jsonb),
  ('ejercicios', 'e14', '{"assetId": "", "descripcion": "Manos en el borde del banco, codos hacia atrás. Bajá hasta 90 grados sin abrir los codos.", "grupo": "Tren superior", "nombre": "Fondos de tríceps en banco", "variantes": "Piernas flexionadas\nPiernas estiradas\nCon peso en las piernas"}'::jsonb),
  ('ejercicios', 'e15', '{"assetId": "", "descripcion": "Mancuerna con las dos manos sobre la cabeza, codos apuntando adelante y quietos. Solo se mueve el antebrazo.", "grupo": "Tren superior", "nombre": "Extensión de tríceps sobre la cabeza", "variantes": "A una mano\nSentado\nCon banda elástica"}'::jsonb),
  ('ejercicios', 'e16', '{"assetId": "", "descripcion": "Torso inclinado, brazo pegado al costado. Estirá el codo hacia atrás y peiná un segundo arriba.", "grupo": "Tren superior", "nombre": "Patada de tríceps", "variantes": "Apoyado en banco\nCon banda\nLas dos manos juntas"}'::jsonb),
  ('rutinas', 'r1', '{"dias": [{"bloques": [{"items": [{"descanso": 30, "ejId": "e1", "modo": "tiempo", "reps": 12, "seg": 60, "series": 3}, {"descanso": 20, "ejId": "e10", "modo": "tiempo", "reps": 12, "seg": 60, "series": 1}], "nombre": "Entrada en calor"}, {"items": [{"descanso": 45, "ejId": "e2", "modo": "tiempo", "reps": 12, "seg": 120, "series": 3}, {"descanso": 30, "ejId": "e8", "modo": "tiempo", "reps": 12, "seg": 60, "series": 3}], "nombre": "Bloque técnico"}, {"items": [{"descanso": 60, "ejId": "e4", "modo": "reps", "reps": 12, "seg": 40, "series": 3}, {"descanso": 60, "ejId": "e5", "modo": "reps", "reps": 15, "seg": 40, "series": 3}], "nombre": "Fuerza"}, {"items": [{"descanso": 30, "ejId": "e6", "modo": "tiempo", "reps": 12, "seg": 40, "series": 3}], "nombre": "Core"}], "nombre": "Día 1 · Técnica y fuerza"}, {"bloques": [{"items": [{"descanso": 30, "ejId": "e1", "modo": "tiempo", "reps": 12, "seg": 60, "series": 3}], "nombre": "Entrada en calor"}, {"items": [{"descanso": 60, "ejId": "e3", "modo": "tiempo", "reps": 12, "seg": 120, "series": 5}], "nombre": "Bolsa"}, {"items": [{"descanso": 60, "ejId": "e9", "modo": "reps", "reps": 10, "seg": 40, "series": 3}, {"descanso": 60, "ejId": "e5", "modo": "reps", "reps": 20, "seg": 40, "series": 3}], "nombre": "Físico"}, {"items": [{"descanso": 30, "ejId": "e7", "modo": "reps", "reps": 20, "seg": 40, "series": 3}], "nombre": "Core"}], "nombre": "Día 2 · Bolsa y físico"}], "frecuencia": 3, "nivel": "intermedio", "nombre": "Base · fuerza y boxeo", "tipo": "gimnasio"}'::jsonb),
  ('rutinas', 'r2', '{"cfg": {"enfoque": "tecnica", "guardia": "ortodoxa", "nivel": "principiante", "rest": 60, "ritmo": 5, "rounds": 6, "work": 120}, "combos": [{"nombre": "jab solo", "seq": "1"}, {"nombre": "doble jab", "seq": "1-1"}, {"nombre": "directo", "seq": "2"}, {"nombre": "uno dos", "seq": "1-2"}, {"nombre": "uno dos y vuelta al jab", "seq": "1-2-1"}, {"nombre": "gancho y directo", "seq": "3-2"}, {"nombre": "clásica de tres", "seq": "1-2-3"}, {"nombre": "jab y uppercut", "seq": "1-6"}, {"nombre": "directo y gancho", "seq": "2-3"}, {"nombre": "clásica de cuatro", "seq": "1-2-3-2"}], "nombre": "Golpes básicos · guiada por voz", "tipo": "boxeo"}'::jsonb),
  ('rutinas', 'r3', '{"dias": [{"bloques": [{"items": [{"descanso": 20, "ejId": "e10", "modo": "tiempo", "reps": 12, "seg": 90, "series": 1}], "nombre": "Entrada en calor"}, {"items": [{"descanso": 60, "ejId": "e11", "modo": "reps", "reps": 12, "seg": 40, "series": 4}, {"descanso": 60, "ejId": "e12", "modo": "reps", "reps": 12, "seg": 40, "series": 3}, {"descanso": 75, "ejId": "e13", "modo": "reps", "reps": 10, "seg": 40, "series": 3}], "nombre": "Bíceps"}, {"items": [{"descanso": 60, "ejId": "e14", "modo": "reps", "reps": 12, "seg": 40, "series": 4}, {"descanso": 60, "ejId": "e15", "modo": "reps", "reps": 12, "seg": 40, "series": 3}, {"descanso": 45, "ejId": "e16", "modo": "reps", "reps": 14, "seg": 40, "series": 3}], "nombre": "Tríceps"}, {"items": [{"descanso": 60, "ejId": "e4", "modo": "reps", "reps": 12, "seg": 40, "series": 3}], "nombre": "Cierre"}], "nombre": "Brazos completo"}], "frecuencia": 2, "nivel": "intermedio", "nombre": "Bíceps y tríceps", "tipo": "gimnasio"}'::jsonb),
  ('combos', 'k1', '{"nivel": "principiante", "nombre": "Doble jab y entrada", "seq": "1-1-2"}'::jsonb),
  ('combos', 'k2', '{"nivel": "intermedio", "nombre": "Clásica de cuatro", "seq": "1-2-3-2"}'::jsonb),
  ('combos', 'k3', '{"nivel": "avanzado", "nombre": "Uppercut y gancho", "seq": "1-6-3-2"}'::jsonb)
on conflict (coll, id) do update set data = excluded.data;

-- Para ver que entró todo:
--   select coll, count(*) from public.docs group by coll order by 1;
