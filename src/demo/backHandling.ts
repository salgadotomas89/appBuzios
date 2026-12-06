// Botón atrás de Android en la DEMO. DemoApp tiene el único listener de BackHandler y pregunta primero a las
// subpantallas internas (las más profundas primero; a igual profundidad, la registrada más tarde); si ninguna
// retrocede, vuelve a Início, y en Início deja el comportamiento por defecto del sistema. Los Modal (detalle,
// Explorar, feed) gestionan el atrás con su propio onRequestClose: mientras están abiertos, Android no llama a
// BackHandler.
import { useEffect, useRef } from 'react';

type Handler = () => boolean;
type Entry = { depth: number; order: number; run: Handler };

const entries: Entry[] = [];
let counter = 0;

/** Pregunta a las subpantallas registradas; true si alguna retrocedió. */
export function handleDemoBack(): boolean {
  const ordered = [...entries].sort((a, b) => b.depth - a.depth || b.order - a.order);
  return ordered.some(entry => entry.run());
}

/**
 * Registra un manejador de atrás mientras el componente está montado; debe devolver true si retrocedió.
 * `depth`: nivel de anidamiento (1 = pestañas internas de una pantalla, 2 = pasos dentro de ellas…).
 */
export function useDemoBackHandler(handler: Handler, depth = 1): void {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    counter += 1;
    const entry: Entry = { depth, order: counter, run: () => ref.current() };
    entries.push(entry);
    return () => {
      const index = entries.indexOf(entry);
      if (index >= 0) entries.splice(index, 1);
    };
  }, [depth]);
}
