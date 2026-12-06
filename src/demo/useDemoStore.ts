// Hook de la demo: devuelve el almacén y re-renderiza el componente en cada cambio (useSyncExternalStore con un
// contador de versión por almacén, porque DemoStore no expone una instantánea inmutable).

import { useSyncExternalStore } from 'react';
import type { DemoStore } from './storeContract';
import { demoStore } from './store';

const versions = new WeakMap<DemoStore, { value: number }>();

function versionOf(store: DemoStore): { value: number } {
  let version = versions.get(store);
  if (!version) {
    const created = { value: 0 };
    // Se suscribe una sola vez y antes que React, así la versión ya cambió cuando React la consulta.
    store.subscribe(() => {
      created.value += 1;
    });
    versions.set(store, created);
    version = created;
  }
  return version;
}

/** `store` opcional para pruebas; por defecto la instancia única de la demo. */
export function useDemoStore(store: DemoStore = demoStore): DemoStore {
  const version = versionOf(store);
  useSyncExternalStore(
    store.subscribe,
    () => version.value,
    () => version.value,
  );
  return store;
}
